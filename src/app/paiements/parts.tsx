"use client";
// Petits éléments d'affichage du module Paiements (pastilles, pagination, ligne vide, graphiques).
import React from "react";
import { ChevronLeft, ChevronRight, Receipt } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis,
  YAxis } from "recharts";
import { C, Panel, btnGhost, fmtCFA } from "../ui/kit";
import { AGEING_COLORS, compact, methodOf, monthLabel, recoOf, type Overview } from "./logic";

export const Pill = ({ bg, fg, dot, children }: { bg: string; fg: string; dot?: string; children: React.ReactNode }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 9999, fontSize: 11,
    fontWeight: 700, background: bg, color: fg, whiteSpace: "nowrap" }}>
    {dot && <span style={{ width: 6, height: 6, borderRadius: "50%", background: dot }} />}{children}
  </span>
);

export const RecoPill = ({ k }: { k: string }) => {
  const r = recoOf(k);
  return <Pill bg={r.bg} fg={r.fg} dot={r.dot}>{r.label}</Pill>;
};

export const MethodTag = ({ m }: { m: string }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: C.sub, fontWeight: 600, whiteSpace: "nowrap" }}>
    <span style={{ width: 9, height: 9, borderRadius: 3, background: methodOf(m).color }} />{methodOf(m).label}
  </span>
);

export function Pager({ page, pages, count, size, onPage }: { page: number; pages: number; count: number; size: number; onPage: (p: number) => void }) {
  if (count === 0) return null;
  const nav = (disabled: boolean): React.CSSProperties => ({ ...btnGhost, padding: "5px 9px", opacity: disabled ? 0.5 : 1,
    cursor: disabled ? "not-allowed" : "pointer" });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2" style={{ padding: "11px 16px", borderTop: `1px solid ${C.lineL}`, background: C.surface }}>
      <span style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>{(page - 1) * size + 1}–{Math.min(page * size, count)} sur {count}</span>
      <div className="flex items-center gap-1.5">
        <button onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Page précédente" style={nav(page === 1)}><ChevronLeft size={14} /></button>
        <span style={{ fontSize: 12, fontWeight: 700, color: C.sub }}>Page {page} / {pages}</span>
        <button onClick={() => onPage(page + 1)} disabled={page === pages} aria-label="Page suivante" style={nav(page === pages)}><ChevronRight size={14} /></button>
      </div>
    </div>
  );
}

export const EmptyRow = ({ cols, title, text }: { cols: number; title: string; text: string }) => (
  <tr><td colSpan={cols} style={{ padding: "44px 20px", textAlign: "center" }}>
    <Receipt size={26} style={{ color: C.line, margin: "0 auto 8px", display: "block" }} />
    <p style={{ fontSize: 13, fontWeight: 700, color: C.text, margin: "0 0 3px" }}>{title}</p>
    <p style={{ fontSize: 12, color: C.muted, margin: 0 }}>{text}</p>
  </td></tr>
);

export function Charts({ overview, termDays }: { overview: Overview; termDays: number }) {
  const monthly = overview.monthly.map((m) => ({ ...m, label: monthLabel(m.key) }));
  const axis = { fontSize: 10, fill: C.muted };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
      <Panel title="Ancienneté des créances" subtitle={`Montants restant dus, selon le retard par rapport à l'échéance (${termDays} jours)`}>
        <div style={{ height: 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overview.ageing} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={C.surface} />
              <XAxis dataKey="name" tick={{ ...axis, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={compact} />
              <Tooltip formatter={(v: any) => fmtCFA(Number(v))} />
              <Bar dataKey="value" name="Reste dû" radius={[5, 5, 0, 0]}>
                {overview.ageing.map((_, i) => <Cell key={i} fill={AGEING_COLORS[i]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      <Panel title="Facturé et encaissé — 6 derniers mois" subtitle="Facturation par mois de commande, encaissement par mois de paiement">
        <div style={{ height: 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthly} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={C.surface} />
              <XAxis dataKey="label" tick={{ ...axis, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={compact} />
              <Tooltip formatter={(v: any) => fmtCFA(Number(v))} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="billed" name="Facturé" fill={C.blueL} radius={[5, 5, 0, 0]} />
              <Line type="monotone" dataKey="collected" name="Encaissé" stroke={C.green} strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}
