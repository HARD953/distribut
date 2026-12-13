"use client";
/**
 * Remplissage d'un véhicule : jauge réutilisée par les véhicules, le chargement d'un camion, l'affectation d'une
 * commande à un vendeur-livreur et la création d'une tournée. API : /fleet/check/ (simulation, ne refuse rien).
 */
import React, { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { apiSend } from "./kit";
import { C } from "./palette";

export interface FleetLoad { units: number; weight_kg: number; volume_l: number; unknown: string[] }
export interface FleetFill { rates: Partial<Record<"weight_kg" | "volume_l" | "units", number>>; pct: number | null; over: boolean;
  limit: string | null }
export interface FleetVehicle { id: number; name: string; plate: string; kind: string; kind_label: string; depot: number; depot_name: string;
  max_weight_kg: number | null; max_volume_l: number | null; max_units: number | null; status: "actif" | "inactif"; note: string;
  vendor: { id: number; name: string } | null; load?: FleetLoad; fill?: FleetFill }

const n = (v: number) => Math.round(v).toLocaleString("fr-FR");

/** Barre et chiffres du remplissage (au-delà de 100 % : refusé au chargement). */
export function FillBar({ vehicle, compact }: { vehicle: FleetVehicle; compact?: boolean }) {
  const pct = vehicle.fill?.pct ?? null;
  const tone = pct == null ? C.grey : pct > 100 ? C.red : pct >= 90 ? C.amber : C.green;
  const load = vehicle.load;
  const parts = load ? [
    vehicle.max_weight_kg ? `${n(load.weight_kg)} / ${n(vehicle.max_weight_kg)} kg` : null,
    vehicle.max_volume_l ? `${n(load.volume_l)} / ${n(vehicle.max_volume_l)} L` : null,
    vehicle.max_units ? `${n(load.units)} / ${n(vehicle.max_units)} unités` : null,
  ].filter(Boolean) : [];
  return (
    <div style={{ minWidth: compact ? 140 : undefined }}>
      <div style={{ height: 8, borderRadius: 4, background: C.surface, overflow: "hidden" }}>
        <div style={{ width: `${Math.min(pct ?? 0, 100)}%`, height: "100%", background: tone }} />
      </div>
      <div style={{ fontSize: 11, marginTop: 4, color: C.sub }}>
        <b style={{ color: tone }}>{pct == null ? "Capacité non renseignée" : `${Math.round(pct)} %`}</b>
        {parts.length > 0 && <span> · {parts.join(" · ")}</span>}
      </div>
      {!compact && load && load.unknown.length > 0 && (
        <div style={{ fontSize: 11, color: C.amberTx, marginTop: 2 }}>
          Sans poids ni volume (comptés en unités seulement) : {load.unknown.join(", ")}. Renseignez-les dans Stock & produits.
        </div>
      )}
    </div>
  );
}

/**
 * Simulation en direct : ce qui est déjà à bord (commercial) + ce qu'on s'apprête à charger.
 * body : { vendor | vehicle, lines?: [{variant, quantity}], orders?: [], transfers?: [] }
 */
export function LoadGauge({ body, title = "Remplissage du véhicule" }: { body: Record<string, unknown> | null; title?: string }) {
  const [data, setData] = useState<(FleetVehicle & { who?: string; aboard?: FleetLoad | null }) | { vehicle: null; who?: string } | null>(null);
  const key = JSON.stringify(body);
  useEffect(() => {
    if (!body) { setData(null); return; }
    const t = setTimeout(() => { apiSend<any>("post", "/fleet/check/", body).then(setData).catch(() => setData(null)); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!data) return null;
  const box: React.CSSProperties = { padding: 12, borderRadius: 10, border: `1px solid ${C.lineL}`, background: C.pale };
  if (!("id" in data)) {
    return <div style={{ ...box, fontSize: 12, color: C.muted }}>
      <Truck size={13} style={{ verticalAlign: "-2px" }} /> Aucun véhicule attribué{data.who ? ` à ${data.who}` : ""} : la capacité n&apos;est pas contrôlée
      (Livraisons & véhicules › Véhicules).
    </div>;
  }
  return (
    <div style={{ ...box, borderColor: data.fill?.over ? C.red : C.lineL }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: C.text, marginBottom: 6 }}>
        <Truck size={13} style={{ verticalAlign: "-2px" }} /> {title} : {data.name}{data.who ? ` (${data.who})` : ""}
        {data.aboard && data.aboard.units > 0 && <span style={{ fontWeight: 400, color: C.muted }}> · déjà à bord : {n(data.aboard.units)} unités</span>}
      </div>
      <FillBar vehicle={data} />
      {data.fill?.over && <div style={{ fontSize: 12, color: C.redTx, fontWeight: 700, marginTop: 6 }}>
        Trop chargé : le chargement sera refusé. Retirez des produits, faites deux voyages ou prenez un véhicule plus grand.
      </div>}
    </div>
  );
}
