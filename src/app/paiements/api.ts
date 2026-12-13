// Appels serveur du module Paiements (tout est filtré et paginé côté serveur).
import { apiGet, apiGetRaw, apiSend } from "../ui/kit";
import { endpointFor, type Filters, type MethodKey, type OrderRow, type Overview, type Page, type Payment,
  type PayStatus, type PosRow, queryFor } from "./logic";

export const PAGE_SIZE = 15;

export const fetchOverview = (f: Filters) =>
  apiGet<Overview>("/payments/overview/", {
    term_days: f.termDays, ...(f.periodDays ? { period_days: f.periodDays } : {}),
  });

export const fetchPage = <T extends OrderRow | Payment | PosRow>(f: Filters, page: number, size = PAGE_SIZE) =>
  apiGetRaw<Page<T>>(endpointFor(f.tab), queryFor(f, page, size));

/** Toutes les lignes de l'onglet (export CSV), par pages de 200, 10 000 lignes au plus. */
export async function fetchAll<T extends OrderRow | Payment | PosRow>(f: Filters): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 50; page++) {
    const data = await fetchPage<T>(f, page, 200);
    out.push(...data.results);
    if (out.length >= data.count || data.results.length === 0) break;
  }
  return out;
}

/** Commandes encore à encaisser (choix de la commande dans la fenêtre de paiement). */
export const fetchOpenOrders = (f: Filters, search = "") =>
  apiGetRaw<Page<OrderRow>>("/payments/receivables/", {
    open: 1, page_size: 200, term_days: f.termDays, ...(search ? { search } : {}),
  });

/** Crée la demande auprès du partenaire (ou l'encaissement manuel), puis applique le statut constaté. */
export async function createPayment(input: { order: number; amount: number; method: MethodKey; note: string; status?: PayStatus }) {
  let payment = await apiSend<Payment>("post", "/payments/", {
    order: input.order, amount: input.amount, method: input.method, note: input.note,
  });
  if (input.status && input.status !== payment.status) payment = await changeStatus(payment.id, input.status);
  return payment;
}

const ACTIONS: Record<PayStatus, string | null> = { success: "confirm", failed: "fail", refunded: "refund", pending: null };
export async function changeStatus(id: number, status: PayStatus) {
  const action = ACTIONS[status];
  if (!action) throw new Error("Un paiement ne peut pas revenir « en attente ».");
  return apiSend<Payment>("post", `/payments/${id}/${action}/`);
}
/** Redemande le statut au partenaire (notification jamais reçue). */
export const syncStatus = (id: number) => apiSend<Payment>("post", `/payments/${id}/sync/`);
