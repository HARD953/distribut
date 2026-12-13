// Paiements : types, libellés et fonctions pures (sans React, testées par `npm test`).
// Les calculs de créances sont faits par le serveur (/payments/overview|receivables|by-pos/).
import { C } from "../ui/palette.ts";

export type PayStatus = "pending" | "success" | "failed" | "refunded";
export type MethodKey = "wave" | "orange_money" | "mtn_momo" | "moov_money" | "pispi" | "virement" | "especes" | "credit";
export type RecoKey = "solde" | "partiel" | "en_cours" | "impaye" | "echec" | "trop_percu" | "a_rembourser" | "annule";
export type Risk = "sain" | "relancer" | "critique";
export type Tab = "rapprochement" | "paiements" | "pdv";

export interface Payment {
  id: number; reference: string; order: number; point_of_sale: number; point_of_sale_name: string;
  amount: string; method: MethodKey; provider: string; status: PayStatus; payment_link: string; note: string;
  created_at: string; paid_at: string | null;
}
export interface OrderRow {
  order_id: number; date: string; status: string; pos_id: number | null; pos_name: string; total: number;
  paid: number; pending: number; due: number; reco: RecoKey; due_date: string; overdue_days: number;
}
export interface PosRow {
  pos_id: number; name: string; orders: number; billed: number; collected: number; outstanding: number;
  overdue_amount: number; max_overdue_days: number; avg_delay: number | null; fail_rate: number; unpaid: number; risk: Risk;
}
export interface Page<T> { count: number; page: number; page_size: number; results: T[] }
export interface Overview {
  kpi: { billed: number; collected: number; outstanding: number; overdue: number; orders: number; rate: number;
    avg_delay: number | null; fail_rate: number; attempts: number };
  reco_counts: Record<RecoKey, number>;
  ageing: { name: string; value: number }[];
  monthly: { key: string; billed: number; collected: number }[];
  points_of_sale: { id: number; name: string }[];
}

export const PAY_STATUS: Record<PayStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: "En attente", bg: C.amberBg, fg: C.amberTx },
  success: { label: "Réussi", bg: C.greenBg, fg: C.greenTx },
  failed: { label: "Échoué", bg: C.redBg, fg: C.redTx },
  refunded: { label: "Remboursé", bg: C.violetBg, fg: C.violet },
};
// Couleurs de marque des opérateurs (repères visuels connus des commerçants).
export const METHODS: Record<MethodKey, { label: string; color: string }> = {
  wave: { label: "Wave", color: "#1DC4E9" },
  orange_money: { label: "Orange Money", color: "#FF6600" },
  mtn_momo: { label: "MTN MoMo", color: "#E0B200" },
  moov_money: { label: "Moov Money", color: "#00A651" },
  pispi: { label: "PI-SPI (instantané)", color: C.blueD },
  virement: { label: "Virement bancaire", color: C.navy },
  especes: { label: "Espèces", color: C.grey },
  credit: { label: "Crédit boutique", color: C.violet },
};
// Le crédit boutique se règle depuis l'app Commerce, pas depuis le formulaire du dashboard.
export const ENTRY_METHODS = (Object.keys(METHODS) as MethodKey[]).filter((k) => k !== "credit");
export const RECO: Record<RecoKey, { label: string; bg: string; fg: string; dot: string }> = {
  solde: { label: "Soldée", bg: C.greenBg, fg: C.greenTx, dot: C.green },
  partiel: { label: "Paiement partiel", bg: "var(--lf-tint,#D6EAF6)", fg: "var(--lf-ink,#083F6A)", dot: C.blue },
  en_cours: { label: "Paiement en cours", bg: C.violetBg, fg: C.violet, dot: C.violet },
  impaye: { label: "Impayée", bg: C.amberBg, fg: C.amberTx, dot: C.amber },
  echec: { label: "Échec de paiement", bg: C.redBg, fg: C.redTx, dot: C.red },
  trop_percu: { label: "Trop-perçu", bg: C.amberBg, fg: C.amberTx, dot: C.amber },
  a_rembourser: { label: "À rembourser", bg: C.redBg, fg: C.redTx, dot: C.red },
  annule: { label: "Annulée", bg: C.greyBg, fg: C.greyTx, dot: C.grey },
};
export const RECO_KEYS = Object.keys(RECO) as RecoKey[];
export const RISK: Record<Risk, { label: string; bg: string; fg: string }> = {
  sain: { label: "Règlement sain", bg: C.greenBg, fg: C.greenTx },
  relancer: { label: "À relancer", bg: C.amberBg, fg: C.amberTx },
  critique: { label: "Critique", bg: C.redBg, fg: C.redTx },
};
export const AGEING_COLORS = [C.green, C.blueL, C.amber, "#E8743B", C.red];

// Repli pour une valeur que le serveur connaîtrait mais pas encore l'écran : l'écran ne doit jamais planter.
export const methodOf = (m: string) => METHODS[m as MethodKey] ?? { label: m || "—", color: C.grey };
export const statusOf = (s: string) => PAY_STATUS[s as PayStatus] ?? { label: s || "—", bg: C.greyBg, fg: C.greyTx };
export const recoOf = (r: string) => RECO[r as RecoKey] ?? RECO.impaye;
export const riskOf = (r: string) => RISK[r as Risk] ?? RISK.sain;

export const num = (v: unknown) => { const n = parseFloat(String(v ?? 0)); return Number.isFinite(n) ? n : 0; };
/** Montant court pour les indicateurs et les axes : 8,6 M · 350 k · 1,2 Md. */
export const compact = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toFixed(1).replace(".", ",")} Md`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(1).replace(".", ",")} M`;
  if (a >= 1e3) return `${Math.round(v / 1e3)} k`;
  return String(Math.round(v));
};
export const monthLabel = (key: string) =>
  new Date(`${key}-01T00:00:00`).toLocaleDateString("fr-FR", { month: "short" });

export interface Filters {
  tab: Tab; search: string; reco: "all" | RecoKey; overdueOnly: boolean; pos: number | "all";
  payStatus: "all" | PayStatus; method: "all" | MethodKey; periodDays: number | null; termDays: number;
}
export const DEFAULT_FILTERS: Filters = {
  tab: "rapprochement", search: "", reco: "all", overdueOnly: false, pos: "all", payStatus: "all", method: "all",
  periodDays: 180, termDays: 30,
};

/** Paramètres envoyés au serveur pour l'onglet courant (seuls les filtres utiles à cet onglet). */
export function queryFor(f: Filters, page: number, pageSize: number): Record<string, string> {
  const q: Record<string, string> = { page: String(page), page_size: String(pageSize) };
  const search = f.search.trim();
  if (search) q.search = search;
  if (f.tab !== "paiements") {
    q.term_days = String(f.termDays);
    if (f.periodDays) q.period_days = String(f.periodDays);
  }
  if (f.tab !== "pdv" && f.pos !== "all") q.pos = String(f.pos);
  if (f.tab === "rapprochement") {
    if (f.reco !== "all") q.reco = f.reco;
    if (f.overdueOnly) q.overdue_only = "1";
  }
  if (f.tab === "paiements") {
    if (f.payStatus !== "all") q.status = f.payStatus;
    if (f.method !== "all") q.method = f.method;
  }
  return q;
}
export const endpointFor = (tab: Tab) =>
  tab === "rapprochement" ? "/payments/receivables/" : tab === "paiements" ? "/payments/" : "/payments/by-pos/";

export const pageCount = (count: number, size: number) => Math.max(1, Math.ceil(count / size));

/** Texte à envoyer au point de vente après une demande de paiement. */
export function requestMessage(p: Payment, posName: string) {
  return [
    `LanfiaLink Pay — ${posName}`, `Commande CMD-${p.order}`, `Montant : ${compactAmount(p.amount)}`,
    `Moyen : ${methodOf(p.method).label}`, `Référence : ${p.reference}`,
    p.payment_link ? (p.payment_link.startsWith("http") ? `Lien de paiement : ${p.payment_link}` : p.payment_link) : "",
  ].filter(Boolean).join("\n");
}
const compactAmount = (v: unknown) => `${Math.round(num(v)).toLocaleString("fr-FR")} FCFA`;

/** Lignes CSV (séparateur « ; », BOM pour Excel). */
export function toCsv(head: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  return "﻿" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\n");
}
