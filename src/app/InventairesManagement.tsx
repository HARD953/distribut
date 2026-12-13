"use client";
/**
 * Stock & produits › Inventaires : comptage physique du dépôt. À l'ouverture, le stock enregistré de chaque produit
 * est figé ; on saisit les quantités comptées (en plusieurs fois si besoin), puis la validation applique les écarts au
 * stock (les ventes faites pendant le comptage restent prises en compte).
 * API : /stock-counts/, /stock-counts/<id>/, /stock-counts/<id>/validate|cancel/.
 */
import { navKicker } from "./ui/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { ClipboardCheck, ClipboardList, Plus, Printer, Save, Search } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDateTime, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { day, esc, printHtml } from "./ui/printDoc";
import { Select } from "./ui/inputs";
import { PosName } from "./ui/PosPhoto";

interface Count { id: number; status: "en_cours" | "valide" | "annule"; status_label: string; note: string;
  distributor: { id: number; name: string }; created_at: string; validated_at: string | null; lines_total: number;
  lines_counted: number; lines_with_gap: number; gap_value: number; shortage_value: number }
interface Line { id: number; product: string; format: string; sku: string; price: number; expected: number; counted: number | null; gap: number | null }
interface Detail extends Count { lines: Line[] }

const TONE: Record<Count["status"], Tone> = { en_cours: "amber", valide: "green", annule: "grey" };

function printSheet(c: Detail) {
  printHtml(`Inventaire ${c.id}`, `<h1>FICHE DE COMPTAGE</h1><div class="muted">${esc(c.distributor.name)} · inventaire n° ${c.id} du ${day(c.created_at)}</div>
    <table><thead><tr><th>Produit</th><th>Référence</th><th class="r">Compté</th></tr></thead><tbody>
    ${c.lines.map((l) => `<tr><td>${esc(l.product)} ${esc(l.format)}</td><td>${esc(l.sku)}</td><td class="r" style="width:120px"></td></tr>`).join("")}
    </tbody></table><div class="row" style="margin-top:20px"><div style="flex:1">Compté par :<div class="sign"></div></div><div style="flex:1">Vérifié par :<div class="sign"></div></div></div>`);
}

function CountModal({ id, onClose, onChange }: { id: number; onClose: () => void; onChange: () => void }) {
  const can = useRights("inventaire");
  const data = useApi<Detail | null>(`/stock-counts/${id}/`, {}, null);
  const [values, setValues] = useState<Record<number, string>>({});
  const [q, setQ] = useState("");
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = data.data;
  useEffect(() => {
    if (c) setValues(Object.fromEntries(c.lines.map((l) => [l.id, l.counted == null ? "" : String(l.counted)])));
  }, [c]);
  const open = c?.status === "en_cours" && can("update");
  const lines = useMemo(() => (c?.lines ?? []).filter((l) => (!q || `${l.product} ${l.format} ${l.sku}`.toLowerCase().includes(q.toLowerCase()))
    && (!onlyGaps || (values[l.id] !== "" && Number(values[l.id]) !== l.expected))), [c, q, onlyGaps, values]);
  const dirty = c ? c.lines.filter((l) => (l.counted == null ? "" : String(l.counted)) !== values[l.id]) : [];
  const save = async () => {
    try { data.setData(await apiSend<Detail>("patch", `/stock-counts/${id}/`, { values: Object.fromEntries(dirty.map((l) => [l.id, values[l.id] === "" ? null : Number(values[l.id])])) })); onChange(); }
    catch (e: any) { setError(e.message); }
  };
  const act = async (action: "validate" | "cancel") => {
    if (!confirm(action === "validate" ? "Appliquer les écarts au stock ? Cette action est définitive." : "Annuler cet inventaire ?")) return;
    try { if (dirty.length) await save(); data.setData(await apiSend<Detail>("post", `/stock-counts/${id}/${action}/`)); onChange(); }
    catch (e: any) { setError(e.message); }
  };
  const live = (l: Line) => (values[l.id] === "" || values[l.id] == null ? null : Number(values[l.id]) - l.expected);
  return (
    <Modal title={c ? `Inventaire n° ${c.id} · ${c.distributor.name}` : "Inventaire"} width={860} onClose={onClose} footer={c && <>
      <button style={btnGhost} onClick={() => printSheet(c)}><Printer size={13} /> Fiche de comptage</button>
      {open && <button style={btnGhost} onClick={() => act("cancel")}>Annuler l'inventaire</button>}
      {open && <button style={btn(C.blue)} disabled={!dirty.length} onClick={save}><Save size={13} /> Enregistrer ({dirty.length})</button>}
      {open && <button style={btn(C.green)} onClick={() => act("validate")}><ClipboardCheck size={13} /> Valider et ajuster le stock</button>}</>}>
      <ErrorBox message={error || data.error} onClose={() => setError(null)} />
      {!c ? <Loading /> : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-center" style={{ fontSize: 12 }}>
            <Chip label={c.status_label} tone={TONE[c.status]} />
            <span>{c.lines_counted}/{c.lines_total} produits comptés · {c.lines_with_gap} écart(s)</span>
            {c.shortage_value > 0 && <span style={{ color: C.redTx, fontWeight: 700 }}>· manquants {fmtCFA(c.shortage_value)}</span>}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex items-center gap-1" style={{ ...inputStyle, padding: "0 8px" }}><Search size={13} color={C.muted} />
              <input style={{ border: "none", outline: "none", padding: "7px 0", fontSize: 12 }} placeholder="Produit, référence" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <label style={{ fontSize: 12, color: C.sub }}><input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} /> Écarts seulement</label>
          </div>
          <Table rows={lines} columns={[
            { key: "product", label: "Produit", render: (l) => <span><b>{l.product} {l.format}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{l.sku}</span></span> },
            { key: "expected", label: "Enregistré", align: "right", render: (l) => fmt(l.expected) },
            { key: "counted", label: "Compté", align: "right", render: (l) => open
              ? <input type="number" min={0} style={{ ...inputStyle, width: 90, textAlign: "right" }} value={values[l.id] ?? ""} onChange={(e) => setValues({ ...values, [l.id]: e.target.value })} />
              : (l.counted == null ? "—" : fmt(l.counted)) },
            { key: "gap", label: "Écart", align: "right", render: (l) => { const g = open ? live(l) : l.gap; return g == null || g === 0 ? (g === 0 ? <Chip label="OK" tone="green" /> : "") :
              <b style={{ color: g < 0 ? C.redTx : C.amberTx }}>{g > 0 ? "+" : ""}{fmt(g)}<br /><span style={{ fontSize: 10, fontWeight: 400 }}>{fmtCFA(g * l.price)}</span></b>; } },
          ]} />
        </div>
      )}
    </Modal>
  );
}

export default function InventairesManagement() {
  const can = useRights("inventaire");
  const counts = useApi<Count[]>("/stock-counts/", {}, []);
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [creating, setCreating] = useState(false);
  const [distributor, setDistributor] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const create = async () => {
    try { const c = await apiSend<Count>("post", "/stock-counts/", { distributor, note }); setCreating(false); counts.reload(); setOpen(c.id); }
    catch (e: any) { setError(e.message); }
  };
  const last = counts.data.find((c) => c.status === "valide");
  return (
    <div className="space-y-4">
      <Banner icon={ClipboardList} kicker={navKicker("inventaires")} title="Le stock du système égal au stock du magasin"
        text="Ouvrez un inventaire, imprimez la fiche de comptage, saisissez les quantités comptées. À la validation, les écarts sont appliqués au stock et valorisés : vous savez ce qui manque et combien cela coûte."
        actions={can("create") ? <button style={btn("#fff", C.navy)} onClick={() => { setDistributor(String(options.data?.distributors[0]?.id ?? "")); setCreating(true); }}><Plus size={13} /> Nouvel inventaire</button> : undefined} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={ClipboardList} label="Inventaires en cours" value={fmt(counts.data.filter((c) => c.status === "en_cours").length)} tone="amber" />
        <KpiCard icon={ClipboardCheck} label="Dernier inventaire validé" value={last ? fmtDateTime(last.validated_at!).split(" ")[0] : "—"} tone="blue"
          sub={last ? `${last.distributor.name} · ${last.lines_with_gap} écart(s)` : "Aucun pour l'instant"} />
        <KpiCard icon={ClipboardCheck} label="Manquants au dernier inventaire" value={last ? fmtCFA(last.shortage_value) : "—"} tone={last?.shortage_value ? "red" : "green"} />
      </div>
      <ErrorBox message={error || counts.error} onClose={() => setError(null)} />
      <Panel icon={ClipboardList} title="Inventaires">
        {counts.loading && !counts.data.length ? <Loading /> : !counts.data.length ? (
          <Empty icon={ClipboardList} title="Aucun inventaire" text="Faites un inventaire au moins une fois par mois, et à chaque changement de magasinier." />
        ) : (
          <Table rows={counts.data} onRowClick={(c) => setOpen(c.id)} columns={[
            { key: "created_at", label: "Ouvert le", render: (c) => fmtDateTime(c.created_at) },
            { key: "distributor", label: "Dépôt", render: (c) => <PosName id={c.distributor.id} name={c.distributor.name} sub={c.note || undefined} /> },
            { key: "progress", label: "Comptés", render: (c) => `${c.lines_counted}/${c.lines_total}` },
            { key: "gaps", label: "Écarts", render: (c) => fmt(c.lines_with_gap) },
            { key: "value", label: "Valeur des écarts", align: "right", render: (c) => <span style={{ color: c.gap_value < 0 ? C.redTx : C.text }}>{fmtCFA(c.gap_value)}</span> },
            { key: "status", label: "État", render: (c) => <Chip label={c.status_label} tone={TONE[c.status]} /> },
          ]} />
        )}
      </Panel>
      {creating && (
        <Modal title="Nouvel inventaire" onClose={() => setCreating(false)} footer={<>
          <button style={btnGhost} onClick={() => setCreating(false)}>Annuler</button>
          <button style={btn(C.blue)} disabled={!distributor} onClick={create}>Ouvrir l'inventaire</button></>}>
          <div className="space-y-3">
            <ErrorBox message={error} onClose={() => setError(null)} />
            <Field label="Dépôt"><Select style={inputStyle} value={distributor} onChange={(e) => setDistributor(e.target.value)}>
              {options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
            <Field label="Note" hint="Inventaire mensuel, changement de magasinier…"><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
        </Modal>
      )}
      {open && <CountModal id={open} onClose={() => setOpen(null)} onChange={counts.reload} />}
    </div>
  );
}
