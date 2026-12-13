"use client";
/**
 * Stock & réseau › Distributeurs :
 *   - Organisation : principaux → secondaires (stock, transferts à recevoir, vendeurs-livreurs) ; un clic ouvre la fiche ;
 *   - Classement : les secondaires classés au sein de leur principal, comme les vendeurs-livreurs ;
 *   - Fiches : création et modification des distributeurs.
 * La fiche (DistributorSheet) montre les produits du réseau, les points servis, l'équipe, les transferts et les campagnes.
 */
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import { Award, ArrowDownToLine, Boxes, GitBranch, Network, Store, Trophy, Users } from "lucide-react";
import PointsVenteManagement from "./distributeurs/PointsVenteManagement";
import DistributorSheet, { PeriodPicker, periods, type Period } from "./distributeurs/DistributorSheet";
import { Banner, C, Chip, Empty, ErrorBox, KpiCard, Loading, Panel, Table, Tabs, card, fmt, fmtCFA, useApi } from "./ui/kit";
import { PosAvatar, PosName } from "./ui/PosPhoto";

interface Node {
  id: number; name: string; nature: string; commune: string; status: string; phone: string; owner: string;
  merchant_id: string; establishment: string | null; stock_units: number; pending_in: number; commercials: number;
  secondaries?: Node[];
}
interface Overview { principals: Node[]; unattached_secondaries: Node[]; counts: { principals: number; secondaries: number } }

const DistributorCard = ({ node, principal, onOpen }: { node: Node; principal?: boolean; onOpen: (id: number) => void }) => (
  <div role="button" tabIndex={0} onClick={() => onOpen(node.id)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(node.id); }}
    className="action-btn-anim" title="Ouvrir la fiche du distributeur"
    style={{ ...card, padding: 12, borderLeft: `3px solid ${principal ? C.blue : C.violet}`, minWidth: 0, cursor: "pointer" }}>
    <div className="flex items-start justify-between gap-2">
      <div style={{ minWidth: 0, display: "flex", gap: 10, alignItems: "center" }}>
        <PosAvatar id={node.id} name={node.name} size={40} />
        <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{node.name}</div>
        <div style={{ fontSize: 11, color: C.muted }}>{[node.commune, node.owner, node.phone].filter(Boolean).join(" · ")}</div>
        </div>
      </div>
      <Chip label={principal ? "Principal" : "Secondaire"} tone={principal ? "blue" : "violet"} />
    </div>
    <div className="flex flex-wrap gap-3" style={{ fontSize: 11, color: C.sub, marginTop: 8 }}>
      <span><Boxes size={11} style={{ verticalAlign: -1 }} /> {fmt(node.stock_units)} unités en stock</span>
      {!principal && <span><Users size={11} style={{ verticalAlign: -1 }} /> {node.commercials} commercial(aux)</span>}
      {node.pending_in > 0 && <Chip label={`${node.pending_in} transfert(s) à réceptionner`} tone="amber" />}
    </div>
  </div>
);

function Organisation({ onOpen }: { onOpen: (id: number) => void }) {
  const { data, loading, error } = useApi<Overview | null>("/network/overview/", {}, null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const empty = !data.principals.length && !data.unattached_secondaries.length;
  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={Network} label="Distributeurs principaux" value={fmt(data.counts.principals)} tone="blue" />
        <KpiCard icon={GitBranch} label="Distributeurs secondaires" value={fmt(data.counts.secondaries)} tone="violet" />
        <KpiCard icon={ArrowDownToLine} label="Transferts à réceptionner"
          value={fmt([...data.principals.flatMap((p) => p.secondaries ?? []), ...data.unattached_secondaries].reduce((n, s) => n + s.pending_in, 0))} tone="amber" />
      </div>
      {empty && <div style={card}><Empty icon={Store} title="Aucun distributeur" text="Créez vos distributeurs principaux, puis leurs secondaires, depuis l'onglet « Fiches des distributeurs »." /></div>}
      {data.principals.map((p) => (
        <Panel key={p.id} icon={Network} title={<PosName id={p.id} name={p.name} size={34} />} subtitle={`${p.establishment ?? "Sans établissement"} · ${p.secondaries?.length ?? 0} secondaire(s)`}>
          <DistributorCard node={p} principal onOpen={onOpen} />
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", marginTop: 10, paddingLeft: 18,
            borderLeft: `2px dashed ${C.line}` }}>
            {(p.secondaries ?? []).map((s) => <DistributorCard key={s.id} node={s} onOpen={onOpen} />)}
            {!p.secondaries?.length && <div style={{ fontSize: 12, color: C.muted, padding: 8 }}>Aucun secondaire rattaché.</div>}
          </div>
        </Panel>
      ))}
      {data.unattached_secondaries.length > 0 && (
        <Panel icon={GitBranch} title="Secondaires sans distributeur principal"
          subtitle="Rattachez-les à un principal (onglet Fiches › Modifier) pour pouvoir leur transférer du stock.">
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {data.unattached_secondaries.map((s) => <DistributorCard key={s.id} node={s} onOpen={onOpen} />)}
          </div>
        </Panel>
      )}
    </div>
  );
}

interface RankRow {
  id: number; name: string; commune: string; rank: number; share: number | null; ca: number; ca_previous: number; growth: number | null;
  volume: number; points_servis: number; nouveaux_pdv: number; transactions: number; panier_moyen: number | null;
  approvisionnement: number; commerciaux: number; references: number; ruptures: number; taux_rupture: number | null;
  campagnes: { total: number; reussies: number };
}
interface RankGroup { principal: { id: number; name: string; commune: string } | null; ca: number; ca_previous: number;
  growth: number | null; points_servis: number; secondaries: RankRow[] }

const MEDAL = ["#D4A017", "#9AA5B1", "#B87333"];

/** Les secondaires classés au sein de leur principal : ventes aux points de vente, points servis, rupture… */
function Classement({ onOpen, period, setPeriod }: { onOpen: (id: number) => void; period: Period; setPeriod: (p: Period) => void }) {
  const { data, loading, error } = useApi<{ groups: RankGroup[] } | null>("/network/ranking/", { start: period.start, end: period.end }, null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p style={{ fontSize: 12, color: C.muted, maxWidth: 620 }}>
          Classés par ventes aux points de vente sur la période (commandes livrées par le secondaire et ventes de ses
          commerciaux), avec les mêmes définitions que les objectifs. Cliquez un distributeur pour ouvrir sa fiche.
        </p>
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>
      <ErrorBox message={error} />
      {loading && !data && <Loading />}
      {data && !data.groups.length && <div style={card}><Empty icon={Trophy} title="Aucun distributeur à classer" /></div>}
      {data?.groups.map((g) => (
        <Panel key={g.principal?.id ?? "orphans"} icon={Network}
          title={g.principal ? g.principal.name : "Secondaires sans distributeur principal"}
          subtitle={`${g.secondaries.length} secondaire(s) · ${fmtCFA(g.ca)} vendus aux points de vente${g.growth == null ? "" : ` (${g.growth > 0 ? "+" : ""}${fmt(g.growth)} %)`} · ${fmt(g.points_servis)} points servis`}
          right={g.principal ? <button onClick={() => onOpen(g.principal!.id)} style={{ fontSize: 11, color: C.blue, background: "none", border: "none", cursor: "pointer" }}>Fiche du principal</button> : undefined}>
          {!g.secondaries.length ? <Empty icon={GitBranch} title="Aucun secondaire rattaché" text="Rattachez des secondaires à ce principal depuis l'onglet « Fiches »." /> : (
            <Table rows={g.secondaries} onRowClick={(r) => onOpen(r.id)} search={false} columns={[
              { key: "rank", label: "#", render: (r) => r.rank <= 3 ? <Award size={15} style={{ color: MEDAL[r.rank - 1] }} /> : r.rank },
              { key: "name", label: "Distributeur secondaire", render: (r) => <PosName id={r.id} name={r.name} sub={r.commune} /> },
              { key: "ca", label: "Ventes", align: "right", render: (r) => <span><b>{fmtCFA(r.ca)}</b><br /><span style={{ fontSize: 11, color: C.muted }}>{r.share == null ? "" : `${fmt(r.share)} % du réseau`}</span></span> },
              { key: "growth", label: "Évolution", align: "right", render: (r) => r.growth == null ? "—" : <span style={{ color: r.growth >= 0 ? C.green : C.red, fontWeight: 700 }}>{r.growth > 0 ? "+" : ""}{fmt(r.growth)} %</span> },
              { key: "points_servis", label: "Points servis", align: "right", render: (r) => <span>{fmt(r.points_servis)}{r.nouveaux_pdv > 0 && <><br /><span style={{ fontSize: 11, color: C.green }}>+{r.nouveaux_pdv} nouveaux</span></>}</span> },
              { key: "panier_moyen", label: "Panier moyen", align: "right", render: (r) => r.panier_moyen == null ? "—" : fmtCFA(r.panier_moyen) },
              { key: "approvisionnement", label: "Reçu du principal", align: "right", render: (r) => `${fmt(r.approvisionnement)} u.` },
              { key: "taux_rupture", label: "Ruptures", align: "right", render: (r) => r.references ? <Chip label={`${r.ruptures} / ${r.references}`} tone={r.ruptures ? "red" : "green"} /> : "—" },
              { key: "commerciaux", label: "Vendeurs-livreurs", align: "right" },
              { key: "campagnes", label: "Campagnes réussies", align: "right", render: (r) => r.campagnes.total ? `${r.campagnes.reussies} / ${r.campagnes.total}` : "—" },
            ]} />
          )}
        </Panel>
      ))}
    </div>
  );
}

export default function ReseauManagement() {
  const [tab, setTab] = useState<"organisation" | "classement" | "fiches">("organisation");
  const [opened, setOpened] = useState<number | null>(null);
  const [period, setPeriod] = useState<Period>(periods()[0]);
  return (
    <div className="space-y-4">
      <Banner icon={Network} kicker={navKicker("reseau")} title="Distributeurs principaux et secondaires"
        text="Le principal approvisionne ses secondaires par des transferts de stock ; les secondaires et leurs vendeurs-livreurs vendent aux points de vente et aux pushcarts. Cliquez un distributeur pour voir sa fiche, ses produits et ses points servis." />
      <Tabs value={tab} onChange={setTab} items={[
        { value: "organisation", label: "Organisation", icon: GitBranch },
        { value: "classement", label: "Classement des secondaires", icon: Trophy },
        { value: "fiches", label: "Fiches des distributeurs", icon: Store },
      ]} />
      {tab === "organisation" && <Organisation onOpen={setOpened} />}
      {tab === "classement" && <Classement onOpen={setOpened} period={period} setPeriod={setPeriod} />}
      {tab === "fiches" && <PointsVenteManagement key="distributeurs" kind="distributeurs" />}
      {opened != null && <DistributorSheet id={opened} initialPeriod={tab === "classement" ? period : undefined} onClose={() => setOpened(null)} />}
    </div>
  );
}
