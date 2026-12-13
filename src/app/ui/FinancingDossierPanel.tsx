"use client";

/*
  Dossier de financement de stock d'un point de vente : du dépôt au remboursement.
  Étapes (contrôlées par l'API /financing/dossiers/<id>/…) :
    préparation → transmis au partenaire → approuvé / refusé → décaissé → remboursements → remboursé
  Les retours du partenaire arrivent par l'API partenaire (/api/partner/v1/financing/…) ou sont saisis ici.
*/
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Ban, Banknote, CheckCircle2, Clock, Loader2, PauseCircle, PlayCircle, Send, StickyNote, Wallet, XCircle } from "lucide-react";
import { apiService } from "../ApiService";
import { fmtCFA } from "./kit";
import { Select } from "../ui/inputs";

const P = {
  blue: "var(--lf-blue,#1A8FD1)", blueD: "var(--lf-blue-d,#0D6FAB)", pale: "var(--lf-pale,#EDF5FA)", surface: "var(--lf-surface,#F0F5F9)", warmL: "var(--lf-line-l,#D4E4F0)",
  text: "#0A1E2E", textSub: "#2A4A62", muted: "#5A7A92", mutedD: "#1A4A6A",
  green: "#0A9E7A", orange: "#D08A00", red: "#B03318",
};

type Status = "preparation" | "transmis" | "approuve" | "decaisse" | "rembourse" | "refuse" | "suspendu";
const STATUS: Record<Status, { label: string; bg: string; fg: string }> = {
  preparation: { label: "Dossier en préparation", bg: "#DDEBFA", fg: "#0A4A80" },
  transmis: { label: "Transmis au partenaire", bg: "#EADFFB", fg: "#4B2A94" },
  approuve: { label: "Approuvé", bg: "#DCF5EC", fg: "#044D38" },
  decaisse: { label: "Décaissé · en remboursement", bg: "#C8F0E2", fg: "#033728" },
  rembourse: { label: "Remboursé", bg: "#DCF5EC", fg: "#044D38" },
  refuse: { label: "Refusé", bg: "#FCE4DC", fg: "#7A2410" },
  suspendu: { label: "Suspendu (incident)", bg: "#FBEFD6", fg: "#7A4F00" },
};
const STEPS: Status[] = ["preparation", "transmis", "approuve", "decaisse", "rembourse"];
const SOURCE_STYLE: Record<string, { bg: string; fg: string }> = {
  partenaire: { bg: "#EADFFB", fg: "#4B2A94" }, lanfialink: { bg: "#EAF0F5", fg: "#3A5A72" }, boutique: { bg: "#FBEFD6", fg: "#7A4F00" },
};

interface Event { id: number; kind: string; kind_label: string; source: string; source_label: string; amount: string | null; reference: string; occurred_on: string; comment: string; by: string | null; created_at: string }
interface Dossier {
  id: number; status: Status; partner: number | null; partner_name: string | null;
  requested_amount: string; approved_amount: string; disbursed_amount: string; disbursed_at: string | null;
  repaid_amount: string; amount_due: string; due_date: string | null; is_late: boolean; days_late: number;
  partner_reference: string; decision_reason: string; note: string; events: Event[]; next_actions: string[]; created_at: string;
}
interface Partner { id: number; name: string; max_amount: string; monthly_rate: string; max_duration_days: number; min_score: number; active: boolean }
export interface PanelOrder { date: string; total: string; status: string }

const num = (v: any) => { const n = parseFloat(String(v ?? 0)); return Number.isFinite(n) ? n : 0; };
const money = (v: any) => fmtCFA(Math.round(num(v)));
const fdate = (s?: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR") : "—");
const today = () => new Date().toISOString().slice(0, 10);

const input: React.CSSProperties = { height: 36, border: `1px solid ${P.warmL}`, borderRadius: 9, padding: "0 10px", fontSize: 13, fontFamily: "inherit", color: P.text, background: "#fff", width: "100%" };
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: P.mutedD, display: "flex", flexDirection: "column", gap: 5 };
const btn = (bg: string, fg = "#fff", border = bg): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10, border: `1px solid ${border}`, background: bg, color: fg, fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" });

async function call(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = Array.isArray(body) ? body[0] : body.error || body.detail || Object.values(body)[0];
    throw new Error(Array.isArray(first) ? first[0] : String(first || `Erreur ${res.status}`));
  }
  return body;
}

const Pill = ({ s }: { s: Status }) => (
  <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: STATUS[s].bg, color: STATUS[s].fg }}>{STATUS[s].label}</span>
);

const Amount = ({ title, value, tone }: { title: string; value: any; tone?: string }) => (
  <div style={{ background: P.surface, borderRadius: 10, padding: "8px 12px", minWidth: 0 }}>
    <p style={{ fontSize: 10, fontWeight: 700, color: P.muted, margin: 0, textTransform: "uppercase" }}>{title}</p>
    <p style={{ fontSize: 15, fontWeight: 800, color: tone || P.text, margin: "2px 0 0" }}>{num(value) ? money(value) : "—"}</p>
  </div>
);

/** Formulaire d'une étape : champs + bouton. */
function StepForm({ title, hint, children, action, onSubmit, busy, tone = P.blue, icon }: {
  title: string; hint?: string; children?: React.ReactNode; action: string; onSubmit: () => void; busy: boolean; tone?: string; icon: React.ReactNode;
}) {
  return (
    <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 12, padding: 12, background: "#FBFDFF" }}>
      <p style={{ fontSize: 12, fontWeight: 800, color: P.text, margin: 0 }}>{title}</p>
      {hint && <p style={{ fontSize: 11, color: P.muted, margin: "2px 0 8px" }}>{hint}</p>}
      {children && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginBottom: 10 }}>{children}</div>}
      <button onClick={onSubmit} disabled={busy} style={{ ...btn(tone), opacity: busy ? 0.6 : 1 }}>
        {busy ? <Loader2 size={13} className="animate-spin" /> : icon} {action}
      </button>
    </div>
  );
}

export default function FinancingDossierPanel({ posId, dossierId, knownStatus, ceiling, orders, onChanged }: {
  posId: number; dossierId?: number; knownStatus?: string; ceiling: number; orders: PanelOrder[]; onChanged: () => void;
}) {
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(!!dossierId);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const load = useCallback(async () => {
    if (!dossierId) { setDossier(null); return; }
    setLoading(true);
    try {
      const fresh: Dossier = await call(await apiService.get(`/financing/dossiers/${dossierId}/`));
      setDossier(fresh); setError(null);
      // Le partenaire a pu répondre par l'API depuis le dernier chargement de la liste : on la met à jour.
      if (knownStatus && fresh.status !== knownStatus) onChanged();
    }
    catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [dossierId]); // eslint-disable-line react-hooks/exhaustive-deps -- un seul chargement par dossier
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    apiService.get("/financing/partners/").then(call)
      .then((d) => setPartners((Array.isArray(d) ? d : d.results || []).filter((p: Partner) => p.active)))
      .catch(() => setPartners([]));
  }, []);

  const run = async (key: string, fn: () => Promise<any>) => {
    setBusy(key); setError(null);
    try {
      const updated = await fn();
      if (updated?.id) setDossier(updated);
      setF({});
      onChanged();
    } catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };
  const step = (action: string, body: Record<string, any>) =>
    run(action, async () => call(await apiService.post(`/financing/dossiers/${dossier!.id}/${action}/`,
      Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined && v !== "")))));

  if (loading) return <p style={{ fontSize: 12, color: P.muted }}><Loader2 size={13} className="animate-spin" /> Chargement du dossier…</p>;

  const errorBox = error && (
    <p style={{ fontSize: 12, color: "#8A2410", background: "#FEF0ED", borderRadius: 8, padding: "7px 10px", margin: "0 0 10px" }}>{error}</p>
  );

  // ── Pas encore de dossier : l'ouvrir ───────────────────────────────────
  if (!dossier) {
    return (
      <div>
        {errorBox}
        <StepForm title="Ouvrir un dossier de financement" busy={busy === "create"} icon={<Wallet size={13} />} action="Ouvrir le dossier"
          hint={`Plafond indicatif : ${money(ceiling)}. Le dossier sera ensuite complété puis transmis à un partenaire.`}
          onSubmit={() => run("create", async () => {
            const created = await call(await apiService.post("/financing/dossiers/", {
              point_of_sale: posId, requested_amount: num(f.requested), note: f.note || "" }));
            return call(await apiService.get(`/financing/dossiers/${created.id}/`));
          })}>
          <label style={label}>Montant demandé (FCFA)<input style={input} type="number" min={0} value={f.requested || ""} onChange={set("requested")} placeholder="Ex : 150000" /></label>
          <label style={label}>Note<input style={input} value={f.note || ""} onChange={set("note")} placeholder="Objet du financement, garanties…" /></label>
        </StepForm>
      </div>
    );
  }

  const d = dossier;
  const acts = new Set(d.next_actions);
  const stepIndex = STEPS.indexOf(d.status === "suspendu" ? "decaisse" : d.status);
  const partner = partners.find((p) => p.id === Number(f.partner || d.partner));
  const disbursed = num(d.disbursed_amount);
  const repaidPct = disbursed ? Math.min(100, Math.round((num(d.repaid_amount) / disbursed) * 100)) : 0;

  // Effet sur l'activité : commandes avant / après le décaissement (même durée de part et d'autre).
  let impact: { before: number; after: number; ordersAfter: number; days: number } | null = null;
  if (d.disbursed_at) {
    const start = new Date(d.disbursed_at).getTime();
    const days = Math.max(1, Math.round((Date.now() - start) / 86400000));
    const valid = orders.filter((o) => o.status !== "cancelled");
    const after = valid.filter((o) => new Date(o.date).getTime() >= start);
    const before = valid.filter((o) => { const t = new Date(o.date).getTime(); return t < start && t >= start - days * 86400000; });
    impact = { before: before.reduce((s, o) => s + num(o.total), 0), after: after.reduce((s, o) => s + num(o.total), 0), ordersAfter: after.length, days };
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {errorBox}

      {/* Étapes */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        {d.status === "refuse" ? <Pill s="refuse" /> : STEPS.map((s, i) => (
          <React.Fragment key={s}>
            <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999,
              background: i < stepIndex ? "#DCF5EC" : i === stepIndex ? (d.status === "suspendu" ? STATUS.suspendu.bg : STATUS[s].bg) : P.surface,
              color: i < stepIndex ? "#044D38" : i === stepIndex ? (d.status === "suspendu" ? STATUS.suspendu.fg : STATUS[s].fg) : P.muted }}>
              {i < stepIndex && <CheckCircle2 size={11} style={{ verticalAlign: -1, marginRight: 3 }} />}
              {i === stepIndex && d.status === "suspendu" ? "Suspendu" : ["Préparation", "Transmis", "Approuvé", "Décaissé", "Remboursé"][i]}
            </span>
            {i < STEPS.length - 1 && <ArrowRight size={11} color={P.muted} />}
          </React.Fragment>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8 }}>
        <Amount title="Demandé" value={d.requested_amount} />
        <Amount title="Accordé" value={d.approved_amount} />
        <Amount title="Décaissé" value={d.disbursed_amount} />
        <Amount title="Remboursé" value={d.repaid_amount} tone="#047857" />
        <Amount title="Reste dû" value={d.amount_due} tone={d.is_late ? "#B42318" : undefined} />
      </div>
      <p style={{ fontSize: 12, color: P.textSub, margin: 0 }}>
        Partenaire : <strong>{d.partner_name || "à choisir"}</strong>
        {d.partner_reference && <> · réf. partenaire <strong>{d.partner_reference}</strong></>}
        {d.disbursed_at && <> · décaissé le {fdate(d.disbursed_at)}</>}
        {d.due_date && <> · échéance <strong style={{ color: d.is_late ? "#B42318" : P.text }}>{fdate(d.due_date)}</strong></>}
        {d.decision_reason && <> · {d.status === "refuse" ? "motif" : "conditions"} : {d.decision_reason}</>}
      </p>

      {/* Suivi après décaissement */}
      {(d.status === "decaisse" || d.status === "suspendu" || d.status === "rembourse") && (
        <div style={{ border: `1px solid ${d.is_late ? "#F5C2B8" : P.warmL}`, background: d.is_late ? "#FEF6F4" : "#F7FBFE", borderRadius: 12, padding: 12 }}>
          <p style={{ fontSize: 12, fontWeight: 800, color: P.text, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 6 }}>
            <Clock size={13} color={P.blueD} /> Suivi du remboursement
            {d.is_late && <span style={{ color: "#B42318", display: "inline-flex", alignItems: "center", gap: 4 }}><AlertTriangle size={12} /> en retard de {d.days_late} j</span>}
          </p>
          <div style={{ height: 8, background: P.surface, borderRadius: 99, overflow: "hidden" }}>
            <div style={{ width: `${repaidPct}%`, height: 8, background: d.is_late ? P.orange : P.green }} />
          </div>
          <p style={{ fontSize: 11, color: P.muted, margin: "6px 0 0" }}>
            {repaidPct} % remboursé ({money(d.repaid_amount)} sur {money(d.disbursed_amount)}).
            {impact && <> Depuis le décaissement ({impact.days} j) : {impact.ordersAfter} commande{impact.ordersAfter > 1 ? "s" : ""}, {money(impact.after)} d’achats
              (contre {money(impact.before)} sur les {impact.days} j précédents).</>}
          </p>
        </div>
      )}

      {/* Étapes possibles */}
      {acts.has("transmit") && (
        <StepForm title="Transmettre au partenaire" busy={busy === "transmit"} icon={<Send size={13} />} action="Transmettre le dossier"
          hint={partner ? `${partner.name} : jusqu’à ${money(partner.max_amount)}, ${partner.monthly_rate} %/mois, ${partner.max_duration_days} j.` : "Choisissez le partenaire financier qui va étudier la demande."}
          onSubmit={() => step("transmit", { partner: f.partner || d.partner, requested_amount: f.requested, comment: f.comment })}>
          <label style={label}>Partenaire
            <Select style={input} value={f.partner || d.partner || ""} onChange={set("partner")}>
              <option value="">Choisir…</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name} (max {money(p.max_amount)})</option>)}
            </Select>
          </label>
          <label style={label}>Montant demandé (FCFA)<input style={input} type="number" min={0} placeholder={String(num(d.requested_amount))} value={f.requested || ""} onChange={set("requested")} /></label>
          <label style={label}>Message au partenaire<input style={input} value={f.comment || ""} onChange={set("comment")} placeholder="Facultatif" /></label>
        </StepForm>
      )}

      {acts.has("approve") && (
        <StepForm title="Retour du partenaire" busy={busy === "decision"} icon={<CheckCircle2 size={13} />} action="Enregistrer l’accord" tone="#047857"
          hint="Le partenaire répond normalement par l’API ; saisissez ici sa réponse s’il l’a envoyée par e-mail ou téléphone."
          onSubmit={() => step("decision", { decision: "approve", approved_amount: f.approved, partner_reference: f.reference, reason: f.reason })}>
          <label style={label}>Montant accordé (FCFA)<input style={input} type="number" min={0} placeholder={String(num(d.requested_amount))} value={f.approved || ""} onChange={set("approved")} /></label>
          <label style={label}>Référence partenaire<input style={input} value={f.reference || ""} onChange={set("reference")} placeholder="Ex : MFI-2026-042" /></label>
          <label style={label}>Motif / conditions<input style={input} value={f.reason || ""} onChange={set("reason")} placeholder="Obligatoire pour un refus" /></label>
        </StepForm>
      )}
      {acts.has("refuse") && (
        <div><button style={btn("#fff", "#B42318", "#F5C2B8")} disabled={!!busy}
          onClick={() => step("decision", { decision: "refuse", reason: f.reason, partner_reference: f.reference })}>
          <XCircle size={13} /> Enregistrer le refus du partenaire (motif ci-dessus)
        </button></div>
      )}

      {acts.has("disburse") && (
        <StepForm title="Décaissement" busy={busy === "disbursement"} icon={<Banknote size={13} />} action="Enregistrer le décaissement" tone="#047857"
          hint={`Fonds versés par le partenaire. Échéance par défaut : date + ${partners.find((p) => p.id === d.partner)?.max_duration_days ?? 30} jours.`}
          onSubmit={() => step("disbursement", { amount: f.amount, date: f.date || today(), reference: f.reference, due_date: f.due })}>
          <label style={label}>Montant (FCFA)<input style={input} type="number" min={0} placeholder={String(num(d.approved_amount))} value={f.amount || ""} onChange={set("amount")} /></label>
          <label style={label}>Date<input style={input} type="date" value={f.date || today()} onChange={set("date")} /></label>
          <label style={label}>Référence du virement<input style={input} value={f.reference || ""} onChange={set("reference")} /></label>
          <label style={label}>Échéance (facultatif)<input style={input} type="date" value={f.due || ""} onChange={set("due")} /></label>
        </StepForm>
      )}

      {acts.has("repay") && (
        <StepForm title="Remboursement reçu" busy={busy === "repayment"} icon={<Wallet size={13} />} action="Enregistrer le remboursement" tone="#047857"
          hint={`Reste dû : ${money(d.amount_due)}. Une même référence n’est comptée qu’une fois.`}
          onSubmit={() => step("repayment", { amount: f.amount || d.amount_due, date: f.date || today(), reference: f.reference })}>
          <label style={label}>Montant (FCFA)<input style={input} type="number" min={0} placeholder={String(num(d.amount_due))} value={f.amount || ""} onChange={set("amount")} /></label>
          <label style={label}>Date<input style={input} type="date" value={f.date || today()} onChange={set("date")} /></label>
          <label style={label}>Référence<input style={input} value={f.reference || ""} onChange={set("reference")} placeholder="Ex : reçu OM, virement…" /></label>
        </StepForm>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {acts.has("suspend") && (
          <button style={btn("#fff", "#7A4F00", "#F3C77A")} disabled={!!busy}
            onClick={() => { const reason = window.prompt("Incident (retard important, litige, fermeture…) :"); if (reason) step("incident", { reason }); }}>
            <PauseCircle size={13} /> Signaler un incident
          </button>
        )}
        {acts.has("resume") && (
          <button style={btn("#fff", "#047857", "#9FD8B5")} disabled={!!busy} onClick={() => step("resume", {})}>
            <PlayCircle size={13} /> Reprendre le suivi normal
          </button>
        )}
        {acts.has("reject") && (
          <button style={btn("#fff", P.muted, P.warmL)} disabled={!!busy}
            onClick={() => { const reason = window.prompt("Motif du classement sans suite :"); if (reason) step("reject", { reason }); }}>
            <Ban size={13} /> Classer sans suite
          </button>
        )}
        <button style={btn("#fff", P.blueD, P.warmL)} disabled={!!busy}
          onClick={() => { const comment = window.prompt("Note interne :"); if (comment) step("note", { comment }); }}>
          <StickyNote size={13} /> Ajouter une note
        </button>
      </div>

      {/* Historique */}
      <div style={{ borderTop: `1px solid ${P.surface}`, paddingTop: 10 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: "0 0 6px" }}>Historique du dossier</p>
        {d.events.length === 0 ? <p style={{ fontSize: 11, color: P.muted, margin: 0 }}>Ouvert le {fdate(d.created_at)}. Aucune étape enregistrée.</p> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {[...d.events].reverse().map((e) => (
              <div key={e.id} style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: 12, color: P.textSub, flexWrap: "wrap" }}>
                <span style={{ width: 82, color: P.muted, fontSize: 11 }}>{fdate(e.occurred_on)}</span>
                <strong style={{ color: P.text }}>{e.kind_label}</strong>
                {e.amount && <span>{money(e.amount)}</span>}
                {e.reference && <span style={{ color: P.muted }}>réf. {e.reference}</span>}
                {e.comment && <span style={{ color: P.muted }}>« {e.comment} »</span>}
                <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, ...(SOURCE_STYLE[e.source] || SOURCE_STYLE.lanfialink), background: (SOURCE_STYLE[e.source] || SOURCE_STYLE.lanfialink).bg, color: (SOURCE_STYLE[e.source] || SOURCE_STYLE.lanfialink).fg }}>
                  {e.source_label}{e.by && e.source !== "partenaire" ? ` · ${e.by}` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
