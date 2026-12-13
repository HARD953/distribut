"use client";
/**
 * Menu Stock : vue d'ensemble, produits / variantes / formats / catégories, mouvements, saisies.
 *   logic.ts     types, libellés, filtres, contrôles (testés : npm test)
 *   useStock.ts  état, chargements, actions      parts.tsx  petits éléments
 *   views.tsx    vue d'ensemble, mouvements, analyses    products.tsx  onglets du catalogue    modals.tsx  saisies
 * L'historique des mouvements est paginé par le serveur ; le catalogue reste chargé une fois (listes de choix).
 */
import { navKicker } from "../ui/navigation";
import React from "react";
import { AlertCircle, BarChart3, CheckCircle, Loader2, Package, Plus, RefreshCw, TrendingUp, X } from "lucide-react";
import { P, card } from "../ui/kit";
import { useStock } from "./useStock";
import { GLOBAL_CSS, Tabs } from "./parts";
import { AnalyticsView, MovementsView, OverviewView } from "./views";
import { ProductsView } from "./products";
import { StockModals } from "./modals";

const StockManagement = () => {
  const s = useStock();
  const { activeView, error, fetchData, isLoading, movementsCount, products, setActiveProductTab, setActiveView, setError, setShowMovementModal, setToast, toast, variants } = s;

  return (
    <div className="stk-root" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <style>{GLOBAL_CSS}</style>

      {/* Toast */}
      {toast && (
        <div role="status" style={{ position: 'fixed', top: 20, right: 20, zIndex: 100, display: 'flex', alignItems: 'center', gap: 10,
          padding: '11px 14px', borderRadius: 12, fontSize: 13, fontWeight: 700, color: P.text, background: '#fff',
          border: `1px solid ${P.warmL}`, borderLeft: `4px solid ${toast.type === 'success' ? P.green : P.red}`,
          boxShadow: '0 10px 30px rgba(10,21,32,0.18)', animation: 'stkToast 0.2s ease-out' }}>
          {toast.type === 'success'
            ? <CheckCircle size={15} color={P.green} />
            : <AlertCircle size={15} color={P.red} />}
          {toast.message}
          <button onClick={() => setToast(null)} aria-label="Fermer"
            style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', color: P.muted, padding: 0 }}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Erreur */}
      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#FEF0ED',
          border: '1px solid #F5C4B3', borderRadius: 12, fontSize: 13, color: '#9A2D10' }}>
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, fontWeight: 600 }}>{error}</span>
          <button onClick={() => setError(null)} aria-label="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9A2D10', display: 'flex' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Bandeau */}
      <div style={{ background: P.banner, borderRadius: 16, padding: 20, display: 'flex', justifyContent: 'space-between',
        gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ maxWidth: 620 }}>
          <p style={{ color: 'rgba(200,230,248,0.9)', fontSize: 12, fontWeight: 600, margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Package size={15} style={{ color: P.blueL }} /> {navKicker("stocks")}
          </p>
          <h2 style={{ color: '#fff', fontSize: 18, fontWeight: 800, margin: 0 }}>Gestion de stock</h2>
          <p style={{ color: 'rgba(200,230,248,0.85)', fontSize: 12, margin: '6px 0 0', lineHeight: 1.5 }}>
            Produits, variantes, formats et mouvements : suivez les niveaux de stock de chaque distributeur.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ padding: '6px 12px', borderRadius: 9999, fontSize: 11, fontWeight: 700, background: 'rgba(255,255,255,0.14)', color: '#E8F4FB' }}>
            {products.length} produit(s)
          </span>
          <button className="stk-btn" onClick={fetchData}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 10, border: 'none',
              background: 'rgba(255,255,255,0.16)', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
            {isLoading ? <Loader2 size={13} className="stk-spin" /> : <RefreshCw size={13} />} Actualiser
          </button>
          <button className="stk-btn" onClick={() => setShowMovementModal(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 10, border: 'none',
              background: P.blue, color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
            <Plus size={13} /> Nouveau mouvement
          </button>
        </div>
      </div>

      {/* Navigation principale */}
      <div style={{ ...card, padding: '0 12px' }}>
        <Tabs active={activeView} onChange={(id) => { setActiveView(id as any); if (id === 'products') setActiveProductTab('list'); }} tabs={[
          { id: 'overview',  label: "Vue d'ensemble", icon: BarChart3 },
          { id: 'products',  label: 'Produits',       icon: Package, count: products.length },
          { id: 'movements', label: 'Mouvements',     icon: RefreshCw, count: movementsCount },
          { id: 'analytics', label: 'Analyses',       icon: TrendingUp },
        ]} />
      </div>

      {/* Contenu */}
      {isLoading && products.length === 0 && variants.length === 0 ? (
        <div style={{ ...card, padding: 56, textAlign: 'center' }}>
          <Loader2 size={32} className="stk-spin" style={{ color: P.blue, margin: '0 auto 12px' }} />
          <p style={{ fontSize: 13, color: P.textSub, fontWeight: 600, margin: 0 }}>Chargement de l'inventaire…</p>
        </div>
      ) : (
        <>
          {activeView === 'overview'  && <OverviewView {...s} />}
          {activeView === 'products'  && <ProductsView {...s} />}
          {activeView === 'movements' && <MovementsView {...s} />}
          {activeView === 'analytics' && <AnalyticsView />}
        </>
      )}

      <p style={{ textAlign: 'center', fontSize: 11, color: P.muted, margin: 0 }}>
        © {new Date().getFullYear()} LanfiaLink · Côte d'Ivoire · ISO 27001
      </p>

      {/* ══════════════ MODALES ══════════════ */}
      <StockModals {...s} />
    </div>
  );
};

export default StockManagement;
