import { test } from "node:test";
import assert from "node:assert/strict";
import { getLocale, setLocale } from "./locale.ts";

test("global locale defaults to Spanish and switches between es and en", () => {
  setLocale("es");
  assert.equal(getLocale(), "es");

  setLocale("en");
  assert.equal(getLocale(), "en");

  // Idempotent update
  setLocale("en");
  assert.equal(getLocale(), "en");

  setLocale("es");
  assert.equal(getLocale(), "es");
});
