"use client";
// Vues du module Stock : vue d'ensemble, mouvements, analyses.
import React from "react";
import { AlertTriangle, BarChart3, CheckCircle, Clock, Database, Package, Plus, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { CardTitle, KpiCard, P, Pager, card } from "../ui/kit";
import { MOVEMENTS_PAGE_SIZE, PRODUCT_STATUS, movInfo, movementProduct, movementUser } from "./logic";
import { EmptyBlock, Pill, PrimaryBtn, SecondaryBtn } from "./parts";
import { type StockViewProps } from "./useStock";
import { ProductThumb } from "../ui/ProductThumb";

/** Vue d'ensemble : indicateurs, alertes, mouvements récents, répartition par statut. */
export function OverviewView({ kpis, overviewData, products, recentMovements, setActiveProductTab, setActiveView, setSearchTerm, statusCounts }: StockViewProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        {kpis.map((k) => <KpiCard key={k.label} icon={k.icon} label={k.label} value={k.value} sub={k.sub} color={k.color} />)}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        {/* Alertes critiques */}
        <div style={{ ...card, padding: 16 }}>
          <CardTitle icon={AlertTriangle} label="Produits en alerte"
            right={<Pill bg="#FBEFD6" fg="#7A4F00">{overviewData.alert_count} alerte(s)</Pill>} />
          {overviewData.critical_products.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {overviewData.critical_products.map((p, i) => (
                <div key={`${p.id}-${i}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  padding: '10px 12px', background: '#FDF6E7', borderLeft: `3px solid ${P.orange}`, borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <ProductThumb src={p.thumbnail ?? p.main_image} name={p.name} size={34} />
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</p>
                      <p style={{ margin: 0, fontSize: 11, color: P.muted }}>SKU : {p.sku ?? 'N/A'}</p>
                    </div>
                  </div>
                  <SecondaryBtn small onClick={() => { setActiveView('products'); setActiveProductTab('list'); setSearchTerm(p.sku ?? p.name); }}>
                    Voir
                  </SecondaryBtn>
                </div>
              ))}
            </div>
          ) : (
            <EmptyBlock icon={<CheckCircle size={20} color={P.green} />} title="Aucune alerte critique"
              text="Tous les produits sont à un niveau de stock correct." />
          )}
        </div>

        {/* Mouvements récents */}
        <div style={{ ...card, padding: 16 }}>
          <CardTitle icon={RefreshCw} label="Mouvements récents"
            right={<button onClick={() => setActiveView('movements')}
              style={{ background: 'none', border: 'none', color: P.blue, fontWeight: 700, cursor: 'pointer', fontSize: 12, fontFamily: 'inherit' }}>
              Voir tout</button>} />
          {recentMovements.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {recentMovements.map((m) => {
                const mi = movInfo(m.type);
                const Icon = m.type === 'entree' ? TrendingUp : m.type === 'sortie' ? TrendingDown : RefreshCw;
                return (
                  <div key={m.id} className="stk-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                    padding: '9px 10px', borderRadius: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 9, background: mi.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon size={14} style={{ color: mi.color }} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{movementProduct(m)}</p>
                        <p style={{ margin: 0, fontSize: 11, color: P.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.reason}</p>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <p style={{ margin: 0, fontWeight: 800, fontSize: 13, color: mi.color }}>{mi.sign} {m.quantity}</p>
                      <p style={{ margin: 0, fontSize: 10, color: P.muted }}>
                        {new Date(m.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · {movementUser(m)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyBlock icon={<Package size={20} color={P.gray} />} title="Aucun mouvement récent"
              text="Les entrées, sorties et ajustements apparaîtront ici." />
          )}
        </div>
      </div>

      {/* Répartition par statut */}
      <div style={{ ...card, padding: 16 }}>
        <CardTitle icon={BarChart3} label="Répartition des produits par statut" />
        {products.length === 0 ? (
          <p style={{ fontSize: 12, color: P.muted, margin: 0 }}>Aucun produit enregistré pour le moment.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            {Object.keys(PRODUCT_STATUS).map((k) => {
              const s = PRODUCT_STATUS[k];
              const n = statusCounts[k] ?? 0;
              const pct = Math.round((n / Math.max(products.length, 1)) * 100);
              return (
                <div key={k}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span style={{ fontWeight: 700, color: P.textSub }}>{s.label}</span>
                    <span style={{ fontWeight: 800, color: P.text }}>{n} <span style={{ color: P.muted, fontWeight: 500 }}>({pct} %)</span></span>
                  </div>
                  <div style={{ height: 7, borderRadius: 9, background: P.surface, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: s.dot, borderRadius: 9 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** Historique des mouvements, paginé par le serveur. */
export function MovementsView({ movements, movementsCount, movementsLoading, movementsPage, setMovementsPage, setShowMovementModal }: StockViewProps) {
  return (
    <div style={{ ...card, padding: 16 }}>
      <CardTitle icon={RefreshCw} label={`Mouvements de stock (${movementsCount})`}
        right={<PrimaryBtn onClick={() => setShowMovementModal(true)}><Plus size={13} /> Nouveau mouvement</PrimaryBtn>} />
      {movementsCount === 0 && !movementsLoading ? (
        <EmptyBlock icon={<RefreshCw size={20} color={P.gray} />} title="Aucun mouvement de stock"
          text="Enregistrez une entrée, une sortie ou un ajustement pour commencer."
          action={<PrimaryBtn onClick={() => setShowMovementModal(true)}><Plus size={13} /> Premier mouvement</PrimaryBtn>} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, opacity: movementsLoading ? 0.55 : 1 }}>
          {movements.map((m) => {
            const mi = movInfo(m.type);
            const Icon = m.type === 'entree' ? TrendingUp : m.type === 'sortie' ? TrendingDown : RefreshCw;
            return (
              <div key={m.id} className="stk-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                padding: '12px 14px', border: `1px solid ${P.surface}`, borderRadius: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: mi.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={16} style={{ color: mi.color }} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 700, color: P.text, fontSize: 13 }}>{movementProduct(m)}</p>
                    <p style={{ margin: '1px 0 4px', fontSize: 11, color: P.muted }}>{m.reason}{m.origin ? <b style={{ color: P.blueD }}> · {m.origin}</b> : null}</p>
                    <Pill bg={mi.bg} fg={mi.fg}>{mi.label}</Pill>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, fontWeight: 800, fontSize: 18, color: mi.color, fontVariantNumeric: 'tabular-nums' }}>{mi.sign} {m.quantity}</p>
                  <p style={{ margin: 0, fontSize: 11, color: P.muted }}>{new Date(m.date).toLocaleString('fr-FR')}</p>
                  <p style={{ margin: 0, fontSize: 11, color: P.blue, fontWeight: 600 }}>{movementUser(m)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div style={{ margin: '12px -16px -16px' }}>
        <Pager page={movementsPage} count={movementsCount} size={MOVEMENTS_PAGE_SIZE} onPage={setMovementsPage} />
      </div>
    </div>
  );
}

/** Analyses (à venir). */
export function AnalyticsView() {
  return (
    <div style={{ ...card, padding: 16 }}>
      <EmptyBlock icon={<TrendingUp size={22} color={P.blue} />} title="Analyses avancées"
        text="Les rapports détaillés ne sont pas encore disponibles. Ils s'appuieront sur les mouvements et la valeur du stock déjà enregistrés."
        action={
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
            {[{ icon: BarChart3, label: 'Performance' }, { icon: Database, label: 'Prévisions' }, { icon: Clock, label: 'Historique' }].map(({ icon: Icon, label }) => (
              <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 9999,
                background: P.pale, border: `1px solid ${P.warmL}`, color: P.mutedD, fontSize: 12, fontWeight: 700 }}>
                <Icon size={13} /> {label}
              </span>
            ))}
          </div>
        } />
    </div>
  );
}
