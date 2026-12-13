"use client";
// Tableau des commandes reçues : recherche, filtres, tri et pagination sont faits par le serveur.
import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Eye, MapPin, Package, PackageSearch, Plus, Search, Trash2, X } from "lucide-react";
import { P, card, inputStyle as inp, thStyle } from "../ui/kit";
import { ORDERS_PER_PAGE, STATUS_CONFIG, formatCurrency, formatDate, getOrderPosList, pageCount, paginationRange,
  type Filters, type Order, type Ordering, type Period, type UserRole } from "./logic";
import { ActionBtn, BtnPrimary, BtnSecondary, EmptyState, PagBtn, Pill, PriorityBadge, StatusBadge } from "./parts";
import { Select } from "../ui/inputs";

export const OrdersTableView: React.FC<{
  orders: Order[]; count: number; totalOrders: number; page: number; onPage: (p: number) => void;
  filters: Filters; searchInput: string; onSearch: (v: string) => void; onFilter: (f: Partial<Filters>) => void;
  onReset: () => void; hasAnyFilter: boolean; loading: boolean; userRole?: UserRole;
  onView: (order: Order) => void; onEdit: (order: Order) => void;
  onDelete: (id: number) => void; onNewOrder: () => void;
}> = ({ orders, count, totalOrders, page, onPage, filters, searchInput, onSearch, onFilter, onReset, hasAnyFilter, loading,
  userRole, onView, onDelete, onNewOrder }) => {
  const [selected, setSelected] = useState<number[]>([]);
  const totalPages = pageCount(count, ORDERS_PER_PAGE);
  // La sélection porte sur la page affichée.
  const allSelected = orders.length > 0 && orders.every(o => selected.includes(o.id));
  const toggleSelect = (id: number) => setSelected(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const toggleAll = () => setSelected(allSelected ? [] : orders.map(o => o.id));
  const resetFilters = () => { onReset(); };
  const selectStyle: React.CSSProperties = { ...inp, width: 'auto', height: 36, cursor: 'pointer' };
  const sortKey = filters.ordering.replace('-', ''), sortDir = filters.ordering.startsWith('-') ? 'desc' : 'asc';

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Barre d'outils */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
          <Search size={14} color={P.muted} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
          <input type="text" placeholder="Rechercher une commande ou un point de vente…" aria-label="Rechercher" value={searchInput}
            onChange={(e) => onSearch(e.target.value)} style={{ ...inp, height: 36, paddingLeft: 32 }} />
        </div>
        <Select value={filters.status} onChange={(e) => onFilter({ status: e.target.value as Filters['status'] })} aria-label="Statut" style={selectStyle}>
          <option value="all">Tous les statuts</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Select value={filters.period} onChange={(e) => onFilter({ period: e.target.value as Period })} aria-label="Période" style={selectStyle}>
          <option value="all">Toutes les dates</option>
          <option value="today">Aujourd'hui</option>
          <option value="week">Cette semaine</option>
          <option value="month">Ce mois</option>
        </Select>
        <Select value={`${sortKey}-${sortDir}`} onChange={(e) => { const [k, d] = e.target.value.split('-'); onFilter({ ordering: `${d === 'desc' ? '-' : ''}${k}` as Ordering }); }} aria-label="Tri" style={selectStyle}>
          <option value="date-desc">Plus récentes</option>
          <option value="date-asc">Plus anciennes</option>
          <option value="total-desc">Montant décroissant</option>
          <option value="total-asc">Montant croissant</option>
        </Select>
        {hasAnyFilter && <BtnSecondary onClick={resetFilters} style={{ padding: '8px 12px' }}><X size={12} /> Réinitialiser</BtnSecondary>}
        {userRole?.createcommande && (
          <div style={{ marginLeft: 'auto' }}>
            <BtnPrimary onClick={onNewOrder}><Plus size={14} /> Nouvelle commande</BtnPrimary>
          </div>
        )}
      </div>

      {/* Bandeau de sélection */}
      {selected.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 14px', background: P.pale, borderRadius: 10, border: `1px solid ${P.warm}` }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: P.blueD }}>{selected.length} commande(s) sélectionnée(s)</span>
          <button onClick={() => setSelected([])} style={{ background: '#fff', border: `1px solid ${P.warm}`, cursor: 'pointer', fontSize: 12, color: P.mutedD, fontWeight: 700, padding: '4px 10px', borderRadius: 8, fontFamily: 'inherit' }}>Désélectionner</button>
        </div>
      )}

      {/* Tableau */}
      <div style={{ ...card, overflow: 'hidden', boxShadow: 'none' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: P.surface, borderBottom: `1px solid ${P.warmL}` }}>
                <th style={{ ...thStyle, width: 36 }}>
                  <input type="checkbox" aria-label="Tout sélectionner" checked={allSelected} onChange={toggleAll} style={{ cursor: 'pointer', accentColor: P.blue }} />
                </th>
                {['Commande', 'Point(s) de vente', 'Date', 'Statut', 'Priorité', 'Total', 'Actions'].map(h => (
                  <th key={h} style={{ ...thStyle, textAlign: h === 'Total' ? 'right' : 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody style={{ opacity: loading ? 0.55 : 1, transition: 'opacity 0.15s' }}>
              {orders.length === 0 ? (
                <tr><td colSpan={8}>
                  {loading ? null : totalOrders === 0 ? (
                    <EmptyState icon={Package} title="Aucune commande pour le moment" text="Créez votre première commande depuis le catalogue ou le bouton ci-dessus." />
                  ) : (
                    <EmptyState icon={PackageSearch} title="Aucune commande ne correspond" text="Essayez d'ajuster votre recherche ou vos filtres."
                      action={hasAnyFilter ? <BtnSecondary onClick={resetFilters}>Réinitialiser les filtres</BtnSecondary> : undefined} />
                  )}
                </td></tr>
              ) : orders.map(order => {
                const posList = getOrderPosList(order);
                const primaryPos = posList[0];
                const isSel = selected.includes(order.id);
                return (
                  <tr key={order.id} className="ord-row"
                    style={{ borderTop: `1px solid ${P.surface}`, background: isSel ? 'rgba(79,179,232,0.08)' : undefined }}>
                    <td style={{ padding: '11px 14px' }}>
                      <input type="checkbox" aria-label={`Sélectionner CMD-${order.id}`} checked={isSel} onChange={() => toggleSelect(order.id)} style={{ cursor: 'pointer', accentColor: P.blue }} />
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <Pill bg={P.pale} fg={P.blueD}>CMD-{order.id}</Pill>
                      <p style={{ fontSize: 10, color: P.muted, margin: '3px 0 0' }}>{order.items.length} article(s)</p>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <p style={{ fontWeight: 700, color: P.text, display: 'flex', alignItems: 'center', gap: 5, margin: 0 }}>
                        <MapPin size={11} color={P.blue} /> {primaryPos?.name || '—'}
                      </p>
                      {primaryPos?.address && <p style={{ fontSize: 10, color: P.muted, margin: '2px 0 0', maxWidth: 170, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{primaryPos.address}</p>}
                      {posList.length > 1 && (
                        <span title={posList.slice(1).map(p => p.name).join(', ')}
                          style={{ display: 'inline-block', marginTop: 4, fontSize: 10, fontWeight: 700, color: P.blueD, background: P.pale, borderRadius: 9999, padding: '1px 7px' }}>
                          +{posList.length - 1} autre{posList.length - 1 > 1 ? 's' : ''}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <p style={{ fontWeight: 600, color: P.text, margin: 0 }}>{formatDate(order.date)}</p>
                      <p style={{ fontSize: 10, color: P.muted, margin: '2px 0 0' }}>Livr. {formatDate(order.delivery_date)}</p>
                    </td>
                    <td style={{ padding: '11px 14px' }}><StatusBadge status={order.status} /></td>
                    <td style={{ padding: '11px 14px' }}><PriorityBadge priority={order.priority} /></td>
                    <td style={{ padding: '11px 14px', fontWeight: 800, color: P.blueD, textAlign: 'right', whiteSpace: 'nowrap' }}>{formatCurrency(order.total)}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <ActionBtn onClick={() => onView(order)} title="Détails"><Eye size={14} color={P.blueD} /></ActionBtn>
                        {(userRole as any)?.canDelete && ['pending', 'cancelled'].includes(order.status) && <>
                          <ActionBtn danger onClick={() => onDelete(order.id)} title="Supprimer"><Trash2 size={14} color={P.red} /></ActionBtn>
                        </>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {count > 0 && (
          <div style={{ padding: '11px 16px', borderTop: `1px solid ${P.warmL}`, background: P.surface, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 12, color: P.muted, fontWeight: 600 }}>
              {(page - 1) * ORDERS_PER_PAGE + 1}–{Math.min(page * ORDERS_PER_PAGE, count)} sur {count}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <PagBtn onClick={() => onPage(Math.max(1, page - 1))} disabled={page === 1}><ChevronLeft size={14} /></PagBtn>
              {paginationRange(page, totalPages).map((p, i) =>
                p === '...'
                  ? <span key={`ellipsis-${i}`} style={{ padding: '0 6px', color: P.muted, fontSize: 12, fontWeight: 600 }}>…</span>
                  : <PagBtn key={p} onClick={() => onPage(p as number)} active={page === p}>{p}</PagBtn>
              )}
              <PagBtn onClick={() => onPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}><ChevronRight size={14} /></PagBtn>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
