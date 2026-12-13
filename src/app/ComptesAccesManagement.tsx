"use client";
/**
 * Administration › Comptes & accès : le seul endroit où l'on crée un compte de connexion, quel qu'il soit
 * (équipe dashboard, distributeur, commercial, boutique, pushcart), avec son rôle, ses rattachements et
 * les applications qui lui sont ouvertes. Rôles & droits, et journal des connexions / déconnexions.
 * Les fiches (établissements, distributeurs, PDV) se gèrent dans leurs menus, sans compte.
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import { useRights } from "./ui/rights";
import {
  Ban, CheckCircle2, History, KeyRound, LayoutDashboard, Lock, Pencil, Plus, Search, Shield, Smartphone, Store,
  UserCog, Users,
} from "lucide-react";
import {
  Banner, C, Chip, ErrorBox, Field, KpiCard, Loading, Modal, MultiSelect, Panel, Table, Tabs, apiSend, btn, btnGhost, fmt,
  fmtDateTime, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { RIGHTS_GROUPS } from "./ui/navigation";
import { Select } from "./ui/inputs";

/* ─── Types ─────────────────────────────────────────────── */
type Kind = "equipe" | "dashboard" | "distributeur" | "commercial" | "boutique" | "pushcart";
interface Account {
  id: number; username: string; first_name: string; last_name: string; full_name: string; email: string; phone: string;
  is_active: boolean; last_login: string | null; date_joined: string; kind: Kind;
  role: { id: number; name: string } | null; establishments: { id: number; name: string }[];
  points_of_sale: { id: number; name: string; nature: string; type: string; merchant_id: string }[];
  commercial: { id: number; distributor_id: number; distributor: string; zones: string[]; status: string } | null;
  access_dashboard: boolean; access_terrain: boolean; access_commerce: boolean;
}
interface Options {
  roles: { id: number; name: string; description: string; menus: string[] }[];
  establishments: { id: number; name: string; offer: string }[];
  distributors: { id: number; name: string; nature: string; establishment_id: number | null; commune: string }[];
  points_of_sale: { id: number; name: string; type: string; commune: string; merchant_id: string }[];
}
interface AccessEvent {
  id: number; at: string; username: string; full_name: string; app: string; app_label: string; event: string;
  event_label: string; ip: string | null; user_agent: string;
}

/* ─── Libellés ──────────────────────────────────────────── */
const KINDS: Record<Kind, { label: string; tone: Tone; hint: string }> = {
  equipe: { label: "Équipe LanfiaLink", tone: "violet", hint: "Accès complet" },
  dashboard: { label: "Utilisateur dashboard", tone: "blue", hint: "Gestionnaire, superviseur, analyste… selon son rôle" },
  distributeur: { label: "Distributeur", tone: "blue", hint: "Compte d'un distributeur principal ou secondaire" },
  commercial: { label: "Vendeur-livreur", tone: "green", hint: "Vend sur le terrain le stock d'un distributeur" },
  boutique: { label: "Point de vente", tone: "amber", hint: "Boutique qui commande via l'app Commerce" },
  pushcart: { label: "Pushcart", tone: "amber", hint: "Pushcart qui commande via l'app Commerce" },
};
const CREATABLE: Kind[] = ["dashboard", "distributeur", "commercial", "boutique", "pushcart"];
const APPS = [
  { key: "access_dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
  { key: "access_terrain" as const, label: "App Terrain", icon: Smartphone },
  { key: "access_commerce" as const, label: "App Commerce", icon: Store },
];
const DEFAULT_APPS: Record<Kind, [boolean, boolean, boolean]> = {
  equipe: [true, true, true], dashboard: [true, false, false], distributeur: [true, false, true],
  commercial: [false, true, true], boutique: [false, false, true], pushcart: [false, false, true],
};
/** Droits de menu, groupés comme le menu du dashboard. */
// Modules de droits : nommés et groupés comme le menu (ui/navigation.ts)
export const MENU_GROUPS = RIGHTS_GROUPS;
const MENU_LABEL = Object.fromEntries(MENU_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])));

/* ─── Formulaire de compte ──────────────────────────────── */
interface Draft {
  kind: Kind; username: string; password: string; first_name: string; last_name: string; email: string; phone: string;
  role: string; establishments: number[]; points_of_sale: number[]; distributor: string; zones: string;
  access_dashboard: boolean; access_terrain: boolean; access_commerce: boolean;
}
const draftFrom = (a?: Account): Draft => a ? {
  kind: a.kind === "equipe" ? "dashboard" : a.kind, username: a.username, password: "", first_name: a.first_name,
  last_name: a.last_name, email: a.email, phone: a.phone, role: a.role ? String(a.role.id) : "",
  establishments: a.establishments.map((e) => e.id), points_of_sale: a.points_of_sale.map((p) => p.id),
  distributor: a.commercial ? String(a.commercial.distributor_id) : "", zones: a.commercial?.zones.join(", ") ?? "",
  access_dashboard: a.access_dashboard, access_terrain: a.access_terrain, access_commerce: a.access_commerce,
} : {
  kind: "dashboard", username: "", password: "", first_name: "", last_name: "", email: "", phone: "", role: "",
  establishments: [], points_of_sale: [], distributor: "", zones: "",
  access_dashboard: true, access_terrain: false, access_commerce: false,
};

function AccountModal({ account, options, onClose, onSaved }: {
  account?: Account; options: Options; onClose: () => void; onSaved: () => void;
}) {
  const [d, setD] = useState<Draft>(draftFrom(account));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [posSearch, setPosSearch] = useState("");
  const geo = useApi<{ communes: string[] } | null>("/points-of-vente/filter-options/", {}, null);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setKind = (kind: Kind) => {
    const [dash, terrain, commerce] = DEFAULT_APPS[kind];
    set({ kind, access_dashboard: dash, access_terrain: terrain, access_commerce: commerce, points_of_sale: [] });
  };
  const role = options.roles.find((r) => String(r.id) === d.role);
  const shops = useMemo(() => options.points_of_sale.filter((p) => (d.kind === "pushcart") === (p.type === "pushcart"))
    .filter((p) => !posSearch || `${p.name} ${p.merchant_id} ${p.commune}`.toLowerCase().includes(posSearch.toLowerCase())),
  [options.points_of_sale, d.kind, posSearch]);
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const save = async () => {
    setBusy(true); setError(null);
    const body: Record<string, any> = {
      first_name: d.first_name, last_name: d.last_name, email: d.email, phone: d.phone, role: d.role ? Number(d.role) : null,
      establishments: d.establishments, access_dashboard: d.access_dashboard, access_terrain: d.access_terrain,
      access_commerce: d.access_commerce,
      points_of_sale: ["distributeur", "boutique", "pushcart"].includes(d.kind) ? d.points_of_sale : [],
      commercial: d.kind === "commercial" ? { distributor: Number(d.distributor), phone: d.phone,
        zones: d.zones.split(",").map((z) => z.trim()).filter(Boolean) } : null,
    };
    try {
      if (account) await apiSend("patch", `/accounts/${account.id}/`, body);
      else await apiSend("post", "/accounts/", { ...body, username: d.username, password: d.password });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={account ? `Modifier le compte ${account.username}` : "Nouveau compte"} onClose={onClose} width={760} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy} onClick={save}><CheckCircle2 size={13} /> {account ? "Enregistrer" : "Créer le compte"}</button>
    </>}>
      <div className="space-y-4">
        <ErrorBox message={error} onClose={() => setError(null)} />
        {!account && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.sub, marginBottom: 6 }}>Type de compte</div>
            <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
              {CREATABLE.map((k) => (
                <button key={k} onClick={() => setKind(k)} style={{ textAlign: "left", padding: 10, borderRadius: 10, cursor: "pointer",
                  border: `2px solid ${d.kind === k ? C.blue : C.lineL}`, background: d.kind === k ? C.pale : "#fff", fontFamily: "inherit" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{KINDS[k].label}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{KINDS[k].hint}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          {!account && <Field label="Identifiant de connexion *"><input style={inputStyle} value={d.username} onChange={(e) => set({ username: e.target.value.trim() })} autoComplete="off" /></Field>}
          {!account && <Field label="Mot de passe initial *" hint="8 caractères au moins ; à changer à la première connexion">
            <input style={inputStyle} type="password" value={d.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" /></Field>}
          <Field label="Prénom"><input style={inputStyle} value={d.first_name} onChange={(e) => set({ first_name: e.target.value })} /></Field>
          <Field label="Nom"><input style={inputStyle} value={d.last_name} onChange={(e) => set({ last_name: e.target.value })} /></Field>
          <Field label="Email"><input style={inputStyle} type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field label={d.kind === "commercial" ? "Téléphone *" : "Téléphone"}><input style={inputStyle} value={d.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        </div>

        <Panel icon={Shield} title="Rôle et applications">
          <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <Field label="Rôle (menus du dashboard)" hint={role ? role.menus.map((m) => MENU_LABEL[m] ?? m).join(", ") || "Aucun menu" : "Sans rôle : aucun menu du dashboard"}>
              <Select style={inputStyle} value={d.role} onChange={(e) => set({ role: e.target.value })}>
                <option value="">Aucun rôle</option>{options.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: C.sub, marginBottom: 6 }}>Applications ouvertes</div>
              <div className="flex flex-wrap gap-2">
                {APPS.map(({ key, label, icon: Icon }) => (
                  <label key={key} className="flex items-center gap-1.5" style={{ fontSize: 12, padding: "6px 10px", borderRadius: 8, cursor: "pointer",
                    border: `1px solid ${d[key] ? C.blue : C.line}`, background: d[key] ? C.pale : "#fff" }}>
                    <input type="checkbox" checked={d[key]} onChange={(e) => set({ [key]: e.target.checked } as Partial<Draft>)} />
                    <Icon size={13} /> {label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </Panel>

        <Panel icon={Users} title="Rattachements">
          <div className="space-y-3">
            <Field label="Établissement(s)">
              {options.establishments.length ? (
                <MultiSelect placeholder="Aucun" options={options.establishments.map((e) => ({ value: String(e.id), label: e.name }))}
                  value={d.establishments.map(String)} onChange={(v) => set({ establishments: v.map(Number) })} />
              ) : <span style={{ fontSize: 11, color: C.muted }}>Aucun établissement accessible.</span>}
            </Field>
            {d.kind === "distributeur" && (
              <Field label="Distributeur(s) gérés par ce compte">
                <MultiSelect placeholder="Aucun" value={d.points_of_sale.map(String)} onChange={(v) => set({ points_of_sale: v.map(Number) })}
                  options={options.distributors.map((p) => ({ value: String(p.id),
                    label: `${p.name} (${p.nature === "distributeur_principal" ? "principal" : "secondaire"})` }))} />
              </Field>
            )}
            {d.kind === "commercial" && (
              <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <Field label="Distributeur dont il vend le stock *">
                  <Select style={inputStyle} value={d.distributor} onChange={(e) => set({ distributor: e.target.value })}>
                    <option value="">Choisir…</option>
                    {options.distributors.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.nature === "distributeur_principal" ? "principal" : "secondaire"})</option>)}
                  </Select>
                </Field>
                <Field label="Communes couvertes">
                  <MultiSelect placeholder="Aucune commune" value={d.zones.split(",").map((z) => z.trim()).filter(Boolean)}
                    onChange={(v) => set({ zones: v.join(", ") })}
                    options={Array.from(new Set([...(geo.data?.communes ?? []), ...d.zones.split(",").map((z) => z.trim()).filter(Boolean)]))
                      .sort().map((c) => ({ value: c, label: c }))} />
                </Field>
              </div>
            )}
            {(d.kind === "boutique" || d.kind === "pushcart") && (
              <Field label={d.kind === "pushcart" ? "Pushcart(s) de ce compte" : "Point(s) de vente de ce compte"}>
                <div className="flex items-center gap-2" style={{ marginBottom: 6 }}>
                  <Search size={13} style={{ color: C.muted }} />
                  <input style={inputStyle} placeholder="Nom, Merchant ID, commune" value={posSearch} onChange={(e) => setPosSearch(e.target.value)} />
                </div>
                <div style={{ maxHeight: 180, overflowY: "auto", border: `1px solid ${C.lineL}`, borderRadius: 8 }}>
                  {shops.slice(0, 200).map((p) => (
                    <label key={p.id} className="flex items-center gap-2" style={{ padding: "6px 10px", fontSize: 12, borderBottom: `0.5px solid ${C.surface}`, cursor: "pointer" }}>
                      <input type="checkbox" checked={d.points_of_sale.includes(p.id)} onChange={() => set({ points_of_sale: toggle(d.points_of_sale, p.id) })} />
                      <b>{p.name}</b> <span style={{ color: C.muted }}>{p.merchant_id} · {p.commune}</span>
                    </label>
                  ))}
                  {!shops.length && <div style={{ fontSize: 11, color: C.muted, padding: 10 }}>Aucun résultat dans votre périmètre.</div>}
                </div>
              </Field>
            )}
          </div>
        </Panel>
      </div>
    </Modal>
  );
}

function PasswordModal({ account, onClose }: { account: Account; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const save = async () => {
    try { await apiSend("post", `/accounts/${account.id}/password/`, { password }); setDone(true); } catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title={`Nouveau mot de passe · ${account.username}`} onClose={onClose} width={420} footer={done
      ? <button style={btn(C.blue)} onClick={onClose}>Fermer</button>
      : <><button style={btnGhost} onClick={onClose}>Annuler</button><button style={btn(C.blue)} onClick={save}><KeyRound size={13} /> Définir</button></>}>
      {done ? <div style={{ fontSize: 13, color: C.greenTx }}>Mot de passe mis à jour. Communiquez-le à l'utilisateur par un canal sûr.</div> : (
        <div className="space-y-3"><ErrorBox message={error} />
          <Field label="Nouveau mot de passe" hint="8 caractères au moins, pas uniquement des chiffres">
            <input style={inputStyle} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </Field>
        </div>)}
    </Modal>
  );
}

/* ─── Onglets ───────────────────────────────────────────── */
function Comptes() {
  const can = useRights("utilisateur");
  const [filters, setFilters] = useState({ search: "", kind: "", app: "", status: "" });
  const params = useMemo(() => Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), [filters]);
  const accounts = useApi<Account[]>("/accounts/", params, []);
  const options = useApi<Options | null>("/accounts/options/", {}, null);
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [password, setPassword] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);
  const all = useApi<Account[]>("/accounts/", {}, []);
  const stats = useMemo(() => ({
    total: all.data.length, suspended: all.data.filter((a) => !a.is_active).length,
    mobile: all.data.filter((a) => a.access_terrain || a.access_commerce).length,
    never: all.data.filter((a) => !a.last_login).length,
  }), [all.data]);

  const toggleActive = async (a: Account) => {
    if (a.is_active && !window.confirm(`Suspendre ${a.username} ? Il ne pourra plus se connecter, sur aucune application.`)) return;
    try { await apiSend("patch", `/accounts/${a.id}/`, { is_active: !a.is_active }); accounts.reload(); all.reload(); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <KpiCard icon={Users} label="Comptes" value={fmt(stats.total)} tone="blue" />
        <KpiCard icon={Smartphone} label="Avec accès mobile" value={fmt(stats.mobile)} tone="green" />
        <KpiCard icon={Ban} label="Suspendus" value={fmt(stats.suspended)} tone="red" />
        <KpiCard icon={History} label="Jamais connectés" value={fmt(stats.never)} tone="amber" />
      </div>
      <ErrorBox message={error || accounts.error} onClose={() => setError(null)} />
      <Panel icon={UserCog} title="Comptes de connexion" subtitle="Dashboard, app Terrain et app Commerce"
        right={can("create") ? <button style={btn(C.blue)} onClick={() => setEditing("new")} disabled={!options.data}><Plus size={13} /> Nouveau compte</button> : undefined}>
        <div className="grid gap-2" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr", marginBottom: 12 }}>
          <input style={inputStyle} placeholder="Rechercher : nom, identifiant, email" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
          <Select style={inputStyle} value={filters.kind} onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value }))}>
            <option value="">Tous les types</option>{(Object.keys(KINDS) as Kind[]).map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}
          </Select>
          <Select style={inputStyle} value={filters.app} onChange={(e) => setFilters((f) => ({ ...f, app: e.target.value }))}>
            <option value="">Toutes les applications</option><option value="dashboard">Dashboard</option><option value="terrain">App Terrain</option><option value="commerce">App Commerce</option>
          </Select>
          <Select style={inputStyle} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Actifs et suspendus</option><option value="active">Actifs</option><option value="suspended">Suspendus</option>
          </Select>
        </div>
        {accounts.loading && !accounts.data.length ? <Loading /> : (
          <Table rows={accounts.data} columns={[
            { key: "name", label: "Compte", render: (a) => <span><b>{a.full_name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{a.username}{a.email ? ` · ${a.email}` : ""}</span></span> },
            { key: "kind", label: "Type", render: (a) => <Chip label={KINDS[a.kind].label} tone={KINDS[a.kind].tone} /> },
            { key: "role", label: "Rôle", render: (a) => a.role?.name ?? <span style={{ color: C.muted }}>—</span> },
            { key: "links", label: "Rattachement", render: (a) => <span style={{ fontSize: 11 }}>
              {[...a.establishments.map((e) => e.name), ...a.points_of_sale.map((p) => p.name),
                ...(a.commercial ? [`vend pour ${a.commercial.distributor}`] : [])].join(" · ") || "—"}</span> },
            { key: "apps", label: "Applications", render: (a) => <div className="flex gap-1">{APPS.map(({ key, label }) => a[key]
              ? <Chip key={key} label={label} tone="blue" /> : null)}</div> },
            { key: "last", label: "Dernière connexion", render: (a) => a.last_login ? fmtDateTime(a.last_login) : <span style={{ color: C.muted }}>jamais</span> },
            { key: "status", label: "Statut", render: (a) => <Chip label={a.is_active ? "Actif" : "Suspendu"} tone={a.is_active ? "green" : "red"} /> },
            { key: "actions", label: "", render: (a) => a.kind === "equipe" || !can("update") ? null : (
              <div className="flex gap-1">
                <button style={{ ...btnGhost, padding: "5px 8px" }} title="Modifier" onClick={() => setEditing(a)}><Pencil size={12} /></button>
                <button style={{ ...btnGhost, padding: "5px 8px" }} title="Nouveau mot de passe" onClick={() => setPassword(a)}><KeyRound size={12} /></button>
                <button style={{ ...btnGhost, padding: "5px 8px", color: a.is_active ? C.red : C.green }} title={a.is_active ? "Suspendre" : "Réactiver"}
                  onClick={() => toggleActive(a)}>{a.is_active ? <Lock size={12} /> : <CheckCircle2 size={12} />}</button>
              </div>) },
          ]} />
        )}
      </Panel>
      {editing && options.data && <AccountModal account={editing === "new" ? undefined : editing} options={options.data}
        onClose={() => setEditing(null)} onSaved={() => { setEditing(null); accounts.reload(); all.reload(); }} />}
      {password && <PasswordModal account={password} onClose={() => setPassword(null)} />}
    </div>
  );
}

interface Role { id: number; name: string; description: string | null; users: number; [menu: string]: any }

/** Actions par module, en plus de « Voir » (droit de menu). Non réglé = permis (comportement historique). */
const ACTIONS = [
  { key: "create", label: "Créer", short: "C" }, { key: "update", label: "Modifier", short: "M" },
  { key: "delete", label: "Supprimer", short: "S" }, { key: "export", label: "Exporter / imprimer", short: "E" },
] as const;
const actionOn = (role: Role, module: string, action: string) => {
  const set = role.rights?.[module];
  return set ? Boolean(set[action]) : true;
};

function Roles({ isSuperUser }: { isSuperUser: boolean }) {
  const roles = useApi<Role[]>("/roles/", {}, []);
  const [editing, setEditing] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!editing) return;
    try {
      const modules = MENU_GROUPS.flatMap((g) => g.items.map((i) => i.key));
      const body = { name: editing.name, description: editing.description ?? "",
        ...Object.fromEntries(modules.map((m) => [m, Boolean(editing[m])])),
        rights: Object.fromEntries(modules.filter((m) => editing[m]).map((m) => [m,
          Object.fromEntries(ACTIONS.map((a) => [a.key, actionOn(editing, m, a.key)]))])) };
      if (editing.id) await apiSend("patch", `/roles/${editing.id}/`, body); else await apiSend("post", "/roles/", body);
      setEditing(null); roles.reload();
    } catch (e: any) { setError(e.message); }
  };
  return (
    <div className="space-y-4">
      <ErrorBox message={error || roles.error} onClose={() => setError(null)} />
      <Panel icon={Shield} title="Rôles & droits" subtitle="Un rôle ouvre des menus du dashboard ; les données restent limitées au périmètre du compte (établissement, offre)."
        right={isSuperUser ? <button style={btn(C.blue)} onClick={() => setEditing({ id: 0, name: "", description: "", users: 0 })}><Plus size={13} /> Nouveau rôle</button> : undefined}>
        {roles.loading && !roles.data.length ? <Loading /> : (
          <Table rows={roles.data} columns={[
            { key: "name", label: "Rôle", render: (r) => <span><b>{r.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.description}</span></span> },
            { key: "users", label: "Comptes", align: "right" },
            { key: "menus", label: "Modules et actions", render: (r) => <span style={{ fontSize: 11 }}>
              {MENU_GROUPS.flatMap((g) => g.items).filter((i) => r[i.key]).map((i) => {
                const acts = ACTIONS.filter((a) => actionOn(r, i.key, a.key)).map((a) => a.short);
                return `${i.label}${acts.length ? ` (${acts.join("")})` : " (lecture)"}`;
              }).join(", ") || "—"}</span> },
            { key: "actions", label: "", render: (r) => isSuperUser ? <button style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => setEditing({ ...r })}><Pencil size={12} /></button> : null },
          ]} />
        )}
      </Panel>
      {editing && (
        <Modal title={editing.id ? `Rôle ${editing.name}` : "Nouveau rôle"} onClose={() => setEditing(null)} width={720} footer={<>
          <button style={btnGhost} onClick={() => setEditing(null)}>Annuler</button>
          <button style={btn(C.blue)} onClick={save}><CheckCircle2 size={13} /> Enregistrer</button>
        </>}>
          <div className="space-y-3">
            <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 2fr" }}>
              <Field label="Nom"><input style={inputStyle} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="Description"><input style={inputStyle} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            </div>
            <div style={{ fontSize: 11, color: C.muted }}>
              « Voir » ouvre le menu (lecture, filtrée par le périmètre du compte). Les autres colonnes autorisent les actions dans ce module.
            </div>
            <div style={{ overflowX: "auto", border: `1px solid ${C.lineL}`, borderRadius: 10 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: C.pale }}>
                    <th style={{ textAlign: "left", padding: "8px 10px" }}>Module</th>
                    <th style={{ padding: 8 }}>Voir</th>
                    {ACTIONS.map((a) => <th key={a.key} style={{ padding: 8 }}>{a.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {MENU_GROUPS.map((g) => (
                    <React.Fragment key={g.title}>
                      <tr><td colSpan={2 + ACTIONS.length} style={{ padding: "8px 10px 4px", fontSize: 10, fontWeight: 700, color: C.blue, textTransform: "uppercase" }}>{g.title}</td></tr>
                      {g.items.map((i) => {
                        const on = Boolean(editing[i.key]);
                        return (
                          <tr key={i.key} style={{ borderTop: `0.5px solid ${C.surface}` }}>
                            <td style={{ padding: "6px 10px" }}>{i.label}</td>
                            <td style={{ textAlign: "center" }}>
                              <input type="checkbox" aria-label={`Voir ${i.label}`} checked={on}
                                onChange={(e) => setEditing({ ...editing, [i.key]: e.target.checked })} />
                            </td>
                            {ACTIONS.map((a) => (
                              <td key={a.key} style={{ textAlign: "center" }}>
                                <input type="checkbox" aria-label={`${a.label} ${i.label}`} disabled={!on} checked={on && actionOn(editing, i.key, a.key)}
                                  onChange={(e) => setEditing({ ...editing, rights: { ...(editing.rights ?? {}),
                                    [i.key]: { ...Object.fromEntries(ACTIONS.map((x) => [x.key, actionOn(editing, i.key, x.key)])), [a.key]: e.target.checked } } })} />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

const EVENT_TONE: Record<string, Tone> = { connexion: "green", deconnexion: "grey", echec: "red", refus: "amber" };

function Journal() {
  const [filters, setFilters] = useState({ search: "", app: "", event: "", start: "", end: "" });
  const params = useMemo(() => Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), [filters]);
  const events = useApi<AccessEvent[]>("/accounts/events/", params, []);
  const counts = useMemo(() => ({
    connexion: events.data.filter((e) => e.event === "connexion").length,
    echec: events.data.filter((e) => e.event === "echec").length,
    refus: events.data.filter((e) => e.event === "refus").length,
  }), [events.data]);
  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <KpiCard icon={CheckCircle2} label="Connexions" value={fmt(counts.connexion)} tone="green" />
        <KpiCard icon={Ban} label="Échecs (mauvais mot de passe)" value={fmt(counts.echec)} tone="red" />
        <KpiCard icon={Lock} label="Refus (application non ouverte)" value={fmt(counts.refus)} tone="amber" />
      </div>
      <Panel icon={History} title="Journal des connexions et déconnexions" subtitle="Dashboard, app Terrain et app Commerce — 1 000 derniers événements">
        <div className="grid gap-2" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr", marginBottom: 12 }}>
          <input style={inputStyle} placeholder="Identifiant" value={filters.search} onChange={set("search")} />
          <Select style={inputStyle} value={filters.app} onChange={set("app")}>
            <option value="">Toutes les applications</option><option value="dashboard">Dashboard</option><option value="terrain">App Terrain</option><option value="commerce">App Commerce</option>
          </Select>
          <Select style={inputStyle} value={filters.event} onChange={set("event")}>
            <option value="">Tous les événements</option><option value="connexion">Connexion</option><option value="deconnexion">Déconnexion</option>
            <option value="echec">Échec</option><option value="refus">Refus</option>
          </Select>
          <input type="date" style={inputStyle} value={filters.start} onChange={set("start")} aria-label="Du" />
          <input type="date" style={inputStyle} value={filters.end} onChange={set("end")} aria-label="Au" />
        </div>
        {events.loading && !events.data.length ? <Loading /> : (
          <Table rows={events.data} columns={[
            { key: "at", label: "Date", render: (e) => fmtDateTime(e.at) },
            { key: "who", label: "Compte", render: (e) => <span><b>{e.full_name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{e.username}</span></span> },
            { key: "app", label: "Application", render: (e) => e.app_label },
            { key: "event", label: "Événement", render: (e) => <Chip label={e.event_label} tone={EVENT_TONE[e.event] ?? "grey"} /> },
            { key: "ip", label: "Adresse IP", render: (e) => e.ip ?? "—" },
            { key: "ua", label: "Appareil", render: (e) => <span style={{ fontSize: 10, color: C.muted }}>{e.user_agent.slice(0, 70)}</span> },
          ]} />
        )}
      </Panel>
    </div>
  );
}

export default function ComptesAccesManagement({ isSuperUser = false }: { isSuperUser?: boolean }) {
  const [tab, setTab] = useState<"comptes" | "roles" | "journal">("comptes");
  return (
    <div className="space-y-4">
      <Banner icon={UserCog} kicker={navKicker("comptes")} title="Comptes & accès"
        text="Créez ici tous les comptes de connexion — dashboard, app Terrain, app Commerce — et contrôlez leurs droits. Les fiches (établissements, distributeurs, points de vente) se gèrent dans leurs propres menus." />
      <Tabs value={tab} onChange={setTab} items={[
        { value: "comptes", label: "Comptes", icon: Users },
        { value: "roles", label: "Rôles & droits", icon: Shield },
        { value: "journal", label: "Journal des connexions", icon: History },
      ]} />
      {tab === "comptes" && <Comptes />}
      {tab === "roles" && <Roles isSuperUser={isSuperUser} />}
      {tab === "journal" && <Journal />}
    </div>
  );
}
