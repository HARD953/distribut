"use client";

/*
  Menu « Paramètres » : tout ce qui est enregistré ici l'est côté serveur.
    Mon compte, Sécurité, Notifications & affichage  → /me/, /me/password/, /me/preferences/ (chaque utilisateur)
    Plateforme                                      → /configuration/ (lecture pour tous, modification : SuperU)
    Sauvegarde                                      → /configuration/export/<kind>/ (SuperU)
    À propos                                        → /configuration/about/ (chiffres réels)
  Les réglages de la plateforme sont réellement utilisés : rayon de preuve GPS des visites, fraîcheur des fiches,
  fournisseur de paiement par défaut, délai du crédit boutique, consentement exigé pour l'API partenaires.
*/
import { navKicker } from "./ui/navigation";
import React, { useEffect, useState } from "react";
import {
  Bell, Building2, Camera, CheckCircle2, Database, Download, Info, Lock, Save, Settings, ShieldCheck, User,
} from "lucide-react";
import { useAuth, type User as AuthUser } from "./AuthContext";
import { API_URL } from "@/lib/config";
import { Banner, C, ErrorBox, Field, Loading, Panel, Tabs, apiGet, apiSend, btn, btnGhost, downloadFile, fmt, fmtDateTime, inputStyle, KpiCard } from "./ui/kit";
import { Select } from "./ui/inputs";

type Section = "compte" | "securite" | "preferences" | "plateforme" | "sauvegarde" | "apropos";

interface Preferences {
  notify_email: boolean; notify_sms: boolean; notify_push: boolean;
  alert_stock_out: boolean; alert_low_stock: boolean; alert_late_payment: boolean;
  language: string; date_format: string;
}
interface Platform {
  organization_name: string; support_email: string; support_phone: string;
  default_language: string; timezone: string; currency: string;
  visit_geofence_m: number; freshness_days: number;
  payment_provider: string; credit_term_days: number;
  require_consent_for_sharing: boolean; data_retention_days: number;
  updated_at: string; updated_by_name: string | null; can_edit: boolean; payment_providers: { code: string; label: string }[];
}
interface About {
  version: string; environment: string; database: string; last_migration: string | null; last_migration_at: string | null;
  server_time: string; counts: { users: number; points_of_sale: number; points_of_sale_with_consent: number; orders: number };
}

const SECTIONS: { value: Section; label: string; icon: React.ComponentType<any> }[] = [
  { value: "compte", label: "Mon compte", icon: User },
  { value: "securite", label: "Sécurité", icon: Lock },
  { value: "preferences", label: "Notifications & affichage", icon: Bell },
  { value: "plateforme", label: "Plateforme", icon: Building2 },
  { value: "sauvegarde", label: "Sauvegarde", icon: Database },
  { value: "apropos", label: "À propos", icon: Info },
];

/* ─── Petits éléments communs ─────────────────────────────── */
function Toggle({ checked, onChange, label, hint, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean;
}) {
  return (
    <label className="flex items-start gap-3" style={{ cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.65 : 1 }}>
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        style={{ width: 40, height: 22, borderRadius: 11, border: "none", flexShrink: 0, position: "relative", marginTop: 1,
          background: checked ? C.blue : C.line, cursor: disabled ? "default" : "pointer", transition: "background .15s" }}>
        <span style={{ position: "absolute", top: 3, left: checked ? 21 : 3, width: 16, height: 16, borderRadius: 8,
          background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.2)", transition: "left .15s" }} />
      </button>
      <span>
        <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.text }}>{label}</span>
        {hint && <span style={{ display: "block", fontSize: 11, color: C.muted, marginTop: 2 }}>{hint}</span>}
      </span>
    </label>
  );
}

function SaveBar({ busy, saved, onSave, disabled, note }: {
  busy: boolean; saved: boolean; onSave: () => void; disabled?: boolean; note?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3" style={{ marginTop: 14 }}>
      {note && <span style={{ fontSize: 11, color: C.muted, marginRight: "auto" }}>{note}</span>}
      {saved && <span className="flex items-center gap-1" style={{ fontSize: 12, fontWeight: 700, color: C.green }}>
        <CheckCircle2 size={14} /> Enregistré</span>}
      <button onClick={onSave} disabled={busy || disabled} style={{ ...btn(C.blue), opacity: busy || disabled ? 0.6 : 1 }}>
        <Save size={13} /> {busy ? "Enregistrement…" : "Enregistrer"}
      </button>
    </div>
  );
}

/** Enregistrement avec état « en cours / enregistré / erreur ». */
function useSaver() {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null); setSaved(false);
    try { await fn(); setSaved(true); setTimeout(() => setSaved(false), 2500); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };
  return { busy, saved, error, setError, run };
}

const grid2: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 };

/* ─── Mon compte ──────────────────────────────────────────── */
function AccountSection() {
  const { user, setCurrentUser } = useAuth();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", phone: "", location: "" });
  const s = useSaver();
  const avatar = useSaver();

  useEffect(() => {
    if (!user) return;
    setForm({ first_name: user.first_name || "", last_name: user.last_name || "", email: user.email || "",
      phone: user.profile?.phone || "", location: user.profile?.location || "" });
  }, [user]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = () => s.run(async () => setCurrentUser(await apiSend<AuthUser>("patch", "/me/", form)));
  const upload = (file: File) => avatar.run(async () => {
    const data = new FormData();
    data.append("avatar", file);
    setCurrentUser(await apiSend<AuthUser>("post", "/me/avatar/", data, true));
  });
  const initials = ((user?.first_name?.[0] || "") + (user?.last_name?.[0] || "") || user?.username?.slice(0, 2) || "?").toUpperCase();

  return (
    <div className="flex flex-col gap-4">
      <Panel icon={User} title="Informations du compte">
        <ErrorBox message={s.error} onClose={() => s.setError(null)} />
        <div style={grid2}>
          <Field label="Identifiant"><input style={{ ...inputStyle, background: C.surface }} value={user?.username || ""} readOnly /></Field>
          <Field label="Rôle"><input style={{ ...inputStyle, background: C.surface }} readOnly
            value={user?.is_superuser ? "Administrateur" : user?.profile?.role?.name || "—"} /></Field>
          <Field label="Prénom"><input style={inputStyle} value={form.first_name} onChange={set("first_name")} /></Field>
          <Field label="Nom"><input style={inputStyle} value={form.last_name} onChange={set("last_name")} /></Field>
          <Field label="E-mail"><input style={inputStyle} type="email" value={form.email} onChange={set("email")} /></Field>
          <Field label="Téléphone"><input style={inputStyle} value={form.phone} onChange={set("phone")} placeholder="07 00 00 00 00" /></Field>
          <Field label="Localisation"><input style={inputStyle} value={form.location} onChange={set("location")} placeholder="Abidjan, Cocody" /></Field>
        </div>
        <SaveBar busy={s.busy} saved={s.saved} onSave={save} />
      </Panel>

      <Panel icon={Camera} title="Photo de profil">
        <ErrorBox message={avatar.error} onClose={() => avatar.setError(null)} />
        <div className="flex flex-wrap items-center gap-4">
          <div style={{ width: 72, height: 72, borderRadius: 16, background: C.pale, overflow: "hidden", display: "grid",
            placeItems: "center", color: C.blueD, fontWeight: 800, fontSize: 22, border: `1px solid ${C.lineL}` }}>
            {user?.profile?.avatar
              ? <img src={user.profile.avatar} alt="Photo de profil" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : initials}
          </div>
          <div>
            <label style={{ ...btnGhost, cursor: "pointer" }}>
              <Camera size={13} /> {avatar.busy ? "Envoi…" : "Changer la photo"}
              <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            <p style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>JPEG ou PNG, 3 Mo au plus.</p>
            {avatar.saved && <p style={{ fontSize: 12, fontWeight: 700, color: C.green }}>Photo mise à jour</p>}
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ─── Sécurité ────────────────────────────────────────────── */
function SecuritySection() {
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const s = useSaver();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = () => s.run(async () => {
    await apiSend("post", "/me/password/", form);
    setForm({ current_password: "", new_password: "", confirm_password: "" });
  });
  const ready = form.current_password && form.new_password && form.confirm_password;
  return (
    <Panel icon={Lock} title="Changer le mot de passe">
      <ErrorBox message={s.error} onClose={() => s.setError(null)} />
      <div style={grid2}>
        <Field label="Mot de passe actuel">
          <input style={inputStyle} type="password" autoComplete="current-password" value={form.current_password} onChange={set("current_password")} />
        </Field>
        <Field label="Nouveau mot de passe" hint="8 caractères au moins, pas uniquement des chiffres, différent de votre identifiant.">
          <input style={inputStyle} type="password" autoComplete="new-password" value={form.new_password} onChange={set("new_password")} />
        </Field>
        <Field label="Confirmer le nouveau mot de passe">
          <input style={inputStyle} type="password" autoComplete="new-password" value={form.confirm_password} onChange={set("confirm_password")} />
        </Field>
      </div>
      <SaveBar busy={s.busy} saved={s.saved} onSave={save} disabled={!ready}
        note="Votre session reste ouverte ; les autres appareils devront se reconnecter à l'expiration de leur session." />
    </Panel>
  );
}

/* ─── Notifications & affichage ───────────────────────────── */
function PreferencesSection() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const s = useSaver();
  useEffect(() => { apiGet<Preferences>("/me/preferences/").then(setPrefs).catch((e) => setLoadError(e.message)); }, []);
  if (loadError) return <ErrorBox message={loadError} />;
  if (!prefs) return <Loading />;
  const set = <K extends keyof Preferences>(k: K, v: Preferences[K]) => setPrefs((p) => (p ? { ...p, [k]: v } : p));
  const save = () => s.run(async () => setPrefs(await apiSend<Preferences>("patch", "/me/preferences/", prefs)));
  return (
    <div className="flex flex-col gap-4">
      <ErrorBox message={s.error} onClose={() => s.setError(null)} />
      <div style={grid2}>
        <Panel icon={Bell} title="Canaux de notification">
          <div className="flex flex-col gap-4">
            <Toggle checked={prefs.notify_email} onChange={(v) => set("notify_email", v)} label="E-mail" hint="Récapitulatifs et alertes importantes" />
            <Toggle checked={prefs.notify_sms} onChange={(v) => set("notify_sms", v)} label="SMS" hint="Alertes urgentes uniquement" />
            <Toggle checked={prefs.notify_push} onChange={(v) => set("notify_push", v)} label="Dans le tableau de bord" hint="Cloche en haut de l'écran" />
          </div>
        </Panel>
        <Panel icon={ShieldCheck} title="Alertes métier">
          <div className="flex flex-col gap-4">
            <Toggle checked={prefs.alert_stock_out} onChange={(v) => set("alert_stock_out", v)} label="Ruptures constatées" hint="Relevées lors des visites terrain" />
            <Toggle checked={prefs.alert_low_stock} onChange={(v) => set("alert_low_stock", v)} label="Stock faible" hint="Vendeurs-livreurs et distributeurs" />
            <Toggle checked={prefs.alert_late_payment} onChange={(v) => set("alert_late_payment", v)} label="Retards de remboursement" hint="Crédit boutique et financement de stock" />
          </div>
        </Panel>
      </div>
      <Panel icon={Settings} title="Affichage">
        <div style={grid2}>
          <Field label="Langue">
            <Select style={inputStyle} value={prefs.language} onChange={(e) => set("language", e.target.value)}>
              <option value="fr">Français</option><option value="en">English</option>
            </Select>
          </Field>
          <Field label="Format des dates">
            <Select style={inputStyle} value={prefs.date_format} onChange={(e) => set("date_format", e.target.value)}>
              <option value="dd/mm/yyyy">31/12/2026</option><option value="yyyy-mm-dd">2026-12-31</option>
              <option value="d mmm yyyy">31 déc. 2026</option>
            </Select>
          </Field>
        </div>
        <SaveBar busy={s.busy} saved={s.saved} onSave={save} />
      </Panel>
    </div>
  );
}

/* ─── Plateforme ──────────────────────────────────────────── */
function PlatformSection() {
  const [data, setData] = useState<Platform | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const s = useSaver();
  useEffect(() => { apiGet<Platform>("/configuration/").then(setData).catch((e) => setLoadError(e.message)); }, []);
  if (loadError) return <ErrorBox message={loadError} />;
  if (!data) return <Loading />;
  const ro = !data.can_edit;
  const set = <K extends keyof Platform>(k: K, v: Platform[K]) => setData((d) => (d ? { ...d, [k]: v } : d));
  const num = (k: keyof Platform) => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Number(e.target.value) as any);
  const text = (k: keyof Platform) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(k, e.target.value as any);
  const field = { ...inputStyle, ...(ro ? { background: C.surface } : {}) };
  const save = () => s.run(async () => {
    // Seuls les champs modifiables sont envoyés (les autres sont calculés par le serveur).
    const editable: (keyof Platform)[] = ["organization_name", "support_email", "support_phone", "default_language", "timezone",
      "currency", "visit_geofence_m", "freshness_days", "payment_provider", "credit_term_days", "require_consent_for_sharing",
      "data_retention_days"];
    setData(await apiSend<Platform>("patch", "/configuration/", Object.fromEntries(editable.map((k) => [k, data[k]]))));
  });
  return (
    <div className="flex flex-col gap-4">
      {ro && <div className="rounded-xl p-3" style={{ background: C.pale, color: C.sub, fontSize: 12 }}>
        Lecture seule : ces réglages s&apos;appliquent à toute la plateforme et ne peuvent être modifiés que par l&apos;équipe LanfiaLink.</div>}
      <ErrorBox message={s.error} onClose={() => s.setError(null)} />
      <div style={grid2}>
        <Panel icon={Building2} title="Organisation">
          <div className="flex flex-col gap-3">
            <Field label="Nom affiché"><input style={field} readOnly={ro} value={data.organization_name} onChange={text("organization_name")} /></Field>
            <Field label="E-mail du support"><input style={field} readOnly={ro} type="email" value={data.support_email} onChange={text("support_email")} /></Field>
            <Field label="Téléphone du support"><input style={field} readOnly={ro} value={data.support_phone} onChange={text("support_phone")} /></Field>
          </div>
        </Panel>
        <Panel icon={Settings} title="International">
          <div className="flex flex-col gap-3">
            <Field label="Langue par défaut">
              <Select style={field} disabled={ro} value={data.default_language} onChange={text("default_language")}>
                <option value="fr">Français</option><option value="en">English</option>
              </Select>
            </Field>
            <Field label="Fuseau horaire">
              <Select style={field} disabled={ro} value={data.timezone} onChange={text("timezone")}>
                {["Africa/Abidjan", "Africa/Dakar", "Africa/Bamako", "Africa/Ouagadougou", "Africa/Lome", "Africa/Porto-Novo", "Africa/Niamey"]
                  .map((tz) => <option key={tz} value={tz}>{tz.replace("Africa/", "").replace("_", " ")}</option>)}
              </Select>
            </Field>
            <Field label="Devise">
              <Select style={field} disabled={ro} value={data.currency} onChange={text("currency")}>
                <option value="XOF">Franc CFA (FCFA)</option><option value="EUR">Euro</option><option value="USD">Dollar US</option>
              </Select>
            </Field>
          </div>
        </Panel>
        <Panel icon={ShieldCheck} title="Terrain et qualité des données">
          <div className="flex flex-col gap-3">
            <Field label="Rayon de preuve GPS des visites (mètres)" hint="Une visite plus éloignée de la boutique est enregistrée sans valeur de preuve.">
              <input style={field} readOnly={ro} type="number" min={10} max={1000} value={data.visit_geofence_m} onChange={num("visit_geofence_m")} />
            </Field>
            <Field label="Fraîcheur des fiches (jours)" hint="Au-delà, la fiche est signalée « à re-vérifier » (Fiabilité des fiches, score des points de vente).">
              <input style={field} readOnly={ro} type="number" min={7} max={730} value={data.freshness_days} onChange={num("freshness_days")} />
            </Field>
          </div>
        </Panel>
        <Panel icon={Database} title="Paiement et crédit">
          <div className="flex flex-col gap-3">
            <Field label="Partenaire de paiement par défaut" hint="Seuls les partenaires raccordés à la plateforme sont proposés.">
              <Select style={field} disabled={ro} value={data.payment_provider} onChange={text("payment_provider")}>
                {data.payment_providers.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
              </Select>
            </Field>
            <Field label="Délai de remboursement du crédit boutique (jours)" hint="Proposé à l'ouverture d'une ligne de crédit.">
              <input style={field} readOnly={ro} type="number" min={7} max={180} value={data.credit_term_days} onChange={num("credit_term_days")} />
            </Field>
          </div>
        </Panel>
        <Panel icon={Lock} title="Confidentialité">
          <div className="flex flex-col gap-4">
            <Toggle disabled={ro} checked={data.require_consent_for_sharing} onChange={(v) => set("require_consent_for_sharing", v)}
              label="Exiger l'accord du commerçant" hint="L'API partenaires n'expose que les boutiques ayant donné leur accord." />
            <Field label="Conservation des journaux (jours)">
              <input style={field} readOnly={ro} type="number" min={90} max={3650} value={data.data_retention_days} onChange={num("data_retention_days")} />
            </Field>
          </div>
        </Panel>
      </div>
      {!ro && <SaveBar busy={s.busy} saved={s.saved} onSave={save}
        note={`Dernière modification : ${fmtDateTime(data.updated_at)}${data.updated_by_name ? ` par ${data.updated_by_name}` : ""}`} />}
    </div>
  );
}

/* ─── Sauvegarde ──────────────────────────────────────────── */
function BackupSection() {
  const { user } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const exports = [
    { kind: "points-de-vente", label: "Points de vente", text: "Identité, localisation, statut, accord de partage, dernière vérification" },
    { kind: "commandes", label: "Commandes", text: "Numéro, date, point de vente, statut, montant" },
    { kind: "utilisateurs", label: "Utilisateurs", text: "Identifiant, nom, e-mail, rôle, dernière connexion" },
  ];
  const run = async (kind: string) => {
    setBusy(kind); setError(null);
    try { await downloadFile(`/configuration/export/${kind}/`, `lanfialink-${kind}.csv`); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };
  return (
    <Panel icon={Database} title="Exports de sauvegarde (CSV)">
      <p style={{ fontSize: 12, color: C.muted, marginBottom: 12 }}>
        Fichiers lisibles dans Excel (séparateur « ; »). La sauvegarde complète de la base reste faite côté serveur.
      </p>
      {!user?.is_superuser && <p style={{ fontSize: 12, color: C.amberTx, background: C.amberBg, borderRadius: 10, padding: 10, marginBottom: 12 }}>
        Exports réservés à l&apos;équipe LanfiaLink.</p>}
      <ErrorBox message={error} onClose={() => setError(null)} />
      <div className="flex flex-col">
        {exports.map((x, i) => (
          <div key={x.kind} className="flex flex-wrap items-center justify-between gap-3"
            style={{ padding: "12px 0", borderTop: i ? `1px solid ${C.lineL}` : "none" }}>
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{x.label}</p>
              <p style={{ fontSize: 11, color: C.muted }}>{x.text}</p>
            </div>
            <button style={{ ...btnGhost, opacity: user?.is_superuser ? 1 : 0.5 }} disabled={!user?.is_superuser || !!busy}
              onClick={() => run(x.kind)}>
              <Download size={13} /> {busy === x.kind ? "Préparation…" : "Exporter"}
            </button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ─── À propos ────────────────────────────────────────────── */
function AboutSection() {
  const [data, setData] = useState<About | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { apiGet<About>("/configuration/about/").then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const rows: [string, React.ReactNode][] = [
    ["Version", data.version], ["Environnement", data.environment], ["Base de données", data.database],
    ["Dernière mise à jour du schéma", data.last_migration ? `${data.last_migration} (${fmtDateTime(data.last_migration_at)})` : "—"],
    ["Heure du serveur", fmtDateTime(data.server_time)], ["API", API_URL],
  ];
  return (
    <div className="flex flex-col gap-4">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        {[["Utilisateurs actifs", data.counts.users], ["Points de vente", data.counts.points_of_sale],
          ["Avec accord de partage", data.counts.points_of_sale_with_consent], ["Commandes", data.counts.orders]].map(([l, v]) => (
          <KpiCard key={l as string} label={l as string} value={fmt(v as number)} />
        ))}
      </div>
      <Panel icon={Info} title="Installation">
        <div className="flex flex-col">
          {rows.map(([k, v], i) => (
            <div key={k} className="flex flex-wrap justify-between gap-2" style={{ padding: "9px 0", borderTop: i ? `1px solid ${C.lineL}` : "none", fontSize: 13 }}>
              <span style={{ color: C.muted }}>{k}</span><span style={{ color: C.text, fontWeight: 600 }}>{v}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export default function ParametresManagement() {
  const [section, setSection] = useState<Section>("compte");
  return (
    <div className="flex flex-col gap-4">
      <Banner icon={Settings} kicker={navKicker("parametres")} title="Votre compte et les réglages de la plateforme"
        text="Profil, mot de passe et préférences pour vous ; règles communes (preuve GPS, fraîcheur des données, paiement, confidentialité) pour toute la plateforme." />
      <Tabs value={section} onChange={setSection} items={SECTIONS.map((x) => ({ value: x.value, label: x.label, icon: x.icon }))} />
      {section === "compte" && <AccountSection />}
      {section === "securite" && <SecuritySection />}
      {section === "preferences" && <PreferencesSection />}
      {section === "plateforme" && <PlatformSection />}
      {section === "sauvegarde" && <BackupSection />}
      {section === "apropos" && <AboutSection />}
    </div>
  );
}
