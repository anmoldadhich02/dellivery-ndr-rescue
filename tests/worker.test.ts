import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.ts";
import { day, legal } from "../src/agent.ts";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("migrations/0001.sql", "utf8"));
function prepare(sql: string) {
  const st = db.prepare(sql);
  let args: any[] = [];
  return {
    bind(...vals: any[]) {
      args = vals;
      return this;
    },
    async run() {
      return { meta: st.run(...args) };
    },
    async first(col?: string) {
      const r = st.get(...args);
      return col ? r?.[col] : r;
    },
    async all() {
      return { results: st.all(...args) };
    },
  };
}
const env: any = {
  MASTER_KEY: crypto.randomUUID(),
  OPS_TOKEN: crypto.randomUUID(),
  EVAL_ENABLED: "true",
  TMS_API_KEY: "",
  DB: {
    prepare,
    batch: async (qs: any[]) => Promise.all(qs.map((q) => q.run())),
  },
};
let fault = false;
const writes = new Map<string, string>(),
  attempts: string[] = [];
globalThis.fetch = async (input: any, init: any) => {
  const u = new URL(input);
  if (u.pathname.endsWith("/ndr")) {
    const awb = u.searchParams.get("awb");
    return Response.json({
      data: [
        {
          awb,
          ndr_id: awb,
          brand: "Test",
          reason_code: "CUSTOMER_NOT_REACHABLE",
          attempt_no: 1,
          customer: { phone: awb },
        },
      ],
    });
  }
  if (init.method === "POST") {
    const id = init.headers["Idempotency-Key"];
    assert.ok(id);
    if (writes.has(id)) assert.equal(init.body, writes.get(id));
    writes.set(id, init.body);
    attempts.push(id);
    if (fault) {
      fault = false;
      throw Error("lost response");
    }
    return Response.json({ ok: true });
  }
  return Response.json({});
};
async function post(path: string, data: object, ops = false) {
  const res = await worker.fetch(
    new Request("https://example.invalid/api/" + path, {
      method: "POST",
      body: JSON.stringify(data),
      headers: ops ? { Authorization: "Bearer " + env.OPS_TOKEN } : {},
    }),
    env,
  );
  assert.equal(res.status, 200);
  return (await res.json()) as any;
}
const start = async (awb: string, key = "tenant-A") =>
  (await post("eval/conversations", { awb, tms_api_key: key })).conversation_id;
const send = (id: string, text: string) =>
  post("eval/conversations/" + id + "/messages", { text });
const state = (id: string) =>
  JSON.parse(
    db.prepare("SELECT state FROM cases WHERE id=?").get(id)!.state as string,
  );
async function advance(id: string) {
  const s = state(id);
  s.due = 1;
  db.prepare("UPDATE cases SET state=?,due=1 WHERE id=?").run(
    JSON.stringify(s),
    id,
  );
  await worker.scheduled({}, env);
}
test("duplicate starts and tenant isolation", async () => {
  const id = await start("A");
  assert.equal(id, await start("A"));
  assert.notEqual(id, await start("A", "tenant-B"));
  assert.ok(!JSON.stringify(state(id)).includes("tenant-A"));
});
test("one reminder even after another scheduler run, then takeover", async () => {
  const id = await start("B");
  await advance(id);
  await worker.scheduled({}, env);
  assert.equal(state(id).messages.length, 2);
  await advance(id);
  assert.equal(state(id).status, "human");
  assert.equal(state(id).messages.length, 2);
});
test("STOP suppresses later turns and scheduled messages", async () => {
  const id = await start("C");
  await send(id, "STOP");
  assert.equal(state(id).status, "opted_out");
  assert.deepEqual((await send(id, "hello")).messages, []);
  await advance(id);
  assert.equal(state(id).messages.length, 3);
});
test("two concurrent confirmations, response lost and subsequent correction", async () => {
  const id = await start("D"),
    n = writes.size,
    idx = attempts.length;
  await send(id, (legal(day(1)) ? day(1) : day(2)) + " morning");
  await send(id, "Actually evening");
  fault = true;
  await Promise.all([send(id, "yes"), send(id, "yes")]);
  assert.equal(writes.size, n + 1);
  assert.equal(attempts[idx], attempts[idx + 1]);
  assert.equal(state(id).confirmed.body.slot, "evening");
  await send(id, "Tomorrow afternoon");
  assert.equal(state(id).status, "urgent");
  assert.equal(writes.size, n + 1);
});
test("takeover blocks consent until a new proposal", async () => {
  const id = await start("E"),
    n = writes.size;
  env.TMS_API_KEY = "tenant-A";
  await send(id, "return it");
  await post("cases/" + id + "/takeover", {}, true);
  await send(id, "yes");
  assert.equal(state(id).status, "human");
  await post("cases/" + id + "/resume", {}, true);
  await send(id, "yes");
  assert.equal(writes.size, n);
  env.TMS_API_KEY = "";
});
test("a persisted intent survives interruption before network I/O", async () => {
  const id = await start("resume-write");
  const s = state(id);
  s.job = crypto.randomUUID();
  s.confirmed = { kind: "prepaid", body: { mode: "prepaid" } };
  s.status = "pending";
  s.due = 1;
  db.prepare("UPDATE cases SET state=?,due=1 WHERE id=?").run(
    JSON.stringify(s),
    id,
  );
  await worker.scheduled({}, env);
  assert.equal(state(id).status, "resolved");
  assert.equal(writes.get(s.job), JSON.stringify(s.confirmed.body));
});
test("operator access denied by default and eval can be disabled", async () => {
  const req = new Request("https://example.invalid/api/cases");
  assert.equal((await worker.fetch(req, env)).status, 401);
  const judge = new Request("https://example.invalid/api/eval/conversations", {
    method: "POST",
    body: "{}",
  });
  assert.equal(
    (await worker.fetch(judge, { ...env, EVAL_ENABLED: "false" })).status,
    401,
  );
});
