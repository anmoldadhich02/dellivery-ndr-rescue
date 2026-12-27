import fs from "node:fs";
import assert from "node:assert/strict";
import { day, legal } from "../src/agent.ts";
import { host } from "../src/tms.ts";
const vars = Object.fromEntries(
  fs
    .readFileSync(".dev.vars", "utf8")
    .trim()
    .split("\n")
    .map((x) => x.split("=")),
);
let key = vars.TMS_API_KEY;
const isolated = process.argv.includes("--isolated");
if (isolated) {
  const tenant = await fetch(host + "sandbox/tenants", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "relay-retry-test" }),
  });
  assert.ok(tenant.ok);
  key = (await tenant.json()).api_key;
}
const url = process.argv[2]?.startsWith("http")
  ? process.argv[2]
  : "http://localhost:8787";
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
const fresh = await tms("sandbox/ndr", {
  reason_code: "CUSTOMER_NOT_REACHABLE",
  language: "en",
  customer_name: "Test",
});
const awb = fresh.awb || fresh.data?.awb || fresh.ndr?.awb;
if (!awb) throw Error("NDR keys " + Object.keys(fresh));
const start = await post("", { awb, tms_api_key: key });
assert.ok(start.messages[0].text);
const path = "/" + start.conversation_id + "/messages";
const slot = legal(day(1)) ? day(1) : day(2);
const send = async (text: string) =>
  (await post(path, { text })).messages[0]?.text;
assert.match(await send(slot + " morning"), /morning/);
assert.match(await send("Actually evening"), /evening/);
const before = await tms("shipments/" + awb);
console.log("confirmation", await send("yes"));
const result = await tms("shipments/" + awb);
console.log(
  "remote",
  result.status,
  result.next_attempt?.slot,
  "events added",
  result.timeline.length - before.timeline.length,
);
assert.equal(result.next_attempt.slot, "evening");
assert.equal(result.next_attempt.date, slot);
assert.equal(result.timeline.length - before.timeline.length, 1);
if (!isolated) {
  const rows = await (
    await fetch(url + "/api/cases", {
      headers: { Authorization: "Bearer " + vars.OPS_TOKEN },
    })
  ).json();
  console.log(
    rows.find((c: any) => c.awb === awb)?.events.map((m: any) => m.text),
  );
}
