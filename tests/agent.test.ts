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

test("greeting is safe and requests for an operator transfer ownership", async () => {
  const s = state();
  await send(s, "Hello there");
  assert.equal(s.status, "open");
  await send(s, "human please");
  assert.equal(s.status, "human");
});
test("address can arrive across multiple turns", async () => {
  const s = state();
  await send(s, "Flat 31, Garden Lane");
  await send(s, "near Hospital");
  await send(s, "PIN 110002");
  assert.deepEqual(s.draft?.body, {
    line1: "Flat 31, Garden Lane",
    landmark: "Hospital",
    city: "Delhi",
    pincode: "110002",
  });
});
test("brand policy restricts actions but cannot block STOP", async () => {
  const s = state();
  s.brandPolicy = { actions: ["address_update"] };
  await send(s, "pay online");
  assert.equal(s.status, "human");
  assert.equal(s.draft, undefined);
  await send(s, "Please stop messaging me");
  assert.equal(s.confirmed?.kind, "opt_out");
});
test("ambiguous slots never produce a write", async () => {
  for (const t of [
    "tomorrow morning or evening",
    "tomorrow morning and evening",
    "I can't do tomorrow morning",
    "today or tomorrow morning",
  ]) {
    const s = state();
    await send(s, t);
    await send(s, "yes");
    assert.equal(s.confirmed, undefined);
  }
});
test("repeated denial asks for return confirmation", async () => {
  const s = state();
  await send(s, "I never ordered this");
  assert.equal(s.draft, undefined);
  await send(s, "I did not order this");
  assert.equal(s.draft?.kind, "rto");
  assert.equal(s.confirmed, undefined);
});
test("a Hindi correction preserves the date but requires fresh consent", async () => {
  const s = state();
  await send(s, "kal subah");
  await send(s, "नहीं, शाम को");
  assert.equal(s.draft?.body.date, "2026-12-22");
  assert.equal(s.draft?.body.slot, "evening");
  assert.equal(s.confirmed, undefined);
  await send(s, "हाँ");
  assert.equal(s.confirmed?.kind, "reattempt");
});
