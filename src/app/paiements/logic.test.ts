// Tests du module Paiements (logique pure) : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FILTERS, compact, endpointFor, methodOf, pageCount, queryFor, recoOf, requestMessage, statusOf,
  toCsv, type Payment } from "./logic.ts";

test("chaque onglet interroge son propre endpoint", () => {
  assert.equal(endpointFor("rapprochement"), "/payments/receivables/");
  assert.equal(endpointFor("paiements"), "/payments/");
  assert.equal(endpointFor("pdv"), "/payments/by-pos/");
});

test("seuls les filtres utiles à l'onglet sont envoyés", () => {
  const f = { ...DEFAULT_FILTERS, search: "  Awa ", reco: "impaye" as const, overdueOnly: true, pos: 12,
    payStatus: "pending" as const, method: "wave" as const };
  assert.deepEqual(queryFor(f, 2, 15), {
    page: "2", page_size: "15", search: "Awa", term_days: "30", period_days: "180", pos: "12", reco: "impaye", overdue_only: "1",
  });
  assert.deepEqual(queryFor({ ...f, tab: "paiements" }, 1, 15), {
    page: "1", page_size: "15", search: "Awa", pos: "12", status: "pending", method: "wave",
  });
  // Le règlement par point de vente ne filtre pas sur un point de vente précis
  assert.equal(queryFor({ ...f, tab: "pdv" }, 1, 15).pos, undefined);
  // « Tout l'historique » : pas de période
  assert.equal(queryFor({ ...DEFAULT_FILTERS, periodDays: null }, 1, 15).period_days, undefined);
});

test("une valeur inconnue du serveur ne fait jamais planter l'écran", () => {
  assert.equal(methodOf("nouveau_moyen").label, "nouveau_moyen");
  assert.equal(statusOf("").label, "—");
  assert.equal(recoOf("inconnu").label, "Impayée");
  assert.equal(methodOf("credit").label, "Crédit boutique");
});

test("montants courts", () => {
  assert.equal(compact(8626980), "8,6 M");
  assert.equal(compact(350000), "350 k");
  assert.equal(compact(1_200_000_000), "1,2 Md");
  assert.equal(compact(-2_500_000), "-2,5 M");
  assert.equal(compact(999), "999");
});

test("nombre de pages", () => {
  assert.equal(pageCount(0, 15), 1);
  assert.equal(pageCount(81, 15), 6);
});

test("message envoyé au point de vente", () => {
  const p = { id: 1, reference: "PAY-1", order: 6, amount: "60000.00", method: "wave", payment_link: "https://pay.wave.com/c/1" } as Payment;
  const msg = requestMessage(p, "Dépôt Adjoua");
  assert.match(msg, /Commande CMD-6/);
  assert.match(msg, /60\s000 FCFA/);
  assert.match(msg, /Lien de paiement : https:\/\/pay\.wave\.com\/c\/1/);
  // MTN MoMo : pas de lien, une consigne
  const momo = requestMessage({ ...p, method: "mtn_momo", payment_link: "Demande envoyée au +225…" } as Payment, "X");
  assert.match(momo, /Demande envoyée/);
  assert.doesNotMatch(momo, /Lien de paiement/);
});

test("export CSV lisible par Excel", () => {
  const csv = toCsv(["Nom", "Note"], [["Chez \"Awa\"", "a;b"]]);
  assert.ok(csv.startsWith("﻿"));
  assert.equal(csv.slice(1), '"Nom";"Note"\n"Chez ""Awa""";"a;b"');
});
