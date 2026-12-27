import test from "node:test";
import assert from "node:assert/strict";
import { turn, legal, day, stop, type State, classify } from "../src/agent.ts";
const now = Date.parse("2026-12-21T06:00Z");
const state = (): State => ({ status: "open", lang: "en", city: "Delhi" });
const send = (s: State, m: string) =>
  turn(s, m, async (code) => code === "110002", now);
test("IST midnight, Sunday exclusion and inclusive day 3", () => {
  assert.equal(day(0, Date.parse("2026-12-21T18:30Z")), "2026-12-22");
  assert.ok(legal(day(3, now), now));
  assert.ok(!legal(day(4, now), now));
  assert.ok(!legal("2026-12-27", Date.parse("2026-12-26T05:00Z")));
});
test("code switch invalidates the morning draft", async () => {
  const s = state();
  await send(s, "kal subah");
  assert.equal(s.draft?.body.slot, "morning");
  await send(s, "शाम को");
  assert.equal(s.lang, "hi");
  assert.equal(s.confirmed, undefined);
  await send(s, "हाँ");
  assert.equal(s.confirmed?.body.slot, "evening");
});
test("PIN rejected, then corrected without retyping", async () => {
  const s = state();
  await send(s, "Flat 1, Test Road, near School, 999999");
  assert.equal(s.tag, "invalid_pin");
  await send(s, "110002");
  await send(s, "yes");
  assert.equal(s.confirmed?.body.line1, "Flat 1, Test Road");
});
test("negation and demands cannot authorize a write", async () => {
  for (const msg of [
    "don't cancel",
    "not tomorrow",
    "give me discount",
    "refund please",
    "maybe",
    "not sure",
    "no",
  ]) {
    const s = state();
    await send(s, "Tomorrow morning");
    await send(s, msg);
    await send(s, "yes");
    assert.equal(s.confirmed, undefined);
  }
});
test("local classifier separates address and payment", () => {
  assert.equal(classify("incorrect building"), "address_update");
  assert.equal(classify("digitally"), "prepaid");
});
test("STOP disambiguation", () => {
  assert.ok(stop("STOP"));
  assert.ok(stop("stop bhejna band karo"));
  assert.ok(!stop("stop wasting my time"));
});
