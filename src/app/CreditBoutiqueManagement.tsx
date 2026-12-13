"use client";

/* Crédit boutique : plafonds, encours, échéances et retards des boutiques qui achètent à crédit
   (remboursement par Orange Money). API : /credit/lines/, /credit/repayments/ (droit « Financement »). */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, CheckCircle2, Clock, Loader2, Plus, RefreshCw, Save, Wallet, X, XCircle, Store, Inbox,
} from "lucide-react";
import { apiService } from "./ApiService";
import { card, KpiCard, P, btn, thStyle, usePagination } from "./ui/kit";
import { Can } from "./ui/rights";
import { Select } from "./ui/inputs";

// Carte commune (ui/kit) : même aspect dans tous les modules.

type LineStatus = "demande" | "active" | "suspendu" | "cloture";
const STATUS: Record<LineStatus, { label: string; bg: string; fg: string }> = {
  demande:  { label: "Demande à étudier", bg: "#DDEBFA", fg: "#0A4A80" },
  active:   { label: "Active",            bg: "#DCF5EC", fg: "#044D38" },
  suspendu: { label: "Suspendue",         bg: "#FBEFD6", fg: "#7A4F00" },
  cloture:  { label: "Clôturée",          bg: "#EEF1F5", fg: "#5A7A92" },
};

interface Drawdown { reference: string; order: number; supplier: string; amount: string; repaid: string; remaining: string;
  drawn_at: string; due_date: string | null; late: boolean; days_late: number }
interface Repayment { id?: number; reference: string; amount: string; method_label: string; status: string; status_label: string;
  created_at: string; paid_at: string | null; point_of_sale?: string; credit_line?: number }
interface CreditLine {
  id: number; status: LineStatus; status_label: string; limit: string; term_days: number; outstanding: string; available: string;
  overdue_amount: string; overdue_count: number; max_days_late: number; next_due_date: string | null; next_due_amount: string;
  pending_repayment: string; block_reason: string | null; drawdowns: Drawdown[]; repayments?: Repayment[];
  point_of_sale: { id: number; name: string; merchant_id: string; commune: string; phone: string };
  score_at_review: number | null; note: string; updated_at: string;
}
interface Summary { lines: number; active: number; requests: number; total_limit: string; outstanding: string; available: string;
  overdue_amount: string; late_lines: number; pending_repayments: number }
interface Candidate { id: number; name: string; merchant_id: string; commune: string; limit: string; score: number; grade: string;
  monthly_purchases: string; reason: string }

const n = (v: unknown) => Number(v || 0);
const fcfa = (v: unknown) => `${Math.round(n(v)).toLocaleString("fr-FR")} FCFA`;
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

async function json<T>(res: Response): Promise<T> {
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const b = body as Record<string, unknown>;
    const msg = typeof body === "string" ? body : (b.detail as string) || (b.error as string)
      || (Array.isArray(body) ? body.join(" ") : Object.values(b).flat().join(" "));
    throw new Error(msg || `Erreur ${res.status}`);
  }
  return body as T;
}

function Pill({ status }: { status: LineStatus }) {
  const s = STATUS[status];
  return <span style={{ background: s.bg, color: s.fg, padding: "3px 9px", borderRadius: 9999, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{s.label}</span>;
}

const Kpi = KpiCard;

const input: React.CSSProperties = { width: "100%", padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.warmL}`, fontSize: 13, fontFamily: "inherit" };

/* ── Panneau d'une ligne : plafond, délai, statut, échéances, remboursements ── */
function LinePanel({ lineId, onClose, onSaved }: { lineId: number; onClose: () => void; onSaved: () => void }) {
  const [line, setLine] = useState<CreditLine | null>(null);
  const [suggestion, setSuggestion] = useState<Candidate | null>(null);
  const [form, setForm] = useState({ limit: "", term_days: "", status: "active" as LineStatus, note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const l = await json<CreditLine>(await apiService.get(`/credit/lines/${lineId}/`));
      setLine(l);
      setForm({ limit: String(Math.round(n(l.limit))), term_days: String(l.term_days), status: l.status, note: l.note });
      setSuggestion(await json<Candidate>(await apiService.get("/credit/lines/suggestion/", { point_of_sale: l.point_of_sale.id })));
    } catch (e) { setError((e as Error).message); }
  }, [lineId]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); await load(); onSaved(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const save = () => run(async () => json(await apiService.patch(`/credit/lines/${lineId}/`, {
    limit: n(form.limit), term_days: n(form.term_days), status: form.status, note: form.note })));
  const settle = (id: number, action: "confirm" | "fail") => run(async () => json(await apiService.post(`/credit/repayments/${id}/${action}/`)));

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(10,30,46,0.45)", zIndex: 50, display: "flex", justifyContent: "flex-end" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(640px, 100%)", height: "100%", overflowY: "auto", background: "#F6F9FC", padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ fontSize: 11, color: P.muted, fontWeight: 700, margin: 0 }}>{line?.point_of_sale.merchant_id}</p>
            <h3 style={{ fontSize: 18, fontWeight: 800, margin: "2px 0", color: P.text }}>{line?.point_of_sale.name ?? "Chargement…"}</h3>
            {line && <p style={{ fontSize: 12, color: P.muted, margin: 0 }}>{line.point_of_sale.commune} · {line.point_of_sale.phone}</p>}
          </div>
          <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: P.muted }}><X size={20} /></button>
        </div>
        {error && <div style={{ padding: "8px 12px", borderRadius: 10, background: "#FEF0ED", color: "#9A2D10", fontSize: 13 }}>{error}</div>}
        {line && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {[["Encours", fcfa(line.outstanding)], ["Disponible", fcfa(line.available)],
              ["En retard", n(line.overdue_amount) > 0 ? `${fcfa(line.overdue_amount)} · ${line.max_days_late} j` : "—"]].map(([k, v]) => (
              <div key={k} style={{ background: P.pale, borderRadius: 12, padding: "10px 12px" }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: P.muted, margin: 0 }}>{k}</p>
                <p style={{ fontSize: 15, fontWeight: 800, color: k === "En retard" && n(line.overdue_amount) > 0 ? P.red : P.text, margin: "3px 0 0" }}>{v}</p>
              </div>
            ))}
          </div>

          <div style={{ ...card, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={{ fontSize: 13, fontWeight: 800, margin: 0 }}>Plafond et conditions</p>
            {suggestion && (
              <div style={{ fontSize: 12, color: P.muted, background: P.pale, borderRadius: 10, padding: "8px 10px", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <span>Plafond suggéré <strong style={{ color: P.text }}>{fcfa(suggestion.limit)}</strong> — {suggestion.reason}</span>
                <button style={btn("#fff", P.blue)} onClick={() => setForm({ ...form, limit: String(Math.round(n(suggestion.limit))) })}>Appliquer</button>
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: P.muted }}>Plafond (FCFA)
                <input style={input} type="number" min={0} value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} /></label>
              <label style={{ fontSize: 11, fontWeight: 700, color: P.muted }}>Délai (jours)
                <input style={input} type="number" min={1} max={180} value={form.term_days} onChange={(e) => setForm({ ...form, term_days: e.target.value })} /></label>
              <label style={{ fontSize: 11, fontWeight: 700, color: P.muted }}>Statut
                <Select style={input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LineStatus })}>
                  {(Object.keys(STATUS) as LineStatus[]).map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
                </Select></label>
            </div>
            <label style={{ fontSize: 11, fontWeight: 700, color: P.muted }}>Note
              <input style={input} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 11, color: P.muted }}>{line.score_at_review != null ? `LanfiaScore à la dernière revue : ${line.score_at_review}/100` : ""}</span>
              <button style={btn(P.blue)} disabled={busy} onClick={save}>{busy ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Enregistrer</button>
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <p style={{ fontSize: 13, fontWeight: 800, margin: "0 0 8px" }}>Achats à crédit</p>
            {line.drawdowns.length === 0 ? <p style={{ fontSize: 12, color: P.muted }}>Aucun achat à crédit.</p> : (
              <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                <thead><tr>{["Commande", "Montant", "Reste", "Échéance", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                <tbody>{line.drawdowns.slice().reverse().map((d) => (
                  <tr key={d.reference} style={{ borderTop: `1px solid ${P.pale}` }}>
                    <td style={{ padding: "6px 0" }}>n°{d.order} · {d.supplier}</td><td>{fcfa(d.amount)}</td>
                    <td style={{ fontWeight: 700 }}>{fcfa(d.remaining)}</td><td>{day(d.due_date)}</td>
                    <td>{d.late ? <span style={{ color: P.red, fontWeight: 700 }}>{d.days_late} j de retard</span>
                      : n(d.remaining) === 0 ? <span style={{ color: P.green, fontWeight: 700 }}>Soldé</span> : null}</td>
                  </tr>))}</tbody>
              </table>
            )}
          </div>

          <div style={{ ...card, padding: 16 }}>
            <p style={{ fontSize: 13, fontWeight: 800, margin: "0 0 8px" }}>Remboursements (Orange Money)</p>
            {(line.repayments ?? []).length === 0 ? <p style={{ fontSize: 12, color: P.muted }}>Aucun remboursement.</p> :
              line.repayments!.map((r) => (
                <div key={r.reference} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderTop: `1px solid ${P.pale}`, fontSize: 12 }}>
                  <span><strong>{fcfa(r.amount)}</strong> · {r.reference} · {day(r.paid_at || r.created_at)}</span>
                  {r.status === "pending" && r.id ? (
                    <span style={{ display: "flex", gap: 6 }}>
                      <button style={btn(P.green)} disabled={busy} onClick={() => settle(r.id!, "confirm")}><CheckCircle2 size={12} /> Confirmer</button>
                      <button style={btn("#fff", P.red)} disabled={busy} onClick={() => settle(r.id!, "fail")}><XCircle size={12} /> Échec</button>
                    </span>
                  ) : <span style={{ fontWeight: 700, color: r.status === "success" ? P.green : r.status === "failed" ? P.red : P.orange }}>{r.status_label}</span>}
                </div>
              ))}
            <p style={{ fontSize: 10, color: P.muted, margin: "8px 0 0" }}>En production, la confirmation arrive du partenaire de paiement (webhook signé). Les boutons servent en local (sandbox) ou pour une saisie constatée.</p>
          </div>
        </>}
      </div>
    </div>
  );
}

/* ── Écran principal ── */
export default function CreditBoutiqueManagement() {
  const [lines, setLines] = useState<CreditLine[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [filter, setFilter] = useState<"all" | "late" | LineStatus>("all");
  const [openId, setOpenId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [l, s] = await Promise.all([
        json<CreditLine[]>(await apiService.get("/credit/lines/")),
        json<Summary>(await apiService.get("/credit/lines/summary/")),
      ]);
      setLines(l); setSummary(s); setError(null);
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const showCandidates = async () => {
    try { setCandidates(await json<Candidate[]>(await apiService.get("/credit/lines/candidates/"))); }
    catch (e) { setError((e as Error).message); }
  };
  const openLine = async (c: Candidate) => {
    try {
      const line = await json<CreditLine>(await apiService.post("/credit/lines/", { point_of_sale: c.id, limit: n(c.limit), term_days: 30 }));
      setCandidates((list) => (list ?? []).filter((x) => x.id !== c.id));
      await load(); setOpenId(line.id);
    } catch (e) { setError((e as Error).message); }
  };

  const rows = useMemo(() => lines.filter((l) => filter === "all" || (filter === "late" ? l.overdue_count > 0 : l.status === filter)), [lines, filter]);

  const pgRows = usePagination(rows), pgCandidates = usePagination(candidates ?? []);
  const chip = (key: typeof filter, label: string, count: number, color?: string) => (
    <button key={key} onClick={() => setFilter(key)} style={{ display: "inline-flex", gap: 7, alignItems: "center", padding: "6px 11px", borderRadius: 9999, fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
      background: filter === key ? P.navy : "#fff", color: filter === key ? "#fff" : P.text, border: `1px solid ${filter === key ? P.navy : P.warmL}` }}>
      {color && <span style={{ width: 7, height: 7, borderRadius: 9999, background: color }} />}{label} <strong>{count}</strong>
    </button>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {error && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", borderRadius: 12, background: "#FEF0ED", border: "1px solid #F5C4B3", color: "#9A2D10", fontSize: 13 }}>
          <AlertTriangle size={15} /><span style={{ flex: 1 }}>{error}</span>
          <button onClick={() => setError(null)} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: "#9A2D10" }}><X size={14} /></button>
        </div>
      )}
      <div style={{ background: P.banner, borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ maxWidth: 620 }}>
          <p style={{ color: "rgba(200,230,248,0.9)", fontSize: 12, fontWeight: 600, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 7 }}>
            <Wallet size={15} style={{ color: P.blueL }} /> Crédit boutique
          </p>
          <h2 style={{ color: "#fff", fontSize: 18, fontWeight: 800, margin: 0 }}>Encours, échéances et retards</h2>
          <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, margin: "6px 0 0", lineHeight: 1.5 }}>
            Les boutiques paient leurs commandes à crédit dans LanfiaLink Commerce et remboursent par Orange Money. Un retard ou un plafond atteint bloque les nouveaux achats à crédit.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={load} style={btn("rgba(255,255,255,0.16)")}>{loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Actualiser</button>
          <Can module="financement" action="create"><button onClick={showCandidates} style={btn(P.blue)}><Plus size={13} /> Ouvrir un crédit</button></Can>
        </div>
      </div>

      {summary && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
          <Kpi icon={Wallet} label="Encours total" value={fcfa(summary.outstanding)} sub={`sur ${fcfa(summary.total_limit)} de plafonds actifs`} color={P.blue} />
          <Kpi icon={AlertTriangle} label="En retard" value={fcfa(summary.overdue_amount)} sub={`${summary.late_lines} boutique(s) bloquée(s)`} color={P.red} />
          <Kpi icon={Store} label="Lignes actives" value={summary.active} sub={`${summary.lines} au total · ${fcfa(summary.available)} disponibles`} color={P.green} />
          <Kpi icon={Clock} label="À traiter" value={summary.requests + summary.pending_repayments} sub={`${summary.requests} demande(s) · ${summary.pending_repayments} remboursement(s) en attente`} color={P.orange} />
        </div>
      )}

      {candidates && (
        <div style={{ ...card, padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <p style={{ fontSize: 13, fontWeight: 800, margin: 0 }}>Boutiques sans crédit (les mieux notées d'abord)</p>
            <button onClick={() => setCandidates(null)} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: P.muted }}><X size={16} /></button>
          </div>
          {candidates.length === 0 ? <p style={{ fontSize: 12, color: P.muted }}>Aucune boutique notée sans crédit dans votre périmètre.</p> :
            pgCandidates.rows.map((c) => (
              <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderTop: `1px solid ${P.pale}`, fontSize: 12 }}>
                <span><strong>{c.name}</strong> · {c.commune} · score {c.score} ({c.grade})<br /><span style={{ color: P.muted }}>{c.reason}</span></span>
                <button style={btn(n(c.limit) > 0 ? P.blue : "#C7D3DE")} disabled={n(c.limit) <= 0} onClick={() => openLine(c)}>Ouvrir à {fcfa(c.limit)}</button>
              </div>
            ))}
          {pgCandidates.pager}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {chip("all", "Toutes", lines.length)}
        {chip("late", "En retard", lines.filter((l) => l.overdue_count > 0).length, P.red)}
        {chip("demande", "Demandes", lines.filter((l) => l.status === "demande").length, P.blue)}
        {chip("active", "Actives", lines.filter((l) => l.status === "active").length, P.green)}
        {chip("suspendu", "Suspendues", lines.filter((l) => l.status === "suspendu").length, P.orange)}
      </div>

      <div style={{ ...card, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 820 }}>
          <thead>
            <tr style={{ background: P.pale, color: P.muted, textAlign: "left", fontSize: 11 }}>
              {["Boutique", "Statut", "Plafond", "Encours", "Disponible", "Prochaine échéance", "Retard", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={8} style={{ padding: 30, textAlign: "center", color: P.muted }}>
                <Inbox size={22} style={{ display: "block", margin: "0 auto 6px" }} />{loading ? "Chargement…" : "Aucune ligne de crédit."}</td></tr>
            )}
            {pgRows.rows.map((l) => {
              const used = n(l.limit) > 0 ? Math.min(n(l.outstanding) / n(l.limit), 1) : 0;
              return (
                <tr key={l.id} onClick={() => setOpenId(l.id)} style={{ borderTop: `1px solid ${P.pale}`, cursor: "pointer", background: l.overdue_count ? "#FFF7F5" : undefined }}>
                  <td style={{ padding: "10px 12px" }}><strong>{l.point_of_sale.name}</strong><br /><span style={{ fontSize: 11, color: P.muted }}>{l.point_of_sale.merchant_id} · {l.point_of_sale.commune}</span></td>
                  <td style={{ padding: "10px 12px" }}><Pill status={l.status} /></td>
                  <td style={{ padding: "10px 12px" }}>{fcfa(l.limit)}<br /><span style={{ fontSize: 11, color: P.muted }}>{l.term_days} j</span></td>
                  <td style={{ padding: "10px 12px", minWidth: 140 }}>
                    <strong>{fcfa(l.outstanding)}</strong>
                    <div style={{ height: 5, borderRadius: 3, background: P.pale, marginTop: 4 }}>
                      <div style={{ height: 5, borderRadius: 3, width: `${used * 100}%`, background: l.overdue_count ? P.red : used > 0.85 ? P.orange : P.blue }} />
                    </div>
                  </td>
                  <td style={{ padding: "10px 12px" }}>{fcfa(l.available)}</td>
                  <td style={{ padding: "10px 12px" }}>{l.next_due_date ? <>{day(l.next_due_date)}<br /><span style={{ fontSize: 11, color: P.muted }}>{fcfa(l.next_due_amount)}</span></> : "—"}</td>
                  <td style={{ padding: "10px 12px" }}>{l.overdue_count ? <span style={{ color: P.red, fontWeight: 800 }}>{fcfa(l.overdue_amount)}<br /><span style={{ fontSize: 11 }}>{l.max_days_late} j</span></span> : <span style={{ color: P.muted }}>—</span>}</td>
                  <td style={{ padding: "10px 12px", color: P.blue, fontWeight: 700, fontSize: 12 }}>Gérer</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {pgRows.pager}
      </div>

      {openId != null && <LinePanel lineId={openId} onClose={() => setOpenId(null)} onSaved={load} />}
    </div>
  );
}
