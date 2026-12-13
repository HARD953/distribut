"use client";
/**
 * Distributeurs › fiche d'un distributeur (GET /network/distributors/<id>/) : identité, chiffres de la période, produits
 * du réseau (son stock et, pour un secondaire, ce que son principal peut lui envoyer), points de vente servis,
 * commerciaux, transferts, campagnes. Seuls les distributeurs du réseau du compte connecté s'ouvrent.
 */
import React, { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, GitBranch, Megaphone, Package, Store, Users } from "lucide-react";
import MerchantPassport from "../ui/MerchantPassport";
import { ProductLabel } from "../ui/ProductThumb";
import { C, Chip, ErrorBox, KpiCard, Loading, Modal, Table, Tabs, fmt, fmtCFA, fmtDate, useApi, type Tone } from "../ui/kit";
import { PosAvatar, PosName } from "../ui/PosPhoto";

export interface Period { start: string; end: string; label: string }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Périodes proposées partout dans Distributeurs (fiche et classement). */
export function periods(): Period[] {
  const t = new Date();
  const y = t.getFullYear(), m = t.getMonth();
  return [
    { label: "Ce mois", start: iso(new Date(y, m, 1)), end: iso(t) },
    { label: "Mois dernier", start: iso(new Date(y, m - 1, 1)), end: iso(new Date(y, m, 0)) },
    { label: "3 derniers mois", start: iso(new Date(y, m - 2, 1)), end: iso(t) },
    { label: "Cette année", start: iso(new Date(y, 0, 1)), end: iso(t) },
  ];
}

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {periods().map((p) => (
        <button key={p.label} onClick={() => onChange(p)}
          style={{ fontSize: 12, fontWeight: 600, padding: "5px 10px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit",
            border: `1px solid ${p.label === value.label ? C.blue : C.line}`, background: p.label === value.label ? C.pale : "#fff",
            color: p.label === value.label ? C.blue : C.sub }}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

interface ProductRow { id: number; product: string; format: string; thumbnail: string | null; price: number; stock: number | null;
  min_stock: number; state: "ok" | "bas" | "rupture" | "absent"; upstream_stock: number | null; sold_qty: number; sold_amount: number }
interface Sheet {
  id: number; name: string; nature: string; nature_label: string; merchant_id: string; status: string; status_label: string;
  owner: string; phone: string; email: string | null; address: string; commune: string; quartier: string; district: string;
  establishment: string | null; principal: { id: number; name: string } | null; secondaries: { id: number; name: string; commune: string }[];
  kpis: { ca: number; ca_previous: number; growth: number | null; volume: number; points_servis: number; transactions: number;
    panier_moyen: number | null; stock_units: number; stock_value: number; ruptures: number; references: number; pending_transfers: number };
  products: ProductRow[];
  points: { id: number; name: string; commune: string; quartier: string; type: string; merchant_id: string; ca: number; volume: number; last: string }[];
  team: { id: number; name: string; phone: string; status: string; ca: number }[];
  transfers: { id: number; status: string; status_label: string; direction: string; other: string; units: number; sent_at: string; received_at: string | null }[];
  campaigns: { id: number; name: string; status: string; percent: number | null; success: boolean | null }[];
}

const STATE: Record<ProductRow["state"], { label: string; tone: Tone }> = {
  ok: { label: "En stock", tone: "green" }, bas: { label: "Stock bas", tone: "amber" },
  rupture: { label: "Rupture", tone: "red" }, absent: { label: "Pas encore reçu", tone: "grey" },
};

type SheetTab = "produits" | "points" | "equipe" | "secondaires" | "transferts" | "campagnes";

export default function DistributorSheet({ id, onClose, initialPeriod }: { id: number; onClose: () => void; initialPeriod?: Period }) {
  const [current, setCurrent] = useState(id);
  const [period, setPeriod] = useState<Period>(initialPeriod ?? periods()[0]);
  const [tab, setTab] = useState<SheetTab>("produits");
  const [passport, setPassport] = useState<string | null>(null);
  const { data, loading, error } = useApi<Sheet | null>(`/network/distributors/${current}/`, { start: period.start, end: period.end }, null);
  const d = data && data.id === current ? data : null;
  const secondary = d?.nature === "distributeur_secondaire";
  const open = (other: number) => { setCurrent(other); setTab("produits"); };

  return (
    <Modal title={d ? d.name : "Distributeur"} onClose={onClose} width={1040}>
      <ErrorBox message={error} />
      {!d && loading && <Loading />}
      {d && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <PosAvatar id={d.id} name={d.name} size={56} />
              <Chip label={d.nature_label} tone={secondary ? "violet" : "blue"} />
              <Chip label={d.status_label} tone={d.status === "actif" ? "green" : d.status === "suspendu" ? "red" : "amber"} />
              {d.principal && (
                <button onClick={() => open(d.principal!.id)} style={{ fontSize: 12, color: C.blue, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                  Approvisionné par <PosName id={d.principal.id} name={d.principal.name} size={22} />
                </button>
              )}
              {d.establishment && <span style={{ fontSize: 12, color: C.muted }}>· {d.establishment}</span>}
            </div>
            <PeriodPicker value={period} onChange={setPeriod} />
          </div>

          <div className="grid gap-x-6 gap-y-1" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", fontSize: 12 }}>
            {[["Gérant", d.owner], ["Téléphone", d.phone], ["E-mail", d.email], ["Adresse", d.address],
              ["Zone", [d.quartier, d.commune, d.district].filter(Boolean).join(", ")], ["Identifiant", d.merchant_id]].map(([l, v]) => (
              <div key={l} className="flex justify-between gap-3" style={{ padding: "5px 0", borderBottom: `0.5px solid ${C.surface}` }}>
                <span style={{ color: C.muted }}>{l}</span><span style={{ fontWeight: 600, color: C.text, textAlign: "right" }}>{v || "—"}</span>
              </div>
            ))}
          </div>

          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
            <KpiCard label="Ventes aux points de vente" value={fmtCFA(d.kpis.ca)} tone="blue" growth={d.kpis.growth ?? undefined}
              sub={`Période précédente : ${fmtCFA(d.kpis.ca_previous)}`} />
            <KpiCard label="Points de vente servis" value={fmt(d.kpis.points_servis)} tone="green" sub={`${fmt(d.kpis.transactions)} transaction(s)`} />
            <KpiCard label="Panier moyen" value={d.kpis.panier_moyen == null ? "—" : fmtCFA(d.kpis.panier_moyen)} tone="violet" sub={`${fmt(d.kpis.volume)} unités vendues`} />
            <KpiCard label="Stock" value={`${fmt(d.kpis.stock_units)} unités`} tone="blue" sub={`Valeur : ${fmtCFA(d.kpis.stock_value)}`} />
            <KpiCard label="Ruptures" value={`${fmt(d.kpis.ruptures)} / ${fmt(d.kpis.references)}`} tone={d.kpis.ruptures ? "red" : "green"}
              sub={d.kpis.pending_transfers ? `${d.kpis.pending_transfers} transfert(s) à réceptionner` : "Références épuisées"} />
          </div>

          <Tabs value={tab} onChange={setTab} items={[
            { value: "produits", label: "Produits du réseau", icon: Package, count: d.products.length },
            { value: "points", label: "Points de vente servis", icon: Store, count: d.points.length },
            { value: "equipe", label: "Vendeurs-livreurs", icon: Users, count: d.team.length },
            ...(d.nature === "distributeur_principal" ? [{ value: "secondaires" as SheetTab, label: "Secondaires", icon: GitBranch, count: d.secondaries.length }] : []),
            { value: "transferts", label: "Transferts", icon: Boxes, count: d.transfers.length },
            { value: "campagnes", label: "Campagnes", icon: Megaphone, count: d.campaigns.length },
          ]} />

          {tab === "produits" && (
            <>
              {secondary && <p style={{ fontSize: 11, color: C.muted }}>Son stock, et les produits que son distributeur principal peut lui transférer.</p>}
              <Table rows={d.products} columns={[
                { key: "product", label: "Produit", render: (p) => <ProductLabel src={p.thumbnail} name={`${p.product}${p.format ? ` · ${p.format}` : ""}`} size={26} /> },
                { key: "price", label: "Prix", align: "right", render: (p) => fmtCFA(p.price) },
                { key: "stock", label: "Stock ici", align: "right", render: (p) => p.stock == null ? "—" : fmt(p.stock) },
                ...(secondary ? [{ key: "upstream_stock", label: "Chez le principal", align: "right" as const, render: (p: ProductRow) => p.upstream_stock == null ? "—" : fmt(p.upstream_stock) }] : []),
                { key: "sold_qty", label: "Vendu (période)", align: "right", render: (p) => p.sold_qty ? `${fmt(p.sold_qty)} · ${fmtCFA(p.sold_amount)}` : "—" },
                { key: "state", label: "État", render: (p) => <Chip label={STATE[p.state].label} tone={STATE[p.state].tone} /> },
              ]} />
            </>
          )}
          {tab === "points" && (
            <Table rows={d.points} onRowClick={(p) => p.merchant_id && setPassport(p.merchant_id)} columns={[
              { key: "name", label: "Point de vente", render: (p) => <b>{p.name}</b> },
              { key: "zone", label: "Zone", render: (p) => [p.quartier, p.commune].filter(Boolean).join(", ") },
              { key: "ca", label: "Ventes", align: "right", render: (p) => fmtCFA(p.ca) },
              { key: "volume", label: "Unités", align: "right", render: (p) => fmt(p.volume) },
              { key: "last", label: "Dernier achat", render: (p) => fmtDate(p.last) },
            ]} />
          )}
          {tab === "equipe" && (
            <Table rows={d.team} columns={[
              { key: "name", label: "Vendeur-livreur", render: (v) => <b>{v.name}</b> },
              { key: "phone", label: "Téléphone" },
              { key: "status", label: "Statut", render: (v) => <Chip label={v.status === "actif" ? "Actif" : "Désactivé"} tone={v.status === "actif" ? "green" : "grey"} /> },
              { key: "ca", label: "Ventes (période)", align: "right", render: (v) => fmtCFA(v.ca) },
            ]} />
          )}
          {tab === "secondaires" && (
            <Table rows={d.secondaries} onRowClick={(s) => open(s.id)} columns={[
              { key: "name", label: "Distributeur secondaire", render: (s) => <PosName id={s.id} name={s.name} /> },
              { key: "commune", label: "Commune" },
            ]} />
          )}
          {tab === "transferts" && (
            <Table rows={d.transfers} columns={[
              { key: "id", label: "N°", render: (t) => `#${t.id}` },
              { key: "direction", label: "Sens", render: (t) => t.direction === "entrant"
                ? <span><ArrowDownToLine size={12} style={{ verticalAlign: -2 }} /> reçu de {t.other}</span>
                : <span><ArrowUpFromLine size={12} style={{ verticalAlign: -2 }} /> envoyé à {t.other}</span> },
              { key: "units", label: "Unités", align: "right", render: (t) => fmt(t.units) },
              { key: "status", label: "Statut", render: (t) => <Chip label={t.status_label} tone={t.status === "recu" ? "green" : t.status === "envoye" ? "amber" : t.status === "annule" ? "grey" : "red"} /> },
              { key: "sent_at", label: "Envoyé le", render: (t) => fmtDate(t.sent_at) },
            ]} />
          )}
          {tab === "campagnes" && (
            <Table rows={d.campaigns} columns={[
              { key: "name", label: "Campagne", render: (c) => <b>{c.name}</b> },
              { key: "status", label: "Statut" },
              { key: "percent", label: "Objectif atteint", align: "right", render: (c) => c.percent == null ? "—" : `${fmt(c.percent)} %` },
              { key: "success", label: "Résultat", render: (c) => c.success == null ? "—" : <Chip label={c.success ? "Réussie" : "Pas encore"} tone={c.success ? "green" : "amber"} /> },
            ]} />
          )}
        </div>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </Modal>
  );
}
