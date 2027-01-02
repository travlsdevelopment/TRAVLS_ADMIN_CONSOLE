import assert from "node:assert/strict";
import { test } from "node:test";
import { isUnclear, readAnswer } from "./answer.ts";

test("data of the backend is handed on, also when it is nothing", () => {
  assert.deepEqual(readAnswer(200, { success: true, data: { id: "a" }, meta: {} }), { data: { id: "a" } });
  assert.deepEqual(readAnswer(202, { success: true, data: null }), { data: null });
});
test("an error of the backend keeps its code, message, details and request id", () => {
  const error = { code: "VALIDATION_FAILED", message: "Some fields are not valid.", details: { fields: [] } };
  assert.deepEqual(readAnswer(400, { success: false, error, meta: { requestId: "r1" } }), { failure: { ...error, requestId: "r1" } });
});
test("answers in another form become an error with words, and never a crash", () => {
  for (const answer of [undefined, null, "text", [], {}, { error: null }, { error: "x" }, { error: { code: 1, message: null, details: "x" }, meta: null }]) {
    const read = readAnswer(413, answer);
    assert.ok("failure" in read);
    assert.equal(read.failure.code, "HTTP_413");
    assert.equal(read.failure.message, "This is too large to send.");
    assert.equal(read.failure.details, undefined);
  }
});
test("only what may have changed something is unclear", () => {
  const codeOf = (status: number, answer: unknown) => {
    const read = readAnswer(status, answer);
    return "failure" in read ? isUnclear(status, read.failure.code) : undefined;
  };
  assert.equal(codeOf(200, undefined), true);
  assert.equal(codeOf(502, undefined), true);
  assert.equal(codeOf(500, { error: { code: "INTERNAL_ERROR" } }), true);
  assert.equal(codeOf(503, { error: { code: "TENANT_BUSY" } }), false);
  assert.equal(codeOf(422, { error: { code: "LIMIT_REACHED" } }), false);
});
