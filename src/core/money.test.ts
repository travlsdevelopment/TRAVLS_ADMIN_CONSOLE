import assert from "node:assert/strict";
import { test } from "node:test";
import { feeFor, formatMinor, fromCents, toBps, toCents } from "./money.ts";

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
  const rule = { operation: "CARD_TOPUP", currency: "USD", fixedMinor: "100", percentBps: 150, minMinor: null, maxMinor: null, partnerShareBps: 5_000 };
  assert.deepEqual(feeFor(rule, 10_000n), { fee: 250n, partner: 125n });
  // 0.5 cents up; half of an odd fee down.
  assert.deepEqual(feeFor({ ...rule, fixedMinor: "0", percentBps: 50 }, 100n), { fee: 1n, partner: 0n });
  assert.deepEqual(feeFor({ ...rule, maxMinor: "120" }, 10_000n), { fee: 220n, partner: 110n });
});
