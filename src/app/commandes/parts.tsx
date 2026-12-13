"use client";
// Petits éléments d'affichage du module Commandes (pastilles, boutons, champs, fenêtre, image, quantité).
import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle, CheckCircle2, Clock, Loader2, Package, PackageSearch, Store, Truck, X, XCircle } from "lucide-react";
import { P, inputStyle as inp } from "../ui/kit";
import { PRIORITY_CONFIG, STATUS_CONFIG, STOCK_STATUS_CONFIG, type OrderStatus, type Priority, type StockStatus } from "./logic";
import { Select } from "../ui/inputs";

export const lbl: React.CSSProperties = {
  display: 'block', fontSize: 11, fontWeight: 700, color: P.mutedD, marginBottom: 5,
};

const STATUS_ICONS: Record<OrderStatus, React.FC<any>> = {
  pending: Clock, confirmed: CheckCircle, shipped: Truck, delivered: CheckCircle2, cancelled: XCircle,
};

// Styles globaux (focus, survols, grilles responsives).

export const GlobalStyles = () => (
  <style>{`
    @keyframes ordSpin { to { transform: rotate(360deg); } }
    @keyframes ordPop { 0% { transform: scale(0.96); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
    .ord-spin { animation: ordSpin 0.8s linear infinite; }
    .ord-pop { animation: ordPop 0.16s ease; }
    .ord-root input:not([type=checkbox]):not([type=file]):focus,
    .ord-root select:focus,
    .ord-root textarea:focus { border-color: var(--lf-blue,#1A8FD1) !important; box-shadow: 0 0 0 3px rgba(26,143,209,0.15); }
    .ord-row { transition: background 0.12s; }
    .ord-row:hover { background: var(--lf-pale,#EDF5FA); }
    .ord-btn { transition: opacity 0.15s, transform 0.1s; }
    .ord-btn:active:not(:disabled) { transform: scale(0.98); }
    .ord-grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .ord-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .ord-catalog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
    .ord-img-zoom { transition: transform 0.35s ease; }
    .ord-img-wrap:hover .ord-img-zoom { transform: scale(1.05); }
    .ord-item-row { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 1.2fr) minmax(0, 1fr) 32px; gap: 8px; align-items: center; }
    @media (max-width: 900px) {
      .ord-grid-2, .ord-grid-3 { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .ord-item-row { grid-template-columns: 1fr auto 32px; }
      .ord-item-picker { grid-column: 1 / -1; }
      .ord-item-head { display: none; }
    }
    @media (prefers-reduced-motion: reduce) { .ord-spin { animation-duration: 2s; } .ord-pop { animation: none; } }
  `}</style>
);

// ─── Petits composants ──────────────────────────────────────────────────────────

export const Pill = ({ bg, fg, dot, icon: Icon, children }: {
  bg: string; fg: string; dot?: string; icon?: any; children: React.ReactNode;
}) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 9999,
    fontSize: 11, fontWeight: 700, background: bg, color: fg, whiteSpace: 'nowrap' }}>
    {Icon ? <Icon size={10} /> : dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: dot }} />}
    {children}
  </span>
);

export const StatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const c = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return <Pill bg={c.bg} fg={c.fg} icon={STATUS_ICONS[status] ?? Clock}>{c.label}</Pill>;
};

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  const c = PRIORITY_CONFIG[priority];
  return <Pill bg={c.bg} fg={c.fg} dot={c.dot}>{c.label}</Pill>;
};

export const StockBadge: React.FC<{ status: StockStatus }> = ({ status }) => {
  const c = STOCK_STATUS_CONFIG[status];
  return <Pill bg={c.bg} fg={c.fg} dot={c.dot}>{c.label}</Pill>;
};


export const SectionTitle = ({ icon: Icon, label }: { icon: any; label: string }) => (
  <h4 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: P.text, margin: 0 }}>
    <Icon size={14} style={{ color: P.blue }} /> {label}
  </h4>
);

// ─── Image produit (avec repli) ────────────────────────────────────────────────

export const ProductImage: React.FC<{
  src?: string; alt: string; size?: number; rounded?: number; onClick?: (e: React.MouseEvent) => void;
}> = ({ src, alt, size = 44, rounded = 10, onClick }) => (
  src ? (
    <img src={src} alt={alt} onClick={onClick} loading="lazy"
      style={{ width: size, height: size, objectFit: 'cover', borderRadius: rounded, border: `1px solid ${P.warmL}`,
        cursor: onClick ? 'zoom-in' : 'default', flexShrink: 0, background: P.surface }} />
  ) : (
    <div onClick={onClick} style={{ width: size, height: size, borderRadius: rounded, background: P.pale,
      border: `1px dashed ${P.warm}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0, cursor: onClick ? 'pointer' : 'default' }}>
      <Package size={Math.max(12, Math.round(size * 0.42))} color={P.gray} />
    </div>
  )
);

// ─── Badge point de vente ─────────────────────────────────────────────────────

export const PosBadge: React.FC<{ name: string; small?: boolean }> = ({ name, small }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: small ? '2px 7px' : '3px 9px', borderRadius: 9999,
    fontSize: small ? 10 : 11, fontWeight: 700,
    background: P.pale, color: P.blueD, border: `1px solid ${P.warmL}`,
    maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  }}>
    <Store size={small ? 9 : 10} style={{ flexShrink: 0 }} /> <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
  </span>
);

// ─── Zoom image plein écran ────────────────────────────────────────────────────

export const ImageZoomModal: React.FC<{ src: string; alt?: string; onClose: () => void }> = ({ src, alt, onClose }) => {
  // Échap ferme uniquement le zoom (capture : la modale en dessous ne se ferme pas).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Image agrandie" onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(10,21,32,0.88)', zIndex: 80, display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'zoom-out' }}>
      <button onClick={onClose} aria-label="Fermer"
        style={{ position: 'absolute', top: 20, right: 20, background: 'rgba(255,255,255,0.15)', border: 'none',
          borderRadius: 10, padding: 8, cursor: 'pointer', display: 'flex' }}>
        <X size={20} color="#fff" />
      </button>
      <img src={src} alt={alt || ''} onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '92vw', maxHeight: '86vh', objectFit: 'contain', borderRadius: 14, boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }} />
    </div>
  );
};

// ─── Sélecteur de quantité ─────────────────────────────────────────────────────

export const QuantityStepper: React.FC<{
  value: number; min?: number; max?: number; onChange: (v: number) => void; size?: 'sm' | 'md';
}> = ({ value, min = 0, max, onChange, size = 'md' }) => {
  const h = size === 'sm' ? 28 : 34;
  const atMin = value <= min;
  const atMax = max !== undefined && value >= max;
  const btn = (disabled: boolean): React.CSSProperties => ({
    width: h, height: h, border: 'none', background: P.surface, cursor: disabled ? 'not-allowed' : 'pointer',
    color: disabled ? P.warm : P.text, fontWeight: 700, fontSize: 15, lineHeight: 1, fontFamily: 'inherit',
  });
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', border: `1.5px solid ${P.warm}`, borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
      <button type="button" aria-label="Diminuer" onClick={() => onChange(Math.max(min, value - 1))} disabled={atMin} style={btn(atMin)}>−</button>
      <span style={{ minWidth: 34, textAlign: 'center', fontSize: 13, fontWeight: 800, color: P.text, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      <button type="button" aria-label="Augmenter" onClick={() => onChange(max !== undefined ? Math.min(max, value + 1) : value + 1)} disabled={atMax} style={btn(atMax)}>+</button>
    </div>
  );
};

// ─── Pagination / actions ──────────────────────────────────────────────────────

export const PagBtn = ({ onClick, disabled = false, active = false, children }: {
  onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode;
}) => (
  <button onClick={onClick} disabled={disabled}
    style={{ padding: '5px 10px', minWidth: 30, borderRadius: 8, fontSize: 12, fontWeight: 700, fontFamily: 'inherit',
      cursor: disabled ? 'not-allowed' : 'pointer', border: `1px solid ${active ? P.blue : P.warm}`,
      background: active ? P.blue : '#fff', color: active ? '#fff' : disabled ? P.warm : P.textSub,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
    {children}
  </button>
);

export const ActionBtn = ({ onClick, title, danger, children }: {
  onClick: () => void; title: string; danger?: boolean; children: React.ReactNode;
}) => (
  <button className="ord-btn" onClick={onClick} title={title} aria-label={title}
    style={{ padding: 7, borderRadius: 8, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}
    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = danger ? '#FEF0ED' : P.pale; }}
    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
    {children}
  </button>
);

// ─── Champs de formulaire ──────────────────────────────────────────────────────

export const FormInput = ({ label, value, onChange, type = 'text', placeholder = '', required = false }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string; required?: boolean;
}) => (
  <div>
    <label style={lbl}>{label}{required && ' *'}</label>
    <input type={type} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required} style={inp} />
  </div>
);

export const FormSelect = ({ label, value, onChange, required = false, children, style = {} }: {
  label?: string; value: string | number; onChange: (v: string) => void;
  required?: boolean; children: React.ReactNode; style?: React.CSSProperties;
}) => (
  <div style={{ flex: 1 }}>
    {label && <label style={lbl}>{label}{required && ' *'}</label>}
    <Select value={value} onChange={(e) => onChange(e.target.value)} required={required}
      style={{ ...inp, cursor: 'pointer', ...style }}>{children}</Select>
  </div>
);

// ─── État vide ─────────────────────────────────────────────────────────────────

export const EmptyState: React.FC<{ icon?: any; title: string; text?: string; action?: React.ReactNode }> = ({ icon: Icon = PackageSearch, title, text, action }) => (
  <div style={{ padding: '44px 24px', textAlign: 'center' }}>
    <div style={{ width: 52, height: 52, background: P.pale, borderRadius: '50%', display: 'flex',
      alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
      <Icon size={22} color={P.blue} />
    </div>
    <p style={{ fontWeight: 700, color: P.text, margin: '0 0 4px', fontSize: 14 }}>{title}</p>
    {text && <p style={{ fontSize: 12, color: P.muted, maxWidth: 340, margin: '0 auto' }}>{text}</p>}
    {action && <div style={{ marginTop: 16 }}>{action}</div>}
  </div>
);

// ─── Modale ────────────────────────────────────────────────────────────────────

export const ModalWrapper: React.FC<{
  onClose: () => void; title: string; subtitle?: string;
  icon?: any; children: React.ReactNode; footer: React.ReactNode;
  maxWidth?: number;
}> = ({ onClose, title, subtitle, icon: Icon, children, footer, maxWidth = 860 }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{ position: 'fixed', inset: 0, background: 'rgba(10,21,32,0.55)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
      <div className="ord-pop" style={{ background: '#fff', borderRadius: 18, width: '100%', maxWidth,
        maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 20px 60px rgba(10,21,32,0.25)' }}>
        <div style={{ background: P.banner, padding: '14px 20px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {Icon && (
              <div style={{ width: 36, height: 36, background: 'rgba(255,255,255,0.16)', borderRadius: 10,
                display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={17} color="#fff" />
              </div>
            )}
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 800, color: '#fff', margin: 0 }}>{title}</h3>
              {subtitle && <p style={{ fontSize: 11, color: 'rgba(200,230,248,0.85)', margin: '2px 0 0' }}>{subtitle}</p>}
            </div>
          </div>
          <button onClick={onClose} aria-label="Fermer"
            style={{ padding: 7, background: 'rgba(255,255,255,0.16)', border: 'none', borderRadius: 9,
              cursor: 'pointer', color: '#fff', display: 'flex' }}>
            <X size={15} />
          </button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1, padding: 20 }}>{children}</div>
        <div style={{ borderTop: `1px solid ${P.warmL}`, padding: '14px 20px', display: 'flex', justifyContent: 'flex-end',
          alignItems: 'center', gap: 10, background: P.surface, flexShrink: 0, flexWrap: 'wrap' }}>
          {footer}
        </div>
      </div>
    </div>
  );
};

// ─── Boutons ───────────────────────────────────────────────────────────────────

export const BtnPrimary: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingText?: string }> = ({ children, loading, loadingText, style, ...props }) => (
  <button {...props} className="ord-btn" disabled={props.disabled || loading}
    style={{ padding: '9px 16px', borderRadius: 10, border: 'none', background: P.blue, color: '#fff', fontSize: 12,
      fontWeight: 700, cursor: (props.disabled || loading) ? 'not-allowed' : 'pointer', display: 'inline-flex',
      alignItems: 'center', gap: 6, opacity: (props.disabled || loading) ? 0.65 : 1, fontFamily: 'inherit', ...style }}>
    {loading ? <><Loader2 size={13} className="ord-spin" />{loadingText}</> : children}
  </button>
);

export const BtnSecondary: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, style, ...props }) => (
  <button {...props} className="ord-btn"
    style={{ padding: '9px 16px', borderRadius: 10, border: `1.5px solid ${P.warm}`, background: '#fff', color: P.mutedD,
      fontSize: 12, fontWeight: 700, cursor: props.disabled ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
      display: 'inline-flex', alignItems: 'center', gap: 6, opacity: props.disabled ? 0.6 : 1, ...style }}>
    {children}
  </button>
);

export const BtnDanger: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, style, ...props }) => (
  <button {...props} className="ord-btn"
    style={{ padding: '9px 16px', borderRadius: 10, border: 'none', background: P.red, color: '#fff', fontSize: 12,
      fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'inherit', ...style }}>
    {children}
  </button>
);

// ─── Bandeau d'erreur ──────────────────────────────────────────────────────────

export const ErrorBanner: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => (
  <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#FEF0ED',
    border: '1px solid #F5C4B3', borderRadius: 12, fontSize: 13, color: '#9A2D10' }}>
    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
    <span style={{ flex: 1, fontWeight: 600 }}>{message}</span>
    <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9A2D10', display: 'flex' }}>
      <X size={14} />
    </button>
  </div>
);

