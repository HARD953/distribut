"use client";
/**
 * Marque blanche du dashboard : quand le compte appartient à un établissement qui a une charte (logo + couleurs,
 * renvoyée par /api/me/ dans `branding`), le dashboard prend ses couleurs et affiche son logo.
 * Les couleurs passent par des variables CSS (--lf-*) que la palette (ui/palette.ts) utilise avec la couleur
 * LanfiaLink en secours : sans charte, rien ne change.
 */
import React, { useEffect } from "react";
import { MEDIA_URL } from "@/lib/config";

export interface Branding {
  name: string;
  logo: string | null;
  colors: Partial<Record<"primary" | "dark" | "light" | "ink" | "banner" | "pale" | "tint" | "surface" | "line" | "line_light", string>>;
}

const VARS: Record<string, string> = {
  primary: "--lf-blue", dark: "--lf-blue-d", light: "--lf-blue-l", ink: "--lf-ink", banner: "--lf-banner",
  pale: "--lf-pale", tint: "--lf-tint", surface: "--lf-surface", line: "--lf-line", line_light: "--lf-line-l",
};
const HEX = /^#[0-9A-Fa-f]{6}$/;

const absolute = (src: string | null) =>
  !src ? null : src.startsWith("http") ? src : `${MEDIA_URL.replace(/\/+$/, "")}${src}`;

/** Applique (puis retire au démontage ou au changement de compte) les couleurs de l'établissement. */
export function useBranding(branding?: Branding | null) {
  const key = JSON.stringify(branding?.colors || null);
  useEffect(() => {
    const root = document.documentElement;
    const colors = branding?.colors || {};
    const applied: string[] = [];
    Object.entries(VARS).forEach(([k, cssVar]) => {
      const value = colors[k as keyof Branding["colors"]];
      if (value && HEX.test(value)) {
        root.style.setProperty(cssVar, value);
        applied.push(cssVar);
      }
    });
    return () => applied.forEach((v) => root.style.removeProperty(v));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** Logo de l'en-tête : celui de l'établissement s'il en a un, sinon la marque LanfiaLink. */
export function BrandMark({ branding, collapsed = false, size = 32, compact = false }:
  { branding?: Branding | null; collapsed?: boolean; size?: number; compact?: boolean }) {
  const logo = absolute(branding?.logo ?? null);
  if (logo && !collapsed) {
    return (
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt={branding!.name} style={{ height: compact ? 24 : size, maxWidth: "100%", objectFit: "contain", display: "block" }} />
        {!compact && <p style={{ color: "#5A7A92", fontSize: 10, marginTop: 4 }}>Espace de pilotage · avec LanfiaLink</p>}
      </div>
    );
  }
  const initials = branding ? branding.name.slice(0, 1).toUpperCase() : null;
  return (
    <>
      <div style={{
        width: size, height: size, borderRadius: Math.round(size / 3.5), flexShrink: 0,
        background: "linear-gradient(135deg,var(--lf-blue,#1A8FD1),var(--lf-blue-d,#0D6FAB))",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {initials ? <span style={{ color: "#FFFFFF", fontWeight: 800, fontSize: size * 0.45 }}>{initials}</span> : (
          <svg width={size / 2} height={size / 2} viewBox="0 0 24 24" fill="none" stroke="white"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2" />
            <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
          </svg>
        )}
      </div>
      {!collapsed && (
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ color: "var(--lf-ink,#0A5A8A)", fontSize: compact ? 15 : 14, fontWeight: 700, lineHeight: 1.2 }}>
            {branding?.name || "LanfiaLink"}
          </p>
          {!compact && <p style={{ color: "#5A8AAA", fontSize: 11, marginTop: 2 }}>Espace de pilotage</p>}
        </div>
      )}
    </>
  );
}
