"use client";
/**
 * Vendeurs-livreurs : pour quels distributeurs chacun travaille (son dépôt principal et ceux auxquels il est lié),
 * tout ce qui lui est confié (stock à vendre, livraisons de commandes, de transferts et d'achats au fabricant), ses
 * ventes et son activation. Le compte de connexion d'un vendeur-livreur se crée dans « Comptes & accès ».
 */
import { navKicker } from "./ui/navigation";
import React, { useMemo, useState } from "react";
import { Bike, Boxes, CheckCircle2, Link2, Lock, PackageCheck, Pencil, Receipt, Search, Truck, UserPlus, Users } from "lucide-react";
import VansPanel from "./VansPanel";
import {
  Banner, C, Chip, Empty, ErrorBox, KpiCard, Loading, Modal, Panel, Table, Tabs, apiSend, btn, btnGhost, fmt, fmtCFA, type Tone,
  fmtDate, fmtDateTime, inputStyle, saveCsv, useApi,
} from "./ui/kit";
import { useRights } from "./ui/rights";
import { ProductLabel } from "./ui/ProductThumb";
import { Select } from "./ui/inputs";
import { PosName } from "./ui/PosPhoto";

interface Commercial {
  id: number; name: string; phone: string; email: string; username: string | null; has_account: boolean;
  status: string; status_label: string; active: boolean; is_approved: boolean; vehicle: string; zones: string[];
  distributor: { id: number; name: string; nature: string; establishment: string | null } | null;
  other_distributors: { id: number; name: string; nature: string }[]; deliveries_open: number;
  stock_in_hand: number; dotations_open: number; reserved_deliveries: number; sales_count: number; sales_amount: number;
  clients: number; last_sale: string | null; last_login: string | null; joined: string;
}
interface Entrusted {
  key: string; mission: "vendre" | "livrer"; origin: "camion" | "commande" | "libre" | "achat" | "transfert" | "livraison";
  label: string; date: string; from: string; to: { name: string; kind: "pdv" | "pushcart" | "depot" } | null;
  quantity: number; done: number; remaining: number; state: string; state_label: string; notes: string; run?: number;
}
interface Detail extends Commercial {
  entrusted: Entrusted[];
  recent_sales: { id: string; date: string; kind: "pdv" | "pushcart"; client_name: string; product: string; quantity: number;
    amount: string; distributor: string; thumbnail?: string | null }[];
  visits_30d: number;
}
interface ListData { days: number; rows: Commercial[]; totals: { commercials: number; active: number; stock_in_hand: number;
  reserved_deliveries: number; sales_amount: number; sales_count: number } }

const NATURE: Record<string, string> = { distributeur_principal: "principal", distributeur_secondaire: "secondaire", pdv: "point de vente" };

const ORIGIN: Record<Entrusted["origin"], { label: string; tone: Tone }> = {
  camion: { label: "Camion", tone: "violet" }, commande: { label: "Commande client", tone: "blue" }, libre: { label: "Dotation libre", tone: "green" },
  achat: { label: "Achat fabricant", tone: "amber" }, transfert: { label: "Transfert", tone: "violet" }, livraison: { label: "Commande client", tone: "blue" },
};
const STATE_TONE: Record<string, Tone> = { en_main: "blue", termine: "grey", a_livrer: "amber", livree: "green", echec: "red" };

/** Les distributeurs pour lesquels il travaille : son dépôt principal et ceux auxquels il est lié. */
function DistributorsEditor({ data, onSaved }: { data: Detail; onSaved: () => void }) {
  const options = useApi<{ distributors: { id: number; name: string }[] } | null>("/performance/options/", {}, null);
  const [picked, setPicked] = useState<number[]>(data.other_distributors.map((d) => d.id));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const choices = (options.data?.distributors ?? []).filter((d) => d.id !== data.distributor?.id);
  const save = async () => {
    setBusy(true); setError(null);
    try { await apiSend("post", `/network/commercials/${data.id}/distributors/`, { distributors: picked }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-2">
      <ErrorBox message={error} onClose={() => setError(null)} />
      {!options.data ? <Loading /> : !choices.length ? <p style={{ fontSize: 12, color: C.muted }}>Aucun autre distributeur dans votre périmètre.</p> : (
        <div style={{ border: `1px solid ${C.lineL}`, borderRadius: 10, maxHeight: 220, overflowY: "auto" }}>
          {choices.map((d) => (
            <label key={d.id} className="flex items-center gap-3" style={{ padding: "7px 12px", borderBottom: `0.5px solid ${C.surface}`, fontSize: 12, cursor: "pointer" }}>
              <input type="checkbox" checked={picked.includes(d.id)} onChange={() => setPicked((p) => (p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id]))} />
              {d.name}
            </label>
          ))}
        </div>
      )}
      <button style={btn(C.blue)} disabled={busy || !options.data} onClick={save}>Enregistrer les distributeurs liés</button>
    </div>
  );
}

function DetailModal({ id, onClose, onChange }: { id: number; onClose: () => void; onChange: () => void }) {
  const can = useRights("commerciaux");
  const { data, loading, error, reload } = useApi<Detail | null>(`/network/commercials/${id}/`, {}, null);
  const [editing, setEditing] = useState(false);
  const [mission, setMission] = useState<"" | Entrusted["mission"]>("");
  const rows = (data?.entrusted ?? []).filter((e) => !mission || e.mission === mission);
  return (
    <Modal title={data ? data.name : "Vendeur-livreur"} onClose={onClose} width={960}>
      {loading && !data ? <Loading /> : error ? <ErrorBox message={error} /> : data && (
        <div className="space-y-4">
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <KpiCard label="Stock en main" value={fmt(data.stock_in_hand)} sub={`${data.dotations_open} lot(s) à vendre`} tone="violet" />
            <KpiCard label="Livraisons à faire" value={fmt(data.deliveries_open)} sub="commandes, transferts, achats" tone="amber" />
            <KpiCard label="Ventes (30 j)" value={fmtCFA(data.sales_amount)} sub={`${data.sales_count} vente(s) · ${data.clients} client(s)`} tone="green" />
            <KpiCard label="Visites (30 j)" value={fmt(data.visits_30d)} tone="blue" />
          </div>
          <div style={{ fontSize: 12, color: C.sub }}>
            {data.phone} {data.email && `· ${data.email}`} · Compte : {data.username ?? "aucun"} · Dernière connexion : {data.last_login ? fmtDateTime(data.last_login) : "jamais"} · Communes : {data.zones.join(", ") || "—"}
          </div>
          <Panel icon={Link2} title="Distributeurs pour lesquels il travaille"
            subtitle="Il reçoit du stock, livre, prend des commandes et encaisse pour chacun d'eux."
            right={can("update") && !editing ? <button style={btnGhost} onClick={() => setEditing(true)}><Pencil size={12} /> Modifier</button> : undefined}>
            <div className="flex flex-wrap gap-2 items-center" style={{ fontSize: 12 }}>
              {data.distributor && <Chip label={`${data.distributor.name} · dépôt principal`} tone="blue" />}
              {data.other_distributors.map((d) => <Chip key={d.id} label={d.name} tone="violet" />)}
              {!data.other_distributors.length && <span style={{ color: C.muted }}>Aucun autre distributeur lié.</span>}
            </div>
            {editing && <div style={{ marginTop: 10 }}><DistributorsEditor data={data} onSaved={() => { setEditing(false); reload(); onChange(); }} /></div>}
          </Panel>
          <Panel icon={Boxes} title="Tout ce qui lui est confié"
            subtitle="Stock à vendre (camion, commande d'un client, dotation libre) et livraisons de ses tournées (commandes, transferts, achats au fabricant). Le stock d'une commande ne se vend qu'à ce client."
            right={<Tabs value={mission} onChange={setMission} items={[{ value: "", label: "Tout" }, { value: "vendre", label: "À vendre" }, { value: "livrer", label: "À livrer" }]} />}>
            <Table rows={rows} columns={[
              { key: "date", label: "Date", render: (e) => fmtDate(e.date) },
              { key: "mission", label: "Mission", render: (e) => <Chip label={e.mission === "livrer" ? "Livrer" : "Vendre"} tone={e.mission === "livrer" ? "amber" : "green"} /> },
              { key: "origin", label: "Origine", render: (e) => <span><Chip label={ORIGIN[e.origin].label} tone={ORIGIN[e.origin].tone} /><br /><span style={{ fontSize: 10, color: C.muted }}>{e.label}</span></span> },
              { key: "route", label: "De → à", render: (e) => <span style={{ fontSize: 12 }}>{e.from || "—"} → <b>{e.to?.name || (e.mission === "vendre" ? "tout client" : "—")}</b></span> },
              { key: "quantity", label: "Confié", align: "right", render: (e) => fmt(e.quantity) },
              { key: "done", label: "Fait", align: "right", render: (e) => fmt(e.done) },
              { key: "remaining", label: "Reste", align: "right", render: (e) => <b>{fmt(e.remaining)}</b> },
              { key: "state", label: "État", render: (e) => <span><Chip label={e.state_label} tone={STATE_TONE[e.state] ?? "grey"} />
                {e.notes && <><br /><span style={{ fontSize: 10, color: C.muted }}>{e.notes}</span></>}</span> },
            ]} empty={<Empty icon={Boxes} title="Rien ne lui est confié" />} />
          </Panel>
          <Panel icon={Receipt} title="Ventes récentes">
            <Table rows={data.recent_sales} columns={[
              { key: "date", label: "Date", render: (s) => fmtDateTime(s.date) },
              { key: "client", label: "Client", render: (s) => <span>{s.client_name} <Chip label={s.kind === "pushcart" ? "Pushcart" : "PDV"} tone={s.kind === "pushcart" ? "violet" : "blue"} /></span> },
              { key: "product", label: "Produit", render: (s) => <ProductLabel src={s.thumbnail} name={s.product} size={24} /> },
              { key: "quantity", label: "Qté", align: "right" },
              { key: "amount", label: "Montant", align: "right", render: (s) => fmtCFA(s.amount) },
              { key: "distributor", label: "Distributeur" },
            ]} empty={<Empty icon={Receipt} title="Aucune vente" />} />
          </Panel>
        </div>
      )}
    </Modal>
  );
}

export default function CommerciauxManagement({ onOpenTab }: { onOpenTab?: (tab: string) => void }) {
  const can = useRights("commerciaux");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [days, setDays] = useState(30);
  const params = useMemo(() => ({ days, ...(status ? { status } : {}), ...(search ? { search } : {}) }), [days, status, search]);
  const list = useApi<ListData | null>("/network/commercials/", params, null);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"liste" | "camions">("liste");
  const t = list.data?.totals;

  const toggle = async (c: Commercial) => {
    const action = c.active ? "deactivate" : "activate";
    if (c.active && !window.confirm(`Désactiver ${c.name} ? Il ne pourra plus se connecter ni enregistrer de ventes.`)) return;
    try { await apiSend("post", `/network/commercials/${c.id}/${action}/`); list.reload(); } catch (e: any) { setError(e.message); }
  };
  const exportCsv = () => saveCsv((list.data?.rows ?? []).map((r) => ({ ...r, distributor: r.distributor?.name ?? "", zones: r.zones.join(", "),
    active: r.active ? "Actif" : "Désactivé" })), [
    { key: "name", label: "Vendeur-livreur" }, { key: "phone", label: "Téléphone" }, { key: "distributor", label: "Distributeur" },
    { key: "zones", label: "Communes" }, { key: "active", label: "Statut" }, { key: "stock_in_hand", label: "Stock en main" },
    { key: "reserved_deliveries", label: "Livraisons réservées" }, { key: "sales_count", label: "Ventes" },
    { key: "sales_amount", label: "Montant" }, { key: "last_sale", label: "Dernière vente" }], "commerciaux.csv");

  return (
    <div className="space-y-4">
      <Banner icon={Bike} kicker={navKicker("vendeurs-ambulants")} title="Vendeurs-livreurs"
        text="Chaque vendeur-livreur vend et livre ce que lui confient ses distributeurs : stock à vendre, commandes, transferts et achats au fabricant. Il peut travailler pour plusieurs distributeurs. Le stock d'une commande d'un point de vente ou d'un pushcart ne se vend qu'à ce client."
        actions={<>
          {can("export") && <button style={btn("rgba(79,179,232,.18)")} onClick={exportCsv}>Exporter CSV</button>}
          {onOpenTab && <button style={btn(C.blue)} onClick={() => onOpenTab("comptes")}><UserPlus size={13} /> Créer un vendeur-livreur</button>}
        </>} />
      <Tabs value={view} onChange={setView} items={[{ value: "liste", label: "Vendeurs-livreurs", icon: Users }, { value: "camions", label: "Stock camion", icon: Truck }]} />
      {view === "camions" ? <VansPanel /> : <>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <KpiCard icon={Users} label="Vendeurs-livreurs" value={fmt(t?.commercials ?? 0)} sub={`${t?.active ?? 0} actif(s)`} tone="blue" />
        <KpiCard icon={Boxes} label="Stock en main" value={fmt(t?.stock_in_hand ?? 0)} sub="unités confiées non vendues" tone="violet" />
        <KpiCard icon={PackageCheck} label="Livraisons réservées" value={fmt(t?.reserved_deliveries ?? 0)} sub="commandes de PDV / pushcarts" tone="amber" />
        <KpiCard icon={Receipt} label={`Ventes (${days} j)`} value={fmtCFA(t?.sales_amount ?? 0)} sub={`${fmt(t?.sales_count ?? 0)} vente(s)`} tone="green" />
      </div>
      <ErrorBox message={error || list.error} onClose={() => setError(null)} />
      <Panel icon={Users} title="Liste des vendeurs-livreurs" right={
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-1" style={{ ...inputStyle, width: 220, padding: "0 8px" }}>
            <Search size={13} style={{ color: C.muted }} />
            <input style={{ border: "none", outline: "none", flex: 1, fontSize: 12, background: "transparent" }} placeholder="Nom, téléphone, commune"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select style={{ ...inputStyle, width: 150 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous</option><option value="active">Actifs</option><option value="inactive">Désactivés</option>
          </Select>
          <Select style={{ ...inputStyle, width: 130 }} value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 jours</option><option value={30}>30 jours</option><option value={90}>90 jours</option>
          </Select>
        </div>}>
        {list.loading && !list.data ? <Loading /> : (
          <Table rows={list.data?.rows ?? []} onRowClick={(r) => setOpen(r.id)} empty={<Empty icon={Bike} title="Aucun vendeur-livreur"
            text="Créez le compte d'un vendeur-livreur dans « Comptes & accès » (type Commercial) en choisissant son distributeur." />} columns={[
            { key: "name", label: "Vendeur-livreur", render: (r) => <span><b>{r.name}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.phone}{r.username ? ` · ${r.username}` : " · sans compte"}</span></span> },
            { key: "distributor", label: "Distributeurs", render: (r) => r.distributor ? <PosName id={r.distributor.id} name={r.distributor.name} bold={false}
              sub={`${NATURE[r.distributor.nature] ?? r.distributor.nature}${r.other_distributors.length ? ` · + ${r.other_distributors.map((d) => d.name).join(", ")}` : ""}`} /> : "—" },
            { key: "zones", label: "Communes", render: (r) => <span style={{ fontSize: 11 }}>{r.zones.join(", ") || "—"}</span> },
            { key: "stock", label: "Stock en main", align: "right", render: (r) => fmt(r.stock_in_hand) },
            { key: "reserved", label: "À livrer", align: "right", render: (r) => r.deliveries_open + r.reserved_deliveries ? <Chip label={`${r.deliveries_open + r.reserved_deliveries} livraison(s)`} tone="amber" /> : "—" },
            { key: "sales", label: `Ventes ${days} j`, align: "right", render: (r) => <span><b>{fmtCFA(r.sales_amount)}</b><br /><span style={{ fontSize: 10, color: C.muted }}>{r.sales_count} vente(s) · {r.clients} client(s)</span></span> },
            { key: "last", label: "Dernière vente", render: (r) => r.last_sale ? fmtDate(r.last_sale) : <span style={{ color: C.muted }}>aucune</span> },
            { key: "status", label: "Statut", render: (r) => <Chip label={r.active ? "Actif" : "Désactivé"} tone={r.active ? "green" : "red"} /> },
            { key: "actions", label: "", render: (r) => can("update") ? (
              <button style={{ ...btnGhost, padding: "5px 9px", color: r.active ? C.red : C.green }}
                onClick={(e) => { e.stopPropagation(); toggle(r); }}>
                {r.active ? <><Lock size={12} /> Désactiver</> : <><CheckCircle2 size={12} /> Réactiver</>}
              </button>) : null },
          ]} />
        )}
      </Panel>
      </>}
      {open !== null && <DetailModal id={open} onClose={() => setOpen(null)} onChange={() => list.reload()} />}
    </div>
  );
}
