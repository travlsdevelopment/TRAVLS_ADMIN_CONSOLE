import assert from "node:assert/strict";
import { test } from "node:test";
import { feeFor, formatMinor, fromCents, priceFor, toBps, toCents } from "./money.ts";

test("amounts above 2^53 stay exact", () => {
  assert.equal(formatMinor("9007199254740993"), "$90,071,992,547,409.93");
  assert.equal(formatMinor("-9007199254740993"), "−$90,071,992,547,409.93");
  assert.equal(toCents("90,071,992,547,409.93"), "9007199254740993");
});
test("coins have 18 decimals", () => {
  assert.equal(formatMinor("1500000000000000000", "USDT-TRON"), "1.50 USDT-TRON");
  assert.equal(formatMinor("1", "USDT-TRON"), "0.000000000000000001 USDT-TRON");
});
test("small amounts and fields", () => {
  assert.equal(formatMinor("5"), "$0.05");
  assert.equal(fromCents("5"), "0.05");
  assert.equal(toCents("12.5"), "1250");
  for (const wrong of ["", "1,2", "1.234", "-1", "abc", "1e3"]) assert.equal(toCents(wrong), undefined);
});
test("percentages", () => {
  assert.equal(toBps("1.5"), 150);
  assert.equal(toBps("100"), 10_000);
  assert.equal(toBps("100.01"), undefined);
});
test("fees are rounded like in the backend", () => {
  const rule = { operation: "CARD_TOPUP", currency: "USD", fixedMinor: "100", percentBps: 150, minMinor: null, maxMinor: null };
  assert.equal(feeFor(rule, 10_000n), 250n);
  // 0.5 cents up; half of an odd fee down.
  assert.equal(feeFor({ ...rule, fixedMinor: "0", percentBps: 50 }, 100n), 1n);
  assert.equal(feeFor({ ...rule, maxMinor: "120" }, 10_000n), 220n);
});
test("the price of the partner is rounded up", () => {
  assert.equal(priceFor("25", 0, 10_000n), 25n);
  assert.equal(priceFor("0", 150, 10_000n), 150n);
  assert.equal(priceFor("10", 1, 1n), 11n);
});
