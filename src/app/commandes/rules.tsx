"use client";
/**
 * Commandes › règles et suites d'une commande :
 *   CancelModal        motif d'annulation (obligatoire)
 *   OrderFollowUp      dans le détail : validation par un responsable, reliquat dû, lots, prix figé, programmation
 *   PolicyPanel        règles de commande d'un fournisseur (minimum, frais, jours, impayés, validation, facturation)
 *   SchedulesPanel     commandes programmées (passées automatiquement les jours choisis)
 */
import React, { useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, PackageX, Repeat, Save, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { C, Chip, Empty, ErrorBox, Field, Loading, Modal, Panel, Table, btn, btnGhost, fmt, fmtDate, inputStyle, useApi } from "../ui/kit";
import { Select } from "../ui/inputs";
import { useRights } from "../ui/rights";
import { approveOrder, backorder, deleteSchedule, fetchCancelReasons, fetchPolicy, fetchSchedules, savePolicy, scheduleFromOrder,
  updateSchedule, type Policy, type Schedule } from "./api";
import type { Order } from "./logic";

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function DayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {DAYS.map((d, i) => {
        const on = value.includes(i);
        return (
          <button key={d} type="button" onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())} aria-pressed={on}
            style={{ fontSize: 12, fontWeight: 700, padding: "5px 10px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit",
              border: `1px solid ${on ? C.blue : C.line}`, background: on ? C.blue : "#fff", color: on ? "#fff" : C.sub }}>{d}</button>
        );
      })}
    </div>
  );
}

/** Motif d'annulation : la liste des motifs courants, ou un motif libre. */
export function CancelModal({ order, onClose, onConfirm }: { order: Order; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) {
  const [reasons, setReasons] = useState<string[]>([]);
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { fetchCancelReasons().then(setReasons).catch(() => setReasons(["Autre"])); }, []);
  const reason = choice === "Autre" ? other.trim() : choice;
  const submit = async () => {
    setBusy(true); setError(null);
    try { await onConfirm(reason); } catch (e: any) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`Annuler la commande #${order.id}`} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Garder la commande</button>
      <button style={btn(C.red)} disabled={busy || !reason} onClick={submit}><XCircle size={13} /> Annuler la commande</button></>}>
      <div className="space-y-3">
        <ErrorBox message={error} />
        <p style={{ fontSize: 12, color: C.sub }}>Le stock réservé revient au fournisseur et le reliquat éventuel n'est plus dû. Le motif est
          enregistré dans l'historique et compté dans les motifs d'annulation du mois.</p>
        <Field label="Motif">
          <Select style={inputStyle} value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">Choisir…</option>{reasons.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
        </Field>
        {choice === "Autre" && <Field label="Précisez"><input style={inputStyle} value={other} onChange={(e) => setOther(e.target.value)} /></Field>}
      </div>
    </Modal>
  );
}

/** Suites d'une commande, dans son détail. */
export function OrderFollowUp({ order, onChanged }: { order: Order; onChanged: (o?: Order) => void }) {
  const can = useRights("commande");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [days, setDays] = useState<number[] | null>(null);
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true); setError(null); setInfo(null);
    try { const r = await fn(); if (done) setInfo(done); onChanged(r && typeof r === "object" && "id" in (r as any) ? (r as Order) : undefined); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const owed = order.items.filter((i) => (i.quantity_backorder ?? 0) > 0);
  const shipped = order.items.filter((i) => i.lots?.length);
  const box: React.CSSProperties = { padding: 12, borderRadius: 12, border: `1px solid ${C.line}`, fontSize: 12 };
  return (
    <div className="space-y-2">
      <ErrorBox message={error} onClose={() => setError(null)} />
      {info && <div style={{ ...box, background: C.greenBg, color: C.greenTx, border: "none" }}>{info}</div>}

      {order.approval_status === "a_valider" && (
        <div style={{ ...box, background: C.amberBg, border: "none" }} className="flex flex-wrap items-center gap-2">
          <ShieldCheck size={15} style={{ color: C.amberTx }} />
          <span style={{ flex: 1, color: C.amberTx }}><b>À valider par un responsable</b> : le montant dépasse le seuil du fournisseur. Elle ne
            peut pas être confirmée ni livrée avant. La personne qui l'a passée ne peut pas la valider.</span>
          {can("update") && <>
            <button style={btn(C.green)} disabled={busy} onClick={() => run(() => approveOrder(order.id, true), "Commande validée.")}><CheckCircle2 size={13} /> Valider</button>
            <button style={btnGhost} disabled={busy} onClick={() => { const note = window.prompt("Motif du refus ?") ?? ""; if (note.trim()) run(() => approveOrder(order.id, false, note), "Commande refusée et annulée."); }}>Refuser</button>
          </>}
        </div>
      )}
      {order.approval_status && order.approval_status !== "a_valider" && (
        <div style={{ ...box, color: C.sub }}>{order.approval_status_label}{order.approval_note ? ` : ${order.approval_note}` : ""}</div>
      )}
      {order.status === "cancelled" && order.cancel_reason && (
        <div style={{ ...box, background: C.redBg, color: C.redTx, border: "none" }}><b>Annulée</b> : {order.cancel_reason}</div>
      )}

      {owed.length > 0 && order.status !== "cancelled" && (
        <div style={{ ...box, background: C.pale, border: "none" }}>
          <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 6 }}>
            <PackageX size={15} style={{ color: C.blue }} />
            <b style={{ flex: 1, color: C.text }}>Reliquat dû au client ({fmt(order.backorder_units ?? 0)} unité(s))</b>
            {can("create") && <>
              <button style={btn(C.blue)} disabled={busy} onClick={() => run(() => backorder(order.id, "deliver"), "Commande de reliquat créée avec le stock disponible, au prix de la commande d'origine.")}>Livrer le reliquat</button>
              <button style={btnGhost} disabled={busy} onClick={() => { const r = window.prompt("Pourquoi abandonner le reliquat ?") ?? ""; if (r.trim()) run(() => backorder(order.id, "drop", r)); }}>Abandonner</button>
            </>}
          </div>
          {owed.map((i) => <div key={i.id} style={{ color: C.sub }}>{i.quantity_backorder} × {i.name || i.product_name}</div>)}
        </div>
      )}
      {(order.backorder_of || (order.backorders?.length ?? 0) > 0) && (
        <div style={{ ...box, color: C.sub }}>
          {order.backorder_of && <>Reliquat de la commande <b>#{order.backorder_of}</b>. </>}
          {(order.backorders?.length ?? 0) > 0 && <>Reliquat livré par la commande {order.backorders!.map((b) => `#${b}`).join(", ")}.</>}
        </div>
      )}

      {shipped.length > 0 && (
        <div style={box}>
          <b style={{ color: C.text }}>Lots expédiés</b> <span style={{ color: C.muted }}>(premier périmé, premier sorti)</span>
          {shipped.map((i) => (
            <div key={i.id} style={{ color: C.sub, marginTop: 4 }}>{i.name || i.product_name} : {i.lots!.map((l) => `${l.quantity} du lot ${l.lot} (DLC ${fmtDate(l.expiry_date)})`).join(" · ")}</div>
          ))}
        </div>
      )}

      <div style={{ ...box, color: C.muted }}>
        Les prix sont figés à la commande : un changement de tarif ou de promotion après la commande ne la modifie pas
        (un reliquat est livré au prix d'origine).
      </div>

      {order.kind !== "dotation" && order.buyer_pos && can("create") && (
        days === null ? (
          <button style={btnGhost} onClick={() => setDays([])}><Repeat size={13} /> Programmer cette commande chaque semaine</button>
        ) : (
          <div style={box} className="space-y-2">
            <b style={{ color: C.text }}>Repasser automatiquement cette commande les jours choisis</b>
            <DayPicker value={days} onChange={setDays} />
            <div className="flex gap-2">
              <button style={btn(C.blue)} disabled={busy || !days.length} onClick={() => run(() => scheduleFromOrder(order.id, days), "Commande programmée : voir l'onglet « Commandes programmées ».").then(() => setDays(null))}>Programmer</button>
              <button style={btnGhost} onClick={() => setDays(null)}>Annuler</button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

/** Règles de commande d'un fournisseur (onglet « Règles de commande »). */
export function PolicyPanel() {
  const can = useRights("commande");
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [distributor, setDistributor] = useState("");
  const [p, setP] = useState<Policy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { const d = options.data?.distributors[0]; if (!distributor && d) setDistributor(String(d.id)); }, [options.data, distributor]);
  useEffect(() => { if (distributor) { setP(null); setSaved(false); fetchPolicy(Number(distributor)).then(setP).catch((e) => setError(e.message)); } }, [distributor]);
  const save = async () => {
    if (!p) return;
    setError(null); setSaved(false);
    try { setP(await savePolicy(p)); setSaved(true); } catch (e: any) { setError(e.message); }
  };
  const num = (k: keyof Policy) => (
    <input type="number" min={0} style={inputStyle} value={(p?.[k] as number) || ""} placeholder="0" disabled={!can("update")}
      onChange={(e) => p && setP({ ...p, [k]: Number(e.target.value) })} />
  );
  return (
    <div style={{ padding: 16 }} className="space-y-3">
      <ErrorBox message={error} onClose={() => setError(null)} />
      <p style={{ fontSize: 12, color: C.muted, maxWidth: 760 }}>Ces règles s'appliquent à chaque commande que ce distributeur reçoit (application Commerce,
        prévente des vendeurs-livreurs, dashboard, commandes programmées). Mettez 0 pour désactiver une règle.</p>
      <Field label="Fournisseur"><Select style={{ ...inputStyle, maxWidth: 360 }} value={distributor} onChange={(e) => setDistributor(e.target.value)}>
        {options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
      {!p ? <Loading /> : (
        <>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <Field label="Commande minimum (FCFA)">{num("min_amount")}</Field>
            <Field label="Frais de livraison (FCFA)">{num("delivery_fee")}</Field>
            <Field label="Livraison offerte à partir de (FCFA)">{num("free_delivery_from")}</Field>
            <Field label="Validation par un responsable au-delà de (FCFA)">{num("approval_threshold")}</Field>
            <Field label="Bloquer un client si un impayé a plus de (jours)">{num("block_unpaid_days")}</Field>
          </div>
          <Field label="Jours de livraison (aucun = tous les jours)"><DayPicker value={p.delivery_weekdays} onChange={(v) => setP({ ...p, delivery_weekdays: v })} /></Field>
          {p.nature === "distributeur_principal" && (
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.sub }}>
              <input type="checkbox" checked={p.invoice_secondaries} disabled={!can("update")} onChange={(e) => setP({ ...p, invoice_secondaries: e.target.checked })} />
              Facturer les commandes des secondaires (décochez si ce sont des dépôts du même groupe : un bon de transfert suffit)
            </label>
          )}
          {can("update") && <div className="flex items-center gap-3">
            <button style={btn(C.blue)} onClick={save}><Save size={13} /> Enregistrer</button>
            {saved && <span style={{ fontSize: 12, color: C.green }}>Règles enregistrées.</span>}
          </div>}
        </>
      )}
    </div>
  );
}

/** Commandes programmées (onglet). */
export function SchedulesPanel() {
  const can = useRights("commande");
  const [rows, setRows] = useState<Schedule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => fetchSchedules().then(setRows).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const act = async (fn: () => Promise<unknown>) => { try { await fn(); load(); } catch (e: any) { setError(e.message); } };
  return (
    <div style={{ padding: 16 }} className="space-y-3">
      <ErrorBox message={error} onClose={() => setError(null)} />
      <p style={{ fontSize: 12, color: C.muted, maxWidth: 760 }}>Chaque commande programmée est repassée automatiquement les jours choisis, avec le stock
        disponible (le manque devient un reliquat). Pour en créer une, ouvrez une commande et cliquez « Programmer cette commande chaque semaine ».</p>
      {!rows ? <Loading /> : (
        <Table rows={rows} empty={<Empty icon={CalendarClock} title="Aucune commande programmée" />} columns={[
          { key: "buyer", label: "Client → fournisseur", render: (s) => <span><b>{s.buyer.name}</b> → {s.supplier.name}</span> },
          { key: "lines", label: "Produits", render: (s) => <span style={{ fontSize: 11 }}>{s.lines.map((l) => `${l.quantity} × ${l.product}`).join(", ")}</span> },
          { key: "days", label: "Jours", render: (s) => s.days_label },
          { key: "last", label: "Dernier passage", render: (s) => s.last_run ? <span>{fmtDate(s.last_run)}{s.last_order && ` · #${s.last_order}`}
            {s.last_error && <><br /><span style={{ fontSize: 10, color: C.red }}>{s.last_error}</span></>}</span> : "—" },
          { key: "active", label: "État", render: (s) => <Chip label={s.active ? "Active" : "En pause"} tone={s.active ? "green" : "grey"} /> },
          { key: "x", label: "", render: (s) => can("update") ? <div className="flex gap-1">
            <button style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => act(() => updateSchedule(s.id, { active: !s.active }))}>{s.active ? "Mettre en pause" : "Reprendre"}</button>
            <button style={{ ...btnGhost, padding: "5px 8px" }} aria-label="Supprimer" onClick={() => window.confirm("Supprimer cette commande programmée ?") && act(() => deleteSchedule(s.id))}><Trash2 size={12} /></button>
          </div> : null },
        ]} />
      )}
    </div>
  );
}

/** Motifs d'annulation du mois, pour comprendre les ventes perdues. */
export function CancelReasons({ rows }: { rows: { reason: string; count: number }[] }) {
  if (!rows.length) return null;
  return (
    <Panel icon={XCircle} title="Motifs d'annulation du mois">
      <div className="flex flex-wrap gap-2">{rows.map((r) => <Chip key={r.reason} label={`${r.reason} · ${r.count}`} tone="grey" />)}</div>
    </Panel>
  );
}

