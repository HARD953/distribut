"use client";
/**
 * Logos officiels des opérateurs mobiles (Orange, MTN, Moov Africa, Wave), en tuile carrée arrondie de taille uniforme.
 * Fichiers dans public/operators/ (marques de leurs propriétaires). Absent : tuile grisée.
 */
import React from "react";

export type OperatorKey = "orange" | "mtn" | "moov" | "wave";

export const OPERATOR_NAMES: Record<OperatorKey, string> = { orange: "Orange", mtn: "MTN", moov: "Moov Africa", wave: "Wave" };

// Fond de la tuile et marge intérieure (le logo MTN n'est qu'un contour noir : il se pose sur son jaune)
const TILE: Record<OperatorKey, { src: string; bg: string; pad: number }> = {
  orange: { src: "/operators/orange.svg", bg: "#FF7900", pad: 0 },
  mtn: { src: "/operators/mtn.svg", bg: "#FFCB05", pad: 0.12 },
  moov: { src: "/operators/moov.png", bg: "#FFFFFF", pad: 0.1 },
  wave: { src: "/operators/wave.png", bg: "#1DC4FF", pad: 0 },
};

export function OperatorLogo({ op, size = 24, active = true, title }: { op: OperatorKey; size?: number; active?: boolean; title?: string }) {
  const t = TILE[op];
  const pad = Math.round(size * t.pad);
  return (
    <span title={title ?? OPERATOR_NAMES[op]} style={{
      width: size, height: size, borderRadius: Math.round(size * 0.24), background: t.bg, padding: pad, flexShrink: 0,
      display: "inline-flex", alignItems: "center", justifyContent: "center", overflow: "hidden", boxSizing: "border-box",
      border: op === "moov" ? "1px solid #E2E8F0" : "none", opacity: active ? 1 : 0.35, filter: active ? undefined : "grayscale(1)",
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={t.src} alt={OPERATOR_NAMES[op]} width={size - 2 * pad} height={size - 2 * pad} style={{ objectFit: "contain", display: "block" }} />
    </span>
  );
}
