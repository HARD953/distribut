"use client";
/**
 * Menu Paiements : indicateurs, rapprochement commande par commande, paiements, règlement par point de vente.
 * Tous les calculs, filtres et la pagination sont faits par le serveur ; l'écran n'affiche qu'une page à la fois.
 *   logic.ts         types, libellés, paramètres de requête (testés : npm test)
 *   api.ts           appels /payments/…
 *   tables.tsx       les trois tableaux        parts.tsx   pastilles, pagination, graphiques
 *   PaymentModal.tsx saisie d'un paiement / demande de paiement
 */
import { navKicker } from "../ui/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Banknote, CheckCircle2, Clock, CreditCard, Download, Loader2, Plus, Receipt, RefreshCw, Search, Send,
  SlidersHorizontal, Store, Wallet, XCircle } from "lucide-react";
import { Banner, C, ErrorBox, KpiCard, btn, btnGhost, card, inputStyle } from "../ui/kit";
import { PAGE_SIZE, changeStatus, fetchAll, fetchOverview, fetchPage, syncStatus } from "./api";
import { DEFAULT_FILTERS, METHODS, PAY_STATUS, RECO, RECO_KEYS, compact, methodOf, pageCount, recoOf, riskOf,
  statusOf, toCsv, type Filters, type MethodKey, type OrderRow, type Overview, type Page, type Payment, type PayStatus,
  type PosRow, type RecoKey, type Tab } from "./logic";
import { Charts, Pager } from "./parts";
import { PaymentsTable, PosTable, ReceivablesTable } from "./tables";
import PaymentModal from "./PaymentModal";
import { Can } from "../ui/rights";
import { Select } from "../ui/inputs";

const control: React.CSSProperties = { ...inputStyle, width: "auto" };
const onBanner: React.CSSProperties = { ...btn("rgba(255,255,255,0.16)"), fontWeight: 700 };

export default function PaiementsManagement() {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [rows, setRows] = useState<Page<OrderRow | Payment | PosRow> | null>(null);
  const [paymentsCount, setPaymentsCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showParams, setShowParams] = useState(false);
  const [modal, setModal] = useState<{ mode: "record" | "request"; orderId: number | null } | null>(null);

  const set = useCallback(<K extends keyof Filters>(key: K, value: Filters[K]) => {
    if (key === "tab") setRows(null); // les lignes d'un onglet n'ont pas la forme de celles d'un autre
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }, []);

  // Recherche : envoyée au serveur 300 ms après la dernière frappe.
  useEffect(() => {
    const t = setTimeout(() => { if (searchInput !== filters.search) set("search", searchInput); }, 300);
    return () => clearTimeout(t);
  }, [searchInput, filters.search, set]);

  const loadOverview = useCallback(async () => {
    try { setOverview(await fetchOverview(filters)); }
    catch (e: any) { setError(e.message); }
  }, [filters.termDays, filters.periodDays]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastRequest = useRef(0);
  const loadRows = useCallback(async () => {
    const id = ++lastRequest.current;
    setLoading(true);
    try {
      const data = await fetchPage(filters, page);
      if (id !== lastRequest.current) return; // une requête plus récente (autre onglet, autre filtre) a pris le relais
      setRows(data);
      if (filters.tab === "paiements" && !filters.search && filters.pos === "all" && filters.payStatus === "all" && filters.method === "all") {
        setPaymentsCount(data.count);
      }
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [filters, page]);

  useEffect(() => { loadOverview(); }, [loadOverview]);
  useEffect(() => { loadRows(); }, [loadRows]);
  useEffect(() => {
    fetchPage<Payment>({ ...DEFAULT_FILTERS, tab: "paiements" }, 1, 1).then((d) => setPaymentsCount(d.count)).catch(() => undefined);
  }, []);

  const refresh = () => { loadOverview(); loadRows(); };
  const afterChange = () => refresh();

  const setStatus = async (p: Payment, status: PayStatus) => {
    try { await changeStatus(p.id, status); afterChange(); } catch (e: any) { setError(e.message); }
  };
  const sync = async (p: Payment) => {
    try {
      const updated = await syncStatus(p.id);
      if (updated.status === "pending") setError(`${p.reference} : toujours en attente chez le partenaire.`);
      afterChange();
    } catch (e: any) { setError(e.message); }
  };

  const exportCsv = async () => {
    try {
      const all = await fetchAll(filters);
      const download = (name: string, csv: string) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = name; a.click();
      };
      if (filters.tab === "rapprochement") {
        download("rapprochement_commandes.csv", toCsv(
          ["Commande", "Point de vente", "Date", "Échéance", "Statut commande", "Total (FCFA)", "Encaissé (FCFA)", "Reste (FCFA)", "Rapprochement", "Jours de retard"],
          (all as OrderRow[]).map((r) => [`CMD-${r.order_id}`, r.pos_name, r.date, r.due_date, r.status, Math.round(r.total),
            Math.round(r.paid), Math.round(r.due), recoOf(r.reco).label, r.overdue_days])));
      } else if (filters.tab === "paiements") {
        download("paiements.csv", toCsv(
          ["Référence", "Commande", "Point de vente", "Moyen", "Partenaire", "Montant (FCFA)", "Statut", "Créé le", "Encaissé le", "Note"],
          (all as Payment[]).map((p) => [p.reference, `CMD-${p.order}`, p.point_of_sale_name, methodOf(p.method).label, p.provider,
            Math.round(Number(p.amount)), statusOf(p.status).label, p.created_at.slice(0, 10), p.paid_at?.slice(0, 10) ?? "", p.note])));
      } else {
        download("reglement_par_pdv.csv", toCsv(
          ["Point de vente", "Commandes", "Facturé (FCFA)", "Encaissé (FCFA)", "Reste (FCFA)", "Impayés échus (FCFA)", "Retard max (j)", "Délai moyen (j)", "Taux d'échec (%)", "Risque"],
          (all as PosRow[]).map((p) => [p.name, p.orders, Math.round(p.billed), Math.round(p.collected), Math.round(p.outstanding),
            Math.round(p.overdue_amount), p.max_overdue_days, p.avg_delay ?? "", p.fail_rate, riskOf(p.risk).label])));
      }
    } catch (e: any) { setError(e.message); }
  };

  const k = overview?.kpi;
  const counts = overview?.reco_counts;
  const total = rows?.count ?? 0;
  const filtered = Boolean(filters.search || filters.pos !== "all" || filters.reco !== "all" || filters.overdueOnly ||
    filters.payStatus !== "all" || filters.method !== "all");
  const tabs: [Tab, string, React.ComponentType<any>, number | undefined][] = [
    ["rapprochement", "Rapprochement des commandes", Receipt, k?.orders],
    ["paiements", "Paiements", CreditCard, paymentsCount ?? undefined],
    ["pdv", "Règlement par point de vente", Store, overview?.points_of_sale.length],
  ];

  return (
    <div className="flex flex-col gap-4">
      <ErrorBox message={error} onClose={() => setError(null)} />

      <Banner icon={CreditCard} kicker={navKicker("paiements")} title="Ce qui est payé, ce qui reste à encaisser"
        text="Suivez ce qui a été facturé, encaissé et reste dû, commande par commande et point de vente par point de vente."
        actions={<>
          <button onClick={refresh} style={onBanner}>{loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Actualiser</button>
          <button onClick={() => setModal({ mode: "request", orderId: null })} style={onBanner}><Send size={13} /> Demande de paiement</button>
          <Can module="paiements" action="create"><button onClick={() => setModal({ mode: "record", orderId: null })} style={{ ...btn(C.blue), fontWeight: 700 }}><Plus size={13} /> Enregistrer un paiement</button></Can>
        </>} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <KpiCard icon={Receipt} label="Facturé" value={k ? `${compact(k.billed)} FCFA` : "…"} sub={k ? `${k.orders} commande(s)` : undefined} tone="blue" />
        <KpiCard icon={Wallet} label="Encaissé" value={k ? `${compact(k.collected)} FCFA` : "…"}
          sub={k && k.billed ? `${Math.round((k.collected / k.billed) * 100)} % du facturé` : undefined} tone="green" />
        <KpiCard icon={Banknote} label="Reste à encaisser" value={k ? `${compact(k.outstanding)} FCFA` : "…"}
          sub={k ? `dont ${compact(k.overdue)} FCFA en retard` : undefined} tone="amber" />
        <KpiCard icon={CheckCircle2} label="Taux de rapprochement" value={k ? `${Math.round(k.rate)} %` : "…"} sub="Commandes soldées" tone="green" />
        <KpiCard icon={Clock} label="Délai moyen de règlement" value={k ? (k.avg_delay === null ? "—" : `${Math.round(k.avg_delay)} j`) : "…"} sub="Commandes soldées" tone="violet" />
        <KpiCard icon={XCircle} label="Taux d'échec" value={k ? (k.attempts ? `${Math.round(k.fail_rate)} %` : "—") : "…"} sub={k ? `${k.attempts} tentative(s)` : undefined} tone="red" />
      </div>

      {overview && <Charts overview={overview} termDays={filters.termDays} />}

      <div style={{ ...card, overflow: "hidden" }}>
        <div className="flex gap-1" style={{ padding: "0 12px", background: C.surface, borderBottom: `1px solid ${C.lineL}`, overflowX: "auto" }}>
          {tabs.map(([key, label, Icon, n]) => {
            const on = filters.tab === key;
            return (
              <button key={key} onClick={() => set("tab", key)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "13px 14px",
                fontSize: 12, fontWeight: 700, background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
                color: on ? C.blue : C.muted, borderBottom: `2.5px solid ${on ? C.blue : "transparent"}`, marginBottom: -1 }}>
                <Icon size={13} />{label}
                {n !== undefined && <span style={{ background: on ? C.blue : "#fff", color: on ? "#fff" : C.muted, borderRadius: 9999, padding: "1px 8px", fontSize: 10 }}>{n}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5" style={{ padding: 14, borderBottom: `1px solid ${C.surface}` }}>
          <div style={{ position: "relative", flex: "1 1 220px", maxWidth: 320 }}>
            <Search size={14} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: C.muted }} />
            <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Rechercher"
              placeholder={filters.tab === "paiements" ? "Référence, commande, PDV…" : "Commande ou point de vente…"} style={{ ...inputStyle, paddingLeft: 32 }} />
          </div>
          {filters.tab !== "pdv" && (
            <Select value={filters.pos} onChange={(e) => set("pos", e.target.value === "all" ? "all" : Number(e.target.value))} style={control} aria-label="Point de vente">
              <option value="all">Tous les points de vente</option>
              {overview?.points_of_sale.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}
          {filters.tab === "rapprochement" && (
            <>
              <Select value={filters.reco} onChange={(e) => set("reco", e.target.value as "all" | RecoKey)} style={control} aria-label="Statut de rapprochement">
                <option value="all">Tous les statuts{k ? ` (${k.orders})` : ""}</option>
                {RECO_KEYS.map((key) => <option key={key} value={key}>{RECO[key].label}{counts ? ` (${counts[key] ?? 0})` : ""}</option>)}
              </Select>
              <label className="inline-flex items-center gap-1.5" style={{ fontSize: 12, color: C.sub, fontWeight: 600 }}>
                <input type="checkbox" checked={filters.overdueOnly} onChange={(e) => set("overdueOnly", e.target.checked)} style={{ accentColor: C.blue }} /> En retard seulement
              </label>
            </>
          )}
          {filters.tab === "paiements" && (
            <>
              <Select value={filters.payStatus} onChange={(e) => set("payStatus", e.target.value as "all" | PayStatus)} style={control} aria-label="Statut du paiement">
                <option value="all">Tous les statuts</option>
                {(Object.keys(PAY_STATUS) as PayStatus[]).map((s) => <option key={s} value={s}>{PAY_STATUS[s].label}</option>)}
              </Select>
              <Select value={filters.method} onChange={(e) => set("method", e.target.value as "all" | MethodKey)} style={control} aria-label="Moyen de paiement">
                <option value="all">Tous les moyens</option>
                {(Object.keys(METHODS) as MethodKey[]).map((m) => <option key={m} value={m}>{METHODS[m].label}</option>)}
              </Select>
            </>
          )}
          {filters.tab !== "paiements" && (
            <>
              <Select value={filters.periodDays ?? "all"} onChange={(e) => set("periodDays", e.target.value === "all" ? null : Number(e.target.value))} style={control} aria-label="Période des commandes">
                <option value="30">Commandes des 30 jours</option>
                <option value="90">Commandes des 90 jours</option>
                <option value="180">Commandes des 180 jours</option>
                <option value="365">Commandes des 12 mois</option>
                <option value="all">Tout l&apos;historique</option>
              </Select>
              <button onClick={() => setShowParams((s) => !s)} style={{ ...btnGhost, ...(showParams ? { borderColor: C.blue, background: C.pale } : {}) }}>
                <SlidersHorizontal size={13} /> Échéance
              </button>
            </>
          )}
          <button onClick={exportCsv} style={{ ...btnGhost, marginLeft: "auto" }}><Download size={13} /> Exporter CSV</button>
        </div>
        {showParams && filters.tab !== "paiements" && (
          <div className="flex flex-wrap items-center gap-3.5" style={{ padding: "12px 14px", background: C.pale, borderBottom: `1px solid ${C.surface}` }}>
            <label className="flex items-center gap-2" style={{ fontSize: 11, fontWeight: 700, color: C.sub }}>
              Délai de paiement accordé
              <input type="number" min={0} max={365} value={filters.termDays}
                onChange={(e) => set("termDays", Math.max(0, Math.min(365, Number(e.target.value) || 0)))} style={{ ...inputStyle, width: 80 }} />
              jours après la date de commande
            </label>
            <span style={{ fontSize: 11, color: C.muted }}>Une commande non soldée devient « en retard » au-delà de cette échéance.</span>
          </div>
        )}

        <div style={{ opacity: loading ? 0.55 : 1, transition: "opacity 0.15s" }}>
          {filters.tab === "rapprochement" && (
            <ReceivablesTable rows={(rows?.results ?? []) as OrderRow[]} filtered={filtered}
              onCollect={(orderId) => setModal({ mode: "record", orderId })} />
          )}
          {filters.tab === "paiements" && (
            <PaymentsTable rows={(rows?.results ?? []) as Payment[]} filtered={filtered} onStatus={setStatus} onSync={sync}
              onRetry={(orderId) => setModal({ mode: "request", orderId })} />
          )}
          {filters.tab === "pdv" && (
            <PosTable rows={(rows?.results ?? []) as PosRow[]}
              onOpen={(posId) => { setRows(null); setFilters((f) => ({ ...f, tab: "rapprochement", pos: posId })); setPage(1); }} />
          )}
        </div>
        <Pager page={page} pages={pageCount(total, PAGE_SIZE)} count={total} size={PAGE_SIZE} onPage={setPage} />
      </div>

      <div className="flex items-start gap-2" style={{ ...card, padding: "10px 14px", fontSize: 11, color: C.muted, lineHeight: 1.5 }}>
        <Clock size={13} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          Les demandes de paiement sont transmises au partenaire de l&apos;opérateur choisi (Wave, Orange Money, MTN MoMo) dès qu&apos;il est raccordé ;
          le statut se met à jour à sa notification. Les commandes annulées ne comptent pas dans le facturé ; une commande annulée déjà payée apparaît « À rembourser ».
        </span>
      </div>

      {modal && (
        <PaymentModal mode={modal.mode} filters={filters} initialOrderId={modal.orderId}
          onClose={() => setModal(null)} onCreated={afterChange} />
      )}
    </div>
  );
}
