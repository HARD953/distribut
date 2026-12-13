"use client";
/**
 * Stock & produits › Lots & dates limites : lots reçus dans les dépôts avec leur date limite. Le stock restant
 * de chaque produit est réparti sur ses lots en « premier périmé, premier sorti » : on voit le lot à vendre en
 * premier, ce qui est périmé ou proche de sa date, et la valeur à risque.
 * API : /stock-lots/, /performance/options/ (dépôts), /pricing/tiers/ (produits d'un dépôt).
 */
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import { AlertTriangle, CalendarClock, Plus, Route, Trash2 } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { Select } from "./ui/inputs";

interface Lot {
  id: number; variant: number; product: string; format: string; distributor: { id: number; name: string }; lot_number: string;
  expiry_date: string; days_left: number; received: number; remaining: number; received_at: string; note: string;
  status: "perime" | "critique" | "attention" | "ok" | "ecoule"; value_at_risk: number; sell_first?: boolean;
}
interface Data { rows: Lot[]; summary: { perime: number; critique: number; attention: number; value_at_risk: number } }

const STATUS: Record<Lot["status"], [string, Tone]> = {
  perime: ["Périmé", "red"], critique: ["15 jours ou moins", "red"], attention: ["45 jours ou moins", "amber"],
  ok: ["Date lointaine", "green"], ecoule: ["Écoulé", "grey"],
};

function LotModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [f, setF] = useState({ distributor: "", variant: "", lot_number: "", expiry_date: "", quantity: "", received_at: new Date().toISOString().slice(0, 10), note: "" });
  const products = useApi<{ rows: { id: number; product: string; format: string }[] }>(f.distributor ? "/pricing/tiers/" : null, { distributor: f.distributor }, { rows: [] });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const submit = async () => {
    setBusy(true); setError(null);
    try { await apiSend("post", "/stock-lots/", { ...f, variant: Number(f.variant), quantity: Number(f.quantity) }); onDone(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Enregistrer un lot reçu" onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !f.variant || !f.lot_number || !f.expiry_date || !f.quantity} onClick={submit}>Enregistrer</button>
    </>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Dépôt"><Select style={inputStyle} value={f.distributor} onChange={(e) => set({ distributor: e.target.value, variant: "" })}>
            <option value="">Choisir…</option>{options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="Produit"><Select style={inputStyle} value={f.variant} disabled={!f.distributor} onChange={(e) => set({ variant: e.target.value })}>
            <option value="">Choisir…</option>{products.data.rows?.map((p) => <option key={p.id} value={p.id}>{p.product} {p.format}</option>)}</Select></Field>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Numéro de lot" hint="Imprimé sur le carton."><input style={inputStyle} value={f.lot_number} onChange={(e) => set({ lot_number: e.target.value })} /></Field>
          <Field label="Date limite"><input type="date" style={inputStyle} value={f.expiry_date} onChange={(e) => set({ expiry_date: e.target.value })} /></Field>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Quantité reçue"><input type="number" min="1" style={inputStyle} value={f.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
          <Field label="Reçu le"><input type="date" style={inputStyle} value={f.received_at} onChange={(e) => set({ received_at: e.target.value })} /></Field>
        </div>
        <Field label="Note (facultatif)"><input style={inputStyle} value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

interface Trace { lot: { lot_number: string; expiry_date: string; received: number; product: string }; shipped: number; clients: number;
  rows: { order: number; date: string; status_label: string; kind: string; quantity: number;
    buyer: { name: string; commune: string; phone: string | null } | null }[] }

/** Où est parti un lot : chaque commande et chaque client qui l'a reçu (rappel de produits). */
function TraceModal({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const t = useApi<Trace | null>(`/stock-lots/${lot.id}/trace/`, {}, null);
  return (
    <Modal title={`Lot ${lot.lot_number} · ${lot.product}`} width={760} onClose={onClose}>
      <ErrorBox message={t.error} />
      {!t.data ? <Loading /> : (
        <div className="space-y-3">
          <p style={{ fontSize: 12, color: C.sub }}><b>{fmt(t.data.shipped)}</b> unité(s) sorties de ce lot vers <b>{fmt(t.data.clients)}</b> client(s),
            à partir des commandes parties du dépôt (premier périmé, premier sorti). Pour un rappel, appelez ces clients.</p>
          <Table rows={t.data.rows.map((r, i) => ({ ...r, id: i }))} empty={<Empty icon={Route} title="Aucune sortie enregistrée pour ce lot" />} columns={[
            { key: "order", label: "Commande", render: (r) => <span>#{r.order}<br /><span style={{ fontSize: 10, color: C.muted }}>{fmtDate(r.date)} · {r.status_label}</span></span> },
            { key: "buyer", label: "Client", render: (r) => r.buyer ? <span><b>{r.buyer.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.buyer.commune}{r.buyer.phone ? ` · ${r.buyer.phone}` : ""}</span></span>
              : <span style={{ color: C.muted }}>{r.kind === "dotation" ? "Camion d'un vendeur-livreur" : "—"}</span> },
            { key: "quantity", label: "Unités", align: "right", render: (r) => fmt(r.quantity) },
          ]} />
        </div>
      )}
    </Modal>
  );
}

export default function LotsManagement() {
  const can = useRights("inventaire");
  const [status, setStatus] = useState<"" | "perime" | "critique" | "attention">("");
  const data = useApi<Data>("/stock-lots/", status ? { status } : {}, { rows: [], summary: { perime: 0, critique: 0, attention: 0, value_at_risk: 0 } });
  const all = useApi<Data>("/stock-lots/", {}, { rows: [], summary: { perime: 0, critique: 0, attention: 0, value_at_risk: 0 } });
  const [adding, setAdding] = useState(false);
  const [tracing, setTracing] = useState<Lot | null>(null);
  const remove = async (l: Lot) => { await apiSend("delete", `/stock-lots/${l.id}/`); data.reload(); all.reload(); };
  const s = all.data.summary;
  return (
    <div className="space-y-4">
      <Banner icon={CalendarClock} kicker={navKicker("lots")} title="Vendre d'abord ce qui périme d'abord"
        text="Enregistrez les lots reçus avec leur date limite. Le stock de chaque produit est réparti sur ses lots en « premier périmé, premier sorti » : le lot à vendre en premier est signalé, et les dates proches remontent dans les alertes."
        actions={can("create") ? <button style={btn("#fff", C.navy)} onClick={() => setAdding(true)}><Plus size={13} /> Lot reçu</button> : undefined} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <KpiCard icon={AlertTriangle} label="Unités périmées" value={fmt(s.perime)} tone={s.perime ? "red" : "green"} sub="Encore en stock : à retirer" />
        <KpiCard label="Date limite sous 15 jours" value={fmt(s.critique)} tone={s.critique ? "red" : "green"} sub="À écouler en priorité" />
        <KpiCard label="Date limite sous 45 jours" value={fmt(s.attention)} tone={s.attention ? "amber" : "green"} sub="À surveiller" />
        <KpiCard label="Valeur à risque" value={fmtCFA(s.value_at_risk)} tone="violet" sub="Périmé + moins de 15 jours, au prix du dépôt" />
      </div>
      <Panel icon={CalendarClock} title="Lots" right={<Tabs value={status} onChange={setStatus} items={[
        { value: "", label: "Tous" }, { value: "perime", label: "Périmés" }, { value: "critique", label: "Sous 15 jours" }, { value: "attention", label: "Sous 45 jours" },
      ]} />}>
        {data.loading && !data.data.rows.length ? <Loading /> : !data.data.rows.length ? (
          <Empty icon={CalendarClock} title="Aucun lot" text="Enregistrez les lots à leur arrivée au dépôt (numéro et date limite figurent sur le carton)." />
        ) : (
          <Table rows={data.data.rows} columns={[
            { key: "product", label: "Produit", render: (l) => <span><b>{l.product} {l.format}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{l.distributor.name}</span></span> },
            { key: "lot", label: "Lot", render: (l) => <span>{l.lot_number}{l.sell_first && <><br /><Chip label="À vendre en premier" tone="blue" /></>}</span> },
            { key: "expiry", label: "Date limite", render: (l) => <span>{fmtDate(l.expiry_date)}<br /><span style={{ fontSize: 10, color: C.muted }}>{l.days_left < 0 ? `dépassée de ${-l.days_left} j` : `dans ${l.days_left} j`}</span></span> },
            { key: "remaining", label: "Restant / reçu", align: "right", render: (l) => <span><b>{fmt(l.remaining)}</b> / {fmt(l.received)}</span> },
            { key: "risk", label: "Valeur à risque", align: "right", render: (l) => l.value_at_risk ? fmtCFA(l.value_at_risk) : "—" },
            { key: "status", label: "", render: (l) => <Chip label={STATUS[l.status][0]} tone={STATUS[l.status][1]} /> },
            { key: "x", label: "", render: (l) => <div className="flex gap-1">
              <button style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => setTracing(l)}><Route size={12} /> Où est-il parti ?</button>
              {can("delete") && <button title="Supprimer le lot" style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => remove(l)}><Trash2 size={12} /></button>}
            </div> },
          ]} />
        )}
      </Panel>
      {tracing && <TraceModal lot={tracing} onClose={() => setTracing(null)} />}
      {adding && <LotModal onClose={() => setAdding(false)} onDone={() => { setAdding(false); data.reload(); all.reload(); }} />}
    </div>
  );
}
