"use client";
// Audit & Visibilité Terrain Continue (dossier FMCG, oct. 2026) :
// plans d'abonnement sur un panel de boutiques, contrôle qualité des visites, restitution exécutive.
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import {
  AlertTriangle, BadgeCheck, CalendarRange, Camera, CheckCircle2, ClipboardList, Download, Gauge, MapPin, PackageSearch,
  Plus, Printer, Refrigerator, Route as RouteIcon, ShieldAlert, Tags, Users, XCircle,
} from "lucide-react";
import { MEDIA_URL } from "@/lib/config";
import MerchantPassport from "./ui/MerchantPassport";
import {
  Banner, Bar, C, Chip, Empty, ErrorBox, Field, Kpi, Loading, Modal, MultiSelect, Panel, Table, Tabs, Tone, apiSend,
  btn, btnGhost, card, fmt, fmtCFA, fmtDate, fmtDateTime, inputStyle, pct, saveCsv, useApi,
} from "./ui/kit";
import { ProductLabel } from "./ui/ProductThumb";
import { Can } from "./ui/rights";
import { Select } from "./ui/inputs";

interface Product { id: number; label: string; brand_name: string; is_competitor: boolean; reference_price: string | null }
interface Plan {
  id: number; client: number; client_name: string; name: string; formula: string; formula_label: string; status: string;
  status_label: string; visits_per_month: number; cost_per_visit: string; flat_fee: string; start_date: string;
  end_date: string | null; products: number[]; products_detail: Product[]; auditors: number[];
  auditors_detail: { id: number; name: string }[]; price_alert_pct: number; panel_size: number; monthly_budget: string;
}
interface Preset { formula: string; label: string; panel: number; visits_per_month: number; cost_per_visit?: number[]; flat_fee?: number[]; budget?: number[]; use: string }
interface Progress { month: string; panel: number; expected_visits: number; completed_visits: number; completion_rate: number | null; outlets_visited: number; to_review: number; by_auditor: { auditor: string; visits: number }[]; monthly_budget: string }
interface Visit {
  id: number; point_of_sale_detail: { name: string; merchant_id: string; commune: string; quartier: string }; agent_name: string | null;
  visited_at: string; created_at: string; distance_m: number | null; within_geofence: boolean; photo: string | null; closing_photo: string | null;
  flags: string[]; flag_labels: string[]; review_status: string; review_note: string; outlet_status_label: string;
}
interface KpiSet { audited: number; numeric_distribution: number | null; oos_rate: number | null; price_drift: number | null; price_observations: number; shelf_share: number | null }
interface OutletRow { merchant_id: string; name: string; commune: string; quartier: string; latitude: number | null; longitude: number | null; phone?: string }
interface Report {
  plan: { name: string; client: string; formula: string; panel: number };
  kpis: KpiSet;
  quality: { visits: number; validated: number; rejected: number; to_review: number; with_facade_photo: number };
  per_product: (KpiSet & { product: string; brand: string; competitor: boolean; thumbnail?: string | null })[];
  per_commune: (KpiSet & { commune: string })[];
  out_of_stock_outlets: OutletRow[]; never_listed_outlets: OutletRow[];
  price_alerts: (OutletRow & { product: string; price: string; reference_price: string; drift: number })[];
  equipment: { fridges: number; fridges_compliant: number; fridges_off: number; fridges_diverted: number; compliance_rate: number | null };
  photos: { merchant_id: string; name: string; url: string; at: string }[];
  generated_at: string;
}

const PLAN_TONE: Record<string, Tone> = { brouillon: "grey", actif: "green", suspendu: "amber", termine: "blue" };
const media = (url: string | null) => (!url ? null : url.startsWith("http") ? url : `${MEDIA_URL}${url}`);
const signed = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n > 0 ? "+" : ""}${n} %`);
type Tab = "plans" | "qualite" | "restitution";

export default function AuditManagement() {
  const [tab, setTab] = useState<Tab>("plans");
  const [reportPlan, setReportPlan] = useState<number | null>(null);
  const [passport, setPassport] = useState<string | null>(null);
  const plans = useApi<Plan[]>("/audit/plans/", {}, []);
  return (
    <div className="space-y-4">
      <Banner icon={ClipboardList} kicker={navKicker("audit")}
        title="Vérifier, boutique par boutique, que vos produits sont bien en rayon"
        text="Panel fixe de boutiques, visites géolocalisées (≤ 30 m), photo de façade, disponibilité, prix réel vs conseillé, linéaire et frigos de marque. Restitution en comité de direction."
        actions={<Tabs<Tab> value={tab} onChange={setTab} items={[
          { value: "plans", label: "Plans d'audit", icon: CalendarRange, count: plans.data.length },
          { value: "qualite", label: "Contrôle qualité", icon: ShieldAlert },
          { value: "restitution", label: "Restitution", icon: Gauge },
        ]} />} />
      {tab === "plans" && <Plans plans={plans} onReport={(id) => { setReportPlan(id); setTab("restitution"); }} />}
      {tab === "qualite" && <QualityQueue onOpen={setPassport} />}
      {tab === "restitution" && <Restitution plans={plans.data} planId={reportPlan} setPlanId={setReportPlan} onOpen={setPassport} />}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}

/* ─── Plans d'audit ─────────────────────────────────────────── */
function Plans({ plans, onReport }: { plans: ReturnType<typeof useApi<Plan[]>>; onReport: (id: number) => void }) {
  const presets = useApi<Preset[]>("/audit/plans/formulas/", {}, []);
  const [form, setForm] = useState<Partial<Plan> | null>(null);
  const [open, setOpen] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actives = plans.data.filter((p) => p.status === "actif");
  const mrr = actives.reduce((s, p) => s + Number(p.monthly_budget), 0);

  return (
    <div className="space-y-4">
      <ErrorBox message={error ?? plans.error} onClose={() => setError(null)} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <Kpi icon={CalendarRange} label="Plans actifs" value={fmt(actives.length)} tone="green" />
        <Kpi icon={MapPin} label="Boutiques sous panel" value={fmt(actives.reduce((s, p) => s + p.panel_size, 0))} tone="blue" />
        <Kpi icon={Gauge} label="Visites prévues / mois" value={fmt(actives.reduce((s, p) => s + p.panel_size * p.visits_per_month, 0))} tone="violet" />
        <Kpi icon={Tags} label="Revenu mensuel récurrent" value={fmtCFA(mrr)} sub={`${fmtCFA(mrr * 12)} / an`} tone="amber" />
      </div>

      <Panel icon={Tags} title="Formules commerciales (grille indicative du dossier)">
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          {presets.data.map((p) => (
            <div key={p.formula} style={{ ...card, padding: 12 }}>
              <b style={{ fontSize: 13 }}>{p.label}</b>
              <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>
                {p.panel} boutiques · {p.visits_per_month} passage(s) / mois
              </div>
              <div style={{ fontSize: 12, color: C.text, marginTop: 4, fontWeight: 600 }}>
                {p.cost_per_visit ? `${fmt(p.cost_per_visit[0])} – ${fmt(p.cost_per_visit[1])} FCFA / visite`
                  : p.flat_fee && p.flat_fee[1] ? `Forfait ${fmt(p.flat_fee[0])} – ${fmt(p.flat_fee[1])} FCFA` : "Sans engagement financier majeur"}
              </div>
              {p.budget && <div style={{ fontSize: 11, color: C.muted }}>Budget mensuel : {fmt(p.budget[0])} – {fmt(p.budget[1])} FCFA</div>}
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{p.use}</div>
              <Can module="disponibilite" action="create"><button style={{ ...btnGhost, marginTop: 8, padding: "5px 10px" }} onClick={() => setForm({
                formula: p.formula, status: "brouillon", visits_per_month: p.visits_per_month, price_alert_pct: 15,
                cost_per_visit: String(p.cost_per_visit ? Math.round((p.cost_per_visit[0] + p.cost_per_visit[1]) / 2) : 0),
                flat_fee: String(p.flat_fee ? Math.round((p.flat_fee[0] + p.flat_fee[1]) / 2) : 0),
                start_date: new Date().toISOString().slice(0, 10), products: [], auditors: [],
                name: `${p.label} — ${new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}` })}>
                <Plus size={12} /> Créer sur ce modèle
              </button></Can>
            </div>
          ))}
        </div>
      </Panel>

      <Panel icon={CalendarRange} title="Plans d'audit">
        {plans.loading ? <Loading /> : <Table rows={plans.data} onRowClick={setOpen}
          empty={<Empty icon={CalendarRange} title="Aucun plan d'audit" text="Créez un plan à partir d'une formule, puis composez son panel de boutiques." />} columns={[
            { key: "name", label: "Plan", render: (p) => <span><b>{p.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{p.client_name}</span></span> },
            { key: "formula_label", label: "Formule" },
            { key: "panel_size", label: "Panel", align: "right", render: (p) => fmt(p.panel_size) },
            { key: "visits_per_month", label: "Passages / mois", align: "right" },
            { key: "products", label: "SKU", render: (p) => `${p.products_detail.filter((x) => !x.is_competitor).length} + ${p.products_detail.filter((x) => x.is_competitor).length} conc.` },
            { key: "monthly_budget", label: "Budget mensuel", align: "right", render: (p) => fmtCFA(p.monthly_budget) },
            { key: "status", label: "Statut", render: (p) => <Chip label={p.status_label} tone={PLAN_TONE[p.status]} /> },
          ]} />}
      </Panel>

      {form && <PlanForm form={form} setForm={setForm} onSaved={() => { setForm(null); plans.reload(); }} />}
      {open && <PlanDetail plan={open} onClose={() => setOpen(null)} onChanged={plans.reload}
        onEdit={() => { setForm(open); setOpen(null); }} onReport={() => onReport(open.id)} />}
    </div>
  );
}

function PlanForm({ form, setForm, onSaved }: { form: Partial<Plan>; setForm: (f: Partial<Plan> | null) => void; onSaved: () => void }) {
  const clients = useApi<{ id: number; name: string; status: string }[]>("/clients/", {}, []);
  const products = useApi<Product[]>("/tracked-products/", {}, []);
  const agents = useApi<{ id: number; name: string }[]>("/routes/agents/", {}, []);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Plan>) => setForm({ ...form, ...patch });
  const save = async () => {
    try {
      const body = { ...form }; delete (body as any).products_detail; delete (body as any).auditors_detail;
      await apiSend(form.id ? "patch" : "post", form.id ? `/audit/plans/${form.id}/` : "/audit/plans/", body);
      onSaved();
    } catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title={form.id ? "Modifier le plan d'audit" : "Nouveau plan d'audit"} width={720} onClose={() => setForm(null)}
      footer={<><button style={btnGhost} onClick={() => setForm(null)}>Annuler</button><button style={btn(C.blue)} disabled={!form.client || !form.name} onClick={save}>Enregistrer</button></>}>
      <ErrorBox message={error} />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Client (industriel)">
          <Select style={inputStyle} value={form.client ?? ""} onChange={(e) => set({ client: Number(e.target.value) })}>
            <option value="">Choisir…</option>{clients.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Nom du plan"><input style={inputStyle} value={form.name ?? ""} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Formule">
          <Select style={inputStyle} value={form.formula} onChange={(e) => set({ formula: e.target.value })}>
            <option value="barometre">Baromètre mensuel</option><option value="suivi_rapproche">Suivi rapproché</option>
            <option value="commando">Mission commando</option><option value="pilote">Pilote (Proof of Concept)</option>
          </Select>
        </Field>
        <Field label="Statut">
          <Select style={inputStyle} value={form.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="brouillon">Brouillon</option><option value="actif">Actif</option><option value="suspendu">Suspendu</option><option value="termine">Terminé</option>
          </Select>
        </Field>
        <Field label="Passages par boutique et par mois"><input type="number" min={1} style={inputStyle} value={form.visits_per_month ?? 1} onChange={(e) => set({ visits_per_month: Number(e.target.value) })} /></Field>
        <Field label="Prix par visite (FCFA)" hint="Ignoré si un forfait est saisi"><input type="number" style={inputStyle} value={form.cost_per_visit ?? ""} onChange={(e) => set({ cost_per_visit: e.target.value })} /></Field>
        <Field label="Forfait (FCFA)" hint="Mission commando ou pilote"><input type="number" style={inputStyle} value={form.flat_fee ?? ""} onChange={(e) => set({ flat_fee: e.target.value })} /></Field>
        <Field label="Alerte dérive de prix (%)"><input type="number" style={inputStyle} value={form.price_alert_pct ?? 15} onChange={(e) => set({ price_alert_pct: Number(e.target.value) })} /></Field>
        <Field label="Début"><input type="date" style={inputStyle} value={form.start_date ?? ""} onChange={(e) => set({ start_date: e.target.value })} /></Field>
        <Field label="Fin"><input type="date" style={inputStyle} value={form.end_date ?? ""} onChange={(e) => set({ end_date: e.target.value || null })} /></Field>
      </div>
      <div className="grid gap-3 mt-3">
        <Field label="SKU sous contrat et références concurrentes à comparer">
          <MultiSelect options={products.data.map((p) => ({ value: String(p.id), label: `${p.label}${p.is_competitor ? " (concurrent)" : ""}` }))}
            value={(form.products ?? []).map(String)} onChange={(v) => set({ products: v.map(Number) })} />
        </Field>
        <Field label="Auditeurs affectés">
          <MultiSelect options={agents.data.map((a) => ({ value: String(a.id), label: a.name }))}
            value={(form.auditors ?? []).map(String)} onChange={(v) => set({ auditors: v.map(Number) })} />
        </Field>
      </div>
    </Modal>
  );
}

function PlanDetail({ plan, onClose, onChanged, onEdit, onReport }: { plan: Plan; onClose: () => void; onChanged: () => void; onEdit: () => void; onReport: () => void }) {
  const progress = useApi<Progress | null>(`/audit/plans/${plan.id}/progress/`, {}, null);
  const options = useApi<{ communes: string[] }>("/points-of-vente/filter-options/", {}, { communes: [] });
  const [communes, setCommunes] = useState<string[]>([]);
  const [limit, setLimit] = useState("");
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const p = progress.data;
  const buildPanel = async () => {
    try {
      const r = await apiSend<{ panel_size: number }>("post", `/audit/plans/${plan.id}/panel/`, { criteria: { communes }, limit: Number(limit) || 0 });
      setInfo(`Panel composé : ${fmt(r.panel_size)} boutiques.`); progress.reload(); onChanged();
    } catch (e: any) { setError(e.message); }
  };
  const routes = async () => {
    try {
      const r = await apiSend<{ stops: unknown[]; distance_km: number }[]>("post", `/audit/plans/${plan.id}/generate-routes/`, { date: day });
      setInfo(r.length ? `${r.length} tournée(s) créée(s) : ${r.reduce((s, x) => s + x.stops.length, 0)} arrêts, ${Math.round(r.reduce((s, x) => s + x.distance_km, 0))} km au total.`
        : "Toutes les boutiques du panel ont déjà été visitées ce mois-ci.");
    } catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title={`${plan.client_name} — ${plan.name}`} width={760} onClose={onClose}
      footer={<><Can module="disponibilite" action="update"><button style={btnGhost} onClick={onEdit}>Modifier</button></Can><button style={btnGhost} onClick={onReport}><Gauge size={13} /> Restitution</button><button style={btn(C.blue)} onClick={onClose}>Fermer</button></>}>
      <ErrorBox message={error} onClose={() => setError(null)} />
      {info && <div style={{ ...card, padding: 10, background: C.greenBg, color: C.greenTx, fontSize: 12, marginBottom: 10 }}>{info}</div>}
      <div className="flex flex-wrap gap-2 mb-3">
        <Chip label={plan.formula_label} tone="blue" /><Chip label={plan.status_label} tone={PLAN_TONE[plan.status]} />
        <Chip label={`${plan.visits_per_month} passage(s) / mois`} tone="violet" /><Chip label={`Budget ${fmtCFA(plan.monthly_budget)} / mois`} tone="amber" />
      </div>
      {!p ? <Loading /> : (
        <div className="space-y-2 mb-4">
          <div className="flex justify-between" style={{ fontSize: 12 }}><b>Avancement {p.month}</b><span>{fmt(p.completed_visits)} / {fmt(p.expected_visits)} visites</span></div>
          <Bar value={p.completed_visits} max={p.expected_visits || 1} tone="green" label={pct(p.completion_rate)} />
          <div style={{ fontSize: 12, color: C.sub }}>
            {fmt(p.outlets_visited)} boutiques visitées sur {fmt(p.panel)} · {p.to_review} visite(s) à contrôler ·
            {" "}{p.by_auditor.map((a) => `${a.auditor} : ${a.visits}`).join(", ") || "aucun auditeur actif"}
          </div>
        </div>
      )}
      <div className="grid gap-3">
        <Panel icon={MapPin} title={`Panel de boutiques (${fmt(plan.panel_size)})`}>
          <div className="grid gap-3 md:grid-cols-3 items-end">
            <div className="md:col-span-2"><Field label="Communes"><MultiSelect options={options.data.communes.map((c) => ({ value: c, label: c }))} value={communes} onChange={setCommunes} /></Field></div>
            <Field label="Nombre max. (les mieux notées)"><input type="number" style={inputStyle} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="ex. 500" /></Field>
          </div>
          <button style={{ ...btn(C.blue), marginTop: 10 }} onClick={buildPanel}><MapPin size={13} /> Composer le panel</button>
        </Panel>
        <Panel icon={RouteIcon} title="Tournées des auditeurs">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Date"><input type="date" style={{ ...inputStyle, width: 170 }} value={day} onChange={(e) => setDay(e.target.value)} /></Field>
            <Can module="disponibilite" action="create"><button style={btn(C.blue)} onClick={routes}><RouteIcon size={13} /> Générer les tournées du jour</button></Can>
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Les boutiques restant à visiter ce mois sont réparties entre {plan.auditors_detail.map((a) => a.name).join(", ") || "les auditeurs (aucun affecté)"}, en blocs géographiques optimisés.</div>
        </Panel>
        <Panel icon={PackageSearch} title="SKU audités">
          <div className="flex flex-wrap gap-2">{plan.products_detail.map((pr) => <Chip key={pr.id} label={pr.label} tone={pr.is_competitor ? "grey" : "blue"} />)}</div>
        </Panel>
      </div>
    </Modal>
  );
}

/* ─── Contrôle qualité ──────────────────────────────────────── */
function QualityQueue({ onOpen }: { onOpen: (mid: string) => void }) {
  const [status, setStatus] = useState("a_verifier");
  const queue = useApi<Visit[]>("/audit/review/", { status }, []);
  const [error, setError] = useState<string | null>(null);
  const decide = async (v: Visit, decision: "valide" | "rejete") => {
    const note = decision === "rejete" ? window.prompt("Motif du rejet (visible dans l'historique) :", v.flag_labels[0] ?? "") ?? "" : "";
    try { await apiSend("post", `/audit/review/${v.id}/`, { decision, note }); queue.reload(); } catch (e: any) { setError(e.message); }
  };
  return (
    <Panel icon={ShieldAlert} title="Filtrage qualité des visites" right={
      <Select style={{ ...inputStyle, width: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="a_verifier">À vérifier</option><option value="valide">Validées</option><option value="rejete">Rejetées</option><option value="all">Toutes</option>
      </Select>}>
      <ErrorBox message={error ?? queue.error} onClose={() => setError(null)} />
      <div style={{ fontSize: 11, color: C.muted, marginBottom: 10 }}>
        Les visites hors des 30 m, sans GPS, avec un déplacement impossible ou une heure incohérente attendent une décision. Une visite rejetée ne compte plus dans les indicateurs.
      </div>
      {queue.loading ? <Loading /> : queue.data.length === 0 ? <Empty icon={BadgeCheck} title="Rien à contrôler" /> : (
        <div className="space-y-3">
          {queue.data.map((v) => (
            <div key={v.id} style={{ ...card, padding: 12 }} className="flex flex-col md:flex-row gap-3">
              <div className="flex gap-2">
                {[v.photo, v.closing_photo].filter(Boolean).map((u) => (
                  <a key={u} href={media(u)!} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={media(u)!} alt="Preuve" style={{ width: 110, height: 82, objectFit: "cover", borderRadius: 8, border: `1px solid ${C.lineL}` }} />
                  </a>
                ))}
                {!v.photo && <div style={{ width: 110, height: 82, borderRadius: 8, background: C.surface, display: "grid", placeItems: "center" }}><Camera size={18} style={{ color: C.muted }} /></div>}
              </div>
              <div style={{ flex: 1, fontSize: 12 }}>
                <b style={{ cursor: "pointer" }} onClick={() => onOpen(v.point_of_sale_detail.merchant_id)}>{v.point_of_sale_detail.name}</b>
                <span style={{ color: C.muted }}> · {v.point_of_sale_detail.quartier}, {v.point_of_sale_detail.commune}</span>
                <div style={{ color: C.muted, marginTop: 2 }}>
                  {v.agent_name ?? "—"} · visite {fmtDateTime(v.visited_at)} · reçue {fmtDateTime(v.created_at)} · {v.distance_m !== null ? `${Math.round(v.distance_m)} m` : "sans GPS"} · boutique {v.outlet_status_label.toLowerCase()}
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {v.flag_labels.length ? v.flag_labels.map((f) => <Chip key={f} label={f} tone="red" />) : <Chip label="Aucune anomalie" tone="green" />}
                  {v.review_note && <Chip label={`Note : ${v.review_note}`} tone="grey" />}
                </div>
              </div>
              {v.review_status === "a_verifier" ? (
                <div className="flex md:flex-col gap-2">
                  <Can module="disponibilite" action="update"><button style={btn(C.green)} onClick={() => decide(v, "valide")}><CheckCircle2 size={13} /> Valider</button></Can>
                  <Can module="disponibilite" action="update"><button style={{ ...btnGhost, color: C.redTx }} onClick={() => decide(v, "rejete")}><XCircle size={13} /> Rejeter</button></Can>
                </div>
              ) : <Chip label={v.review_status === "valide" ? "Validée" : "Rejetée"} tone={v.review_status === "valide" ? "green" : "red"} />}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/* ─── Restitution exécutive ─────────────────────────────────── */
function Restitution({ plans, planId, setPlanId, onOpen }: { plans: Plan[]; planId: number | null; setPlanId: (id: number) => void; onOpen: (mid: string) => void }) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const id = planId ?? plans[0]?.id ?? null;
  const report = useApi<Report | null>(id ? `/audit/plans/${id}/report/` : null, { start, end }, null);
  const r = report.data;
  const outletCols = useMemo(() => [
    { key: "merchant_id", label: "Merchant ID" }, { key: "name", label: "Boutique" }, { key: "quartier", label: "Quartier" },
    { key: "commune", label: "Commune" }, { key: "latitude", label: "Latitude" }, { key: "longitude", label: "Longitude" },
  ], []);
  if (!plans.length) return <div style={card}><Empty icon={Gauge} title="Aucun plan d'audit" text="Créez d'abord un plan dans l'onglet « Plans d'audit »." /></div>;
  return (
    <div className="space-y-4">
      <style>{`@media print { body * { visibility: hidden; } #audit-report, #audit-report * { visibility: visible; }
        #audit-report { position: absolute; left: 0; top: 0; width: 100%; } .no-print { display: none !important; } }`}</style>
      <div style={{ ...card, padding: 14 }} className="flex flex-wrap items-end gap-3 no-print">
        <Field label="Plan d'audit">
          <Select style={{ ...inputStyle, width: 320 }} value={id ?? ""} onChange={(e) => setPlanId(Number(e.target.value))}>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.client_name} — {p.name}</option>)}
          </Select>
        </Field>
        <Field label="Du"><input type="date" style={inputStyle} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Au"><input type="date" style={inputStyle} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <button style={btn(C.blue)} onClick={() => window.print()} disabled={!r}><Printer size={13} /> Imprimer / PDF</button>
      </div>
      <ErrorBox message={report.error} />
      {report.loading && !r ? <Loading /> : r && (
        <div id="audit-report" className="space-y-4">
          <div className="rounded-2xl p-5" style={{ background: C.navy, color: "#fff" }}>
            <div style={{ fontSize: 12, color: C.blueL, fontWeight: 700 }}>RAPPORT D'AUDIT TERRAIN — {r.plan.formula.toUpperCase()}</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{r.plan.client} · {r.plan.name}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>Panel de {fmt(r.plan.panel)} boutiques · {fmt(r.quality.validated)} visites validées · généré le {fmtDateTime(r.generated_at)}</div>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <Kpi icon={PackageSearch} label="Disponibilité numérique (DN)" value={pct(r.kpis.numeric_distribution)} sub={`PDV avec stock / ${fmt(r.kpis.audited)} PDV audités`} tone="green" />
            <Kpi icon={AlertTriangle} label="Taux de rupture (OOS)" value={pct(r.kpis.oos_rate)} sub="parmi les boutiques habituellement distributrices" tone="red" />
            <Kpi icon={Tags} label="Indice de dérive tarifaire" value={signed(r.kpis.price_drift)} sub={`écart moyen vs prix conseillé (${fmt(r.kpis.price_observations)} relevés)`} tone={Math.abs(r.kpis.price_drift ?? 0) >= 10 ? "amber" : "blue"} />
            <Kpi icon={Refrigerator} label="Frigos conformes" value={pct(r.equipment.compliance_rate)} sub={`${r.equipment.fridges_off} éteint(s), ${r.equipment.fridges_diverted} détourné(s) sur ${r.equipment.fridges}`} tone="violet" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel icon={PackageSearch} title="Par référence (marque vs concurrence)">
              <Table rows={r.per_product.map((x, i) => ({ ...x, id: i }))} columns={[
                { key: "product", label: "Référence", render: (x) => <span className="flex items-center gap-1"><ProductLabel src={x.thumbnail} name={x.product} size={24} /> {x.competitor && <Chip label="concurrent" tone="grey" />}</span> },
                { key: "numeric_distribution", label: "DN", render: (x) => <Bar value={x.numeric_distribution ?? 0} tone={x.competitor ? "grey" : "green"} label={pct(x.numeric_distribution)} /> },
                { key: "oos_rate", label: "OOS", align: "right", render: (x) => pct(x.oos_rate) },
                { key: "price_drift", label: "Dérive prix", align: "right", render: (x) => signed(x.price_drift) },
              ]} />
            </Panel>
            <Panel icon={MapPin} title="Par commune">
              <Table rows={r.per_commune.map((x, i) => ({ ...x, id: i }))} columns={[
                { key: "commune", label: "Commune", render: (x) => <b>{x.commune}</b> },
                { key: "audited", label: "Audités", align: "right" },
                { key: "numeric_distribution", label: "DN", render: (x) => <Bar value={x.numeric_distribution ?? 0} tone="green" label={pct(x.numeric_distribution)} /> },
                { key: "oos_rate", label: "OOS", align: "right", render: (x) => pct(x.oos_rate) },
                { key: "price_drift", label: "Dérive", align: "right", render: (x) => signed(x.price_drift) },
              ]} />
            </Panel>
          </div>
          <Panel icon={AlertTriangle} title={`Boutiques en rupture à réapprovisionner (${r.out_of_stock_outlets.length})`} right={
            <button className="no-print" style={btnGhost} onClick={() => saveCsv(r.out_of_stock_outlets as any, outletCols, "boutiques_en_rupture.csv")}><Download size={13} /> CSV géolocalisé</button>}>
            <Table rows={r.out_of_stock_outlets.map((x, i) => ({ ...x, id: i }))} onRowClick={(x) => onOpen(x.merchant_id)} columns={[
              { key: "name", label: "Boutique", render: (x) => <b>{x.name}</b> }, { key: "quartier", label: "Quartier" }, { key: "commune", label: "Commune" },
              { key: "gps", label: "GPS", render: (x) => x.latitude ? `${x.latitude.toFixed(5)}, ${x.longitude?.toFixed(5)}` : "—" },
            ]} empty={<Empty icon={BadgeCheck} title="Aucune rupture constatée" />} />
          </Panel>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel icon={Users} title={`Opportunités : jamais référencé (${r.never_listed_outlets.length})`} right={
              <button className="no-print" style={btnGhost} onClick={() => saveCsv(r.never_listed_outlets as any, outletCols, "boutiques_a_prospecter.csv")}><Download size={13} /> CSV</button>}>
              <Table rows={r.never_listed_outlets.map((x, i) => ({ ...x, id: i }))} onRowClick={(x) => onOpen(x.merchant_id)} columns={[
                { key: "name", label: "Boutique", render: (x) => <b>{x.name}</b> }, { key: "quartier", label: "Quartier" }, { key: "commune", label: "Commune" },
              ]} empty={<Empty icon={Users} title="Aucune" />} />
            </Panel>
            <Panel icon={Tags} title={`Alertes de dérive de prix (${r.price_alerts.length})`}>
              <Table rows={r.price_alerts.map((x, i) => ({ ...x, id: i }))} onRowClick={(x) => onOpen(x.merchant_id)} columns={[
                { key: "name", label: "Boutique", render: (x) => <b>{x.name}</b> }, { key: "product", label: "Produit" },
                { key: "price", label: "Prix constaté / PVC", align: "right", render: (x) => `${fmt(x.price)} / ${fmt(x.reference_price)}` },
                { key: "drift", label: "Écart", align: "right", render: (x) => <Chip label={signed(x.drift)} tone={x.drift > 0 ? "red" : "amber"} /> },
              ]} empty={<Empty icon={Tags} title="Prix conformes" />} />
            </Panel>
          </div>
          <Panel icon={Camera} title="Preuves photographiques (façades horodatées)">
            {r.photos.length === 0 ? <Empty icon={Camera} title="Aucune photo" /> : (
              <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
                {r.photos.map((ph) => (
                  <div key={ph.url} style={{ fontSize: 11 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={media(ph.url)!} alt={ph.name} style={{ width: "100%", height: 110, objectFit: "cover", borderRadius: 8 }} />
                    <b>{ph.name}</b><div style={{ color: C.muted }}>{fmtDateTime(ph.at)}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <div style={{ fontSize: 11, color: C.muted }}>
            Qualité : {fmt(r.quality.visits)} visites, {fmt(r.quality.validated)} validées, {fmt(r.quality.to_review)} en attente, {fmt(r.quality.rejected)} rejetées (exclues des indicateurs) · {fmt(r.quality.with_facade_photo)} avec photo de façade.
            DN = PDV avec stock / PDV audités ; OOS = ruptures / boutiques habituellement distributrices ; dérive = écart moyen au prix de vente conseillé. Période : {fmtDate(start || null)} → {fmtDate(end || null)}.
          </div>
        </div>
      )}
    </div>
  );
}
