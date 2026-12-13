"use client";
/**
 * Vignette d'un produit, à côté de son nom partout où il est cité. Le serveur fournit une image de 256 px
 * (~15 Ko), chargée seulement quand elle devient visible ; un clic l'affiche en grand. Sans image : pastille aux
 * initiales du produit.
 */
import React, { useEffect, useState } from "react";
import { MEDIA_URL } from "@/lib/config";

// Adresse relative du serveur (/media/…) → adresse complète du serveur de fichiers
const absolute = (src?: string | null) => (src && src.startsWith("/") ? `${MEDIA_URL.replace(/\/+$/, "")}${src}` : src);

const COLORS = ["#0B5FB8", "#0A9E7A", "#D08A00", "#2E4DB0", "#B03318", "#0E8C8C", "#8E44AD", "#C0392B"];
const colorOf = (name: string) => COLORS[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const initialsOf = (name: string) => name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

// Les tailles demandées par les écrans sont agrandies d'autant : images produits plus lisibles partout
const SCALE = 1.6;

/** Aperçu en grand, au-dessus de la page (Échap ou clic pour fermer). */
function Zoom({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-label={name} onClick={(e) => { e.stopPropagation(); onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(10,30,46,.55)", display: "flex",
        alignItems: "center", justifyContent: "center", padding: 16, cursor: "zoom-out" }}>
      <div style={{ background: "#fff", borderRadius: 16, padding: 16, maxWidth: "90vw", textAlign: "center",
        boxShadow: "0 20px 60px rgba(0,0,0,.3)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={name} style={{ width: 320, maxWidth: "80vw", height: "auto", borderRadius: 10, display: "block" }} />
        <p style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: "#0A1E2E", maxWidth: 320 }}>{name}</p>
      </div>
    </div>
  );
}

export function ProductThumb({ src, name, size: asked = 28, onClick }: { src?: string | null; name: string; size?: number; onClick?: () => void }) {
  const [broken, setBroken] = useState(false);
  const [zoom, setZoom] = useState(false);
  const size = Math.round(asked * SCALE);
  src = absolute(src);
  const canZoom = !!src && !broken && !onClick;
  const open = canZoom ? (e: React.MouseEvent) => { e.stopPropagation(); setZoom(true); } : onClick;
  const box: React.CSSProperties = { width: size, height: size, borderRadius: Math.round(size / 4), flexShrink: 0, overflow: "hidden",
    display: "inline-flex", alignItems: "center", justifyContent: "center", verticalAlign: "middle", cursor: open ? "zoom-in" : undefined };
  if (src && !broken) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={name} title={name} width={size} height={size} loading="lazy" decoding="async" onClick={open}
          onError={() => setBroken(true)} style={{ ...box, objectFit: "cover", background: "#EDF2F7", border: "1px solid #E2E8F0" }} />
        {zoom && <Zoom src={src} name={name} onClose={() => setZoom(false)} />}
      </>
    );
  }
  return (
    <span title={name} onClick={onClick} style={{ ...box, background: colorOf(name), color: "#fff", fontSize: Math.max(9, size * 0.38), fontWeight: 800 }}>
      {initialsOf(name)}
    </span>
  );
}

/** Nom du produit précédé de sa vignette, sur une ligne. */
export function ProductLabel({ src, name, sub, size = 28 }: { src?: string | null; name: string; sub?: React.ReactNode; size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}>
      <ProductThumb src={src} name={name} size={size} />
      <span style={{ minWidth: 0 }}>
        <span style={{ fontWeight: 700 }}>{name}</span>
        {sub && <><br /><span style={{ fontSize: 10, color: "#5A7A92" }}>{sub}</span></>}
      </span>
    </span>
  );
}
