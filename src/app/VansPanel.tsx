"use client";
/**
 * Vendeurs-livreurs & terrain › Vendeurs-livreurs › Stock camion (vente en van) : le matin, le dépôt charge le camion du vendeur-livreur
 * (le stock quitte le dépôt) ; dans la journée, ses ventes le font baisser (app Commerce) ; le soir, il rend ce qui
 * reste : le retour rentre au dépôt, le manquant est un écart tracé.
 * API : /network/commercials/vans/ (?status=clos), /network/commercials/vans/load/, /network/commercials/vans/<id>/close/.
 */
import React, { useEffect, useState } from "react";
import { Boxes, PackageOpen, Truck, Undo2 } from "lucide-react";
import { C, Chip, Empty, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiGet, apiSend, btn, btnGhost, fmt, fmtCFA,
  fmtDateTime, inputStyle, useApi } from "./ui/kit";
import { Select } from "./ui/inputs";
import { useRights } from "./ui/rights";
import { ProductLabel } from "./ui/ProductThumb";
import { LoadGauge } from "./ui/LoadGauge";

interface VanLine { variant: number; product: string; loaded: number; sold: number; remaining: number; price: number }
interface Van { order: number; status: string; loaded_at: string; closed_at: string | null; notes: string;
  vendor: { id: number; name: string } | null; distributor: { id: number; name: string }; lines: VanLine[];
  loaded: number; sold: number; remaining: number; sold_value: number }
interface StockItem { variant: number; product: string; format: string; stock: number; thumbnail?: string | null }
interface Commercial { id: number; name: string; active: boolean; distributor: { id: number; name: string } | null;
  other_distributors: { id: number; name: string }[] }

function LoadModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const list = useApi<{ rows: Commercial[] } | null>("/network/commercials/", { status: "active" }, null);
  const [vendor, setVendor] = useState("");
  const [stock, setStock] = useState<StockItem[] | null>(null);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const current = list.data?.rows.find((c) => String(c.id) === vendor);
  // Dépôt d'où part le chargement : le principal par défaut, ou un distributeur auquel il est lié
  const depots = current?.distributor ? [current.distributor, ...(current.other_distributors ?? [])] : [];
  const [depot, setDepot] = useState("");
  useEffect(() => { setDepot(current?.distributor ? String(current.distributor.id) : ""); }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setStock(null); setQty({});
    if (!depot) return;
    apiGet<{ items: StockItem[] }>("/network/stock/", { point_of_sale: depot })
      .then((d) => setStock(d.items.filter((i) => i.stock > 0))).catch((e) => setError(e.message));
  }, [depot]);
  const lines = Object.entries(qty).filter(([, n]) => n > 0).map(([variant, quantity]) => ({ variant: Number(variant), quantity }));
  const submit = async () => {
    setBusy(true); setError(null);
    try { await apiSend("post", "/network/commercials/vans/load/", { vendor: Number(vendor), distributor: depot ? Number(depot) : null, lines, note }); onDone(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Charger un camion" width={680} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !lines.length} onClick={submit}><Truck size={13} /> Charger ({lines.reduce((n, l) => n + l.quantity, 0)} unités)</button></>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <p style={{ fontSize: 12, color: C.sub }}>Le stock chargé quitte le dépôt et passe dans le camion du vendeur-livreur : il le vend dans la journée
          depuis l'application Commerce et rend le reste le soir.</p>
        <Field label="Vendeur-livreur">
          <Select style={inputStyle} value={vendor} onChange={(e) => setVendor(e.target.value)}>
            <option value="">Choisir…</option>
            {list.data?.rows.filter((c) => c.distributor).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.distributor!.name}</option>)}
          </Select>
        </Field>
        {depots.length > 1 && (
          <Field label="Charger depuis" hint="Il travaille pour plusieurs distributeurs">
            <Select style={inputStyle} value={depot} onChange={(e) => setDepot(e.target.value)}>
              {depots.map((d, k) => <option key={d.id} value={d.id}>{d.name}{k === 0 ? " (dépôt principal)" : ""}</option>)}
            </Select>
          </Field>
        )}
        {vendor && !stock && <Loading />}
        {stock && !stock.length && <Empty icon={Boxes} title="Ce dépôt n'a pas de stock" />}
        {stock && stock.length > 0 && (
          <div style={{ border: `1px solid ${C.lineL}`, borderRadius: 10, maxHeight: 320, overflowY: "auto" }}>
            {stock.map((s) => (
              <div key={s.variant} className="flex items-center gap-3" style={{ padding: "7px 12px", borderBottom: `0.5px solid ${C.surface}`, fontSize: 12 }}>
                <span style={{ flex: 1 }}><ProductLabel src={s.thumbnail} name={`${s.product} ${s.format || ""}`.trim()} sub={`${fmt(s.stock)} au dépôt`} size={26} /></span>
                <input type="number" min={0} max={s.stock} style={{ ...inputStyle, width: 90 }} value={qty[s.variant] ?? ""} placeholder="0"
                  aria-label={`Quantité ${s.product}`}
                  onChange={(e) => setQty((q) => ({ ...q, [s.variant]: Math.max(0, Math.min(s.stock, Number(e.target.value))) }))} />
              </div>
            ))}
          </div>
        )}
        {vendor && <LoadGauge title="Camion" body={{ vendor: Number(vendor), lines }} />}
        <Field label="Note (facultatif)"><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : tournée Cocody" /></Field>
      </div>
    </Modal>
  );
}

function CloseModal({ van, onClose, onDone }: { van: Van; onClose: () => void; onDone: (msg: string) => void }) {
  const [back, setBack] = useState<Record<number, number>>(Object.fromEntries(van.lines.map((l) => [l.variant, l.remaining])));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const missing = van.lines.reduce((n, l) => n + Math.max(0, l.remaining - (back[l.variant] ?? 0)), 0);
  const value = van.lines.reduce((n, l) => n + Math.max(0, l.remaining - (back[l.variant] ?? 0)) * l.price, 0);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const r = await apiSend<{ gaps: string[]; gap_value: number }>("post", `/network/commercials/vans/${van.order}/close/`,
        { returned: Object.fromEntries(Object.entries(back).map(([k, v]) => [k, v])), note });
      onDone(r.gaps.length ? `Journée clôturée avec un écart : ${r.gaps.join(", ")} (${fmtCFA(r.gap_value)}).` : "Journée clôturée sans écart.");
    } catch (e: any) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`Clôturer la journée de ${van.vendor?.name ?? "ce vendeur-livreur"}`} width={640} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy} onClick={submit}><Undo2 size={13} /> Valider le retour</button></>}>
      <div className="space-y-3">
        <ErrorBox message={error} />
        <p style={{ fontSize: 12, color: C.sub }}>Comptez ce que le vendeur-livreur rapporte. Le retour rentre au dépôt ; la différence avec ce qui
          devait rester est un écart enregistré dans l'historique.</p>
        {van.lines.map((l) => (
          <div key={l.variant} className="flex items-center gap-3" style={{ fontSize: 12 }}>
            <span style={{ flex: 1 }}><b>{l.product}</b><br /><span style={{ color: C.muted }}>chargé {fmt(l.loaded)} · vendu {fmt(l.sold)} · doit rester {fmt(l.remaining)}</span></span>
            <input type="number" min={0} max={l.remaining} style={{ ...inputStyle, width: 90 }} value={back[l.variant] ?? 0} aria-label={`Rendu ${l.product}`}
              onChange={(e) => setBack((b) => ({ ...b, [l.variant]: Math.max(0, Math.min(l.remaining, Number(e.target.value))) }))} />
          </div>
        ))}
        {missing > 0 && <div style={{ padding: 10, borderRadius: 10, background: C.amberBg, color: C.amberTx, fontSize: 12 }}>
          Écart : {fmt(missing)} unité(s) manquante(s), soit {fmtCFA(value)}.</div>}
        <Field label="Explication (facultatif)"><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function VansPanel() {
  const can = useRights("commerciaux");
  const [status, setStatus] = useState<"en_cours" | "clos">("en_cours");
  const vans = useApi<Van[]>("/network/commercials/vans/", { status }, []);
  const [loading, setLoading] = useState(false);
  const [closing, setClosing] = useState<Van | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const open = vans.data;
  return (
    <div className="space-y-4">
      {status === "en_cours" && (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
          <KpiCard icon={Truck} label="Camions sur la route" value={fmt(open.length)} tone="blue" />
          <KpiCard icon={Boxes} label="Unités chargées" value={fmt(open.reduce((n, v) => n + v.loaded, 0))} tone="violet"
            sub={`${fmt(open.reduce((n, v) => n + v.remaining, 0))} encore dans les camions`} />
          <KpiCard icon={PackageOpen} label="Vendu aujourd'hui depuis les camions" value={fmtCFA(open.reduce((n, v) => n + v.sold_value, 0))} tone="green" />
        </div>
      )}
      {info && <div style={{ padding: 12, borderRadius: 12, background: C.pale, color: C.blueD, fontSize: 12 }}>{info}</div>}
      <ErrorBox message={vans.error} />
      <Panel icon={Truck} title="Stock camion" subtitle="Chargement le matin, ventes dans la journée, retour et écart le soir"
        right={<div className="flex gap-2">
          <Tabs value={status} onChange={setStatus} items={[{ value: "en_cours", label: "Sur la route" }, { value: "clos", label: "Journées clôturées" }]} />
          {can("create") && <button style={btn(C.blue)} onClick={() => setLoading(true)}><Truck size={13} /> Charger un camion</button>}
        </div>}>
        {vans.loading && !vans.data.length ? <Loading /> : !vans.data.length ? (
          <Empty icon={Truck} title={status === "clos" ? "Aucune journée clôturée" : "Aucun camion sur la route"}
            text={status === "clos" ? undefined : "Chargez le camion d'un vendeur-livreur pour suivre ce qu'il vend et ce qu'il rapporte."} />
        ) : (
          <div className="space-y-3">
            {vans.data.map((v) => (
              <div key={v.order} style={{ border: `1px solid ${C.lineL}`, borderRadius: 12, padding: 12 }}>
                <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 8 }}>
                  <b style={{ fontSize: 13 }}>{v.vendor?.name ?? "—"}</b>
                  <span style={{ fontSize: 12, color: C.muted }}>{v.distributor.name} · chargé le {fmtDateTime(v.loaded_at)}{v.closed_at ? ` · clôturé le ${fmtDateTime(v.closed_at)}` : ""}</span>
                  <Chip label={`${fmt(v.sold)} / ${fmt(v.loaded)} vendus`} tone={v.remaining ? "amber" : "green"} />
                  {v.status === "shipped" && can("update") && (
                    <button style={{ ...btnGhost, marginLeft: "auto" }} onClick={() => setClosing(v)}><Undo2 size={13} /> Clôturer la journée</button>
                  )}
                </div>
                <Table rows={v.lines.map((l) => ({ ...l, id: l.variant }))} search={false} columns={[
                  { key: "product", label: "Produit" },
                  { key: "loaded", label: "Chargé", align: "right", render: (l) => fmt(l.loaded) },
                  { key: "sold", label: "Vendu", align: "right", render: (l) => fmt(l.sold) },
                  { key: "remaining", label: v.status === "shipped" ? "Dans le camion" : "Restait", align: "right", render: (l) => fmt(l.remaining) },
                ]} />
                {v.status !== "shipped" && v.notes && <p style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>{v.notes.split("\n").slice(-1)[0]}</p>}
              </div>
            ))}
          </div>
        )}
      </Panel>
      {loading && <LoadModal onClose={() => setLoading(false)} onDone={() => { setLoading(false); setStatus("en_cours"); vans.reload(); }} />}
      {closing && <CloseModal van={closing} onClose={() => setClosing(null)} onDone={(msg) => { setClosing(null); setInfo(msg); vans.reload(); }} />}
    </div>
  );
}
