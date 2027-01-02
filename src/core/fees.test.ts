import assert from "node:assert/strict";
import { test } from "node:test";
import { changedFees, feeOf, feesToSave, onlyRemoved } from "./fees.ts";
import type { FeeRule } from "./money.ts";

const fee = (fixedMinor: string, productId?: string, operation = "CARD_ISSUE"): FeeRule => ({ operation, ...(productId && { productId }), currency: "USD", fixedMinor, percentBps: 0, minMinor: null, maxMinor: null });
const all = fee("500");

test("the own fee of a card wins over the one for any other card", () => {
  const fees = [all, fee("900", "a")];
  assert.equal(feeOf(fees, { operation: "CARD_ISSUE", productId: "a" })?.fixedMinor, "900");
  assert.equal(feeOf(fees, { operation: "CARD_ISSUE", productId: "b" })?.fixedMinor, "500");
  assert.equal(feeOf([fee("900", "a")], { operation: "CARD_ISSUE", productId: "b" }), undefined);
});
test("a card gets an own fee only when it needs one", () => {
  const cards = ["a", "b"];
  assert.deepEqual(feesToSave([all], [fee("500", "a"), fee("500", "b"), all], cards), [all]);
  assert.deepEqual(feesToSave([all], [fee("900", "a"), fee("500", "b"), all], cards), [fee("900", "a"), all]);
  // A new fee for any other card leaves both cards as they were shown.
  assert.deepEqual(feesToSave([all], [fee("500", "a"), fee("500", "b"), fee("700")], cards), [fee("500", "a"), fee("500", "b"), fee("700")]);
  assert.deepEqual(feesToSave([all], [fee("500", "a")], cards), [fee("500", "a")]);
});
test("a card that is not on the screen keeps its fee", () => {
  assert.deepEqual(feesToSave([all, fee("900", "gone")], [all], ["a"]), [all, fee("900", "gone")]);
});
test("losing the own fee is a new price while there is one for any other card", () => {
  const own = fee("900", "a");
  assert.equal(onlyRemoved([all, own], [own]), true);
  assert.equal(onlyRemoved([all, own], []), true);
  assert.equal(onlyRemoved([all, own], [all]), false);
  assert.equal(onlyRemoved([all], [all, own]), false);
});
test("changes show the fee that counts", () => {
  const changes = (from: FeeRule[], to: FeeRule[]) => changedFees(from, to).map((c) => [c.productId, c.before?.fixedMinor, c.after?.fixedMinor]);
  assert.deepEqual(changes([all], [all, fee("900", "a")]), [["a", "500", "900"]]);
  assert.deepEqual(changes([all, fee("900", "a")], [all]), [["a", "900", "500"]]);
  assert.deepEqual(changes([all], [fee("500", "a"), fee("700")]), [[undefined, "500", "700"]]);
  assert.deepEqual(changes([all], [fee("500", "a")]), [[undefined, "500", undefined]]);
});
