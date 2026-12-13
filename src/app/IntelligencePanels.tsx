"use client";
// Intelligence : North Star, tableau de pilotage (doc stratégique §12) et recommandations des agents.
import React, { useEffect, useState } from "react";
import { ArrowRight, Bot, Check, Compass, Gauge, Loader2, RotateCcw, Sparkles, Star, X } from "lucide-react";
import MerchantPassport from "./ui/MerchantPassport";
import { Bar, C, Chip, Empty, ErrorBox, Loading, Panel, Table, Tabs, apiSend, btn, btnGhost, card, fmt, inputStyle, useApi } from "./ui/kit";

/** Écran où mettre en œuvre les recommandations de chaque agent (la recommandation mène à l'action). */
const AGENT_SCREEN: Record<string, { tab: string; label: string }> = {
  scout: { tab: "analyse-pdv", label: "Corriger les fiches (Merchant Graph)" },
  territory: { tab: "ciblage", label: "Planifier les tournées" },
  trade: { tab: "activations", label: "Lancer une campagne" },
  copilot: { tab: "commandes", label: "Passer les commandes" },
  finance: { tab: "financement", label: "Ouvrir un crédit ou un dossier" },
  compliance: { tab: "conformite", label: "Traiter les autorisations" },
  revenue: { tab: "clients", label: "Suivre les établissements" },
};

interface Kpi { axis: string; kpi: string; value: string | number; why: string }
interface Pilotage { north_star: { label: string; value: number; qualified: number; rate: number }; kpis: Kpi[] }
interface Item { point_of_sale_id: number | null; merchant_id: string | null; name: string; commune: string; action: string; detail: string }
interface Agent { id: string; name: string; mission: string; metric_label: string; metric_value: string; items: Item[] }

export function PilotagePanel() {
  const data = useApi<Pilotage | null>("/intelligence/pilotage/", {}, null);
  if (data.loading && !data.data) return <Loading />;
  if (!data.data) return <ErrorBox message={data.error} />;
  const ns = data.data.north_star;
  return (
    <div className="space-y-3">
      <div style={{ ...card, padding: 16, borderLeft: `4px solid ${C.blue}` }}>
        <div className="flex items-center gap-2" style={{ fontSize: 11, fontWeight: 700, color: C.blue }}><Star size={13} /> NORTH STAR METRIC</div>
        <div className="flex flex-wrap items-end gap-3 mt-1">
          <span style={{ fontSize: 30, fontWeight: 800, color: C.text }}>{fmt(ns.value)}</span>
          <span style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>sur {fmt(ns.qualified)} PDV qualifiés ({ns.rate} %)</span>
        </div>
        <div style={{ fontSize: 12, color: C.sub }}>{ns.label} (commande, paiement, activation, visite, contrôle ou mise à jour).</div>
        <div className="mt-2"><Bar value={ns.rate} tone="blue" label={`${ns.rate} %`} /></div>
      </div>
      <Panel icon={Gauge} title="Tableau de pilotage — mesurer la valeur plutôt que le nombre de fonctionnalités">
        <Table rows={data.data.kpis.map((k, i) => ({ ...k, id: i }))} columns={[
          { key: "axis", label: "Axe", render: (k) => <Chip label={k.axis} tone="blue" /> },
          { key: "kpi", label: "Indicateur", render: (k) => <b>{k.kpi}</b> },
          { key: "value", label: "Valeur", align: "right", render: (k) => <span style={{ fontWeight: 800 }}>{typeof k.value === "number" ? fmt(k.value) : k.value}</span> },
          { key: "why", label: "Pourquoi", render: (k) => <span style={{ color: C.muted }}>{k.why}</span> },
        ]} />
      </Panel>
    </div>
  );
}

export function AgentsRecommendations({ onOpen, canOpen = () => true }: { onOpen?: (tab: string) => void; canOpen?: (tab: string) => boolean } = {}) {
  const agents = useApi<Agent[]>("/intelligence/agents/", {}, []);
  const [active, setActive] = useState("territory");
  const [passport, setPassport] = useState<string | null>(null);
  if (agents.loading && !agents.data.length) return <Loading />;
  const agent = agents.data.find((a) => a.id === active) ?? agents.data[0];
  return (
    <Panel icon={Compass} title="Recommandations des agents" right={
      <Tabs value={agent?.id ?? ""} onChange={setActive} items={agents.data.map((a) => ({ value: a.id, label: a.name.replace(" Agent", ""), count: a.items.length }))} />}>
      <ErrorBox message={agents.error} />
      {agent && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-3" style={{ fontSize: 12 }}>
            <Bot size={14} style={{ color: C.blue }} /><b>{agent.name}</b><span style={{ color: C.muted }}>{agent.mission}</span>
            <Chip label={`${agent.metric_label} : ${agent.metric_value}`} tone="violet" />
            {onOpen && AGENT_SCREEN[agent.id] && canOpen(AGENT_SCREEN[agent.id].tab) && agent.items.length > 0 && (
              <button style={{ ...btnGhost, marginLeft: "auto" }} onClick={() => onOpen(AGENT_SCREEN[agent.id].tab)}>
                {AGENT_SCREEN[agent.id].label} <ArrowRight size={13} /></button>
            )}
          </div>
          <Table rows={agent.items.map((it, i) => ({ ...it, id: i }))} onRowClick={(it) => it.merchant_id && setPassport(it.merchant_id)}
            empty={<Empty icon={Bot} title="Rien à signaler pour cet agent" />} columns={[
              { key: "action", label: "Action recommandée", render: (it) => <Chip label={it.action} tone="blue" /> },
              { key: "name", label: "Cible", render: (it) => <span><b>{it.name}</b>{it.merchant_id && <><br /><span style={{ fontSize: 10, color: C.muted }}>{it.merchant_id}</span></>}</span> },
              { key: "commune", label: "Commune" },
              { key: "detail", label: "Pourquoi", render: (it) => <span style={{ color: C.sub }}>{it.detail}</span> },
            ]} />
          <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>Règles explicables appliquées aux données réelles : chaque recommandation indique pourquoi elle est proposée.</div>
        </>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </Panel>
  );
}

/* ─── Recommandations IA (analyste Claude au-dessus des agents, validation obligatoire) ─── */

interface AiPos { id: number; name: string; merchant_id: string | null; commune: string }
interface AiRec {
  id: number; priority: "haute" | "moyenne" | "basse"; title: string; action: string; why: string; impact: string;
  owner: string; owner_label: string; agents: string[]; status: "proposee" | "validee" | "rejetee" | "remplacee";
  status_label: string; decision_note: string; decided_by: string | null; decided_at: string | null; points_of_sale: AiPos[];
}
interface AiRun { id: number; status: string; status_label: string; trigger: string; model: string; summary: string; error: string;
  outlets_count: number; facts_count: number; rejected_count: number; cost_usd: number; created_at: string; finished_at: string | null }
interface AiData {
  enabled: boolean; scopes: { value: string; label: string }[]; scope: string | null; running?: AiRun | null; run: AiRun | null;
  recommendations: AiRec[]; budget: { spent_usd: number; cap_usd: number } | null;
}

const PRIORITY_TONE = { haute: "red", moyenne: "amber", basse: "grey" } as const;
const AGENT_LABEL: Record<string, string> = { scout: "Scout", territory: "Territory", trade: "Trade", copilot: "Copilot", finance: "Finance", compliance: "Compliance" };
const when = (d?: string | null) => d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

export function AiRecommendationsPanel({ onOpen, canOpen = () => true }: { onOpen?: (tab: string) => void; canOpen?: (tab: string) => boolean } = {}) {
  const [scope, setScope] = useState<string | undefined>(undefined);
  const ai = useApi<AiData | null>("/intelligence/ia/", scope ? { scope } : {}, null);
  const [busy, setBusy] = useState<number | "run" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [passport, setPassport] = useState<string | null>(null);
  const running = Boolean(ai.data?.running);
  const reloadAi = ai.reload;

  // Analyse en cours : on suit son statut toutes les 5 s
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => reloadAi(), 5000);
    return () => clearInterval(t);
  }, [running, reloadAi]);

  if (ai.loading && !ai.data) return <Loading />;
  if (!ai.data) return <ErrorBox message={ai.error} />;
  const d = ai.data;

  const analyze = async () => {
    setBusy("run"); setError(null);
    try { await apiSend("post", "/intelligence/ia/analyser/", { scope: d.scope }); await ai.reload(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };
  const decide = async (rec: AiRec, status: AiRec["status"]) => {
    setBusy(rec.id); setError(null);
    try {
      const updated = await apiSend<AiRec>("post", `/intelligence/ia/${rec.id}/decision/`, { status, note: notes[rec.id] ?? "" });
      ai.setData({ ...d, recommendations: d.recommendations.map((r) => (r.id === rec.id ? updated : r)) });
    } catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };

  const pending = d.recommendations.filter((r) => r.status === "proposee").length;
  return (
    <Panel icon={Sparkles} title="Recommandations IA — plan d'action priorisé"
      subtitle="L'IA croise les constats des agents et propose ; un responsable valide avant toute action."
      right={
        <div className="flex flex-wrap items-center gap-2">
          {d.scopes.length > 1 && (
            <select value={d.scope ?? ""} onChange={(e) => setScope(e.target.value)} style={{ ...inputStyle, width: 220, height: 34 }}>
              {d.scopes.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          )}
          {d.scope && (
            <button style={{ ...btn(C.blue), opacity: !d.enabled || running || busy === "run" ? 0.6 : 1 }}
              disabled={!d.enabled || running || busy === "run"} onClick={analyze}
              title={d.enabled ? "Relancer l'analyse sur les données du jour" : "Clé API absente sur le serveur"}>
              {running || busy === "run" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {running ? "Analyse en cours…" : "Analyser maintenant"}
            </button>
          )}
        </div>}>
      <ErrorBox message={error || ai.error} onClose={() => setError(null)} />
      {!d.enabled && (
        <div style={{ ...card, background: C.amberBg, border: `1px solid ${C.amber}`, padding: 12, fontSize: 12, color: C.amberTx, marginBottom: 12 }}>
          L'analyse IA n'est pas encore activée sur ce serveur (clé API Anthropic à ajouter dans la configuration). Les recommandations des agents ci-dessous restent disponibles.
        </div>
      )}
      {!d.scope ? (
        <Empty icon={Sparkles} title="Aucun périmètre d'analyse" text="Les recommandations IA sont calculées par établissement. Ce compte n'est rattaché à aucun établissement." />
      ) : (
        <>
          {d.run && (
            <div style={{ background: C.pale, border: `1px solid ${C.lineL}`, borderRadius: 12, padding: 12, marginBottom: 12 }}>
              <div className="flex flex-wrap items-center gap-2" style={{ fontSize: 11, color: C.muted }}>
                <Chip label={d.run.status_label} tone={d.run.status === "ok" ? "green" : "red"} />
                <span>{d.run.trigger} du {when(d.run.finished_at || d.run.created_at)}</span>
                <span>· {fmt(d.run.facts_count)} constats sur {fmt(d.run.outlets_count)} PDV</span>
                {d.run.rejected_count > 0 && <span>· {d.run.rejected_count} proposition(s) écartée(s) (PDV non vérifiables)</span>}
                {d.budget && <span style={{ marginLeft: "auto" }}>Budget du mois : {d.budget.spent_usd.toFixed(2)} $ / {d.budget.cap_usd} $</span>}
              </div>
              {d.run.summary && <p style={{ fontSize: 13, color: C.text, margin: "8px 0 0", lineHeight: 1.5 }}>{d.run.summary}</p>}
              {d.run.error && <p style={{ fontSize: 12, color: C.redTx, margin: "8px 0 0" }}>{d.run.error}</p>}
            </div>
          )}
          {d.recommendations.length === 0 ? (
            <Empty icon={Sparkles} title={d.run ? "Aucune recommandation dans la dernière analyse" : "Pas encore d'analyse"}
              text={d.run ? undefined : "L'analyse tourne chaque nuit. Vous pouvez aussi la lancer maintenant."} />
          ) : (
            <div className="space-y-2">
              <div style={{ fontSize: 11, color: C.muted }}>{pending} recommandation(s) à valider sur {d.recommendations.length}</div>
              {d.recommendations.map((r, i) => {
                const screen = r.agents.map((a) => AGENT_SCREEN[a]).find((s) => s && canOpen(s.tab));
                const decided = r.status === "validee" || r.status === "rejetee";
                return (
                  <div key={r.id} style={{ ...card, padding: 14, borderLeft: `4px solid ${r.priority === "haute" ? C.red : r.priority === "moyenne" ? C.amber : C.grey}`,
                    opacity: r.status === "rejetee" || r.status === "remplacee" ? 0.65 : 1 }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span style={{ fontSize: 12, fontWeight: 800, color: C.muted }}>{i + 1}.</span>
                      <b style={{ fontSize: 14, color: C.text }}>{r.title}</b>
                      <Chip label={`Priorité ${r.priority}`} tone={PRIORITY_TONE[r.priority]} />
                      <Chip label={r.owner_label} tone="blue" />
                      {r.agents.map((a) => <Chip key={a} label={AGENT_LABEL[a] ?? a} tone="violet" />)}
                    </div>
                    <div className="grid gap-2 mt-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", fontSize: 12, lineHeight: 1.5 }}>
                      <div><div style={{ fontSize: 10, fontWeight: 700, color: C.muted }}>QUOI FAIRE</div><span style={{ color: C.text }}>{r.action}</span></div>
                      <div><div style={{ fontSize: 10, fontWeight: 700, color: C.muted }}>POURQUOI</div><span style={{ color: C.sub }}>{r.why}</span></div>
                      {r.impact && <div><div style={{ fontSize: 10, fontWeight: 700, color: C.muted }}>EFFET ATTENDU</div><span style={{ color: C.sub }}>{r.impact}</span></div>}
                    </div>
                    {r.points_of_sale.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {r.points_of_sale.map((p) => (
                          <button key={p.id} onClick={() => p.merchant_id && setPassport(p.merchant_id)}
                            style={{ ...btnGhost, padding: "3px 8px", fontSize: 11 }}>{p.name} · {p.commune}</button>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {r.status === "proposee" && (
                        <>
                          <input placeholder="Note (facultatif) : qui, quand…" value={notes[r.id] ?? ""} maxLength={300}
                            onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} style={{ ...inputStyle, height: 32, maxWidth: 320 }} />
                          <button style={btn(C.green)} disabled={busy === r.id} onClick={() => decide(r, "validee")}><Check size={13} /> Valider</button>
                          <button style={btnGhost} disabled={busy === r.id} onClick={() => decide(r, "rejetee")}><X size={13} /> Rejeter</button>
                        </>
                      )}
                      {decided && (
                        <>
                          <Chip label={`${r.status_label}${r.decided_by ? ` par ${r.decided_by}` : ""} le ${when(r.decided_at)}`} tone={r.status === "validee" ? "green" : "grey"} />
                          {r.decision_note && <span style={{ fontSize: 11, color: C.muted }}>« {r.decision_note} »</span>}
                          <button style={{ ...btnGhost, padding: "4px 8px" }} disabled={busy === r.id} onClick={() => decide(r, "proposee")}><RotateCcw size={12} /> Annuler</button>
                        </>
                      )}
                      {r.status === "validee" && onOpen && screen && (
                        <button style={{ ...btnGhost, marginLeft: "auto" }} onClick={() => onOpen(screen.tab)}>{screen.label} <ArrowRight size={13} /></button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ fontSize: 11, color: C.muted, marginTop: 10 }}>
            L'IA ne reçoit que des identifiants de points de vente, des communes et des chiffres (jamais de nom ni de téléphone).
            Une proposition qui cite un point de vente inconnu est écartée. Aucune action n'est exécutée sans validation.
          </div>
        </>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </Panel>
  );
}
