"use client";
// Boîte à outils commune des écrans métier (même langage visuel que Activations / Analyse POS).
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, X } from "lucide-react";
import { apiService } from "../ApiService";

/* ─── Palette et formatage (fichiers sans React, réexportés ici) ─── */
import { C, P, TONES, type Tone } from "./palette";
import { fmt, fmtCFA, fmtDate, fmtDateTime, pct, daysAgo } from "./format";
export { C, P, TONES, fmt, fmtCFA, fmtDate, fmtDateTime, pct, daysAgo };
export type { Tone };
import { MultiSelect, Select, normalize } from "./inputs";
export { MultiSelect, Select, normalize };

/* ─── Accès API ───────────────────────────────────────────── */
export async function parseError(res: Response): Promise<string> {
  try {
    const d = await res.json();
    if (typeof d === "string") return d;
    if (d.error) return d.error;
    if (d.detail) return d.detail;
    const [key, value] = Object.entries(d)[0] ?? [];
    return key ? `${key} : ${Array.isArray(value) ? value[0] : value}` : "Une erreur est survenue.";
  } catch { return `Erreur ${res.status}`; }
}
const unwrap = (d: any) => (Array.isArray(d) || !Array.isArray(d?.results) ? d : d.results);
export async function apiGet<T>(url: string, params: Record<string, any> = {}): Promise<T> {
  const res = await apiService.get(url, params);
  if (!res.ok) throw new Error(await parseError(res));
  return unwrap(await res.json()) as T;
}
/** Comme apiGet, sans extraire `results` : pour les réponses paginées {count, page, results}. */
export async function apiGetRaw<T>(url: string, params: Record<string, any> = {}): Promise<T> {
  const res = await apiService.get(url, params);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as T;
}
export async function apiSend<T>(method: "post" | "put" | "patch" | "delete", url: string, body: any = {}, isFormData = false): Promise<T> {
  const res = method === "delete" ? await apiService.delete(url) : await apiService[method](url, body, isFormData);
  if (!res.ok) throw new Error(await parseError(res));
  return (res.status === 204 ? null : await res.json()) as T;
}
/** Télécharge un fichier protégé par le jeton (export CSV…). */
export async function downloadFile(url: string, filename: string) {
  const res = await apiService.get(url);
  if (!res.ok) throw new Error(await parseError(res));
  const blob = await res.blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
export function toCsv(rows: Record<string, any>[], columns: { key: string; label: string }[]) {
  const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "﻿" + [columns.map((c) => esc(c.label)).join(";"),
    ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(";"))].join("\n");
}
export function saveCsv(rows: Record<string, any>[], columns: { key: string; label: string }[], filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toCsv(rows, columns)], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
}

/** Charge une ressource et expose { data, loading, error, reload }. */
export function useApi<T>(url: string | null, params: Record<string, any> = {}, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(params);
  const reload = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setError(null);
    try { setData(await apiGet<T>(url, JSON.parse(key))); }
    catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [url, key]);
  useEffect(() => { reload(); }, [reload]);
  return { data, setData, loading, error, reload };
}

/* ─── Styles de base ──────────────────────────────────────── */
/** Carte commune à tous les écrans : fond blanc, bordure claire, coins 16 px, ombre légère. */
export const card: React.CSSProperties = {
  background: "#fff", border: `1px solid ${C.lineL}`, borderRadius: 16, boxShadow: "0 1px 3px rgba(13,80,140,0.06)",
};
/** Champ de saisie / liste déroulante commun à tous les formulaires. */
export const inputStyle: React.CSSProperties = {
  width: "100%", height: 38, borderRadius: 10, padding: "8px 12px", fontSize: 13, boxSizing: "border-box",
  background: "#fff", border: `1.5px solid ${C.line}`, color: C.text, outline: "none", fontFamily: "inherit",
  transition: "border-color 0.15s, box-shadow 0.15s",
};
/** En-tête et cellule de tableau communs (le composant Table et les tableaux faits main). */
export const thStyle: React.CSSProperties = {
  padding: "10px 12px", textAlign: "left", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase",
  letterSpacing: 0.3, whiteSpace: "nowrap", borderBottom: `1px solid ${C.lineL}`,
};
export const tdStyle: React.CSSProperties = { padding: "10px 12px", borderTop: `0.5px solid ${C.surface}`, verticalAlign: "middle" };
export const btn = (bg: string, color = "#fff"): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 10,
  background: bg, color, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit",
});
export const btnGhost: React.CSSProperties = { ...btn("#fff", C.sub), border: `1px solid ${C.line}` };

/* ─── Composants ──────────────────────────────────────────── */
export const Chip = ({ label, tone = "grey" }: { label: React.ReactNode; tone?: Tone }) => (
  <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, fontWeight: 700, background: TONES[tone].bg,
    color: TONES[tone].tx, whiteSpace: "nowrap" }}>{label}</span>
);

export function Banner({ icon: Icon, kicker, title, text, actions }: {
  icon: React.ComponentType<any>; kicker: string; title: string; text?: string; actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl p-5" style={{ background: C.navy }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div style={{ maxWidth: 720 }}>
          <div className="flex items-center gap-2 mb-1.5">
            <Icon size={16} style={{ color: C.blueL }} />
            <span style={{ color: "rgba(200,230,248,0.9)", fontSize: 12, fontWeight: 600 }}>{kicker}</span>
          </div>
          <p style={{ color: "#fff", fontSize: 17, fontWeight: 700, lineHeight: 1.35 }}>{title}</p>
          {text && <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, marginTop: 6 }}>{text}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/**
 * Indicateur chiffré, identique dans tous les modules : libellé, valeur, précision, pastille d'icône à droite.
 * Couleur : `tone` (palette du kit) ou `color` (code hexadécimal) ; `growth` affiche l'évolution en %.
 */
export function KpiCard({ icon: Icon, label, value, sub, tone, color, growth }: {
  icon?: React.ComponentType<any>; label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode;
  tone?: Tone; color?: string; growth?: number;
}) {
  const accent = color || TONES[tone || "blue"].dot;
  return (
    <div style={{ ...card, padding: 16, display: "flex", justifyContent: "space-between", gap: 10, minWidth: 0 }}>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: C.muted, margin: 0 }}>{label}</p>
        <p style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "6px 0 0", lineHeight: 1.15,
          fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{value}</p>
        {growth !== undefined && Number.isFinite(growth) ? (
          <p style={{ fontSize: 11, fontWeight: 700, margin: "4px 0 0", color: growth >= 0 ? C.green : C.red }}>
            {growth >= 0 ? "▲" : "▼"} {Math.abs(growth).toFixed(1).replace(".", ",")} % vs période précédente
          </p>
        ) : sub ? <p style={{ fontSize: 11, color: C.muted, margin: "4px 0 0" }}>{sub}</p> : null}
      </div>
      {Icon && (
        <div style={{ width: 40, height: 40, borderRadius: 11, background: `${accent}1A`, display: "flex",
          alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon size={18} style={{ color: accent }} />
        </div>
      )}
    </div>
  );
}

/** Ancien nom, conservé pour les écrans qui l'utilisent. */
export const Kpi = KpiCard;

/** Carte avec titre (icône, sous-titre facultatif, actions à droite) : le bloc de base de tous les écrans. */
export function Panel({ icon: Icon, title, subtitle, right, children, pad = true, span, style }: {
  icon?: React.ComponentType<any>; title: React.ReactNode; subtitle?: React.ReactNode; right?: React.ReactNode;
  children: React.ReactNode; pad?: boolean; span?: boolean; style?: React.CSSProperties;
}) {
  return (
    <div style={{ ...card, padding: pad ? 16 : 0, minWidth: 0, gridColumn: span ? "1 / -1" : undefined, ...style }}>
      <div className="flex flex-wrap items-start justify-between gap-2" style={{
        paddingBottom: 12, marginBottom: 12, borderBottom: `0.5px solid ${C.lineL}`,
        ...(pad ? {} : { padding: "14px 16px", marginBottom: 0 }) }}>
        <div style={{ minWidth: 0 }}>
          <span className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 700, color: C.text }}>
            {Icon && <Icon size={14} style={{ color: C.blue }} />}{title}
          </span>
          {subtitle && <p style={{ fontSize: 11, color: C.muted, margin: "3px 0 0", paddingLeft: Icon ? 22 : 0 }}>{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

/** Titre de bloc à l'intérieur d'une carte (même filet que Panel). */
export const CardTitle = ({ icon: Icon, label, right }: { icon?: React.ComponentType<any>; label: React.ReactNode; right?: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-2" style={{ paddingBottom: 12, marginBottom: 12, borderBottom: `0.5px solid ${C.lineL}` }}>
    <span className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 700, color: C.text }}>
      {Icon && <Icon size={14} style={{ color: C.blue }} />}{label}
    </span>
    {right}
  </div>
);

/** Petit chiffre secondaire à l'intérieur d'une carte (fond bleu très clair). */
export const MiniStat = ({ label, value, sub }: { label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode }) => (
  <div style={{ background: C.pale, border: `1px solid ${C.lineL}`, borderRadius: 12, padding: "10px 12px", minWidth: 0 }}>
    <p style={{ fontSize: 10, fontWeight: 700, color: C.muted, margin: 0 }}>{label}</p>
    <p style={{ fontSize: 16, fontWeight: 800, color: C.text, margin: "3px 0 0", fontVariantNumeric: "tabular-nums" }}>{value}</p>
    {sub && <p style={{ fontSize: 10, color: C.muted, margin: "2px 0 0" }}>{sub}</p>}
  </div>
);

export function Tabs<T extends string>({ value, onChange, items }: {
  value: T; onChange: (v: T) => void; items: { value: T; label: string; icon?: React.ComponentType<any>; count?: number }[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(({ value: v, label, icon: Icon, count }) => {
        const on = v === value;
        return (
          <button key={v} onClick={() => onChange(v)} style={{
            ...btn(on ? C.blue : "#fff", on ? "#fff" : C.sub), border: on ? "none" : `1px solid ${C.line}`, padding: "7px 12px" }}>
            {Icon && <Icon size={13} />}{label}
            {count !== undefined && <span style={{ fontSize: 10, opacity: 0.8 }}>({count})</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Empty({ icon: Icon, title, text }: { icon: React.ComponentType<any>; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      <Icon size={26} style={{ color: C.blueL, marginBottom: 8 }} />
      <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{title}</div>
      {text && <div style={{ fontSize: 12, color: C.muted, marginTop: 4, maxWidth: 460 }}>{text}</div>}
    </div>
  );
}

export const Loading = ({ label = "Chargement…" }: { label?: string }) => (
  <div className="flex items-center justify-center gap-2 py-10" style={{ color: C.muted, fontSize: 13 }}>
    <Loader2 size={16} className="animate-spin" /> {label}
  </div>
);

export function ErrorBox({ message, onClose }: { message: string | null; onClose?: () => void }) {
  if (!message) return null;
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: C.redBg, color: C.redTx, fontSize: 13 }}>
      <AlertTriangle size={15} /> <span style={{ flex: 1 }}>{message}</span>
      {onClose && <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: C.redTx }}><X size={14} /></button>}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1" style={{ fontSize: 11, fontWeight: 600, color: C.sub }}>
      {label}{children}
      {hint && <span style={{ fontSize: 10, fontWeight: 400, color: C.muted }}>{hint}</span>}
    </label>
  );
}

export function Modal({ title, onClose, children, width = 560, footer }: {
  title: string; onClose: () => void; children: React.ReactNode; width?: number; footer?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(10,30,46,0.45)" }}
      onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...card, width: "100%", maxWidth: width, maxHeight: "90vh",
        display: "flex", flexDirection: "column" }}>
        <div className="flex items-center justify-between" style={{ padding: "14px 18px", borderBottom: `0.5px solid ${C.lineL}` }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{title}</span>
          <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: C.muted }}>
            <X size={16} />
          </button>
        </div>
        <div style={{ padding: 18, overflowY: "auto" }}>{children}</div>
        {footer && <div className="flex justify-end gap-2" style={{ padding: "12px 18px", borderTop: `0.5px solid ${C.lineL}` }}>{footer}</div>}
      </div>
    </div>
  );
}

export interface Column<T> { key: string; label: string; render?: (row: T) => React.ReactNode; align?: "left" | "right" | "center"; width?: number }

/** Texte cherchable d'une ligne : les valeurs simples de ses colonnes (et de ses sous-objets). */
const searchText = (row: Record<string, any>): string =>
  Object.values(row).map((v) => (v && typeof v === "object" ? (Array.isArray(v) ? "" : searchText(v)) : String(v ?? ""))).join(" ");

const PAGE_SIZES = [25, 50, 100];

/**
 * Tableau de l'application : pagination dès 25 lignes (25 / 50 / 100 par page) et recherche dans les lignes dès 10.
 * `search={false}` retire la recherche (tableaux déjà filtrés par le serveur), `pageSize` change la page par défaut.
 */
export function Table<T extends Record<string, any>>({ rows, columns, empty, onRowClick, pageSize = 25, search = true }: {
  rows: T[]; columns: Column<T>[]; empty?: React.ReactNode; onRowClick?: (row: T) => void; max?: number;
  pageSize?: number; search?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize);
  const [query, setQuery] = useState("");
  const q = normalize(query);
  const shown = q ? rows.filter((r) => normalize(searchText(r)).includes(q)) : rows;
  const pages = Math.max(1, Math.ceil(shown.length / size));
  // Les écrans recréent souvent la liste à chaque rendu : on ne revient en page 1 que si elle change vraiment
  useEffect(() => { setPage(1); }, [rows.length, query, size]);
  if (!rows.length) return <>{empty ?? <Empty icon={AlertTriangle} title="Aucune donnée" />}</>;
  const current = Math.min(page, pages);
  return (
    <div>
      {search && rows.length > 10 && (
        <div className="flex items-center gap-2" style={{ padding: "0 0 10px" }}>
          <div style={{ position: "relative", flex: 1, maxWidth: 360 }}>
            <Search size={13} style={{ position: "absolute", left: 10, top: 10, color: C.muted }} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Rechercher dans ${rows.length} lignes…`}
              aria-label="Rechercher dans le tableau" style={{ ...inputStyle, paddingLeft: 30 }} />
          </div>
          {q && <span style={{ fontSize: 11, color: C.muted }}>{shown.length} résultat(s)</span>}
        </div>
      )}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr>{columns.map((c) => (
              <th key={c.key} style={{ ...thStyle, textAlign: c.align ?? "left", width: c.width }}>{c.label}</th>
            ))}</tr>
          </thead>
          <tbody>
            {shown.slice((current - 1) * size, current * size).map((row, i) => (
              <tr key={row.id ?? `${current}-${i}`} onClick={onRowClick ? () => onRowClick(row) : undefined}
                style={{ cursor: onRowClick ? "pointer" : "default", borderBottom: `0.5px solid ${C.surface}` }}
                onMouseEnter={(e) => onRowClick && (e.currentTarget.style.background = C.pale)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                {columns.map((c) => (
                  <td key={c.key} style={{ ...tdStyle, textAlign: c.align ?? "left", color: C.text }}>
                    {c.render ? c.render(row) : row[c.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={columns.length} style={{ ...tdStyle, color: C.muted, textAlign: "center" }}>Aucune ligne ne correspond à « {query} ».</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {shown.length > PAGE_SIZES[0] && (
        <div className="flex flex-wrap items-center justify-between gap-2" style={{ paddingTop: 8 }}>
          <label style={{ fontSize: 11, color: C.muted, display: "flex", alignItems: "center", gap: 6 }}>
            Lignes par page
            <select value={size} onChange={(e) => setSize(Number(e.target.value))} style={{ ...inputStyle, width: 70, padding: "4px 6px" }}>
              {Array.from(new Set([...PAGE_SIZES, pageSize])).sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <Pager page={current} count={shown.length} size={size} onPage={setPage} bare />
        </div>
      )}
    </div>
  );
}

/** Barre de progression horizontale avec libellé. */
export function Bar({ value, max = 100, tone = "blue", label }: { value: number; max?: number; tone?: Tone; label?: string }) {
  const width = max ? Math.max(0, Math.min(100, (100 * value) / max)) : 0;
  return (
    <div className="flex items-center gap-2" style={{ minWidth: 90 }}>
      <div style={{ flex: 1, height: 7, borderRadius: 4, background: C.surface, overflow: "hidden" }}>
        <div style={{ width: `${width}%`, height: "100%", background: TONES[tone].dot, borderRadius: 4 }} />
      </div>
      {label !== undefined && <span style={{ fontSize: 11, color: C.sub, fontWeight: 600, minWidth: 38, textAlign: "right" }}>{label}</span>}
    </div>
  );
}

/** Statut de fraîcheur d'une fiche selon sa dernière vérification. */
export function freshnessTone(d?: string | null): Tone {
  if (!d) return "red";
  const days = (Date.now() - new Date(d).getTime()) / 86400000;
  return days <= 90 ? "green" : days <= 180 ? "amber" : "red";
}

/** Pied de liste paginée par le serveur : « 1–20 sur 134 » et page précédente / suivante. */
export function Pager({ page, count, size, onPage, bare = false }: { page: number; count: number; size: number; onPage: (p: number) => void; bare?: boolean }) {
  if (count === 0) return null;
  const pages = Math.max(1, Math.ceil(count / size));
  const nav = (disabled: boolean): React.CSSProperties => ({ ...btnGhost, padding: "5px 9px", opacity: disabled ? 0.5 : 1,
    cursor: disabled ? "not-allowed" : "pointer" });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2" style={bare ? { gap: 12 } : { padding: "11px 16px", borderTop: `1px solid ${C.lineL}`, background: C.surface }}>
      <span style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>{(page - 1) * size + 1}–{Math.min(page * size, count)} sur {count}</span>
      <div className="flex items-center gap-1.5">
        <button onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Page précédente" style={nav(page === 1)}><ChevronLeft size={14} /></button>
        <span style={{ fontSize: 12, fontWeight: 700, color: C.sub }}>Page {page} / {pages}</span>
        <button onClick={() => onPage(page + 1)} disabled={page === pages} aria-label="Page suivante" style={nav(page === pages)}><ChevronRight size={14} /></button>
      </div>
    </div>
  );
}

/**
 * Pagination d'une liste affichée sur mesure : `const pg = usePagination(rows)` puis `pg.rows.map(…)` et `{pg.pager}`
 * sous la liste (rien à afficher sous 25 lignes). Revient en page 1 quand la liste change.
 */
export function usePagination<T>(rows: T[], size = 25) {
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [rows.length]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  return {
    rows: rows.slice((current - 1) * size, current * size),
    pager: rows.length > size
      ? <div style={{ paddingTop: 8 }}><Pager page={current} count={rows.length} size={size} onPage={setPage} bare /></div>
      : null,
  };
}
