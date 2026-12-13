"use client";
/**
 * Menu Commandes : indicateurs, commandes du réseau (paginées par le serveur) et « Passer une commande »
 * (secondaire → principal, boutique / pushcart → distributeur ; stock réservé chez le fournisseur, reçu à la livraison).
 *   logic.ts     types, libellés, paramètres de requête, panier (testés : npm test)
 *   api.ts       appels /orders/…, /me/, catalogue      parts.tsx   pastilles, boutons, champs, fenêtre
 *   tables.tsx   tableau des commandes                  catalog.tsx catalogue et barre de panier
 *   pickers.tsx  choix des produits                     modals.tsx  saisie, détails, affectation
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, CheckCircle2, Clock, List, Loader2, Package, PackageX, RefreshCw, Settings2, ShieldCheck, ShoppingCart,
  Wallet, XCircle } from "lucide-react";
import { KpiCard, P, card } from "../ui/kit";
import { changeStatus, deleteOrder, fetchOrder, fetchOrders, fetchOverview, fetchProfile, fetchReferences } from "./api";
import { CancelModal, CancelReasons, PolicyPanel, SchedulesPanel } from "./rules";
import { DEFAULT_FILTERS, hasAnyFilter, kpisFrom, type Filters, type MobileVendor, type Order,
  type OrderStatus, type Overview, type Page, type UserProfile } from "./logic";
import { ErrorBanner, GlobalStyles, ImageZoomModal } from "./parts";
import { OrdersTableView } from "./tables";
import { AssignVendorModal, OrderDetailsModal } from "./modals";
import { PlaceOrderPanel } from "./place";
import { useRights } from "../ui/rights";

const OrderManagement: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [rows, setRows] = useState<Page<Order> | null>(null);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [mobileVendors, setMobileVendors] = useState<MobileVendor[]>([]);
  const [activeTab, setActiveTab] = useState<"received" | "create" | "rules" | "schedules">("received");
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null);
  const [assigning, setAssigning] = useState<Order | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const userRole = userProfile?.profile?.role;
  const can = useRights("commande");
  const canView = can("view") || Boolean(userRole?.vuecommande);
  const canCreate = can("create") || Boolean(userRole?.createcommande);

  /* ── Chargements ── */
  const loadOverview = useCallback(async () => {
    try { setOverview(await fetchOverview()); } catch (e: any) { setError(e.message); }
  }, []);

  const lastRequest = useRef(0);
  const loadRows = useCallback(async () => {
    if (!canView) return;
    const id = ++lastRequest.current;
    setRowsLoading(true);
    try {
      const data = await fetchOrders(filters, page);
      if (id === lastRequest.current) setRows(data); // une requête plus récente a pris le relais sinon
    } catch (e: any) { setError(e.message); }
    finally { if (id === lastRequest.current) setRowsLoading(false); }
  }, [canView, filters, page]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const profile = await fetchProfile();
      setUserProfile(profile);
      const refs = await fetchReferences();
      setMobileVendors(refs.vendors);
      await loadOverview();
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  }, [loadOverview]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { loadRows(); }, [loadRows]);

  const refresh = () => { fetchData(); loadRows(); };
  const afterChange = () => { loadOverview(); loadRows(); };

  // Recherche : envoyée au serveur 300 ms après la dernière frappe.
  const applyFilters = useCallback((f: Partial<Filters>) => { setFilters((prev) => ({ ...prev, ...f })); setPage(1); }, []);
  useEffect(() => {
    const t = setTimeout(() => { if (searchInput !== filters.search) applyFilters({ search: searchInput }); }, 300);
    return () => clearTimeout(t);
  }, [searchInput, filters.search, applyFilters]);
  const resetFilters = () => { setSearchInput(""); setFilters(DEFAULT_FILTERS); setPage(1); };

  /* ── Actions ── */
  // Commande rechargée après une action (validation, reliquat…) ; la liste et les indicateurs suivent
  const reloadOrder = async (orderId: number, fresh?: Order) => {
    try {
      const o = fresh && fresh.id === orderId ? fresh : await fetchOrder(orderId);
      if (detailsOrder?.id === orderId) setDetailsOrder(o);
      afterChange();
    } catch (e: any) { setError(e.message); }
  };

  const updateOrderStatus = async (orderId: number, newStatus: OrderStatus, reason?: string) => {
    if (newStatus === "delivered" && !window.confirm("Confirmer la livraison ? Le stock de l'acheteur augmente des quantités commandées ; ce qui manque devient un reliquat.")) return;
    if (newStatus === "cancelled" && !reason) {
      const o = detailsOrder?.id === orderId ? detailsOrder : rows?.results.find((x) => x.id === orderId);
      if (o) setCancelling(o);
      return;
    }
    try {
      await changeStatus(orderId, newStatus, undefined, reason);
      if (newStatus === "cancelled") { setCancelling(null); await reloadOrder(orderId); return; }
      setRows((prev) => (prev ? { ...prev, results: prev.results.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)) } : prev));
      if (detailsOrder?.id === orderId) setDetailsOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
      loadOverview();
    } catch (err: any) { setError(err.message); }
  };

  const handleDelete = async (orderId: number) => {
    if (!window.confirm("Supprimer cette commande ?")) return;
    try {
      await deleteOrder(orderId).catch(() => { throw new Error("Échec de la suppression."); });
      if (detailsOrder?.id === orderId) setDetailsOrder(null);
      afterChange();
    } catch (err: any) { setError(err.message); }
  };

  // Le contenu d'une commande ne se modifie pas : on l'annule (stock rendu) et on en passe une nouvelle.
  const handleEdit = (order: Order) => setDetailsOrder(order);
  const openBlankOrder = () => setActiveTab("create");

  /* ── Chargement ── */
  if (loading && !userProfile) return (
    <div className="ord-root" style={{ ...card, padding: 56, textAlign: "center" }}>
      <GlobalStyles />
      <Loader2 size={32} className="ord-spin" style={{ color: P.blue, margin: "0 auto 12px" }} />
      <p style={{ color: P.textSub, fontWeight: 600, fontSize: 13, margin: 0 }}>Chargement des commandes…</p>
    </div>
  );

  /* ── Accès refusé ── */
  if (!loading && !canView && !canCreate) return (
    <div className="ord-root" style={{ ...card, padding: 48, textAlign: "center", maxWidth: 440, margin: "24px auto" }}>
      <GlobalStyles />
      <div style={{ width: 56, height: 56, background: "#FEF0ED", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
        <XCircle size={28} color={P.red} />
      </div>
      <h2 style={{ fontSize: 17, fontWeight: 800, color: P.text, margin: "0 0 8px" }}>Accès refusé</h2>
      <p style={{ fontSize: 13, color: P.muted, lineHeight: 1.6, margin: 0 }}>
        Vous n'avez pas les permissions pour accéder à la gestion des commandes. Contactez votre administrateur.
      </p>
      {error && <p style={{ fontSize: 12, color: "#9A2D10", margin: "12px 0 0" }}>{error}</p>}
    </div>
  );

  const showTabs = canView && canCreate;
  const k = overview ? kpisFrom(overview) : null;
  const kpis = [
    { label: "Total commandes", value: k ? k.total.value : "…", sub: k?.total.sub, icon: Package, color: P.blue },
    { label: "En attente", value: k ? k.pending.value : "…", sub: k?.pending.sub, icon: Clock, color: P.orange },
    { label: "Livrées", value: k ? k.delivered.value : "…", sub: k?.delivered.sub, icon: CheckCircle2, color: P.green },
    { label: "Chiffre d'affaires", value: k ? k.revenue.value : "…", sub: k?.revenue.sub, icon: Wallet, color: P.purple },
    ...(overview?.to_approve ? [{ label: "À valider", value: overview.to_approve, sub: "Au-delà du seuil du fournisseur", icon: ShieldCheck, color: P.orange }] : []),
    ...(overview?.backorders ? [{ label: "Reliquats à livrer", value: overview.backorders, sub: "Commandes avec une quantité encore due", icon: PackageX, color: P.blue }] : []),
  ];

  return (
    <div className="ord-root" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <GlobalStyles />

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

      {/* Bandeau */}
      <div style={{ background: P.banner, borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between",
        gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ maxWidth: 620 }}>
          <p style={{ color: "rgba(200,230,248,0.9)", fontSize: 12, fontWeight: 600, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 7 }}>
            <ShoppingCart size={15} style={{ color: P.blueL }} /> LanfiaLink Connect
          </p>
          <h2 style={{ color: "#fff", fontSize: 18, fontWeight: 800, margin: 0 }}>Gestion des commandes</h2>
          <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, margin: "6px 0 0", lineHeight: 1.5 }}>
            {userProfile?.username
              ? <>Connecté : <strong style={{ color: "#fff" }}>{userProfile.username}</strong>{userRole?.name && <> — {userRole.name}</>}</>
              : "Commandes de votre réseau : approvisionnement des secondaires et commandes des boutiques et pushcarts."}
          </p>
        </div>
        <button className="ord-btn" onClick={refresh}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 10, border: "none",
            background: "rgba(255,255,255,0.16)", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
          {loading || rowsLoading ? <Loader2 size={13} className="ord-spin" /> : <RefreshCw size={13} />} Actualiser
        </button>
      </div>

      {/* Indicateurs (calculés par le serveur sur toutes les commandes du périmètre) */}
      {canView && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
          {kpis.map((x) => <KpiCard key={x.label} icon={x.icon} label={x.label} value={x.value} sub={x.sub} color={x.color} />)}
        </div>
      )}
      {canView && overview?.cancel_reasons && <CancelReasons rows={overview.cancel_reasons} />}

      {/* Panneau principal */}
      <div style={{ ...card, overflow: "hidden" }}>
        {showTabs && (
          <div role="tablist" style={{ display: "flex", gap: 4, padding: "0 12px", background: P.surface, borderBottom: `1px solid ${P.warmL}`, overflowX: "auto" }}>
            {[
              { key: "received", label: "Commandes", icon: List, badge: overview?.total },
              { key: "create", label: "Passer une commande", icon: ShoppingCart, badge: undefined },
              { key: "schedules", label: "Commandes programmées", icon: CalendarClock, badge: undefined },
              { key: "rules", label: "Règles de commande", icon: Settings2, badge: undefined },
            ].map(({ key, label, icon: Icon, badge }) => {
              const isActive = activeTab === key;
              return (
                <button key={key} role="tab" aria-selected={isActive} onClick={() => setActiveTab(key as typeof activeTab)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "13px 14px", fontSize: 12, fontWeight: 700, background: "none", border: "none",
                    cursor: "pointer", borderBottom: `2.5px solid ${isActive ? P.blue : "transparent"}`, color: isActive ? P.blue : P.muted,
                    marginBottom: -1, fontFamily: "inherit", whiteSpace: "nowrap" }}>
                  <Icon size={14} />{label}
                  {badge !== undefined && (
                    <span style={{ padding: "1px 8px", borderRadius: 9999, fontSize: 10, fontWeight: 700, background: isActive ? P.blue : "#fff", color: isActive ? "#fff" : P.muted }}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {(canView && (!showTabs || activeTab === "received")) && (
          <OrdersTableView orders={rows?.results ?? []} count={rows?.count ?? 0} totalOrders={overview?.total ?? rows?.count ?? 0}
            page={page} onPage={setPage} filters={filters} searchInput={searchInput} onSearch={setSearchInput}
            onFilter={applyFilters} onReset={resetFilters} hasAnyFilter={hasAnyFilter({ ...filters, search: searchInput })}
            loading={rowsLoading && !rows} userRole={{ ...userRole, createcommande: canCreate, canDelete: can("delete") } as any}
            onView={setDetailsOrder} onEdit={handleEdit} onDelete={handleDelete} onNewOrder={openBlankOrder} />
        )}
        {(canCreate && (!showTabs || activeTab === "create")) && <PlaceOrderPanel onPlaced={afterChange} />}
        {showTabs && activeTab === "schedules" && <SchedulesPanel />}
        {showTabs && activeTab === "rules" && <PolicyPanel />}
      </div>

      {/* Modales */}
      {detailsOrder && <OrderDetailsModal order={detailsOrder} canEdit={can("delete")} canUpdate={can("update")} canPrint={can("export")} onClose={() => setDetailsOrder(null)} onEdit={handleEdit} onDelete={handleDelete} onStatusChange={updateOrderStatus} onAssign={(order) => { setAssigning(order); setDetailsOrder(null); }} onZoom={setZoomImage}
        onChanged={(o) => reloadOrder(detailsOrder.id, o)} />}
      {cancelling && <CancelModal order={cancelling} onClose={() => setCancelling(null)} onConfirm={async (reason) => { await changeStatus(cancelling.id, "cancelled", undefined, reason); setCancelling(null); await reloadOrder(cancelling.id); }} />}
      {assigning && <AssignVendorModal order={assigning} vendors={mobileVendors} onClose={() => setAssigning(null)} onDone={(o) => { setAssigning(null); setDetailsOrder(o); refresh(); }} />}
      {zoomImage && <ImageZoomModal src={zoomImage} onClose={() => setZoomImage(null)} />}
    </div>
  );
};

export default OrderManagement;
