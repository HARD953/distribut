"use client";
// Lanfia Disponibilité : présence réelle des produits en point de vente (document « Information », §1 à §5).
// Distingue rupture (vendu d'habitude, absent ce jour) et produit jamais distribué ; les taux sont
// calculés sur les PDV contrôlés, la couverture du marché se lit à part.
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import {
  AlertTriangle, BarChart3, ClipboardCheck, Download, Eye, MapPin, Package, PackageSearch, Plus, Route as RouteIcon,
  Store, Swords, Tag, Target, Trash2, TrendingUp,
} from "lucide-react";
import MerchantPassport from "./ui/MerchantPassport";
import {
  Banner, Bar, C, Chip, Empty, ErrorBox, Field, Kpi, Loading, Modal, MultiSelect, Panel, Table, Tabs, Tone, apiGet,
  apiSend, btn, btnGhost, card, fmt, fmtCFA, fmtDate, inputStyle, pct, saveCsv, useApi,
} from "./ui/kit";
import { ProductLabel } from "./ui/ProductThumb";
import { Can } from "./ui/rights";
import { Select } from "./ui/inputs";

interface Product { id: number; brand: number; brand_name: string; name: string; format: string; label: string; reference_price: string | null; active: boolean; product?: number | null; product_name?: string | null; thumbnail?: string | null }
interface Brand { id: number; name: string; client: number | null; client_name: string | null; category: string; is_competitor: boolean }
interface ClientRow { id: number; name: string }
interface ActionRow { action: string; action_label: string; reason: string; product: string; point_of_sale_id: number; merchant_id: string; name: string; commune: string; quartier: string; score: number; checked_at: string | null }
interface Report {
  scope: { recensed: number; controlled: number; coverage_rate: number; checks: number };
  kpis: { outlets_with_product: number; presence_rate: number; outlets_rupture: number; rupture_rate: number; statuses: Record<string, number>;
    numeric_distribution: number | null; oos_rate: number | null; price_drift: number | null; price_observations: number; shelf_share: number | null };
  per_product: { product_id: number; product: string; brand: string; thumbnail?: string | null; controlled: number; present: number; presence_rate: number; rupture: number; rupture_rate: number; never: number; never_rate: number; avg_price: number | null; reference_price: number | null }[];
  per_commune: { commune: string; recensed: number; controlled: number; presence_rate: number; rupture_rate: number; never: number }[];
  competition: { brand: string; is_competitor: boolean; present: number; presence_rate: number }[];
  visibility: Record<string, number>;
  trend: { month: string; presence_rate: number; rupture_rate: number; checks: number }[];
  actions: ActionRow[];
  category: string | null;
  reading_note: string;
}
interface PosLite { id: number; merchant_id: string; name: string; commune: string; quartier: string }

const ACTION_TONE: Record<string, Tone> = { reapprovisionner: "red", visibilite: "amber", prospecter: "violet", verifier: "grey" };
type Tab = "tableau" | "actions" | "concurrence" | "saisie" | "catalogue";

export default function DisponibiliteManagement() {
  const [tab, setTab] = useState<Tab>("tableau");
  const [filters, setFilters] = useState({ client: "", brand: "", communes: [] as string[], start: "", end: "" });
  const [passport, setPassport] = useState<string | null>(null);

  const clients = useApi<ClientRow[]>("/clients/", {}, []);
  const brands = useApi<Brand[]>("/brands/", {}, []);
  const products = useApi<Product[]>("/tracked-products/", { active: "all" }, []);
  const options = useApi<{ communes: string[] }>("/points-of-vente/filter-options/", {}, { communes: [] });
  const params = useMemo(() => ({
    client: filters.client, brand: filters.brand, communes: filters.communes.join(","), start: filters.start, end: filters.end,
  }), [filters]);
  const report = useApi<Report | null>(tab === "tableau" || tab === "actions" ? "/availability/report/" : null, params, null);

  return (
    <div className="space-y-4">
      <Banner icon={PackageSearch} kicker={navKicker("disponibilite")}
        title="Où vos produits sont présents, où ils manquent, et où agir"
        text="Constats terrain géolocalisés : produit disponible, rupture constatée ou jamais distribué. Les taux portent sur les points de vente effectivement contrôlés."
        actions={<Tabs<Tab> value={tab} onChange={setTab} items={[
          { value: "tableau", label: "Synthèse", icon: BarChart3 },
          { value: "actions", label: "Boutiques où agir", icon: Target },
          { value: "concurrence", label: "Concurrence", icon: Swords },
          { value: "saisie", label: "Saisir un contrôle", icon: ClipboardCheck },
          { value: "catalogue", label: "Produits suivis", icon: Tag },
        ]} />} />

      {(tab === "tableau" || tab === "actions") && (
        <div style={{ ...card, padding: 14 }} className="grid gap-3 md:grid-cols-5">
          <Field label="Client">
            <Select style={inputStyle} value={filters.client} onChange={(e) => setFilters({ ...filters, client: e.target.value, brand: "" })}>
              <option value="">Toutes mes marques</option>
              {clients.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Marque">
            <Select style={inputStyle} value={filters.brand} onChange={(e) => setFilters({ ...filters, brand: e.target.value })}>
              <option value="">—</option>
              {brands.data.filter((b) => !filters.client || String(b.client) === filters.client).map((b) =>
                <option key={b.id} value={b.id}>{b.name}{b.is_competitor ? " (concurrent)" : ""}</option>)}
            </Select>
          </Field>
          <Field label="Du"><input type="date" style={inputStyle} value={filters.start} onChange={(e) => setFilters({ ...filters, start: e.target.value })} /></Field>
          <Field label="Au"><input type="date" style={inputStyle} value={filters.end} onChange={(e) => setFilters({ ...filters, end: e.target.value })} /></Field>
          <Field label="Communes">
            <MultiSelect options={options.data.communes.map((c) => ({ value: c, label: c }))} value={filters.communes}
              onChange={(v) => setFilters({ ...filters, communes: v })} />
          </Field>
        </div>
      )}

      {tab === "tableau" && <Dashboard report={report.data} loading={report.loading} error={report.error} />}
      {tab === "actions" && <Actions report={report.data} loading={report.loading} onOpen={setPassport} />}
      {tab === "concurrence" && <Competition />}
      {tab === "saisie" && <CheckForm products={products.data.filter((p) => p.active)} />}
      {tab === "catalogue" && <Catalogue brands={brands} products={products} clients={clients.data} />}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}

function Dashboard({ report, loading, error }: { report: Report | null; loading: boolean; error: string | null }) {
  if (loading && !report) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!report || report.scope.checks === 0) {
    return <div style={card}><Empty icon={PackageSearch} title="Aucun contrôle sur ce périmètre"
      text="Déclarez les produits à suivre (onglet Produits suivis), puis saisissez des contrôles depuis l'app mobile ou l'onglet « Saisir un contrôle »." /></div>;
  }
  const maxChecks = Math.max(...report.trend.map((t) => t.checks), 1);
  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Kpi icon={Store} label="PDV recensés" value={fmt(report.scope.recensed)} sub="dans le périmètre" tone="blue" />
        <Kpi icon={MapPin} label="PDV contrôlés" value={fmt(report.scope.controlled)} sub={`couverture ${pct(report.scope.coverage_rate)}`} tone="violet" />
        <Kpi icon={Package} label="PDV avec un produit suivi" value={fmt(report.kpis.outlets_with_product)} sub={`${pct(report.kpis.presence_rate)} des PDV contrôlés`} tone="green" />
        <Kpi icon={AlertTriangle} label="Ruptures constatées" value={fmt(report.kpis.outlets_rupture)} sub={`${pct(report.kpis.rupture_rate)} des PDV contrôlés`} tone="red" />
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Kpi icon={Package} label="Disponibilité numérique (DN)" value={pct(report.kpis.numeric_distribution)} sub="PDV avec stock / PDV audités" tone="green" />
        <Kpi icon={AlertTriangle} label="Taux de rupture (OOS)" value={pct(report.kpis.oos_rate)} sub="parmi les distributeurs habituels" tone="red" />
        <Kpi icon={TrendingUp} label="Dérive tarifaire" value={report.kpis.price_drift === null ? "—" : `${report.kpis.price_drift > 0 ? "+" : ""}${report.kpis.price_drift} %`} sub={`vs prix conseillé (${fmt(report.kpis.price_observations)} relevés)`} tone="amber" />
        <Kpi icon={BarChart3} label="Part de linéaire" value={pct(report.kpis.shelf_share)} sub="estimée par les auditeurs" tone="violet" />
      </div>
      <div style={{ fontSize: 11, color: C.muted }}>ⓘ {report.reading_note}</div>

      <Panel icon={Package} title="Par produit">
        <Table rows={report.per_product} columns={[
          { key: "product", label: "Produit", render: (r) => <ProductLabel src={r.thumbnail} name={r.product} sub={r.brand} /> },
          { key: "controlled", label: "Contrôlés", align: "right", render: (r) => fmt(r.controlled) },
          { key: "presence_rate", label: "Présence", render: (r) => <Bar value={r.presence_rate} tone="green" label={pct(r.presence_rate)} /> },
          { key: "rupture_rate", label: "Rupture", render: (r) => <Bar value={r.rupture_rate} tone="red" label={pct(r.rupture_rate)} /> },
          { key: "never_rate", label: "Jamais distribué", render: (r) => <Bar value={r.never_rate} tone="amber" label={pct(r.never_rate)} /> },
          { key: "avg_price", label: "Prix moyen constaté", align: "right", render: (r) => r.avg_price ? <span>{fmtCFA(r.avg_price)}{r.reference_price ? <span style={{ color: C.muted }}> / {fmtCFA(r.reference_price)}</span> : null}</span> : "—" },
        ]} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel icon={MapPin} title="Par commune (les plus faibles en premier)">
          <Table rows={report.per_commune} columns={[
            { key: "commune", label: "Commune", render: (r) => <b>{r.commune}</b> },
            { key: "coverage", label: "Contrôlés / recensés", render: (r) => `${r.controlled} / ${r.recensed}` },
            { key: "presence_rate", label: "Présence", render: (r) => <Bar value={r.presence_rate} tone="green" label={pct(r.presence_rate)} /> },
            { key: "rupture_rate", label: "Rupture", render: (r) => pct(r.rupture_rate) },
          ]} />
        </Panel>
        <Panel icon={TrendingUp} title={`Concurrence${report.category ? ` — ${report.category}` : ""}`}>
          {report.competition.length === 0 ? <Empty icon={TrendingUp} title="Aucune marque comparable" /> :
            report.competition.map((c) => (
              <div key={c.brand} className="flex items-center gap-3" style={{ padding: "6px 0", fontSize: 12 }}>
                <span style={{ width: 150, fontWeight: 600 }}>{c.brand} {c.is_competitor && <Chip label="concurrent" tone="grey" />}</span>
                <div style={{ flex: 1 }}><Bar value={c.presence_rate} tone={c.is_competitor ? "grey" : "blue"} label={pct(c.presence_rate)} /></div>
              </div>
            ))}
          <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>Présence comparée sur les mêmes PDV contrôlés.</div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel icon={BarChart3} title="Évolution mensuelle">
          {report.trend.map((t) => (
            <div key={t.month} className="flex items-center gap-3" style={{ padding: "5px 0", fontSize: 12 }}>
              <span style={{ width: 70, color: C.muted }}>{t.month}</span>
              <div style={{ flex: 1 }}><Bar value={t.presence_rate} tone="green" label={`${t.presence_rate} %`} /></div>
              <span style={{ width: 90, color: C.redTx, fontSize: 11 }}>rupture {t.rupture_rate} %</span>
              <span style={{ width: 70, color: C.muted, fontSize: 11 }}><Bar value={t.checks} max={maxChecks} tone="grey" label={String(t.checks)} /></span>
            </div>
          ))}
          <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Comparez avant / après une campagne ou une action de distribution.</div>
        </Panel>
        <Panel icon={Eye} title="Visibilité des produits présents">
          {Object.keys(report.visibility).length === 0 ? <Empty icon={Eye} title="Visibilité non renseignée" /> :
            Object.entries(report.visibility).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="flex items-center gap-3" style={{ padding: "5px 0", fontSize: 12 }}>
                <span style={{ width: 160 }}>{k}</span>
                <div style={{ flex: 1 }}><Bar value={v} max={Math.max(...Object.values(report.visibility))} tone="violet" label={fmt(v)} /></div>
              </div>
            ))}
        </Panel>
      </div>
    </div>
  );
}

function Actions({ report, loading, onOpen }: { report: Report | null; loading: boolean; onOpen: (mid: string) => void }) {
  const [kind, setKind] = useState("");
  const [routeFor, setRouteFor] = useState<ActionRow[] | null>(null);
  if (loading && !report) return <Loading />;
  const rows = (report?.actions ?? []).filter((a) => !kind || a.action === kind);
  const counts = (report?.actions ?? []).reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.action]: (acc[a.action] ?? 0) + 1 }), {});
  return (
    <Panel icon={Target} title={`Liste priorisée : ${rows.length} action(s)`} right={
      <div className="flex flex-wrap gap-2">
        <Select style={{ ...inputStyle, width: 220 }} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Toutes les actions</option>
          <option value="reapprovisionner">Réapprovisionner ({counts.reapprovisionner ?? 0})</option>
          <option value="visibilite">Améliorer la visibilité ({counts.visibilite ?? 0})</option>
          <option value="prospecter">Prospecter / référencer ({counts.prospecter ?? 0})</option>
          <option value="verifier">Vérifier la distribution ({counts.verifier ?? 0})</option>
        </Select>
        <button style={btnGhost} onClick={() => saveCsv(rows, [
          { key: "action_label", label: "Action" }, { key: "merchant_id", label: "Merchant ID" }, { key: "name", label: "PDV" },
          { key: "commune", label: "Commune" }, { key: "quartier", label: "Quartier" }, { key: "product", label: "Produit" },
          { key: "reason", label: "Motif" }, { key: "score", label: "Score" }], "actions_disponibilite.csv")}>
          <Download size={13} /> Exporter
        </button>
        <Can module="disponibilite" action="create"><button style={btn(C.blue)} disabled={!rows.length} onClick={() => setRouteFor(rows.slice(0, 40))}>
          <RouteIcon size={13} /> Créer une tournée
        </button></Can>
      </div>}>
      <Table rows={rows} onRowClick={(r) => onOpen(r.merchant_id)} empty={<Empty icon={Target} title="Rien à traiter sur ce périmètre" />}
        columns={[
          { key: "action_label", label: "Action", render: (r) => <Chip label={r.action_label} tone={ACTION_TONE[r.action]} /> },
          { key: "name", label: "Point de vente", render: (r) => <span><b>{r.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.merchant_id}</span></span> },
          { key: "commune", label: "Zone", render: (r) => `${r.quartier || "—"}, ${r.commune}` },
          { key: "product", label: "Produit" },
          { key: "reason", label: "Motif", render: (r) => <span style={{ color: C.sub }}>{r.reason}</span> },
          { key: "score", label: "Score", align: "right" },
          { key: "checked_at", label: "Constat", render: (r) => fmtDate(r.checked_at) },
        ]} />
      {routeFor && <RouteModal stops={routeFor} onClose={() => setRouteFor(null)} />}
    </Panel>
  );
}

export function RouteModal({ stops, onClose, purpose = "disponibilite" }: { stops: { point_of_sale_id: number; name: string }[]; onClose: () => void; purpose?: string }) {
  const agents = useApi<{ id: number; name: string }[]>("/routes/agents/", {}, []);
  const [form, setForm] = useState({ name: `Tournée ${new Date().toLocaleDateString("fr-FR")}`, agent: "", date: new Date().toISOString().slice(0, 10) });
  const [result, setResult] = useState<{ distance_km: number; stops: unknown[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const create = async () => {
    try {
      setResult(await apiSend("post", "/routes/", { ...form, agent: form.agent || null, purpose,
        point_of_sale_ids: Array.from(new Set(stops.map((s) => s.point_of_sale_id))) }));
    } catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title="Créer une tournée optimisée" onClose={onClose} footer={result
      ? <button style={btn(C.blue)} onClick={onClose}>Fermer</button>
      : <><button style={btnGhost} onClick={onClose}>Annuler</button><button style={btn(C.blue)} onClick={create}><RouteIcon size={13} /> Créer</button></>}>
      {result ? (
        <div style={{ fontSize: 13, color: C.text }}>
          Tournée créée : <b>{result.stops.length} arrêts</b>, <b>{result.distance_km} km</b> au total, dans l'ordre de visite optimisé.
          Elle apparaît dans « Ciblage &amp; tournées » et dans l'app de l'agent.
        </div>
      ) : (
        <div className="grid gap-3">
          <ErrorBox message={error} />
          <Field label="Nom"><input style={inputStyle} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Agent">
              <Select style={inputStyle} value={form.agent} onChange={(e) => setForm({ ...form, agent: e.target.value })}>
                <option value="">Non assignée</option>
                {agents.data.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            <Field label="Date"><input type="date" style={inputStyle} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          </div>
          <div style={{ fontSize: 12, color: C.muted }}>{new Set(stops.map((s) => s.point_of_sale_id)).size} point(s) de vente. L'ordre est calculé pour minimiser la distance.</div>
        </div>
      )}
    </Modal>
  );
}

interface CheckRow { status: string; price: string; visibility: string; reason: string; evidence: string }
const EMPTY_ROW: CheckRow = { status: "", price: "", visibility: "", reason: "", evidence: "observe" };

function CheckForm({ products }: { products: Product[] }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<PosLite[]>([]);
  const [pos, setPos] = useState<PosLite | null>(null);
  const [rows, setRows] = useState<Record<number, CheckRow>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const find = async () => {
    try { setResults(await apiGet<PosLite[]>("/merchants/", { search })); } catch (e: any) { setError(e.message); }
  };
  const update = (id: number, patch: Partial<CheckRow>) =>
    setRows((r) => ({ ...r, [id]: { ...EMPTY_ROW, ...r[id], ...patch } }));
  const submit = async () => {
    if (!pos) return;
    const payload = Object.entries(rows).filter(([, r]) => r.status).map(([product, r]) => ({
      point_of_sale: pos.id, product: Number(product), status: r.status, evidence: r.evidence,
      price_observed: r.status === "disponible" && r.price ? Number(r.price) : null,
      visibility: r.status === "disponible" ? r.visibility : "", reason: r.status !== "disponible" ? r.reason : "",
    }));
    if (!payload.length) { setError("Renseignez au moins un produit."); return; }
    try {
      await apiSend("post", "/availability/checks/", payload);
      setMessage(`${payload.length} constat(s) enregistré(s) pour ${pos.name}.`);
      setRows({}); setPos(null); setResults([]); setSearch("");
    } catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-3">
      <ErrorBox message={error} onClose={() => setError(null)} />
      {message && <div style={{ ...card, padding: 12, background: C.greenBg, color: C.greenTx, fontSize: 13 }}>{message}</div>}
      <Panel icon={Store} title="1. Point de vente visité">
        <div className="flex gap-2">
          <input style={inputStyle} placeholder="Nom, Merchant ID, téléphone…" value={search} onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && find()} />
          <button style={btn(C.blue)} onClick={find}>Rechercher</button>
        </div>
        {pos ? <div className="mt-3 flex items-center gap-2" style={{ fontSize: 13 }}><Chip label="Sélectionné" tone="green" /> <b>{pos.name}</b> — {pos.quartier}, {pos.commune} ({pos.merchant_id})
          <button style={{ ...btnGhost, padding: "3px 8px" }} onClick={() => setPos(null)}>Changer</button></div>
          : results.slice(0, 10).map((r) => (
            <div key={r.id} onClick={() => setPos(r)} style={{ padding: "8px 4px", cursor: "pointer", fontSize: 12, borderBottom: `0.5px solid ${C.surface}` }}>
              <b>{r.name}</b> — {r.quartier}, {r.commune} <span style={{ color: C.muted }}>{r.merchant_id}</span>
            </div>))}
        <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>Sur le terrain, utilisez l'app mobile : la visite est alors géolocalisée et prouvée.</div>
      </Panel>
      {pos && (
        <Panel icon={ClipboardCheck} title="2. Constat par produit">
          {products.length === 0 ? <Empty icon={Tag} title="Aucun produit suivi" text="Ajoutez des produits dans l'onglet « Produits suivis »." /> :
            products.map((p) => {
              const r = rows[p.id];
              return (
                <div key={p.id} className="grid gap-2 md:grid-cols-5 items-end" style={{ padding: "8px 0", borderBottom: `0.5px solid ${C.surface}` }}>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{p.label}</div>
                  <Select style={inputStyle} value={r?.status ?? ""} onChange={(e) => update(p.id, { status: e.target.value })}>
                    <option value="">Non contrôlé</option><option value="disponible">Disponible</option>
                    <option value="rupture">Rupture constatée</option><option value="non_reference">Jamais distribué ici</option>
                  </Select>
                  {r?.status === "disponible" ? <>
                    <input style={inputStyle} type="number" placeholder="Prix constaté (FCFA)" value={r.price} onChange={(e) => update(p.id, { price: e.target.value })} />
                    <Select style={inputStyle} value={r.visibility} onChange={(e) => update(p.id, { visibility: e.target.value })}>
                      <option value="">Visibilité…</option><option value="etagere">Étagère</option><option value="refrigerateur">Réfrigérateur</option>
                      <option value="presentoir">Présentoir</option><option value="affiche">Affiche / PLV</option><option value="reserve">En réserve seulement</option>
                    </Select>
                  </> : r?.status ? <>
                    <Select style={inputStyle} value={r.reason} onChange={(e) => update(p.id, { reason: e.target.value })}>
                      <option value="">Raison (si connue)…</option><option value="rupture_fournisseur">Rupture fournisseur</option>
                      <option value="livraison">Livraison non effectuée</option><option value="tresorerie">Manque de trésorerie</option>
                      <option value="demande_faible">Demande faible</option><option value="non_propose">Jamais proposé</option>
                    </Select><span />
                  </> : <><span /><span /></>}
                  {r?.status ? <Select style={inputStyle} value={r.evidence} onChange={(e) => update(p.id, { evidence: e.target.value })}>
                    <option value="observe">Observé</option><option value="declare">Déclaré par le commerçant</option>
                  </Select> : <span />}
                </div>
              );
            })}
          <div className="flex justify-end mt-3"><Can module="disponibilite" action="create"><button style={btn(C.blue)} onClick={submit}><ClipboardCheck size={13} /> Enregistrer</button></Can></div>
        </Panel>
      )}
    </div>
  );
}

function Catalogue({ brands, products, clients }: {
  brands: ReturnType<typeof useApi<Brand[]>>; products: ReturnType<typeof useApi<Product[]>>; clients: ClientRow[];
}) {
  const [brandForm, setBrandForm] = useState<Partial<Brand> | null>(null);
  const [productForm, setProductForm] = useState<Partial<Product> | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Produits vendus (catalogue des distributeurs principaux) auxquels relier une référence suivie
  const sold = useApi<{ products: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const save = async (kind: "brand" | "product") => {
    try {
      const form = kind === "brand" ? brandForm : productForm;
      const url = kind === "brand" ? "/brands/" : "/tracked-products/";
      await apiSend(form?.id ? "patch" : "post", form?.id ? `${url}${form.id}/` : url, form);
      if (kind === "brand") { setBrandForm(null); brands.reload(); } else { setProductForm(null); products.reload(); }
    } catch (e: any) { setError(e.message); }
  };
  return (
    <div className="space-y-4">
      <ErrorBox message={error} onClose={() => setError(null)} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel icon={Tag} title="Marques observées" right={<Can module="disponibilite" action="create"><button style={btn(C.blue)} onClick={() => setBrandForm({ is_competitor: false })}><Plus size={13} /> Marque</button></Can>}>
          <Table rows={brands.data} onRowClick={(b) => setBrandForm(b)} columns={[
            { key: "name", label: "Marque", render: (b) => <b>{b.name}</b> },
            { key: "category", label: "Catégorie" },
            { key: "client_name", label: "Client", render: (b) => b.is_competitor ? <Chip label="Concurrent" tone="grey" /> : b.client_name ?? "—" },
          ]} />
        </Panel>
        <Panel icon={Package} title="Références suivies" right={<Can module="disponibilite" action="create"><button style={btn(C.blue)} disabled={!brands.data.length} onClick={() => setProductForm({ active: true })}><Plus size={13} /> Produit</button></Can>}>
          <Table rows={products.data} onRowClick={(p) => setProductForm(p)} columns={[
            { key: "label", label: "Produit", render: (p) => <ProductLabel src={p.thumbnail} name={p.label} /> },
            { key: "reference_price", label: "Prix conseillé", align: "right", render: (p) => p.reference_price ? fmtCFA(p.reference_price) : "—" },
            { key: "product", label: "Produit vendu", render: (p) => p.product_name ?? <span style={{ color: C.muted }}>non relié</span> },
            { key: "active", label: "Suivi", render: (p) => p.active ? <Chip label="actif" tone="green" /> : <Chip label="arrêté" tone="grey" /> },
          ]} />
        </Panel>
      </div>
      {brandForm && (
        <Modal title={brandForm.id ? "Modifier la marque" : "Nouvelle marque"} onClose={() => setBrandForm(null)}
          footer={<><button style={btnGhost} onClick={() => setBrandForm(null)}>Annuler</button><button style={btn(C.blue)} onClick={() => save("brand")}>Enregistrer</button></>}>
          <div className="grid gap-3">
            <Field label="Nom"><input style={inputStyle} value={brandForm.name ?? ""} onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })} /></Field>
            <Field label="Catégorie" hint="Les marques d'une même catégorie sont comparées entre elles."><input style={inputStyle} value={brandForm.category ?? ""} onChange={(e) => setBrandForm({ ...brandForm, category: e.target.value })} /></Field>
            <Field label="Client propriétaire">
              <Select style={inputStyle} value={brandForm.client ?? ""} onChange={(e) => setBrandForm({ ...brandForm, client: e.target.value ? Number(e.target.value) : null })}>
                <option value="">—</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <label className="flex items-center gap-2" style={{ fontSize: 12 }}><input type="checkbox" checked={!!brandForm.is_competitor}
              onChange={(e) => setBrandForm({ ...brandForm, is_competitor: e.target.checked })} /> Marque concurrente (observée pour comparaison)</label>
          </div>
        </Modal>
      )}
      {productForm && (
        <Modal title={productForm.id ? "Modifier la référence" : "Nouvelle référence suivie"} onClose={() => setProductForm(null)}
          footer={<>{productForm.id && <button style={{ ...btnGhost, color: C.redTx, marginRight: "auto" }} onClick={async () => {
            await apiSend("patch", `/tracked-products/${productForm.id}/`, { active: false }); setProductForm(null); products.reload();
          }}><Trash2 size={13} /> Arrêter le suivi</button>}
            <button style={btnGhost} onClick={() => setProductForm(null)}>Annuler</button><button style={btn(C.blue)} onClick={() => save("product")}>Enregistrer</button></>}>
          <div className="grid gap-3">
            <Field label="Marque">
              <Select style={inputStyle} value={productForm.brand ?? ""} onChange={(e) => setProductForm({ ...productForm, brand: Number(e.target.value) })}>
                <option value="">Choisir…</option>{brands.data.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Produit"><input style={inputStyle} value={productForm.name ?? ""} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} /></Field>
              <Field label="Format"><input style={inputStyle} placeholder="ex. 1,5 L" value={productForm.format ?? ""} onChange={(e) => setProductForm({ ...productForm, format: e.target.value })} /></Field>
            </div>
            <Field label="Prix conseillé (FCFA)"><input type="number" style={inputStyle} value={productForm.reference_price ?? ""} onChange={(e) => setProductForm({ ...productForm, reference_price: e.target.value })} /></Field>
            <Field label="Produit vendu correspondant" hint="Reliez la référence au produit de votre catalogue : la fiche « Performance produits » croise alors présence en rayon, prix et ventes. Laissez vide pour un produit concurrent.">
              <Select style={inputStyle} value={productForm.product ?? ""} onChange={(e) => setProductForm({ ...productForm, product: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Non relié</option>{(sold.data?.products ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </Select>
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

interface Competition {
  days: number; points_observed: number; observations: number;
  shelf: { ours: number; competitors: number; share: number | null };
  brands: { id: number; name: string; observations: number; points: number; avg_price: number | null; facings: number; shelf_share: number | null; promo_rate: number }[];
  competitor_products: { brand: string; product: string; format: string; avg_price: number | null; points: number; on_promotion: number }[];
  our_products: { brand: string; product: string; format: string; avg_price: number | null; points: number }[];
}
interface Observation { id: number; shop: string; brand: string; product: string; format: string; price: number | null; facings: number | null; on_promotion: boolean; note: string; observed_at: string; agent: string | null }

// Concurrence relevée en rayon par les vendeurs-livreurs (application Terrain) : prix, nombre de faces, promotions.
function Competition() {
  const [days, setDays] = useState("30");
  const data = useApi<Competition | null>("/competition/summary/", { days }, null);
  const recent = useApi<Observation[]>("/competition/observations/", {}, []);
  const d = data.data;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Field label="Période"><Select style={inputStyle} value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="7">7 derniers jours</option><option value="30">30 derniers jours</option><option value="90">3 mois</option></Select></Field>
      </div>
      <ErrorBox message={data.error} />
      {data.loading && !d ? <Loading /> : !d || !d.observations ? (
        <Empty icon={Swords} title="Aucun relevé de la concurrence" text="Les vendeurs-livreurs relèvent les produits concurrents (marque, prix, nombre de faces, promotion) pendant leurs visites, depuis l'application Terrain." />
      ) : (
        <>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <Kpi icon={Eye} label="Notre part de linéaire" value={d.shelf.share == null ? "—" : `${d.shelf.share} %`} tone={d.shelf.share != null && d.shelf.share < 30 ? "red" : "blue"}
              sub={`${fmt(d.shelf.ours)} faces contre ${fmt(d.shelf.competitors)} pour la concurrence`} />
            <Kpi icon={Store} label="Boutiques relevées" value={fmt(d.points_observed)} tone="grey" sub={`${fmt(d.observations)} relevés`} />
            <Kpi icon={Swords} label="Concurrent le plus visible" value={d.brands[0]?.name ?? "—"} tone="amber"
              sub={d.brands[0] ? `${d.brands[0].shelf_share ?? 0} % du linéaire · ${d.brands[0].points} boutiques` : ""} />
          </div>
          <Panel icon={Swords} title="Marques concurrentes">
            <Table rows={d.brands} columns={[
              { key: "name", label: "Marque", render: (b) => <b>{b.name}</b> },
              { key: "points", label: "Boutiques", align: "right", render: (b) => fmt(b.points) },
              { key: "shelf_share", label: "Part du linéaire", render: (b) => <Bar value={b.shelf_share ?? 0} tone="amber" label={`${b.shelf_share ?? 0} %`} /> },
              { key: "avg_price", label: "Prix moyen", align: "right", render: (b) => (b.avg_price == null ? "—" : fmtCFA(b.avg_price)) },
              { key: "promo_rate", label: "En promotion", align: "right", render: (b) => <span style={{ color: b.promo_rate >= 30 ? C.redTx : C.text }}>{b.promo_rate} %</span> },
            ]} />
          </Panel>
          <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))" }}>
            <Panel icon={Tag} title="Prix relevés : concurrence">
              <Table rows={d.competitor_products} columns={[
                { key: "product", label: "Produit", render: (p) => <span><b>{p.product}</b> {p.format}<br /><span style={{ fontSize: 10, color: C.muted }}>{p.brand}</span></span> },
                { key: "avg_price", label: "Prix moyen", align: "right", render: (p) => (p.avg_price == null ? "—" : fmtCFA(p.avg_price)) },
                { key: "points", label: "Boutiques", align: "right", render: (p) => <span>{fmt(p.points)}{p.on_promotion ? <> <Chip label="promo" tone="red" /></> : null}</span> },
              ]} />
            </Panel>
            <Panel icon={Tag} title="Prix relevés : nos produits">
              {!d.our_products.length ? <Empty icon={Tag} title="Aucun contrôle de nos produits sur la période" /> : (
                <Table rows={d.our_products} columns={[
                  { key: "product", label: "Produit", render: (p) => <span><b>{p.product}</b> {p.format}<br /><span style={{ fontSize: 10, color: C.muted }}>{p.brand}</span></span> },
                  { key: "avg_price", label: "Prix moyen", align: "right", render: (p) => (p.avg_price == null ? "—" : fmtCFA(p.avg_price)) },
                  { key: "points", label: "Boutiques", align: "right", render: (p) => fmt(p.points) },
                ]} />
              )}
            </Panel>
          </div>
          <Panel icon={ClipboardCheck} title="Derniers relevés">
            <Table rows={recent.data.slice(0, 50)} columns={[
              { key: "observed_at", label: "Date", render: (o) => fmtDate(o.observed_at) },
              { key: "shop", label: "Boutique" },
              { key: "product", label: "Produit", render: (o) => <span><b>{o.brand}</b> · {o.product} {o.format}</span> },
              { key: "price", label: "Prix", align: "right", render: (o) => (o.price == null ? "—" : fmtCFA(o.price)) },
              { key: "facings", label: "Faces", align: "right", render: (o) => (o.facings == null ? "—" : fmt(o.facings)) },
              { key: "promo", label: "", render: (o) => (o.on_promotion ? <Chip label="Promotion" tone="red" /> : null) },
              { key: "agent", label: "Relevé par", render: (o) => <span style={{ fontSize: 11 }}>{o.agent}{o.note && <><br /><span style={{ color: C.muted }}>{o.note}</span></>}</span> },
            ]} />
          </Panel>
        </>
      )}
    </div>
  );
}
