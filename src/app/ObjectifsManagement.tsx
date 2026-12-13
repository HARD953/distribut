"use client";
/**
 * Pilotage › Objectifs & performance : objectifs du mois (réalisé, % atteint, projection fin de mois),
 * indicateurs métier avec leur définition, classement des vendeurs-livreurs, commissions.
 * API : /performance/targets/, /performance/kpis/, /performance/options/, /performance/commissions/.
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import { Award, Gauge, Percent, Plus, Target, Trash2, TrendingUp, Trophy } from "lucide-react";
import {
  Banner, Bar, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiSend, btn, btnGhost,
  fmt, fmtCFA, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { Select } from "./ui/inputs";

interface TargetRow {
  id: number; month: string; metric: string; metric_label: string; value: number; note: string;
  scope: "commercial" | "distributeur" | "etablissement"; scope_id: number; scope_label: string;
  product: { id: number; name: string } | null; done: number; goal: number; percent: number | null;
  projection: number | null; projection_percent: number | null; month_progress: number | null;
}
interface Options {
  metrics: { value: string; label: string }[]; commercials: { id: number; name: string }[];
  distributors: { id: number; name: string }[]; establishments: { id: number; name: string }[]; products: { id: number; name: string }[];
}
interface Kpis {
  ca: number; volume: number; points_actifs: number; univers: number; couverture: number | null; nouveaux_pdv: number;
  transactions: number; panier_moyen: number | null; references_par_commande: number | null; visites: number;
  frequence_visite: number | null; transformation: number | null; distribution_numerique: number | null;
  distribution_ponderee: number | null; points_controles: number;
}
interface Board { id: number; name: string; distributor: string | null; ca: number; transactions: number; points_actifs: number; visites: number; transformation: number | null; couverture: number | null }
interface Commission { id: number; name: string; ca: number; rate: number; commission: number; own_rate: boolean }

const thisMonth = () => new Date().toISOString().slice(0, 7);
const SCOPE_LABEL = { commercial: "Vendeur-livreur", distributeur: "Distributeur", etablissement: "Établissement" };
const value = (metric: string, v: number | null) =>
  v === null || v === undefined ? "—" : metric === "ca" ? fmtCFA(v) : metric === "couverture" ? `${fmt(v)} %` : fmt(v);

/** Vert : en avance sur le calendrier du mois ; orange : légèrement en retard ; rouge : nettement en retard. */
function paceTone(t: TargetRow): Tone {
  const pct = t.metric === "couverture" ? t.percent ?? 0 : t.projection_percent ?? t.percent ?? 0;
  return pct >= 100 ? "green" : pct >= 85 ? "amber" : "red";
}

function TargetModal({ options, month, onClose, onDone }: { options: Options; month: string; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ scope: "etablissement", scope_id: "", metric: "ca", value: "", product: "", note: "", month });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const choices = form.scope === "commercial" ? options.commercials : form.scope === "distributeur" ? options.distributors : options.establishments;
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await apiSend("post", "/performance/targets/", { ...form, scope_id: Number(form.scope_id), value: Number(form.value),
        product: form.product ? Number(form.product) : null });
      onDone();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Nouvel objectif" onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !form.scope_id || !form.value} onClick={submit}><Target size={13} /> Enregistrer</button>
    </>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Mois"><input type="month" style={inputStyle} value={form.month} onChange={(e) => set({ month: e.target.value })} /></Field>
          <Field label="Pour"><Select style={inputStyle} value={form.scope} onChange={(e) => set({ scope: e.target.value, scope_id: "" })}>
            <option value="etablissement">Tout l'établissement</option><option value="distributeur">Un distributeur</option>
            <option value="commercial">Un vendeur-livreur</option></Select></Field>
        </div>
        <Field label={SCOPE_LABEL[form.scope as keyof typeof SCOPE_LABEL]}>
          <Select style={inputStyle} value={form.scope_id} onChange={(e) => set({ scope_id: e.target.value })}>
            <option value="">Choisir…</option>{choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select></Field>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Indicateur"><Select style={inputStyle} value={form.metric} onChange={(e) => set({ metric: e.target.value })}>
            {options.metrics.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select></Field>
          <Field label={form.metric === "couverture" ? "Objectif (%)" : "Objectif"}>
            <input type="number" min="1" style={inputStyle} value={form.value} onChange={(e) => set({ value: e.target.value })} /></Field>
        </div>
        {["ca", "volume"].includes(form.metric) && (
          <Field label="Produit (facultatif)" hint="Vide : tous les produits. Un produit compte aussi chez les distributeurs qui le revendent.">
            <Select style={inputStyle} value={form.product} onChange={(e) => set({ product: e.target.value })}>
              <option value="">Tous les produits</option>{options.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select></Field>
        )}
        <Field label="Note (facultatif)"><input style={inputStyle} value={form.note} onChange={(e) => set({ note: e.target.value })} placeholder="Lancement Jus 1 L, rentrée…" /></Field>
      </div>
    </Modal>
  );
}

function TargetsTab({ month }: { month: string }) {
  const can = useRights("analytique");
  const targets = useApi<{ rows: TargetRow[] }>("/performance/targets/", { month }, { rows: [] });
  const options = useApi<Options | null>("/performance/options/", {}, null);
  const [adding, setAdding] = useState(false);
  const remove = async (t: TargetRow) => { await apiSend("delete", `/performance/targets/${t.id}/`); targets.reload(); };
  const rows = targets.data.rows ?? [];
  const progress = rows[0]?.month_progress;
  return (
    <Panel icon={Target} title="Objectifs du mois" subtitle={progress != null ? `${fmt(progress)} % du mois écoulé : la barre indique le réalisé, la couleur si le rythme permet d'atteindre l'objectif` : "Réalisé et projection fin de mois au rythme actuel"}
      right={can("create") && options.data ? <button style={btn(C.blue)} onClick={() => setAdding(true)}><Plus size={13} /> Nouvel objectif</button> : undefined}>
      {targets.loading && !rows.length ? <Loading /> : !rows.length ? (
        <Empty icon={Target} title="Aucun objectif ce mois-ci" text="Fixez un objectif de chiffre d'affaires, de volume, de couverture ou de nouveaux points de vente, pour l'établissement, un distributeur ou chaque vendeur-livreur." />
      ) : (
        <Table rows={rows} columns={[
          { key: "scope", label: "Pour", render: (t) => <span><b>{t.scope_label}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{SCOPE_LABEL[t.scope]}</span></span> },
          { key: "metric", label: "Indicateur", render: (t) => <span>{t.metric_label}{t.product && <><br /><span style={{ fontSize: 10, color: C.muted }}>{t.product.name}</span></>}</span> },
          { key: "goal", label: "Objectif", align: "right", render: (t) => value(t.metric, t.goal) },
          { key: "done", label: "Réalisé", align: "right", render: (t) => <b>{value(t.metric, t.done)}</b> },
          { key: "bar", label: "Atteint", render: (t) => <Bar value={t.percent ?? 0} tone={paceTone(t)} label={t.percent == null ? "—" : `${fmt(t.percent)} %`} /> },
          { key: "proj", label: "Projection fin de mois", align: "right", render: (t) => t.projection_percent == null ? <span style={{ color: C.muted }}>—</span>
            : <Chip label={`${value(t.metric, t.projection)} · ${fmt(t.projection_percent)} %`} tone={paceTone(t)} /> },
          { key: "x", label: "", render: (t) => can("delete") ? <button title="Supprimer" style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => remove(t)}><Trash2 size={12} /></button> : null },
        ]} />
      )}
      {adding && options.data && <TargetModal options={options.data} month={month} onClose={() => setAdding(false)} onDone={() => { setAdding(false); targets.reload(); }} />}
    </Panel>
  );
}

const KPI_HELP: { key: keyof Kpis; label: string; help: string; format: (k: Kpis) => string; tone: Tone }[] = [
  { key: "ca", label: "Ventes aux points de vente", help: "Commandes des boutiques et ventes directes des vendeurs-livreurs (une livraison de commande n'est comptée qu'une fois).", format: (k) => fmtCFA(k.ca), tone: "blue" },
  { key: "couverture", label: "Couverture", help: "Part des points de vente de votre zone servis sur la période.", format: (k) => k.couverture == null ? "—" : `${fmt(k.couverture)} %`, tone: "green" },
  { key: "points_actifs", label: "Points de vente servis", help: "Points ayant commandé ou acheté au moins une fois sur la période.", format: (k) => `${fmt(k.points_actifs)} / ${fmt(k.univers)}`, tone: "green" },
  { key: "nouveaux_pdv", label: "Nouveaux points de vente", help: "Points servis sur la période qui ne l'avaient jamais été.", format: (k) => fmt(k.nouveaux_pdv), tone: "violet" },
  { key: "panier_moyen", label: "Panier moyen", help: "Ventes ÷ nombre de commandes et tickets de vente.", format: (k) => k.panier_moyen == null ? "—" : fmtCFA(k.panier_moyen), tone: "blue" },
  { key: "references_par_commande", label: "Références par commande", help: "Nombre moyen de produits différents par commande ou ticket.", format: (k) => k.references_par_commande == null ? "—" : fmt(k.references_par_commande), tone: "blue" },
  { key: "transformation", label: "Taux de transformation", help: "Part des visites suivies d'une commande ou d'une vente le jour même au même point.", format: (k) => k.transformation == null ? "—" : `${fmt(k.transformation)} %`, tone: "amber" },
  { key: "frequence_visite", label: "Fréquence de visite", help: "Nombre moyen de visites par point visité sur la période.", format: (k) => k.frequence_visite == null ? "—" : fmt(k.frequence_visite), tone: "amber" },
  { key: "distribution_numerique", label: "Distribution numérique", help: "Part des points contrôlés où au moins un produit suivi est en rayon.", format: (k) => k.distribution_numerique == null ? "—" : `${fmt(k.distribution_numerique)} %`, tone: "green" },
  { key: "distribution_ponderee", label: "Distribution pondérée", help: "Même chose, pondérée par le poids commercial de chaque point (ventes des 90 derniers jours) : 80 % veut dire que vos produits sont présents là où se font 80 % des ventes.", format: (k) => k.distribution_ponderee == null ? "—" : `${fmt(k.distribution_ponderee)} %`, tone: "green" },
];

function KpisTab({ data }: { data: { current: Kpis; trend: Record<string, number> } | null }) {
  if (!data) return <Loading />;
  const k = data.current;
  return (
    <div className="space-y-3">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
        {KPI_HELP.map((d) => (
          <div key={d.key} title={d.help}>
            <KpiCard label={d.label} value={d.format(k)} tone={d.tone} growth={data.trend[d.key]} />
          </div>
        ))}
      </div>
      <Panel icon={TrendingUp} title="Comment lire ces indicateurs" subtitle={`Évolution comparée à la période précédente de même durée · distribution calculée sur ${fmt(k.points_controles)} point(s) contrôlé(s) dans « Présence en rayon »`}>
        <dl className="grid gap-x-6 gap-y-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", fontSize: 12, margin: 0 }}>
          {KPI_HELP.map((d) => (
            <div key={d.key}><dt style={{ fontWeight: 700, color: C.text }}>{d.label}</dt><dd style={{ margin: 0, color: C.sub }}>{d.help}</dd></div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}

function BoardTab({ rows }: { rows: Board[] }) {
  if (!rows.length) return <Empty icon={Trophy} title="Aucun vendeur-livreur actif" text="Les vendeurs-livreurs apparaissent ici dès leurs premières ventes." />;
  const best = rows[0]?.ca || 0;
  return (
    <Panel icon={Trophy} title="Classement des vendeurs-livreurs" subtitle="Ventes, clients servis, visites et transformation sur la période">
      <Table rows={rows.map((r, i) => ({ ...r, rank: i + 1 }))} columns={[
        { key: "rank", label: "#", render: (r: any) => r.rank <= 3 ? <Award size={15} style={{ color: ["#D4A017", "#9AA5B1", "#B87333"][r.rank - 1] }} /> : r.rank },
        { key: "name", label: "Vendeur-livreur", render: (r) => <span><b>{r.name}</b>{r.distributor && <><br /><span style={{ fontSize: 10, color: C.muted }}>{r.distributor}</span></>}</span> },
        { key: "ca", label: "Ventes", render: (r) => <Bar value={r.ca} max={best || 1} label={fmtCFA(r.ca)} /> },
        { key: "points_actifs", label: "Clients servis", align: "right", render: (r) => fmt(r.points_actifs) },
        { key: "transactions", label: "Commandes / tickets", align: "right", render: (r) => fmt(r.transactions) },
        { key: "visites", label: "Visites", align: "right", render: (r) => fmt(r.visites) },
        { key: "transformation", label: "Transformation", align: "right", render: (r) => r.transformation == null ? "—" : `${fmt(r.transformation)} %` },
        { key: "couverture", label: "Couverture de sa zone", align: "right", render: (r) => r.couverture == null ? "—" : `${fmt(r.couverture)} %` },
      ]} />
    </Panel>
  );
}

function CommissionsTab({ month }: { month: string }) {
  const can = useRights("commerciaux");
  const data = useApi<{ rows: Commission[]; total: number }>("/performance/commissions/", { month }, { rows: [], total: 0 });
  const [error, setError] = useState<string | null>(null);
  const setRate = async (vendor: number, rate: string) => {
    setError(null);
    try { await apiSend("put", "/performance/commissions/", { vendor, rate: Number(rate) }); data.reload(); }
    catch (e: any) { setError(e.message); }
  };
  return (
    <Panel icon={Percent} title="Commissions du mois" subtitle={`Taux appliqué aux ventes de chaque vendeur-livreur · total ${fmtCFA(data.data.total)}`}>
      <ErrorBox message={error} onClose={() => setError(null)} />
      <Table rows={data.data.rows} columns={[
        { key: "name", label: "Vendeur-livreur", render: (r) => <b>{r.name}</b> },
        { key: "ca", label: "Ventes du mois", align: "right", render: (r) => fmtCFA(r.ca) },
        { key: "rate", label: "Taux (%)", align: "right", render: (r) => can("update")
          ? <input type="number" min="0" max="50" step="0.5" defaultValue={r.rate} style={{ ...inputStyle, width: 80, height: 30, textAlign: "right" }}
              onBlur={(e) => Number(e.target.value) !== r.rate && setRate(r.id, e.target.value)} aria-label={`Taux de ${r.name}`} />
          : `${fmt(r.rate)} %` },
        { key: "commission", label: "Commission", align: "right", render: (r) => <b>{fmtCFA(r.commission)}</b> },
      ]} />
    </Panel>
  );
}

export default function ObjectifsManagement() {
  const [month, setMonth] = useState(thisMonth());
  const [tab, setTab] = useState<"objectifs" | "indicateurs" | "classement" | "commissions">("objectifs");
  const range = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const start = `${month}-01`;
    const last = new Date(y, m, 0).getDate();
    const today = new Date().toISOString().slice(0, 10);
    const end = `${month}-${String(last).padStart(2, "0")}`;
    return { start, end: end > today ? today : end };
  }, [month]);
  const kpis = useApi<any>("/performance/kpis/", range, null);
  return (
    <div className="space-y-4">
      <Banner icon={Gauge} kicker={navKicker("objectifs")} title="Êtes-vous dans vos objectifs ?"
        text="Objectifs du mois et rythme pour les atteindre, indicateurs du métier (couverture, panier moyen, transformation, distribution) et performance de chaque vendeur-livreur."
        actions={<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ ...inputStyle, width: 170, background: "#fff" }} aria-label="Mois" />} />
      <Tabs value={tab} onChange={setTab} items={[
        { value: "objectifs", label: "Objectifs", icon: Target }, { value: "indicateurs", label: "Indicateurs", icon: TrendingUp },
        { value: "classement", label: "Classement", icon: Trophy }, { value: "commissions", label: "Commissions", icon: Percent },
      ]} />
      <ErrorBox message={kpis.error} />
      {tab === "objectifs" && <TargetsTab month={month} />}
      {tab === "indicateurs" && <KpisTab data={kpis.data} />}
      {tab === "classement" && (kpis.data ? <BoardTab rows={kpis.data.commercials} /> : <Loading />)}
      {tab === "commissions" && <CommissionsTab month={month} />}
    </div>
  );
}
