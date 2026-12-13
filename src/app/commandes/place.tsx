"use client";
/**
 * Passer une commande depuis le dashboard : un distributeur secondaire à son principal, une boutique ou un pushcart
 * à un distributeur (secondaire ou principal). Le stock est réservé chez le fournisseur dès l'envoi.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Send, ShoppingCart } from "lucide-react";
import { C, ErrorBox, Field, Loading, btn, btnGhost, card, fmt, fmtCFA, inputStyle } from "../ui/kit";
import { fetchCatalog, fetchPartners, fetchPolicy, placeOrder, type CatalogLine, type Partner, type Policy } from "./api";
import { ProductLabel } from "../ui/ProductThumb";
import { Select } from "../ui/inputs";

const NATURE: Record<string, string> = {
  distributeur_principal: "principal", distributeur_secondaire: "secondaire", pdv: "point de vente",
};

export function PlaceOrderPanel({ onPlaced }: { onPlaced: () => void }) {
  const [partners, setPartners] = useState<Partner[] | null>(null);
  const [buyer, setBuyer] = useState("");
  const [supplier, setSupplier] = useState("");
  const [catalog, setCatalog] = useState<CatalogLine[]>([]);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Livraison partielle : on peut commander plus que le stock, le reste devient un reliquat dû
  const [partial, setPartial] = useState(false);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { fetchPartners().then((p) => { setPartners(p); if (p.length === 1) setBuyer(String(p[0].id)); }).catch((e) => setError(e.message)); }, []);
  const current = partners?.find((p) => String(p.id) === buyer);
  useEffect(() => { if (current?.suppliers.length === 1) setSupplier(String(current.suppliers[0].id)); }, [current]);
  useEffect(() => {
    setQty({});
    setPolicy(null);
    if (!supplier) { setCatalog([]); return; }
    fetchCatalog(Number(supplier)).then(setCatalog).catch((e) => setError(e.message));
    fetchPolicy(Number(supplier)).then(setPolicy).catch(() => setPolicy(null));
  }, [supplier]);

  const lines = useMemo(() => catalog.filter((c) => (qty[c.id] ?? 0) > 0), [catalog, qty]);
  const total = lines.reduce((s, c) => s + Number(c.price) * (qty[c.id] ?? 0), 0);
  const setLine = (c: CatalogLine, n: number) => setQty((q) => ({ ...q, [c.id]: Math.max(0, partial ? n : Math.min(c.stock, n)) }));
  const short = lines.filter((c) => (qty[c.id] ?? 0) > c.stock);
  const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const rules = policy ? [
    policy.min_amount ? `minimum ${fmtCFA(policy.min_amount)}` : "",
    policy.delivery_fee ? `livraison ${fmtCFA(policy.delivery_fee)}${policy.free_delivery_from ? ` (offerte dès ${fmtCFA(policy.free_delivery_from)})` : ""}` : "",
    policy.delivery_weekdays.length ? `livre le ${policy.delivery_weekdays.map((d) => DAYS[d]).join(", ")}` : "",
    policy.approval_threshold ? `validation par un responsable au-delà de ${fmtCFA(policy.approval_threshold)}` : "",
    policy.block_unpaid_days ? `pas de nouvelle commande avec un impayé de plus de ${policy.block_unpaid_days} jours` : "",
  ].filter(Boolean) : [];

  const submit = async () => {
    setBusy(true); setError(null); setDone(null);
    try {
      const order = await placeOrder({ buyer: Number(buyer), supplier: Number(supplier), notes,
        delivery_date: deliveryDate || undefined, partial, items: lines.map((c) => ({ variant: c.id, quantity: qty[c.id] })) });
      const owed = (order.items ?? []).reduce((n, i) => n + (i.quantity_backorder ?? 0), 0);
      setDone(`Commande #${order.id} envoyée (${fmtCFA(Number(order.total))}). Le stock est réservé chez le fournisseur.`
        + (owed ? ` ${owed} unité(s) manquante(s) en reliquat, livrées dès que le stock revient.` : "")
        + (order.approval_status === "a_valider" ? " Elle doit être validée par un responsable du fournisseur." : ""));
      setQty({}); setNotes("");
      fetchCatalog(Number(supplier)).then(setCatalog);
      onPlaced();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  if (!partners) return <Loading />;
  if (!partners.length) return (
    <div style={{ padding: 24, fontSize: 13, color: C.muted }}>
      Ce compte n'est rattaché à aucun distributeur secondaire, point de vente ou pushcart qui puisse commander.
      Un distributeur principal ne commande pas : ses produits se créent dans « Stock & produits ».
    </div>
  );

  return (
    <div style={{ padding: 16 }} className="space-y-3">
      <ErrorBox message={error} onClose={() => setError(null)} />
      {done && <div style={{ padding: 10, borderRadius: 10, background: C.greenBg, color: C.greenTx, fontSize: 12 }}>{done}</div>}
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <Field label="Commandé par">
          <Select style={inputStyle} value={buyer} onChange={(e) => { setBuyer(e.target.value); setSupplier(""); }}>
            <option value="">Choisir…</option>
            {partners.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.type === "pushcart" ? "pushcart" : NATURE[p.nature] ?? p.nature})</option>)}
          </Select>
        </Field>
        <Field label="Fournisseur" hint={current?.nature === "distributeur_secondaire" ? "Un secondaire s'approvisionne chez son principal" : undefined}>
          <Select style={inputStyle} value={supplier} onChange={(e) => setSupplier(e.target.value)} disabled={!current}>
            <option value="">Choisir…</option>
            {current?.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} — {NATURE[s.nature]} · {s.commune}</option>)}
          </Select>
        </Field>
        <Field label="Livraison souhaitée"><input type="date" style={inputStyle} value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} /></Field>
      </div>
      {rules.length > 0 && <div style={{ padding: 10, borderRadius: 10, background: C.pale, color: C.blueD, fontSize: 12 }}>
        Règles de ce fournisseur : {rules.join(" · ")}.</div>}
      {current && !current.suppliers.length && <div style={{ fontSize: 12, color: C.amberTx }}>Aucun fournisseur disponible pour ce point (offre de l'établissement ou rattachement manquant).</div>}
      {supplier && (
        <div style={{ ...card, padding: 0, boxShadow: "none" }}>
          {catalog.length === 0 ? <div style={{ padding: 16, fontSize: 12, color: C.muted }}>Aucun produit en stock chez ce fournisseur.</div> : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead><tr style={{ background: C.pale }}>
                <th style={{ textAlign: "left", padding: 8 }}>Produit</th><th style={{ padding: 8, textAlign: "right" }}>Prix</th>
                <th style={{ padding: 8, textAlign: "right" }}>Disponible</th><th style={{ padding: 8 }}>Quantité</th>
              </tr></thead>
              <tbody>{catalog.map((c) => (
                <tr key={c.id} style={{ borderTop: `0.5px solid ${C.surface}` }}>
                  <td style={{ padding: 8 }}><ProductLabel src={c.thumbnail} name={c.product} sub={c.format} /></td>
                  <td style={{ padding: 8, textAlign: "right" }}>{fmtCFA(c.price)}</td>
                  <td style={{ padding: 8, textAlign: "right" }}>{fmt(c.stock)}</td>
                  <td style={{ padding: 8 }}>
                    <div className="flex items-center justify-center gap-1">
                      <button style={{ ...btnGhost, padding: "4px 6px" }} aria-label="Moins" onClick={() => setLine(c, (qty[c.id] ?? 0) - 1)}><Minus size={12} /></button>
                      <input style={{ ...inputStyle, width: 70, textAlign: "center" }} type="number" min={0} max={partial ? undefined : c.stock} value={qty[c.id] ?? 0}
                        onChange={(e) => setLine(c, Number(e.target.value))} aria-label={`Quantité ${c.product}`} />
                      <button style={{ ...btnGhost, padding: "4px 6px" }} aria-label="Plus" onClick={() => setLine(c, (qty[c.id] ?? 0) + 1)}><Plus size={12} /></button>
                    </div>
                  </td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {supplier && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.sub }}>
          <input type="checkbox" checked={partial} onChange={(e) => setPartial(e.target.checked)} />
          Accepter une livraison partielle : commander plus que le stock disponible, le reste devient un reliquat livré plus tard
        </label>
      )}
      {short.length > 0 && <div style={{ fontSize: 12, color: C.amberTx }}>
        En reliquat : {short.map((c) => `${(qty[c.id] ?? 0) - c.stock} × ${c.product}`).join(", ")}.</div>}
      <Field label="Note pour le fournisseur"><input style={inputStyle} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <div className="flex items-center justify-between">
        <span style={{ fontSize: 13, color: C.sub }}><ShoppingCart size={13} style={{ verticalAlign: -2 }} /> {lines.length} produit(s) · <b>{fmtCFA(total)}</b></span>
        <button style={btn(C.blue)} disabled={busy || !lines.length} onClick={submit}><Send size={13} /> Envoyer la commande</button>
      </div>
    </div>
  );
}

