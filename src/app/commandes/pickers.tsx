"use client";
// Sélecteur de produit (recherche + aperçu) et éditeur des articles d'une commande.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { P, inputStyle as inp } from "../ui/kit";
import { formatCurrency, getStockStatus, itemsTotal, searchVariants, type NewOrderItem, type ProductVariant } from "./logic";
import { ActionBtn, PosBadge, ProductImage, QuantityStepper, StockBadge } from "./parts";

export const ProductVariantPicker: React.FC<{
  value: number;
  productVariants: ProductVariant[];
  onSelect: (variant: ProductVariant) => void;
  onZoom?: (src: string) => void;
}> = ({ value, productVariants, onSelect, onZoom }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const selected = productVariants.find(v => v.id === value);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const results = useMemo(() => searchVariants(productVariants, query), [query, productVariants]);

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <div onClick={() => setOpen(o => !o)} role="button" tabIndex={0} aria-expanded={open}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => !o); } }}
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', border: `1.5px solid ${open ? P.blue : P.warm}`,
          borderRadius: 10, background: '#fff', cursor: 'pointer', minHeight: 42 }}>
        {selected ? (
          <>
            <ProductImage src={selected.image} alt="" size={28} rounded={7} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: 0 }}>
                {selected.product?.name || 'Inconnu'} — {selected.format?.name || 'Sans format'}
              </p>
              {selected.point_of_sale_details?.name && (
                <p style={{ fontSize: 10, color: P.blueD, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected.point_of_sale_details.name}</p>
              )}
            </div>
          </>
        ) : (
          <span style={{ fontSize: 12, color: P.muted, display: 'flex', alignItems: 'center', gap: 6 }}><Search size={12} /> Choisir un produit…</span>
        )}
      </div>

      {open && (
        <div style={{ position: 'absolute', zIndex: 20, top: 'calc(100% + 4px)', left: 0, right: 0, background: '#fff',
          border: `1px solid ${P.warm}`, borderRadius: 12, boxShadow: '0 14px 34px rgba(10,21,32,0.20)', overflow: 'hidden' }}>
          <div style={{ padding: 8, borderBottom: `1px solid ${P.surface}` }}>
            {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un produit ou un point de vente…"
              style={{ ...inp, height: 34, fontSize: 12 }} />
          </div>
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {results.length === 0 ? (
              <div style={{ padding: 16, textAlign: 'center', fontSize: 12, color: P.muted }}>Aucun produit trouvé</div>
            ) : results.map(v => {
              const stockStatus = getStockStatus(v);
              return (
                <div key={v.id} className="ord-row" onClick={() => { onSelect(v); setOpen(false); setQuery(''); }}
                  style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', cursor: 'pointer' }}>
                  <ProductImage src={v.image} alt="" size={34} rounded={8}
                    onClick={v.image && onZoom ? (e) => { e.stopPropagation(); onZoom(v.image!); } : undefined} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: 0 }}>
                      {v.product?.name || 'Inconnu'} — {v.format?.name || 'Sans format'}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 10, color: P.muted }}>{formatCurrency(v.price)} · {v.current_stock ?? 0} en stock</span>
                      {v.point_of_sale_details?.name && <PosBadge name={v.point_of_sale_details.name} small />}
                    </div>
                  </div>
                  {stockStatus !== 'in_stock' && <StockBadge status={stockStatus} />}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Éditeur d'articles ────────────────────────────────────────────────────────

export const OrderItemsEditor: React.FC<{
  items: NewOrderItem[];
  productVariants: ProductVariant[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  onChange: (i: number, field: keyof NewOrderItem, value: any) => void;
  onZoom?: (src: string) => void;
}> = ({ items, productVariants, onAdd, onRemove, onChange, onZoom }) => {
  const subtotal = itemsTotal(items);
  return (
    <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, background: P.surface }}>
      <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.length > 0 && (
          <div className="ord-item-row ord-item-head" style={{ padding: '0 10px', fontSize: 10, fontWeight: 700, color: P.muted }}>
            <div>Produit</div><div style={{ textAlign: 'center' }}>Quantité</div><div style={{ textAlign: 'right' }}>Total</div><div />
          </div>
        )}
        {items.map((item, index) => {
          const variant = productVariants.find(v => v.id === item.product_variant_id);
          const maxStock = variant?.current_stock ?? undefined;
          const lineTotal = (parseFloat(item.price) || 0) * item.quantity;
          return (
            <div key={index} className="ord-item-row ord-pop" style={{ background: '#fff', padding: 10, borderRadius: 12, border: `1px solid ${P.warmL}` }}>
              <div className="ord-item-picker">
                <ProductVariantPicker value={item.product_variant_id} productVariants={productVariants} onZoom={onZoom}
                  onSelect={(v) => { onChange(index, 'product_variant_id', v.id); onChange(index, 'price', v.price); }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <QuantityStepper value={item.quantity} min={1} max={maxStock} onChange={(v) => onChange(index, 'quantity', v)} size="sm" />
              </div>
              <div style={{ textAlign: 'right', fontSize: 13, fontWeight: 700, color: P.text }}>{formatCurrency(lineTotal)}</div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <ActionBtn danger onClick={() => onRemove(index)} title="Retirer cet article"><X size={14} color={P.red} /></ActionBtn>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={onAdd} className="ord-btn"
          style={{ width: '100%', padding: '10px 0', border: `2px dashed ${P.warm}`, borderRadius: 12, background: '#fff', color: P.blueD,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
          <Plus size={14} /> Ajouter un article
        </button>
        {items.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '2px 4px', fontSize: 12, fontWeight: 700, color: P.text }}>
            Sous-total articles : <span style={{ marginLeft: 6, color: P.blueD }}>{formatCurrency(subtotal)}</span>
          </div>
        )}
      </div>
    </div>
  );
};
