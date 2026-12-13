"use client";
// Fenêtres de saisie du module Commandes : nouvelle commande, modification, détails, affectation à un vendeur.
import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, Clock, CreditCard, Download, Edit, FileText, History, MapPin, Package, Plus, RotateCcw, ShoppingCart, Store,
  Target, Trash2, Truck, Users } from "lucide-react";
import { P, card, inputStyle as inp, thStyle } from "../ui/kit";
import { STATUS_CONFIG, formatCurrency, formatDate, getOrderPosList, itemsTotal, newOrderError,
  printableOrder, type MobileVendor, type NewOrder, type NewOrderItem, type Order, type OrderStatus,
  type PointOfSale, type Priority, type ProductVariant } from "./logic";
import { assignOrder, createOrder, fetchHistory, updateOrder, type HistoryEvent } from "./api";
import { BtnDanger, BtnPrimary, BtnSecondary, EmptyState, ErrorBanner, FormInput, FormSelect, ModalWrapper, Pill, PosBadge,
  PriorityBadge, ProductImage, SectionTitle, StatusBadge, lbl } from "./parts";
import { OrderItemsEditor } from "./pickers";
import { OrderFollowUp } from "./rules";
import { LoadGauge } from "../ui/LoadGauge";
import { Select } from "../ui/inputs";

// ─── Modale : nouvelle commande ────────────────────────────────────────────────

export const AddOrderModal: React.FC<{
  onClose: () => void; onCreated: (order: Order) => void;
  productVariants: ProductVariant[]; pointsOfSale: PointOfSale[];
  initialItems?: NewOrderItem[];
  onZoom?: (src: string) => void;
}> = ({ onClose, onCreated, productVariants, pointsOfSale, initialItems, onZoom }) => {
  const [form, setForm] = useState<NewOrder>({
    point_of_sale_id: null, date: new Date().toISOString().split('T')[0], delivery_date: '',
    priority: 'medium', notes: '', items: initialItems && initialItems.length ? initialItems : [],
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleItemChange = (index: number, field: keyof NewOrderItem, value: any) => {
    setForm(prev => {
      const items = [...prev.items];
      items[index] = { ...items[index], [field]: value };
      if (field === 'product_variant_id') {
        const variant = productVariants.find(v => v.id === value);
        items[index].price = variant?.price ?? '0';
      }
      return { ...prev, items };
    });
  };

  const orderTotal = itemsTotal(form.items);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    const invalid = newOrderError(form, productVariants);
    if (invalid) return setError(invalid);
    try {
      setSubmitting(true);
      onCreated(await createOrder(form)); onClose();
    } catch (err: any) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  return (
    <ModalWrapper onClose={onClose} title="Nouvelle commande" subtitle="Créer une commande pour un point de vente" icon={Plus}
      footer={<>
        <div style={{ marginRight: 'auto', fontSize: 12, color: P.muted, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
          Total : <strong style={{ fontSize: 15, color: P.text }}>{formatCurrency(orderTotal)}</strong>
        </div>
        <BtnSecondary type="button" onClick={onClose}>Annuler</BtnSecondary>
        <BtnPrimary type="submit" form="add-order-form" loading={submitting} loadingText="Création…"><Plus size={13} /> Créer la commande</BtnPrimary>
      </>}>
      <form id="add-order-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
        {initialItems && initialItems.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px', borderRadius: 10, background: '#DCF5EC', fontSize: 12, color: '#044D38', fontWeight: 600 }}>
            <ShoppingCart size={14} /> {initialItems.length} article(s) importé(s) depuis votre panier — il ne reste plus qu'à choisir le point de vente.
          </div>
        )}
        {pointsOfSale.length === 0 ? (
          <EmptyState icon={Store} title="Aucun point de vente disponible" text="Aucun distributeur secondaire n'est enregistré. Ajoutez-en un pour pouvoir créer une commande." />
        ) : (
          <FormSelect label="Point de vente (distributeur secondaire)" required value={form.point_of_sale_id || ''} onChange={(v) => setForm(p => ({ ...p, point_of_sale_id: parseInt(v) || null }))}>
            <option value="">Sélectionner un point de vente</option>
            {pointsOfSale.map(pos => <option key={pos.id} value={pos.id}>{pos.name}{pos.address ? ` — ${pos.address}` : ''}</option>)}
          </FormSelect>
        )}
        <div className="ord-grid-3">
          <FormSelect label="Priorité" required value={form.priority} onChange={(v) => setForm(p => ({ ...p, priority: v as Priority }))}>
            <option value="low">Basse</option><option value="medium">Moyenne</option><option value="high">Haute</option>
          </FormSelect>
          <FormInput label="Date commande" type="date" value={form.date} onChange={(v) => setForm(p => ({ ...p, date: v }))} required />
          <FormInput label="Date livraison" type="date" value={form.delivery_date} onChange={(v) => setForm(p => ({ ...p, delivery_date: v }))} required />
        </div>
        <div>
          <label style={{ ...lbl, marginBottom: 8 }}>Articles</label>
          <OrderItemsEditor items={form.items} productVariants={productVariants} onZoom={onZoom}
            onAdd={() => setForm(p => ({ ...p, items: [...p.items, { product_variant_id: 0, quantity: 1, price: '0' }] }))}
            onRemove={(i) => setForm(p => ({ ...p, items: p.items.filter((_, idx) => idx !== i) }))}
            onChange={handleItemChange} />
        </div>
        <div>
          <label style={lbl}>Notes</label>
          <textarea value={form.notes} onChange={(e) => setForm(p => ({ ...p, notes: e.target.value }))} rows={3} placeholder="Instructions, remarques…"
            style={{ ...inp, height: 'auto', resize: 'vertical', padding: '8px 12px' }} />
        </div>
      </form>
    </ModalWrapper>
  );
};

// ─── Modale : modifier la commande ─────────────────────────────────────────────

export const EditOrderModal: React.FC<{
  order: Order; onClose: () => void; onUpdated: (order: Order) => void; productVariants: ProductVariant[];
  onZoom?: (src: string) => void;
}> = ({ order, onClose, onUpdated, productVariants, onZoom }) => {
  const [form, setForm] = useState({ ...order });
  const [items, setItems] = useState<NewOrderItem[]>(order.items.map(item => ({ product_variant_id: item.product_variant?.id || 0, quantity: item.quantity, price: item.price })));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleItemChange = (index: number, field: keyof NewOrderItem, value: any) => {
    setItems(prev => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      if (field === 'product_variant_id') { const variant = productVariants.find(v => v.id === value); next[index].price = variant?.price ?? '0'; }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    if (items.length === 0) return setError('Veuillez ajouter au moins un article.');
    try {
      setSubmitting(true);
      onUpdated(await updateOrder(form, items)); onClose();
    } catch (err: any) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  return (
    <ModalWrapper onClose={onClose} title="Modifier la commande" subtitle={`Commande CMD-${order.id}`} icon={Edit}
      footer={<>
        <BtnSecondary type="button" onClick={onClose}>Annuler</BtnSecondary>
        <BtnPrimary type="submit" form="edit-order-form" loading={submitting} loadingText="Enregistrement…"><CheckCircle size={13} /> Enregistrer</BtnPrimary>
      </>}>
      <form id="edit-order-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
        {order.point_of_sale_details?.name && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: P.mutedD }}>Point de vente</span>
            <PosBadge name={order.point_of_sale_details.name} />
          </div>
        )}
        <div className="ord-grid-2">
          <FormInput label="Date commande" type="date" value={form.date} onChange={(v) => setForm(p => ({ ...p, date: v }))} />
          <FormInput label="Date livraison" type="date" value={form.delivery_date || ''} onChange={(v) => setForm(p => ({ ...p, delivery_date: v }))} />
        </div>
        <div className="ord-grid-2">
          <FormSelect label="Priorité" value={form.priority} onChange={(v) => setForm(p => ({ ...p, priority: v as Priority }))}>
            <option value="low">Basse</option><option value="medium">Moyenne</option><option value="high">Haute</option>
          </FormSelect>
          <FormSelect label="Statut" value={form.status} onChange={(v) => setForm(p => ({ ...p, status: v as OrderStatus }))}>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </FormSelect>
        </div>
        <div>
          <label style={{ ...lbl, marginBottom: 8 }}>Articles</label>
          <OrderItemsEditor items={items} productVariants={productVariants} onZoom={onZoom}
            onAdd={() => setItems(p => [...p, { product_variant_id: 0, quantity: 1, price: '0' }])}
            onRemove={(i) => setItems(p => p.filter((_, idx) => idx !== i))}
            onChange={handleItemChange} />
        </div>
        <div>
          <label style={lbl}>Notes</label>
          <textarea value={form.notes || ''} onChange={(e) => setForm(p => ({ ...p, notes: e.target.value }))} rows={3} placeholder="Notes supplémentaires…"
            style={{ ...inp, height: 'auto', resize: 'vertical', padding: '8px 12px' }} />
        </div>
      </form>
    </ModalWrapper>
  );
};

// ─── Historique de la commande (dans le détail) ──────────────────────────────

const HISTORY_ICON: Record<HistoryEvent["kind"], React.ComponentType<any>> = {
  statut: Clock, ecart: AlertTriangle, livraison: Truck, facture: FileText, paiement: CreditCard, retour: RotateCcw,
};

/** Chaque étape de la commande, la plus ancienne en haut : qui l'a faite, d'où, et quand. */
const OrderHistory: React.FC<{ orderId: number; version: string }> = ({ orderId, version }) => {
  const [events, setEvents] = useState<HistoryEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setError(null);
    fetchHistory(orderId).then((e) => alive && setEvents(e)).catch((e) => alive && setError(e.message || "Historique indisponible."));
    return () => { alive = false; };
  }, [orderId, version]);
  return (
    <div>
      <SectionTitle icon={History} label="Historique de la commande" />
      <div style={{ ...card, boxShadow: 'none', marginTop: 12, padding: '12px 16px' }}>
        {error && <p style={{ fontSize: 12, color: P.red }}>{error}</p>}
        {!events && !error && <p style={{ fontSize: 12, color: P.muted }}>Chargement…</p>}
        {events && !events.length && <p style={{ fontSize: 12, color: P.muted }}>Aucun événement enregistré.</p>}
        {events && events.length > 0 && (
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {events.map((e, i) => {
              const Icon = HISTORY_ICON[e.kind] ?? Clock;
              const last = i === events.length - 1;
              const tone = e.kind === 'statut' && e.status ? STATUS_CONFIG[e.status as OrderStatus] : undefined;
              return (
                <li key={i} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: last ? 0 : 14 }}>
                  {!last && <span aria-hidden style={{ position: 'absolute', left: 13, top: 28, bottom: 0, width: 2, background: P.surface }} />}
                  <span style={{ width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: tone?.bg ?? P.pale, color: tone?.fg ?? P.blue }}>
                    <Icon size={13} />
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: P.text }}>{e.label}</span>
                      <span style={{ fontSize: 11, color: P.muted, whiteSpace: 'nowrap' }}>{new Date(e.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                    </div>
                    {(e.actor || e.source) && <p style={{ fontSize: 11, color: P.textSub, margin: '2px 0 0' }}>
                      {[e.actor && `par ${e.actor}`, e.source && `depuis ${e.source === 'Dashboard' ? 'le dashboard' : e.source === 'App mobile' ? "l'app mobile" : e.source}`].filter(Boolean).join(' · ')}</p>}
                    {e.detail && <p style={{ fontSize: 11, color: P.muted, margin: '2px 0 0' }}>{e.detail}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
};

// ─── Modale : détails de la commande ───────────────────────────────────────────

export const OrderDetailsModal: React.FC<{
  order: Order; canEdit: boolean; canUpdate?: boolean; canPrint?: boolean; onClose: () => void; onEdit: (order: Order) => void;
  onDelete: (id: number) => void; onStatusChange: (id: number, status: OrderStatus) => void;
  onAssign: (order: Order) => void; onZoom: (src: string) => void;
  /** Après une validation, un reliquat ou une programmation : recharger la commande */
  onChanged?: (o?: Order) => void;
}> = ({ order, canEdit, canUpdate = true, canPrint = true, onClose, onDelete, onStatusChange, onAssign, onZoom, onChanged }) => {
  const posList = getOrderPosList(order);

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(printableOrder(order));
    win.document.close();
  };

  const infoRows: [string, string | undefined][] = [
    ['Commandé par', order.buyer_pos_details ? `${order.buyer_pos_details.name} · ${order.buyer_pos_details.commune}` : undefined],
    ['Fournisseur', order.point_of_sale_details?.name], ['Propriétaire', order.point_of_sale_details?.owner],
    ['Email', order.point_of_sale_details?.email], ['Téléphone', order.point_of_sale_details?.phone],
    ['Adresse', order.point_of_sale_details?.address],
  ];

  return (
    <ModalWrapper onClose={onClose} title="Détails de la commande" subtitle={`CMD-${order.id}`} icon={Package}
      footer={<>
        <Select value={order.status} disabled={!canUpdate} onChange={(e) => onStatusChange(order.id, e.target.value as OrderStatus)} aria-label="Statut de la commande"
          style={{ ...inp, width: 'auto', height: 36, cursor: canUpdate ? 'pointer' : 'not-allowed', marginRight: 'auto' }}>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        {canPrint && <BtnSecondary onClick={handlePrint}><Download size={13} /> Imprimer</BtnSecondary>}
        {canEdit && ['pending', 'cancelled'].includes(order.status) && <BtnDanger onClick={() => onDelete(order.id)}><Trash2 size={13} /> Supprimer</BtnDanger>}
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="ord-grid-2">
          <div style={{ ...card, padding: 16, boxShadow: 'none' }}>
            <SectionTitle icon={MapPin} label="Point de vente" />
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {infoRows.map(([l, v]) => (
                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, padding: '5px 0', borderBottom: `1px solid ${P.surface}` }}>
                  <span style={{ color: P.muted }}>{l}</span>
                  <span style={{ fontWeight: 700, color: P.text, textAlign: 'right' }}>{v || '—'}</span>
                </div>
              ))}
            </div>
            {posList.length > 1 && (
              <div style={{ marginTop: 12 }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: '0 0 6px' }}>Autres points de vente impliqués</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {posList.slice(1).map(p => <PosBadge key={p.id} name={p.name} small />)}
                </div>
              </div>
            )}
          </div>

          <div style={{ background: P.banner, borderRadius: 16, padding: 16 }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: '#fff', margin: '0 0 12px' }}>Informations de la commande</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[['Date', formatDate(order.date)], ['Livraison', formatDate(order.delivery_date)]].map(([l, v]) => (
                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', background: 'rgba(255,255,255,0.10)', borderRadius: 9, fontSize: 12 }}>
                  <span style={{ color: 'rgba(200,230,248,0.85)' }}>{l}</span>
                  <span style={{ fontWeight: 700, color: '#fff' }}>{v}</span>
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 10px', background: 'rgba(255,255,255,0.10)', borderRadius: 9, fontSize: 12 }}>
                <span style={{ color: 'rgba(200,230,248,0.85)' }}>Statut</span><StatusBadge status={order.status} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 10px', background: 'rgba(255,255,255,0.10)', borderRadius: 9, fontSize: 12 }}>
                <span style={{ color: 'rgba(200,230,248,0.85)' }}>Priorité</span><PriorityBadge priority={order.priority} />
              </div>
              <div style={{ padding: 10, background: 'rgba(255,255,255,0.14)', borderRadius: 9, textAlign: 'center' }}>
                <p style={{ fontSize: 11, color: 'rgba(200,230,248,0.85)', margin: '0 0 2px', fontWeight: 600 }}>Total</p>
                <p style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: 0 }}>{formatCurrency(order.total)}</p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <SectionTitle icon={Package} label={`Articles commandés (${order.items.length})`} />
          {order.assigned_vendor ? (
            <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: P.text, margin: '10px 0 0' }}>
              <Target size={13} color={P.blue} /> Confiée à <b>{order.assigned_vendor.name}</b> : il la livre en la vendant au client.
            </p>
          ) : order.kind !== 'dotation' && order.buyer_pos && ['pending', 'confirmed'].includes(order.status) && order.approval_status !== 'a_valider' && canUpdate && (
            <button className="ord-btn" onClick={() => onAssign(order)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 10, padding: '6px 12px', background: P.pale, color: P.blue, border: `1px solid ${P.warm}`,
                borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
              <Target size={12} /> Confier à un vendeur-livreur
            </button>
          )}
          <div style={{ ...card, boxShadow: 'none', overflow: 'hidden', marginTop: 12 }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: P.surface }}>
                    {['', 'Produit', 'Format', 'Point de vente', 'Qté', 'Prix unit.', 'Total'].map((h, i) => (
                      <th key={i} style={{ ...thStyle, textAlign: 'left' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, i) => (
                    <tr key={i} className="ord-row" style={{ borderTop: `1px solid ${P.surface}` }}>
                      <td style={{ padding: '10px 14px' }}>
                        <ProductImage src={item.thumbnail ?? item.product_variant?.thumbnail ?? item.product_variant?.image} alt={item.product_name || ''} size={36}
                          onClick={item.product_variant?.image ? () => onZoom(item.product_variant!.image!) : undefined} />
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 700, color: P.text }}>{item.product_name || item.product_variant?.product?.name || '—'}</td>
                      <td style={{ padding: '10px 14px', color: P.textSub }}>{item.product_variant?.format?.name || '—'}</td>
                      <td style={{ padding: '10px 14px', color: P.textSub }}>{item.product_variant?.point_of_sale_details?.name || '—'}</td>
                      <td style={{ padding: '10px 14px' }}><Pill bg={P.pale} fg={P.blueD}>{item.quantity}</Pill></td>
                      <td style={{ padding: '10px 14px', color: P.text, whiteSpace: 'nowrap' }}>{formatCurrency(item.price)}</td>
                      <td style={{ padding: '10px 14px', fontWeight: 700, color: P.blueD, whiteSpace: 'nowrap' }}>{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: P.surface, borderTop: `1px solid ${P.warmL}` }}>
                    <td colSpan={6} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: P.text }}>Total</td>
                    <td style={{ padding: '10px 14px', fontWeight: 800, color: P.blueD, fontSize: 14, whiteSpace: 'nowrap' }}>{formatCurrency(order.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        <OrderFollowUp order={order} onChanged={(o) => onChanged?.(o)} />

        <OrderHistory orderId={order.id} version={`${order.status}-${order.approval_status}-${order.backorder_units}`} />

        {order.notes && (
          <div style={{ padding: 14, borderRadius: 12, border: `1px solid ${P.warmL}`, background: P.pale }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: '0 0 6px' }}>Notes</p>
            <p style={{ fontSize: 13, color: P.text, lineHeight: 1.6, margin: 0 }}>{order.notes}</p>
          </div>
        )}
      </div>
    </ModalWrapper>
  );
};

// ─── Modale : affecter à un vendeur ────────────────────────────────────────────

export const AssignVendorModal: React.FC<{
  order: Order; vendors: MobileVendor[]; onClose: () => void; onDone: (o: Order) => void;
}> = ({ order, vendors, onClose, onDone }) => {
  const [vendor, setVendor] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Seulement ceux qui travaillent pour le distributeur de la commande (rattachés ou liés)
  const seller = order.point_of_sale ?? order.point_of_sale_details?.id;
  const eligible = vendors.filter(v => !seller || !v.distributor_ids || v.distributor_ids.includes(seller));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    if (!vendor) return setError('Veuillez sélectionner un vendeur-livreur.');
    try {
      setSubmitting(true);
      onDone(await assignOrder(order.id, vendor, note));
    } catch (err: any) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  return (
    <ModalWrapper onClose={onClose} title="Confier à un vendeur-livreur" subtitle={`Commande CMD-${order.id} — ${order.buyer_pos_details?.name || 'client'}`} icon={Users}
      maxWidth={520}
      footer={<><BtnSecondary type="button" onClick={onClose}>Annuler</BtnSecondary><BtnPrimary type="submit" form="assign-form" loading={submitting} loadingText="Envoi…"><Target size={13} /> Confier</BtnPrimary></>}>
      <form id="assign-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
        {eligible.length === 0 ? (
          <EmptyState icon={Users} title="Aucun vendeur-livreur pour ce distributeur" text="Ajoutez un vendeur-livreur à ce dépôt, ou liez-en un existant depuis sa fiche (Vendeurs-livreurs)." />
        ) : (
          <FormSelect label="Vendeur-livreur" required value={vendor || ''} onChange={(v) => setVendor(parseInt(v) || null)}>
            <option value="">Sélectionner un vendeur-livreur</option>
            {eligible.map(v => <option key={v.id} value={v.id}>{v.full_name}{v.phone ? ` — ${v.phone}` : ''}</option>)}
          </FormSelect>
        )}
        {vendor && <LoadGauge title="Son véhicule avec cette commande" body={{ vendor, orders: [order.id] }} />}
        <div style={{ padding: 12, borderRadius: 10, background: P.pale, fontSize: 12, color: P.text, lineHeight: 1.6 }}>
          Toute la commande lui est confiée : {order.items.map(i => `${i.quantity} × ${i.product_name || i.product_variant?.product?.name || '—'}`).join(', ')}.
          Il la livre en la vendant à ce client dans l&apos;app Commerce ; elle passe « expédiée » à la première vente et « livrée » quand tout est vendu.
          Elle ne peut plus partir en tournée.
        </div>
        <div>
          <label style={lbl}>Notes</label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Notes pour le vendeur-livreur…"
            style={{ ...inp, height: 'auto', resize: 'vertical', padding: '8px 12px' }} />
        </div>
      </form>
    </ModalWrapper>
  );
};
