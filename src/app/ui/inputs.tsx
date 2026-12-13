"use client";
/**
 * Champs de choix pour les longues listes (communes, points de vente, produits, commerciaux…).
 *
 *   Select       remplace <select> à l'identique (value, onChange(e), <option>) : au-delà de 8 choix, il devient une
 *                liste avec moteur de recherche (sans accents ni majuscules), utilisable au clavier.
 *   MultiSelect  choix multiples : pastilles pour une courte liste ; au-delà de 12 choix, liste déroulante avec
 *                recherche, « Tout sélectionner » et « Effacer », et le nombre de choix retenus.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { C } from "./palette";

const inputBase: React.CSSProperties = {
  width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 13, background: "#fff",
  color: C.text, fontFamily: "inherit", outline: "none",
};

export const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

interface Opt { value: string; label: string; disabled?: boolean; group?: string }

/** Options d'un <select> écrit en JSX (y compris tableaux, fragments et <optgroup>). */
function optionsOf(children: React.ReactNode, group?: string): Opt[] {
  const out: Opt[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const el = child as React.ReactElement<any>;
    if (el.type === React.Fragment) { out.push(...optionsOf(el.props.children, group)); return; }
    if (el.type === "optgroup") { out.push(...optionsOf(el.props.children, el.props.label)); return; }
    if (el.type === "option") {
      const label = React.Children.toArray(el.props.children).join("");
      out.push({ value: String(el.props.value ?? label), label, disabled: el.props.disabled, group });
    }
  });
  return out;
}

/** Ferme un menu au clic à l'extérieur. */
function useOutside(ref: React.RefObject<HTMLElement | null>, onOutside: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOutside(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, onOutside, active]);
}

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { searchThreshold?: number };

export function Select({ children, value, onChange, style, disabled, searchThreshold = 8, multiple, ...rest }: SelectProps) {
  const options = useMemo(() => optionsOf(children), [children]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useOutside(box, () => setOpen(false), open);

  // Liste courte, choix multiple natif : le <select> du navigateur suffit
  if (multiple || options.length <= searchThreshold) {
    return <select value={value} onChange={onChange} style={style} disabled={disabled} multiple={multiple} {...rest}>{children}</select>;
  }
  const current = options.find((o) => o.value === String(value ?? ""));
  const q = normalize(query);
  const shown = (q ? options.filter((o) => normalize(`${o.label} ${o.group ?? ""}`).includes(q)) : options).slice(0, 200);
  const pick = (o: Opt) => {
    if (o.disabled) return;
    onChange?.({ target: { value: o.value }, currentTarget: { value: o.value } } as unknown as React.ChangeEvent<HTMLSelectElement>);
    setOpen(false); setQuery("");
  };
  const { width, minWidth, maxWidth, flex, margin, marginTop, marginLeft, ...fieldStyle } = (style ?? {}) as React.CSSProperties;
  return (
    <div ref={box} style={{ position: "relative", width: width ?? "100%", minWidth, maxWidth, flex, margin, marginTop, marginLeft }}>
      <button type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={rest["aria-label"] ?? rest.title}
        onClick={() => { setOpen(!open); setCursor(0); setTimeout(() => field.current?.focus(), 0); }}
        style={{ ...inputBase, ...fieldStyle, width: "100%", display: "flex", alignItems: "center", gap: 6, cursor: disabled ? "not-allowed" : "pointer",
          textAlign: "left", opacity: disabled ? 0.6 : 1 }}>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: current ? C.text : C.muted }}>
          {current?.label ?? "Choisir…"}
        </span>
        <ChevronDown size={14} style={{ color: C.muted, flexShrink: 0 }} />
      </button>
      {open && (
        <div role="listbox" style={{ position: "absolute", zIndex: 60, top: "calc(100% + 4px)", left: 0, minWidth: "100%", width: "max-content",
          maxWidth: 420, background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, boxShadow: "0 10px 30px rgba(13,27,42,0.15)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: 8, borderBottom: `1px solid ${C.lineL}` }}>
            <Search size={13} style={{ color: C.muted }} />
            <input ref={field} value={query} placeholder={`Rechercher parmi ${options.length}…`}
              onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, shown.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
                if (e.key === "Enter" && shown[cursor]) { e.preventDefault(); pick(shown[cursor]); }
                if (e.key === "Escape") setOpen(false);
              }}
              style={{ border: "none", outline: "none", fontSize: 13, flex: 1, fontFamily: "inherit", minWidth: 180 }} />
          </div>
          <div style={{ maxHeight: 280, overflowY: "auto", padding: 4 }}>
            {shown.length === 0 && <div style={{ padding: 10, fontSize: 12, color: C.muted }}>Aucun résultat pour « {query} »</div>}
            {shown.map((o, i) => (
              <div key={`${o.group ?? ""}${o.value}`} role="option" aria-selected={o.value === current?.value}
                onMouseDown={(e) => { e.preventDefault(); pick(o); }} onMouseEnter={() => setCursor(i)}
                style={{ padding: "7px 10px", borderRadius: 6, fontSize: 13, cursor: o.disabled ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", gap: 8, opacity: o.disabled ? 0.5 : 1,
                  background: i === cursor ? C.pale : "transparent", color: C.text }}>
                <span style={{ width: 14 }}>{o.value === current?.value && <Check size={13} style={{ color: C.blue }} />}</span>
                <span style={{ flex: 1 }}>{o.label}</span>
                {o.group && <span style={{ fontSize: 10, color: C.muted }}>{o.group}</span>}
              </div>
            ))}
            {options.length > 200 && shown.length === 200 &&
              <div style={{ padding: 8, fontSize: 11, color: C.muted }}>200 premiers résultats : précisez la recherche.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export function MultiSelect({ options, value, onChange, placeholder = "Toutes", searchThreshold = 12 }: {
  options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; placeholder?: string;
  searchThreshold?: number;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, () => setOpen(false), open);
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  if (options.length <= searchThreshold) {
    return (
      <div className="flex flex-wrap gap-1.5" style={{ minHeight: 36, alignItems: "center" }}>
        {options.length === 0 && <span style={{ fontSize: 12, color: C.muted }}>{placeholder}</span>}
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button key={o.value} type="button" onClick={() => toggle(o.value)}
              style={{ fontSize: 11, padding: "4px 10px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit",
                border: `1px solid ${on ? C.blue : C.line}`, background: on ? C.blue : "#fff", color: on ? "#fff" : C.sub, fontWeight: 600 }}>
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }
  const q = normalize(query);
  const shown = q ? options.filter((o) => normalize(o.label).includes(q)) : options;
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  return (
    <div ref={box} style={{ position: "relative" }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        style={{ ...inputBase, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", cursor: "pointer", minHeight: 36, textAlign: "left" }}>
        {value.length === 0 && <span style={{ color: C.muted, flex: 1 }}>{placeholder}</span>}
        {value.slice(0, 4).map((v) => (
          <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "2px 8px", borderRadius: 999,
            background: C.pale, color: C.blue, fontWeight: 600 }}>
            {labelOf(v)}
            <X size={11} role="button" aria-label={`Retirer ${labelOf(v)}`} onClick={(e) => { e.stopPropagation(); toggle(v); }} />
          </span>
        ))}
        {value.length > 4 && <span style={{ fontSize: 11, color: C.sub, fontWeight: 600 }}>+ {value.length - 4}</span>}
        <span style={{ flex: 1 }} />
        <ChevronDown size={14} style={{ color: C.muted }} />
      </button>
      {open && (
        <div style={{ position: "absolute", zIndex: 60, top: "calc(100% + 4px)", left: 0, right: 0, minWidth: 260, background: "#fff",
          border: `1px solid ${C.line}`, borderRadius: 10, boxShadow: "0 10px 30px rgba(13,27,42,0.15)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: 8, borderBottom: `1px solid ${C.lineL}` }}>
            <Search size={13} style={{ color: C.muted }} />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Rechercher parmi ${options.length}…`}
              style={{ border: "none", outline: "none", fontSize: 13, flex: 1, fontFamily: "inherit" }} />
          </div>
          <div className="flex items-center justify-between" style={{ padding: "6px 10px", fontSize: 11, color: C.sub }}>
            <span>{value.length} sélectionné(s)</span>
            <span className="flex gap-3">
              <button type="button" onClick={() => onChange(Array.from(new Set([...value, ...shown.map((o) => o.value)])))}
                style={{ background: "none", border: "none", color: C.blue, cursor: "pointer", fontWeight: 600, fontSize: 11 }}>
                {q ? "Sélectionner les résultats" : "Tout sélectionner"}
              </button>
              <button type="button" onClick={() => onChange([])}
                style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontWeight: 600, fontSize: 11 }}>Effacer</button>
            </span>
          </div>
          <div style={{ maxHeight: 260, overflowY: "auto", padding: 4 }}>
            {shown.length === 0 && <div style={{ padding: 10, fontSize: 12, color: C.muted }}>Aucun résultat pour « {query} »</div>}
            {shown.slice(0, 300).map((o) => {
              const on = value.includes(o.value);
              return (
                <label key={o.value} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 6, fontSize: 13,
                  cursor: "pointer", background: on ? C.pale : "transparent" }}>
                  <input type="checkbox" checked={on} onChange={() => toggle(o.value)} />{o.label}
                </label>
              );
            })}
            {shown.length > 300 && <div style={{ padding: 8, fontSize: 11, color: C.muted }}>300 premiers résultats : précisez la recherche.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
