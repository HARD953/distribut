// Appels serveur du module Commandes (la liste est filtrée, triée et paginée par le serveur).
import { apiGetRaw, apiSend } from "../ui/kit";
import { ORDERS_PER_PAGE, extractList, isDistributeurSecondaire, queryFor, type Filters, type MobileVendor, type NewOrder,
  type NewOrderItem, type Order, type OrderStatus, type Overview, type Page, type PointOfSale, type ProductVariant,
  type UserProfile } from "./logic";

export const fetchProfile = () => apiGetRaw<UserProfile>("/me/").catch(() => {
  throw new Error("Impossible de récupérer le profil utilisateur.");
});
export const fetchOverview = () => apiGetRaw<Overview>("/orders/overview/");
export const fetchOrders = (f: Filters, page: number, size = ORDERS_PER_PAGE) =>
  apiGetRaw<Page<Order>>("/orders/", queryFor(f, page, size));

/** Catalogue, destinations (distributeurs secondaires) et vendeurs : chaque liste peut échouer sans bloquer les autres. */
export async function fetchReferences() {
  const [variants, pos, vendors] = await Promise.allSettled([
    apiGetRaw<unknown>("/product-variants/"), apiGetRaw<unknown>("/points-vente/"), apiGetRaw<unknown>("/mobile-vendors/"),
  ]);
  const list = <T,>(r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? extractList<T>(r.value) : []);
  const allPos = list<PointOfSale>(pos);
  const destinations = allPos.filter(isDistributeurSecondaire);
  if (allPos.length > 0 && destinations.length === 0) {
    // Aide au diagnostic si le champ « nature » ne correspond à aucune valeur attendue.
    console.warn('[OrderManagement] Aucun point de vente "distributeur_secondaire" trouvé. Valeurs "nature" reçues :',
      Array.from(new Set(allPos.map((p) => p.nature))));
  }
  return { variants: list<ProductVariant>(variants), pointsOfSale: destinations, vendors: list<MobileVendor>(vendors) };
}

const itemsPayload = (items: NewOrderItem[]) => items.map(({ product_variant_id, quantity }) => ({ product_variant_id, quantity }));

export const createOrder = (form: NewOrder) => apiSend<Order>("post", "/orders/", {
  point_of_sale: form.point_of_sale_id, date: form.date, delivery_date: form.delivery_date, priority: form.priority,
  notes: form.notes, items: itemsPayload(form.items),
});

export const updateOrder = (order: Order, items: NewOrderItem[]) => apiSend<Order>("put", `/orders/${order.id}/`, {
  point_of_sale: order.point_of_sale, date: order.date, delivery_date: order.delivery_date, priority: order.priority,
  status: order.status, notes: order.notes, items: itemsPayload(items),
});

/** Statut : le serveur applique les effets sur le stock (annulation = stock rendu, livraison = stock de l'acheteur). */
export const changeStatus = (id: number, status: OrderStatus, received?: Record<number, number>, reason?: string) =>
  apiSend<Order>("post", `/orders/${id}/status/`, { status, items: received ?? {}, ...(reason ? { reason } : {}) });
export const fetchOrder = (id: number) => apiGetRaw<Order>(`/orders/${id}/`);
export const fetchCancelReasons = () => apiGetRaw<string[]>("/orders/cancel-reasons/");
/** Validation par un responsable (commande au-delà du seuil du fournisseur) */
export const approveOrder = (id: number, accept: boolean, note = "") => apiSend<Order>("post", `/orders/${id}/approve/`, { accept, note });
/** Reliquat : livrer (nouvelle commande au prix d'origine) ou abandonner */
export const backorder = (id: number, action: "deliver" | "drop", reason = "") => apiSend<Order>("post", `/orders/${id}/backorder/`, { action, reason });

/* ── Règles de commande d'un fournisseur et commandes programmées ── */
export interface Policy { distributor: number; distributor_name: string; nature: string; min_amount: number; delivery_fee: number;
  free_delivery_from: number; delivery_weekdays: number[]; block_unpaid_days: number; approval_threshold: number; invoice_secondaries: boolean }
export const fetchPolicy = (distributor: number) => apiGetRaw<Policy>("/orders/policy/", { distributor });
export const savePolicy = (p: Partial<Policy> & { distributor: number }) => apiSend<Policy>("put", "/orders/policy/", p);
export interface Schedule { id: number; buyer: { id: number; name: string }; supplier: { id: number; name: string }; weekdays: number[];
  days_label: string; active: boolean; note: string; last_run: string | null; last_order: number | null; last_error: string;
  lines: { variant: number; quantity: number; product: string }[] }
export const fetchSchedules = () => apiGetRaw<Schedule[]>("/orders/schedules/");
export const scheduleFromOrder = (order: number, weekdays: number[], note = "") => apiSend<Schedule>("post", "/orders/schedules/", { from_order: order, weekdays, note });
export const updateSchedule = (id: number, body: Partial<Schedule>) => apiSend<Schedule>("patch", `/orders/schedules/${id}/`, body);
export const deleteSchedule = (id: number) => apiSend<null>("delete", `/orders/schedules/${id}/`);

/* ── Passer une commande : qui commande (secondaire, boutique, pushcart), à quel distributeur, quels produits ── */
export interface Partner { id: number; name: string; nature: string; type: string; commune: string;
  suppliers: { id: number; name: string; nature: string; commune: string }[] }
export interface CatalogLine { id: number; product: string; format: string; stock: number; price: string; thumbnail?: string | null }
export const fetchPartners = () => apiGetRaw<Partner[]>("/orders/partners/");
export const fetchCatalog = (supplier: number) => apiGetRaw<CatalogLine[]>("/orders/catalog/", { supplier });
export const placeOrder = (body: { buyer: number; supplier: number; items: { variant: number; quantity: number }[];
  notes?: string; delivery_date?: string; partial?: boolean }) => apiSend<Order>("post", "/orders/place/", body);
/** Historique : statuts (qui, d'où), écart à la réception, livraison prouvée, facture, paiements, retours. */
export interface HistoryEvent { at: string; kind: "statut" | "ecart" | "livraison" | "facture" | "paiement" | "retour";
  status: string | null; label: string; detail: string; actor: string | null; source: string | null }
export const fetchHistory = (id: number) => apiGetRaw<HistoryEvent[]>(`/orders/${id}/history/`);
export const deleteOrder = (id: number) => apiSend<null>("delete", `/orders/${id}/`);
/** Confie toute la commande à un vendeur-livreur : il la livre en la vendant au client, produit par produit. */
export const assignOrder = (id: number, vendor: number, note = "") => apiSend<Order>("post", `/orders/${id}/assign/`, { vendor, note });
