import test from "node:test";
import assert from "node:assert/strict";
import { requireSaved, NOT_SAVED } from "../app/admin/require-saved.ts";

test("update без изменённых строк считается ошибкой", () => {
  assert.equal(requireSaved({ data: [], error: null }).message, NOT_SAVED);
  assert.equal(requireSaved({ data: null, error: null }).message, NOT_SAVED);
});

test("успешная запись и ошибка базы передаются как есть", () => {
  const error = { message: "denied", code: "42501" };
  assert.equal(requireSaved({ data: [{ id: "1" }], error: null }), null);
  assert.equal(requireSaved({ data: null, error }), error);
});
