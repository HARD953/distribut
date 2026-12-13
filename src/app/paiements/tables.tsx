"use client";
// Les trois tableaux du module Paiements (une page de résultats serveur chacun).
import React from "react";
import { RefreshCw, RotateCcw, Wallet } from "lucide-react";
import { C, btn, fmtCFA, fmtDate, tdStyle, thStyle } from "../ui/kit";
import { type OrderRow, type Payment, type PayStatus, type PosRow, riskOf, statusOf } from "./logic";
import { EmptyRow, MethodTag, Pill, RecoPill } from "./parts";
import { useRights } from "../ui/rights";

const Head = ({ cols }: { cols: string[] }) => (
  <thead><tr style={{ background: C.surface }}>{cols.map((h, i) => <th key={i} style={thStyle}>{h}</th>)}</tr></thead>
);
const tableStyle: React.CSSProperties = { width: "100%", fontSize: 12, borderCollapse: "collapse" };
const small = (bg: string, fg: string): React.CSSProperties => ({ ...btn(bg, fg), padding: "4px 9px", fontSize: 11, fontWeight: 700 });
const money: React.CSSProperties = { whiteSpace: "nowrap", fontWeight: 700, color: C.blueD };

export function ReceivablesTable({ rows, filtered, onCollect }: {
  rows: OrderRow[]; filtered: boolean; onCollect: (orderId: number) => void;
}) {
  const can = useRights("paiements");
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={tableStyle}>
        <Head cols={["Commande", "Point de vente", "Date", "Échéance", "Total", "Encaissé", "Reste", "Rapprochement", ""]} />
        <tbody>
          {rows.length === 0 ? (
            <EmptyRow cols={9} title={filtered ? "Aucune commande ne correspond" : "Aucune commande sur la période"}
              text={filtered ? "Modifiez les filtres." : "Élargissez la période d'analyse."} />
          ) : rows.map((r) => (
            <tr key={r.order_id} style={{ opacity: r.reco === "annule" ? 0.6 : 1 }}>
              <td style={{ ...tdStyle, fontWeight: 700, color: C.text }}>CMD-{r.order_id}</td>
              <td style={{ ...tdStyle, color: C.sub }}>{r.pos_name}</td>
              <td style={{ ...tdStyle, color: C.muted }}>{fmtDate(r.date)}</td>
              <td style={{ ...tdStyle, color: r.overdue_days > 0 ? C.red : C.muted, whiteSpace: "nowrap" }}>
                {fmtDate(r.due_date)}
                {r.overdue_days > 0 && <span style={{ display: "block", fontSize: 10, fontWeight: 700 }}>{r.overdue_days} j de retard</span>}
              </td>
              <td style={{ ...tdStyle, ...money }}>{fmtCFA(r.total)}</td>
              <td style={{ ...tdStyle, color: C.green, fontWeight: 600, whiteSpace: "nowrap" }}>
                {fmtCFA(r.paid)}
                {r.pending > 0 && <span style={{ display: "block", fontSize: 10, color: C.violet }}>+ {fmtCFA(r.pending)} en attente</span>}
              </td>
              <td style={{ ...tdStyle, fontWeight: 700, color: r.due > 0 ? C.text : C.muted, whiteSpace: "nowrap" }}>{fmtCFA(r.due)}</td>
              <td style={tdStyle}><RecoPill k={r.reco} /></td>
              <td style={tdStyle}>
                {r.status !== "cancelled" && r.due > 0 && can("create") && (
                  <button onClick={() => onCollect(r.order_id)} style={{ ...small(C.pale, C.blue), border: `1px solid ${C.line}` }}>
                    <Wallet size={11} /> Encaisser
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PaymentsTable({ rows, filtered, onStatus, onSync, onRetry }: {
  rows: Payment[]; filtered: boolean; onStatus: (p: Payment, s: PayStatus) => void;
  onSync: (p: Payment) => void; onRetry: (orderId: number) => void;
}) {
  const can = useRights("paiements");
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={tableStyle}>
        <Head cols={["Référence", "Commande", "Point de vente", "Moyen", "Montant", "Statut", "Créé le", "Encaissé le", "Actions"]} />
        <tbody>
          {rows.length === 0 ? (
            <EmptyRow cols={9} title={filtered ? "Aucun paiement ne correspond" : "Aucun paiement enregistré"}
              text={filtered ? "Modifiez les filtres." : "Utilisez « Enregistrer un paiement » ou « Demande de paiement »."} />
          ) : rows.map((p) => {
            const st = statusOf(p.status);
            const remote = p.status === "pending" && !["manuel", "sandbox", "credit"].includes(p.provider);
            return (
              <tr key={p.id}>
                <td style={{ ...tdStyle, fontWeight: 700, color: C.text, whiteSpace: "nowrap" }}>{p.reference}</td>
                <td style={{ ...tdStyle, color: C.sub }}>CMD-{p.order}</td>
                <td style={{ ...tdStyle, color: C.sub }}>{p.point_of_sale_name}</td>
                <td style={tdStyle}><MethodTag m={p.method} /></td>
                <td style={{ ...tdStyle, ...money }}>{fmtCFA(p.amount)}</td>
                <td style={tdStyle}><Pill bg={st.bg} fg={st.fg}>{st.label}</Pill></td>
                <td style={{ ...tdStyle, color: C.muted }}>{fmtDate(p.created_at)}</td>
                <td style={{ ...tdStyle, color: C.muted }}>{fmtDate(p.paid_at)}</td>
                <td style={tdStyle}>
                  <div className="flex flex-wrap gap-1">
                    {remote && (
                      <button onClick={() => onSync(p)} title="Redemander le statut au partenaire de paiement" style={small(C.pale, C.blue)}>
                        <RefreshCw size={10} /> Vérifier
                      </button>
                    )}
                    {p.status === "pending" && can("update") && <>
                      <button onClick={() => onStatus(p, "success")} style={small(C.greenBg, C.greenTx)}>Confirmer</button>
                      <button onClick={() => onStatus(p, "failed")} style={small(C.redBg, C.redTx)}>Échec</button>
                    </>}
                    {p.status === "success" && can("update") && (
                      <button onClick={() => { if (window.confirm("Marquer ce paiement comme remboursé ? Il ne comptera plus dans l'encaissé.")) onStatus(p, "refunded"); }}
                        style={small(C.violetBg, C.violet)}><RotateCcw size={10} /> Rembourser</button>
                    )}
                    {p.status === "failed" && can("create") && (
                      <button onClick={() => onRetry(p.order)} title="Émettre une nouvelle demande de paiement"
                        style={{ ...small("#fff", C.sub), border: `1px solid ${C.line}` }}>Relancer</button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PosTable({ rows, onOpen }: { rows: PosRow[]; onOpen: (posId: number) => void }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={tableStyle}>
        <Head cols={["Point de vente", "Risque", "Commandes", "Facturé", "Encaissé", "Reste dû", "Impayés échus", "Délai moyen", "Échecs", ""]} />
        <tbody>
          {rows.length === 0 ? (
            <EmptyRow cols={10} title="Aucun point de vente à afficher" text="Les points de vente apparaissent dès qu'ils ont une commande sur la période." />
          ) : rows.map((p) => {
            const risk = riskOf(p.risk);
            return (
              <tr key={p.pos_id}>
                <td style={{ ...tdStyle, fontWeight: 700, color: C.text }}>{p.name}</td>
                <td style={tdStyle}><Pill bg={risk.bg} fg={risk.fg}>{risk.label}</Pill></td>
                <td style={{ ...tdStyle, color: C.sub }}>{p.orders}{p.unpaid > 0 && <span style={{ color: C.muted, fontSize: 11 }}> · {p.unpaid} à solder</span>}</td>
                <td style={{ ...tdStyle, ...money }}>{fmtCFA(p.billed)}</td>
                <td style={{ ...tdStyle, color: C.green, fontWeight: 600, whiteSpace: "nowrap" }}>{fmtCFA(p.collected)}</td>
                <td style={{ ...tdStyle, fontWeight: 700, color: C.text, whiteSpace: "nowrap" }}>{fmtCFA(p.outstanding)}</td>
                <td style={{ ...tdStyle, whiteSpace: "nowrap", color: p.overdue_amount > 0 ? C.red : C.muted, fontWeight: p.overdue_amount > 0 ? 700 : 500 }}>
                  {p.overdue_amount > 0 ? <>{fmtCFA(p.overdue_amount)}<span style={{ display: "block", fontSize: 10 }}>jusqu&apos;à {p.max_overdue_days} j de retard</span></> : "—"}
                </td>
                <td style={{ ...tdStyle, color: C.sub }}>{p.avg_delay === null ? "—" : `${Math.round(p.avg_delay)} j`}</td>
                <td style={{ ...tdStyle, color: p.fail_rate > 20 ? C.red : C.sub }}>{p.fail_rate > 0 ? `${p.fail_rate} %` : "—"}</td>
                <td style={tdStyle}>
                  <button onClick={() => onOpen(p.pos_id)} style={{ ...small(C.pale, C.blue), border: `1px solid ${C.line}`, whiteSpace: "nowrap" }}>
                    Voir les commandes
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
