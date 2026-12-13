"use client";
// LanfiaLink API : exposer le Merchant Graph aux systèmes autorisés des partenaires (doc stratégique §14).
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import { Copy, KeyRound, Plug, Plus, ShieldCheck, ShieldOff } from "lucide-react";
import { API_URL } from "@/lib/config";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, Loading, Modal, MultiSelect, Panel, Table, apiSend, btn, btnGhost, card,
  fmt, fmtDateTime, inputStyle, useApi,
} from "./ui/kit";
import { Select } from "./ui/inputs";

interface ApiClientRow { id: number; name: string; client: number | null; client_name: string | null; key_prefix: string; scopes: string[]; communes: string[]; active: boolean; created_at: string; last_used_at: string | null; calls_30d: number }
const SCOPES = [
  { value: "merchants:read", label: "Fiches marchands" }, { value: "scores:read", label: "LanfiaScore" },
  { value: "availability:read", label: "Disponibilité produits" }, { value: "events:read", label: "Journal d'événements" },
];

export default function ApiIntegrations({ isSuperUser = false }: { isSuperUser?: boolean }) {
  const list = useApi<ApiClientRow[]>(isSuperUser ? "/api-clients/" : null, {}, []);
  const clients = useApi<{ id: number; name: string }[]>("/clients/", {}, []);
  const options = useApi<{ communes: string[] }>("/points-of-vente/filter-options/", {}, { communes: [] });
  const [form, setForm] = useState<{ name: string; client: string; scopes: string[]; communes: string[] } | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    try {
      const r = await apiSend<{ api_key: string }>("post", "/api-clients/", { ...form, client: form?.client || null });
      setNewKey(r.api_key); setForm(null); list.reload();
    } catch (e: any) { setError(e.message); }
  };
  const toggle = async (row: ApiClientRow) => {
    try { await apiSend("patch", `/api-clients/${row.id}/`, { active: !row.active }); list.reload(); } catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <Banner icon={Plug} kicker={navKicker("api")}
        title="Partager vos données de points de vente avec vos logiciels, en toute sécurité"
        text="Accès en lecture par clé secrète, limité par portées et par communes. Seuls les marchands ayant consenti au partage sont exposés ; chaque appel est journalisé."
        actions={isSuperUser && <button style={btn("#fff", C.navy)} onClick={() => setForm({ name: "", client: "", scopes: ["merchants:read"], communes: [] })}><Plus size={13} /> Nouvel accès</button>} />
      <ErrorBox message={error ?? list.error} onClose={() => setError(null)} />

      {isSuperUser ? (
        <Panel icon={KeyRound} title="Accès partenaires">
          {list.loading ? <Loading /> : <Table rows={list.data} empty={<Empty icon={KeyRound} title="Aucun accès créé" />} columns={[
            { key: "name", label: "Système", render: (r) => <span><b>{r.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.client_name ?? "—"}</span></span> },
            { key: "key_prefix", label: "Clé", render: (r) => <span style={{ fontFamily: "monospace", fontSize: 11 }}>lfk_{r.key_prefix}_••••</span> },
            { key: "scopes", label: "Portées", render: (r) => <span className="flex flex-wrap gap-1">{r.scopes.map((s) => <Chip key={s} label={SCOPES.find((x) => x.value === s)?.label ?? s} tone="blue" />)}</span> },
            { key: "communes", label: "Communes", render: (r) => r.communes.join(", ") || "toutes" },
            { key: "calls_30d", label: "Appels 30 j", align: "right", render: (r) => fmt(r.calls_30d) },
            { key: "last_used_at", label: "Dernier appel", render: (r) => fmtDateTime(r.last_used_at) },
            { key: "active", label: "", render: (r) => <button style={{ ...btnGhost, padding: "4px 8px", color: r.active ? C.redTx : C.greenTx }} onClick={() => toggle(r)}>
              {r.active ? <><ShieldOff size={12} /> Révoquer</> : <><ShieldCheck size={12} /> Réactiver</>}</button> },
          ]} />}
        </Panel>
      ) : <div style={{ ...card }}><Empty icon={KeyRound} title="Gestion réservée à l'équipe LanfiaLink" text="Contactez votre administrateur pour obtenir un accès API." /></div>}

      <Panel icon={Plug} title="Documentation rapide">
        <div style={{ fontSize: 12, color: C.sub }} className="space-y-2">
          <div>Authentification : en-tête <code>Authorization: ApiKey &lt;votre clé&gt;</code></div>
          {[["GET", "/partner/v1/merchants/?commune=COCODY&page=1", "Liste paginée (100) des marchands consentants : identité, GPS, potentiel, paiements observés, fraîcheur, LanfiaScore."],
            ["GET", "/partner/v1/merchants/<merchant_id>/", "Fiche d'un marchand ; + journal (events:read) et disponibilité (availability:read)."]].map(([m, path, desc]) => (
            <div key={path} style={{ padding: 10, borderRadius: 10, background: C.surface }}>
              <code style={{ fontWeight: 700 }}>{m} {API_URL}{path}</code>
              <div style={{ marginTop: 4 }}>{desc}</div>
            </div>
          ))}
        </div>
      </Panel>

      {form && (
        <Modal title="Nouvel accès partenaire" onClose={() => setForm(null)}
          footer={<><button style={btnGhost} onClick={() => setForm(null)}>Annuler</button><button style={btn(C.blue)} disabled={!form.name || !form.scopes.length} onClick={create}>Créer la clé</button></>}>
          <div className="grid gap-3">
            <Field label="Nom du système"><input style={inputStyle} placeholder="ex. CRM Distributeur X — production" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Client"><Select style={inputStyle} value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
              <option value="">—</option>{clients.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <Field label="Portées autorisées"><MultiSelect options={SCOPES} value={form.scopes} onChange={(v) => setForm({ ...form, scopes: v })} /></Field>
            <Field label="Communes accessibles" hint="Aucune sélection = toutes les communes."><MultiSelect options={options.data.communes.map((c) => ({ value: c, label: c }))} value={form.communes} onChange={(v) => setForm({ ...form, communes: v })} /></Field>
          </div>
        </Modal>
      )}
      {newKey && (
        <Modal title="Clé créée — copiez-la maintenant" onClose={() => setNewKey(null)} footer={<button style={btn(C.blue)} onClick={() => setNewKey(null)}>J'ai copié la clé</button>}>
          <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>Pour des raisons de sécurité, elle ne sera plus jamais affichée (seule son empreinte est conservée).</div>
          <div className="flex gap-2">
            <code style={{ ...inputStyle, height: "auto", padding: 10, wordBreak: "break-all", fontSize: 12 }}>{newKey}</code>
            <button style={btnGhost} onClick={() => navigator.clipboard?.writeText(newKey)}><Copy size={13} /></button>
          </div>
        </Modal>
      )}
    </div>
  );
}
