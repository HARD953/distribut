"use client";
/**
 * Livraisons › Véhicules : le parc de chaque dépôt, ce que chaque véhicule peut porter et ce qu'il porte maintenant
 * (plan de chargement). Un véhicule est confié à un vendeur-livreur (son camion, ses tournées) ; tout
 * chargement qui dépasse sa capacité est refusé.
 * API : /fleet/vehicles/, /fleet/vehicles/<id>/, /fleet/defaults/, /deliveries/options/ (vendeurs-livreurs du dépôt).
 */
import React, { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Truck } from "lucide-react";
import { C, Chip, Empty, ErrorBox, Field, Loading, Modal, Panel, Table, apiGet, apiSend, btn, btnGhost, inputStyle, useApi } from "./ui/kit";
import { useRights } from "./ui/rights";
import { Select } from "./ui/inputs";
import { FillBar, type FleetVehicle } from "./ui/LoadGauge";

interface Defaults { kind: string; label: string; max_weight_kg?: number; max_volume_l?: number }
interface People { drivers: { id: number; name: string; depot: string; same_depot: boolean }[] }

const num = (v: string) => (v.trim() === "" ? null : Number(v));

function VehicleModal({ vehicle, onClose, onDone }: { vehicle: FleetVehicle | null; onClose: () => void; onDone: () => void }) {
  const depots = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const defaults = useApi<Defaults[]>("/fleet/defaults/", {}, []);
  const [f, setF] = useState({
    depot: vehicle ? String(vehicle.depot) : "", name: vehicle?.name ?? "", plate: vehicle?.plate ?? "", kind: vehicle?.kind ?? "tricycle",
    max_weight_kg: vehicle?.max_weight_kg != null ? String(vehicle.max_weight_kg) : "",
    max_volume_l: vehicle?.max_volume_l != null ? String(vehicle.max_volume_l) : "",
    max_units: vehicle?.max_units != null ? String(vehicle.max_units) : "",
    holder: vehicle?.vendor ? String(vehicle.vendor.id) : "",
    status: vehicle?.status ?? "actif", note: vehicle?.note ?? "",
  });
  const [people, setPeople] = useState<People | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const d = depots.data?.distributors[0]; if (!f.depot && d) setF((x) => ({ ...x, depot: String(d.id) })); }, [depots.data, f.depot]);
  useEffect(() => {
    if (!f.depot) return;
    apiGet<People>("/deliveries/options/", { distributor: f.depot }).then(setPeople).catch(() => setPeople(null));
  }, [f.depot]);
  // À la création, capacités proposées selon le type (modifiables)
  const pickKind = (kind: string) => {
    const d = defaults.data.find((x) => x.kind === kind);
    setF((x) => ({ ...x, kind, ...(vehicle ? {} : { max_weight_kg: d?.max_weight_kg != null ? String(d.max_weight_kg) : "",
      max_volume_l: d?.max_volume_l != null ? String(d.max_volume_l) : "" }) }));
  };
  useEffect(() => { if (!vehicle && defaults.data.length && !f.max_weight_kg && !f.max_volume_l) pickKind(f.kind); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaults.data]);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const body = { depot: Number(f.depot), name: f.name, plate: f.plate, kind: f.kind, status: f.status, note: f.note,
        max_weight_kg: num(f.max_weight_kg), max_volume_l: num(f.max_volume_l), max_units: num(f.max_units),
        vendor: f.holder ? Number(f.holder) : null };
      if (vehicle) await apiSend("patch", `/fleet/vehicles/${vehicle.id}/`, body); else await apiSend("post", "/fleet/vehicles/", body);
      onDone();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={vehicle ? `Véhicule : ${vehicle.name}` : "Nouveau véhicule"} width={620} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !f.name.trim() || !f.depot} onClick={submit}>Enregistrer</button></>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Dépôt"><Select style={inputStyle} value={f.depot} disabled={Boolean(vehicle)} onChange={(e) => setF({ ...f, depot: e.target.value, holder: "" })}>
            {depots.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="Type"><Select style={inputStyle} value={f.kind} onChange={(e) => pickKind(e.target.value)}>
            {defaults.data.map((d) => <option key={d.kind} value={d.kind}>{d.label}</option>)}</Select></Field>
          <Field label="Nom"><input style={inputStyle} value={f.name} placeholder="Tricycle 1" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Immatriculation"><input style={inputStyle} value={f.plate} placeholder="AB-123-CI" onChange={(e) => setF({ ...f, plate: e.target.value })} /></Field>
        </div>
        <p style={{ fontSize: 12, fontWeight: 700, color: C.sub, margin: "8px 0 0" }}>Ce qu&apos;il peut porter</p>
        <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>Une capacité laissée vide n&apos;est pas contrôlée. Un chargement qui en dépasse une est refusé.</p>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
          <Field label="Charge utile (kg)"><input type="number" min={0} style={inputStyle} value={f.max_weight_kg} onChange={(e) => setF({ ...f, max_weight_kg: e.target.value })} /></Field>
          <Field label="Volume utile (litres)"><input type="number" min={0} style={inputStyle} value={f.max_volume_l} onChange={(e) => setF({ ...f, max_volume_l: e.target.value })} /></Field>
          <Field label="Unités au plus" hint="Facultatif"><input type="number" min={0} style={inputStyle} value={f.max_units} onChange={(e) => setF({ ...f, max_units: e.target.value })} /></Field>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Confié à" hint="Le vendeur-livreur qui l'utilise (ventes et tournées)">
            <Select style={inputStyle} value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })}>
              <option value="">Personne (choisi à chaque tournée)</option>
              {people?.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}{d.same_depot ? "" : ` (${d.depot})`}</option>)}
            </Select></Field>
          <Field label="Statut"><Select style={inputStyle} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as FleetVehicle["status"] })}>
            <option value="actif">Actif</option><option value="inactif">Inactif (en panne, vendu…)</option></Select></Field>
        </div>
      </div>
    </Modal>
  );
}

export default function VehiclesPanel() {
  const can = useRights("commande");
  const vehicles = useApi<FleetVehicle[]>("/fleet/vehicles/", {}, []);
  const [editing, setEditing] = useState<FleetVehicle | null | "new">(null);
  const [error, setError] = useState<string | null>(null);
  const remove = async (v: FleetVehicle) => {
    if (!window.confirm(`Supprimer le véhicule « ${v.name} » ?`)) return;
    try { await apiSend("delete", `/fleet/vehicles/${v.id}/`); vehicles.reload(); } catch (e: any) { setError(e.message); }
  };
  return (
    <Panel icon={Truck} title="Véhicules et chargement"
      subtitle="Ce que chaque véhicule peut porter et ce qu'il porte maintenant : stock confié au vendeur-livreur pas encore vendu, et ses tournées prévues ou en cours."
      right={can("create") ? <button style={btn(C.blue)} onClick={() => setEditing("new")}><Plus size={13} /> Nouveau véhicule</button> : undefined}>
      <ErrorBox message={vehicles.error || error} onClose={() => setError(null)} />
      {vehicles.loading && !vehicles.data.length ? <Loading /> : (
        <Table rows={vehicles.data} empty={<Empty icon={Truck} title="Aucun véhicule" text="Ajoutez vos motos, tricycles et camionnettes avec leur capacité : chaque chargement sera vérifié." />} columns={[
          { key: "name", label: "Véhicule", render: (v) => <span><b>{v.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{[v.kind_label, v.plate].filter(Boolean).join(" · ")}</span></span> },
          { key: "depot", label: "Dépôt", render: (v) => v.depot_name },
          { key: "holder", label: "Vendeur-livreur", render: (v) => v.vendor ? <b>{v.vendor.name}</b> : "—" },
          { key: "fill", label: "Chargement actuel", render: (v) => <FillBar vehicle={v} compact /> },
          { key: "status", label: "Statut", render: (v) => <Chip label={v.status === "actif" ? "Actif" : "Inactif"} tone={v.status === "actif" ? "green" : "grey"} /> },
          { key: "x", label: "", render: (v) => can("update") ? <div className="flex gap-1">
            <button style={{ ...btnGhost, padding: "5px 8px" }} aria-label={`Modifier ${v.name}`} onClick={() => setEditing(v)}><Pencil size={12} /></button>
            {can("delete") && <button style={{ ...btnGhost, padding: "5px 8px" }} aria-label={`Supprimer ${v.name}`} onClick={() => remove(v)}><Trash2 size={12} /></button>}
          </div> : null },
        ]} />
      )}
      {editing && <VehicleModal vehicle={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); vehicles.reload(); }} />}
    </Panel>
  );
}
