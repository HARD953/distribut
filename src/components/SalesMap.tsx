"use client";
/**
 * Carte des ventes terrain : un point par vente (position GPS du vendeur-livreur au moment de la vente, ou à défaut
 * celle du client), bleu pour un point de vente, violet pour un pushcart ; la taille suit le montant.
 */
import React, { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export interface SalePoint {
  id: string; latitude: number; longitude: number; kind: "pdv" | "pushcart"; client_name: string; merchant_id: string | null;
  commercial: string; product: string; quantity: number; amount: string | number; distributor: string; date: string;
  geo_source: "vente" | "client" | null;
}

const COLORS = { pdv: "var(--lf-blue,#1A8FD1)", pushcart: "#2E4DB0" };
const money = (v: string | number) => `${Math.round(Number(v)).toLocaleString("fr-FR")} FCFA`;

function FitBounds({ points }: { points: SalePoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const lats = points.map((p) => p.latitude), lngs = points.map((p) => p.longitude);
    const bounds: [[number, number], [number, number]] = [[Math.min(...lats), Math.min(...lngs)], [Math.max(...lats), Math.max(...lngs)]];
    if (bounds[0][0] === bounds[1][0] && bounds[0][1] === bounds[1][1]) map.setView(bounds[0], 15);
    else map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
  }, [map, points]);
  return null;
}

export default function SalesMap({ points, onClient }: { points: SalePoint[]; onClient?: (merchantId: string) => void }) {
  const max = Math.max(1, ...points.map((p) => Number(p.amount)));
  return (
    <MapContainer center={[5.345, -4.02]} zoom={12} style={{ height: "100%", width: "100%", borderRadius: 12 }} scrollWheelZoom>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      <FitBounds points={points} />
      {points.map((p) => (
        <CircleMarker key={p.id} center={[p.latitude, p.longitude]} radius={6 + 14 * Math.sqrt(Number(p.amount) / max)}
          pathOptions={{ color: "#fff", weight: 1.5, fillColor: COLORS[p.kind], fillOpacity: 0.8 }}>
          <Popup>
            <div style={{ fontSize: 12, lineHeight: 1.5 }}>
              <b>{p.client_name}</b> ({p.kind === "pushcart" ? "pushcart" : "point de vente"})<br />
              {p.quantity} × {p.product} — <b>{money(p.amount)}</b><br />
              Commercial : {p.commercial || "—"} · Distributeur : {p.distributor}<br />
              {new Date(p.date).toLocaleString("fr-FR")}
              {p.geo_source === "client" && <><br /><i>Position du client (vente sans GPS)</i></>}
              {p.merchant_id && onClient && <><br /><a style={{ cursor: "pointer" }} onClick={() => onClient(p.merchant_id!)}>Passeport {p.merchant_id}</a></>}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
