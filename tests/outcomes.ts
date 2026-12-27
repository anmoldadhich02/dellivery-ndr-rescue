import fs from "node:fs";
import assert from "node:assert/strict";
import { host } from "../src/tms.ts";
const vars = Object.fromEntries(
  fs
    .readFileSync(".dev.vars", "utf8")
    .trim()
    .split("\n")
    .map((x) => x.split("=")),
);
let key = vars.TMS_API_KEY;
const url = process.argv[2] || "http://localhost:8787";
async function tms(path: string, body?: object) {
  const idem = crypto.randomUUID();
  for (let i = 0; i < 4; i++) {
    const r = await fetch(host + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": idem,
      },
      body: JSON.stringify(body),
    });
    if (r.ok) return await r.json();
    if (r.status < 500) throw Error("TMS " + r.status);
    await new Promise((r) => setTimeout(r, 600));
  }
  throw Error("TMS unavailable");
}
async function post(p: string, data: object) {
  const r = await fetch(url + "/api/eval/conversations" + p, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal(r.status, 200, p ? "reply" : "start");
  return r.json();
}
const cases = [
  ["COD_NOT_READY", "ta", ["ஆன்லைனில் செலுத்தலாமா?", "ஆம், சரி"], "prepaid"],
  ["CUSTOMER_REFUSED", "hi", ["ऑर्डर नहीं चाहिए, वापस भेजें", "हाँ, सही है"], "rto"],
  ["CUSTOMER_NOT_REACHABLE", "en", ["STOP", "hello"], "opt_out"],
  [
    "ADDRESS_ISSUE",
    "en",
    ["Flat 3, Test Lane, near School, 12345"],
    "address_update",
  ],
] as const;
for (const [reason_code, language, turns, kind] of cases) {
  if (process.argv[3] && process.argv[3] !== kind) continue;
  if (kind === "opt_out" || kind === "address_update" || kind === "prepaid") {
    const res = await fetch(host + "sandbox/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "relay-isolated-" + kind }),
    });
    assert.ok(res.ok);
    key = (await res.json()).api_key;
  }
  const fresh = await tms("sandbox/ndr", {
    reason_code,
    language,
    customer_name: "Test",
  });
  const awb = fresh.awb || fresh.data?.awb || fresh.ndr?.awb;
  assert.ok(awb);
  const { conversation_id } = await post("", { awb, tms_api_key: key });
  const path = "/" + conversation_id + "/messages";
  const send = async (text: string) => (await post(path, { text })).messages;
  let replies;
  for (const text of turns) replies = await send(text);
  if (kind === "address_update") {
    assert.match(replies[0].text, /PIN/i);
    for (const code of [
      "560001",
      "400001",
      "110002",
      "500032",
      "600001",
      "122001",
    ]) {
      const check = await tms("pincodes/" + code);
      if (!check.serviceable) continue;
      const confirmation = await send(code);
      assert.ok(confirmation[0].text.includes(code));
      replies = await send("yes");
      break;
    }
  }
  const result = await tms("shipments/" + awb);
  console.log(
    kind,
    result.status,
    result.payment_mode,
    result.opted_out,
    "timeline length",
    result.timeline.length,
  );
  if (kind === "opt_out") {
    assert.equal(result.opted_out, true);
    assert.deepEqual(replies, []);
  }
  if (kind === "prepaid") assert.equal(result.payment_mode, "PREPAID_PENDING");
  if (kind === "rto") assert.match(result.status, /RTO/);
  if (kind === "address_update")
    assert.equal(result.address.line1, "Flat 3, Test Lane");
}
