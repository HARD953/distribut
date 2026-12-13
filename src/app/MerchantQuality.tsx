"use client";
// Merchant Graph — gouvernance de la donnée (doc stratégique §3 et §10) :
// fraîcheur, géoprécision, doublons, preuves, visites terrain et traçabilité des modifications.
// (Ancien écran « Fiabilité des fiches », réuni dans Analyse des points de vente.)
import React, { useState } from "react";
import {
  BadgeCheck, Clock, Copy, Fingerprint, GitMerge, History, MapPin, Radar, ShieldCheck, Users,
} from "lucide-react";
import MerchantPassport from "./ui/MerchantPassport";
import { Can } from "./ui/rights";
import {
  C, Chip, Empty, ErrorBox, Kpi, Loading, Panel, Table, Tabs, Tone, apiSend, btn, btnGhost, card, daysAgo,
  fmtDateTime, freshnessTone, inputStyle, useApi,
} from "./ui/kit";
import { Select } from "./ui/inputs";

interface Metric { label: string; value: string; target: string; status: "good" | "watch" | "critical" }
interface Pos { id: number; merchant_id: string; name: string; owner: string; phone: string; commune: string; quartier: string; score_global: number; last_verified_at: string | null; confidence: number }
interface Duplicate { id: number; pos_a: Pos; pos_b: Pos; score: number; reasons: string[]; distance_m: number | null; status: string }
interface Visit { id: number; point_of_sale_detail: Pos; agent_name: string | null; purpose_label: string; outlet_status_label: string; visited_at: string; distance_m: number | null; within_geofence: boolean }
interface Audit { id: number; user_name: string; action: string; model: string; object_label: string; changes: Record<string, [string, string]>; at: string }

const STATUS_TONE: Record<Metric["status"], Tone> = { good: "green", watch: "amber", critical: "red" };
type Tab = "registre" | "sante" | "doublons" | "visites" | "audit";

/**
 * Analyse des points de vente › Merchant Graph : le registre et le graphe de chaque marchand (calculés sur la base
 * filtrée), et la fiabilité des fiches tenue par le serveur : santé de la base, doublons à arbitrer (fusion),
 * visites terrain avec preuve GPS, journal des modifications (équipe LanfiaLink).
 */
export default function MerchantGraphSection({ registry, isSuperUser = false }: { registry: React.ReactNode; isSuperUser?: boolean }) {
  const [tab, setTab] = useState<Tab>("registre");
  const [passport, setPassport] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <Tabs<Tab> value={tab} onChange={setTab} items={[
        { value: "registre", label: "Registre & graphe", icon: Fingerprint },
        { value: "sante", label: "Santé de la base", icon: ShieldCheck },
        { value: "doublons", label: "Doublons", icon: Copy },
        { value: "visites", label: "Visites terrain", icon: MapPin },
        ...(isSuperUser ? [{ value: "audit" as Tab, label: "Journal des modifications", icon: History }] : []),
      ]} />
      {tab === "registre" && registry}
      {tab === "sante" && <Health onOpen={setPassport} />}
      {tab === "doublons" && <Duplicates onOpen={setPassport} />}
      {tab === "visites" && <Visits onOpen={setPassport} />}
      {tab === "audit" && <AuditLog />}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}

function Health({ onOpen }: { onOpen: (mid: string) => void }) {
  const health = useApi<Record<string, Metric> | null>("/intelligence/health/", {}, null);
  const stale = useApi<Pos[]>("/merchants/", { stale: "true" }, []);
  if (health.loading && !health.data) return <Loading />;
  const icons: Record<string, React.ComponentType<any>> = { freshness: Clock, geo_accuracy: MapPin, duplicates: Copy, proof_rate: BadgeCheck };
  return (
    <div className="space-y-4">
      <ErrorBox message={health.error} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        {Object.entries(health.data ?? {}).map(([key, m]) => (
          <Kpi key={key} icon={icons[key] ?? ShieldCheck} label={m.label} value={m.value}
            sub={<span className="flex items-center gap-2"><Chip label={m.status === "good" ? "conforme" : m.status === "watch" ? "à surveiller" : "critique"} tone={STATUS_TONE[m.status]} /> {m.target}</span>}
            tone={STATUS_TONE[m.status]} />
        ))}
      </div>
      <Panel icon={Clock} title={`Fiches à revérifier (${stale.data.length}) — non vérifiées depuis plus de 90 jours`}>
        <Table rows={stale.data} onRowClick={(r) => onOpen(r.merchant_id)} columns={[
          { key: "merchant_id", label: "Merchant ID", render: (r) => <span style={{ fontFamily: "monospace", fontSize: 11 }}>{r.merchant_id}</span> },
          { key: "name", label: "Point de vente", render: (r) => <b>{r.name}</b> },
          { key: "commune", label: "Zone", render: (r) => `${r.quartier || "—"}, ${r.commune}` },
          { key: "last_verified_at", label: "Dernière vérification", render: (r) => <Chip label={daysAgo(r.last_verified_at)} tone={freshnessTone(r.last_verified_at)} /> },
          { key: "confidence", label: "Confiance", align: "right" },
        ]} empty={<Empty icon={BadgeCheck} title="Toutes les fiches ont été vérifiées récemment" />} />
      </Panel>
    </div>
  );
}

function Duplicates({ onOpen }: { onOpen: (mid: string) => void }) {
  const [status, setStatus] = useState("a_verifier");
  const list = useApi<Duplicate[]>("/duplicates/", { status }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const detect = async () => {
    setBusy(true);
    try {
      const r = await apiSend<{ created: number; pending: number }>("post", "/duplicates/detect/");
      setInfo(`${r.created} nouvelle(s) suspicion(s). ${r.pending} paire(s) à arbitrer.`);
      list.reload();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const resolve = async (d: Duplicate, decision: "doublon" | "distinct", keepId?: number) => {
    try { await apiSend("post", `/duplicates/${d.id}/resolve/`, { decision, keep_id: keepId }); list.reload(); }
    catch (e: any) { setError(e.message); }
  };
  const PosCard = ({ p }: { p: Pos }) => (
    <div style={{ flex: 1, padding: 10, borderRadius: 10, background: C.surface, fontSize: 12, cursor: "pointer" }} onClick={() => onOpen(p.merchant_id)}>
      <div style={{ fontWeight: 700 }}>{p.name}</div>
      <div style={{ color: C.muted }}>{p.merchant_id} · {p.owner} · {p.phone}</div>
      <div style={{ color: C.muted }}>{p.quartier}, {p.commune} · vérifiée {daysAgo(p.last_verified_at)}</div>
    </div>
  );
  return (
    <Panel icon={Copy} title="Doublons suspectés" right={
      <div className="flex gap-2">
        <Select style={{ ...inputStyle, width: 170 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="a_verifier">À vérifier</option><option value="doublon">Fusionnés</option><option value="distinct">Distincts</option><option value="all">Tous</option>
        </Select>
        <Can module="dashboard_analytique" action="update"><button style={btn(C.blue)} disabled={busy} onClick={detect}><Radar size={13} /> {busy ? "Analyse…" : "Lancer la détection"}</button></Can>
      </div>}>
      <ErrorBox message={error} onClose={() => setError(null)} />
      {info && <div style={{ fontSize: 12, color: C.greenTx, marginBottom: 8 }}>{info}</div>}
      {list.loading ? <Loading /> : list.data.length === 0 ? <Empty icon={Copy} title="Aucune paire dans cette catégorie" text="La détection compare les fiches d'une même commune : distance GPS, nom proche, même téléphone." /> :
        <div className="space-y-3">
          {list.data.map((d) => (
            <div key={d.id} style={{ ...card, padding: 12 }}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="flex flex-wrap items-center gap-2" style={{ fontSize: 12 }}>
                  <Chip label={`Similarité ${d.score}/100`} tone={d.score >= 80 ? "red" : "amber"} />
                  {d.reasons.map((r) => <Chip key={r} label={r} tone="grey" />)}
                </span>
                {d.status === "a_verifier" && (
                  <Can module="dashboard_analytique" action="update"><span className="flex flex-wrap gap-2">
                    <button style={btnGhost} onClick={() => resolve(d, "doublon", d.pos_a.id)}><GitMerge size={13} /> Garder la 1ʳᵉ</button>
                    <button style={btnGhost} onClick={() => resolve(d, "doublon", d.pos_b.id)}><GitMerge size={13} /> Garder la 2ᵉ</button>
                    <button style={btnGhost} onClick={() => resolve(d, "distinct")}><Users size={13} /> Commerces distincts</button>
                  </span></Can>
                )}
                {d.status !== "a_verifier" && <Chip label={d.status === "doublon" ? "Fusionné" : "Distincts"} tone={d.status === "doublon" ? "violet" : "green"} />}
              </div>
              <div className="flex flex-col md:flex-row gap-2"><PosCard p={d.pos_a} /><PosCard p={d.pos_b} /></div>
            </div>
          ))}
          <div style={{ fontSize: 11, color: C.muted }}>La fiche non conservée est suspendue et rattachée à l'autre ; son historique reste consultable.</div>
        </div>}
    </Panel>
  );
}

function Visits({ onOpen }: { onOpen: (mid: string) => void }) {
  const [date, setDate] = useState("");
  const list = useApi<Visit[]>("/visits/", { date }, []);
  const proofRate = list.data.length ? Math.round((100 * list.data.filter((v) => v.within_geofence).length) / list.data.length) : null;
  return (
    <Panel icon={MapPin} title={`Visites terrain${proofRate !== null ? ` — ${proofRate} % avec preuve GPS` : ""}`} right={
      <input type="date" style={{ ...inputStyle, width: 170 }} value={date} onChange={(e) => setDate(e.target.value)} />}>
      {list.loading ? <Loading /> : <Table rows={list.data} onRowClick={(v) => onOpen(v.point_of_sale_detail.merchant_id)}
        empty={<Empty icon={MapPin} title="Aucune visite" text="Les visites sont saisies depuis l'app mobile des agents (avec GPS)." />} columns={[
          { key: "visited_at", label: "Date", render: (v) => fmtDateTime(v.visited_at) },
          { key: "pos", label: "Point de vente", render: (v) => <b>{v.point_of_sale_detail.name}</b> },
          { key: "agent_name", label: "Agent" },
          { key: "purpose_label", label: "Objet" },
          { key: "outlet_status_label", label: "PDV" },
          { key: "proof", label: "Preuve", render: (v) => v.within_geofence ? <Chip label={`sur place (${Math.round(v.distance_m ?? 0)} m)`} tone="green" />
            : <Chip label={v.distance_m !== null ? `à ${Math.round(v.distance_m)} m` : "sans GPS"} tone="red" /> },
        ]} />}
    </Panel>
  );
}

function AuditLog() {
  const list = useApi<Audit[]>("/audit-log/", {}, []);
  const tone: Record<string, Tone> = { create: "green", update: "blue", delete: "red", export: "amber" };
  return (
    <Panel icon={History} title="Journal d'audit — qui a modifié ou exporté quoi">
      {list.loading ? <Loading /> : <Table rows={list.data} columns={[
        { key: "at", label: "Date", render: (a) => fmtDateTime(a.at) },
        { key: "user_name", label: "Utilisateur" },
        { key: "action", label: "Action", render: (a) => <Chip label={a.action} tone={tone[a.action] ?? "grey"} /> },
        { key: "object_label", label: "Objet", render: (a) => <span><b>{a.object_label}</b> <span style={{ color: C.muted }}>({a.model})</span></span> },
        { key: "changes", label: "Changements", render: (a) => <span style={{ fontSize: 11, color: C.sub }}>
          {Object.entries(a.changes || {}).map(([k, v]) => Array.isArray(v) ? `${k} : ${v[0]} → ${v[1]}` : `${k} : ${v}`).join(" · ") || "—"}</span> },
      ]} />}
    </Panel>
  );
}
