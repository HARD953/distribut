"use client";
/**
 * Encaissements & factures › Factures & avoirs : factures émises automatiquement à la livraison, avoirs à l'acceptation
 * d'un retour (numérotation continue par dépôt, TVA), identité de facturation du dépôt, export comptable.
 * API : /invoices/, /invoices/<id>/, /billing/profile/, /accounting/export/.
 */
import { navKicker } from "./ui/navigation";
import React, { useEffect, useState } from "react";
import { BookOpenCheck, Building2, Download, FileText, Printer, ReceiptText, Search } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Panel, Table, Tabs, apiGet, apiSend, btn, btnGhost,
  downloadFile, fmt, fmtCFA, fmtDate, inputStyle, useApi,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { day, esc, money, partyHtml, printHtml, type Party } from "./ui/printDoc";
import { Select } from "./ui/inputs";

interface Row { id: number; kind: "facture" | "avoir"; kind_label: string; number: string; issued_at: string; due_date: string | null;
  order: number | null; seller: string; buyer: string; related: string | null; total_ht: number; total_vat: number; total_ttc: number }
interface ListData { rows: Row[]; summary: { factures: number; avoirs: number; ttc: number; ht: number; vat: number } }
interface Invoice { id: number; kind: string; kind_label: string; number: string; issued_at: string; due_date: string | null; order: number | null;
  related: string | null; seller: Party; buyer: Party; lines: { name: string; quantity: number; unit_price: string; total: string }[];
  vat_rate: number; total_ht: number; total_vat: number; total_ttc: number; footer: string; vat_applicable: boolean }
interface Profile { distributor: { id: number; name: string }; configured: boolean; legal_name: string; ncc: string; rccm: string;
  tax_regime: string; address: string; phone: string; email: string; vat_registered: boolean; vat_rate: number;
  prices_include_vat: boolean; invoice_prefix: string; credit_prefix: string; payment_terms_days: number; footer: string }

const today = () => new Date().toISOString().slice(0, 10);
const monthStart = () => today().slice(0, 8) + "01";

export async function printInvoice(id: number) {
  const inv = await apiGet<Invoice>(`/invoices/${id}/`);
  const lines = inv.lines.map((l) => `<tr><td>${esc(l.name)}</td><td class="r">${fmt(l.quantity)}</td><td class="r">${money(l.unit_price)}</td><td class="r">${money(l.total)}</td></tr>`).join("");
  printHtml(`${inv.kind_label} ${inv.number}`, `
    <div class="row"><div><h1>${esc(inv.kind_label.toUpperCase())}</h1><b style="font-size:14px">N° ${esc(inv.number)}</b>
      <div class="muted">Date : ${day(inv.issued_at)}${inv.due_date && inv.kind === "facture" ? ` · Échéance : ${day(inv.due_date)}` : ""}
      ${inv.order ? `<br>Commande n° ${inv.order}` : ""}${inv.related ? `<br>Facture d'origine : ${esc(inv.related)}` : ""}</div></div>
      <div style="text-align:right;font-weight:800;color:#1565c0">LanfiaLink</div></div>
    <div class="row" style="margin-top:18px">${partyHtml("Vendeur", inv.seller)}${partyHtml("Client", inv.buyer)}</div>
    <table><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">Prix unitaire TTC</th><th class="r">Montant TTC</th></tr></thead><tbody>${lines}</tbody></table>
    <table class="totals"><tbody>
      <tr><td>Total HT</td><td class="r">${money(inv.total_ht)}</td></tr>
      <tr><td>${inv.vat_applicable ? `TVA ${inv.vat_rate} %` : "TVA non applicable"}</td><td class="r">${money(inv.total_vat)}</td></tr>
      <tr class="grand"><td>Total TTC</td><td class="r">${money(inv.total_ttc)}</td></tr></tbody></table>
    ${inv.footer ? `<div class="foot">${esc(inv.footer)}</div>` : ""}`);
}

function InvoiceList() {
  const [kind, setKind] = useState<"" | "facture" | "avoir">("");
  const [start, setStart] = useState(monthStart());
  const [end, setEnd] = useState(today());
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const data = useApi<ListData>("/invoices/", { kind, start, end, search: q }, { rows: [], summary: { factures: 0, avoirs: 0, ttc: 0, ht: 0, vat: 0 } });
  const [error, setError] = useState<string | null>(null);
  const s = data.data.summary;
  return (
    <div className="space-y-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={FileText} label="Facturé TTC (net des avoirs)" value={fmtCFA(s.ttc)} tone="blue" sub={`${fmt(s.factures)} factures · ${fmt(s.avoirs)} avoirs`} />
        <KpiCard icon={ReceiptText} label="Chiffre d'affaires HT" value={fmtCFA(s.ht)} tone="green" />
        <KpiCard icon={BookOpenCheck} label="TVA collectée" value={fmtCFA(s.vat)} tone="amber" sub="À déclarer sur la période" />
      </div>
      <ErrorBox message={error || data.error} onClose={() => setError(null)} />
      <Panel icon={FileText} title="Factures et avoirs" right={<Tabs value={kind} onChange={setKind} items={[
        { value: "", label: "Tous" }, { value: "facture", label: "Factures" }, { value: "avoir", label: "Avoirs" }]} />}>
        <div className="flex flex-wrap gap-2 items-end" style={{ marginBottom: 12 }}>
          <Field label="Du"><input type="date" style={inputStyle} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Au"><input type="date" style={inputStyle} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
          <Field label="Numéro, client ou commande">
            <form onSubmit={(e) => { e.preventDefault(); setQ(search); }} className="flex gap-1">
              <input style={{ ...inputStyle, minWidth: 220 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="FAC-2026-…, Boutique…, 125" />
              <button style={btnGhost}><Search size={13} /></button>
            </form>
          </Field>
        </div>
        {data.loading && !data.data.rows.length ? <Loading /> : !data.data.rows.length ? (
          <Empty icon={FileText} title="Aucune facture sur la période" text="Une facture est émise automatiquement quand une commande est livrée ; un avoir quand un retour est accepté." />
        ) : (
          <Table rows={data.data.rows} columns={[
            { key: "number", label: "N°", render: (r) => <span style={{ whiteSpace: "nowrap" }}><b>{r.number}</b>{r.related && <><br /><span style={{ fontSize: 10, color: C.muted }}>sur {r.related}</span></>}</span> },
            { key: "kind", label: "Type", render: (r) => <Chip label={r.kind_label} tone={r.kind === "facture" ? "blue" : "amber"} /> },
            { key: "issued_at", label: "Date", render: (r) => fmtDate(r.issued_at) },
            { key: "buyer", label: "Client", render: (r) => <span><b>{r.buyer}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.seller}{r.order ? ` · commande #${r.order}` : ""}</span></span> },
            { key: "total_ht", label: "HT", align: "right", render: (r) => fmtCFA(r.total_ht) },
            { key: "total_vat", label: "TVA", align: "right", render: (r) => fmtCFA(r.total_vat) },
            { key: "total_ttc", label: "TTC", align: "right", render: (r) => <b style={{ color: r.kind === "avoir" ? C.redTx : C.text }}>{r.kind === "avoir" ? "−" : ""}{fmtCFA(r.total_ttc)}</b> },
            { key: "x", label: "", render: (r) => <button style={{ ...btnGhost, padding: "5px 9px" }} onClick={() => printInvoice(r.id).catch((e) => setError(e.message))}><Printer size={12} /> Imprimer</button> },
          ]} />
        )}
      </Panel>
    </div>
  );
}

function BillingProfileForm() {
  const can = useRights("commande");
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [distributor, setDistributor] = useState("");
  const [p, setP] = useState<Profile | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const first = options.data?.distributors[0];
    if (!distributor && first) setDistributor(String(first.id));
  }, [options.data, distributor]);
  useEffect(() => {
    if (!distributor) return;
    setP(null);
    apiGet<Profile>("/billing/profile/", { distributor }).then(setP).catch((e) => setError(e.message));
  }, [distributor]);
  const set = (patch: Partial<Profile>) => setP((x) => (x ? { ...x, ...patch } : x));
  const save = async () => {
    if (!p) return;
    setError(null); setMsg(null);
    try { setP(await apiSend<Profile>("put", "/billing/profile/", { ...p, distributor })); setMsg("Identité de facturation enregistrée."); }
    catch (e: any) { setError(e.message); }
  };
  const text = (k: keyof Profile, label: string, hint?: string) => (
    <Field label={label} hint={hint}><input style={inputStyle} value={String(p?.[k] ?? "")} disabled={!can("update")} onChange={(e) => set({ [k]: e.target.value } as any)} /></Field>
  );
  return (
    <Panel icon={Building2} title="Identité de facturation" subtitle="Mentions obligatoires imprimées sur les factures et avoirs du dépôt"
      right={<Select style={inputStyle} value={distributor} onChange={(e) => setDistributor(e.target.value)}>
        {options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}>
      <ErrorBox message={error} onClose={() => setError(null)} />
      {msg && <p style={{ color: C.green, fontSize: 12, fontWeight: 600 }}>{msg}</p>}
      {!p ? <Loading /> : (
        <div className="space-y-3">
          {!p.configured && <p style={{ fontSize: 12, color: C.amber }}>Pas encore renseignée : les factures portent le nom commercial du dépôt, sans TVA. Renseignez-la avant d'émettre des factures officielles.</p>}
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            {text("legal_name", "Raison sociale")}
            {text("ncc", "N° compte contribuable (NCC)")}
            {text("rccm", "RCCM")}
            {text("tax_regime", "Régime d'imposition", "Réel normal, réel simplifié…")}
            {text("phone", "Téléphone")}
            {text("email", "E-mail")}
          </div>
          <Field label="Adresse"><textarea style={{ ...inputStyle, minHeight: 50 }} value={p.address} disabled={!can("update")} onChange={(e) => set({ address: e.target.value })} /></Field>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
            <Field label="Assujetti à la TVA"><Select style={inputStyle} value={p.vat_registered ? "1" : "0"} disabled={!can("update")} onChange={(e) => set({ vat_registered: e.target.value === "1" })}>
              <option value="1">Oui</option><option value="0">Non (TVA non applicable)</option></Select></Field>
            <Field label="Taux de TVA (%)"><input type="number" style={inputStyle} value={p.vat_rate} disabled={!can("update") || !p.vat_registered} onChange={(e) => set({ vat_rate: Number(e.target.value) })} /></Field>
            <Field label="Prix du catalogue"><Select style={inputStyle} value={p.prices_include_vat ? "1" : "0"} disabled={!can("update")} onChange={(e) => set({ prices_include_vat: e.target.value === "1" })}>
              <option value="1">TTC (ce que le client paie)</option><option value="0">HT (TVA ajoutée)</option></Select></Field>
            <Field label="Délai de paiement (jours)"><input type="number" style={inputStyle} value={p.payment_terms_days} disabled={!can("update")} onChange={(e) => set({ payment_terms_days: Number(e.target.value) })} /></Field>
            {text("invoice_prefix", "Préfixe des factures", "FAC-2026-00001")}
            {text("credit_prefix", "Préfixe des avoirs", "AV-2026-00001")}
          </div>
          <Field label="Pied de facture" hint="Coordonnées bancaires, pénalités de retard, mentions particulières">
            <textarea style={{ ...inputStyle, minHeight: 60 }} value={p.footer} disabled={!can("update")} onChange={(e) => set({ footer: e.target.value })} /></Field>
          {can("update") && <button style={btn(C.blue)} onClick={save}>Enregistrer</button>}
        </div>
      )}
    </Panel>
  );
}

interface Export { start: string; end: string; count: number; totals: Record<string, { debit: number; credit: number; lines: number }>;
  accounts: Record<string, string>; rows: { journal: string; date: string; piece: string; account: string; aux: string; label: string; debit: number; credit: number }[] }

function AccountingExport() {
  const [start, setStart] = useState(monthStart());
  const [end, setEnd] = useState(today());
  const data = useApi<Export | null>("/accounting/export/", { start, end }, null);
  const [error, setError] = useState<string | null>(null);
  const t = data.data?.totals ?? {};
  const download = () => downloadFile(`/accounting/export/?as=csv&start=${start}&end=${end}`, `ecritures-${start}-${end}.csv`).catch((e) => setError(e.message));
  return (
    <Panel icon={BookOpenCheck} title="Export comptable" subtitle="Écritures prêtes à importer (Sage, Ciel, Perfecto, Excel) — plan SYSCOHADA"
      right={<button style={btn(C.blue)} onClick={download}><Download size={13} /> Télécharger le fichier</button>}>
      <ErrorBox message={error || data.error} onClose={() => setError(null)} />
      <div className="flex flex-wrap gap-2 items-end" style={{ marginBottom: 12 }}>
        <Field label="Du"><input type="date" style={inputStyle} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Au"><input type="date" style={inputStyle} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 12 }}>
        <KpiCard icon={FileText} label="Journal des ventes (VT)" value={fmtCFA(t.VT?.debit ?? 0)} tone="blue" sub={`${fmt(t.VT?.lines ?? 0)} lignes · débit = crédit`} />
        <KpiCard icon={ReceiptText} label="Journal des encaissements (EN)" value={fmtCFA(t.EN?.debit ?? 0)} tone="green" sub={`${fmt(t.EN?.lines ?? 0)} lignes`} />
      </div>
      <p style={{ fontSize: 11, color: C.muted, marginBottom: 10 }}>
        Comptes : clients 4111 · ventes de marchandises 7011 · TVA facturée 4431 · caisse 571 (espèces) · banque 521 (mobile money, virement).
        Les avoirs passent en sens inverse. Votre comptable peut renommer les comptes à l'import.
      </p>
      {data.loading && !data.data ? <Loading /> : !data.data?.rows.length ? (
        <Empty icon={BookOpenCheck} title="Aucune écriture sur la période" />
      ) : (
        <Table rows={data.data.rows} columns={[
          { key: "journal", label: "Jal" }, { key: "date", label: "Date", render: (r) => fmtDate(r.date) }, { key: "piece", label: "Pièce" },
          { key: "account", label: "Compte", render: (r) => <span>{r.account}{r.aux && <span style={{ color: C.muted }}> · {r.aux}</span>}</span> },
          { key: "label", label: "Libellé" },
          { key: "debit", label: "Débit", align: "right", render: (r) => (r.debit ? fmtCFA(r.debit) : "") },
          { key: "credit", label: "Crédit", align: "right", render: (r) => (r.credit ? fmtCFA(r.credit) : "") },
        ]} />
      )}
    </Panel>
  );
}

export default function FacturesManagement() {
  const [tab, setTab] = useState<"list" | "profile" | "export">("list");
  return (
    <div className="space-y-4">
      <Banner icon={FileText} kicker={navKicker("factures")} title="Des factures conformes, sans les saisir"
        text="Chaque commande livrée produit sa facture numérotée, chaque retour accepté son avoir. Imprimez-les ou enregistrez-les en PDF, et transmettez les écritures à votre comptable en un fichier." />
      <Tabs value={tab} onChange={setTab} items={[
        { value: "list", label: "Factures et avoirs", icon: FileText }, { value: "profile", label: "Identité de facturation", icon: Building2 },
        { value: "export", label: "Export comptable", icon: BookOpenCheck }]} />
      {tab === "list" ? <InvoiceList /> : tab === "profile" ? <BillingProfileForm /> : <AccountingExport />}
    </div>
  );
}
