// Commandes : types, libellés et fonctions pures (sans React, testées par `npm test`).
// La liste, les filtres, le tri et les indicateurs sont calculés par le serveur (/orders/?page=, /orders/overview/).
import { C, P } from "../ui/palette.ts";
import { fmtCFA } from "../ui/format.ts";

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
export type Priority = "low" | "medium" | "high";
export type StockStatus = "out" | "low" | "in_stock";
export type Period = "all" | "today" | "week" | "month";
export type Ordering = "-date" | "date" | "-total" | "total";

export interface UserRole { id: number; name: string; createcommande: boolean; vuecommande: boolean }
export interface UserProfile {
  id: number; username?: string; email?: string; first_name?: string; last_name?: string;
  profile?: { phone?: string; location?: string; role?: UserRole; status?: string; avatar?: string | null; points_of_sale?: string[] };
}
export interface PointOfSale {
  id: number; name: string; owner?: string; phone?: string; email?: string; address?: string; status?: string; avatar?: string;
  nature?: string;
}
export interface Product { id: number; name: string; sku?: string; status?: string }
export interface ProductFormat { id: number; name?: string; description?: string }
export interface ProductVariant {
  id: number; product?: Product; format?: ProductFormat; current_stock?: number; thumbnail?: string | null;
  min_stock?: number; max_stock?: number; price: string; barcode?: string; image?: string;
  point_of_sale?: number; point_of_sale_details?: PointOfSale;
}
export interface OrderItem {
  id: number; product_variant?: ProductVariant; product_name?: string; name?: string; thumbnail?: string | null;
  quantity: number; price: string; total: string; quantity_affecte: string;
  quantity_received?: number | null;
  /** Reliquat : quantité encore due au client */
  quantity_backorder?: number;
  /** Lots d'où sont partis les produits (premier périmé, premier sorti) */
  lots?: { lot: string; expiry_date: string; quantity: number }[];
}
export interface Order {
  id: number; point_of_sale?: number; point_of_sale_details?: PointOfSale;
  // Acheteur : distributeur secondaire, boutique ou pushcart qui a passé la commande
  buyer_pos?: number | null; buyer_pos_details?: { id: number; name: string; commune: string } | null;
  status: OrderStatus; total: string; date: string; delivery_date?: string;
  priority: Priority; notes?: string; created_at?: string; updated_at?: string; items: OrderItem[];
  kind?: "commande" | "dotation"; kind_label?: string;
  approval_status?: "" | "a_valider" | "validee" | "refusee"; approval_status_label?: string; approval_note?: string;
  cancel_reason?: string; backorder_of?: number | null; backorder_units?: number; backorders?: number[];
  /** Vendeur-livreur à qui la commande est confiée (il la livre en la vendant) */
  assigned_vendor?: { id: number; name: string } | null;
}
export interface NewOrderItem { product_variant_id: number; quantity: number; price: string }
export interface NewOrder {
  point_of_sale_id: number | null; date: string; delivery_date: string;
  priority: Priority; notes: string; items: NewOrderItem[];
}
export interface MobileVendor { id: number; full_name: string; phone?: string; email?: string; status?: string;
  /** Dépôt principal et distributeurs liés : les commandes de ces distributeurs peuvent lui être confiées */
  distributor_ids?: number[] }
export interface CartLine { variantId: number; quantity: number }
export interface Page<T> { count: number; page: number; page_size: number; results: T[] }
export interface Overview { total: number; month: number; pending: number; stale_pending: number; delivered: number; revenue: number | string;
  to_approve?: number; backorders?: number; cancel_reasons?: { reason: string; count: number }[] }

export const ORDERS_PER_PAGE = 10;

export const STATUS_CONFIG: Record<OrderStatus, { label: string; bg: string; fg: string; dot: string }> = {
  pending: { label: "En attente", bg: C.amberBg, fg: C.amberTx, dot: P.orange },
  confirmed: { label: "Confirmée", bg: "#DDEBFA", fg: "#0A4A80", dot: P.blue },
  shipped: { label: "Expédiée", bg: "#EADFFB", fg: "#4B2A94", dot: P.purple },
  delivered: { label: "Livrée", bg: C.greenBg, fg: C.greenTx, dot: P.green },
  cancelled: { label: "Annulée", bg: C.redBg, fg: C.redTx, dot: P.red },
};
export const PRIORITY_CONFIG: Record<Priority, { label: string; bg: string; fg: string; dot: string }> = {
  high: { label: "Haute", bg: C.redBg, fg: C.redTx, dot: P.red },
  medium: { label: "Moyenne", bg: C.amberBg, fg: C.amberTx, dot: P.orange },
  low: { label: "Basse", bg: C.greenBg, fg: C.greenTx, dot: P.green },
};
export const STOCK_STATUS_CONFIG: Record<StockStatus, { label: string; bg: string; fg: string; dot: string }> = {
  out: { label: "Rupture", bg: C.redBg, fg: C.redTx, dot: P.red },
  low: { label: "Stock faible", bg: C.amberBg, fg: C.amberTx, dot: P.orange },
  in_stock: { label: "En stock", bg: C.greenBg, fg: C.greenTx, dot: P.green },
};

// Repli pour une valeur que le serveur connaîtrait mais pas encore l'écran : l'écran ne doit jamais planter.
export const statusOf = (s: string) => STATUS_CONFIG[s as OrderStatus] ?? { label: s || "—", bg: C.greyBg, fg: C.greyTx, dot: C.grey };
export const priorityOf = (p: string) => PRIORITY_CONFIG[p as Priority] ?? PRIORITY_CONFIG.medium;

export const formatCurrency = (amount: string | number | null | undefined) => fmtCFA(parseFloat(String(amount ?? 0)) || 0);
export const formatDate = (dateStr?: string) => (dateStr ? new Date(dateStr).toLocaleDateString("fr-FR") : "Non spécifiée");

/** Échappe le HTML injecté dans la fenêtre d'impression (noms de produits / PDV). */
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c]);

/**
 * Seuls les points de vente de nature « distributeur_secondaire » sont des destinations de commande.
 * La valeur est normalisée : libellé humain, espaces, casse, ou objet de choix {value / code / slug / label}.
 */
export const DISTRIBUTEUR_SECONDAIRE = "distributeur_secondaire";
export const normalizeNature = (raw: unknown): string => {
  if (raw == null) return "";
  const o = raw as Record<string, unknown>;
  const value = typeof raw === "string" ? raw : (o.value ?? o.code ?? o.slug ?? o.label ?? o.name ?? "");
  return String(value).trim().toLowerCase().replace(/[\s-]+/g, "_");
};
export const isDistributeurSecondaire = (pos?: Partial<PointOfSale> | null) => normalizeNature(pos?.nature) === DISTRIBUTEUR_SECONDAIRE;

/** Listes DRF paginées ({results}) ou brutes : on gère les deux formats. */
export const extractList = <T,>(json: unknown): T[] => {
  if (Array.isArray(json)) return json as T[];
  const r = (json as { results?: unknown })?.results;
  return Array.isArray(r) ? (r as T[]) : [];
};

export const getStockStatus = (v: Pick<ProductVariant, "current_stock" | "min_stock">): StockStatus => {
  const stock = v.current_stock || 0;
  const min = v.min_stock || 0;
  if (stock <= 0) return "out";
  if (stock <= min) return "low";
  return "in_stock";
};

/** Point(s) de vente impliqué(s) dans une commande, sans doublon : celui de la commande puis ceux des articles. */
export const getOrderPosList = (order: Pick<Order, "point_of_sale_details" | "items">): PointOfSale[] => {
  const map = new Map<number, PointOfSale>();
  if (order.point_of_sale_details) map.set(order.point_of_sale_details.id, order.point_of_sale_details);
  order.items.forEach((item) => {
    const pos = item.product_variant?.point_of_sale_details;
    if (pos) map.set(pos.id, pos);
  });
  return Array.from(map.values());
};

/** Fenêtre de numéros de page : 1 … 4 5 6 … 12. */
export const paginationRange = (current: number, total: number): (number | string)[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "...", total];
  if (current >= total - 3) return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "...", current - 1, current, current + 1, "...", total];
};
export const pageCount = (count: number, size: number) => Math.max(1, Math.ceil(count / size));

/* ─── Filtres de la liste (envoyés au serveur) ─── */
export interface Filters { search: string; status: "all" | OrderStatus; period: Period; ordering: Ordering }
export const DEFAULT_FILTERS: Filters = { search: "", status: "all", period: "all", ordering: "-date" };
export const hasAnyFilter = (f: Filters) => f.search !== "" || f.status !== "all" || f.period !== "all";

export function queryFor(f: Filters, page: number, pageSize = ORDERS_PER_PAGE): Record<string, string> {
  const q: Record<string, string> = { page: String(page), page_size: String(pageSize), ordering: f.ordering };
  const search = f.search.trim();
  if (search) q.search = search;
  if (f.status !== "all") q.status = f.status;
  if (f.period !== "all") q.period = f.period;
  return q;
}

/* ─── Indicateurs (calculés par le serveur, mis en forme ici) ─── */
export function kpisFrom(o: Overview) {
  const deliveredShare = o.total ? `${Math.round((o.delivered / o.total) * 100)} % des commandes` : undefined;
  return {
    total: { value: o.total, sub: `${o.month} ce mois-ci` },
    pending: { value: o.pending, sub: o.stale_pending > 0 ? `${o.stale_pending} depuis plus de 7 jours` : "Aucune en attente prolongée" },
    delivered: { value: o.delivered, sub: deliveredShare },
    revenue: { value: formatCurrency(o.revenue), sub: "Hors commandes annulées" },
  };
}

/* ─── Panier ─── */
export function addToCart(cart: CartLine[], variantId: number, qty = 1): CartLine[] {
  const idx = cart.findIndex((i) => i.variantId === variantId);
  if (idx < 0) return [...cart, { variantId, quantity: qty }];
  const next = [...cart];
  next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
  return next;
}
export const setCartQty = (cart: CartLine[], variantId: number, qty: number): CartLine[] =>
  qty <= 0 ? cart.filter((i) => i.variantId !== variantId) : cart.map((i) => (i.variantId === variantId ? { ...i, quantity: qty } : i));
export function cartSummary(cart: CartLine[], variants: Pick<ProductVariant, "id" | "price">[]) {
  const priceOf = (id: number) => variants.find((v) => v.id === id)?.price;
  return {
    count: cart.reduce((s, i) => s + i.quantity, 0),
    total: cart.reduce((s, i) => s + parseFloat(priceOf(i.variantId) || "0") * i.quantity, 0),
    items: cart.map((i): NewOrderItem => ({ product_variant_id: i.variantId, quantity: i.quantity, price: priceOf(i.variantId) ?? "0" })),
  };
}
export const itemsTotal = (items: Pick<NewOrderItem, "price" | "quantity">[]) =>
  items.reduce((sum, it) => sum + (parseFloat(it.price) || 0) * it.quantity, 0);

/** Contrôles avant l'envoi d'une nouvelle commande ; null si tout est bon. */
export function newOrderError(form: NewOrder, variants: ProductVariant[]): string | null {
  if (!form.point_of_sale_id) return "Veuillez sélectionner un point de vente.";
  if (form.items.length === 0) return "Veuillez ajouter au moins un article.";
  for (const item of form.items) {
    const variant = variants.find((v) => v.id === item.product_variant_id);
    if (!variant) return "Variante de produit invalide.";
    if ((variant.current_stock || 0) < item.quantity) return `Stock insuffisant pour ${variant.product?.name || "ce produit"}.`;
  }
  return null;
}

/** Recherche dans le sélecteur de produits (nom, format, point de vente), 40 résultats au plus. */
export function searchVariants(variants: ProductVariant[], query: string, max = 40) {
  const q = query.trim().toLowerCase();
  const pool = !q ? variants : variants.filter((v) =>
    (v.product?.name || "").toLowerCase().includes(q) ||
    (v.format?.name || "").toLowerCase().includes(q) ||
    (v.point_of_sale_details?.name || "").toLowerCase().includes(q));
  return pool.slice(0, max);
}

/** Filtres du catalogue (recherche, niveau de stock, point de vente d'origine). */
export function filterCatalog(variants: ProductVariant[], search: string, stock: "all" | StockStatus, pos: "all" | number) {
  const q = search.trim().toLowerCase();
  return variants.filter((v) => {
    const matchesSearch = !q || (v.product?.name || "").toLowerCase().includes(q) || (v.format?.name || "").toLowerCase().includes(q);
    const matchesStock = stock === "all" || getStockStatus(v) === stock;
    const matchesPos = pos === "all" || v.point_of_sale_details?.id === pos || v.point_of_sale === pos;
    return matchesSearch && matchesStock && matchesPos;
  });
}

/** Bon de commande imprimable (HTML échappé). */
export function printableOrder(order: Order): string {
  const posList = getOrderPosList(order);
  return `<!DOCTYPE html><html><head><title>Commande #${order.id}</title>
      <style>body{font-family:system-ui,sans-serif;padding:24px;color:#0A1E2E}
      table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid var(--lf-line,#C0D4E6);padding:9px;text-align:left;font-size:13px}
      th{background:var(--lf-banner,#0D4E7A);color:#FFFFFF}</style></head><body>
      <h1 style="color:var(--lf-blue-d,#0D6FAB);margin:0 0 8px">Commande CMD-${order.id}</h1>
      <p>Point(s) de vente : ${esc(posList.map((p) => p.name).join(", ") || "—")}</p>
      <p>Date : ${esc(formatDate(order.date))} | Livraison : ${esc(formatDate(order.delivery_date))}</p>
      <table><thead><tr><th>Produit</th><th>Point de vente</th><th>Qté</th><th>Prix</th><th>Total</th></tr></thead><tbody>
      ${order.items.map((i) => `<tr><td>${esc(i.product_name || i.product_variant?.product?.name || "—")}</td><td>${esc(i.product_variant?.point_of_sale_details?.name || "—")}</td><td>${esc(i.quantity)}</td><td>${esc(formatCurrency(i.price))}</td><td>${esc(formatCurrency(i.total))}</td></tr>`).join("")}
      </tbody><tfoot><tr><td colspan="4"><strong>Total</strong></td><td><strong>${esc(formatCurrency(order.total))}</strong></td></tr></tfoot></table>
      <script>window.onload=()=>window.print()</script></body></html>`;
}
