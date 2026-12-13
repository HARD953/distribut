"use client";
/**
 * Commandes › Retours clients : retours demandés par les clients sur des commandes livrées
 * (casse, périmé, défaut, erreur). Le vendeur accepte (avoir déduit de la commande, stock corrigé) ou refuse.
 * API : /returns/, /returns/<id>/accept|refuse/.
 */
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import { CheckCircle2, PackageX, RotateCcw, XCircle } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, fmtDateTime, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { useRights } from "./ui/rights";

interface Ret {
  id: number; order: number; product: string; quantity: number; unit_price: number; reason: string; reason_label: string;
  expiry_date: string | null; note: string; status: "demande" | "accepte" | "refuse"; status_label: string; credit_amount: number;
  created_at: string; seller: string | null; buyer: string | null; decided_at: string | null; decision_note: string; restocked: boolean;
}
interface Data { rows: Ret[]; summary: { pending: number; accepted_amount: number; by_reason: Record<string, number> } }

const TONE: Record<Ret["status"], Tone> = { demande: "amber", accepte: "green", refuse: "grey" };

function DecideModal({ ret, accept, onClose, onDone }: { ret: Ret; accept: boolean; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setError(null);
    try { await apiSend("post", `/returns/${ret.id}/${accept ? "accept" : "refuse"}/`, { note }); onDone(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const amount = ret.unit_price * ret.quantity;
  return (
    <Modal title={accept ? "Accepter le retour" : "Refuser le retour"} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(accept ? C.green : C.red)} disabled={busy || (!accept && !note.trim())} onClick={submit}>{accept ? "Accepter et créer l'avoir" : "Refuser"}</button>
    </>}>
      <div className="space-y-3" style={{ fontSize: 13 }}>
        <ErrorBox message={error} onClose={() => setError(null)} />
        <p><b>{ret.quantity} × {ret.product}</b> · commande #{ret.order} · {ret.buyer}</p>
        {accept ? (
          <ul style={{ paddingLeft: 18, color: C.sub, margin: 0 }}>
            <li>Avoir de <b>{fmtCFA(amount)}</b> déduit du montant de la commande.</li>
            <li>La marchandise sort du stock du client.</li>
            <li>{ret.restocked ? "Elle revient dans votre stock (défaut ou erreur de livraison)." : "Elle est détruite et ne revient pas en stock (casse ou périmé)."}</li>
          </ul>
        ) : <p style={{ color: C.sub }}>Le client verra le motif du refus dans son application.</p>}
        <Field label={accept ? "Note (facultatif)" : "Motif du refus"}><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function RetoursManagement() {
  const can = useRights("commande");
  const [status, setStatus] = useState<"demande" | "" | "accepte" | "refuse">("demande");
  const data = useApi<Data>("/returns/", status ? { status } : {}, { rows: [], summary: { pending: 0, accepted_amount: 0, by_reason: {} } });
  const all = useApi<Data>("/returns/", {}, { rows: [], summary: { pending: 0, accepted_amount: 0, by_reason: {} } });
  const [deciding, setDeciding] = useState<{ ret: Ret; accept: boolean } | null>(null);
  const s = all.data.summary;
  const reasons = Object.entries(s.by_reason ?? {});
  return (
    <div className="space-y-4">
      <Banner icon={RotateCcw} kicker={navKicker("retours")} title="Casse, périmés et erreurs de livraison, traités sans litige"
        text="Les clients signalent un retour depuis leur application sur une commande livrée. Vous acceptez (avoir et stock corrigés automatiquement) ou refusez avec un motif." />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <KpiCard icon={RotateCcw} label="À traiter" value={fmt(s.pending)} tone={s.pending ? "amber" : "green"} sub="Retours en attente de décision" />
        <KpiCard icon={CheckCircle2} label="Avoirs accordés" value={fmtCFA(s.accepted_amount)} tone="blue" sub="Retours acceptés" />
        <KpiCard icon={PackageX} label="Unités retournées" value={fmt(reasons.reduce((t, [, n]) => t + n, 0))} tone="grey"
          sub={reasons.map(([label, n]) => `${label.split(" /")[0]} ${fmt(n)}`).join(" · ")} />
      </div>
      <Panel icon={RotateCcw} title="Retours" right={<Tabs value={status} onChange={setStatus} items={[
        { value: "demande", label: "À traiter", count: s.pending }, { value: "accepte", label: "Acceptés" }, { value: "refuse", label: "Refusés" }, { value: "", label: "Tous" },
      ]} />}>
        {data.loading && !data.data.rows.length ? <Loading /> : !data.data.rows.length ? (
          <Empty icon={RotateCcw} title="Aucun retour" text={status === "demande" ? "Rien à traiter pour l'instant." : "Aucun retour dans cette catégorie."} />
        ) : (
          <Table rows={data.data.rows} columns={[
            { key: "created_at", label: "Demandé le", render: (r) => fmtDateTime(r.created_at) },
            { key: "buyer", label: "Client", render: (r) => <span><b>{r.buyer}</b><br /><span style={{ fontSize: 10, color: C.muted }}>Commande #{r.order} · {r.seller}</span></span> },
            { key: "product", label: "Produit", render: (r) => <span>{r.quantity} × {r.product}</span> },
            { key: "reason", label: "Motif", render: (r) => <span>{r.reason_label}{r.expiry_date && <><br /><span style={{ fontSize: 10, color: C.muted }}>Date limite : {fmtDate(r.expiry_date)}</span></>}{r.note && <><br /><span style={{ fontSize: 10, color: C.muted }}>« {r.note} »</span></>}</span> },
            { key: "amount", label: "Montant", align: "right", render: (r) => fmtCFA(r.status === "accepte" ? r.credit_amount : r.unit_price * r.quantity) },
            { key: "status", label: "Statut", render: (r) => <span><Chip label={r.status_label} tone={TONE[r.status]} />{r.decision_note && <><br /><span style={{ fontSize: 10, color: C.muted }}>{r.decision_note}</span></>}</span> },
            { key: "x", label: "", render: (r) => r.status === "demande" && can("update") ? <div className="flex gap-1">
              <button style={{ ...btn(C.green), padding: "5px 9px" }} onClick={() => setDeciding({ ret: r, accept: true })}><CheckCircle2 size={12} /> Accepter</button>
              <button style={{ ...btnGhost, padding: "5px 9px" }} onClick={() => setDeciding({ ret: r, accept: false })}><XCircle size={12} /> Refuser</button>
            </div> : null },
          ]} />
        )}
      </Panel>
      {deciding && <DecideModal {...deciding} onClose={() => setDeciding(null)} onDone={() => { setDeciding(null); data.reload(); all.reload(); }} />}
    </div>
  );
}
