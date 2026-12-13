"use client";
/**
 * Photo d'un distributeur (dépôt principal ou secondaire) partout où il est cité.
 * Le serveur renvoie une fois pour toutes les vignettes des distributeurs visibles (/network/photos/, par id et par
 * nom) : les écrans n'ont qu'à poser <PosName name=… /> ou <PosAvatar … /> à côté du nom. Sans photo : initiales.
 */
import React, { useEffect, useState } from "react";
import { MEDIA_URL } from "@/lib/config";
import { apiService } from "../ApiService";

type Photos = { by_id: Record<string, string>; by_name: Record<string, string> };

let cache: Photos | null = null;
let pending: Promise<Photos> | null = null;
const listeners = new Set<(p: Photos) => void>();

function load(): Promise<Photos> {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = apiService.get("/network/photos/")
      .then(async (res: Response) => (res.ok ? ((await res.json()) as Photos) : { by_id: {}, by_name: {} }))
      .catch(() => ({ by_id: {}, by_name: {} }))
      .then((p) => { cache = p; listeners.forEach((l) => l(p)); return p; });
  }
  return pending;
}

/** À appeler après l'ajout ou le changement d'une photo de distributeur. */
export function refreshPosPhotos() {
  cache = null; pending = null;
  load();
}

const absolute = (src?: string | null) => (src && src.startsWith("/") ? `${MEDIA_URL.replace(/\/+$/, "")}${src}` : src);

export function usePosPhoto(id?: number | string | null, name?: string | null): string | null {
  const [photos, setPhotos] = useState<Photos | null>(cache);
  useEffect(() => {
    if (!cache) load();
    listeners.add(setPhotos);
    return () => { listeners.delete(setPhotos); };
  }, []);
  if (!photos) return null;
  const url = (id != null && photos.by_id[String(id)]) || (name && photos.by_name[name]) || null;
  return absolute(url) ?? null;
}

const initialsOf = (name: string) =>
  name.replace(/^(Dépôt|Distributeur)\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** Vignette ronde du distributeur (photo, sinon initiales). */
export function PosAvatar({ id, name, size = 32 }: { id?: number | string | null; name: string; size?: number }) {
  const src = usePosPhoto(id, name);
  const [broken, setBroken] = useState(false);
  const box: React.CSSProperties = { width: size, height: size, borderRadius: Math.round(size / 3.2), flexShrink: 0,
    overflow: "hidden", display: "inline-flex", alignItems: "center", justifyContent: "center", verticalAlign: "middle" };
  if (src && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} title={name} width={size} height={size} loading="lazy" decoding="async"
      onError={() => setBroken(true)} style={{ ...box, objectFit: "cover", border: "1px solid #E2E8F0", background: "#EDF2F7" }} />;
  }
  return (
    <span title={name} style={{ ...box, background: "var(--lf-tint,#D6EAF6)", color: "var(--lf-ink,#0A5A8A)",
      fontSize: Math.max(9, size * 0.36), fontWeight: 800 }}>{initialsOf(name)}</span>
  );
}

/** Nom du distributeur précédé de sa photo, sur une ligne (sub : ligne secondaire facultative). */
export function PosName({ id, name, sub, size = 30, bold = true }:
  { id?: number | string | null; name?: string | null; sub?: React.ReactNode; size?: number; bold?: boolean }) {
  if (!name) return <>—</>;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0, verticalAlign: "middle" }}>
      <PosAvatar id={id} name={name} size={size} />
      <span style={{ minWidth: 0 }}>
        <span style={{ fontWeight: bold ? 700 : 400 }}>{name}</span>
        {sub && <><br /><span style={{ fontSize: 10, color: "#5A7A92" }}>{sub}</span></>}
      </span>
    </span>
  );
}
