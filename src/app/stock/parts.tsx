"use client";
// Petits éléments d'affichage du module Stock : pastilles, boutons, fenêtre, champs, liste avec recherche, tableaux.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronDown, Image as ImageIcon, Loader2, Save, Search, Upload, X } from "lucide-react";
import { P, card, thStyle, inputStyle as inp } from "../ui/kit";
import { statusInfo } from "./logic";

/* ─── Styles partagés ───────────────────────────────────── */
export const lbl: React.CSSProperties = {
  display: 'block', fontSize: 11, fontWeight: 700, color: P.mutedD, marginBottom: 5,
};

export const GLOBAL_CSS = `
  @keyframes stkSpin { to { transform: rotate(360deg); } }
  @keyframes stkToast { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
  .stk-root input:not([type=checkbox]):not([type=file]):focus,
  .stk-root select:focus,
  .stk-root textarea:focus { border-color: var(--lf-blue,#1A8FD1) !important; box-shadow: 0 0 0 3px rgba(26,143,209,0.15); }
  .stk-row { transition: background 0.12s; }
  .stk-row:hover { background: var(--lf-pale,#EDF5FA); }
  .stk-btn { transition: opacity 0.15s, transform 0.1s; }
  .stk-btn:active:not(:disabled) { transform: scale(0.98); }
  .stk-spin { animation: stkSpin 0.8s linear infinite; }
  @media (prefers-reduced-motion: reduce) { .stk-spin { animation-duration: 2s; } }
`;

/* ─── Petits composants ─────────────────────────────────── */
export const Pill = ({ bg, fg, dot, children }: { bg: string; fg: string; dot?: string; children: React.ReactNode }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 9999,
    fontSize: 11, fontWeight: 700, background: bg, color: fg, whiteSpace: 'nowrap' }}>
    {dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: dot }} />}{children}
  </span>
);

export const StatusPill = ({ status }: { status: string }) => {
  const s = statusInfo(status);
  return <Pill bg={s.bg} fg={s.fg} dot={s.dot}>{s.label}</Pill>;
};


/* ─── Boutons ───────────────────────────────────────────── */
export const PrimaryBtn = ({ onClick, children, disabled, small }: {
  onClick?: () => void; children: React.ReactNode; disabled?: boolean; small?: boolean;
}) => (
  <button className="stk-btn" onClick={onClick} disabled={disabled}
    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: small ? '6px 11px' : '9px 15px',
      borderRadius: 10, background: P.blue, color: '#fff', fontSize: small ? 11 : 12, fontWeight: 700,
      border: 'none', cursor: disabled ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
      opacity: disabled ? 0.6 : 1 }}>
    {children}
  </button>
);

export const SecondaryBtn = ({ onClick, children, disabled, small }: {
  onClick?: () => void; children: React.ReactNode; disabled?: boolean; small?: boolean;
}) => (
  <button className="stk-btn" type="button" onClick={onClick} disabled={disabled}
    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: small ? '6px 11px' : '9px 15px',
      borderRadius: 10, border: `1.5px solid ${P.warm}`, background: '#fff', color: P.mutedD,
      fontSize: small ? 11 : 12, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer',
      fontFamily: 'inherit', opacity: disabled ? 0.6 : 1 }}>
    {children}
  </button>
);

export const ActionBtn = ({ onClick, title, danger, children }: {
  onClick: () => void; title?: string; danger?: boolean; children: React.ReactNode;
}) => (
  <button className="stk-btn" onClick={onClick} title={title} aria-label={title}
    style={{ padding: 7, borderRadius: 8, background: 'transparent', border: 'none', cursor: 'pointer',
      color: danger ? P.red : P.blueD, display: 'flex' }}
    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = danger ? '#FEF0ED' : P.pale; }}
    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
    {children}
  </button>
);

/* Pied de formulaire : Annuler + Enregistrer */
export const modalFooter = (onCancel: () => void, submitLabel: string, submitting = false) => (
  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 14, marginTop: 4,
    borderTop: `1px solid ${P.warmL}` }}>
    <SecondaryBtn onClick={onCancel} disabled={submitting}>Annuler</SecondaryBtn>
    <button type="submit" disabled={submitting} className="stk-btn"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 18px', borderRadius: 10,
        background: P.blue, color: '#fff', fontSize: 12, fontWeight: 700, border: 'none',
        cursor: submitting ? 'not-allowed' : 'pointer', fontFamily: 'inherit', opacity: submitting ? 0.75 : 1 }}>
      {submitting ? <Loader2 size={13} className="stk-spin" /> : <Save size={13} />}
      {submitting ? 'Enregistrement…' : submitLabel}
    </button>
  </div>
);

/* ─── Modal ──────────────────────────────────────────────── */
export const Modal = ({
  isOpen, onClose, title, subtitle, icon: Icon, error, children,
}: {
  isOpen: boolean; onClose: () => void; title: string; subtitle?: string;
  icon?: any; error?: string | null; children: React.ReactNode;
}) => {
  /* Fermer avec la touche Échap */
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={title}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(10,21,32,0.55)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 18, width: '100%', maxWidth: 760, maxHeight: '92vh',
        display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(10,21,32,0.25)' }}>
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
          <button onClick={onClose} title="Fermer (Échap)" aria-label="Fermer"
            style={{ padding: 7, background: 'rgba(255,255,255,0.16)', border: 'none', borderRadius: 9,
              cursor: 'pointer', color: '#fff', display: 'flex' }}>
            <X size={15} />
          </button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1, padding: 20 }}>
          {error && (
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
              background: '#FEF0ED', border: '1px solid #F5C4B3', borderRadius: 10, fontSize: 13, color: '#9A2D10' }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span style={{ fontWeight: 600 }}>{error}</span>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
};

/* ─── ImageUploadField ───────────────────────────────────── */
export const ImageUploadField = ({
  value, onChange, onClear,
}: { value?: File | string | null; onChange: (f: File) => void; onClear: () => void }) => {
  /* Aperçu : on crée l'URL une seule fois par fichier et on la libère ensuite */
  const preview = useMemo(
    () => (value instanceof File ? URL.createObjectURL(value) : value || null),
    [value]
  );
  useEffect(() => () => { if (value instanceof File && preview) URL.revokeObjectURL(preview); }, [value, preview]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <label style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', height: 88, border: `2px dashed ${P.warm}`, borderRadius: 12,
        cursor: 'pointer', background: P.pale, transition: 'border-color 0.15s, background 0.15s' }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = P.blue; (e.currentTarget as HTMLElement).style.background = '#fff'; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = P.warm; (e.currentTarget as HTMLElement).style.background = P.pale; }}>
        <Upload size={18} color={P.muted} />
        <span style={{ fontSize: 12, color: P.textSub, marginTop: 6, fontWeight: 600 }}>Cliquez pour téléverser</span>
        <span style={{ fontSize: 10, color: P.muted }}>PNG, JPG – max 5 Mo</span>
        <input type="file" accept="image/*" style={{ display: 'none' }}
          onChange={(e) => e.target.files?.[0] && onChange(e.target.files[0])} />
      </label>
      {preview && (
        <div style={{ position: 'relative', width: 64, height: 64, borderRadius: 12, overflow: 'visible',
          border: `1px solid ${P.warm}`, flexShrink: 0 }}>
          <img src={preview} alt="Aperçu" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 11 }} />
          <button type="button" onClick={onClear} aria-label="Retirer l'image"
            style={{ position: 'absolute', top: -6, right: -6, background: P.red, border: '2px solid #fff',
              borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center', padding: 0 }}>
            <X size={10} color="#fff" />
          </button>
        </div>
      )}
    </div>
  );
};

/* ─── SearchableSelect ───────────────────────────────────────
   Combobox avec recherche pour les listes qui peuvent devenir longues.
   `value` / `id` sont toujours des chaînes ; l'appelant convertit en nombre. */
export interface SearchableOption { id: string; label: string; sublabel?: string }

export const SearchableSelect = ({
  options, value, onChange, placeholder = 'Sélectionner…', required, emptyMessage = 'Aucun résultat',
}: {
  options: SearchableOption[]; value: string; onChange: (id: string) => void;
  placeholder?: string; required?: boolean; emptyMessage?: string;
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.id === value);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) { setOpen(false); setQuery(''); }
    };
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setQuery(''); } };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || (o.sublabel ?? '').toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        style={{ ...inp, textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 8, cursor: 'pointer', color: selected ? P.text : P.muted,
          borderColor: open ? P.blue : P.warm }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={14} color={P.muted}
          style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }} />
      </button>

      {/* Champ invisible pour conserver la validation HTML5 "required" */}
      {required && (
        <input tabIndex={-1} aria-hidden value={value} required onChange={() => {}}
          style={{ position: 'absolute', bottom: 0, opacity: 0, height: 1, width: '100%', pointerEvents: 'none' }} />
      )}

      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 30, background: '#fff',
          border: `1px solid ${P.warm}`, borderRadius: 12, boxShadow: '0 14px 34px rgba(10,21,32,0.18)', overflow: 'hidden' }}>
          <div style={{ padding: 8, borderBottom: `1px solid ${P.surface}` }}>
            <div style={{ position: 'relative' }}>
              <Search size={12} color={P.muted} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }} />
              {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher…"
                style={{ ...inp, height: 32, padding: '6px 10px 6px 28px', fontSize: 12 }} />
            </div>
          </div>
          <div role="listbox" style={{ maxHeight: 220, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '16px 12px', fontSize: 12, color: P.muted, textAlign: 'center' }}>{emptyMessage}</div>
            ) : filtered.map((o) => (
              <div key={o.id} role="option" aria-selected={o.id === value}
                onClick={() => { onChange(o.id); setOpen(false); setQuery(''); }}
                className="stk-row"
                style={{ padding: '9px 12px', cursor: 'pointer', fontSize: 13,
                  background: o.id === value ? P.pale : undefined,
                  borderLeft: `3px solid ${o.id === value ? P.blue : 'transparent'}` }}>
                <p style={{ margin: 0, fontWeight: 600, color: P.text }}>{o.label}</p>
                {o.sublabel && <p style={{ margin: 0, fontSize: 10, color: P.muted }}>{o.sublabel}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Vignette d'image ───────────────────────────────────── */
export const Thumb = ({ src, alt, size = 40 }: { src?: string | null; alt: string; size?: number }) => (
  src
    ? <img src={src} alt={alt} loading="lazy"
        style={{ width: size, height: size, borderRadius: 10, objectFit: 'cover', border: `1px solid ${P.warmL}`, flexShrink: 0, background: P.surface }} />
    : <div style={{ width: size, height: size, borderRadius: 10, background: P.pale, border: `1px dashed ${P.warm}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <ImageIcon size={Math.round(size * 0.42)} color={P.gray} />
      </div>
);

/* ─── FormRow / Field ────────────────────────────────────── */
export const FormRow = ({ children }: { children: React.ReactNode }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>{children}</div>
);

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><label style={lbl}>{label}</label>{children}</div>
);

/* ─── Onglets soulignés ──────────────────────────────────── */
export const Tabs = ({ tabs, active, onChange }: {
  tabs: { id: string; label: string; icon: any; count?: number }[];
  active: string; onChange: (id: string) => void;
}) => (
  <div role="tablist" style={{ display: 'flex', gap: 4, overflowX: 'auto' }}>
    {tabs.map((t) => {
      const on = active === t.id;
      return (
        <button key={t.id} role="tab" aria-selected={on} onClick={() => onChange(t.id)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '13px 14px', fontSize: 12,
            fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
            whiteSpace: 'nowrap', color: on ? P.blue : P.muted,
            borderBottom: `2.5px solid ${on ? P.blue : 'transparent'}`, marginBottom: -1 }}>
          <t.icon size={13} />{t.label}
          {t.count !== undefined && (
            <span style={{ background: on ? P.blue : P.surface, color: on ? '#fff' : P.muted, borderRadius: 9999,
              padding: '1px 8px', fontSize: 10 }}>{t.count}</span>
          )}
        </button>
      );
    })}
  </div>
);

/* ─── Tableaux ───────────────────────────────────────────── */
export const TableWrapper = ({ children }: { children: React.ReactNode }) => (
  <div style={{ ...card, overflow: 'hidden' }}>
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>{children}</table>
    </div>
  </div>
);

export const Th = ({ children }: { children?: React.ReactNode }) => (
  <th style={{ ...thStyle, textAlign: 'left' }}>
    {children}
  </th>
);

export const Td = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <td style={{ padding: '11px 14px', color: P.text, borderTop: `1px solid ${P.surface}`, verticalAlign: 'middle', ...style }}>
    {children}
  </td>
);

export const EmptyBlock = ({ icon, title, text, action }: {
  icon: React.ReactNode; title: string; text: string; action?: React.ReactNode;
}) => (
  <div style={{ padding: '44px 24px', textAlign: 'center' }}>
    <div style={{ width: 52, height: 52, background: P.pale, borderRadius: '50%', display: 'flex',
      alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>{icon}</div>
    <p style={{ fontWeight: 700, color: P.text, margin: '0 0 4px', fontSize: 14 }}>{title}</p>
    <p style={{ fontSize: 12, color: P.muted, margin: 0 }}>{text}</p>
    {action && <div style={{ marginTop: 16 }}>{action}</div>}
  </div>
);

export const EmptyRow = ({ cols, icon, msg, sub }: { cols: number; icon: React.ReactNode; msg: string; sub: string }) => (
  <tr><td colSpan={cols}><EmptyBlock icon={icon} title={msg} text={sub} /></td></tr>
);
