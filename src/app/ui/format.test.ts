// Tests du formatage commun : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { daysAgo, fmtCFA, fmtDate, pct } from "./format.ts";

test("montants en FCFA, arrondis, jamais « XOF »", () => {
  assert.match(fmtCFA(2630180), /^2\s630\s180 FCFA$/);
  assert.match(fmtCFA("1500.6"), /^1\s501 FCFA$/);
  assert.equal(fmtCFA(null), "0 FCFA");
  assert.doesNotMatch(fmtCFA(10), /XOF/);
});

test("dates et pourcentages", () => {
  assert.equal(fmtDate(null), "—");
  assert.equal(fmtDate("2026-10-21"), "21/10/2026");
  assert.equal(pct(undefined), "—");
  assert.equal(pct(12), "12 %");
  assert.equal(daysAgo(null), "jamais");
  assert.equal(daysAgo(new Date().toISOString()), "aujourd'hui");
});
