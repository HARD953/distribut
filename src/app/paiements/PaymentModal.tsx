"use client";
// Fenêtre « Enregistrer un paiement » / « Émettre une demande de paiement ».
import React, { useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, Send, Wallet } from "lucide-react";
import { C, ErrorBox, Field, Modal, btn, btnGhost, fmtCFA, fmtDate, inputStyle } from "../ui/kit";
import { createPayment, fetchOpenOrders } from "./api";
import { ENTRY_METHODS, METHODS, type Filters, type MethodKey, type OrderRow, type Payment, type PayStatus, num,
  requestMessage } from "./logic";
import { Select } from "../ui/inputs";

export default function PaymentModal({ mode, filters, initialOrderId, onClose, onCreated }: {
  mode: "record" | "request"; filters: Filters; initialOrderId: number | null;
  onClose: () => void; onCreated: (p: Payment) => void;
}) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [orderId, setOrderId] = useState<number | "">(initialOrderId ?? "");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<MethodKey>("wave");
  const [status, setStatus] = useState<PayStatus>("success");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Payment | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchOpenOrders(filters).then((page) => {
      setOrders(page.results);
      const first = page.results.find((o) => o.order_id === initialOrderId) ?? page.results[0];
      if (first) { setOrderId(first.order_id); setAmount(String(Math.round(first.due))); }
    }).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  }, [filters, initialOrderId]);

  const rec = orders.find((o) => o.order_id === orderId);
  const pick = (id: number | "") => {
    setOrderId(id);
    const r = orders.find((o) => o.order_id === id);
    if (r) setAmount(String(Math.round(r.due)));
  };
  const amountNum = num(amount);
  const overpay = rec && amountNum > rec.due + 0.5;

  const submit = async () => {
    setErr(null);
    if (!rec) return setErr("Choisissez une commande.");
    if (!(amountNum > 0)) return setErr("Saisissez un montant supérieur à 0.");
    setBusy(true);
    try {
      const external = mode === "record" && reference.trim() ? `Réf. externe ${reference.trim()}` : "";
      const paidNote = mode === "record" && status === "success" && paidAt ? `encaissé le ${fmtDate(paidAt)}` : "";
      const p = await createPayment({ order: rec.order_id, amount: amountNum, method,
        note: [note, external, paidNote].filter(Boolean).join(" · "), status: mode === "record" ? status : undefined });
      onCreated(p);
      if (mode === "request") setCreated(p); else onClose();
    } catch (e: any) { setErr(e.message || "Échec de l'opération"); }
    finally { setBusy(false); }
  };

  const message = created && rec ? requestMessage(created, rec.pos_name) : "";
  const title = mode === "record" ? "Enregistrer un paiement" : "Émettre une demande de paiement";

  if (created) {
    return (
      <Modal title={title} onClose={onClose} width={520} footer={<>
        <button style={btnGhost} onClick={() => { navigator.clipboard?.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          <Copy size={13} /> {copied ? "Copié" : "Copier le message"}
        </button>
        <button style={btn(C.blue)} onClick={onClose}>Terminer</button>
      </>}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2" style={{ padding: "10px 12px", borderRadius: 10, background: C.greenBg, color: C.greenTx, fontSize: 12, fontWeight: 700 }}>
            <CheckCircle2 size={15} /> Demande transmise — « En attente » jusqu&apos;à la confirmation du partenaire.
          </div>
          <pre style={{ margin: 0, padding: 12, background: C.pale, border: `1px solid ${C.lineL}`, borderRadius: 10, fontSize: 12,
            color: C.text, whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{message}</pre>
          <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>
            Le statut passe à « Réussi » dès que le partenaire de paiement le notifie. Sans nouvelle, utilisez « Vérifier » dans l&apos;onglet Paiements.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={title} onClose={onClose} width={520} footer={<>
      <button style={btnGhost} onClick={onClose}>Annuler</button>
      <button style={{ ...btn(C.blue), opacity: busy || !rec ? 0.6 : 1 }} disabled={busy || !rec} onClick={submit}>
        {busy ? <Loader2 size={13} className="animate-spin" /> : mode === "record" ? <Wallet size={13} /> : <Send size={13} />}
        {mode === "record" ? "Enregistrer" : "Créer la demande"}
      </button>
    </>}>
      <div className="flex flex-col gap-3">
        <ErrorBox message={err} onClose={() => setErr(null)} />
        {!loading && orders.length === 0 && (
          <div style={{ padding: "9px 12px", borderRadius: 10, background: C.pale, color: C.sub, fontSize: 12 }}>Aucune commande avec un solde à encaisser.</div>
        )}
        <Field label="Commande">
          <Select value={orderId} onChange={(e) => pick(e.target.value ? Number(e.target.value) : "")} style={inputStyle} disabled={loading}>
            <option value="">{loading ? "Chargement…" : "Sélectionner une commande"}</option>
            {orders.map((o) => <option key={o.order_id} value={o.order_id}>CMD-{o.order_id} — {o.pos_name} — reste {fmtCFA(o.due)}</option>)}
          </Select>
        </Field>
        {rec && (
          <div className="flex justify-between" style={{ fontSize: 11, color: C.muted, background: C.pale, borderRadius: 10, padding: "8px 12px" }}>
            <span>Total {fmtCFA(rec.total)}</span><span>Déjà encaissé {fmtCFA(rec.paid)}</span>
            <strong style={{ color: C.text }}>Reste {fmtCFA(rec.due)}</strong>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Montant (FCFA)"><input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} style={inputStyle} /></Field>
          <Field label="Moyen de paiement">
            <Select value={method} onChange={(e) => setMethod(e.target.value as MethodKey)} style={inputStyle}>
              {ENTRY_METHODS.map((k) => <option key={k} value={k}>{METHODS[k].label}</option>)}
            </Select>
          </Field>
        </div>
        {overpay && rec && (
          <p style={{ fontSize: 12, color: C.amberTx, background: C.amberBg, borderRadius: 8, padding: "7px 10px", margin: 0 }}>
            Ce montant dépasse le solde de {fmtCFA(amountNum - rec.due)} : la commande passera en « Trop-perçu ».
          </p>
        )}
        {mode === "record" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Statut du paiement">
                <Select value={status} onChange={(e) => setStatus(e.target.value as PayStatus)} style={inputStyle}>
                  <option value="success">Réussi</option><option value="pending">En attente</option><option value="failed">Échoué</option>
                </Select>
              </Field>
              <Field label="Date d'encaissement">
                <input type="date" value={paidAt} disabled={status !== "success"} onChange={(e) => setPaidAt(e.target.value)}
                  style={{ ...inputStyle, opacity: status === "success" ? 1 : 0.5 }} />
              </Field>
            </div>
            <Field label="Référence de transaction (optionnel)">
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex : identifiant Wave / Orange Money" style={inputStyle} />
            </Field>
          </>
        )}
        <Field label="Note">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} style={{ ...inputStyle, height: "auto", resize: "vertical" }} />
        </Field>
      </div>
    </Modal>
  );
}
