"use client";
/**
 * Commandes & livraisons › Achats au fabricant : bons de commande du dépôt au fabricant (quantités suggérées d'après le
 * rythme des ventes), envoi, puis livraison confiée à un vendeur-livreur (tournée, voir Livraisons) qui
 * l'enlève chez le fabricant ; la réception (une ou plusieurs fois, lot et date limite) se confirme à cette livraison.
 * API : /supplier-orders/, /supplier-orders/<id>/, /supplier-orders/<id>/send|cancel|receive/, /supplier-orders/options/.
 */
import { navKicker } from "./ui/navigation";
import React, { useEffect, useState } from "react";
import { PackagePlus, Plus, Printer, Send, ShoppingCart, Trash2, Truck } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiGet, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { day, esc, money, printHtml } from "./ui/printDoc";
import { Select } from "./ui/inputs";
import { NewRunModal } from "./LivraisonsManagement";
import { PosName } from "./ui/PosPhoto";

type Status = "brouillon" | "envoyee" | "partielle" | "recue" | "annulee";
interface PO { id: number; number: string; status: Status; status_label: string; distributor: { id: number; name: string };
  supplier: { id: number; name: string }; expected_date: string | null; note: string; created_at: string; sent_at: string | null;
  amount: number; quantity: number; received: number; to_assign: boolean;
  delivery: { run: number; status: "a_livrer" | "livree" | "echec"; status_label: string; run_status: string; driver: string;
    date: string; recipient_name: string; delivered_at: string | null } | null }
interface POLine { id: number; variant: number; product: string; format: string; quantity: number; unit_cost: number; received: number; remaining: number }
interface PODetail extends PO { lines: POLine[] }
interface Options { distributor: { id: number; name: string }; suppliers: { id: number; name: string }[];
  variants: { id: number; product: string; format: string; stock: number; price: number }[];
  suggestions: { variant: number; product: string; format: string; stock: number; per_day: number; days: number | null; suggested: number }[] }

const EMPTY_RECEIPT = { quantity: "", lot_number: "", expiry_date: "" };
const TONE: Record<Status, Tone> = { brouillon: "grey", envoyee: "blue", partielle: "amber", recue: "green", annulee: "grey" };

function printPO(po: PODetail) {
  printHtml(po.number, `<div class="row"><div><h1>BON DE COMMANDE</h1><b>N° ${esc(po.number)}</b>
    <div class="muted">Date : ${day(po.sent_at || po.created_at)}${po.expected_date ? ` · Livraison souhaitée : ${day(po.expected_date)}` : ""}</div></div></div>
    <div class="row" style="margin-top:18px"><div class="box"><h3>Acheteur</h3><b>${esc(po.distributor.name)}</b></div>
    <div class="box"><h3>Fournisseur</h3><b>${esc(po.supplier.name)}</b></div></div>
    <table><thead><tr><th>Produit</th><th class="r">Quantité</th><th class="r">Prix d'achat</th><th class="r">Montant</th></tr></thead><tbody>
    ${po.lines.map((l) => `<tr><td>${esc(l.product)} ${esc(l.format)}</td><td class="r">${fmt(l.quantity)}</td><td class="r">${money(l.unit_cost)}</td><td class="r">${money(l.quantity * l.unit_cost)}</td></tr>`).join("")}
    </tbody></table><table class="totals"><tbody><tr class="grand"><td>Total</td><td class="r">${money(po.amount)}</td></tr></tbody></table>
    ${po.note ? `<div class="foot">${esc(po.note)}</div>` : ""}`);
}

function NewPOModal({ onClose, onDone }: { onClose: () => void; onDone: (id: number) => void }) {
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [distributor, setDistributor] = useState("");
  const [opts, setOpts] = useState<Options | null>(null);
  const [supplier, setSupplier] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [expected, setExpected] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<{ variant: string; quantity: string; unit_cost: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { const d = options.data?.distributors[0]; if (!distributor && d) setDistributor(String(d.id)); }, [options.data, distributor]);
  useEffect(() => {
    if (!distributor) return;
    setOpts(null);
    apiGet<Options>("/supplier-orders/options/", { distributor }).then((o) => {
      setOpts(o);
      setLines(o.suggestions.map((s) => ({ variant: String(s.variant), quantity: String(s.suggested), unit_cost: "" })));
    }).catch((e) => setError(e.message));
  }, [distributor]);
  const set = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((t, l) => t + Number(l.quantity || 0) * Number(l.unit_cost || 0), 0);
  const submit = async () => {
    try {
      const po = await apiSend<PO>("post", "/supplier-orders/", { distributor, supplier: supplier === "new" ? null : supplier,
        supplier_name: supplier === "new" ? supplierName : "", expected_date: expected || null, note,
        lines: lines.filter((l) => l.variant && Number(l.quantity) > 0).map((l) => ({ variant: Number(l.variant), quantity: Number(l.quantity), unit_cost: Number(l.unit_cost || 0) })) });
      onDone(po.id);
    } catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title="Nouveau bon de commande fournisseur" width={780} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={!supplier || !lines.length} onClick={submit}>Créer le brouillon · {fmtCFA(total)}</button></>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <Field label="Dépôt"><Select style={inputStyle} value={distributor} onChange={(e) => setDistributor(e.target.value)}>
            {options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="Fournisseur"><Select style={inputStyle} value={supplier} onChange={(e) => setSupplier(e.target.value)}>
            <option value="">Choisir…</option>{opts?.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="new">+ Nouveau fournisseur</option></Select></Field>
          {supplier === "new" && <Field label="Nom du fournisseur"><input style={inputStyle} value={supplierName} onChange={(e) => setSupplierName(e.target.value)} /></Field>}
          <Field label="Livraison souhaitée"><input type="date" style={inputStyle} value={expected} onChange={(e) => setExpected(e.target.value)} /></Field>
        </div>
        {opts && opts.suggestions.length > 0 && <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>
          Lignes pré-remplies : produits à moins de 3 semaines de stock au rythme des ventes des 30 derniers jours. Ajustez librement.</p>}
        {!opts ? <Loading /> : (
          <div className="space-y-2">
            {lines.map((l, i) => {
              const sug = opts.suggestions.find((s) => String(s.variant) === l.variant);
              return (
                <div key={i} className="flex gap-2 items-end">
                  <Field label={i ? "" : "Produit"}><Select style={{ ...inputStyle, minWidth: 260 }} value={l.variant} onChange={(e) => set(i, { variant: e.target.value })}>
                    <option value="">Choisir…</option>{opts.variants.map((v) => <option key={v.id} value={v.id}>{v.product} {v.format} (stock {v.stock})</option>)}</Select></Field>
                  <Field label={i ? "" : "Quantité"}><input type="number" style={{ ...inputStyle, width: 90 }} value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} /></Field>
                  <Field label={i ? "" : "Prix d'achat"}><input type="number" style={{ ...inputStyle, width: 110 }} value={l.unit_cost} onChange={(e) => set(i, { unit_cost: e.target.value })} /></Field>
                  <button style={{ ...btnGhost, padding: "8px" }} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={13} /></button>
                  {sug && <span style={{ fontSize: 10, color: C.muted, paddingBottom: 10 }}>{sug.per_day}/jour · {sug.days ?? "—"} j de stock</span>}
                </div>
              );
            })}
            <button style={btnGhost} onClick={() => setLines([...lines, { variant: "", quantity: "", unit_cost: "" }])}><Plus size={13} /> Ajouter un produit</button>
          </div>
        )}
        <Field label="Note pour le fournisseur"><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/** Où en est la livraison d'un achat : à confier, confié à quelqu'un, livré. */
export function DeliveryChip({ p }: { p: Pick<PO, "status" | "to_assign" | "delivery"> }) {
  if (p.to_assign) return <Chip label="À confier à un livreur" tone="amber" />;
  if (p.delivery?.status === "a_livrer") return <Chip label={`En livraison · ${p.delivery.driver || "livreur"}`} tone="blue" />;
  if (p.delivery?.status === "livree") return <Chip label={`Livré · reçu par ${p.delivery.recipient_name}`} tone="green" />;
  return <span style={{ color: C.muted }}>—</span>;
}

function PODetailModal({ id, onClose, onChange }: { id: number; onClose: () => void; onChange: () => void }) {
  const can = useRights("inventaire");
  const data = useApi<PODetail | null>(`/supplier-orders/${id}/`, {}, null);
  const [assigning, setAssigning] = useState(false);
  const [rec, setRec] = useState<Record<number, { quantity: string; lot_number: string; expiry_date: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const po = data.data;
  const act = async (action: "send" | "cancel" | "receive") => {
    try {
      const body = action === "receive" ? { receipts: Object.entries(rec).filter(([, r]) => Number(r.quantity) > 0)
        .map(([line, r]) => ({ line: Number(line), quantity: Number(r.quantity), lot_number: r.lot_number, expiry_date: r.expiry_date || null })) } : {};
      data.setData(await apiSend<PODetail>("post", `/supplier-orders/${id}/${action}/`, body)); setRec({}); onChange();
    } catch (e: any) { setError(e.message); }
  };
  // La réception se confirme quand l'achat est en livraison (confié à un vendeur-livreur)
  const receiving = po && ["envoyee", "partielle"].includes(po.status) && po.delivery?.status === "a_livrer" && can("update");
  const setR = (line: number, patch: Partial<{ quantity: string; lot_number: string; expiry_date: string }>) =>
    setRec({ ...rec, [line]: { ...EMPTY_RECEIPT, ...rec[line], ...patch } });
  return (
    <Modal title={po ? `${po.number} · ${po.supplier.name}` : "Bon de commande"} width={860} onClose={onClose} footer={po && <>
      <button style={btnGhost} onClick={() => printPO(po)}><Printer size={13} /> Imprimer</button>
      {["brouillon", "envoyee"].includes(po.status) && can("update") && <button style={btnGhost} onClick={() => confirm("Annuler ce bon de commande ?") && act("cancel")}>Annuler</button>}
      {po.status === "brouillon" && can("update") && <button style={btn(C.blue)} onClick={() => act("send")}><Send size={13} /> Marquer envoyé</button>}
      {po.to_assign && can("update") && <button style={btn(C.blue)} onClick={() => setAssigning(true)}><Truck size={13} /> Confier à un livreur</button>}
      {receiving && <button style={btn(C.green)} onClick={() => act("receive")}><PackagePlus size={13} /> Confirmer la réception</button>}</>}>
      <ErrorBox message={error || data.error} onClose={() => setError(null)} />
      {!po ? <Loading /> : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-center" style={{ fontSize: 12 }}>
            <Chip label={po.status_label} tone={TONE[po.status]} /> <PosName id={po.distributor.id} name={po.distributor.name} size={26} />
            <span>· {fmt(po.received)}/{fmt(po.quantity)} reçus · {fmtCFA(po.amount)}</span>
            {po.expected_date && <span>· attendu le {fmtDate(po.expected_date)}</span>}
            <DeliveryChip p={po} />
          </div>
          {po.to_assign && <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>Un achat se livre : confiez-le à un vendeur-livreur, qui l'enlève chez le fabricant et le livre au dépôt. La réception se confirme à son arrivée, dans l'application ou ici.</p>}
          {receiving && <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>En livraison avec {po.delivery?.driver || "le livreur"} (tournée n° {po.delivery?.run}). À l'arrivée, saisissez ce qui est reçu (le reste repartira dans une autre livraison). Le lot et la date limite alimentent le suivi des péremptions.</p>}
          <Table rows={po.lines} columns={[
            { key: "product", label: "Produit", render: (l) => <b>{l.product} {l.format}</b> },
            { key: "quantity", label: "Commandé", align: "right", render: (l) => fmt(l.quantity) },
            { key: "unit_cost", label: "Prix", align: "right", render: (l) => fmtCFA(l.unit_cost) },
            { key: "received", label: "Reçu", align: "right", render: (l) => <span style={{ color: l.remaining ? C.amberTx : C.greenTx }}>{fmt(l.received)}</span> },
            ...(receiving ? [
              { key: "now", label: "Reçu ce jour", render: (l: POLine) => l.remaining ? <input type="number" min={0} max={l.remaining} placeholder={String(l.remaining)} style={{ ...inputStyle, width: 80 }}
                value={rec[l.id]?.quantity ?? ""} onChange={(e) => setR(l.id, { quantity: e.target.value })} /> : null },
              { key: "lot", label: "Lot", render: (l: POLine) => l.remaining ? <input style={{ ...inputStyle, width: 90 }} value={rec[l.id]?.lot_number ?? ""} onChange={(e) => setR(l.id, { lot_number: e.target.value })} /> : null },
              { key: "dlc", label: "Date limite", render: (l: POLine) => l.remaining ? <input type="date" style={{ ...inputStyle, width: 140 }} value={rec[l.id]?.expiry_date ?? ""} onChange={(e) => setR(l.id, { expiry_date: e.target.value })} /> : null },
            ] : []),
          ]} />
        </div>
      )}
      {assigning && po && <NewRunModal preset={{ distributor: po.distributor.id, purchases: [po.id] }} onClose={() => setAssigning(false)}
        onDone={() => { setAssigning(false); data.reload(); onChange(); }} />}
    </Modal>
  );
}

export default function AchatsManagement() {
  const can = useRights("inventaire");
  const [status, setStatus] = useState<"" | Status>("");
  const list = useApi<PO[]>("/supplier-orders/", status ? { status } : {}, []);
  const all = useApi<PO[]>("/supplier-orders/", {}, []);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const reload = () => { list.reload(); all.reload(); };
  const waiting = all.data.filter((p) => ["envoyee", "partielle"].includes(p.status));
  const late = waiting.filter((p) => p.expected_date && p.expected_date < new Date().toISOString().slice(0, 10));
  return (
    <div className="space-y-4">
      <Banner icon={ShoppingCart} kicker={navKicker("achats")} title="Commander au fabricant au bon moment, dans les bonnes quantités"
        text="Le bon de commande se pré-remplit avec les produits qui vont manquer, d'après le rythme des ventes. Une fois envoyé, confiez-le à un vendeur-livreur qui l'enlève chez le fabricant : à son arrivée, la réception est confirmée (lot et date limite compris) et le stock du dépôt monte."
        actions={can("create") ? <button style={btn("#fff", C.navy)} onClick={() => setCreating(true)}><Plus size={13} /> Nouveau bon de commande</button> : undefined} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={Truck} label="Commandes attendues" value={fmt(waiting.length)} tone="blue" sub={fmtCFA(waiting.reduce((t, p) => t + p.amount, 0))} />
        <KpiCard icon={Truck} label="En retard de livraison" value={fmt(late.length)} tone={late.length ? "red" : "green"} sub={late.map((p) => p.supplier.name).join(", ") || "Aucune"} />
        <KpiCard icon={Truck} label="À confier à un livreur" value={fmt(all.data.filter((p) => p.to_assign).length)} tone={all.data.some((p) => p.to_assign) ? "amber" : "green"} sub="Envoyés au fabricant, sans livraison prévue" />
        <KpiCard icon={ShoppingCart} label="Brouillons à envoyer" value={fmt(all.data.filter((p) => p.status === "brouillon").length)} tone="grey" />
      </div>
      <Panel icon={ShoppingCart} title="Bons de commande" right={<Tabs value={status} onChange={setStatus} items={[
        { value: "", label: "Tous" }, { value: "brouillon", label: "Brouillons" }, { value: "envoyee", label: "Envoyés" },
        { value: "partielle", label: "Reçus en partie" }, { value: "recue", label: "Reçus" }]} />}>
        <ErrorBox message={list.error} />
        {list.loading && !list.data.length ? <Loading /> : !list.data.length ? (
          <Empty icon={ShoppingCart} title="Aucun bon de commande" text="Créez un bon de commande : les produits proches de la rupture sont proposés d'office." />
        ) : (
          <Table rows={list.data} onRowClick={(p) => setOpen(p.id)} columns={[
            { key: "number", label: "N°", render: (p) => <span><b>{p.number}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{fmtDate(p.created_at)}</span></span> },
            { key: "supplier", label: "Fournisseur", render: (p) => <span><b>{p.supplier.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{p.distributor.name}</span></span> },
            { key: "expected_date", label: "Attendu le", render: (p) => (p.expected_date ? fmtDate(p.expected_date) : "—") },
            { key: "received", label: "Reçu", render: (p) => `${fmt(p.received)}/${fmt(p.quantity)}` },
            { key: "amount", label: "Montant", align: "right", render: (p) => fmtCFA(p.amount) },
            { key: "status", label: "État", render: (p) => <Chip label={p.status_label} tone={TONE[p.status]} /> },
            { key: "delivery", label: "Livraison", render: (p) => <DeliveryChip p={p} /> },
          ]} />
        )}
      </Panel>
      {creating && <NewPOModal onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); reload(); setOpen(id); }} />}
      {open && <PODetailModal id={open} onClose={() => setOpen(null)} onChange={reload} />}
    </div>
  );
}
