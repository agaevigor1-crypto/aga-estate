import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTelegramPhone } from "../app/lib/telegram-phone.ts";

test("normalizes Uzbek and international phone numbers", () => {
  assert.equal(normalizeTelegramPhone("90 123 45 67"), "+998901234567");
  assert.equal(normalizeTelegramPhone("998901234567"), "+998901234567");
  assert.equal(normalizeTelegramPhone(" +44 (20) 7946 0958 "), "+442079460958");
  for (const input of ["", "+00012345678", "90abc1234567", "123", "+1234567890123456", "++998901234567"]) {
    assert.equal(normalizeTelegramPhone(input), null);
  }
});
