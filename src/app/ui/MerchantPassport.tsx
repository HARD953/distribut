"use client";
// Passeport marchand : tout ce que LanfiaLink sait d'un point de vente, au même endroit.
import React, { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck, Clock, Fingerprint, Gauge, History, Loader2, MapPin, Package, ShieldCheck, Wallet, X,
} from "lucide-react";
import { C, Chip, Pager, Tone, apiGet, apiSend, card, daysAgo, fmt, fmtCFA, fmtDate, fmtDateTime, freshnessTone } from "./kit";
import { OperatorLogo } from "./OperatorLogo";

interface ScoreLine { key: string; label: string; weight: number; points: number; detail: string; has_data: boolean }
interface Passport {
  merchant_id: string;
  identity: { id: number; name: string; owner: string; phone: string; type: string; status: string; nature: string; anciennete_annees: number };
  pushcart?: { type: string; base: string; etat_branding: string; purchases: number; purchases_amount: string } | null;
  geography: { commune: string; quartier: string; address: string; latitude: number | null; longitude: number | null; gps_valid: boolean; classe_quartier: string };
  capacity: { facade_metres: number; visibilite: number; accessibilite: number; affluence: number; score_terrain: number; potentiel: string;
    eligibilites: { branding: boolean; activation: boolean; exclusivite: boolean } };
  payments_observed: Record<string, boolean | number>;
  branding: { brander: boolean; marque: string | null };
  availability: { product: string; status: string; status_label: string; price: string | null; checked_at: string }[];
  flows: { orders: number; gmv: string; gmv_90d: string; last_order: string | null; payments_success: number; visits_90d: number; missions: number };
  score: null | { score: number; grade: string; breakdown: ScoreLine[]; data_sufficiency: number; computed_at: string };
  quality: { last_verified_at: string | null; freshness: string; is_fresh: boolean; source: string | null; confidence: number;
    fiche_complete: boolean; collected_by: string | null };
  consent: { data_sharing: boolean; date: string | null };
}
interface MerchantEvent { id: number; type: string; type_label: string; summary: string; source: string; actor_name: string | null; occurred_at: string; hash: string }
interface EventPage { count: number; page: number; page_size: number; types: { value: string; label: string; count: number }[]; results: MerchantEvent[] }
const JOURNAL_PAGE = 20;

/** Serveur pas encore à jour (liste simple au lieu d'une page) : on pagine et on compte les types ici. */
function pageOf(all: MerchantEvent[], page: number, type: string): EventPage {
  const types = new Map<string, { value: string; label: string; count: number }>();
  all.forEach((e) => { const t = types.get(e.type) ?? { value: e.type, label: e.type_label, count: 0 }; t.count += 1; types.set(e.type, t); });
  const rows = type ? all.filter((e) => e.type === type) : all;
  return { count: rows.length, page, page_size: JOURNAL_PAGE, types: [...types.values()],
    results: rows.slice((page - 1) * JOURNAL_PAGE, page * JOURNAL_PAGE) };
}

const EVENT_TONE: Record<string, Tone> = {
  recensement: "blue", mise_a_jour: "grey", visite: "green", disponibilite: "violet", commande: "blue",
  paiement: "green", activation: "violet", litige: "red", financement: "amber", conformite: "amber", doublon: "red", consentement: "grey",
};
const AVAIL_TONE: Record<string, Tone> = { disponible: "green", rupture: "red", non_reference: "amber" };
const GRADE_TONE: Record<string, Tone> = { A: "green", B: "blue", C: "amber", D: "red" };

function Section({ icon: Icon, title, children }: { icon: React.ComponentType<any>; title: string; children: React.ReactNode }) {
  return (
    <div style={{ ...card, padding: 14 }}>
      <div className="flex items-center gap-2 mb-3" style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
        <Icon size={13} style={{ color: C.blue }} /> {title}
      </div>
      {children}
    </div>
  );
}
const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex justify-between gap-3" style={{ fontSize: 12, padding: "3px 0" }}>
    <span style={{ color: C.muted }}>{label}</span><span style={{ color: C.text, fontWeight: 600, textAlign: "right" }}>{value}</span>
  </div>
);

export default function MerchantPassport({ merchantId, onClose }: { merchantId: string; onClose: () => void }) {
  const [data, setData] = useState<Passport | null>(null);
  // Journal paginé côté serveur (20 par page), filtrable par type d'événement
  const [journal, setJournal] = useState<EventPage | null>(null);
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState("");
  const total = journal?.types?.reduce((n, t) => n + t.count, 0) ?? 0;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiGet<Passport>(`/merchants/${merchantId}/`));
    } catch (err: any) { setError(err.message); }
  }, [merchantId]);
  const loadJournal = useCallback(async () => {
    try {
      const r = await apiGet<EventPage | MerchantEvent[]>(`/merchants/${merchantId}/events/`, { page, page_size: JOURNAL_PAGE, ...(eventType ? { type: eventType } : {}) });
      setJournal(Array.isArray(r) ? pageOf(r, page, eventType) : r);
    } catch (err: any) { setError(err.message); }
  }, [merchantId, page, eventType]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadJournal(); }, [loadJournal]);

  const toggleConsent = async () => {
    if (!data) return;
    setSaving(true);
    try {
      await apiSend("post", `/merchants/${merchantId}/consent/`, { granted: !data.consent.data_sharing });
      await load(); await loadJournal();
    } catch (err: any) { setError(err.message); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(10,30,46,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 720, height: "100%", background: C.surface,
        overflowY: "auto", padding: 16 }} className="space-y-3">
        <div className="flex items-start justify-between gap-3 rounded-2xl p-4" style={{ background: C.navy }}>
          <div>
            <div className="flex items-center gap-2" style={{ color: C.blueL, fontSize: 11, fontWeight: 700 }}>
              <Fingerprint size={13} /> {merchantId}
            </div>
            <div style={{ color: "#fff", fontSize: 18, fontWeight: 800, marginTop: 2 }}>{data?.identity.name ?? "…"}</div>
            {data && <div style={{ color: "rgba(200,230,248,0.85)", fontSize: 12 }}>
              {data.identity.type} · {data.geography.quartier || "—"}, {data.geography.commune} · {data.identity.owner}
            </div>}
            {data?.pushcart && <div style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, marginTop: 2 }}>
              {[data.pushcart.type, data.pushcart.base && `base : ${data.pushcart.base}`,
                data.pushcart.etat_branding && `branding ${data.pushcart.etat_branding.toLowerCase()}`,
                `${data.pushcart.purchases} achat(s) commerciaux · ${fmtCFA(data.pushcart.purchases_amount)}`].filter(Boolean).join(" · ")}
            </div>}
          </div>
          <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff" }}>
            <X size={18} />
          </button>
        </div>

        {error && <div style={{ ...card, padding: 12, color: C.redTx, background: C.redBg, fontSize: 12 }}>{error}</div>}
        {!data && !error && <div className="flex items-center gap-2 p-6" style={{ color: C.muted, fontSize: 13 }}><Loader2 size={15} className="animate-spin" /> Chargement du passeport…</div>}

        {data && (
          <>
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
              {[
                ["LanfiaScore", data.score ? `${data.score.score}/100` : "—", data.score ? <Chip label={`Classe ${data.score.grade}`} tone={GRADE_TONE[data.score.grade]} /> : "non calculé"],
                ["Score terrain", `${data.capacity.score_terrain}/100`, data.capacity.potentiel],
                ["Commandes", fmt(data.flows.orders), fmtCFA(data.flows.gmv)],
                ["Fraîcheur", daysAgo(data.quality.last_verified_at), <Chip key="f" label={`confiance ${data.quality.confidence}`} tone={freshnessTone(data.quality.last_verified_at)} />],
              ].map(([label, value, sub], i) => (
                <div key={i} style={{ ...card, padding: 12 }}>
                  <div style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>{label}</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: C.text }}>{value}</div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{sub}</div>
                </div>
              ))}
            </div>

            {data.score && (
              <Section icon={Gauge} title={`LanfiaScore — données réelles sur ${data.score.data_sufficiency} % des dimensions`}>
                {data.score.breakdown.map((l) => (
                  <div key={l.key} style={{ padding: "6px 0" }}>
                    <div className="flex justify-between" style={{ fontSize: 12 }}>
                      <span style={{ fontWeight: 600, color: C.text }}>{l.label} <span style={{ color: C.muted, fontWeight: 400 }}>({l.weight} pts)</span></span>
                      <span style={{ fontWeight: 700 }}>{l.points}</span>
                    </div>
                    <div style={{ height: 6, background: C.surface, borderRadius: 3, margin: "4px 0" }}>
                      <div style={{ width: `${(100 * l.points) / l.weight}%`, height: "100%", borderRadius: 3, background: l.has_data ? C.blue : C.grey }} />
                    </div>
                    <div style={{ fontSize: 11, color: C.muted }}>{l.detail}{!l.has_data && " · valeur neutre faute de données"}</div>
                  </div>
                ))}
                <div style={{ fontSize: 10, color: C.muted, marginTop: 6 }}>
                  Score de capacité commerciale, pas un score de crédit : tout usage financier doit être validé avec un partenaire.
                </div>
              </Section>
            )}

            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
              <Section icon={MapPin} title="Localisation et capacité">
                <Row label="Adresse" value={data.geography.address || "—"} />
                <Row label="GPS" value={data.geography.gps_valid ? <Chip label="valide" tone="green" /> : <Chip label="à vérifier" tone="red" />} />
                <Row label="Classe du quartier" value={data.geography.classe_quartier} />
                <Row label="Façade / visibilité" value={`${data.capacity.facade_metres} m · ${data.capacity.visibilite}/100`} />
                <Row label="Accessibilité / affluence" value={`${data.capacity.accessibilite} · ${data.capacity.affluence}`} />
                <Row label="Éligibilités" value={Object.entries(data.capacity.eligibilites).filter(([, v]) => v).map(([k]) => k).join(", ") || "aucune"} />
                <Row label="Branding" value={data.branding.brander ? `oui (${data.branding.marque || "?"})` : "non"} />
              </Section>
              <Section icon={Wallet} title="Flux commerciaux et financiers">
                <Row label="GMV 90 jours" value={fmtCFA(data.flows.gmv_90d)} />
                <Row label="Dernière commande" value={fmtDate(data.flows.last_order)} />
                <Row label="Paiements réussis" value={fmt(data.flows.payments_success)} />
                <Row label="Visites (90 j)" value={fmt(data.flows.visits_90d)} />
                <Row label="Missions d'activation" value={fmt(data.flows.missions)} />
                <Row label="Paiements observés" value={(["orange", "mtn", "moov", "wave"] as const).some((k) => data.payments_observed[k])
                  ? <span style={{ display: "inline-flex", gap: 4 }}>{(["orange", "mtn", "moov", "wave"] as const).filter((k) => data.payments_observed[k]).map((k) => <OperatorLogo key={k} op={k} size={18} />)}</span>
                  : "aucun"} />
              </Section>
            </div>

            <Section icon={Package} title="Disponibilité des produits suivis (dernier constat)">
              {data.availability.length === 0 ? <div style={{ fontSize: 12, color: C.muted }}>Aucun contrôle de disponibilité.</div> :
                data.availability.map((a, i) => (
                  <div key={i} className="flex items-center justify-between" style={{ fontSize: 12, padding: "4px 0" }}>
                    <span>{a.product}</span>
                    <span className="flex items-center gap-2">
                      {a.price && <span style={{ color: C.muted }}>{fmtCFA(a.price)}</span>}
                      <Chip label={a.status_label} tone={AVAIL_TONE[a.status]} />
                      <span style={{ color: C.muted, fontSize: 11 }}>{fmtDate(a.checked_at)}</span>
                    </span>
                  </div>
                ))}
            </Section>

            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
              <Section icon={BadgeCheck} title="Qualité de la fiche">
                <Row label="Dernière vérification" value={`${fmtDateTime(data.quality.last_verified_at)} (${data.quality.freshness})`} />
                <Row label="Source" value={data.quality.source ?? "—"} />
                <Row label="Fiche complète" value={data.quality.fiche_complete ? "oui" : "non"} />
                <Row label="Collectée par" value={data.quality.collected_by ?? "—"} />
              </Section>
              <Section icon={ShieldCheck} title="Consentement au partage">
                <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>
                  {data.consent.data_sharing
                    ? `Le commerçant a accepté le partage avec les partenaires (${fmtDate(data.consent.date)}).`
                    : "Pas de consentement : la fiche n'est jamais exposée aux partenaires (API)."}
                </div>
                <button onClick={toggleConsent} disabled={saving} style={{ fontSize: 12, fontWeight: 600, padding: "7px 12px", borderRadius: 10,
                  cursor: "pointer", border: `1px solid ${C.line}`, background: "#fff", color: C.sub }}>
                  {saving ? "…" : data.consent.data_sharing ? "Retirer le consentement" : "Enregistrer le consentement"}
                </button>
              </Section>
            </div>

            <Section icon={History} title={`Journal du marchand (${fmt(total)} événement${total > 1 ? "s" : ""}, chaînés et non modifiables)`}>
              {journal && (journal.types?.length ?? 0) > 1 && (
                <div className="flex flex-wrap gap-1.5" style={{ marginBottom: 10 }}>
                  {[{ value: "", label: "Tous", count: total }, ...journal.types].map((t) => (
                    <button key={t.value} onClick={() => { setEventType(t.value); setPage(1); }}
                      style={{ fontSize: 11, fontWeight: 600, padding: "3px 9px", borderRadius: 99, cursor: "pointer", fontFamily: "inherit",
                        border: `1px solid ${eventType === t.value ? C.blue : C.line}`, background: eventType === t.value ? C.blue : "#fff",
                        color: eventType === t.value ? "#fff" : C.sub }}>
                      {t.label} ({t.count})
                    </button>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {!journal && <span style={{ fontSize: 12, color: C.muted }}>Chargement…</span>}
                {journal && !journal.results?.length && <span style={{ fontSize: 12, color: C.muted }}>Aucun événement.</span>}
                {journal?.results?.map((e) => (
                  <div key={e.id} className="flex gap-3" style={{ fontSize: 12 }}>
                    <Clock size={12} style={{ color: C.muted, marginTop: 3, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div className="flex flex-wrap items-center gap-2">
                        <Chip label={e.type_label} tone={EVENT_TONE[e.type] ?? "grey"} />
                        <span style={{ color: C.text }}>{e.summary}</span>
                      </div>
                      <div style={{ color: C.muted, fontSize: 10, marginTop: 2 }}>
                        {fmtDateTime(e.occurred_at)} · {e.actor_name ?? "système"} · {e.source} · #{e.hash.slice(0, 10)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {journal && journal.count > JOURNAL_PAGE && (
                <div style={{ marginTop: 10 }}><Pager bare page={page} count={journal.count} size={JOURNAL_PAGE} onPage={setPage} /></div>
              )}
            </Section>
          </>
        )}
      </div>
    </div>
  );
}
