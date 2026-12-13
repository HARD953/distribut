"use client";
/**
 * Commandes & livraisons › Livraisons & véhicules : tournées du dépôt, bon de livraison imprimable, suivi arrêt par arrêt avec
 * preuve de livraison (nom de la personne, photo, position, quantités reçues) saisie dans l'application Commerce.
 * Tout mouvement de stock entre deux lieux se livre : achats à enlever chez le fabricant, transferts entre dépôts,
 * commandes des clients. Chaque tournée est confiée à un vendeur-livreur (du dépôt ou d'un autre dépôt de
 * l'établissement) ; le stock du destinataire monte quand la réception est confirmée (à l'arrivée, dans l'application
 * ou par le destinataire). Les vendeurs-livreurs se gèrent dans Vendeurs-livreurs ; ici, les tournées et les véhicules.
 * API : /deliveries/runs/, /deliveries/runs/<id>/, /deliveries/runs/<id>/start/, /deliveries/options/,
 *       /deliveries/stops/<id>/deliver|fail/, /fleet/ (véhicules et capacité, voir VehiclesPanel).
 */
import { navKicker } from "./ui/navigation";
import React, { useEffect, useState } from "react";
import { ArrowRightLeft, Car, CheckCircle2, Factory, MapPin, Play, Plus, Printer, Truck, XCircle } from "lucide-react";
import {
  Banner, C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiGet, apiSend, btn, btnGhost,
  fmt, fmtCFA, fmtDate, fmtDateTime, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { day, esc, money, partyHtml, printHtml, type Party } from "./ui/printDoc";
import { Select } from "./ui/inputs";
import { FillBar, LoadGauge, type FleetVehicle } from "./ui/LoadGauge";
import VehiclesPanel from "./VehiclesPanel";
import { PosName } from "./ui/PosPhoto";

interface Run { id: number; date: string; status: "planifiee" | "en_cours" | "terminee"; status_label: string;
  distributor: { id: number; name: string }; driver: number | null; driver_name: string; vehicle: string; note: string;
  stops_total: number; stops_done: number; stops_failed: number; amount: number; started_at: string | null; finished_at: string | null }
interface Stop { id: number; sequence: number; status: "a_livrer" | "livree" | "echec"; status_label: string; total: number;
  kind: "commande" | "transfert" | "achat"; kind_label: string; order: number | null; transfer: number | null; purchase: number | null;
  reference: number | string; pickup: { name: string; phone: string; address: string } | null;
  shop: { name: string; owner: string; phone: string; commune: string; quartier: string; address: string; latitude: number | null; longitude: number | null } | null;
  items: { id: number; name: string; quantity: number }[]; recipient_name: string; delivered_at: string | null; failure_reason: string;
  photo: string | null; latitude: number | null; longitude: number | null }
interface RunDetail extends Run { stops: Stop[]; seller: Party; load?: FleetVehicle }
interface Options { orders: { id: number; date: string; status_label: string; total: number; shop: string; commune: string; quartier: string }[];
  transfers: { id: number; sent_at: string; origin_label: string; secondary: string; commune: string; units: number; value: number }[];
  purchases: { id: number; number: string; supplier: string; status_label: string; expected_date: string | null; units: number; value: number }[];
  drivers: { id: number; name: string; phone: string; vehicle: string; depot: string; same_depot: boolean }[];
  vehicles: { id: number; name: string; kind_label: string; vendor: number | null }[]; nature: string }

const stopRef = (s: Stop) => (s.kind === "transfert" ? `Transfert n° ${s.reference}` : s.kind === "achat" ? `Achat ${s.reference}` : `Commande n° ${s.reference}`);
const KIND_CHIP: Record<Stop["kind"], Tone> = { commande: "blue", transfert: "violet", achat: "amber" };

const TONE: Record<Run["status"], Tone> = { planifiee: "amber", en_cours: "blue", terminee: "green" };
const STOP_TONE: Record<Stop["status"], Tone> = { a_livrer: "grey", livree: "green", echec: "red" };

function printDeliveryNotes(run: RunDetail) {
  const pages = run.stops.map((s) => `
    <div style="page-break-after:always">
      <div class="row"><div><h1>BON DE LIVRAISON</h1><b>${stopRef(s)}</b>
        <div class="muted">Tournée n° ${run.id} du ${day(run.date)} · arrêt ${s.sequence}/${run.stops_total}
        ${run.driver_name ? `<br>Vendeur-livreur : ${esc(run.driver_name)}` : ""}${run.vehicle ? ` · Véhicule : ${esc(run.vehicle)}` : ""}</div></div></div>
      <div class="row" style="margin-top:18px">${partyHtml(s.kind === "achat" ? "Enlèvement chez" : "Expéditeur", s.pickup ? { name: s.pickup.name, address: s.pickup.address, phone: s.pickup.phone } : run.seller)}
        ${partyHtml("Destinataire", { name: s.shop?.name, trade_name: s.shop?.owner, address: [s.shop?.address, s.shop?.quartier, s.shop?.commune].filter(Boolean).join(", "), phone: s.shop?.phone })}</div>
      <table><thead><tr><th>Produit</th><th class="r">Quantité commandée</th><th class="r">Quantité livrée</th></tr></thead>
        <tbody>${s.items.map((i) => `<tr><td>${esc(i.name)}</td><td class="r">${fmt(i.quantity)}</td><td class="r"></td></tr>`).join("")}</tbody></table>
      <p style="margin-top:12px">Valeur ${s.kind === "transfert" ? "du transfert" : s.kind === "achat" ? "de l'achat" : "de la commande"} : <b>${money(s.total)}</b></p>
      <div class="row" style="margin-top:20px"><div style="flex:1">Reçu par (nom, date) :<div class="sign"></div></div>
        <div style="flex:1">Signature et cachet du client :<div class="sign"></div></div></div>
    </div>`).join("");
  const summary = `<h1>FEUILLE DE ROUTE</h1><div class="muted">Tournée n° ${run.id} du ${day(run.date)} · ${esc(run.distributor.name)}
    ${run.driver_name ? ` · ${esc(run.driver_name)}` : ""}${run.vehicle ? ` · ${esc(run.vehicle)}` : ""}</div>
    <table><thead><tr><th>#</th><th>Client</th><th>Adresse</th><th>Téléphone</th><th class="r">Montant</th><th>Livré / motif</th></tr></thead><tbody>
    ${run.stops.map((s) => `<tr><td>${s.sequence}</td><td>${esc(s.shop?.name)}<br><span class="muted">${stopRef(s)}</span></td>
      <td>${esc([s.shop?.quartier, s.shop?.commune].filter(Boolean).join(", "))}</td><td>${esc(s.shop?.phone)}</td><td class="r">${money(s.total)}</td><td></td></tr>`).join("")}
    </tbody></table><p style="margin-top:10px">Total à livrer : <b>${money(run.amount)}</b></p><div style="page-break-after:always"></div>`;
  printHtml(`Tournée ${run.id}`, summary + pages);
}

/** Nouvelle tournée. `preset` : ouverte depuis Achats ou Transferts, avec ce dépôt et ce mouvement déjà cochés. */
export function NewRunModal({ onClose, onDone, preset }: { onClose: () => void; onDone: () => void;
  preset?: { distributor: number; purchases?: number[]; transfers?: number[] } }) {
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [distributor, setDistributor] = useState(preset ? String(preset.distributor) : "");
  const [opts, setOpts] = useState<Options | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [pickedTransfers, setPickedTransfers] = useState<number[]>([]);
  const [pickedPurchases, setPickedPurchases] = useState<number[]>([]);
  const [f, setF] = useState({ date: new Date().toISOString().slice(0, 10), driver: "", driver_name: "", vehicle: "", fleet_vehicle: "", note: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const d = options.data?.distributors[0]; if (!distributor && d) setDistributor(String(d.id)); }, [options.data, distributor]);
  useEffect(() => {
    if (!distributor) return;
    setOpts(null); setPicked([]); setF((x) => ({ ...x, driver: "", fleet_vehicle: "" }));
    const keep = preset && String(preset.distributor) === distributor;
    setPickedTransfers(keep ? preset.transfers ?? [] : []); setPickedPurchases(keep ? preset.purchases ?? [] : []);
    apiGet<Options>("/deliveries/options/", { distributor }).then(setOpts).catch((e) => setError(e.message));
  }, [distributor]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleTransfer = (id: number) => setPickedTransfers((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const togglePurchase = (id: number) => setPickedPurchases((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  // Le véhicule confié au vendeur-livreur choisi, s'il en a un
  const holderVehicle = (id: string) => String(opts?.vehicles.find((v) => id && v.vendor === Number(id))?.id ?? "");
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await apiSend("post", "/deliveries/runs/", { ...f, distributor, orders: picked, transfers: pickedTransfers, purchases: pickedPurchases,
        driver: f.driver || null, fleet_vehicle: f.fleet_vehicle || null });
      onDone();
    }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const total = (opts?.orders.filter((o) => picked.includes(o.id)).reduce((t, o) => t + o.total, 0) ?? 0)
    + (opts?.transfers.filter((t) => pickedTransfers.includes(t.id)).reduce((n, t) => n + t.value, 0) ?? 0)
    + (opts?.purchases.filter((p) => pickedPurchases.includes(p.id)).reduce((n, p) => n + p.value, 0) ?? 0);
  const count = picked.length + pickedTransfers.length + pickedPurchases.length;
  return (
    <Modal title="Nouvelle tournée de livraison" width={720} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !count} onClick={submit}>Créer la tournée ({count})</button></>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
          <Field label="Dépôt"><Select style={inputStyle} value={distributor} onChange={(e) => setDistributor(e.target.value)}>
            {options.data?.distributors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="Date"><input type="date" style={inputStyle} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Vendeur-livreur" hint="Il voit la tournée dans l'application Commerce et y confirme chaque livraison">
            <Select style={inputStyle} value={f.driver} onChange={(e) => setF({ ...f, driver: e.target.value, fleet_vehicle: holderVehicle(e.target.value) || f.fleet_vehicle })}>
              <option value="">Autre (nom ci-dessous)</option>
              {(["Du dépôt", "Des autres dépôts de l'établissement"] as const).map((label, k) => {
                const list = opts?.drivers.filter((d) => d.same_depot === (k === 0)) ?? [];
                return list.length ? <optgroup key={label} label={label}>{list.map((d) => <option key={d.id} value={d.id}>{d.name}{d.vehicle ? ` · ${d.vehicle}` : ""}{k ? ` (${d.depot})` : ""}</option>)}</optgroup> : null;
              })}
            </Select></Field>
          {!f.driver && <Field label="Nom de la personne qui livre"><input style={inputStyle} value={f.driver_name} onChange={(e) => setF({ ...f, driver_name: e.target.value })} /></Field>}
          {opts?.vehicles.length ? (
            <Field label="Véhicule" hint="Le chargement doit tenir dans sa capacité"><Select style={inputStyle} value={f.fleet_vehicle} onChange={(e) => setF({ ...f, fleet_vehicle: e.target.value })}>
              <option value="">Autre (non contrôlé)</option>{opts.vehicles.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.kind_label}</option>)}</Select></Field>
          ) : null}
          {!f.fleet_vehicle && <Field label={opts?.vehicles.length ? "Véhicule (description)" : "Véhicule"}><input style={inputStyle} value={f.vehicle} placeholder="Tricycle, camionnette AB-123…" onChange={(e) => setF({ ...f, vehicle: e.target.value })} /></Field>}
        </div>
        {count > 0 && <LoadGauge title="Chargement de la tournée" body={f.fleet_vehicle ? { vehicle: Number(f.fleet_vehicle), orders: picked, transfers: pickedTransfers } : null} />}
        {opts && (
          <>
            <p style={{ fontSize: 12, fontWeight: 700, color: C.sub, margin: "8px 0 0" }}>Achats à enlever chez le fabricant et livrer au dépôt (en premier)</p>
            {!opts.purchases.length ? <p style={{ fontSize: 12, color: C.muted }}>Aucun achat envoyé au fabricant en attente de livraison (Achats au fabricant).</p> : (
              <div style={{ maxHeight: 200, overflowY: "auto", border: `1px solid ${C.lineL}`, borderRadius: 10 }}>
                {opts.purchases.map((p) => (
                  <label key={p.id} className="flex items-center gap-3" style={{ padding: "8px 12px", borderBottom: `0.5px solid ${C.surface}`, cursor: "pointer", fontSize: 12 }}>
                    <input type="checkbox" checked={pickedPurchases.includes(p.id)} onChange={() => togglePurchase(p.id)} />
                    <Factory size={13} style={{ color: C.amber }} />
                    <span style={{ flex: 1 }}><b>{p.supplier}</b><br />
                      <span style={{ color: C.muted, fontSize: 10 }}>{p.number} · {p.status_label}{p.expected_date ? ` · attendu le ${fmtDate(p.expected_date)}` : ""} · {fmt(p.units)} unités</span></span>
                    <b>{fmtCFA(p.value)}</b>
                  </label>
                ))}
              </div>
            )}
          </>
        )}
        {opts && (
          <>
            <p style={{ fontSize: 12, fontWeight: 700, color: C.sub, margin: "8px 0 0" }}>Transferts vers d'autres dépôts</p>
            {!opts.transfers.length ? <p style={{ fontSize: 12, color: C.muted }}>Aucun transfert envoyé en attente de livraison (Transferts entre dépôts).</p> : (
              <div style={{ maxHeight: 200, overflowY: "auto", border: `1px solid ${C.lineL}`, borderRadius: 10 }}>
                {opts.transfers.map((t) => (
                  <label key={t.id} className="flex items-center gap-3" style={{ padding: "8px 12px", borderBottom: `0.5px solid ${C.surface}`, cursor: "pointer", fontSize: 12 }}>
                    <input type="checkbox" checked={pickedTransfers.includes(t.id)} onChange={() => toggleTransfer(t.id)} />
                    <ArrowRightLeft size={13} style={{ color: C.violet }} />
                    <span style={{ flex: 1 }}><b>{t.secondary}</b> · {t.commune}<br />
                      <span style={{ color: C.muted, fontSize: 10 }}>Transfert #{t.id} · {t.origin_label} · {fmt(t.units)} unités</span></span>
                    <b>{fmtCFA(t.value)}</b>
                  </label>
                ))}
              </div>
            )}
          </>
        )}
        <p style={{ fontSize: 12, fontWeight: 700, color: C.sub, margin: "8px 0 0" }}>Commandes à livrer — cochez-les dans l'ordre de passage · total {fmtCFA(total)}</p>
        {!opts ? <Loading /> : !opts.orders.length ? <p style={{ fontSize: 12, color: C.muted }}>Aucune commande à livrer : elles sont livrées ou déjà dans une tournée.</p> : (
          <div style={{ maxHeight: 300, overflowY: "auto", border: `1px solid ${C.lineL}`, borderRadius: 10 }}>
            {opts.orders.map((o) => {
              const n = picked.indexOf(o.id);
              return (
                <label key={o.id} className="flex items-center gap-3" style={{ padding: "8px 12px", borderBottom: `0.5px solid ${C.surface}`, cursor: "pointer", fontSize: 12 }}>
                  <input type="checkbox" checked={n >= 0} onChange={() => toggle(o.id)} />
                  <span style={{ width: 20, fontWeight: 800, color: C.blue }}>{n >= 0 ? n + 1 : ""}</span>
                  <span style={{ flex: 1 }}><b>{o.shop}</b> · {[o.quartier, o.commune].filter(Boolean).join(", ")}<br />
                    <span style={{ color: C.muted, fontSize: 10 }}>Commande #{o.id} du {fmtDate(o.date)} · {o.status_label}</span></span>
                  <b>{fmtCFA(o.total)}</b>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

function StopModal({ stop, fail, onClose, onDone }: { stop: Stop; fail: boolean; onClose: () => void; onDone: () => void }) {
  const [value, setValue] = useState("");
  // Quantités réellement reçues, ligne par ligne (par défaut : tout ce qui était prévu)
  const [qty, setQty] = useState<Record<number, string>>(() => Object.fromEntries(stop.items.map((i) => [i.id, String(i.quantity)])));
  const [error, setError] = useState<string | null>(null);
  const received = Object.fromEntries(stop.items.map((i) => [String(i.id), Math.max(0, Math.min(i.quantity, Number(qty[i.id]) || 0))]));
  const gap = stop.items.some((i) => received[String(i.id)] !== i.quantity);
  const submit = async () => {
    try { await apiSend("post", `/deliveries/stops/${stop.id}/${fail ? "fail" : "deliver"}/`, fail ? { reason: value } : { recipient_name: value, received }); onDone(); }
    catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title={fail ? "Livraison impossible" : "Confirmer la réception"} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(fail ? C.red : C.green)} disabled={!value.trim()} onClick={submit}>{fail ? "Signaler l'échec" : "Confirmer la réception"}</button></>}>
      <div className="space-y-3" style={{ fontSize: 13 }}>
        <ErrorBox message={error} onClose={() => setError(null)} />
        <p><b>{stop.shop?.name}</b> · {stopRef(stop).toLowerCase()} · {fmtCFA(stop.total)}</p>
        <p style={{ color: C.muted, fontSize: 12 }}>{fail ? "Elle reste à livrer et pourra partir dans une autre tournée."
          : stop.kind === "transfert" ? "Le transfert passe « reçu » : le stock du dépôt destinataire monte des quantités reçues ; un écart reste tracé."
          : stop.kind === "achat" ? "L'achat entre au stock du dépôt pour les quantités reçues ; ce qui manque reste à livrer par le fabricant."
          : "La commande passe « livrée », le stock du client est mis à jour et la facture est émise."}</p>
        {!fail && (
          <div style={{ border: `1px solid ${C.lineL}`, borderRadius: 10 }}>
            {stop.items.map((i) => (
              <div key={i.id} className="flex items-center gap-3" style={{ padding: "6px 12px", borderBottom: `0.5px solid ${C.surface}`, fontSize: 12 }}>
                <span style={{ flex: 1 }}>{i.name} <span style={{ color: C.muted }}>· prévu {fmt(i.quantity)}</span></span>
                <input type="number" min={0} max={i.quantity} aria-label={`Reçu : ${i.name}`} style={{ ...inputStyle, width: 90 }}
                  value={qty[i.id] ?? ""} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} />
              </div>
            ))}
          </div>
        )}
        {!fail && gap && <p style={{ fontSize: 12, color: C.amberTx, margin: 0 }}>Écart avec ce qui était prévu : il sera tracé.</p>}
        <Field label={fail ? "Motif (boutique fermée, client absent, refus…)" : "Reçue par (nom de la personne)"}><input style={inputStyle} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function RunDetailModal({ id, onClose, onChange }: { id: number; onClose: () => void; onChange: () => void }) {
  const can = useRights("commande");
  const run = useApi<RunDetail | null>(`/deliveries/runs/${id}/`, {}, null);
  const [acting, setActing] = useState<{ stop: Stop; fail: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const r = run.data;
  const start = async () => { try { await apiSend("post", `/deliveries/runs/${id}/start/`); run.reload(); onChange(); } catch (e: any) { setError(e.message); } };
  const remove = async () => { if (!confirm("Supprimer cette tournée ?")) return; try { await apiSend("delete", `/deliveries/runs/${id}/`); onChange(); onClose(); } catch (e: any) { setError(e.message); } };
  return (
    <Modal title={r ? `Tournée n° ${r.id} · ${fmtDate(r.date)}` : "Tournée"} width={820} onClose={onClose} footer={r && <>
      {r.status === "planifiee" && can("delete") && <button style={btnGhost} onClick={remove}>Supprimer</button>}
      <button style={btnGhost} onClick={() => printDeliveryNotes(r)}><Printer size={13} /> Feuille de route et bons de livraison</button>
      {r.status === "planifiee" && can("update") && <button style={btn(C.blue)} onClick={start}><Play size={13} /> Départ</button>}</>}>
      <ErrorBox message={error || run.error} onClose={() => setError(null)} />
      {!r ? <Loading /> : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-center" style={{ fontSize: 12 }}>
            <Chip label={r.status_label} tone={TONE[r.status]} /> <PosName id={r.distributor.id} name={r.distributor.name} size={26} />
            {r.driver_name && <span>· {r.driver_name}</span>}{r.vehicle && <span>· {r.vehicle}</span>}
            <span>· {r.stops_done}/{r.stops_total} livrées{r.stops_failed ? `, ${r.stops_failed} en échec` : ""} · {fmtCFA(r.amount)}</span>
          </div>
          {r.load && r.status !== "terminee" && <div style={{ maxWidth: 420 }}><p style={{ fontSize: 11, fontWeight: 700, color: C.sub, margin: "0 0 4px" }}>Reste à bord</p><FillBar vehicle={r.load} /></div>}
          <Table rows={r.stops} columns={[
            { key: "sequence", label: "#" },
            { key: "shop", label: "Livrer à", render: (s) => <span><b>{s.shop?.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{[s.shop?.quartier, s.shop?.commune].filter(Boolean).join(", ")} · {s.shop?.phone}</span>
              {s.pickup && <><br /><span style={{ fontSize: 10, color: C.sub }}>Enlever chez <b>{s.pickup.name}</b></span></>}</span> },
            { key: "order", label: "Livraison", render: (s) => <span><Chip label={stopRef(s)} tone={KIND_CHIP[s.kind]} />
              <br /><span style={{ fontSize: 10, color: C.muted }}>{s.kind_label} · {fmtCFA(s.total)}</span></span> },
            { key: "status", label: "État", render: (s) => <Chip label={s.status_label} tone={STOP_TONE[s.status]} /> },
            { key: "proof", label: "Preuve", render: (s) => s.status === "livree" ? <span style={{ fontSize: 11 }}>Reçue par <b>{s.recipient_name}</b><br />{fmtDateTime(s.delivered_at!)}
              {s.latitude != null && <> · <a href={`https://maps.google.com/?q=${s.latitude},${s.longitude}`} target="_blank" rel="noreferrer" style={{ color: C.blue }}><MapPin size={10} /> position</a></>}
              {s.photo && <> · <a href={s.photo} target="_blank" rel="noreferrer" style={{ color: C.blue }}>photo</a></>}</span>
              : s.status === "echec" ? <span style={{ fontSize: 11, color: C.redTx }}>{s.failure_reason}</span> : null },
            { key: "x", label: "", render: (s) => s.status === "a_livrer" && r.status !== "terminee" && can("update") ? <div className="flex gap-1">
              <button style={{ ...btn(C.green), padding: "5px 8px" }} onClick={() => setActing({ stop: s, fail: false })}><CheckCircle2 size={12} /></button>
              <button style={{ ...btnGhost, padding: "5px 8px" }} onClick={() => setActing({ stop: s, fail: true })}><XCircle size={12} /></button></div> : null },
          ]} />
        </div>
      )}
      {acting && <StopModal {...acting} onClose={() => setActing(null)} onDone={() => { setActing(null); run.reload(); onChange(); }} />}
    </Modal>
  );
}

export default function LivraisonsManagement() {
  const [view, setView] = useState<"tournees" | "vehicules">("tournees");
  const can = useRights("commande");
  const [status, setStatus] = useState<"" | Run["status"]>("");
  const runs = useApi<Run[]>("/deliveries/runs/", status ? { status } : {}, []);
  const all = useApi<Run[]>("/deliveries/runs/", {}, []);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const reload = () => { runs.reload(); all.reload(); };
  const active = all.data.filter((r) => r.status !== "terminee");
  const done = all.data.filter((r) => r.status === "terminee");
  const stops = done.reduce((t, r) => t + r.stops_total, 0);
  const ok = done.reduce((t, r) => t + r.stops_done, 0);
  return (
    <div className="space-y-4">
      <Banner icon={Truck} kicker={navKicker("livraisons")} title="Des tournées organisées, chaque livraison prouvée"
        text="Tout mouvement de stock se livre : achats à enlever chez le fabricant, transferts entre dépôts, commandes des clients. Confiez-les en tournée à un vendeur-livreur, imprimez la feuille de route et les bons. À chaque arrivée, la réception est confirmée (nom, photo, position, quantités reçues) : le stock du destinataire monte."
        actions={can("create") ? <button style={btn("#fff", C.navy)} onClick={() => setCreating(true)}><Plus size={13} /> Nouvelle tournée</button> : undefined} />
      <Tabs value={view} onChange={setView} items={[{ value: "tournees", label: "Tournées", icon: Truck }, { value: "vehicules", label: "Véhicules", icon: Car }]} />
      {view === "vehicules" ? <VehiclesPanel /> : <>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={Truck} label="Tournées en cours ou prévues" value={fmt(active.length)} tone="blue" sub={fmtCFA(active.reduce((t, r) => t + r.amount, 0)) + " à livrer"} />
        <KpiCard icon={CheckCircle2} label="Livrées du premier coup" value={stops ? `${Math.round((100 * ok) / stops)} %` : "—"} tone={stops && ok / stops < 0.9 ? "amber" : "green"} sub={`${fmt(ok)} sur ${fmt(stops)} arrêts (tournées terminées)`} />
        <KpiCard icon={XCircle} label="Échecs de livraison" value={fmt(done.reduce((t, r) => t + r.stops_failed, 0))} tone="grey" sub="À replanifier" />
      </div>
      <Panel icon={Truck} title="Tournées" right={<Tabs value={status} onChange={setStatus} items={[
        { value: "", label: "Toutes" }, { value: "planifiee", label: "Prévues" }, { value: "en_cours", label: "En cours" }, { value: "terminee", label: "Terminées" }]} />}>
        {runs.loading && !runs.data.length ? <Loading /> : !runs.data.length ? (
          <Empty icon={Truck} title="Aucune tournée" text="Créez une tournée à partir des achats, transferts et commandes à livrer du dépôt." />
        ) : (
          <Table rows={runs.data} onRowClick={(r) => setOpen(r.id)} columns={[
            { key: "date", label: "Date", render: (r) => <span><b>{fmtDate(r.date)}</b><br /><span style={{ fontSize: 10, color: C.muted }}>n° {r.id}</span></span> },
            { key: "distributor", label: "Dépôt", render: (r) => <PosName id={r.distributor.id} name={r.distributor.name} bold={false} /> },
            { key: "driver", label: "Vendeur-livreur", render: (r) => <span>{r.driver_name || "—"}{r.vehicle && <><br /><span style={{ fontSize: 10, color: C.muted }}>{r.vehicle}</span></>}</span> },
            { key: "progress", label: "Arrêts", render: (r) => <span>{r.stops_done}/{r.stops_total}{r.stops_failed ? <span style={{ color: C.redTx }}> · {r.stops_failed} échec</span> : null}</span> },
            { key: "amount", label: "Montant", align: "right", render: (r) => fmtCFA(r.amount) },
            { key: "status", label: "État", render: (r) => <Chip label={r.status_label} tone={TONE[r.status]} /> },
          ]} />
        )}
      </Panel>
      </>}
      {creating && <NewRunModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} />}
      {open && <RunDetailModal id={open} onClose={() => setOpen(null)} onChange={reload} />}
    </div>
  );
}
