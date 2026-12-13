"use client";
// Petits éléments d'affichage du module Distributeurs : logos, pastilles, champs, pagination, fenêtre, visionneuse.
import React, { useEffect } from "react";
import { AlertCircle, Briefcase, Building, ChevronLeft, ChevronRight, Loader2, ShoppingBag, Trash2, X, ZoomIn } from "lucide-react";
import dynamic from "next/dynamic";
import { P, inputStyle as inp } from "../ui/kit";
import { OperatorLogo } from "../ui/OperatorLogo";
import { NATURES, OPERATORS, getPhotoColor, getPhotoLabel, paginationRange, type NatureKey, type OperatorKey, type POSPhoto } from "./logic";
import { Select } from "../ui/inputs";

export const lbl: React.CSSProperties = { display: "block", fontSize: 11, fontWeight: 700, color: P.mutedD, marginBottom: 5 };
export const btnPrimary: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 15px", borderRadius: 10, background: P.blue,
  color: "#fff", fontSize: 12, fontWeight: 700, border: "none", cursor: "pointer", fontFamily: "inherit",
};
export const btnSecondary: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 15px", borderRadius: 10, background: "#fff",
  color: P.mutedD, fontSize: 12, fontWeight: 700, border: `1.5px solid ${P.warm}`, cursor: "pointer", fontFamily: "inherit",
};

export const GLOBAL_CSS = `
  @keyframes pvSpin { to { transform: rotate(360deg); } }
  @keyframes pvPop { 0% { transform: scale(0.97); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
  .pv-spin { animation: pvSpin 0.8s linear infinite; }
  .pv-pop { animation: pvPop 0.16s ease; }
  .pv-root input:not([type=checkbox]):not([type=file]):not([type=range]):focus,
  .pv-root select:focus, .pv-root textarea:focus { border-color: var(--lf-blue,#1A8FD1) !important; box-shadow: 0 0 0 3px rgba(26,143,209,0.15); }
  .pv-row { transition: background 0.12s; }
  .pv-row:hover { background: var(--lf-pale,#EDF5FA); }
  .pv-btn { transition: opacity 0.15s, transform 0.1s; }
  .pv-btn:active:not(:disabled) { transform: scale(0.98); }
  .pv-form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; }
  .pv-geo-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .pv-detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; }
  .pv-photo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  @media (max-width: 1000px) { .pv-detail-grid { grid-template-columns: 1fr; } }
  @media (max-width: 760px) {
    .pv-form-grid { grid-template-columns: 1fr; }
    .pv-geo-grid { grid-template-columns: 1fr; }
    .pv-photo-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (prefers-reduced-motion: reduce) { .pv-spin { animation-duration: 2s; } .pv-pop { animation: none; } }
`;

/* ─── Logos opérateurs mobiles (logos officiels, voir ui/OperatorLogo) ─── */
export type LogoProps = { size?: number; active?: boolean };
const logoOf = (op: OperatorKey) => {
  const Logo = ({ size = 36, active = true }: LogoProps) => <OperatorLogo op={op} size={size} active={active} />;
  Logo.displayName = `Logo(${op})`;
  return Logo;
};
export const OrangeLogo = logoOf("orange");
export const MTNLogo = logoOf("mtn");
export const MoovLogo = logoOf("moov");
export const WaveLogo = logoOf("wave");

export const LOGOS: Record<OperatorKey, React.FC<LogoProps>> = { orange: OrangeLogo, mtn: MTNLogo, moov: MoovLogo, wave: WaveLogo };
export const MOBILE_OPERATORS = OPERATORS.map((o) => ({ ...o, Logo: LOGOS[o.key] }));
export const NATURE_ICONS: Record<NatureKey, React.ComponentType<any>> = { distributeur_principal: Building, distributeur_secondaire: Briefcase, pdv: ShoppingBag };
export const NATURE_OPTIONS = NATURES.map((n) => ({ ...n, icon: NATURE_ICONS[n.value] }));
export const getNatureOpts = (n: string) => NATURE_OPTIONS.find((x) => x.value === n) || NATURE_OPTIONS[2];
export const getActiveOperators = (p: { moov?: boolean; orange?: boolean; mtn?: boolean; wave?: boolean }) => MOBILE_OPERATORS.filter((op) => p[op.key]);

export function downloadCsv(name: string, head: string[], rows: (string | number)[][]) {
  const csv = "\uFEFF" + [head, ...rows].map((r) => r.map((f) => `"${String(f ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  a.download = name; a.click();
}

/* ─── Carte (sans SSR) ──────────────────────────────────── */
export const MapWithNoSSR = dynamic(
  () => import("@/components/Map").then((mod) => {
    const MapWithAvatars = (props: any) => <mod.default {...props} showAvatars={props.showAvatars} />;
    return MapWithAvatars;
  }),
  {
    ssr: false,
    loading: () => (
      <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: P.surface }}>
        <div style={{ textAlign: "center" }}>
          <Loader2 size={26} className="pv-spin" style={{ color: P.blue, margin: "0 auto 8px" }} />
          <p style={{ color: P.textSub, fontWeight: 600, fontSize: 12, margin: 0 }}>Chargement de la carte…</p>
        </div>
      </div>
    ),
  }
);

/* ─── Petits composants ─────────────────────────────────── */
export const Pill = ({ bg, fg, dot, children, style }: { bg: string; fg: string; dot?: string; children: React.ReactNode; style?: React.CSSProperties }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 9999, fontSize: 11, fontWeight: 700, background: bg, color: fg, whiteSpace: "nowrap", ...style }}>
    {dot && <span style={{ width: 6, height: 6, borderRadius: "50%", background: dot }} />}{children}
  </span>
);

export const SectionTitle = ({ icon: Icon, label }: { icon: any; label: string }) => (
  <h4 style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, fontWeight: 800, color: P.text, margin: 0 }}><Icon size={13} style={{ color: P.blue }} /> {label}</h4>
);

export const EmptyState = ({ icon, title, sub, action }: { icon: React.ReactNode; title: string; sub?: string; action?: React.ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "44px 24px", textAlign: "center" }}>
    <div style={{ width: 52, height: 52, borderRadius: "50%", background: P.pale, display: "flex", alignItems: "center", justifyContent: "center", color: P.blue, marginBottom: 12 }}>{icon}</div>
    <p style={{ fontSize: 14, fontWeight: 700, color: P.text, margin: 0 }}>{title}</p>
    {sub && <p style={{ fontSize: 12, color: P.muted, margin: "4px 0 0", maxWidth: 340 }}>{sub}</p>}
    {action && <div style={{ marginTop: 14 }}>{action}</div>}
  </div>
);

export const FormInput = ({ label, value, onChange, type = "text", placeholder = "", disabled = false, min, max, step }: {
  label: string; value: string | number | null | undefined; onChange: (v: string) => void; type?: string; placeholder?: string;
  disabled?: boolean; min?: number; max?: number; step?: string;
}) => (
  <div>
    <label style={lbl}>{label}</label>
    <input type={type} value={value ?? ""} disabled={disabled} min={min} max={max} step={step} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)} style={{ ...inp, background: disabled ? P.surface : "#fff", cursor: disabled ? "not-allowed" : "text" }} />
  </div>
);

export const FormSelect = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) => (
  <div>
    <label style={lbl}>{label}</label>
    <Select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...inp, cursor: "pointer" }}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  </div>
);

export const ScoreInput = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) => (
  <div>
    <label style={{ ...lbl, marginBottom: 4 }}>{label}</label>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <input type="range" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ flex: 1, accentColor: P.blue }} />
      <span style={{ fontSize: 12, fontWeight: 800, color: P.text, minWidth: 28, textAlign: "right" }}>{value}</span>
    </div>
  </div>
);

export const ProgressBar = ({ label, value, max, color }: { label: string; value: number; max: number; color: string }) => {
  const pct = Math.max(0, Math.min(100, ((Number(value) || 0) / max) * 100));
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
        <span style={{ color: P.textSub, fontWeight: 600 }}>{label}</span><span style={{ fontWeight: 800, color: P.text }}>{value}/{max}</span>
      </div>
      <div style={{ height: 7, borderRadius: 9, background: P.surface, overflow: "hidden" }}><div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 9, transition: "width 0.4s" }} /></div>
    </div>
  );
};

export const ActionBtn = ({ onClick, title, danger, children }: { onClick: () => void; title: string; danger?: boolean; children: React.ReactNode }) => (
  <button className="pv-btn" onClick={(e) => { e.stopPropagation(); onClick(); }} title={title} aria-label={title}
    style={{ padding: 7, borderRadius: 8, background: "transparent", border: "none", cursor: "pointer", display: "flex" }}
    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = danger ? "#FEF0ED" : P.pale; }}
    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>{children}</button>
);

export const NatureBadge = ({ nature, size = "sm" }: { nature: string; size?: "sm" | "md" }) => {
  const n = getNatureOpts(nature); const Icon = n.icon;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: size === "sm" ? "2px 8px" : "3px 10px", borderRadius: 9999, background: n.bg, border: `1px solid ${n.color}44`, fontSize: size === "sm" ? 10 : 11, fontWeight: 700, color: n.color, whiteSpace: "nowrap" }}>
      <Icon size={size === "sm" ? 10 : 12} /> {size === "sm" ? n.shortLabel : n.label}
    </span>
  );
};

export const OperatorBadges = ({ p, size = 18 }: { p: { moov?: boolean; orange?: boolean; mtn?: boolean; wave?: boolean }; size?: number }) => {
  const ops = getActiveOperators(p);
  if (!ops.length) return <span style={{ color: P.muted, fontSize: 11 }}>—</span>;
  return <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{ops.map((op) => <span key={op.key} title={op.label} style={{ display: "flex" }}><op.Logo size={size} active /></span>)}</div>;
};

export const Pager = ({ page, perPage, count, onPage, onPerPage }: { page: number; perPage: number; count: number; onPage: (p: number) => void; onPerPage: (n: number) => void }) => {
  if (!count) return null;
  const total = Math.max(1, Math.ceil(count / perPage));
  const pb = (disabled: boolean, active = false): React.CSSProperties => ({ padding: "5px 10px", minWidth: 30, borderRadius: 8, fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: disabled ? "not-allowed" : "pointer", border: `1px solid ${active ? P.blue : P.warm}`, background: active ? P.blue : "#fff", color: active ? "#fff" : disabled ? P.warm : P.textSub, display: "inline-flex", alignItems: "center", justifyContent: "center" });
  return (
    <div style={{ padding: "11px 16px", borderTop: `1px solid ${P.warmL}`, background: P.surface, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: P.muted, fontWeight: 600 }}>
        <Select value={perPage} onChange={(e) => onPerPage(Number(e.target.value))} aria-label="Lignes par page" style={{ ...inp, width: "auto", height: 30, padding: "2px 8px", fontSize: 12 }}>{[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}</Select>
        <span>{(page - 1) * perPage + 1}–{Math.min(page * perPage, count)} sur {count}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <button aria-label="Page précédente" onClick={() => onPage(Math.max(1, page - 1))} disabled={page === 1} style={pb(page === 1)}><ChevronLeft size={14} /></button>
        {paginationRange(page, total).map((n, i) => n === "…" ? <span key={`ellipsis-${i}`} style={{ padding: "0 6px", color: P.muted, fontSize: 12 }}>…</span> : <button key={n} onClick={() => onPage(n as number)} style={pb(false, n === page)}>{n}</button>)}
        <button aria-label="Page suivante" onClick={() => onPage(Math.min(total, page + 1))} disabled={page === total} style={pb(page === total)}><ChevronRight size={14} /></button>
      </div>
    </div>
  );
};

export const DateRangeFilter = ({ label, icon: Icon, fromValue, toValue, onFromChange, onToChange }: { label: string; icon: any; fromValue: string; toValue: string; onFromChange: (v: string) => void; onToChange: (v: string) => void }) => {
  const has = !!(fromValue || toValue);
  return (
    <div style={{ padding: "10px 12px", background: has ? P.pale : "#fff", border: `1.5px solid ${has ? P.blue : P.warm}`, borderRadius: 12, minWidth: 230 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
        <Icon size={12} style={{ color: has ? P.blue : P.muted }} /><span style={{ fontSize: 11, fontWeight: 700, color: has ? P.blueD : P.mutedD }}>{label}</span>
        {has && <button onClick={() => { onFromChange(""); onToChange(""); }} aria-label="Effacer" style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", display: "flex", color: P.red }}><X size={12} /></button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <input type="date" aria-label={`${label} — début`} value={fromValue} onChange={(e) => onFromChange(e.target.value)} style={{ ...inp, height: 32, fontSize: 11, padding: "4px 8px" }} />
        <input type="date" aria-label={`${label} — fin`} value={toValue} min={fromValue || undefined} onChange={(e) => onToChange(e.target.value)} style={{ ...inp, height: 32, fontSize: 11, padding: "4px 8px" }} />
      </div>
    </div>
  );
};

/* ─── Visionneuse d'images ──────────────────────────────── */
export const Lightbox = ({ images, index, onClose, onIndex }: { images: { src: string; label?: string; color?: string }[]; index: number; onClose: () => void; onIndex: (i: number) => void }) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "ArrowLeft") onIndex(Math.max(0, index - 1));
      if (e.key === "ArrowRight") onIndex(Math.min(images.length - 1, index + 1));
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [index, images.length, onClose, onIndex]);
  const img = images[index];
  if (!img) return null;
  const nav: React.CSSProperties = { padding: "8px 16px", background: "rgba(255,255,255,0.12)", border: "none", borderRadius: 10, color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
  return (
    <div role="dialog" aria-modal="true" aria-label="Photo agrandie" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(10,21,32,0.92)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ position: "relative", maxWidth: 760, width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <img src={img.src} alt={img.label || ""} style={{ width: "100%", borderRadius: 14, maxHeight: "78vh", objectFit: "contain" }} />
        {img.label && <span style={{ position: "absolute", top: 10, left: 10, padding: "4px 10px", borderRadius: 9999, background: img.color || P.blue, color: "#fff", fontSize: 11, fontWeight: 700 }}>{img.label}</span>}
        <button onClick={onClose} aria-label="Fermer" style={{ position: "absolute", top: 10, right: 10, padding: 8, background: "rgba(0,0,0,0.5)", border: "none", borderRadius: 10, cursor: "pointer", color: "#fff", display: "flex" }}><X size={16} /></button>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
          <button onClick={() => onIndex(Math.max(0, index - 1))} disabled={index === 0} style={{ ...nav, opacity: index === 0 ? 0.35 : 1 }}>← Précédent</button>
          <span style={{ color: "rgba(255,255,255,0.8)", fontSize: 12, fontWeight: 600 }}>{index + 1} / {images.length}</span>
          <button onClick={() => onIndex(Math.min(images.length - 1, index + 1))} disabled={index === images.length - 1} style={{ ...nav, opacity: index === images.length - 1 ? 0.35 : 1 }}>Suivant →</button>
        </div>
      </div>
    </div>
  );
};

export const PhotoThumb = ({ photo, onOpen, onDelete }: { photo: POSPhoto; onOpen: () => void; onDelete?: () => void }) => (
  <div className="group" style={{ position: "relative", aspectRatio: "1", borderRadius: 12, overflow: "hidden", border: `1px solid ${P.warmL}`, background: P.surface }}>
    <img src={photo.thumbnail || photo.image} alt={getPhotoLabel(photo.type)} loading="lazy" onClick={onOpen} style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in" }} />
    <span style={{ position: "absolute", top: 6, left: 6, padding: "2px 7px", borderRadius: 9999, background: getPhotoColor(photo.type), color: "#fff", fontSize: 10, fontWeight: 700 }}>{getPhotoLabel(photo.type)}</span>
    <div style={{ position: "absolute", bottom: 6, right: 6, display: "flex", gap: 4 }}>
      <button type="button" onClick={onOpen} aria-label="Agrandir" style={{ padding: 5, background: "rgba(255,255,255,0.92)", borderRadius: 7, border: "none", cursor: "pointer", display: "flex" }}><ZoomIn size={12} color={P.text} /></button>
      {onDelete && <button type="button" onClick={onDelete} aria-label="Supprimer la photo" style={{ padding: 5, background: P.red, borderRadius: 7, border: "none", cursor: "pointer", display: "flex" }}><Trash2 size={12} color="#fff" /></button>}
    </div>
  </div>
);

/* ─── Modale ────────────────────────────────────────────── */
export const ModalWrapper = ({ onClose, title, subtitle, icon: Icon, children, footer, maxWidth = 900 }: { onClose: () => void; title: string; subtitle?: string; icon: any; children: React.ReactNode; footer: React.ReactNode; maxWidth?: number }) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(10,21,32,0.55)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }}>
      <div className="pv-pop" style={{ background: "#fff", borderRadius: 18, width: "100%", maxWidth, maxHeight: "92vh", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 20px 60px rgba(10,21,32,0.25)" }}>
        <div style={{ background: P.banner, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 36, height: 36, background: "rgba(255,255,255,0.16)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon size={17} color="#fff" /></div>
            <div><h3 style={{ fontSize: 15, fontWeight: 800, color: "#fff", margin: 0 }}>{title}</h3>{subtitle && <p style={{ fontSize: 11, color: "rgba(200,230,248,0.85)", margin: "2px 0 0" }}>{subtitle}</p>}</div>
          </div>
          <button onClick={onClose} aria-label="Fermer" style={{ padding: 7, background: "rgba(255,255,255,0.16)", border: "none", borderRadius: 9, cursor: "pointer", color: "#fff", display: "flex" }}><X size={15} /></button>
        </div>
        <div style={{ overflowY: "auto", flex: 1, padding: 20, display: "flex", flexDirection: "column", gap: 18 }}>{children}</div>
        <div style={{ borderTop: `1px solid ${P.warmL}`, padding: "14px 20px", display: "flex", justifyContent: "flex-end", gap: 10, background: P.surface, flexShrink: 0 }}>{footer}</div>
      </div>
    </div>
  );
};

export const FormErrors = ({ errors }: { errors: string[] }) => !errors.length ? null : (
  <div role="alert" style={{ display: "flex", gap: 10, padding: "10px 14px", background: "#FEF0ED", border: "1px solid #F5C4B3", borderRadius: 12, fontSize: 12, color: "#9A2D10" }}>
    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
    <ul style={{ margin: 0, paddingLeft: 16, fontWeight: 600 }}>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
  </div>
);
