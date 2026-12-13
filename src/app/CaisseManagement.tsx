"use client";
/**
 * Encaissements › Caisse des vendeurs-livreurs : espèces encaissées chez les clients par chaque vendeur-livreur et pas
 * encore remises au dépôt ; enregistrement de la remise (montant compté, écart) et historique.
 * API : /cash/pending/, /cash/pending/<vendor>/, /cash/handovers/.
 */
import { navKicker } from "./ui/navigation";
import React, { useEffect, useState } from "react";
import { AlertTriangle, Banknote, HandCoins, History, Wallet } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, apiGet, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDateTime, inputStyle, useApi,
} from "./ui/kit";
import { useRights } from "./ui/rights";

interface Handover { id: number; vendor: { id: number; name: string }; amount_expected: number; amount_counted: number; gap: number;
  payments: number; note: string; received_at: string; received_by: string | null }
interface PendingRow { vendor: { id: number; name: string; phone: string }; distributor: string; amount: number; payments: number;
  oldest: string | null; last_handover: Handover | null }
interface PaymentRow { id: number; reference: string; amount: number; created_at: string; order: number; shop: string }

const ageDays = (d: string | null) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : 0);

function HandoverModal({ row, onClose, onDone }: { row: PendingRow; onClose: () => void; onDone: () => void }) {
  const [payments, setPayments] = useState<PaymentRow[] | null>(null);
  const [counted, setCounted] = useState(String(row.amount));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiGet<{ payments: PaymentRow[] }>(`/cash/pending/${row.vendor.id}/`).then((d) => setPayments(d.payments)).catch((e) => setError(e.message));
  }, [row.vendor.id]);
  const gap = Number(counted || 0) - row.amount;
  const submit = async () => {
    try { await apiSend("post", "/cash/handovers/", { vendor: row.vendor.id, amount_counted: Number(counted), note }); onDone(); }
    catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title={`Remise d'espèces · ${row.vendor.name}`} width={640} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.green)} disabled={counted === "" || (gap !== 0 && !note.trim())} onClick={submit}>Enregistrer la remise</button></>}>
      <div className="space-y-3" style={{ fontSize: 13 }}>
        <ErrorBox message={error} onClose={() => setError(null)} />
        {!payments ? <Loading /> : (
          <Table rows={payments} columns={[
            { key: "created_at", label: "Encaissé le", render: (p) => fmtDateTime(p.created_at) },
            { key: "shop", label: "Client", render: (p) => <span>{p.shop}<br /><span style={{ fontSize: 10, color: C.muted }}>Commande #{p.order} · {p.reference}</span></span> },
            { key: "amount", label: "Montant", align: "right", render: (p) => fmtCFA(p.amount) },
          ]} />
        )}
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Attendu"><input style={{ ...inputStyle, background: C.surface }} value={fmtCFA(row.amount)} readOnly /></Field>
          <Field label="Compté"><input type="number" style={inputStyle} value={counted} onChange={(e) => setCounted(e.target.value)} /></Field>
        </div>
        {gap !== 0 && counted !== "" && <p style={{ color: gap < 0 ? C.redTx : C.amberTx, fontWeight: 700 }}>
          {gap < 0 ? "Manquant" : "Excédent"} de {fmtCFA(Math.abs(gap))} — indiquez l'explication.</p>}
        <Field label={gap ? "Explication de l'écart" : "Note (facultatif)"}><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function CaisseManagement() {
  const can = useRights("paiements");
  const pending = useApi<{ rows: PendingRow[]; total: number }>("/cash/pending/", {}, { rows: [], total: 0 });
  const history = useApi<{ rows: Handover[]; counted: number; gap: number }>("/cash/handovers/", {}, { rows: [], counted: 0, gap: 0 });
  const [open, setOpen] = useState<PendingRow | null>(null);
  const waiting = pending.data.rows.filter((r) => r.amount > 0);
  const late = waiting.filter((r) => ageDays(r.oldest) >= 2);
  return (
    <div className="space-y-4">
      <Banner icon={Wallet} kicker={navKicker("caisse")} title="Chaque franc encaissé sur le terrain revient au dépôt"
        text="Les espèces encaissées par les vendeurs-livreurs dans l'application s'additionnent ici. À leur retour, comptez, enregistrez la remise : l'écart est tracé et le compteur repart à zéro." />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={Banknote} label="Espèces sur le terrain" value={fmtCFA(pending.data.total)} tone={pending.data.total ? "amber" : "green"} sub={`${fmt(waiting.length)} commercial(aux)`} />
        <KpiCard icon={AlertTriangle} label="Non remises depuis 2 jours ou plus" value={fmt(late.length)} tone={late.length ? "red" : "green"} sub={late.map((r) => r.vendor.name).join(", ") || "Rien en retard"} />
        <KpiCard icon={HandCoins} label="Remis sur 30 jours" value={fmtCFA(history.data.counted)} tone="blue"
          sub={history.data.gap ? `Écart cumulé ${history.data.gap > 0 ? "+" : "−"}${fmtCFA(Math.abs(history.data.gap))}` : "Aucun écart"} />
      </div>
      <ErrorBox message={pending.error || history.error} />
      <Panel icon={Banknote} title="À remettre">
        {pending.loading && !pending.data.rows.length ? <Loading /> : !waiting.length ? (
          <Empty icon={Wallet} title="Aucune espèce en attente" text="Tous les encaissements en espèces ont été remis." />
        ) : (
          <Table rows={waiting} columns={[
            { key: "vendor", label: "Vendeur-livreur", render: (r) => <span><b>{r.vendor.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.distributor} · {r.vendor.phone}</span></span> },
            { key: "payments", label: "Encaissements", render: (r) => fmt(r.payments) },
            { key: "oldest", label: "Plus ancien", render: (r) => <span>{fmtDateTime(r.oldest!)}{ageDays(r.oldest) >= 2 && <> <Chip label={`${ageDays(r.oldest)} j`} tone="red" /></>}</span> },
            { key: "amount", label: "Montant", align: "right", render: (r) => <b>{fmtCFA(r.amount)}</b> },
            { key: "x", label: "", render: (r) => can("create") ? <button style={{ ...btn(C.green), padding: "5px 10px" }} onClick={() => setOpen(r)}><HandCoins size={12} /> Recevoir</button> : null },
          ]} />
        )}
      </Panel>
      <Panel icon={History} title="Remises des 30 derniers jours">
        {!history.data.rows.length ? <Empty icon={History} title="Aucune remise" /> : (
          <Table rows={history.data.rows} columns={[
            { key: "received_at", label: "Date", render: (h) => fmtDateTime(h.received_at) },
            { key: "vendor", label: "Vendeur-livreur", render: (h) => h.vendor.name },
            { key: "expected", label: "Attendu", align: "right", render: (h) => fmtCFA(h.amount_expected) },
            { key: "counted", label: "Compté", align: "right", render: (h) => fmtCFA(h.amount_counted) },
            { key: "gap", label: "Écart", align: "right", render: (h) => h.gap ? <b style={{ color: h.gap < 0 ? C.redTx : C.amberTx }}>{h.gap > 0 ? "+" : "−"}{fmtCFA(Math.abs(h.gap))}</b> : <Chip label="Juste" tone="green" /> },
            { key: "note", label: "Note", render: (h) => <span style={{ fontSize: 11 }}>{h.note}<br /><span style={{ color: C.muted }}>Reçu par {h.received_by}</span></span> },
          ]} />
        )}
      </Panel>
      {open && <HandoverModal row={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); pending.reload(); history.reload(); }} />}
    </div>
  );
}
