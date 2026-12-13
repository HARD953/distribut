"use client";
/**
 * Pilotage › Rapports de performance : le rapport du périmètre du compte sur la période choisie, comparé à la période
 * précédente de même durée. Mêmes chiffres que les objectifs et la Vue d'ensemble (ventes aux points de vente, sans
 * double compte des livraisons), filtrables par distributeur, commercial, produit, communes, type de point et canal,
 * puis ventilés par axe. Cliquer une ligne resserre le rapport sur elle (ou ouvre la fiche du client).
 * API : /performance/reports/, /performance/options/, /points-of-vente/filter-options/.
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import {
  Area, Bar as RBar, CartesianGrid, ComposedChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  BarChart3, Boxes, Calendar, CircleDollarSign, Download, FileText, Filter, Layers, MapPin, Printer, Receipt,
  RotateCcw, ShoppingBag, Store, TrendingUp, Undo2, Users, Wallet, X,
} from "lucide-react";
import {
  Banner, Bar, C, Chip, ErrorBox, Field, KpiCard, Loading, MultiSelect, Panel, Select, Table, Tabs, btn, btnGhost,
  fmt, fmtCFA, fmtDate, inputStyle, saveCsv, useApi,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import MerchantPassport from "./ui/MerchantPassport";

type Dim = "produit" | "commune" | "quartier" | "type" | "distributeur" | "commercial" | "client" | "canal";
interface Row {
  key: string; label: string; detail: string; ca: number; volume: number; transactions: number; clients: number;
  panier_moyen: number | null; part: number | null; ca_precedent: number; evolution: number | null; merchant_id: string | null;
}
interface Report {
  start: string; end: string; previous_start: string; previous_end: string; grain: "jour" | "semaine" | "mois"; filtered: boolean;
  summary: { ca: number; ca_precedent: number; evolution_ca: number | null; volume: number; transactions: number;
    panier_moyen: number | null; clients: number; clients_precedent: number; produits: number };
  indicators: Record<string, number | null> | null; trend: Record<string, number> | null;
  money: { encaisse: number; avoirs: number; commandes: number; commandes_annulees: number; commandes_livrees: number };
  series: { periode: string; ca: number; volume: number; transactions: number; ca_precedent: number }[];
  breakdowns: Record<Dim, Row[]>;
}
interface Options { commercials: { id: number; name: string }[]; distributors: { id: number; name: string }[]; products: { id: number; name: string }[] }
interface Geo { communes: string[]; types: { value: string; label: string }[] }

const DIMS: { value: Dim; label: string; icon: React.ComponentType<any> }[] = [
  { value: "produit", label: "Produits", icon: Boxes }, { value: "commune", label: "Communes", icon: MapPin },
  { value: "quartier", label: "Quartiers", icon: MapPin }, { value: "type", label: "Types de point", icon: Store },
  { value: "distributeur", label: "Distributeurs", icon: Layers }, { value: "commercial", label: "Vendeurs-livreurs", icon: Users },
  { value: "client", label: "Clients", icon: ShoppingBag }, { value: "canal", label: "Canaux", icon: Receipt },
];
const CHANNELS = [
  { value: "commande", label: "Commandes" }, { value: "vente_pdv", label: "Ventes directes en boutique" },
  { value: "vente_pushcart", label: "Ventes pushcart" },
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
const PERIODS: { value: string; label: string; range: () => [string, string] }[] = [
  { value: "mois", label: "Ce mois", range: () => { const t = new Date(); return [iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(t)]; } },
  { value: "mois_prec", label: "Mois dernier", range: () => { const t = new Date(); return [iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)), iso(new Date(t.getFullYear(), t.getMonth(), 0))]; } },
  { value: "7", label: "7 derniers jours", range: () => [iso(daysAgo(6)), iso(new Date())] },
  { value: "30", label: "30 derniers jours", range: () => [iso(daysAgo(29)), iso(new Date())] },
  { value: "90", label: "3 derniers mois", range: () => [iso(daysAgo(89)), iso(new Date())] },
  { value: "annee", label: "Cette année", range: () => [iso(new Date(new Date().getFullYear(), 0, 1)), iso(new Date())] },
];

const evo = (v: number | null | undefined) => v === null || v === undefined ? <span style={{ color: C.muted }}>—</span>
  : <Chip label={`${v >= 0 ? "▲" : "▼"} ${Math.abs(v).toFixed(1).replace(".", ",")} %`} tone={v >= 0 ? "green" : "red"} />;
const periodLabel = (p: string, grain: Report["grain"]) => {
  const d = new Date(p);
  if (grain === "mois") return d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
  return `${grain === "semaine" ? "sem. " : ""}${d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}`;
};

export default function RapportsManagement({ onOpen }: { onOpen?: (tab: string) => void }) {
  const canExport = useRights("analytique")("export");
  const [period, setPeriod] = useState("mois");
  const [[start, end], setRange] = useState<[string, string]>(PERIODS[0].range());
  const [grain, setGrain] = useState("");
  const [f, setF] = useState({ distributor: "", vendor: "", product: "", communes: [] as string[], types: [] as string[], canal: "" });
  const [dim, setDim] = useState<Dim>("produit");
  const [passport, setPassport] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const params = useMemo(() => ({ start, end, grain: grain || undefined, distributor: f.distributor || undefined,
    vendor: f.vendor || undefined, product: f.product || undefined, communes: f.communes.join(",") || undefined,
    types: f.types.join(",") || undefined, canal: f.canal || undefined }), [start, end, grain, f]);
  const report = useApi<Report | null>("/performance/reports/", params, null);
  const options = useApi<Options | null>("/performance/options/", {}, null);
  const geo = useApi<Geo | null>("/points-of-vente/filter-options/", {}, null);
  const r = report.data;

  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const activeFilters = [
    f.distributor && { k: "distributor", label: `Distributeur : ${options.data?.distributors.find((d) => String(d.id) === f.distributor)?.name ?? "…"}` },
    f.vendor && { k: "vendor", label: `Commercial : ${options.data?.commercials.find((d) => String(d.id) === f.vendor)?.name ?? "…"}` },
    f.product && { k: "product", label: `Produit : ${options.data?.products.find((d) => String(d.id) === f.product)?.name ?? "…"}` },
    f.communes.length && { k: "communes", label: `Communes : ${f.communes.length > 3 ? `${f.communes.length} choisies` : f.communes.join(", ")}` },
    f.types.length && { k: "types", label: `Types : ${f.types.length}` },
    f.canal && { k: "canal", label: `Canal : ${CHANNELS.find((c) => c.value === f.canal)?.label}` },
  ].filter(Boolean) as { k: keyof typeof f; label: string }[];

  // Cliquer une ligne resserre le rapport sur elle ; un client ouvre sa fiche
  const drill = (row: Row) => {
    if (dim === "client") { if (row.merchant_id) setPassport(row.merchant_id); return; }
    if (dim === "commune") set({ communes: [row.key] });
    else if (dim === "distributeur") set({ distributor: row.key });
    else if (dim === "commercial" && row.key !== "None") set({ vendor: row.key });
    else if (dim === "canal") set({ canal: row.key });
    else if (dim === "type") set({ types: [row.key] });
    else if (dim === "produit") {
      const p = options.data?.products.find((x) => x.name === row.key);
      if (p) set({ product: String(p.id) });
    } else if (dim === "quartier") set({ communes: [row.detail] });
  };

  const rows = r?.breakdowns[dim] ?? [];
  const dimLabel = DIMS.find((d) => d.value === dim)!.label;
  const csvColumns = [
    { key: "label", label: dimLabel }, { key: "detail", label: "Précision" }, { key: "ca", label: "Ventes (FCFA)" },
    { key: "part", label: "Part (%)" }, { key: "ca_precedent", label: "Période précédente (FCFA)" }, { key: "evolution", label: "Évolution (%)" },
    { key: "volume", label: "Unités" }, { key: "transactions", label: "Transactions" }, { key: "clients", label: "Clients" },
    { key: "panier_moyen", label: "Panier moyen (FCFA)" },
  ];
  const exportAll = () => {
    if (!r) return;
    const all = DIMS.flatMap((d) => r.breakdowns[d.value].map((row) => ({ axe: d.label, ...row })));
    saveCsv(all, [{ key: "axe", label: "Axe" }, ...csvColumns], `rapport_${start}_${end}.csv`);
  };

  const s = r?.summary;
  return (
    <div className="space-y-4">
      <Banner icon={BarChart3} kicker={navKicker("rapports")} title="Vos chiffres, justes et comparés"
        text="Les ventes aux points de vente de votre périmètre, avec les mêmes définitions que vos objectifs. Choisissez la période, filtrez, puis ventilez par produit, zone, distributeur, commercial ou client. Cliquez une ligne pour resserrer le rapport sur elle."
        actions={<>
          {canExport && <button style={btn("#fff", C.navy)} disabled={!r} onClick={exportAll}><Download size={13} /> Exporter tout (CSV)</button>}
          {canExport && <button style={btn("rgba(255,255,255,0.16)")} onClick={() => window.print()}><Printer size={13} /> Imprimer</button>}
        </>} />

      {/* Période et filtres */}
      <div style={{ background: "#fff", borderRadius: 14, border: `1px solid ${C.lineL}`, padding: 14 }} className="space-y-3 no-print">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Période">
            <Select style={{ ...inputStyle, width: 190 }} value={period} onChange={(e) => {
              setPeriod(e.target.value);
              const p = PERIODS.find((x) => x.value === e.target.value);
              if (p) setRange(p.range());
            }}>
              {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              <option value="perso">Dates choisies</option>
            </Select>
          </Field>
          <Field label="Du"><input type="date" style={{ ...inputStyle, width: 150 }} value={start} max={end}
            onChange={(e) => { setPeriod("perso"); setRange([e.target.value, end]); }} /></Field>
          <Field label="Au"><input type="date" style={{ ...inputStyle, width: 150 }} value={end} min={start}
            onChange={(e) => { setPeriod("perso"); setRange([start, e.target.value]); }} /></Field>
          <Field label="Détail de la courbe">
            <Select style={{ ...inputStyle, width: 150 }} value={grain} onChange={(e) => setGrain(e.target.value)}>
              <option value="">Automatique</option><option value="jour">Par jour</option>
              <option value="semaine">Par semaine</option><option value="mois">Par mois</option>
            </Select>
          </Field>
          <button style={btnGhost} onClick={() => setShowFilters(!showFilters)}><Filter size={13} /> Filtres{activeFilters.length ? ` (${activeFilters.length})` : ""}</button>
          {r && <span style={{ fontSize: 11, color: C.muted }}><Calendar size={11} style={{ display: "inline", marginRight: 4 }} />
            comparé au {fmtDate(r.previous_start)} – {fmtDate(r.previous_end)}</span>}
        </div>
        {showFilters && (
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <Field label="Distributeur">
              <Select style={inputStyle} value={f.distributor} onChange={(e) => set({ distributor: e.target.value })}>
                <option value="">Tous</option>{options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Vendeur-livreur">
              <Select style={inputStyle} value={f.vendor} onChange={(e) => set({ vendor: e.target.value })}>
                <option value="">Tous</option>{options.data?.commercials.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Produit">
              <Select style={inputStyle} value={f.product} onChange={(e) => set({ product: e.target.value })}>
                <option value="">Tous</option>{options.data?.products.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Canal">
              <Select style={inputStyle} value={f.canal} onChange={(e) => set({ canal: e.target.value })}>
                <option value="">Tous</option>{CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </Select>
            </Field>
            <Field label="Communes">
              <MultiSelect placeholder="Toutes" value={f.communes} onChange={(v) => set({ communes: v })}
                options={(geo.data?.communes ?? []).map((c) => ({ value: c, label: c }))} />
            </Field>
            <Field label="Types de point de vente">
              <MultiSelect placeholder="Tous" value={f.types} onChange={(v) => set({ types: v })} options={geo.data?.types ?? []} />
            </Field>
          </div>
        )}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeFilters.map((a) => (
              <button key={a.k} onClick={() => set({ [a.k]: Array.isArray(f[a.k]) ? [] : "" } as any)}
                style={{ ...btnGhost, padding: "4px 10px", fontSize: 11 }}>{a.label} <X size={11} /></button>
            ))}
            <button style={{ ...btnGhost, padding: "4px 10px", fontSize: 11, color: C.muted }}
              onClick={() => setF({ distributor: "", vendor: "", product: "", communes: [], types: [], canal: "" })}>
              <RotateCcw size={11} /> Tout effacer</button>
          </div>
        )}
      </div>

      <ErrorBox message={report.error} />
      {!r ? <Loading /> : (
        <>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", opacity: report.loading ? 0.6 : 1 }}>
            <KpiCard icon={CircleDollarSign} label="Ventes aux points de vente" value={fmtCFA(s!.ca)}
              growth={s!.evolution_ca ?? undefined} sub={`Avant : ${fmtCFA(s!.ca_precedent)}`} tone="blue" />
            <KpiCard icon={Receipt} label="Transactions" value={fmt(s!.transactions)} sub={`${fmt(r.money.commandes)} commande(s) passée(s)`}
              growth={r.trend?.transactions} tone="blue" />
            <KpiCard icon={ShoppingBag} label="Panier moyen" value={s!.panier_moyen ? fmtCFA(s!.panier_moyen) : "—"}
              growth={r.trend?.panier_moyen} tone="violet" />
            <KpiCard icon={Store} label="Clients servis" value={fmt(s!.clients)} sub={`Avant : ${fmt(s!.clients_precedent)}`} tone="green"
              growth={s!.clients_precedent ? (100 * (s!.clients - s!.clients_precedent)) / s!.clients_precedent : undefined} />
            <KpiCard icon={Boxes} label="Unités vendues" value={fmt(s!.volume)} sub={`${s!.produits} produit(s)`} growth={r.trend?.volume} tone="amber" />
            <KpiCard icon={Wallet} label="Encaissé sur la période" value={fmtCFA(r.money.encaisse)} sub="Paiements réussis des commandes" tone="green" />
            <KpiCard icon={Undo2} label="Avoirs accordés" value={fmtCFA(r.money.avoirs)} sub="Retours acceptés" tone="red" />
            <KpiCard icon={FileText} label="Commandes" value={`${fmt(r.money.commandes_livrees)} livrée(s)`}
              sub={`${fmt(r.money.commandes_annulees)} annulée(s) sur la période`} tone="grey" />
          </div>

          {r.indicators && (
            <Panel icon={TrendingUp} title="Indicateurs terrain de la période" subtitle="Les définitions sont celles d'« Objectifs & performance › Indicateurs ».">
              <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
                {[["couverture", "Couverture", "%"], ["points_actifs", "Points actifs", ""], ["nouveaux_pdv", "Nouveaux points", ""],
                  ["visites", "Visites", ""], ["transformation", "Transformation", "%"], ["references_par_commande", "Références / commande", ""],
                  ["distribution_numerique", "Distribution numérique", "%"], ["distribution_ponderee", "Distribution pondérée", "%"]]
                  .map(([k, label, unit]) => {
                    const v = r.indicators![k];
                    return (
                      <div key={k} style={{ background: C.pale, borderRadius: 10, padding: 10 }}>
                        <div style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>{label}</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: C.text }}>{v === null || v === undefined ? "—" : `${fmt(v)}${unit ? " " + unit : ""}`}</div>
                        {r.trend?.[k] !== undefined && <div style={{ marginTop: 2 }}>{evo(r.trend[k])}</div>}
                      </div>
                    );
                  })}
              </div>
            </Panel>
          )}
          {r.filtered && <div style={{ fontSize: 11, color: C.muted }}>Avec un filtre de zone, de type ou de canal, les indicateurs terrain (couverture, visites…) ne sont pas recalculés : seules les ventes le sont.</div>}

          <Panel icon={BarChart3} title={`Évolution des ventes ${r.grain === "jour" ? "par jour" : r.grain === "semaine" ? "par semaine" : "par mois"}`}
            subtitle="Barres : la période choisie. Ligne : la période précédente, au même rang.">
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={r.series.map((p) => ({ ...p, label: periodLabel(p.periode, r.grain) }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.lineL} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: C.muted }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10, fill: C.muted }} tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} M` : v >= 1e3 ? `${Math.round(v / 1e3)} k` : v)} width={48} />
                  <Tooltip formatter={(v: any, n: any) => [fmtCFA(Number(v)), n]} labelStyle={{ fontWeight: 700 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="linear" dataKey="ca_precedent" name="Période précédente" stroke={C.muted} fill={C.surface} strokeDasharray="4 3" />
                  <RBar dataKey="ca" name="Ventes" fill={C.blue} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel icon={Layers} title={`Ventilation par ${dimLabel.toLowerCase()}`}
            subtitle={dim === "client" ? "Cliquez un client pour ouvrir sa fiche." : "Cliquez une ligne pour resserrer tout le rapport sur elle."}
            right={canExport ? <button style={btnGhost} onClick={() => saveCsv(rows, csvColumns, `rapport_${dim}_${start}_${end}.csv`)}><Download size={13} /> CSV</button> : undefined}>
            <div style={{ marginBottom: 12 }}><Tabs<Dim> value={dim} onChange={setDim} items={DIMS.map((d) => ({ ...d, count: r.breakdowns[d.value].length }))} /></div>
            <Table rows={rows.map((x) => ({ ...x, id: x.key }))} onRowClick={drill} empty={<div style={{ fontSize: 12, color: C.muted, padding: 16 }}>Aucune vente sur la période et les filtres choisis.</div>}
              columns={[
                { key: "label", label: dimLabel, render: (x) => <span><b>{x.label}</b>{x.detail && <><br /><span style={{ fontSize: 10, color: C.muted }}>{x.detail}</span></>}</span> },
                { key: "ca", label: "Ventes", align: "right", render: (x) => <b style={{ whiteSpace: "nowrap" }}>{fmtCFA(x.ca)}</b> },
                { key: "part", label: "Part", render: (x) => <Bar value={x.part ?? 0} label={x.part !== null ? `${String(x.part).replace(".", ",")} %` : "—"} /> },
                { key: "evolution", label: "Évolution", render: (x) => evo(x.evolution) },
                { key: "volume", label: "Unités", align: "right", render: (x) => fmt(x.volume) },
                { key: "transactions", label: "Transactions", align: "right", render: (x) => fmt(x.transactions) },
                { key: "clients", label: "Clients", align: "right", render: (x) => fmt(x.clients) },
                { key: "panier_moyen", label: "Panier moyen", align: "right", render: (x) => (x.panier_moyen ? fmtCFA(x.panier_moyen) : "—") },
              ]} />
            {onOpen && (
              <div className="flex flex-wrap gap-2 no-print" style={{ marginTop: 10 }}>
                {dim === "produit" && <button style={btnGhost} onClick={() => onOpen("produits")}><Boxes size={13} /> Fiches produits (rayon, stock)</button>}
                {dim === "commercial" && <button style={btnGhost} onClick={() => onOpen("objectifs")}><TrendingUp size={13} /> Objectifs et commissions</button>}
                {dim === "client" && <button style={btnGhost} onClick={() => onOpen("paiements")}><Wallet size={13} /> Reste à encaisser par client</button>}
              </div>
            )}
          </Panel>
        </>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}
