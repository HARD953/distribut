// Tests du module Commandes (logique pure) : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FILTERS, addToCart, cartSummary, esc, filterCatalog, getOrderPosList, getStockStatus, hasAnyFilter,
  isDistributeurSecondaire, kpisFrom, newOrderError, normalizeNature, pageCount, paginationRange, printableOrder, queryFor,
  searchVariants, setCartQty, statusOf, type NewOrder, type Order, type ProductVariant } from "./logic.ts";

test("seuls les filtres actifs sont envoyés au serveur", () => {
  assert.deepEqual(queryFor(DEFAULT_FILTERS, 1), { page: "1", page_size: "10", ordering: "-date" });
  assert.deepEqual(queryFor({ search: "  cmd-12 ", status: "pending", period: "week", ordering: "total" }, 3, 25),
    { page: "3", page_size: "25", ordering: "total", search: "cmd-12", status: "pending", period: "week" });
  assert.equal(hasAnyFilter(DEFAULT_FILTERS), false);
  assert.equal(hasAnyFilter({ ...DEFAULT_FILTERS, period: "today" }), true);
});

test("pagination", () => {
  assert.deepEqual(paginationRange(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(paginationRange(2, 12), [1, 2, 3, 4, 5, "...", 12]);
  assert.deepEqual(paginationRange(6, 12), [1, "...", 5, 6, 7, "...", 12]);
  assert.deepEqual(paginationRange(11, 12), [1, "...", 8, 9, 10, 11, 12]);
  assert.equal(pageCount(0, 10), 1);
  assert.equal(pageCount(31, 10), 4);
});

test("nature du point de vente, quel que soit le format renvoyé", () => {
  assert.equal(normalizeNature("Distributeur Secondaire"), "distributeur_secondaire");
  assert.equal(normalizeNature({ value: "distributeur-secondaire" }), "distributeur_secondaire");
  assert.equal(normalizeNature(null), "");
  assert.equal(isDistributeurSecondaire({ nature: "distributeur_secondaire" }), true);
  assert.equal(isDistributeurSecondaire({ nature: "pdv" }), false);
});

test("niveau de stock", () => {
  assert.equal(getStockStatus({ current_stock: 0, min_stock: 5 }), "out");
  assert.equal(getStockStatus({ current_stock: 5, min_stock: 5 }), "low");
  assert.equal(getStockStatus({ current_stock: 6, min_stock: 5 }), "in_stock");
});

test("points de vente d'une commande, sans doublon", () => {
  const a = { id: 1, name: "Dépôt A" }, b = { id: 2, name: "Dépôt B" };
  const order = { point_of_sale_details: a, items: [{ product_variant: { point_of_sale_details: b } }, { product_variant: { point_of_sale_details: a } }] } as unknown as Order;
  assert.deepEqual(getOrderPosList(order).map((p) => p.name), ["Dépôt A", "Dépôt B"]);
});

test("panier", () => {
  let cart = addToCart([], 7);
  cart = addToCart(cart, 7, 2);
  cart = addToCart(cart, 8);
  assert.deepEqual(cart, [{ variantId: 7, quantity: 3 }, { variantId: 8, quantity: 1 }]);
  assert.deepEqual(setCartQty(cart, 8, 0), [{ variantId: 7, quantity: 3 }]);
  const s = cartSummary(cart, [{ id: 7, price: "1000" }, { id: 8, price: "250.5" }]);
  assert.equal(s.count, 4);
  assert.equal(s.total, 3250.5);
  assert.deepEqual(s.items[1], { product_variant_id: 8, quantity: 1, price: "250.5" });
});

test("contrôles d'une nouvelle commande", () => {
  const variants = [{ id: 1, price: "100", current_stock: 2, product: { id: 1, name: "Riz" } }] as ProductVariant[];
  const form: NewOrder = { point_of_sale_id: 4, date: "2026-10-01", delivery_date: "", priority: "medium", notes: "",
    items: [{ product_variant_id: 1, quantity: 3, price: "100" }] };
  assert.equal(newOrderError({ ...form, point_of_sale_id: null }, variants), "Veuillez sélectionner un point de vente.");
  assert.equal(newOrderError({ ...form, items: [] }, variants), "Veuillez ajouter au moins un article.");
  assert.equal(newOrderError(form, variants), "Stock insuffisant pour Riz.");
  assert.equal(newOrderError({ ...form, items: [{ ...form.items[0], quantity: 2 }] }, variants), null);
});

test("recherche et filtres du catalogue", () => {
  const variants = [
    { id: 1, price: "1", product: { id: 1, name: "Riz parfumé" }, format: { id: 1, name: "25 kg" }, current_stock: 0, point_of_sale_details: { id: 9, name: "Dépôt Yop" } },
    { id: 2, price: "1", product: { id: 2, name: "Huile" }, format: { id: 2, name: "1 L" }, current_stock: 10, point_of_sale: 3 },
  ] as ProductVariant[];
  assert.deepEqual(searchVariants(variants, "yop").map((v) => v.id), [1]);
  assert.deepEqual(searchVariants(variants, "", 1).map((v) => v.id), [1]);
  assert.deepEqual(filterCatalog(variants, "", "out", "all").map((v) => v.id), [1]);
  assert.deepEqual(filterCatalog(variants, "", "all", 3).map((v) => v.id), [2]);
  assert.deepEqual(filterCatalog(variants, "25 KG", "all", "all").map((v) => v.id), [1]);
});

test("indicateurs mis en forme", () => {
  const k = kpisFrom({ total: 8, month: 3, pending: 2, stale_pending: 1, delivered: 4, revenue: "125000.00" });
  assert.equal(k.total.sub, "3 ce mois-ci");
  assert.equal(k.pending.sub, "1 depuis plus de 7 jours");
  assert.equal(k.delivered.sub, "50 % des commandes");
  assert.match(String(k.revenue.value), /125\s000 FCFA/);
  assert.equal(kpisFrom({ total: 0, month: 0, pending: 0, stale_pending: 0, delivered: 0, revenue: 0 }).delivered.sub, undefined);
});

test("bon imprimable échappé et statut inconnu toléré", () => {
  assert.equal(esc('<b a="1">'), "&lt;b a=&quot;1&quot;&gt;");
  const html = printableOrder({ id: 5, status: "pending", total: "10", date: "2026-10-01", priority: "low",
    point_of_sale_details: { id: 1, name: "<script>" }, items: [] } as Order);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(statusOf("archivée").label, "archivée");
});
