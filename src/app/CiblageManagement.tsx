"use client";
// Lanfia Target / White Space / Route / LanfiaScore :
// choisir les bons PDV, révéler les zones sous-couvertes, organiser les tournées, prioriser par score.
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import {
  Crosshair, Download, Filter, Gauge, Map as MapIcon, Navigation, RefreshCw, Route as RouteIcon, Save, Target,
} from "lucide-react";
import MerchantPassport from "./ui/MerchantPassport";
import { RouteModal } from "./DisponibiliteManagement";
import {
  Banner, Bar, C, Chip, Empty, ErrorBox, Field, Kpi, Loading, Modal, MultiSelect, Panel, Table, Tabs, Tone, apiSend,
  btn, btnGhost, card, daysAgo, downloadFile, fmt, fmtDate, freshnessTone, inputStyle, useApi,
} from "./ui/kit";
import { Can } from "./ui/rights";
import { Select } from "./ui/inputs";

interface Pos { id: number; merchant_id: string; name: string; commune: string; quartier: string; type: string; score_global: number; potentiel: string; last_verified_at: string | null }
interface Segment { id: number; name: string; description: string; criteria: Criteria; created_at: string }
interface Criteria {
  communes?: string[]; types?: string[]; potentiels?: string[]; min_score?: string; min_lanfia_score?: string;
  eligibilite?: string; brander?: string; operators?: string[]; verified_within_days?: string; consent_only?: boolean;
  product_id?: string; availability?: string;
}
interface Zone { commune: string; quartier: string; recensed: number; high_potential: number; avg_score: number; controlled: number; present: number; presence_rate: number | null; priority: number }
interface Stop { id: number; order: number; leg_km: number; point_of_sale: Pos; visited: null | { at: string; proof: boolean } }
interface RouteRow { id: number; name: string; agent_name: string | null; date: string; purpose: string; status: string; distance_km: number; stops: Stop[]; progress: { done: number; total: number } }
interface Score { point_of_sale: Pos; score: number; grade: string; data_sufficiency: number; computed_at: string }
interface Product { id: number; label: string }

const ROUTE_STATUS: Record<string, { label: string; tone: Tone }> = {
  planifiee: { label: "Planifiée", tone: "violet" }, en_cours: { label: "En cours", tone: "blue" },
  terminee: { label: "Terminée", tone: "green" }, annulee: { label: "Annulée", tone: "grey" },
};
const GRADE_TONE: Record<string, Tone> = { A: "green", B: "blue", C: "amber", D: "red" };
type Tab = "segments" | "whitespace" | "tournees" | "scores";

export default function CiblageManagement() {
  const [tab, setTab] = useState<Tab>("segments");
  const [passport, setPassport] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <Banner icon={Crosshair} kicker={navKicker("ciblage")}
        title="Visiter d'abord les boutiques qui peuvent réellement changer la performance"
        text="Voir le marché → choisir les PDV → agir sur le terrain → prouver. Chaque sélection peut devenir une tournée optimisée."
        actions={<Tabs<Tab> value={tab} onChange={setTab} items={[
          { value: "segments", label: "Ciblage", icon: Filter },
          { value: "whitespace", label: "Zones blanches", icon: MapIcon },
          { value: "tournees", label: "Tournées", icon: RouteIcon },
          { value: "scores", label: "LanfiaScore", icon: Gauge },
        ]} />} />
      {tab === "segments" && <Segments onOpen={setPassport} />}
      {tab === "whitespace" && <WhiteSpace />}
      {tab === "tournees" && <Routes onOpen={setPassport} />}
      {tab === "scores" && <Scores onOpen={setPassport} />}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}

function Segments({ onOpen }: { onOpen: (mid: string) => void }) {
  const options = useApi<{ communes: string[]; types: { value: string; label: string }[]; potentiels: { value: string; label: string }[] }>(
    "/points-of-vente/filter-options/", {}, { communes: [], types: [], potentiels: [] });
  const products = useApi<Product[]>("/tracked-products/", {}, []);
  const segments = useApi<Segment[]>("/segments/", {}, []);
  const [criteria, setCriteria] = useState<Criteria>({});
  const [preview, setPreview] = useState<{ count: number; by_commune: Record<string, number>; sample: Pos[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveName, setSaveName] = useState<string | null>(null);
  const [routeFor, setRouteFor] = useState<Pos[] | null>(null);
  const set = (patch: Criteria) => setCriteria((c) => ({ ...c, ...patch }));

  const run = async () => {
    try { setPreview(await apiSend("post", "/segments/preview/", { criteria })); setError(null); }
    catch (e: any) { setError(e.message); }
  };
  const save = async () => {
    try { await apiSend("post", "/segments/", { name: saveName, criteria }); setSaveName(null); segments.reload(); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <ErrorBox message={error} onClose={() => setError(null)} />
      <Panel icon={Filter} title="Critères de sélection">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Communes"><MultiSelect options={options.data.communes.map((c) => ({ value: c, label: c }))} value={criteria.communes ?? []} onChange={(v) => set({ communes: v })} /></Field>
          <Field label="Types de PDV"><MultiSelect options={options.data.types} value={criteria.types ?? []} onChange={(v) => set({ types: v })} /></Field>
          <Field label="Potentiel"><MultiSelect options={options.data.potentiels} value={criteria.potentiels ?? []} onChange={(v) => set({ potentiels: v })} /></Field>
          <Field label="Score terrain minimum"><input type="number" style={inputStyle} value={criteria.min_score ?? ""} onChange={(e) => set({ min_score: e.target.value })} /></Field>
          <Field label="LanfiaScore minimum"><input type="number" style={inputStyle} value={criteria.min_lanfia_score ?? ""} onChange={(e) => set({ min_lanfia_score: e.target.value })} /></Field>
          <Field label="Éligibilité">
            <Select style={inputStyle} value={criteria.eligibilite ?? ""} onChange={(e) => set({ eligibilite: e.target.value })}>
              <option value="">—</option><option value="branding">Branding</option><option value="activation">Activation</option><option value="exclusivite">Exclusivité</option>
            </Select>
          </Field>
          <Field label="Déjà brandé ?">
            <Select style={inputStyle} value={criteria.brander ?? ""} onChange={(e) => set({ brander: e.target.value })}>
              <option value="">Indifférent</option><option value="false">Non brandé</option><option value="true">Brandé</option>
            </Select>
          </Field>
          <Field label="Paiement mobile observé"><MultiSelect options={[{ value: "wave", label: "Wave" }, { value: "orange", label: "Orange" }, { value: "mtn", label: "MTN" }, { value: "moov", label: "Moov" }]}
            value={criteria.operators ?? []} onChange={(v) => set({ operators: v })} /></Field>
          <Field label="Vérifié depuis moins de (jours)"><input type="number" style={inputStyle} value={criteria.verified_within_days ?? ""} onChange={(e) => set({ verified_within_days: e.target.value })} /></Field>
          <Field label="Produit suivi">
            <Select style={inputStyle} value={criteria.product_id ?? ""} onChange={(e) => set({ product_id: e.target.value })}>
              <option value="">—</option>{products.data.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </Field>
          <Field label="… dont la disponibilité est">
            <Select style={inputStyle} value={criteria.availability ?? ""} disabled={!criteria.product_id} onChange={(e) => set({ availability: e.target.value })}>
              <option value="">—</option><option value="disponible">Disponible</option><option value="rupture">En rupture</option>
              <option value="non_reference">Jamais distribué</option><option value="jamais_controle">Jamais contrôlé</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2" style={{ fontSize: 12, marginTop: 18 }}>
            <input type="checkbox" checked={!!criteria.consent_only} onChange={(e) => set({ consent_only: e.target.checked })} /> Uniquement avec consentement au partage
          </label>
        </div>
        <div className="flex flex-wrap justify-end gap-2 mt-4">
          <button style={btnGhost} onClick={() => { setCriteria({}); setPreview(null); }}>Réinitialiser</button>
          <button style={btn(C.blue)} onClick={run}><Target size={13} /> Prévisualiser</button>
        </div>
      </Panel>

      {preview && (
        <Panel icon={Target} title={`${fmt(preview.count)} point(s) de vente correspondent`} right={
          <div className="flex gap-2">
            <Can module="ciblage" action="create"><button style={btnGhost} onClick={() => setSaveName("")}><Save size={13} /> Enregistrer le segment</button></Can>
            <button style={btn(C.blue)} disabled={!preview.count} onClick={() => setRouteFor(preview.sample)}><RouteIcon size={13} /> Tournée (50 premiers)</button>
          </div>}>
          <div className="flex flex-wrap gap-2 mb-3">
            {Object.entries(preview.by_commune).sort((x, y) => Number(y[1]) - Number(x[1])).slice(0, 12).map(([c, n]) => <Chip key={c} label={`${c} : ${n}`} tone="blue" />)}
            {Object.keys(preview.by_commune).length > 12 && <Chip label={`+ ${Object.keys(preview.by_commune).length - 12} autres communes`} tone="grey" />}
          </div>
          <Table rows={preview.sample} onRowClick={(r) => onOpen(r.merchant_id)} columns={[
            { key: "name", label: "Point de vente", render: (r) => <b>{r.name}</b> },
            { key: "commune", label: "Zone", render: (r) => `${r.quartier || "—"}, ${r.commune}` },
            { key: "type", label: "Type" }, { key: "potentiel", label: "Potentiel" },
            { key: "score_global", label: "Score", align: "right" },
            { key: "last_verified_at", label: "Vérifié", render: (r) => <Chip label={daysAgo(r.last_verified_at)} tone={freshnessTone(r.last_verified_at)} /> },
          ]} />
        </Panel>
      )}

      <Panel icon={Save} title="Segments enregistrés">
        <Table rows={segments.data} empty={<Empty icon={Save} title="Aucun segment enregistré" />} columns={[
          { key: "name", label: "Segment", render: (s) => <b>{s.name}</b> },
          { key: "criteria", label: "Critères", render: (s) => <span style={{ fontSize: 11, color: C.sub }}>{Object.entries(s.criteria).filter(([, v]) => v && (!Array.isArray(v) || v.length)).map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(", ") : v}`).join(" · ")}</span> },
          { key: "created_at", label: "Créé le", render: (s) => fmtDate(s.created_at) },
          { key: "actions", label: "", render: (s) => <span className="flex gap-2">
            <button style={{ ...btnGhost, padding: "4px 8px" }} onClick={() => { setCriteria(s.criteria); setPreview(null); }}>Charger</button>
            <button style={{ ...btnGhost, padding: "4px 8px" }} onClick={() => downloadFile(`/segments/${s.id}/export/`, `segment_${s.id}.csv`).catch((e) => setError(e.message))}><Download size={12} /> CSV</button>
          </span> },
        ]} />
      </Panel>

      {saveName !== null && (
        <Modal title="Enregistrer le segment" onClose={() => setSaveName(null)} footer={<><button style={btnGhost} onClick={() => setSaveName(null)}>Annuler</button><button style={btn(C.blue)} disabled={!saveName} onClick={save}>Enregistrer</button></>}>
          <Field label="Nom du segment"><input style={inputStyle} value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="ex. Supérettes Cocody à fort potentiel" /></Field>
        </Modal>
      )}
      {routeFor && <RouteModal purpose="prospection" stops={routeFor.map((p) => ({ point_of_sale_id: p.id, name: p.name }))} onClose={() => setRouteFor(null)} />}
    </div>
  );
}

function WhiteSpace() {
  const brands = useApi<{ id: number; name: string; is_competitor: boolean }[]>("/brands/", {}, []);
  const [brand, setBrand] = useState("");
  const data = useApi<{ zones: Zone[]; zones_to_census: { commune: string; quartier: string }[] } | null>("/white-space/", { brand }, null);
  const maxPriority = Math.max(...(data.data?.zones ?? []).map((z) => z.priority), 1);
  return (
    <div className="space-y-4">
      <div style={{ ...card, padding: 14 }} className="flex flex-wrap items-end gap-3">
        <Field label="Mesurer la présence d'une marque (facultatif)">
          <Select style={{ ...inputStyle, width: 280 }} value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">Potentiel recensé uniquement</option>
            {brands.data.filter((b) => !b.is_competitor).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <span style={{ fontSize: 11, color: C.muted, maxWidth: 520 }}>Priorité = potentiel moyen des PDV recensés + nombre de PDV à fort potentiel + faible présence de la marque.</span>
      </div>
      {data.loading ? <Loading /> : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Panel icon={MapIcon} title="Zones prioritaires">
              <Table rows={data.data?.zones ?? []} columns={[
                { key: "zone", label: "Quartier", render: (z) => <span><b>{z.quartier}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{z.commune}</span></span> },
                { key: "recensed", label: "PDV recensés", align: "right" },
                { key: "high_potential", label: "Fort potentiel", align: "right" },
                { key: "avg_score", label: "Score moyen", align: "right" },
                { key: "presence_rate", label: "Présence marque", render: (z) => z.presence_rate === null ? <span style={{ color: C.muted }}>non contrôlée</span> : `${z.presence_rate} % (${z.present}/${z.controlled})` },
                { key: "priority", label: "Priorité", render: (z) => <Bar value={z.priority} max={maxPriority} tone={z.priority > maxPriority * 0.7 ? "red" : "amber"} label={String(z.priority)} /> },
              ]} />
            </Panel>
          </div>
          <Panel icon={Navigation} title={`Quartiers à recenser (${data.data?.zones_to_census.length ?? 0})`}>
            {(data.data?.zones_to_census ?? []).length === 0 ? <Empty icon={Navigation} title="Aucun quartier non couvert" /> :
              <div className="flex flex-wrap gap-1.5">{data.data!.zones_to_census.map((z) => <Chip key={`${z.commune}-${z.quartier}`} label={`${z.quartier} (${z.commune})`} tone="grey" />)}</div>}
            <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>Quartiers connus (Zones géographiques) sans aucun point de vente recensé : zones à prospecter.</div>
          </Panel>
        </div>
      )}
    </div>
  );
}

function Routes({ onOpen }: { onOpen: (mid: string) => void }) {
  const [date, setDate] = useState("");
  const routes = useApi<RouteRow[]>("/routes/", { date }, []);
  const [open, setOpen] = useState<RouteRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setStatus = async (r: RouteRow, status: string) => {
    try { const updated = await apiSend<RouteRow>("post", `/routes/${r.id}/set_status/`, { status }); setOpen(updated); routes.reload(); }
    catch (e: any) { setError(e.message); }
  };
  const reoptimize = async (r: RouteRow) => {
    try { setOpen(await apiSend<RouteRow>("post", `/routes/${r.id}/reoptimize/`)); routes.reload(); } catch (e: any) { setError(e.message); }
  };
  return (
    <div className="space-y-4">
      <ErrorBox message={error} onClose={() => setError(null)} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Kpi icon={RouteIcon} label="Tournées" value={fmt(routes.data.length)} tone="blue" />
        <Kpi icon={Navigation} label="Arrêts planifiés" value={fmt(routes.data.reduce((s, r) => s + r.progress.total, 0))} tone="violet" />
        <Kpi icon={Target} label="Arrêts réalisés" value={fmt(routes.data.reduce((s, r) => s + r.progress.done, 0))} tone="green" />
        <Kpi icon={MapIcon} label="Distance totale" value={`${fmt(Math.round(routes.data.reduce((s, r) => s + r.distance_km, 0)))} km`} tone="amber" />
      </div>
      <Panel icon={RouteIcon} title="Tournées" right={<input type="date" style={{ ...inputStyle, width: 170 }} value={date} onChange={(e) => setDate(e.target.value)} />}>
        {routes.loading ? <Loading /> : <Table rows={routes.data} onRowClick={setOpen}
          empty={<Empty icon={RouteIcon} title="Aucune tournée" text="Créez une tournée depuis un segment (onglet Ciblage) ou depuis la liste « Boutiques où agir » de Disponibilité." />} columns={[
            { key: "date", label: "Date", render: (r) => fmtDate(r.date) },
            { key: "name", label: "Tournée", render: (r) => <b>{r.name}</b> },
            { key: "agent_name", label: "Agent", render: (r) => r.agent_name ?? <span style={{ color: C.muted }}>non assignée</span> },
            { key: "status", label: "Statut", render: (r) => <Chip label={ROUTE_STATUS[r.status]?.label ?? r.status} tone={ROUTE_STATUS[r.status]?.tone ?? "grey"} /> },
            { key: "progress", label: "Avancement", render: (r) => <Bar value={r.progress.done} max={r.progress.total} tone="green" label={`${r.progress.done}/${r.progress.total}`} /> },
            { key: "distance_km", label: "Distance", align: "right", render: (r) => `${r.distance_km} km` },
          ]} />}
      </Panel>
      {open && (
        <Modal title={`${open.name} — ${open.distance_km} km`} width={760} onClose={() => setOpen(null)} footer={<>
          <button style={btnGhost} onClick={() => reoptimize(open)}><RefreshCw size={13} /> Réoptimiser</button>
          {open.status === "planifiee" && <button style={btn(C.blue)} onClick={() => setStatus(open, "en_cours")}>Démarrer</button>}
          {open.status === "en_cours" && <button style={btn(C.green)} onClick={() => setStatus(open, "terminee")}>Terminer</button>}
          {open.status !== "annulee" && open.status !== "terminee" && <button style={{ ...btnGhost, color: C.redTx }} onClick={() => setStatus(open, "annulee")}>Annuler la tournée</button>}
        </>}>
          <Table rows={open.stops} onRowClick={(s) => onOpen(s.point_of_sale.merchant_id)} columns={[
            { key: "order", label: "#", align: "right" },
            { key: "pos", label: "Point de vente", render: (s) => <span><b>{s.point_of_sale.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{s.point_of_sale.quartier}, {s.point_of_sale.commune}</span></span> },
            { key: "leg_km", label: "Trajet", align: "right", render: (s) => `${s.leg_km} km` },
            { key: "visited", label: "Visite", render: (s) => s.visited ? <Chip label={s.visited.proof ? "faite, prouvée" : "faite, sans preuve GPS"} tone={s.visited.proof ? "green" : "amber"} /> : <Chip label="à faire" tone="grey" /> },
          ]} />
        </Modal>
      )}
    </div>
  );
}

function Scores({ onOpen }: { onOpen: (mid: string) => void }) {
  const [grade, setGrade] = useState("");
  const scores = useApi<Score[]>("/scores/", { grade }, []);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const recompute = async () => {
    setBusy(true);
    try {
      const r = await apiSend<{ computed: number; grades: Record<string, number> }>("post", "/scores/recompute/");
      setInfo(`${r.computed} scores recalculés — ${Object.entries(r.grades).map(([g, n]) => `${g} : ${n}`).join(", ")}`);
      scores.reload();
    } finally { setBusy(false); }
  };
  const byGrade = scores.data.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.grade]: (acc[s.grade] ?? 0) + 1 }), {});
  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        {["A", "B", "C", "D"].map((g) => <Kpi key={g} icon={Gauge} label={`Classe ${g}`} value={fmt(byGrade[g] ?? 0)}
          sub={{ A: "≥ 75", B: "60 – 74", C: "45 – 59", D: "< 45" }[g]} tone={GRADE_TONE[g]} />)}
      </div>
      <Panel icon={Gauge} title="LanfiaScore — capacité commerciale (pas un score de crédit)" right={
        <div className="flex gap-2">
          <Select style={{ ...inputStyle, width: 140 }} value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="">Toutes classes</option>{["A", "B", "C", "D"].map((g) => <option key={g} value={g}>Classe {g}</option>)}
          </Select>
          <Can module="ciblage" action="update"><button style={btn(C.blue)} disabled={busy} onClick={recompute}><RefreshCw size={13} /> {busy ? "Calcul…" : "Recalculer"}</button></Can>
        </div>}>
        {info && <div style={{ fontSize: 12, color: C.greenTx, marginBottom: 8 }}>{info}</div>}
        <div style={{ fontSize: 11, color: C.muted, marginBottom: 10 }}>
          Potentiel commercial 30 · Régularité 25 · Fiabilité de paiement 25 · Qualité 10 · Croissance 10. Cliquez sur une ligne pour le détail.
        </div>
        {scores.loading ? <Loading /> : <Table rows={scores.data} onRowClick={(s) => onOpen(s.point_of_sale.merchant_id)}
          empty={<Empty icon={Gauge} title="Aucun score calculé" text="Lancez « Recalculer »." />} columns={[
            { key: "pos", label: "Point de vente", render: (s) => <span><b>{s.point_of_sale.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{s.point_of_sale.merchant_id}</span></span> },
            { key: "zone", label: "Zone", render: (s) => `${s.point_of_sale.quartier || "—"}, ${s.point_of_sale.commune}` },
            { key: "score", label: "Score", render: (s) => <Bar value={s.score} tone={GRADE_TONE[s.grade]} label={`${s.score}`} /> },
            { key: "grade", label: "Classe", render: (s) => <Chip label={s.grade} tone={GRADE_TONE[s.grade]} /> },
            { key: "data_sufficiency", label: "Données réelles", render: (s) => `${s.data_sufficiency} %` },
          ]} />}
      </Panel>
    </div>
  );
}
