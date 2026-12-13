"use client";
// Établissements : entreprises clientes (offre réseau souscrite, distributeurs) et leurs mandats (Proof of Value, contrats).
// Les comptes de connexion se créent dans « Comptes & accès », jamais ici.
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import { Briefcase, Building2, Download, FileSignature, Flag, ImageUp, Plus, Target, Trash2, TrendingUp, Wallet } from "lucide-react";
import {
  Banner, Bar, C, Chip, Empty, ErrorBox, Field, Kpi, Loading, Modal, MultiSelect, Panel, Table, Tabs, Tone,
  apiSend, btn, btnGhost, card, fmt, fmtCFA, fmtDate, inputStyle, pct, useApi,
} from "./ui/kit";
import { Select } from "./ui/inputs";
import { apiService } from "./ApiService";
import { MEDIA_URL } from "@/lib/config";

interface Client { id: number; name: string; type: string; type_label: string; status: string; status_label: string; contact_name: string; contact_role: string; contact_phone: string; contact_email: string; notes: string; brands: string[]; mandates_count: number; sector?: string; brands_text?: string; headquarters?: string; pitch_angle?: string; priority?: string; offer?: string; offer_label?: string; address?: string; principals_count?: number; secondaries_count?: number; accounts_count?: number; brand_logo?: string | null }
interface Mandate { id: number; client: number; client_name: string; name: string; offer: string; offer_label: string; kind: string; kind_label: string; status: string; status_label: string; communes: string[]; target_pos: number; start_date: string; end_date: string | null; budget: string; recurring_monthly: string; objectives: string; cobranding: boolean }
interface Progress { recensed: number; qualified: number; target_pos: number; target_rate: number | null; visited: number; visits_with_proof: number; visits: number; availability_checks: number; gps_valid_rate: number | null; elapsed_rate: number; branding_eligible: number }

const OFFERS = [
  ["white_space", "Lanfia White Space", "Détecter les zones et PDV non exploités"], ["target", "Lanfia Target", "Sélectionner les meilleurs PDV"],
  ["activate", "Lanfia Activate", "Déployer et contrôler une opération terrain"], ["route", "Lanfia Route", "Prioriser prospection et tournées"],
  ["market_entry", "Lanfia Market Entry", "Décider où lancer une marque"], ["availability", "Lanfia Disponibilité", "Mesurer la présence réelle des produits"],
  ["merchant_intelligence", "Lanfia Merchant Intelligence", "Accéder à des marchands réels et qualifiés"],
  ["proof", "Lanfia Proof", "Auditer l'exécution terrain"], ["compliance", "Lanfia Compliance", "Autorisations et taxes de branding"], ["data", "Lanfia Data", "Base qualifiée et cartographie"],
];
const MANDATE_TONE: Record<string, Tone> = { cadrage: "grey", en_cours: "blue", livre: "violet", converti: "green", perdu: "red" };
const CLIENT_TONE: Record<string, Tone> = { prospect: "grey", pov: "amber", client: "green", perdu: "red" };
type Tab = "mandats" | "clients" | "offres";
const NETWORK_OFFERS = [
  { value: "", label: "Aucune (mandats uniquement)" },
  { value: "reseau", label: "Réseau — distributeurs, stock, commerciaux" },
  { value: "reseau_marche", label: "Réseau + Marché — base des points de vente" },
  { value: "complet", label: "Complet — + pushcarts et commandes via l'app" },
];
const OFFER_TONE: Record<string, Tone> = { reseau: "blue", reseau_marche: "violet", complet: "green" };

export default function ClientsManagement({ isSuperUser = false }: { isSuperUser?: boolean }) {
  const [tab, setTab] = useState<Tab>("clients");
  const clients = useApi<Client[]>("/clients/", {}, []);
  const mandates = useApi<Mandate[]>("/mandates/", {}, []);
  const [editClient, setEditClient] = useState<Partial<Client> | null>(null);
  const [clientFilter, setClientFilter] = useState("");
  const [scriptFor, setScriptFor] = useState<Partial<Client> | null>(null);
  const [editMandate, setEditMandate] = useState<Partial<Mandate> | null>(null);
  const [openMandate, setOpenMandate] = useState<Mandate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const options = useApi<{ communes: string[] }>("/points-of-vente/filter-options/", {}, { communes: [] });

  const mrr = mandates.data.filter((m) => m.status === "converti").reduce((s, m) => s + Number(m.recurring_monthly), 0);
  const pov = mandates.data.filter((m) => m.kind === "pov");
  const conversion = pov.filter((m) => ["converti", "perdu"].includes(m.status));
  const saveClient = async () => {
    try { await apiSend(editClient?.id ? "patch" : "post", editClient?.id ? `/clients/${editClient.id}/` : "/clients/", editClient); setEditClient(null); clients.reload(); }
    catch (e: any) { setError(e.message); }
  };
  const saveMandate = async () => {
    try { await apiSend(editMandate?.id ? "patch" : "post", editMandate?.id ? `/mandates/${editMandate.id}/` : "/mandates/", editMandate); setEditMandate(null); mandates.reload(); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <Banner icon={Briefcase} kicker={navKicker("clients")}
        title="Les entreprises clientes : leur offre, leur réseau, leurs mandats"
        text="L'offre réseau décide de ce que l'établissement peut faire de la base terrain (distributeurs seuls, + points de vente, + pushcarts et commandes via l'app). Les comptes de connexion se créent dans « Comptes & accès »."
        actions={<Tabs<Tab> value={tab} onChange={setTab} items={[
          { value: "clients", label: "Établissements", icon: Building2, count: clients.data.length },
          { value: "mandats", label: "Mandats", icon: FileSignature, count: mandates.data.length },
          { value: "offres", label: "Catalogue d'offres", icon: Target },
        ]} />} />
      <ErrorBox message={error ?? clients.error ?? mandates.error} onClose={() => setError(null)} />

      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Kpi icon={FileSignature} label="Mandats en cours" value={fmt(mandates.data.filter((m) => m.status === "en_cours").length)} tone="blue" />
        <Kpi icon={Flag} label="Proof of Value" value={fmt(pov.length)} sub={conversion.length ? `conversion ${Math.round(100 * conversion.filter((m) => m.status === "converti").length / conversion.length)} %` : "aucun clôturé"} tone="amber" />
        <Kpi icon={Wallet} label="MRR contrats" value={fmtCFA(mrr)} sub={`ARR ${fmtCFA(mrr * 12)}`} tone="green" />
        <Kpi icon={TrendingUp} label="Budget mandats" value={fmtCFA(mandates.data.reduce((s, m) => s + Number(m.budget), 0))} tone="violet" />
      </div>

      {tab === "mandats" && (
        <Panel icon={FileSignature} title="Mandats et Proof of Value" right={isSuperUser && <button style={btn(C.blue)} disabled={!clients.data.length}
          onClick={() => setEditMandate({ kind: "pov", status: "cadrage", offer: "availability", communes: [], target_pos: 500, cobranding: true, start_date: new Date().toISOString().slice(0, 10) })}><Plus size={13} /> Mandat</button>}>
          {mandates.loading ? <Loading /> : <Table rows={mandates.data} onRowClick={setOpenMandate}
            empty={<Empty icon={FileSignature} title="Aucun mandat" text="Un Proof of Value : 1 à 3 communes, 30 à 45 jours, 500 à 1 000 PDV, KPI fixés avant la collecte." />} columns={[
              { key: "name", label: "Mandat", render: (m) => <span><b>{m.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{m.client_name}</span></span> },
              { key: "offer_label", label: "Offre" },
              { key: "kind_label", label: "Type" },
              { key: "communes", label: "Périmètre", render: (m) => m.communes.join(", ") || "—" },
              { key: "period", label: "Période", render: (m) => `${fmtDate(m.start_date)} → ${fmtDate(m.end_date)}` },
              { key: "status", label: "Statut", render: (m) => <Chip label={m.status_label} tone={MANDATE_TONE[m.status]} /> },
            ]} />}
        </Panel>
      )}

      {tab === "clients" && (
        <Panel icon={Building2} title="Établissements et prospects" right={<div className="flex gap-2">
          <Select style={{ ...inputStyle, width: 170 }} value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
            <option value="">Tous</option><option value="prospect">Prospects</option><option value="pov">Proof of Value</option><option value="client">Clients actifs</option><option value="perdu">Perdus</option>
          </Select>
          <button style={btnGhost} onClick={() => setScriptFor({})}>Script d'approche</button>
          {isSuperUser && <button style={btn(C.blue)} onClick={() => setEditClient({ type: "distributeur", status: "client", offer: "reseau" })}><Plus size={13} /> Établissement</button>}
        </div>}>
          {clients.loading ? <Loading /> : <Table rows={clients.data.filter((c) => !clientFilter || c.status === clientFilter)} onRowClick={(c) => isSuperUser ? setEditClient(c) : setScriptFor(c)} columns={[
            { key: "name", label: "Établissement", render: (c) => <span><b>{c.name}</b>{c.priority === "haute" && <> <Chip label="priorité haute" tone="red" /></>}<br /><span style={{ fontSize: 10, color: C.muted }}>{c.sector || c.type_label}{c.brands_text ? ` · ${c.brands_text}` : ""}</span></span> },
            { key: "offer", label: "Offre réseau", render: (c) => c.offer ? <Chip label={(c.offer_label ?? "").split(" — ")[0]} tone={OFFER_TONE[c.offer] ?? "grey"} /> : <span style={{ fontSize: 11, color: C.muted }}>—</span> },
            { key: "network", label: "Distributeurs", render: (c) => c.offer ? <span style={{ fontSize: 11 }}>{c.principals_count ?? 0} principal(aux) · {c.secondaries_count ?? 0} secondaire(s)</span> : "—" },
            { key: "accounts_count", label: "Comptes", align: "right" },
            { key: "status", label: "Statut", render: (c) => <Chip label={c.status_label} tone={CLIENT_TONE[c.status]} /> },
            { key: "contact", label: "Contact", render: (c) => <span>{c.contact_name || "—"}<br /><span style={{ fontSize: 10, color: C.muted }}>{c.contact_role} {c.contact_phone}</span></span> },
            { key: "brands", label: "Marques", render: (c) => c.brands.join(", ") || "—" },
            { key: "mandates_count", label: "Mandats", align: "right" },
            { key: "script", label: "", render: (c) => <button style={{ ...btnGhost, padding: "3px 8px" }} onClick={(e) => { e.stopPropagation(); setScriptFor(c); }}>Approche</button> },
          ]} />}
        </Panel>
      )}
      {scriptFor && <ApproachScript client={scriptFor} onClose={() => setScriptFor(null)} />}

      {tab === "offres" && (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          {OFFERS.map(([key, name, promise]) => {
            const active = mandates.data.filter((m) => m.offer === key && ["en_cours", "converti"].includes(m.status)).length;
            return (
              <div key={key} style={{ ...card, padding: 14 }}>
                <div className="flex items-center justify-between"><b style={{ fontSize: 13 }}>{name}</b>{active > 0 && <Chip label={`${active} actif(s)`} tone="green" />}</div>
                <div style={{ fontSize: 12, color: C.sub, marginTop: 6 }}>{promise}</div>
              </div>
            );
          })}
        </div>
      )}

      {openMandate && <MandateDetail mandate={openMandate} onClose={() => setOpenMandate(null)}
        onEdit={isSuperUser ? () => { setEditMandate(openMandate); setOpenMandate(null); } : undefined} />}

      {editClient && (
        <Modal title={editClient.id ? "Modifier l'établissement" : "Nouvel établissement"} onClose={() => setEditClient(null)}
          footer={<><button style={btnGhost} onClick={() => setEditClient(null)}>Annuler</button><button style={btn(C.blue)} onClick={saveClient}>Enregistrer</button></>}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Raison sociale"><input style={inputStyle} value={editClient.name ?? ""} onChange={(e) => setEditClient({ ...editClient, name: e.target.value })} /></Field>
            <Field label="Offre réseau souscrite" hint="Ouvre les distributeurs, la base PDV, les pushcarts et les commandes via l'app">
              <Select style={inputStyle} value={editClient.offer ?? ""} onChange={(e) => setEditClient({ ...editClient, offer: e.target.value })}>
                {NETWORK_OFFERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select></Field>
            <Field label="Adresse"><input style={inputStyle} value={editClient.address ?? ""} onChange={(e) => setEditClient({ ...editClient, address: e.target.value })} /></Field>
            <Field label="Type"><Select style={inputStyle} value={editClient.type} onChange={(e) => setEditClient({ ...editClient, type: e.target.value })}>
              <option value="fabricant">Fabricant / marque</option><option value="distributeur">Distributeur</option><option value="importateur">Importateur</option>
              <option value="fintech">Fintech / PSP</option><option value="banque">Banque / microfinance</option><option value="agence">Agence trade marketing</option><option value="autre">Autre</option>
            </Select></Field>
            <Field label="Statut"><Select style={inputStyle} value={editClient.status} onChange={(e) => setEditClient({ ...editClient, status: e.target.value })}>
              <option value="prospect">Prospect</option><option value="pov">Proof of Value</option><option value="client">Client actif</option><option value="perdu">Perdu</option>
            </Select></Field>
            <Field label="Contact"><input style={inputStyle} value={editClient.contact_name ?? ""} onChange={(e) => setEditClient({ ...editClient, contact_name: e.target.value })} /></Field>
            <Field label="Fonction"><input style={inputStyle} placeholder="Direction commerciale, trade marketing…" value={editClient.contact_role ?? ""} onChange={(e) => setEditClient({ ...editClient, contact_role: e.target.value })} /></Field>
            <Field label="Téléphone"><input style={inputStyle} value={editClient.contact_phone ?? ""} onChange={(e) => setEditClient({ ...editClient, contact_phone: e.target.value })} /></Field>
            <Field label="E-mail"><input style={inputStyle} value={editClient.contact_email ?? ""} onChange={(e) => setEditClient({ ...editClient, contact_email: e.target.value })} /></Field>
          </div>
          <div className="grid gap-3 md:grid-cols-2 mt-3">
            <Field label="Secteur"><input style={inputStyle} value={editClient.sector ?? ""} onChange={(e) => setEditClient({ ...editClient, sector: e.target.value })} /></Field>
            <Field label="Marques phares"><input style={inputStyle} value={editClient.brands_text ?? ""} onChange={(e) => setEditClient({ ...editClient, brands_text: e.target.value })} /></Field>
            <Field label="Siège"><input style={inputStyle} value={editClient.headquarters ?? ""} onChange={(e) => setEditClient({ ...editClient, headquarters: e.target.value })} /></Field>
            <Field label="Priorité"><Select style={inputStyle} value={editClient.priority ?? ""} onChange={(e) => setEditClient({ ...editClient, priority: e.target.value })}>
              <option value="">—</option><option value="haute">Haute</option><option value="moyenne">Moyenne</option><option value="basse">Basse</option></Select></Field>
          </div>
          <div className="mt-3"><Field label="Angle d'accroche spécifique"><textarea style={{ ...inputStyle, height: 60, padding: 10 }} value={editClient.pitch_angle ?? ""} onChange={(e) => setEditClient({ ...editClient, pitch_angle: e.target.value })} /></Field></div>
          {editClient.id && <BrandLogo client={editClient}
            onChange={(logo) => { setEditClient((c) => c && { ...c, brand_logo: logo }); clients.reload(); }} onError={setError} />}
          <div className="mt-3"><Field label="Notes (enjeux, objections…)"><textarea style={{ ...inputStyle, height: 80, padding: 10 }} value={editClient.notes ?? ""} onChange={(e) => setEditClient({ ...editClient, notes: e.target.value })} /></Field></div>
        </Modal>
      )}

      {editMandate && (
        <Modal title={editMandate.id ? "Modifier le mandat" : "Nouveau mandat"} width={680} onClose={() => setEditMandate(null)}
          footer={<><button style={btnGhost} onClick={() => setEditMandate(null)}>Annuler</button><button style={btn(C.blue)} onClick={saveMandate}>Enregistrer</button></>}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Client"><Select style={inputStyle} value={editMandate.client ?? ""} onChange={(e) => setEditMandate({ ...editMandate, client: Number(e.target.value) })}>
              <option value="">Choisir…</option>{clients.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <Field label="Nom du mandat"><input style={inputStyle} value={editMandate.name ?? ""} onChange={(e) => setEditMandate({ ...editMandate, name: e.target.value })} /></Field>
            <Field label="Offre"><Select style={inputStyle} value={editMandate.offer} onChange={(e) => setEditMandate({ ...editMandate, offer: e.target.value })}>
              {OFFERS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Select></Field>
            <Field label="Type"><Select style={inputStyle} value={editMandate.kind} onChange={(e) => setEditMandate({ ...editMandate, kind: e.target.value })}>
              <option value="pov">Proof of Value</option><option value="contrat">Contrat récurrent</option><option value="projet">Projet ponctuel</option></Select></Field>
            <Field label="Statut"><Select style={inputStyle} value={editMandate.status} onChange={(e) => setEditMandate({ ...editMandate, status: e.target.value })}>
              <option value="cadrage">Cadrage</option><option value="en_cours">En cours</option><option value="livre">Livré</option><option value="converti">Converti en contrat</option><option value="perdu">Non converti</option></Select></Field>
            <Field label="PDV qualifiés visés"><input type="number" style={inputStyle} value={editMandate.target_pos ?? 0} onChange={(e) => setEditMandate({ ...editMandate, target_pos: Number(e.target.value) })} /></Field>
            <Field label="Début"><input type="date" style={inputStyle} value={editMandate.start_date ?? ""} onChange={(e) => setEditMandate({ ...editMandate, start_date: e.target.value })} /></Field>
            <Field label="Fin"><input type="date" style={inputStyle} value={editMandate.end_date ?? ""} onChange={(e) => setEditMandate({ ...editMandate, end_date: e.target.value || null })} /></Field>
            <Field label="Budget (FCFA)"><input type="number" style={inputStyle} value={editMandate.budget ?? ""} onChange={(e) => setEditMandate({ ...editMandate, budget: e.target.value })} /></Field>
            <Field label="Revenu mensuel si converti (FCFA)"><input type="number" style={inputStyle} value={editMandate.recurring_monthly ?? ""} onChange={(e) => setEditMandate({ ...editMandate, recurring_monthly: e.target.value })} /></Field>
          </div>
          <div className="mt-3 grid gap-3">
            <Field label="Périmètre (communes)"><MultiSelect options={options.data.communes.map((c) => ({ value: c, label: c }))} value={editMandate.communes ?? []} onChange={(v) => setEditMandate({ ...editMandate, communes: v })} /></Field>
            <Field label="Enjeux et KPI convenus avant la collecte"><textarea style={{ ...inputStyle, height: 80, padding: 10 }} value={editMandate.objectives ?? ""} onChange={(e) => setEditMandate({ ...editMandate, objectives: e.target.value })} /></Field>
            <label className="flex items-center gap-2" style={{ fontSize: 12 }}><input type="checkbox" checked={!!editMandate.cobranding} onChange={(e) => setEditMandate({ ...editMandate, cobranding: e.target.checked })} />
              Mission sous identité MARQUE × LANFIALINK (lettre de mission, badges)</label>
          </div>
        </Modal>
      )}
    </div>
  );
}

function MandateDetail({ mandate, onClose, onEdit }: { mandate: Mandate; onClose: () => void; onEdit?: () => void }) {
  const progress = useApi<Progress | null>(`/mandates/${mandate.id}/progress/`, {}, null);
  const p = progress.data;
  return (
    <Modal title={`${mandate.client_name} — ${mandate.name}`} width={720} onClose={onClose}
      footer={<>{onEdit && <button style={btnGhost} onClick={onEdit}>Modifier</button>}<button style={btn(C.blue)} onClick={onClose}>Fermer</button></>}>
      <div className="flex flex-wrap gap-2 mb-3">
        <Chip label={mandate.offer_label} tone="blue" /><Chip label={mandate.kind_label} tone="violet" /><Chip label={mandate.status_label} tone={MANDATE_TONE[mandate.status]} />
        {mandate.cobranding && <Chip label="Co-branding" tone="green" />}
      </div>
      {mandate.objectives && <div style={{ fontSize: 12, color: C.sub, marginBottom: 12, whiteSpace: "pre-wrap" }}>{mandate.objectives}</div>}
      {!p ? <Loading /> : (
        <div className="space-y-3">
          <div>
            <div className="flex justify-between" style={{ fontSize: 12, marginBottom: 4 }}><b>PDV qualifiés / objectif</b><span>{fmt(p.qualified)} / {fmt(p.target_pos)}</span></div>
            <Bar value={p.qualified} max={p.target_pos || 1} tone="green" label={pct(p.target_rate)} />
          </div>
          <div>
            <div className="flex justify-between" style={{ fontSize: 12, marginBottom: 4 }}><b>Temps écoulé</b><span>{fmtDate(mandate.start_date)} → {fmtDate(mandate.end_date)}</span></div>
            <Bar value={p.elapsed_rate} tone="amber" label={`${p.elapsed_rate} %`} />
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
            {[["PDV recensés", p.recensed], ["PDV visités", p.visited], ["Visites prouvées (GPS)", p.visits_with_proof],
              ["Contrôles disponibilité", p.availability_checks], ["GPS valides", pct(p.gps_valid_rate)], ["Éligibles branding", p.branding_eligible]].map(([l, v]) => (
              <div key={String(l)} style={{ ...card, padding: 10 }}><div style={{ fontSize: 11, color: C.muted }}>{l}</div><div style={{ fontSize: 18, fontWeight: 800 }}>{typeof v === "number" ? fmt(v) : v}</div></div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: C.muted }}>Les chiffres de pilote valident la méthode sur le périmètre, pas la couverture du marché national.</div>
        </div>
      )}
    </Modal>
  );
}

/** Script d'approche directe des directeurs commerciaux (dossier stratégique, §9 et §11), personnalisé par compte. */
function ApproachScript({ client, onClose }: { client: Partial<Client>; onClose: () => void }) {
  const brand = client.brands_text?.split(",")[0]?.trim() || "[SKU clé]";
  const angle = client.pitch_angle || "le suivi de la présence réelle de vos références en boutique";
  const text = `Objet : Visibilité réelle de ${brand} dans les boutiques de proximité d'Abidjan

Monsieur le Directeur Commercial,

Vos distributeurs vous commandent régulièrement des volumes importants, mais disposez-vous d'une visibilité terrain sur ce qui se passe réellement après les demi-grossistes : ${brand} est-il en rayon, à quel prix est-il vendu au consommateur, et comment est-il exposé face à la concurrence ?

LANFIALINK audite chaque mois un panel fixe de boutiques : visite géolocalisée (à moins de 30 m), photo de façade horodatée, disponibilité de chaque SKU (disponible / rupture / non référencé), prix réel vs prix conseillé, part de linéaire et état des frigos de marque.

Pour ${client.name || "votre entreprise"}, nous proposons d'aborder en priorité : ${angle}

Proposition sans risque : un pilote de 3 semaines sur 150 points de vente d'une commune représentative (ex. Yopougon ou Marcory), sur vos 3 SKU phares et 2 références concurrentes. Restitution en comité de direction : taux de rupture exact, liste géolocalisée des boutiques non approvisionnées, indice de dérive tarifaire.

Seriez-vous disponible 20 minutes la semaine prochaine pour en parler ?

Cordialement,
L'équipe LANFIALINK`;
  return (
    <Modal title={client.name ? `Approche — ${client.name}` : "Script d'approche (modèle)"} width={720} onClose={onClose}
      footer={<><button style={btnGhost} onClick={() => navigator.clipboard?.writeText(text)}>Copier</button><button style={btn(C.blue)} onClick={onClose}>Fermer</button></>}>
      {client.contact_role && <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>Interlocuteurs cibles : {client.contact_role}{client.contact_phone ? ` · ${client.contact_phone}` : ""}{client.headquarters ? ` · ${client.headquarters}` : ""}</div>}
      <textarea readOnly value={text} style={{ ...inputStyle, height: 380, padding: 12, lineHeight: 1.5 }} />
    </Modal>
  );
}


const mediaUrl = (src?: string | null) =>
  !src ? null : src.startsWith("http") ? src : `${MEDIA_URL.replace(/\/+$/, "")}${src}`;

/** Logo de la marque blanche : affiché en haut du dashboard des comptes de l'établissement. */
function BrandLogo({ client, onChange, onError }:
  { client: Partial<Client>; onChange: (logo: string | null) => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const logo = mediaUrl(client.brand_logo);

  const send = async (file: File | null) => {
    setBusy(true);
    try {
      const res = file
        ? await apiService.post(`/clients/${client.id}/logo/`, (() => { const fd = new FormData(); fd.append("logo", file); return fd; })(), true)
        : await apiService.delete(`/clients/${client.id}/logo/`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.logo || data.detail || "Envoi du logo impossible");
      onChange(data.brand_logo ?? null);
    } catch (e: any) { onError(e.message); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };

  const download = async () => {
    if (!logo) return;
    try {
      const blob = await (await fetch(logo)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `logo-${(client.name || "etablissement").toLowerCase().replace(/[^a-z0-9]+/g, "-")}${logo.match(/\.(png|jpe?g|webp)$/i)?.[0] ?? ".png"}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { window.open(logo, "_blank"); }
  };

  return (
    <div className="mt-3">
      <Field label="Logo affiché dans le dashboard" hint="Remplace le logo LanfiaLink pour les comptes de l'établissement · PNG, JPEG ou WebP, 2 Mo max">
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ width: 160, height: 56, borderRadius: 10, border: `1px dashed ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", padding: 6 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo ? <img src={logo} alt={`Logo ${client.name ?? ""}`} style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
              : <span style={{ fontSize: 11, color: C.muted }}>Logo LanfiaLink</span>}
          </div>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
          <button type="button" style={btn(C.blue)} disabled={busy} onClick={() => input.current?.click()}>
            <ImageUp size={13} /> {busy ? "Envoi…" : logo ? "Changer" : "Ajouter un logo"}</button>
          {logo && <button type="button" style={btnGhost} disabled={busy} onClick={download}><Download size={13} /> Télécharger</button>}
          {logo && <button type="button" style={btnGhost} disabled={busy} onClick={() => send(null)}><Trash2 size={13} /> Retirer</button>}
        </div>
      </Field>
    </div>
  );
}
