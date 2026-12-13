// Tests du module Distributeurs (logique pure) : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { CSV_HEAD, DEFAULT_FILTERS, badgeFromScore, buildPointFD, calcDigitalisation, chipsFor, csvRow, emptyForm,
  filterParams, isValidCoord, queryFor, toCsv, validatePoint, type PointOfSale } from "./logic.ts";

test("seuls les filtres actifs partent au serveur, sous leurs noms d'API", () => {
  assert.deepEqual(filterParams(DEFAULT_FILTERS), { sort: "recent" });
  const f = { ...DEFAULT_FILTERS, search: " awa ", nature: "pdv" as const, district: "ABIDJAN", brander: "non_brander",
    operator: "wave" as const, digitMin: 50, quality: "photos" as const, regFrom: "2026-01-01", creTo: "2026-10-01", sort: "score" as const };
  assert.deepEqual(queryFor(f, 2, 20), {
    sort: "score", search: "awa", nature: "pdv", district: "ABIDJAN", operator: "wave", quality: "photos",
    branding: "false", digit_min: "50", reg_from: "2026-01-01", cre_to: "2026-10-01", page: "2", page_size: "20",
  });
  assert.equal(filterParams({ ...DEFAULT_FILTERS, brander: "brander" }).branding, "true");
});

test("pastilles des filtres actifs et leur remise à zéro", () => {
  const chips = chipsFor({ ...DEFAULT_FILTERS, district: "ABIDJAN", status: "actif", regTo: "2026-02-01" });
  assert.deepEqual(chips.map((c) => c.label), ["Statut : Actif", "District : ABIDJAN", "Inscription … → 2026-02-01"]);
  // Retirer le district retire aussi la commune
  assert.deepEqual(chips[1].clear, { district: "all", commune: "all" });
  assert.deepEqual(chipsFor(DEFAULT_FILTERS), []);
});

test("digitalisation, coordonnées et badge de score", () => {
  assert.equal(calcDigitalisation({ orange: true, wave: true }), 50);
  assert.equal(isValidCoord("5.3"), true);
  assert.equal(isValidCoord(0), false);
  assert.equal(isValidCoord(""), false);
  assert.equal(badgeFromScore(90).label, "Premium stratégique");
  assert.equal(badgeFromScore(10).label, "Standard");
});

test("contrôles du formulaire", () => {
  const errs = validatePoint({ ...emptyForm(), brander: true, latitude: 120 });
  assert.ok(errs.includes("Le nom est obligatoire."));
  assert.ok(errs.includes("Indiquez la marque du distributeur brandé."));
  assert.ok(errs.includes("La latitude doit être comprise entre -90 et 90."));
  const ok = { ...emptyForm(), name: "B", owner: "O", phone: "07", email: "a@b.ci", address: "A", district: "D", commune: "C" };
  assert.deepEqual(validatePoint(ok), []);
});

test("données envoyées : champs vides omis à la création, digitalisation calculée", () => {
  const fd = buildPointFD({ ...emptyForm(), name: "B", orange: true, mtn: true, latitude: "5.3", longitude: "" }, false, null, null);
  assert.equal(fd.get("name"), "B");
  assert.equal(fd.get("owner"), null);
  assert.equal(fd.get("digitalisation"), "50");
  assert.equal(fd.get("latitude"), "5.3");
  assert.equal(fd.get("longitude"), null);
  assert.equal(fd.get("marque_brander"), "");
});

test("export CSV", () => {
  const p = { name: 'Chez "Awa"', type: "boutique", nature: "pdv", status: "actif", orange: true, nb_concurrents: "aucun",
    classe_quartier: "mixte" } as PointOfSale;
  const row = csvRow(p);
  assert.equal(row.length, CSV_HEAD.length);
  assert.equal(row[5], "Boutique");
  assert.equal(row[24], "Aucun");
  assert.ok(toCsv(["Nom"], [[p.name]]).endsWith('"Chez ""Awa"""'));
});
