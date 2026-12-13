"use client";
/**
 * Tableau de bord › indicateurs du compte connecté (GET /home/) : équipe LanfiaLink, établissement (selon son offre),
 * distributeur, boutique ou pushcart. Chaque carte mène à l'écran qui la détaille.
 */
import React from "react";
import { AlertTriangle, BellRing, ClipboardList, PackageX, Target } from "lucide-react";
import { Bar, C, Chip, ErrorBox, KpiCard, Loading, Panel, Table, fmt, fmtCFA, fmtDate, useApi, type Tone } from "./ui/kit";
import { ProductLabel } from "./ui/ProductThumb";
import { PosName } from "./ui/PosPhoto";

interface HomeCard { key: string; label: string; value: number; sub: string; tone: Tone; format: "number" | "money"; tab: string | null }
interface OrderRow { id: number; seller: string; buyer: string; status: string; status_label: string; total: string; date: string }
interface Home {
  kind: string; title: string; subtitle: string; cards: HomeCard[];
  lists: { orders_to_process?: OrderRow[]; low_stock?: { product: string; point: string; stock: number; thumbnail?: string | null }[] };
}

const KIND_LABEL: Record<string, string> = {
  equipe: "Équipe LanfiaLink", etablissement: "Établissement", distributeur: "Distributeur",
  boutique: "Point de vente", pushcart: "Pushcart", perimetre: "Mon périmètre",
};
const STATUS_TONE: Record<string, Tone> = { pending: "amber", confirmed: "blue", shipped: "violet", delivered: "green", cancelled: "grey" };

interface Alert { kind: string; level: "high" | "medium" | "low"; tab: string; title: string; detail: string }
interface TargetRow { id: number; metric: string; metric_label: string; scope_label: string; done: number; goal: number; percent: number | null; projection_percent: number | null }

const LEVEL_TONE: Record<Alert["level"], Tone> = { high: "red", medium: "amber", low: "blue" };
const LEVEL_LABEL: Record<Alert["level"], string> = { high: "Urgent", medium: "À surveiller", low: "Info" };

/** Le mois en cours en un coup d'œil : indicateurs métier, objectifs, et ce qui demande une action. */
function MonthAtAGlance({ onOpen, canOpen }: { onOpen: (tab: string) => void; canOpen: (tab: string) => boolean }) {
  const kpis = useApi<any>("/performance/kpis/", {}, null);
  const targets = useApi<{ rows: TargetRow[] }>(canOpen("objectifs") ? "/performance/targets/" : null, {}, { rows: [] });
  const report = useApi<{ alerts: Alert[] } | null>("/performance/report/", {}, null);
  const k = kpis.data?.current;
  const t = kpis.data?.trend ?? {};
  const alerts = report.data?.alerts ?? [];
  const goals = targets.data.rows ?? [];
  const link = (tab: string) => canOpen(tab) ? { role: "button" as const, tabIndex: 0, onClick: () => onOpen(tab), style: { cursor: "pointer" } } : {};
  return (
    <div className="space-y-3">
      {k && (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <div {...link("objectifs")}><KpiCard label="Ventes du mois aux points de vente" value={fmtCFA(k.ca)} tone="blue" growth={t.ca} /></div>
          <div {...link("objectifs")}><KpiCard label="Couverture" value={k.couverture == null ? "—" : `${fmt(k.couverture)} %`} tone="green" growth={t.couverture} sub={`${fmt(k.points_actifs)} points servis sur ${fmt(k.univers)}`} /></div>
          <div {...link("objectifs")}><KpiCard label="Nouveaux points de vente" value={fmt(k.nouveaux_pdv)} tone="violet" growth={t.nouveaux_pdv} /></div>
          <div {...link("objectifs")}><KpiCard label="Panier moyen" value={k.panier_moyen == null ? "—" : fmtCFA(k.panier_moyen)} tone="blue" growth={t.panier_moyen} /></div>
          <div {...link("objectifs")}><KpiCard label="Taux de transformation" value={k.transformation == null ? "—" : `${fmt(k.transformation)} %`} tone="amber" growth={t.transformation} sub="Visites suivies d'une vente" /></div>
          <div {...link("disponibilite")}><KpiCard label="Distribution pondérée" value={k.distribution_ponderee == null ? "—" : `${fmt(k.distribution_ponderee)} %`} tone="green" sub={k.distribution_numerique == null ? "Aucun contrôle en rayon ce mois" : `Numérique : ${fmt(k.distribution_numerique)} %`} /></div>
        </div>
      )}
      {(goals.length > 0 || alerts.length > 0) && (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))" }}>
          {goals.length > 0 && (
            <Panel icon={Target} title="Objectifs du mois" subtitle="Réalisé à ce jour · couleur : le rythme permet-il de les atteindre ?"
              right={<button onClick={() => onOpen("objectifs")} style={{ fontSize: 11, color: C.blue, background: "none", border: "none", cursor: "pointer" }}>Tout voir</button>}>
              <div className="space-y-2.5">
                {goals.slice(0, 5).map((g) => {
                  const pace = g.projection_percent ?? g.percent ?? 0;
                  return (
                    <div key={g.id}>
                      <div className="flex justify-between gap-2" style={{ fontSize: 12 }}>
                        <span style={{ minWidth: 0 }}><b>{g.metric_label}</b> <span style={{ color: C.muted }}>· {g.scope_label}</span></span>
                        <span style={{ color: C.muted, whiteSpace: "nowrap" }}>{g.projection_percent != null ? `projection ${fmt(g.projection_percent)} %` : ""}</span>
                      </div>
                      <Bar value={g.percent ?? 0} tone={pace >= 100 ? "green" : pace >= 85 ? "amber" : "red"} label={g.percent == null ? "—" : `${fmt(g.percent)} %`} />
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
          {alerts.length > 0 && (
            <Panel icon={BellRing} title={`À traiter (${alerts.length})`} subtitle="Ruptures chez vos clients clés, vendeurs-livreurs inactifs, impayés anciens, stocks bas">
              <div className="space-y-1.5">
                {alerts.slice(0, 8).map((a, i) => (
                  <div key={i} {...link(a.tab)} className="flex items-start gap-2" style={{ padding: "6px 4px", borderBottom: `0.5px solid ${C.surface}`, ...(canOpen(a.tab) ? { cursor: "pointer" } : {}) }}>
                    <Chip label={LEVEL_LABEL[a.level]} tone={LEVEL_TONE[a.level]} />
                    <span style={{ fontSize: 12, minWidth: 0 }}><b>{a.title}</b><br /><span style={{ color: C.muted }}>{a.detail}</span></span>
                  </div>
                ))}
                {alerts.length > 8 && <p style={{ fontSize: 11, color: C.muted }}>… et {alerts.length - 8} autre(s). Le rapport complet est envoyé chaque lundi.</p>}
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}

export default function HomeOverview({ onOpen, canOpen }: { onOpen: (tab: string) => void; canOpen: (tab: string) => boolean }) {
  const { data, loading, error } = useApi<Home | null>("/home/", {}, null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const orders = data.lists.orders_to_process ?? [];
  const low = data.lists.low_stock ?? [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <Chip label={KIND_LABEL[data.kind] ?? data.kind} tone="blue" />
        <span style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{data.title}</span>
        <span style={{ fontSize: 12, color: C.muted }}>{data.subtitle}</span>
      </div>
      {["equipe", "etablissement", "distributeur", "perimetre"].includes(data.kind) && <MonthAtAGlance onOpen={onOpen} canOpen={canOpen} />}
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        {data.cards.map((c) => {
          const clickable = c.tab && canOpen(c.tab);
          return (
            <div key={c.key} role={clickable ? "button" : undefined} tabIndex={clickable ? 0 : undefined}
              onClick={clickable ? () => onOpen(c.tab!) : undefined}
              onKeyDown={clickable ? (e) => { if (e.key === "Enter") onOpen(c.tab!); } : undefined}
              style={{ cursor: clickable ? "pointer" : "default" }}>
              <KpiCard label={c.label} value={c.format === "money" ? fmtCFA(c.value) : fmt(c.value)} sub={c.sub} tone={c.tone} />
            </div>
          );
        })}
      </div>
      {(orders.length > 0 || low.length > 0) && (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))" }}>
          {orders.length > 0 && (
            <Panel icon={ClipboardList} title="Commandes en cours" subtitle="Les plus récentes, à traiter ou à recevoir"
              right={canOpen("commandes") ? <button onClick={() => onOpen("commandes")} style={{ fontSize: 11, color: C.blue, background: "none", border: "none", cursor: "pointer" }}>Tout voir</button> : undefined}>
              <Table rows={orders} columns={[
                { key: "id", label: "N°", render: (o) => `#${o.id}` },
                { key: "route", label: "De → à", render: (o) => <span style={{ fontSize: 11, display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>{o.buyer} → <PosName name={o.seller} size={24} /></span> },
                { key: "total", label: "Montant", align: "right", render: (o) => fmtCFA(o.total) },
                { key: "status", label: "Statut", render: (o) => <Chip label={o.status_label} tone={STATUS_TONE[o.status] ?? "grey"} /> },
                { key: "date", label: "Date", render: (o) => fmtDate(o.date) },
              ]} />
            </Panel>
          )}
          {low.length > 0 && (
            <Panel icon={PackageX} title="Stocks bas ou épuisés" subtitle="Produits sous leur seuil minimum">
              <Table rows={low.map((l, i) => ({ ...l, id: i }))} columns={[
                { key: "product", label: "Produit", render: (l) => <ProductLabel src={l.thumbnail} name={l.product} size={24} /> },
                { key: "point", label: "Chez" },
                { key: "stock", label: "Stock", align: "right", render: (l) => l.stock === 0
                  ? <span style={{ color: C.red, fontWeight: 700 }}><AlertTriangle size={11} style={{ verticalAlign: -1 }} /> 0</span> : fmt(l.stock) },
              ]} />
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}

