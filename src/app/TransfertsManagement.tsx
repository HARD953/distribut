"use client";
/**
 * Commandes & livraisons › Transferts entre dépôts : le principal réapprovisionne ses secondaires. Un transfert naît
 *   - d'une commande du secondaire (confirmée par le principal, elle devient le transfert) ;
 *   - d'un stock faible détecté chez le secondaire (proposition que le gestionnaire confirme ou refuse) ;
 *   - d'un envoi direct du principal.
 * Il se livre toujours : confié à un vendeur-livreur (tournée, voir Livraisons), sa réception se confirme
 * à l'arrivée (dans l'application ou ici) et fait entrer le stock chez le destinataire.
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import { useRights } from "./ui/rights";
import { ArrowRightLeft, CheckCircle2, PackageSearch, Plus, Send, Trash2, Truck, XCircle } from "lucide-react";
import {
  Banner, C, Chip, ErrorBox, Field, KpiCard, Loading, Modal, Panel, Table, Tabs, apiSend, btn, btnGhost,
  fmt, fmtDateTime, inputStyle, useApi, type Tone,
} from "./ui/kit";
import { ProductLabel } from "./ui/ProductThumb";
import { Select } from "./ui/inputs";
import { NewRunModal } from "./LivraisonsManagement";
import { PosName } from "./ui/PosPhoto";

interface Item { id: number; variant: number; product: string; format: string; quantity_sent: number; quantity_received: number | null;
  thumbnail?: string | null; stock_source: number }
interface Transfer {
  id: number; status: string; status_label: string; note: string; source: { id: number; name: string };
  origin: "manuel" | "commande" | "stock_faible"; origin_label: string; order: number | null;
  delivery: { run: number; status: string; status_label: string; driver: string; recipient_name: string } | null; to_assign: boolean;
  destination: { id: number; name: string }; sent_by: string | null; sent_at: string; received_by: string | null;
  received_at: string | null; reception_note: string; items: Item[]; total_sent: number; total_received: number | null;
}
interface Node { id: number; name: string; nature: string; secondaries?: Node[] }
interface StockLine { id: number; product: string; format: string; stock: number }

const STATUS_TONE: Record<string, Tone> = { propose: "violet", envoye: "amber", recu: "green", recu_ecart: "red", annule: "grey" };
const ORIGIN_TONE: Record<Transfer["origin"], Tone> = { manuel: "grey", commande: "blue", stock_faible: "violet" };

/** Proposition de réassort (stock faible) : le gestionnaire ajuste les quantités et confirme, ou refuse. */
function ConfirmModal({ transfer, onClose, onDone }: { transfer: Transfer; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState<Record<number, string>>(Object.fromEntries(transfer.items.map((i) => [i.id, String(i.quantity_sent)])));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (action: "confirm" | "cancel") => {
    setBusy(true); setError(null);
    try {
      await apiSend("post", `/network/transfers/${transfer.id}/${action}/`,
        action === "confirm" ? { items: Object.fromEntries(Object.entries(qty).map(([k, v]) => [k, Number(v || 0)])) } : {});
      onDone();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Réassort proposé pour ${transfer.destination.name}`} onClose={onClose} width={620} footer={<>
      <button style={btnGhost} disabled={busy} onClick={() => act("cancel")}>Refuser la proposition</button>
      <button style={btn(C.blue)} disabled={busy} onClick={() => act("confirm")}><Send size={13} /> Confirmer et envoyer</button>
    </>}>
      <div className="space-y-3">
        <ErrorBox message={error} />
        <div style={{ fontSize: 12, color: C.sub }}>
          Ces produits sont au stock minimum ou en dessous chez <b>{transfer.destination.name}</b>. Quantités proposées pour remonter
          au stock maximum ; mettez 0 pour retirer un produit. Le stock quitte <b>{transfer.source.name}</b> à la confirmation,
          puis le transfert part avec la prochaine tournée.
        </div>
        {transfer.items.map((i) => (
          <div key={i.id} className="flex items-center gap-2">
            <span style={{ flex: 1, fontSize: 12 }}><ProductLabel src={i.thumbnail} name={`${i.product} ${i.format}`.trim()} sub={`${fmt(i.stock_source)} en stock chez le principal`} /></span>
            <input style={{ ...inputStyle, width: 100 }} type="number" min={0} max={i.stock_source} value={qty[i.id]} aria-label={`Quantité ${i.product}`}
              onChange={(e) => setQty((q) => ({ ...q, [i.id]: e.target.value }))} />
          </div>
        ))}
      </div>
    </Modal>
  );
}

function SendModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const tree = useApi<{ principals: Node[] } | null>("/network/overview/", {}, null);
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<{ variant: string; quantity: string }[]>([{ variant: "", quantity: "" }]);
  const stock = useApi<StockLine[]>(source ? "/network/transfers/stock/" : null, { distributor: source }, []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const principal = tree.data?.principals.find((p) => String(p.id) === source);

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await apiSend("post", "/network/transfers/", {
        source: Number(source), destination: Number(destination), note,
        items: lines.filter((l) => l.variant && l.quantity).map((l) => ({ variant: Number(l.variant), quantity: Number(l.quantity) })),
      });
      onDone();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Nouveau transfert de stock" onClose={onClose} width={640} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.blue)} disabled={busy || !source || !destination} onClick={submit}><Send size={13} /> Envoyer</button>
    </>}>
      <div className="space-y-3">
        <ErrorBox message={error} onClose={() => setError(null)} />
        <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Field label="Depuis le distributeur principal">
            <Select style={inputStyle} value={source} onChange={(e) => { setSource(e.target.value); setDestination(""); setLines([{ variant: "", quantity: "" }]); }}>
              <option value="">Choisir…</option>
              {tree.data?.principals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Vers le distributeur secondaire">
            <Select style={inputStyle} value={destination} onChange={(e) => setDestination(e.target.value)} disabled={!principal}>
              <option value="">Choisir…</option>
              {principal?.secondaries?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
        {principal && !principal.secondaries?.length && <div style={{ fontSize: 12, color: C.amberTx }}>Aucun secondaire n'est rattaché à ce principal.</div>}
        {source && (
          <div className="space-y-2">
            <div style={{ fontSize: 11, fontWeight: 700, color: C.sub }}>Produits à transférer</div>
            {lines.map((line, i) => {
              const chosen = stock.data.find((s) => String(s.id) === line.variant);
              return (
                <div key={i} className="flex gap-2 items-center">
                  <Select style={{ ...inputStyle, flex: 1 }} value={line.variant}
                    onChange={(e) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, variant: e.target.value } : l)))}>
                    <option value="">Produit…</option>
                    {stock.data.map((s) => <option key={s.id} value={s.id}>{s.product} {s.format} — {fmt(s.stock)} en stock</option>)}
                  </Select>
                  <input style={{ ...inputStyle, width: 110 }} type="number" min={1} max={chosen?.stock} placeholder="Quantité" value={line.quantity}
                    onChange={(e) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, quantity: e.target.value } : l)))} />
                  <button style={btnGhost} aria-label="Retirer" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} disabled={lines.length === 1}><Trash2 size={13} /></button>
                </div>
              );
            })}
            <button style={btnGhost} onClick={() => setLines((ls) => [...ls, { variant: "", quantity: "" }])}><Plus size={13} /> Ajouter un produit</button>
          </div>
        )}
        <Field label="Note (facultatif)"><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : livraison du lundi" /></Field>
      </div>
    </Modal>
  );
}

function ReceiveModal({ transfer, onClose, onDone }: { transfer: Transfer; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState<Record<number, string>>(Object.fromEntries(transfer.items.map((i) => [i.id, String(i.quantity_sent)])));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    try {
      await apiSend("post", `/network/transfers/${transfer.id}/receive/`, {
        items: Object.fromEntries(Object.entries(qty).map(([k, v]) => [k, Number(v || 0)])), note,
      });
      onDone();
    } catch (e: any) { setError(e.message); }
  };
  return (
    <Modal title={`Réception du transfert #${transfer.id}`} onClose={onClose} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={btn(C.green)} onClick={submit}><CheckCircle2 size={13} /> Confirmer la réception</button>
    </>}>
      <div className="space-y-3">
        <ErrorBox message={error} />
        <div style={{ fontSize: 12, color: C.sub }}>Depuis <b>{transfer.source.name}</b>. Saisissez les quantités réellement reçues.</div>
        {transfer.items.map((i) => (
          <div key={i.id} className="flex items-center gap-2">
            <span style={{ flex: 1, fontSize: 12 }}><ProductLabel src={i.thumbnail} name={`${i.product} ${i.format}`.trim()} sub={`envoyé : ${i.quantity_sent}`} /></span>
            <input style={{ ...inputStyle, width: 100 }} type="number" min={0} max={i.quantity_sent} value={qty[i.id]}
              onChange={(e) => setQty((q) => ({ ...q, [i.id]: e.target.value }))} />
          </div>
        ))}
        <Field label="Remarque (écart, casse…)"><input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function TransfertsManagement() {
  const can = useRights("distributeurs");
  const [status, setStatus] = useState<string>("");
  const transfers = useApi<Transfer[]>("/network/transfers/", status ? { status } : {}, []);
  const [sending, setSending] = useState(false);
  const [receiving, setReceiving] = useState<Transfer | null>(null);
  const [confirming, setConfirming] = useState<Transfer | null>(null);
  const [assigning, setAssigning] = useState<Transfer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const all = useApi<Transfer[]>("/network/transfers/", {}, []);
  const counts = useMemo(() => ({
    proposed: all.data.filter((t) => t.status === "propose").length,
    pending: all.data.filter((t) => t.status === "envoye").length,
    gap: all.data.filter((t) => t.status === "recu_ecart").length,
    units: all.data.filter((t) => t.status !== "annule").reduce((n, t) => n + t.total_sent, 0),
  }), [all.data]);
  const reload = () => { transfers.reload(); all.reload(); };

  const detect = async () => {
    setDetecting(true); setError(null); setInfo(null);
    try {
      const r = await apiSend<{ created: number }>("post", "/network/transfers/proposals/");
      setInfo(r.created ? `${r.created} réassort(s) proposé(s) : vérifiez les quantités puis confirmez.`
        : "Aucun secondaire n'est en stock faible sur les produits de son principal (ou un réassort est déjà en cours).");
      if (r.created) setStatus("propose");
      reload();
    } catch (e: any) { setError(e.message); } finally { setDetecting(false); }
  };

  const cancel = async (t: Transfer) => {
    if (!window.confirm(`Annuler le transfert #${t.id} ? Le stock revient au distributeur principal.`)) return;
    try { await apiSend("post", `/network/transfers/${t.id}/cancel/`); reload(); } catch (e: any) { setError(e.message); }
  };

  return (
    <div className="space-y-4">
      <Banner icon={ArrowRightLeft} kicker={navKicker("transferts")} title="Transferts de stock principal → secondaire"
        text="Un transfert naît d'une commande du secondaire, d'un stock faible détecté (à confirmer) ou d'un envoi direct. Le stock quitte le principal à l'envoi ; le transfert est confié à un vendeur-livreur, et le stock entre chez le destinataire quand la réception est confirmée à l'arrivée."
        actions={<>
          {can("update") && <button style={btnGhost} disabled={detecting} onClick={detect}><PackageSearch size={13} /> Détecter les stocks faibles</button>}
          {can("create") && <button style={btn(C.blue)} onClick={() => setSending(true)}><Plus size={13} /> Nouveau transfert</button>}
        </>} />
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <KpiCard icon={PackageSearch} label="Réassorts à confirmer" value={fmt(counts.proposed)} tone="violet" sub="Stock faible détecté chez un secondaire" />
        <KpiCard icon={Truck} label="En attente de réception" value={fmt(counts.pending)} tone="amber" />
        <KpiCard icon={XCircle} label="Reçus avec écart" value={fmt(counts.gap)} tone="red" />
        <KpiCard icon={ArrowRightLeft} label="Unités transférées" value={fmt(counts.units)} tone="blue" />
      </div>
      <ErrorBox message={error || transfers.error} onClose={() => setError(null)} />
      {info && <div style={{ padding: 12, borderRadius: 12, background: C.pale, color: C.blueD, fontSize: 12 }}>{info}</div>}
      <Panel icon={ArrowRightLeft} title="Historique des transferts" right={
        <Tabs value={status} onChange={setStatus} items={[
          { value: "", label: "Tous" }, { value: "propose", label: "À confirmer", count: counts.proposed },
          { value: "envoye", label: "À réceptionner" }, { value: "recu", label: "Reçus" },
          { value: "recu_ecart", label: "Avec écart" }, { value: "annule", label: "Annulés" },
        ]} />}>
        {transfers.loading && !transfers.data.length ? <Loading /> : (
          <Table rows={transfers.data} columns={[
            { key: "id", label: "N°", render: (t) => `#${t.id}` },
            { key: "route", label: "De → vers", render: (t) => <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}><PosName id={t.source.id} name={t.source.name} size={26} /> → <PosName id={t.destination.id} name={t.destination.name} size={26} bold={false} /></span> },
            { key: "origin", label: "Origine", render: (t) => <span><Chip label={t.origin_label} tone={ORIGIN_TONE[t.origin] ?? "grey"} />
              {t.order && <><br /><span style={{ fontSize: 10, color: C.muted }}>Commande CMD-{t.order}</span></>}</span> },
            { key: "items", label: "Produits", render: (t) => (
              <div className="flex flex-col gap-1">
                {t.items.map((i) => <ProductLabel key={i.id} src={i.thumbnail} name={`${i.product} ×${i.quantity_sent}`} size={22} />)}
              </div>) },
            { key: "total", label: "Unités", align: "right", render: (t) => t.total_received !== null && t.total_received !== t.total_sent
              ? <span>{fmt(t.total_received)} / {fmt(t.total_sent)}</span> : fmt(t.total_sent) },
            { key: "status", label: "Statut", render: (t) => <span><Chip label={t.status_label} tone={STATUS_TONE[t.status]} />
              {t.to_assign && <><br /><Chip label="À confier à un livreur" tone="amber" /></>}
              {t.delivery && <><br /><span style={{ fontSize: 10, color: C.muted }}>Tournée #{t.delivery.run} · {t.delivery.status_label}{t.delivery.driver ? ` · ${t.delivery.driver}` : ""}</span></>}</span> },
            { key: "sent", label: "Envoi", render: (t) => t.status === "propose" ? <span style={{ color: C.muted }}>Proposé le {fmtDateTime(t.sent_at)}</span>
              : <span>{fmtDateTime(t.sent_at)}<br /><span style={{ color: C.muted, fontSize: 10 }}>{t.sent_by}</span></span> },
            { key: "received", label: "Réception", render: (t) => t.received_at ? <span>{fmtDateTime(t.received_at)}<br /><span style={{ color: C.muted, fontSize: 10 }}>{t.received_by}{t.reception_note ? ` · ${t.reception_note}` : ""}</span></span> : "—" },
            { key: "actions", label: "", render: (t) => t.status === "propose" && can("update") ? (
              <button style={btn(C.blue)} onClick={() => setConfirming(t)}>Vérifier et confirmer</button>
            ) : t.status === "envoye" && can("update") ? (
              <div className="flex gap-1">
                {t.to_assign
                  ? <button style={btn(C.blue)} onClick={() => setAssigning(t)}><Truck size={12} /> Confier à un livreur</button>
                  : <button style={btn(C.green)} onClick={() => setReceiving(t)}>Confirmer la réception</button>}
                <button style={btnGhost} onClick={() => cancel(t)}>Annuler</button>
              </div>) : null },
          ]} />
        )}
      </Panel>
      {sending && <SendModal onClose={() => setSending(false)} onDone={() => { setSending(false); reload(); }} />}
      {confirming && <ConfirmModal transfer={confirming} onClose={() => setConfirming(null)} onDone={() => { setConfirming(null); setStatus("envoye"); reload(); }} />}
      {assigning && <NewRunModal preset={{ distributor: assigning.source.id, transfers: [assigning.id] }} onClose={() => setAssigning(null)}
        onDone={() => { setAssigning(null); reload(); }} />}
      {receiving && <ReceiveModal transfer={receiving} onClose={() => setReceiving(null)} onDone={() => { setReceiving(null); reload(); }} />}
    </div>
  );
}
