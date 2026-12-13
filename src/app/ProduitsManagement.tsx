"use client";
/**
 * Pilotage › Performance produits (chef de produit) : pour chaque produit, ventes, présence en rayon, prix constaté
 * face au prix conseillé, stock ; fiche détaillée (zones, distributeurs, tendance, jours de stock, lancement) ;
 * jours de stock de tous les dépôts.
 * API : /performance/products/, /performance/products/<id>/, /performance/stock-cover/.
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, Boxes, Package, Rocket, Search, Timer, X } from "lucide-react";
import { PosName } from "./ui/PosPhoto";
import {
  Banner, Bar, C, Chip, Empty, ErrorBox, KpiCard, Loading, Panel, Table, Tabs, fmt, fmtCFA, fmtDate, inputStyle, useApi, type Tone,
} from "./ui/kit";

interface Row {
  id: number; name: string; distributor: string; price: number | null; ca: number; volume: number; evolution: number | null;
  points: number; stock_reseau: number; shelf_linked: boolean; shelf_points_controles?: number;
  shelf_distribution_numerique?: number | null; shelf_distribution_ponderee?: number | null; shelf_rupture?: number | null;
  shelf_prix_constate?: number | null; shelf_prix_conseille?: number | null; shelf_ecart_prix?: number | null;
  shelf_concurrents_presents?: number | null; shelf_tracked?: string[];
}
interface Split { name: string; volume: number; ca: number; points: number }
interface Cover {
  variant: number; product: string; format: string; distributor: { id: number; name: string }; stock: number; per_day: number;
  days: number | null; stockout_date: string | null; status: "rupture" | "critique" | "attention" | "ok" | "sans_vente";
}
interface Detail extends Row {
  by_commune: Split[]; by_distributor: Split[]; stock_cover: Cover[];
  trend: { week: string; volume: number; ca: number; distribution_numerique: number | null }[];
  launch: { started: string | null; weeks: { week: string; volume: number; buyers: number; repeat_buyers: number }[]; buyers?: number; repeat_buyers?: number; repeat_rate?: number | null };
}

const COVER: Record<Cover["status"], [string, Tone]> = {
  rupture: ["Rupture", "red"], critique: ["Moins de 7 jours", "red"], attention: ["Moins de 14 jours", "amber"],
  ok: ["Suffisant", "green"], sans_vente: ["Aucune vente", "grey"],
};
const pctLabel = (v: number | null | undefined) => (v == null ? "—" : `${fmt(v)} %`);
const signed = (v: number | null | undefined) => (v == null ? "—" : `${v > 0 ? "+" : ""}${fmt(v)} %`);

function priceGap(r: Row) {
  if (r.shelf_ecart_prix == null) return <span style={{ color: C.muted }}>—</span>;
  const tone: Tone = Math.abs(r.shelf_ecart_prix) <= 5 ? "green" : Math.abs(r.shelf_ecart_prix) <= 15 ? "amber" : "red";
  return <span>{fmtCFA(r.shelf_prix_constate!)} <Chip label={signed(r.shelf_ecart_prix)} tone={tone} /></span>;
}

function CoverTable({ rows, showProduct = true }: { rows: Cover[]; showProduct?: boolean }) {
  return (
    <Table rows={rows.map((r) => ({ ...r, id: r.variant }))} columns={[
      ...(showProduct ? [{ key: "product", label: "Produit", render: (r: Cover) => <b>{r.product} {r.format}</b> }] : []),
      { key: "distributor", label: "Dépôt", render: (r) => <PosName id={r.distributor.id} name={r.distributor.name} bold={false} /> },
      { key: "stock", label: "Stock", align: "right", render: (r) => fmt(r.stock) },
      { key: "per_day", label: "Vendus / jour", align: "right", render: (r) => fmt(r.per_day) },
      { key: "days", label: "Jours de stock", align: "right", render: (r) => r.days == null ? "—" : <b>{fmt(r.days)}</b> },
      { key: "date", label: "Rupture prévue le", render: (r) => r.stockout_date ? fmtDate(r.stockout_date) : "—" },
      { key: "status", label: "", render: (r) => <Chip label={COVER[r.status][0]} tone={COVER[r.status][1]} /> },
    ]} />
  );
}

function ProductDetail({ id, range, onClose }: { id: number; range: { start: string; end: string }; onClose: () => void }) {
  const d = useApi<Detail | null>(`/performance/products/${id}/`, range, null);
  const p = d.data;
  const maxWeek = Math.max(1, ...(p?.trend ?? []).map((w) => w.volume));
  return (
    <Panel icon={Package} title={p ? p.name : "Chargement…"} subtitle={p ? `Fiche produit · ${p.distributor}` : undefined}
      right={<button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }} aria-label="Fermer"><X size={16} /></button>}>
      <ErrorBox message={d.error} />
      {!p ? <Loading /> : (
        <div className="space-y-4">
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
            <KpiCard label="Ventes aux points de vente" value={fmtCFA(p.ca)} growth={p.evolution ?? undefined} tone="blue" />
            <KpiCard label="Points de vente acheteurs" value={fmt(p.points)} sub={`${fmt(p.volume)} unités`} tone="green" />
            <KpiCard label="Distribution pondérée" value={pctLabel(p.shelf_distribution_ponderee)} sub={`Numérique : ${pctLabel(p.shelf_distribution_numerique)}`} tone="green" />
            <KpiCard label="Taux de rupture" value={pctLabel(p.shelf_rupture)} sub="Chez ceux qui le vendent d'habitude" tone={(p.shelf_rupture ?? 0) > 15 ? "red" : "amber"} />
            <KpiCard label="Prix en rayon" value={p.shelf_prix_constate ? fmtCFA(p.shelf_prix_constate) : "—"} sub={p.shelf_prix_conseille ? `Conseillé ${fmtCFA(p.shelf_prix_conseille)} · écart ${signed(p.shelf_ecart_prix)}` : "Pas de prix conseillé"} tone="violet" />
          </div>
          {!p.shelf_linked && (
            <p style={{ fontSize: 12, color: C.amber, background: "#FFF7E6", padding: 10, borderRadius: 10 }}>
              Ce produit n'est relié à aucune référence suivie en rayon : reliez-le dans « Présence en rayon » › Produits suivis pour voir distribution, ruptures et prix.
            </p>
          )}
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
            <Panel icon={BarChart3} title="12 dernières semaines" subtitle="Unités vendues aux points de vente et distribution numérique">
              <div className="space-y-1.5">
                {p.trend.map((w) => (
                  <div key={w.week} className="flex items-center gap-2" style={{ fontSize: 11 }}>
                    <span style={{ width: 52, color: C.muted }}>{fmtDate(w.week).slice(0, 5)}</span>
                    <div style={{ flex: 1 }}><Bar value={w.volume} max={maxWeek} label={`${fmt(w.volume)} u.`} /></div>
                    <span style={{ width: 54, textAlign: "right", color: C.sub }}>{w.distribution_numerique == null ? "" : `DN ${fmt(w.distribution_numerique)} %`}</span>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel icon={Rocket} title="Adoption depuis le lancement" subtitle={p.launch.started ? `Première vente le ${fmtDate(p.launch.started)} · un point qui re-commande est un point gagné` : "Aucune vente pour l'instant"}>
              {!p.launch.weeks.length ? <Empty icon={Rocket} title="Pas encore de vente" /> : (
                <>
                  <div className="grid gap-2 mb-3" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
                    <KpiCard label="Ont acheté" value={fmt(p.launch.buyers ?? 0)} tone="blue" />
                    <KpiCard label="Ont re-commandé" value={fmt(p.launch.repeat_buyers ?? 0)} tone="green" />
                    <KpiCard label="Taux de ré-achat" value={pctLabel(p.launch.repeat_rate)} tone={(p.launch.repeat_rate ?? 0) >= 40 ? "green" : "amber"} />
                  </div>
                  <Table rows={p.launch.weeks.map((w, i) => ({ ...w, id: i }))} columns={[
                    { key: "week", label: "Semaine", render: (w) => `S${w.id + 1} · ${fmtDate(w.week).slice(0, 5)}` },
                    { key: "buyers", label: "Points acheteurs (cumul)", align: "right" },
                    { key: "repeat_buyers", label: "Dont re-commande", align: "right" },
                    { key: "volume", label: "Unités de la semaine", align: "right" },
                  ]} />
                </>
              )}
            </Panel>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
            <Panel icon={BarChart3} title="Par commune"><Table rows={p.by_commune.map((r, i) => ({ ...r, id: i }))} empty="Aucune vente sur la période" columns={[
              { key: "name", label: "Commune", render: (r) => <b>{r.name}</b> }, { key: "points", label: "Points", align: "right" },
              { key: "volume", label: "Unités", align: "right" }, { key: "ca", label: "Ventes", align: "right", render: (r) => fmtCFA(r.ca) },
            ]} /></Panel>
            <Panel icon={Boxes} title="Par distributeur"><Table rows={p.by_distributor.map((r, i) => ({ ...r, id: i }))} empty="Aucune vente sur la période" columns={[
              { key: "name", label: "Distributeur", render: (r) => <b>{r.name}</b> }, { key: "points", label: "Points", align: "right" },
              { key: "volume", label: "Unités", align: "right" }, { key: "ca", label: "Ventes", align: "right", render: (r) => fmtCFA(r.ca) },
            ]} /></Panel>
          </div>
          <Panel icon={Timer} title="Jours de stock dans les dépôts" subtitle="Stock ÷ ventes moyennes par jour des 30 derniers jours">
            <CoverTable rows={p.stock_cover} showProduct={false} />
          </Panel>
        </div>
      )}
    </Panel>
  );
}

export default function ProduitsManagement() {
  const today = new Date().toISOString().slice(0, 10);
  const [range, setRange] = useState({ start: `${today.slice(0, 7)}-01`, end: today });
  const [tab, setTab] = useState<"produits" | "stock">("produits");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const list = useApi<{ rows: Row[] }>("/performance/products/", range, { rows: [] });
  const cover = useApi<Cover[]>(tab === "stock" ? "/performance/stock-cover/" : null, {}, []);
  const rows = useMemo(() => (list.data.rows ?? []).filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase())), [list.data, search]);
  const urgent = (cover.data ?? []).filter((c) => c.status === "rupture" || c.status === "critique").length;
  return (
    <div className="space-y-4">
      <Banner icon={Package} kicker={navKicker("produits")} title="Vos produits gagnent-ils en rayon ?"
        text="Ventes, présence en rayon, ruptures et prix constaté de chaque produit, sa fiche par zone et par distributeur, l'adoption depuis son lancement et les jours de stock dans chaque dépôt."
        actions={<div className="flex gap-2">
          <input type="date" value={range.start} onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))} style={{ ...inputStyle, width: 150, background: "#fff" }} aria-label="Début" />
          <input type="date" value={range.end} onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))} style={{ ...inputStyle, width: 150, background: "#fff" }} aria-label="Fin" />
        </div>} />
      <Tabs value={tab} onChange={setTab} items={[{ value: "produits", label: "Produits", icon: Package }, { value: "stock", label: "Jours de stock", icon: Timer }]} />
      <ErrorBox message={list.error || cover.error} />
      {tab === "produits" && (
        <>
          {open && <ProductDetail id={open} range={range} onClose={() => setOpen(null)} />}
          <Panel icon={Package} title="Produits" subtitle="Cliquez un produit pour sa fiche complète"
            right={<div className="relative"><Search size={13} style={{ position: "absolute", left: 9, top: 10, color: C.muted }} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un produit" style={{ ...inputStyle, paddingLeft: 28, width: 220 }} /></div>}>
            {list.loading && !rows.length ? <Loading /> : !rows.length ? <Empty icon={Package} title="Aucun produit" text="Les produits du catalogue de vos distributeurs principaux apparaissent ici." /> : (
              <Table rows={rows} onRowClick={(r) => { setOpen(r.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} columns={[
                { key: "name", label: "Produit", render: (r) => <span><b>{r.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.distributor}</span></span> },
                { key: "ca", label: "Ventes", align: "right", render: (r) => <span>{fmtCFA(r.ca)}<br /><span style={{ fontSize: 10, color: (r.evolution ?? 0) >= 0 ? C.green : C.red }}>{r.evolution == null ? "" : signed(r.evolution)}</span></span> },
                { key: "points", label: "Points acheteurs", align: "right", render: (r) => fmt(r.points) },
                { key: "dn", label: "Distribution (num. / pond.)", align: "right", render: (r) => r.shelf_linked ? `${pctLabel(r.shelf_distribution_numerique)} / ${pctLabel(r.shelf_distribution_ponderee)}` : <span style={{ color: C.muted }}>non relié</span> },
                { key: "rupture", label: "Rupture", align: "right", render: (r) => r.shelf_linked ? (r.shelf_rupture != null && r.shelf_rupture > 15 ? <Chip label={pctLabel(r.shelf_rupture)} tone="red" /> : pctLabel(r.shelf_rupture)) : "—" },
                { key: "prix", label: "Prix en rayon vs conseillé", align: "right", render: priceGap },
                { key: "stock", label: "Stock réseau", align: "right", render: (r) => fmt(r.stock_reseau) },
              ]} />
            )}
          </Panel>
        </>
      )}
      {tab === "stock" && (
        <Panel icon={Timer} title="Jours de stock par dépôt" subtitle={urgent ? `${urgent} produit(s) en rupture ou à moins de 7 jours` : "Stock ÷ ventes moyennes par jour des 30 derniers jours"}
          right={urgent ? <Chip label={<><AlertTriangle size={11} style={{ verticalAlign: -1 }} /> {urgent} urgent(s)</>} tone="red" /> : undefined}>
          {cover.loading && !cover.data.length ? <Loading /> : <CoverTable rows={cover.data} />}
        </Panel>
      )}
    </div>
  );
}
