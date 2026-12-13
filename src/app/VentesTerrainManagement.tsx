"use client";
/**
 * Ventes & commandes › Ventes terrain : ce que les vendeurs-livreurs ont vendu à chaque point de vente et à chaque pushcart,
 * avec le distributeur dont vient le produit. Remplace les anciens écrans « Prospects » et « Analyse POS ».
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRights } from "./ui/rights";
import { Download, Map as MapIcon, Receipt, ShoppingBag, Store, Truck, Users } from "lucide-react";
import type { SalePoint } from "@/components/SalesMap";
import MerchantPassport from "./ui/MerchantPassport";
import {
  Banner, C, Chip, ErrorBox, Field, KpiCard, Loading, Panel, Table, Tabs, btnGhost, fmt, fmtCFA, fmtDateTime, inputStyle,
  saveCsv, useApi,
} from "./ui/kit";
import { ProductLabel } from "./ui/ProductThumb";
import { Select } from "./ui/inputs";
import { PosName } from "./ui/PosPhoto";

interface Sale {
  id: string; date: string; kind: "pdv" | "pushcart"; client_id: number | null; client_name: string; merchant_id: string | null;
  commune: string; commercial_id: number; commercial: string; product: string; quantity: number; amount: string;
  distributor_id: number; distributor: string; distributor_nature: string;
  latitude: number | null; longitude: number | null; thumbnail?: string | null; geo_source: "vente" | "client" | null;
}
interface ClientRow {
  kind: "pdv" | "pushcart"; client_id: number | null; client_name: string; merchant_id: string | null; commune: string;
  sales: number; quantity: number; amount: number; commercials: string[]; distributors: string[]; last_sale: string;
}
interface Totals { sales: number; quantity: number; amount: number; clients: number; pdv: number; pushcart: number }

// Carte chargée côté navigateur seulement (Leaflet)
const SalesMap = dynamic(() => import("@/components/SalesMap"), { ssr: false, loading: () => <Loading label="Chargement de la carte…" /> });

const KIND = { pdv: { label: "Point de vente", tone: "blue" as const }, pushcart: { label: "Pushcart", tone: "violet" as const } };

export default function VentesTerrainManagement() {
  const can = useRights("prospects");
  const [view, setView] = useState<"client" | "detail" | "carte">("client");
  const [kind, setKind] = useState("");
  const [commercial, setCommercial] = useState("");
  const [distributor, setDistributor] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [search, setSearch] = useState("");
  const [passport, setPassport] = useState<string | null>(null);
  const params = useMemo(() => Object.fromEntries(Object.entries({ kind, commercial, distributor, start, end, search })
    .filter(([, v]) => v)), [kind, commercial, distributor, start, end, search]);
  const detail = useApi<{ totals: Totals; rows: Sale[] }>("/network/field-sales/", params, { totals: emptyTotals, rows: [] });
  const byClient = useApi<{ totals: Totals; rows: ClientRow[] }>("/network/field-sales/", { ...params, group: "client" },
    { totals: emptyTotals, rows: [] });
  const all = useApi<{ totals: Totals; rows: Sale[] }>("/network/field-sales/", {}, { totals: emptyTotals, rows: [] });

  // Listes de filtres tirées des ventes visibles
  const commercials = useMemo(() => uniq(all.data.rows.map((r) => [String(r.commercial_id), r.commercial])), [all.data]);
  const distributors = useMemo(() => uniq(all.data.rows.map((r) => [String(r.distributor_id), r.distributor])), [all.data]);
  const totals = detail.data.totals;

  const exportCsv = () => view === "client"
    ? saveCsv(byClient.data.rows.map((r) => ({ ...r, kind: KIND[r.kind].label, commercials: r.commercials.join(", "),
        distributors: r.distributors.join(", ") })), [
        { key: "kind", label: "Type" }, { key: "client_name", label: "Client" }, { key: "merchant_id", label: "Merchant ID" },
        { key: "commune", label: "Commune" }, { key: "sales", label: "Ventes" }, { key: "quantity", label: "Quantité" },
        { key: "amount", label: "Montant (FCFA)" }, { key: "commercials", label: "Vendeurs-livreurs" },
        { key: "distributors", label: "Distributeurs" }, { key: "last_sale", label: "Dernière vente" }], "ventes-par-client.csv")
    : saveCsv(detail.data.rows.map((r) => ({ ...r, kind: KIND[r.kind].label })), [
        { key: "date", label: "Date" }, { key: "kind", label: "Type" }, { key: "client_name", label: "Client" },
        { key: "merchant_id", label: "Merchant ID" }, { key: "commercial", label: "Vendeur-livreur" }, { key: "product", label: "Produit" },
        { key: "quantity", label: "Quantité" }, { key: "amount", label: "Montant (FCFA)" }, { key: "distributor", label: "Distributeur" }],
      "ventes-terrain.csv");

  const clientCell = (r: { kind: "pdv" | "pushcart"; client_name: string; merchant_id: string | null; commune: string }) => (
    <span>
      <b>{r.client_name}</b> <Chip label={KIND[r.kind].label} tone={KIND[r.kind].tone} /><br />
      <span style={{ fontSize: 10, color: C.muted }}>
        {r.merchant_id ? <a style={{ color: C.blue, cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); setPassport(r.merchant_id); }}>{r.merchant_id}</a> : "sans fiche"}
        {r.commune ? ` · ${r.commune}` : ""}
      </span>
    </span>
  );

  return (
    <div className="space-y-4">
      <Banner icon={Receipt} kicker={navKicker("ventes-terrain")} title="Ce que vos vendeurs-livreurs ont vendu, point de vente par point de vente"
        text="Chaque vente faite par un vendeur-livreur à un point de vente ou à un pushcart, avec le distributeur d'origine du produit." />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <KpiCard icon={Receipt} label="Montant vendu" value={fmtCFA(totals.amount)} sub={`${fmt(totals.sales)} vente(s)`} tone="blue" />
        <KpiCard icon={ShoppingBag} label="Quantités" value={fmt(totals.quantity)} tone="green" />
        <KpiCard icon={Store} label="Ventes aux points de vente" value={fmt(totals.pdv)} tone="blue" />
        <KpiCard icon={Truck} label="Ventes aux pushcarts" value={fmt(totals.pushcart)} tone="violet" />
        <KpiCard icon={Users} label="Clients servis" value={fmt(totals.clients)} tone="amber" />
      </div>
      <Panel icon={Receipt} title="Filtres" right={can("export") ? <button style={btnGhost} onClick={exportCsv}><Download size={13} /> Exporter CSV</button> : undefined}>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
          <Field label="Client">
            <Select style={inputStyle} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">PDV et pushcarts</option><option value="pdv">Points de vente</option><option value="pushcart">Pushcarts</option>
            </Select>
          </Field>
          <Field label="Vendeur-livreur">
            <Select style={inputStyle} value={commercial} onChange={(e) => setCommercial(e.target.value)}>
              <option value="">Tous</option>{commercials.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Distributeur du produit">
            <Select style={inputStyle} value={distributor} onChange={(e) => setDistributor(e.target.value)}>
              <option value="">Tous</option>{distributors.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Du"><input type="date" style={inputStyle} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Au"><input type="date" style={inputStyle} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
          <Field label="Recherche"><input style={inputStyle} value={search} placeholder="Client, Merchant ID, produit" onChange={(e) => setSearch(e.target.value)} /></Field>
        </div>
      </Panel>
      <ErrorBox message={detail.error || byClient.error} />
      <Tabs value={view} onChange={setView} items={[
        { value: "client", label: "Par point de vente / pushcart", icon: Store, count: byClient.data.rows.length },
        { value: "detail", label: "Détail des ventes", icon: Receipt, count: totals.sales },
        { value: "carte", label: "Carte des ventes", icon: MapIcon },
      ]} />
      {view === "carte" ? (() => {
        const points = detail.data.rows.filter((r) => r.latitude !== null && r.longitude !== null) as unknown as SalePoint[];
        const fromClient = points.filter((p) => p.geo_source === "client").length;
        return (
          <Panel icon={MapIcon} title="Carte des ventes"
            subtitle={`${points.length} vente(s) localisée(s) sur ${totals.sales}${fromClient ? ` · ${fromClient} placée(s) à la position du client (vente sans GPS)` : ""} · mêmes filtres que la liste`}
            right={<div className="flex items-center gap-3" style={{ fontSize: 11, color: C.sub }}>
              <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, background: "var(--lf-blue,#1A8FD1)", marginRight: 4 }} />Point de vente</span>
              <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, background: "#2E4DB0", marginRight: 4 }} />Pushcart</span>
              <span>Taille = montant</span>
            </div>}>
            <div style={{ height: 520 }}>
              {points.length ? <SalesMap points={points} onClient={setPassport} />
                : <div style={{ padding: 30, fontSize: 13, color: C.muted, textAlign: "center" }}>Aucune vente localisée pour ces filtres.</div>}
            </div>
          </Panel>
        );
      })() : view === "client" ? (
        <Panel icon={Store} title="Ventes par client" subtitle="Une ligne par point de vente ou pushcart servi">
          {byClient.loading && !byClient.data.rows.length ? <Loading /> : (
            <Table rows={byClient.data.rows.map((r, i) => ({ ...r, id: `${r.kind}-${r.client_id ?? i}` }))} columns={[
              { key: "client", label: "Client", render: clientCell },
              { key: "sales", label: "Ventes", align: "right", render: (r) => fmt(r.sales) },
              { key: "quantity", label: "Quantité", align: "right", render: (r) => fmt(r.quantity) },
              { key: "amount", label: "Montant", align: "right", render: (r) => <b>{fmtCFA(r.amount)}</b> },
              { key: "commercials", label: "Commercial(aux)", render: (r) => r.commercials.join(", ") || "—" },
              { key: "distributors", label: "Distributeur(s)", render: (r) => r.distributors.join(", ") },
              { key: "last", label: "Dernière vente", render: (r) => fmtDateTime(r.last_sale) },
            ]} />
          )}
        </Panel>
      ) : (
        <Panel icon={Receipt} title="Détail des ventes">
          {detail.loading && !detail.data.rows.length ? <Loading /> : (
            <Table rows={detail.data.rows} columns={[
              { key: "date", label: "Date", render: (r) => fmtDateTime(r.date) },
              { key: "client", label: "Client", render: clientCell },
              { key: "commercial", label: "Vendeur-livreur" },
              { key: "product", label: "Produit", render: (r) => <ProductLabel src={r.thumbnail} name={r.product} size={24} /> },
              { key: "quantity", label: "Qté", align: "right", render: (r) => fmt(r.quantity) },
              { key: "amount", label: "Montant", align: "right", render: (r) => fmtCFA(r.amount) },
              { key: "distributor", label: "Distributeur", render: (r) => <PosName name={r.distributor} bold={false}
                sub={r.distributor_nature === "distributeur_principal" ? "Principal" : r.distributor_nature === "distributeur_secondaire" ? "Secondaire" : undefined} /> },
            ]} />
          )}
        </Panel>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}

const emptyTotals: Totals = { sales: 0, quantity: 0, amount: 0, clients: 0, pdv: 0, pushcart: 0 };
const uniq = (pairs: string[][]) => [...new Map(pairs.filter(([v, l]) => v && l).map(([v, l]) => [v, l])).entries()]
  .sort((a, b) => a[1].localeCompare(b[1]));
