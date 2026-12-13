"use client";
/**
 * Campagnes trade marketing › campagnes menées par des distributeurs secondaires.
 *   - DistributorTargeting : dans l'assistant, choisir les secondaires, les produits poussés, l'objectif de chacun et,
 *     si on le veut, une mission de terrain chez les points de vente qu'ils servent ;
 *   - DistributorTracking : quel distributeur a réussi (réalisé, % de l'objectif, projection), puis ses points de vente.
 */
import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Loader2, Store, Target, Trophy } from "lucide-react";
import MerchantPassport from "./ui/MerchantPassport";
import DistributorSheet from "./distributeurs/DistributorSheet";
import { Bar, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, MultiSelect, Panel, Select, Table, apiGet, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, inputStyle, useApi, type Tone } from "./ui/kit";

export interface DistributorOptions {
  distributors: { id: number; name: string; commune: string; principal: string }[];
  products: { id: number; name: string; distributor: string }[];
  goals: { value: string; label: string }[];
}
export interface ServedPoint { id: number; name: string; commune: string; quartier: string; score: number; distributor_id: number;
  distributor: string; amount: number; gps: boolean }
export interface DistributorTarget { distributors: string[]; products: string[]; goalKind: string; goalValue: number;
  withMissions: boolean; points: ServedPoint[]; excluded: Set<number> }

export const emptyTarget = (): DistributorTarget => ({ distributors: [], products: [], goalKind: "ca", goalValue: 0, withMissions: false,
  points: [], excluded: new Set() });

const GOAL_UNIT: Record<string, (n: number) => string> = {
  ca: (n) => fmtCFA(n), pdv: (n) => `${fmt(n)} point(s)`, volume: (n) => `${fmt(n)} unité(s)`, nouveaux_pdv: (n) => `${fmt(n)} nouveau(x) point(s)`,
};
export const goalText = (kind: string, value: number) => (GOAL_UNIT[kind] ?? GOAL_UNIT.ca)(value);

/** Étape « Ciblage » de l'assistant pour une campagne de distributeurs. */
export function DistributorTargeting({ value, onChange }: { value: DistributorTarget; onChange: (v: DistributorTarget) => void }) {
  const opts = useApi<DistributorOptions | null>("/activations/campaigns/distributor-options/", {}, null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<DistributorTarget>) => onChange({ ...value, ...patch });
  const preview = async () => {
    setBusy(true); setError(null);
    try {
      const d = await apiSend<{ results: ServedPoint[] }>("post", "/activations/campaigns/preview-distributors/", { distributors: value.distributors.map(Number) });
      set({ points: d.results, excluded: new Set() });
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  useEffect(() => { if (value.points.length) set({ points: [], excluded: new Set() }); }, [value.distributors.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  if (opts.loading && !opts.data) return <Loading />;
  const o = opts.data;
  if (!o) return <ErrorBox message={opts.error} />;
  if (!o.distributors.length) return <Empty icon={Store} title="Aucun distributeur secondaire dans votre réseau" text="Créez vos secondaires dans Distributeurs › Fiches, puis revenez lancer la campagne." />;
  const kept = value.points.filter((p) => !value.excluded.has(p.id));
  return (
    <div className="space-y-3">
      <ErrorBox message={error} />
      <Field label="Distributeurs secondaires engagés">
        <MultiSelect placeholder="Choisir les distributeurs" value={value.distributors} onChange={(v) => set({ distributors: v })}
          options={o.distributors.map((d) => ({ value: String(d.id), label: `${d.name} · ${d.commune} (${d.principal})` }))} />
      </Field>
      <Field label="Produits poussés (vide = tous les produits)">
        <MultiSelect placeholder="Tous les produits" value={value.products} onChange={(v) => set({ products: v })}
          options={o.products.map((p) => ({ value: String(p.id), label: `${p.name} · ${p.distributor}` }))} />
      </Field>
      <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Field label="Objectif de chaque distributeur">
          <Select style={inputStyle} value={value.goalKind} onChange={(e) => set({ goalKind: e.target.value })}>
            {o.goals.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </Select>
        </Field>
        <Field label="À atteindre sur la période">
          <input type="number" min={0} style={inputStyle} value={value.goalValue || ""} placeholder="Ex : 500000"
            onChange={(e) => set({ goalValue: Number(e.target.value) })} />
        </Field>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.sub }}>
        <input type="checkbox" checked={value.withMissions} onChange={(e) => set({ withMissions: e.target.checked })} />
        Envoyer aussi un agent chez les points de vente servis par ces distributeurs (mission avec preuve photo)
      </label>
      {value.withMissions && (
        <div>
          <button onClick={preview} disabled={busy || !value.distributors.length} style={{ ...btn(C.blue), opacity: busy || !value.distributors.length ? 0.6 : 1 }}>
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Target size={13} />} Voir les points servis (90 derniers jours)
          </button>
          {value.points.length > 0 && (
            <>
              <p style={{ fontSize: 12, color: C.sub, margin: "10px 0 6px" }}><b>{kept.length}</b> mission(s) sur {value.points.length} point(s) servis</p>
              <div style={{ border: `1px solid ${C.lineL}`, borderRadius: 10, maxHeight: 220, overflowY: "auto" }}>
                {value.points.map((p) => {
                  const off = value.excluded.has(p.id);
                  return (
                    <label key={p.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 12px", borderBottom: `1px solid ${C.surface}`, fontSize: 12, opacity: off ? 0.45 : 1, cursor: "pointer" }}>
                      <input type="checkbox" checked={!off} onChange={() => { const n = new Set(value.excluded); if (off) n.delete(p.id); else n.add(p.id); set({ excluded: n }); }} />
                      <span style={{ flex: 1, fontWeight: 600, color: C.text }}>{p.name}</span>
                      <span style={{ color: C.muted }}>{p.commune}</span>
                      <span style={{ color: C.violet }}>{p.distributor}</span>
                      {!p.gps && <Chip label="Sans GPS" tone="amber" />}
                    </label>
                  );
                })}
              </div>
            </>
          )}
          {!busy && value.distributors.length > 0 && !value.points.length && <p style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Cliquez pour lister les points de vente qu'ils ont servis.</p>}
        </div>
      )}
    </div>
  );
}

interface TrackRow {
  id: number; name: string; commune: string; principal: string | null; ca: number; volume: number; points_servis: number;
  nouveaux_pdv: number; transactions: number; ca_previous: number; growth: number | null; achieved: number; percent: number | null;
  projection: number | null; success: boolean | null; state: string; rank: number;
  missions: { total: number; validees: number; soumises: number };
}
interface Tracking {
  started: boolean; period: { start: string; end: string; days: number; elapsed: number }; goal_kind: string; goal_label: string;
  goal_value: number; products: { id: number; name: string }[]; distributors: TrackRow[];
  totals: { distributors: number; reussis: number; ca: number; points_servis: number; missions: number; missions_validees: number };
}
interface PointRow { id: number; name: string; commune: string; quartier: string; merchant_id: string; ca: number; volume: number;
  transactions: number; ca_previous: number; growth: number | null; nouveau: boolean;
  mission: { id: number; status: string; status_label: string; agent: string | null } | null }

const STATE: Record<string, { label: string; tone: Tone }> = {
  reussi: { label: "Réussi", tone: "green" }, echoue: { label: "Non atteint", tone: "red" }, en_avance: { label: "En bonne voie", tone: "blue" },
  en_retard: { label: "En retard", tone: "amber" }, en_cours: { label: "En cours", tone: "blue" }, a_venir: { label: "À venir", tone: "grey" },
};
const MISSION_TONE: Record<string, Tone> = { a_faire: "grey", en_cours: "blue", soumise: "amber", validee: "green", rejetee: "red" };
const MEDAL = ["#D4A017", "#9AA5B1", "#B87333"];

/** Suivi d'une campagne de distributeurs : classement des distributeurs, puis les points de vente de chacun. */
export function DistributorTracking({ campaignId }: { campaignId: number }) {
  const { data, loading, error } = useApi<Tracking | null>(`/activations/campaigns/${campaignId}/tracking/`, {}, null);
  const [open, setOpen] = useState<TrackRow | null>(null);
  const [sheet, setSheet] = useState<number | null>(null);
  useEffect(() => setOpen(null), [campaignId]);
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorBox message={error} />;
  if (!data.distributors.length) return <Empty icon={Trophy} title="Campagne sans distributeur" text="Cette campagne vise des points de vente : suivez-la dans Missions et ROI." />;
  const t = data.totals;
  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard label="Distributeurs ayant réussi" value={`${fmt(t.reussis)} / ${fmt(t.distributors)}`} tone={t.reussis ? "green" : "amber"}
          sub={`Objectif : ${goalText(data.goal_kind, data.goal_value)} chacun`} />
        <KpiCard label="Ventes de la campagne" value={fmtCFA(t.ca)} tone="blue"
          sub={data.products.length ? data.products.map((p) => p.name).join(", ") : "Tous les produits"} />
        <KpiCard label="Points de vente servis" value={fmt(t.points_servis)} tone="violet" />
        <KpiCard label="Missions validées" value={`${fmt(t.missions_validees)} / ${fmt(t.missions)}`} tone="green"
          sub={data.started ? `Jour ${data.period.elapsed} sur ${data.period.days}` : `Début le ${fmtDate(data.period.start)}`} />
      </div>
      <Panel icon={Trophy} title="Quel distributeur a réussi ?" subtitle={`${data.goal_label} · mesuré du ${fmtDate(data.period.start)} au ${fmtDate(data.period.end)} · cliquez un distributeur pour voir ses points de vente`}>
        <Table rows={data.distributors} search={false} onRowClick={(r) => setOpen(r)} columns={[
          { key: "rank", label: "#", render: (r) => r.rank <= 3 && (r.percent ?? 0) > 0 ? <Award size={15} style={{ color: MEDAL[r.rank - 1] }} /> : r.rank },
          { key: "name", label: "Distributeur", render: (r) => <span><b>{r.name}</b><br /><span style={{ fontSize: 11, color: C.muted }}>{r.principal ?? "Sans principal"} · {r.commune}</span></span> },
          { key: "achieved", label: "Réalisé", align: "right", render: (r) => <b>{goalText(data.goal_kind, r.achieved)}</b> },
          { key: "percent", label: "Objectif", render: (r) => r.percent == null ? "—" : <div style={{ minWidth: 140 }}><Bar value={Math.min(100, r.percent)} tone={r.success ? "green" : (r.projection ?? 0) >= 100 ? "blue" : "amber"} label={`${fmt(r.percent)} %`} /></div> },
          { key: "projection", label: "Projection", align: "right", render: (r) => r.projection == null || r.state === "reussi" ? "—" : `${fmt(r.projection)} %` },
          { key: "points_servis", label: "Points servis", align: "right", render: (r) => <span>{fmt(r.points_servis)}{r.nouveaux_pdv > 0 && <span style={{ color: C.green, fontSize: 11 }}> (+{r.nouveaux_pdv})</span>}</span> },
          { key: "growth", label: "vs avant", align: "right", render: (r) => r.growth == null ? "—" : <span style={{ color: r.growth >= 0 ? C.green : C.red }}>{r.growth > 0 ? "+" : ""}{fmt(r.growth)} %</span> },
          { key: "missions", label: "Missions", align: "right", render: (r) => r.missions.total ? `${r.missions.validees} / ${r.missions.total}` : "—" },
          { key: "state", label: "Résultat", render: (r) => <Chip label={STATE[r.state]?.label ?? r.state} tone={STATE[r.state]?.tone ?? "grey"} /> },
        ]} />
      </Panel>
      {open && <DistributorPoints campaignId={campaignId} row={open} goalKind={data.goal_kind} onSheet={() => setSheet(open.id)} onClose={() => setOpen(null)} />}
      {sheet != null && <DistributorSheet id={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

function DistributorPoints({ campaignId, row, goalKind, onSheet, onClose }: { campaignId: number; row: TrackRow; goalKind: string; onSheet: () => void; onClose: () => void }) {
  const [data, setData] = useState<{ rows: PointRow[]; summary: { points: number; servis: number; nouveaux: number; avec_mission: number; missions_validees: number; taux_service: number | null } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [passport, setPassport] = useState<string | null>(null);
  useEffect(() => {
    setData(null); setError(null);
    apiGet<any>(`/activations/campaigns/${campaignId}/tracking/`, { distributor: row.id }).then(setData).catch((e) => setError(e.message));
  }, [campaignId, row.id]);
  return (
    <Panel icon={Store} title={`${row.name} : ses points de vente pendant la campagne`}
      subtitle={`${goalText(goalKind, row.achieved)} réalisés${row.percent == null ? "" : ` · ${fmt(row.percent)} % de l'objectif`}`}
      right={<div className="flex gap-2"><button style={btnGhost} onClick={onSheet}>Fiche du distributeur</button><button style={btnGhost} onClick={onClose}>Fermer</button></div>}>
      <ErrorBox message={error} />
      {!data && !error && <Loading />}
      {data && (
        <>
          <div className="flex flex-wrap gap-4" style={{ fontSize: 12, color: C.sub, marginBottom: 10 }}>
            <span><CheckCircle2 size={12} style={{ verticalAlign: -2, color: C.green }} /> {data.summary.servis} servi(s) sur {data.summary.points}</span>
            <span>{data.summary.nouveaux} nouveau(x) point(s)</span>
            <span>{data.summary.missions_validees} mission(s) validée(s) sur {data.summary.avec_mission}</span>
          </div>
          <Table rows={data.rows} onRowClick={(p) => p.merchant_id && setPassport(p.merchant_id)}
            empty={<Empty icon={Store} title="Aucun point de vente servi pour l'instant" />} columns={[
              { key: "name", label: "Point de vente", render: (p) => <span><b>{p.name}</b>{p.nouveau && <> <Chip label="Nouveau" tone="green" /></>}</span> },
              { key: "zone", label: "Zone", render: (p) => [p.quartier, p.commune].filter(Boolean).join(", ") },
              { key: "ca", label: "Ventes campagne", align: "right", render: (p) => p.ca ? fmtCFA(p.ca) : <span style={{ color: C.muted }}>Aucune</span> },
              { key: "volume", label: "Unités", align: "right", render: (p) => fmt(p.volume) },
              { key: "ca_previous", label: "Avant", align: "right", render: (p) => fmtCFA(p.ca_previous) },
              { key: "mission", label: "Mission", render: (p) => p.mission ? <span><Chip label={p.mission.status_label} tone={MISSION_TONE[p.mission.status] ?? "grey"} />{p.mission.agent && <span style={{ fontSize: 11, color: C.muted }}> {p.mission.agent}</span>}</span> : "—" },
            ]} />
        </>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </Panel>
  );
}
