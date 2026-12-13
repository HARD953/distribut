"use client";
// Lanfia Compliance : autorisations et taxes liées au branding / aux activations (doc stratégique §9).
import { navKicker } from "./ui/navigation";
import React, { useState } from "react";
import { AlertTriangle, Building2, CalendarClock, FileCheck2, Plus, Receipt, Search, ShieldCheck, Store } from "lucide-react";
import MerchantPassport from "./ui/MerchantPassport";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, Kpi, Loading, Modal, Panel, Table, Tone, apiGet, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, inputStyle, useApi,
} from "./ui/kit";
import { Can } from "./ui/rights";
import { Select } from "./ui/inputs";

interface Dossier {
  id: number; point_of_sale: number; point_of_sale_detail: { name: string; merchant_id: string; commune: string; quartier: string };
  campaign: number | null; campaign_name: string | null; client: number | null; client_name: string | null; type: string; type_label: string;
  authority: string; reference: string; status: string; status_label: string; amount_due: string; amount_paid: string;
  submitted_at: string | null; decided_at: string | null; expires_at: string | null; notes: string;
}
interface Summary { by_status: Record<string, number>; amount_due: string; amount_paid: string; expiring_30d: number; expired: number; branded_outlets: number; branded_without_authorization: number }
const STATUS_TONE: Record<string, Tone> = { a_preparer: "grey", depose: "violet", en_instruction: "blue", accorde: "green", paye: "green", refuse: "red", expire: "red" };
const STATUSES = [["a_preparer", "À préparer"], ["depose", "Déposé"], ["en_instruction", "En instruction"], ["accorde", "Accordé"], ["paye", "Payé / réglé"], ["refuse", "Refusé"], ["expire", "Expiré"]];
const TYPES = [["autorisation_affichage", "Autorisation d'affichage"], ["taxe_publicite", "Taxe de publicité"], ["occupation_domaine", "Occupation du domaine public"], ["accord_commercant", "Accord du commerçant"], ["autre", "Autre"]];

function expiryTone(d: string | null): Tone {
  if (!d) return "grey";
  const days = (new Date(d).getTime() - Date.now()) / 86400000;
  return days < 0 ? "red" : days <= 30 ? "amber" : "green";
}

export default function ConformiteManagement() {
  const [status, setStatus] = useState("");
  const dossiers = useApi<Dossier[]>("/compliance/dossiers/", { status }, []);
  const summary = useApi<Summary | null>("/compliance/dossiers/summary/", {}, null);
  const clients = useApi<{ id: number; name: string }[]>("/clients/", {}, []);
  const [form, setForm] = useState<Partial<Dossier> | null>(null);
  const [posSearch, setPosSearch] = useState("");
  const [posResults, setPosResults] = useState<{ id: number; name: string; commune: string; merchant_id: string }[]>([]);
  const [passport, setPassport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const s = summary.data;

  const save = async () => {
    try {
      const body = { ...form }; delete (body as any).point_of_sale_detail;
      await apiSend(form?.id ? "patch" : "post", form?.id ? `/compliance/dossiers/${form.id}/` : "/compliance/dossiers/", body);
      setForm(null); dossiers.reload(); summary.reload();
    } catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <Banner icon={ShieldCheck} kicker={navKicker("conformite")}
        title="Autorisations et taxes d'affichage réglées avant chaque opération de branding"
        text="Avant : PDV éligibles et contraintes locales. Pendant : dossiers, autorisations, taxes. Après : preuves, échéances et renouvellements."
        actions={<Can module="conformite" action="create"><button style={btn("#fff", C.navy)} onClick={() => setForm({ type: "taxe_publicite", status: "a_preparer", amount_due: "0", amount_paid: "0" })}><Plus size={13} /> Nouveau dossier</button></Can>} />
      <ErrorBox message={error ?? dossiers.error} onClose={() => setError(null)} />
      {s && (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <Kpi icon={Store} label="PDV brandés" value={fmt(s.branded_outlets)} sub={`${s.branded_without_authorization} sans autorisation enregistrée`} tone={s.branded_without_authorization ? "amber" : "green"} />
          <Kpi icon={CalendarClock} label="Échéances < 30 j" value={fmt(s.expiring_30d)} sub={`${s.expired} expiré(s)`} tone={s.expired ? "red" : s.expiring_30d ? "amber" : "green"} />
          <Kpi icon={Receipt} label="Taxes dues" value={fmtCFA(s.amount_due)} sub={`réglé : ${fmtCFA(s.amount_paid)}`} tone="violet" />
          <Kpi icon={FileCheck2} label="Dossiers accordés" value={fmt((s.by_status.accorde ?? 0) + (s.by_status.paye ?? 0))} sub={`${s.by_status.en_instruction ?? 0} en instruction`} tone="blue" />
        </div>
      )}
      <Panel icon={Building2} title="Dossiers de conformité" right={
        <Select style={{ ...inputStyle, width: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tous les statuts</option>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>}>
        {dossiers.loading ? <Loading /> : <Table rows={dossiers.data} onRowClick={setForm}
          empty={<Empty icon={ShieldCheck} title="Aucun dossier" text="Ouvrez un dossier par autorisation ou taxe liée au branding d'un point de vente." />} columns={[
            { key: "pos", label: "Point de vente", render: (d) => <span><b style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); setPassport(d.point_of_sale_detail.merchant_id); }}>{d.point_of_sale_detail.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{d.point_of_sale_detail.quartier}, {d.point_of_sale_detail.commune}</span></span> },
            { key: "type_label", label: "Objet", render: (d) => <span>{d.type_label}<br /><span style={{ fontSize: 10, color: C.muted }}>{d.authority}</span></span> },
            { key: "client_name", label: "Pour", render: (d) => d.client_name ?? d.campaign_name ?? "—" },
            { key: "status", label: "Statut", render: (d) => <Chip label={d.status_label} tone={STATUS_TONE[d.status]} /> },
            { key: "amount", label: "Montant", align: "right", render: (d) => <span>{fmtCFA(d.amount_due)}<br /><span style={{ fontSize: 10, color: C.muted }}>réglé {fmtCFA(d.amount_paid)}</span></span> },
            { key: "expires_at", label: "Échéance", render: (d) => d.expires_at ? <Chip label={fmtDate(d.expires_at)} tone={expiryTone(d.expires_at)} /> : "—" },
          ]} />}
      </Panel>
      <div style={{ fontSize: 11, color: C.muted }}><AlertTriangle size={11} style={{ display: "inline" }} /> Les obligations varient selon les communes : vérifier les règles locales avant chaque opération.</div>

      {form && (
        <Modal title={form.id ? "Dossier de conformité" : "Nouveau dossier"} width={640} onClose={() => setForm(null)}
          footer={<><button style={btnGhost} onClick={() => setForm(null)}>Annuler</button><button style={btn(C.blue)} disabled={!form.point_of_sale} onClick={save}>Enregistrer</button></>}>
          <div className="grid gap-3">
            {!form.id && (
              <Field label="Point de vente">
                <div className="flex gap-2">
                  <input style={inputStyle} placeholder="Rechercher…" value={posSearch} onChange={(e) => setPosSearch(e.target.value)}
                    onKeyDown={async (e) => { if (e.key === "Enter") setPosResults(await apiGet("/merchants/", { search: posSearch })); }} />
                  <button style={btnGhost} onClick={async () => setPosResults(await apiGet("/merchants/", { search: posSearch }))}><Search size={13} /></button>
                </div>
                {posResults.slice(0, 6).map((p) => (
                  <div key={p.id} onClick={() => { setForm({ ...form, point_of_sale: p.id }); setPosResults([]); setPosSearch(p.name); }}
                    style={{ fontSize: 12, padding: "6px 4px", cursor: "pointer", fontWeight: 400, color: C.text }}>{p.name} — {p.commune}</div>
                ))}
              </Field>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Objet"><Select style={inputStyle} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
              <Field label="Statut"><Select style={inputStyle} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
              <Field label="Autorité"><input style={inputStyle} placeholder="ex. Mairie de Cocody" value={form.authority ?? ""} onChange={(e) => setForm({ ...form, authority: e.target.value })} /></Field>
              <Field label="Référence"><input style={inputStyle} value={form.reference ?? ""} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></Field>
              <Field label="Client concerné"><Select style={inputStyle} value={form.client ?? ""} onChange={(e) => setForm({ ...form, client: e.target.value ? Number(e.target.value) : null })}>
                <option value="">—</option>{clients.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Montant dû (FCFA)"><input type="number" style={inputStyle} value={form.amount_due ?? ""} onChange={(e) => setForm({ ...form, amount_due: e.target.value })} /></Field>
              <Field label="Montant réglé (FCFA)"><input type="number" style={inputStyle} value={form.amount_paid ?? ""} onChange={(e) => setForm({ ...form, amount_paid: e.target.value })} /></Field>
              <Field label="Déposé le"><input type="date" style={inputStyle} value={form.submitted_at ?? ""} onChange={(e) => setForm({ ...form, submitted_at: e.target.value || null })} /></Field>
              <Field label="Décision le"><input type="date" style={inputStyle} value={form.decided_at ?? ""} onChange={(e) => setForm({ ...form, decided_at: e.target.value || null })} /></Field>
              <Field label="Expire le"><input type="date" style={inputStyle} value={form.expires_at ?? ""} onChange={(e) => setForm({ ...form, expires_at: e.target.value || null })} /></Field>
            </div>
            <Field label="Notes"><textarea style={{ ...inputStyle, height: 70, padding: 10 }} value={form.notes ?? ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {passport && <MerchantPassport merchantId={passport} onClose={() => setPassport(null)} />}
    </div>
  );
}
