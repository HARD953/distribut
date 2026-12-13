"use client";
/**
 * Stock & réseau › Prix & promotions : promotions des distributeurs (remise, palier, unités offertes),
 * réservées ou non à une catégorie de client ou aux clients fidèles, et tarifs par catégorie de client.
 * Appliqués automatiquement à chaque commande (dashboard, app Commerce, prévente, SMS).
 * API : /pricing/promotions/, /pricing/tiers/.
 */
import { navKicker } from "./ui/navigation";
import React, { useEffect, useState } from "react";
import { BadgePercent, Gift, Pencil, Plus, Tags, Trash2, TrendingUp } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, MultiSelect, Panel, Table, Tabs, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, inputStyle, useApi,
} from "./ui/kit";
import { ProductLabel } from "./ui/ProductThumb";
import { useRights } from "./ui/rights";
import { Select } from "./ui/inputs";

interface Promo {
  id: number; name: string; kind: "remise" | "palier" | "gratuite"; kind_label: string; label: string; percent: number;
  min_quantity: number; free_quantity: number; distributor: { id: number; name: string }; products: { id: number; name: string }[];
  categories: string[]; loyalty_level: string; start_date: string; end_date: string; active: boolean; running: boolean;
}
interface Options { distributors: { id: number; name: string; nature: string }[]; products: { id: number; name: string }[] }
interface TierRow { id: number; product_id: number; product: string; format: string; price: number; thumbnail?: string | null; tiers: Record<string, number> }

const CATEGORIES = [{ value: "grossiste", label: "Grossistes" }, { value: "demi_grossiste", label: "Demi-grossistes" }, { value: "detaillant", label: "Détaillants" }];
const LOYALTY = [{ value: "", label: "Tous les clients" }, { value: "argent", label: "Clients Argent et Or" }, { value: "or", label: "Clients Or" }];
const today = () => new Date().toISOString().slice(0, 10);
const inMonth = () => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10); };

function PromoModal({ promo, options, onClose, onDone }: { promo: Promo | null; options: Options; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({
    distributor: String(promo?.distributor.id ?? options.distributors[0]?.id ?? ""), name: promo?.name ?? "", kind: promo?.kind ?? "remise",
    percent: String(promo?.percent ?? ""), min_quantity: String(promo?.min_quantity ?? ""), free_quantity: String(promo?.free_quantity ?? ""),
    start_date: promo?.start_date ?? today(), end_date: promo?.end_date ?? inMonth(), categories: promo?.categories ?? [],
    loyalty_level: promo?.loyalty_level ?? "", products: (promo?.products ?? []).map((p) => String(p.id)), active: promo?.active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const products = useApi<{ rows: TierRow[] }>(f.distributor ? "/pricing/tiers/" : null, { distributor: f.distributor }, { rows: [] });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const submit = async () => {
    setBusy(true); setError(null);
    const body = { ...f, distributor: Number(f.distributor), percent: Number(f.percent || 0), min_quantity: Number(f.min_quantity || 0),
      free_quantity: Number(f.free_quantity || 0), products: f.products.map(Number) };
    try {
      if (promo) await apiSend("patch", `/pricing/promotions/${promo.id}/`, body);
      else await apiSend("post", "/pricing/promotions/", body);
      onDone();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  // Les produits d'une promotion sont ceux du distributeur (catalogue renvoyé par /pricing/tiers/)
  const productOptions: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const r of products.data?.rows ?? []) {
    if (!seen.has(String(r.product_id))) { seen.add(String(r.product_id)); productOptions.push({ value: String(r.product_id), label: r.product }); }
  }
  return (
    <Modal title={promo ? "Modifier la promotion" : "Nouvelle promotion"} width={620} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !f.name || !f.distributor} onClick={submit}>Enregistrer</button>
    </>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Distributeur"><Select style={inputStyle} value={f.distributor} disabled={Boolean(promo)} onChange={(e) => set({ distributor: e.target.value, products: [] })}>
            {options.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="Nom de la promotion"><input style={inputStyle} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Rentrée : 10 achetés, 1 offert" /></Field>
        </div>
        <Field label="Type">
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            {([["remise", "Remise en %", "Sur chaque commande"], ["palier", "Remise dès une quantité", "Ex. -8 % dès 24 unités"], ["gratuite", "Unités offertes", "Ex. 10 achetés, 1 offert"]] as const).map(([k, t, s]) => (
              <button key={k} type="button" onClick={() => set({ kind: k })} aria-pressed={f.kind === k}
                style={{ ...btnGhost, flexDirection: "column", alignItems: "flex-start", height: "auto", padding: 10, borderColor: f.kind === k ? C.blue : C.line, background: f.kind === k ? "#EAF3FC" : "#fff" }}>
                <b style={{ fontSize: 12, color: C.text }}>{t}</b><span style={{ fontSize: 10.5, color: C.muted }}>{s}</span>
              </button>
            ))}
          </div>
        </Field>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          {f.kind !== "gratuite" && <Field label="Remise (%)"><input type="number" min="1" max="90" style={inputStyle} value={f.percent} onChange={(e) => set({ percent: e.target.value })} /></Field>}
          {f.kind !== "remise" && <Field label={f.kind === "palier" ? "À partir de (unités d'un même produit)" : "Pour (unités achetées)"}><input type="number" min="1" style={inputStyle} value={f.min_quantity} onChange={(e) => set({ min_quantity: e.target.value })} /></Field>}
          {f.kind === "gratuite" && <Field label="Unités offertes"><input type="number" min="1" style={inputStyle} value={f.free_quantity} onChange={(e) => set({ free_quantity: e.target.value })} /></Field>}
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Début"><input type="date" style={inputStyle} value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} /></Field>
          <Field label="Fin"><input type="date" style={inputStyle} value={f.end_date} onChange={(e) => set({ end_date: e.target.value })} /></Field>
        </div>
        <Field label="Produits" hint="Aucun produit choisi : la promotion s'applique à tout le catalogue du distributeur.">
          <MultiSelect options={productOptions} value={f.products} onChange={(v) => set({ products: v })} placeholder="Tout le catalogue" />
        </Field>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Clients visés"><MultiSelect options={CATEGORIES} value={f.categories} onChange={(v) => set({ categories: v })} placeholder="Tous les types" /></Field>
          <Field label="Fidélité" hint="Réservez une meilleure offre aux clients qui achètent le plus."><Select style={inputStyle} value={f.loyalty_level} onChange={(e) => set({ loyalty_level: e.target.value })}>
            {LOYALTY.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}</Select></Field>
        </div>
        <label className="flex items-center gap-2" style={{ fontSize: 12 }}><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /> Promotion active</label>
      </div>
    </Modal>
  );
}

interface Effect {
  ready: boolean; reason?: string; days?: number; period?: { start: string; end: string }; before_period?: { start: string; end: string };
  during?: { volume: number; ca: number; buyers: number; cost: number }; before?: { volume: number; ca: number; buyers: number; cost: number };
  volume_growth?: number | null; ca_growth?: number | null; buyers_growth?: number | null; extra_ca?: number; cost?: number;
  return_per_franc?: number | null; verdict?: "rentable" | "a_perte" | "neutre" | "sans_cout";
}
const VERDICT: Record<string, [string, "green" | "red" | "amber" | "grey"]> = {
  rentable: ["Rentable : les ventes en plus dépassent ce que la promotion a coûté", "green"],
  a_perte: ["À perte : les ventes ont baissé malgré la promotion", "red"],
  neutre: ["Neutre : les ventes en plus ne couvrent pas le coût de la promotion", "amber"],
  sans_cout: ["Aucune remise accordée pour l'instant", "grey"],
};
const signedPct = (v?: number | null) => (v == null ? "—" : `${v > 0 ? "+" : ""}${fmt(v)} %`);

/** Pendant la promotion vs la période précédente de même durée : volumes, ventes, acheteurs, coût et verdict. */
function EffectModal({ promo, onClose }: { promo: Promo; onClose: () => void }) {
  const e = useApi<Effect | null>(`/pricing/promotions/${promo.id}/effect/`, {}, null);
  const r = e.data;
  return (
    <Modal title={`Effet de « ${promo.name} »`} width={640} onClose={onClose} footer={<button style={btnGhost} onClick={onClose}>Fermer</button>}>
      <ErrorBox message={e.error} />
      {!r ? <Loading /> : !r.ready ? <p style={{ fontSize: 13, color: C.muted }}>{r.reason}</p> : (
        <div className="space-y-3">
          <p style={{ fontSize: 12, color: C.muted }}>
            Du {fmtDate(r.period!.start)} au {fmtDate(r.period!.end)} ({r.days} jours), comparé au {fmtDate(r.before_period!.start)} → {fmtDate(r.before_period!.end)},
            sur les produits de la promotion chez {promo.distributor.name}.
          </p>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <KpiCard label="Unités vendues" value={fmt(r.during!.volume)} sub={`avant : ${fmt(r.before!.volume)} · ${signedPct(r.volume_growth)}`} tone="blue" />
            <KpiCard label="Ventes" value={fmtCFA(r.during!.ca)} sub={`avant : ${fmtCFA(r.before!.ca)} · ${signedPct(r.ca_growth)}`} tone="green" />
            <KpiCard label="Clients acheteurs" value={fmt(r.during!.buyers)} sub={`avant : ${fmt(r.before!.buyers)} · ${signedPct(r.buyers_growth)}`} tone="violet" />
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <KpiCard label="Ventes en plus" value={fmtCFA(r.extra_ca ?? 0)} tone={(r.extra_ca ?? 0) >= 0 ? "green" : "red"} />
            <KpiCard label="Coût de la promotion" value={fmtCFA(r.cost ?? 0)} sub="Remises accordées + produits offerts" tone="amber" />
            <KpiCard label="Ventes en plus par franc" value={r.return_per_franc == null ? "—" : `${String(r.return_per_franc).replace(".", ",")} F`} tone="blue" />
          </div>
          <Chip label={VERDICT[r.verdict!][0]} tone={VERDICT[r.verdict!][1]} />
        </div>
      )}
    </Modal>
  );
}

function PromotionsTab({ options }: { options: Options }) {
  const can = useRights("inventaire");
  const promos = useApi<Promo[]>("/pricing/promotions/", {}, []);
  const [editing, setEditing] = useState<Promo | null | "new">(null);
  const [effect, setEffect] = useState<Promo | null>(null);
  const remove = async (p: Promo) => { await apiSend("delete", `/pricing/promotions/${p.id}/`); promos.reload(); };
  const rows = promos.data ?? [];
  return (
    <Panel icon={BadgePercent} title="Promotions" subtitle="Appliquées automatiquement aux commandes qui les remplissent ; la meilleure remise s'applique, sans cumul"
      right={can("create") ? <button style={btn(C.blue)} onClick={() => setEditing("new")}><Plus size={13} /> Nouvelle promotion</button> : undefined}>
      {promos.loading && !rows.length ? <Loading /> : !rows.length ? (
        <Empty icon={Gift} title="Aucune promotion" text="Créez une remise, un palier de quantité ou une offre « X achetés, Y offerts » : elle s'applique seule aux commandes des boutiques, des vendeurs-livreurs et par SMS." />
      ) : (
        <Table rows={rows} columns={[
          { key: "name", label: "Promotion", render: (p) => <span><b>{p.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{p.distributor.name}</span></span> },
          { key: "label", label: "Offre", render: (p) => <Chip label={p.label} tone={p.kind === "gratuite" ? "violet" : "blue"} /> },
          { key: "products", label: "Produits", render: (p) => p.products.length ? p.products.map((x) => x.name).join(", ") : <span style={{ color: C.muted }}>Tout le catalogue</span> },
          { key: "who", label: "Clients", render: (p) => <span style={{ fontSize: 11 }}>{p.categories.length ? p.categories.map((c) => CATEGORIES.find((x) => x.value === c)?.label).join(", ") : "Tous"}{p.loyalty_level && <><br />{LOYALTY.find((l) => l.value === p.loyalty_level)?.label}</>}</span> },
          { key: "dates", label: "Période", render: (p) => `${fmtDate(p.start_date)} → ${fmtDate(p.end_date)}` },
          { key: "status", label: "Statut", render: (p) => <Chip label={p.running ? "En cours" : p.active ? "Programmée / terminée" : "Désactivée"} tone={p.running ? "green" : "grey"} /> },
          { key: "x", label: "", render: (p) => <div className="flex gap-1">
            <button title="Effet sur les ventes" style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => setEffect(p)}><TrendingUp size={12} /> Effet</button>
            {can("update") && <button title="Modifier" style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => setEditing(p)}><Pencil size={12} /></button>}
            {can("delete") && <button title="Supprimer" style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => remove(p)}><Trash2 size={12} /></button>}
          </div> },
        ]} />
      )}
      {effect && <EffectModal promo={effect} onClose={() => setEffect(null)} />}
      {editing && <PromoModal promo={editing === "new" ? null : editing} options={options} onClose={() => setEditing(null)} onDone={() => { setEditing(null); promos.reload(); }} />}
    </Panel>
  );
}

function TiersTab({ options }: { options: Options }) {
  const can = useRights("inventaire");
  const [dist, setDist] = useState("");
  useEffect(() => { if (!dist && options.distributors[0]) setDist(String(options.distributors[0].id)); }, [dist, options]);
  const data = useApi<{ categories: { value: string; label: string }[]; rows: TierRow[] } | null>(dist ? "/pricing/tiers/" : null, { distributor: dist }, null);
  const [error, setError] = useState<string | null>(null);
  const save = async (variant: number, category: string, raw: string) => {
    setError(null);
    try { await apiSend("put", "/pricing/tiers/", { variant, category, price: raw === "" ? null : Number(raw) }); data.reload(); }
    catch (e: any) { setError(e.message); }
  };
  return (
    <Panel icon={Tags} title="Tarifs par catégorie de client" subtitle="Case vide : le client paie le prix du produit. La catégorie vient du type du point de vente."
      right={<Select style={{ ...inputStyle, width: 240 }} value={dist} onChange={(e) => setDist(e.target.value)} aria-label="Distributeur">
        {options.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}>
      <ErrorBox message={error} onClose={() => setError(null)} />
      {!data.data ? <Loading /> : (
        <Table rows={data.data.rows} columns={[
          { key: "product", label: "Produit", render: (r) => <ProductLabel src={r.thumbnail} name={r.product} sub={r.format} size={26} /> },
          { key: "price", label: "Prix du produit", align: "right", render: (r) => fmtCFA(r.price) },
          ...data.data.categories.map((c) => ({ key: c.value, label: c.label, align: "right" as const, render: (r: TierRow) => can("update")
            ? <input key={`${r.id}-${c.value}-${r.tiers[c.value] ?? ""}`} type="number" min="1" placeholder={String(r.price)} defaultValue={r.tiers[c.value] ?? ""}
                style={{ ...inputStyle, width: 110, height: 30, textAlign: "right" }} aria-label={`${r.product} — ${c.label}`}
                onBlur={(e) => e.target.value !== String(r.tiers[c.value] ?? "") && save(r.id, c.value, e.target.value)} />
            : (r.tiers[c.value] ? fmtCFA(r.tiers[c.value]) : <span style={{ color: C.muted }}>—</span>) })),
        ]} />
      )}
    </Panel>
  );
}

export default function PrixPromotionsManagement() {
  const options = useApi<Options | null>("/performance/options/", {}, null);
  const [tab, setTab] = useState<"promotions" | "tarifs">("promotions");
  return (
    <div className="space-y-4">
      <Banner icon={BadgePercent} kicker={navKicker("prix")} title="Le bon prix pour chaque client, et des offres qui font commander"
        text="Remises, paliers de quantité et unités offertes, ciblés par type de client ou réservés aux clients fidèles. Tout s'applique automatiquement aux commandes." />
      <Tabs value={tab} onChange={setTab} items={[{ value: "promotions", label: "Promotions", icon: Gift }, { value: "tarifs", label: "Tarifs par client", icon: Tags }]} />
      {!options.data ? <Loading /> : !options.data.distributors.length
        ? <Empty icon={Tags} title="Aucun distributeur dans votre périmètre" text="Les prix et promotions se définissent par distributeur." />
        : tab === "promotions" ? <PromotionsTab options={options.data} /> : <TiersTab options={options.data} />}
    </div>
  );
}
