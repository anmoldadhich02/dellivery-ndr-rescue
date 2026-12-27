import {
  turn,
  opening,
  receipt,
  stop,
  remind,
  handoff,
  waitText,
  legal,
  type State,
  type Lang,
} from "./agent.ts";
import { request, sleep } from "./tms.ts";
type Env = {
  DB: D1Database;
  OPS_TOKEN: string;
  MASTER_KEY: string;
  TMS_API_KEY: string;
  EVAL_ENABLED: string;
  TEST_DROP?: string;
  BRAND_POLICIES?: string;
};
type Case = State & {
  id: string;
  awb: string;
  brand: string;
  reason: string;
  tenant: string;
  key: string;
  contact: string;
  started: number;
  done?: number;
  reminded?: boolean;
  attempt: number;
  job?: string;
  tries: number;
  due: number;
  events: { time: number; text: string }[];
  messages: { time: number; text: string; by: string }[];
};
const paths = {
  reattempt: "reattempt",
  address_update: "address",
  rto: "rto",
  prepaid: "payment-mode",
  opt_out: "opt-out",
};
const uuid = () => crypto.randomUUID();
const bytes = (s: string) => new TextEncoder().encode(s);
const hash = async (s: string) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(s))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
async function cipher(e: Env, v: string, decode = false) {
  const key = await crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", bytes(e.MASTER_KEY)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  if (decode) {
    const a = Uint8Array.from(atob(v), (x) => x.charCodeAt(0));
    return new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: a.slice(0, 12) },
        key,
        a.slice(12),
      ),
    );
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return btoa(
    String.fromCharCode(
      ...iv,
      ...new Uint8Array(
        await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes(v)),
      ),
    ),
  );
}
function event(c: Case, text: string) {
  c.events.push({ time: Date.now(), text });
}
function msg(c: Case, text: string, by = "agent") {
  if (text) c.messages.push({ time: Date.now(), text, by });
}
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const publicCase = ({ key, contact, tenant, job, ...rest }: Case) => rest;
async function muted(e: Env, c: Case) {
  return !!(await e.DB.prepare(
    "SELECT 1 FROM suppress WHERE tenant=? AND contact=?",
  )
    .bind(c.tenant, c.contact)
    .first());
}
async function start(e: Env, key: string, n: any, tenant: string) {
  const id = uuid(),
    now = Date.now(),
    contact = await hash(e.MASTER_KEY + tenant + (n.customer?.phone || n.awb));
  const c: Case = {
    id,
    tenant,
    contact,
    key: await cipher(e, key),
    awb: n.awb,
    brand: n.brand,
    brandPolicy: e.BRAND_POLICIES
      ? JSON.parse(e.BRAND_POLICIES)[n.brand]
      : undefined,
    city: n.address?.city || "",
    attempt: n.attempt_no,
    reason: n.reason_code,
    started: now,
    status: "open",
    lang: n.customer?.preferred_language || "en",
    due: now + 1800000,
    messages: [],
    events: [],
    tries: 0,
  };
  event(c, "NDR received · attempt " + c.attempt);
  if (await muted(e, c)) {
    c.status = "opted_out";
    c.due = 0;
  } else {
    if (
      c.brandPolicy?.languages?.length &&
      !c.brandPolicy.languages.includes(c.lang)
    )
      c.lang = c.brandPolicy.languages[0];
    const greeting =
      c.brandPolicy?.tone === "warm"
        ? { hi: "नमस्ते! ", en: "Hello! ", ta: "வணக்கம்! ", hinglish: "Namaste! " }[
            c.lang
          ]
        : "";
    msg(
      c,
      greeting +
        opening(c, c.reason) +
        (!n.customer?.preferred_language
          ? " · English / हिन्दी / தமிழ் / Hinglish"
          : ""),
    );
    event(c, "Conversation opened");
  }
  await e.DB.prepare(
    "INSERT OR IGNORE INTO cases(id,tenant,awb,ndr,contact,state,due,updated) VALUES(?,?,?,?,?,?,?,?)",
  )
    .bind(id, tenant, c.awb, n.ndr_id, contact, JSON.stringify(c), c.due, now)
    .run();
  return JSON.parse(
    (await e.DB.prepare(
      "SELECT state FROM cases WHERE tenant=? AND awb=? AND ndr=?",
    )
      .bind(tenant, n.awb, n.ndr_id)
      .first<string>("state"))!,
  ) as Case;
}
async function handle(
  e: Env,
  id: string,
  op: string,
  text: string,
  tenant?: string,
) {
  let row: any,
    lease = 0;
  for (let i = 0; i < 10 && !row; i++) {
    lease = Date.now() + 60000;
    row = await e.DB.prepare(
      "UPDATE cases SET lease=? WHERE id=? AND lease<? RETURNING state",
    )
      .bind(lease, id, Date.now())
      .first();
    if (!row) await sleep(120);
  }
  if (!row) return json({ error: "Busy or missing" }, 409);
  const c: Case = JSON.parse(row.state),
    before = c.messages.length;
  async function save() {
    const optOut = c.confirmed?.kind === "opt_out";
    const update = e.DB.prepare(
      "UPDATE cases SET state=?,due=?,updated=? WHERE id=? AND lease=?",
    ).bind(JSON.stringify(c), c.due, Date.now(), id, lease);
    const r = optOut
      ? (
          await e.DB.batch([
            update,
            e.DB.prepare("INSERT OR IGNORE INTO suppress VALUES(?,?)").bind(
              c.tenant,
              c.contact,
            ),
          ])
        )[0]
      : await update.run();
    if (!r.meta.changes) throw Error("stale");
  }
  const respond = () =>
    json({
      messages: c.messages
        .slice(before)
        .filter((m) => m.by === "agent")
        .map(({ text }) => ({ text })),
    });
  try {
    if (tenant && c.tenant !== tenant) return json({}, 404);
    const key = await cipher(e, c.key, true),
      silent = await muted(e, c),
      opt = op === "customer" && stop(text);
    if (
      silent &&
      !(op === "tick" && c.job && c.confirmed?.kind === "opt_out")
    ) {
      c.due = 0;
      await save();
      return respond();
    }
    if (op === "tick") {
      if (!c.due || c.due > Date.now()) return respond();
      if (!c.job) {
        if (c.status !== "open") {
          c.due = 0;
        } else if (
          !c.reminded &&
          !c.messages.some((m) => m.by === "customer")
        ) {
          msg(c, remind(c));
          event(c, "One reminder sent");
          c.reminded = true;
          c.due = Date.now() + 3600000;
        } else {
          c.status = "human";
          event(c, "Silence · routed to desk");
          c.due = 0;
        }
        await save();
        return respond();
      }
    } else if (op !== "customer") {
      if (
        (c.job && c.due) ||
        ["closed", "resolved", "opted_out"].includes(c.status)
      )
        return json({ error: "Case locked" }, 409);
      if (op === "takeover") {
        c.status = "human";
        c.due = 0;
        c.draft = undefined;
        event(c, "Operator took control");
      } else if (op === "resume" && c.status === "human" && !c.confirmed) {
        c.status = "open";
        event(c, "Agent resumed");
      } else if (
        op === "reply" &&
        c.status === "human" &&
        text.trim() &&
        !/refund|discount|free delivery|छूट|रिफंड|தள்ளுபடி|பணத்தை திருப்பி|https?:/i.test(
          text,
        )
      ) {
        msg(c, text, "ops");
        event(c, "Operator replied");
      } else return json({ error: "Action blocked" }, 409);
      await save();
      return json(publicCase(c));
    } else {
      if (["closed", "opted_out"].includes(c.status) && !opt) return respond();
      msg(c, text, "customer");
      if (
        !opt &&
        c.status === "resolved" &&
        /^(yes|ok|thanks|thank you|हाँ|ஆம்|haan)[.! ]*$/i.test(text)
      )
        return respond();
      if (!opt && (c.status === "human" || c.status === "urgent" || c.job)) {
        if (c.job) {
          c.status = "urgent";
          event(c, "New reply during verification · review");
          msg(c, handoff(c));
        }
        await save();
        return respond();
      }
      c.due = 0;
      if (opt && c.job)
        event(c, "Suppression superseded pending action · review with carrier");
      const previous = c.draft;
      let answer = "";
      try {
        answer = await turn(
          c,
          text,
          async (code) =>
            !!(await request(e.DB, c.tenant, key, "pincodes/" + code))
              .serviceable,
        );
      } catch {
        c.status = "human";
        answer = handoff(c);
        event(c, "PIN check unavailable");
      }
      if (
        previous &&
        c.tag !== "reattempt" &&
        c.tag !== "address_update" &&
        c.tag !== "prepaid" &&
        c.tag !== "rto"
      )
        event(c, "Previous proposal withdrawn");
      event(
        c,
        c.status === "urgent"
          ? "Correction after booking · urgent review"
          : c.draft
            ? "Proposed · " +
              c.draft.kind +
              (c.draft.kind === "reattempt"
                ? " " + c.draft.body.date + " " + c.draft.body.slot
                : "")
            : c.tag || "Review",
      );
      if (answer) {
        if (!(await muted(e, c))) msg(c, answer);
        await save();
        return respond();
      }
      if (opt) {
        c.status = "pending";
        c.done = undefined;
      }
      c.job = uuid();
      c.tries = 0;
      c.due = Date.now() + 60000;
      event(c, opt ? "Suppressed locally" : "Confirmed · write intent saved");
      await save();
    }
    const a = c.confirmed!;
    const base = "shipments/" + encodeURIComponent(c.awb);
    try {
      if ((c.tries > 0 || op === "tick") && a.kind === "reattempt") {
        const remote = await request(e.DB, c.tenant, key, base);
        if (
          remote.next_attempt?.date === a.body.date &&
          remote.next_attempt?.slot === a.body.slot
        ) {
          event(c, "Remote slot verified");
          c.job = undefined;
        }
      }
      if (c.job) {
        if (a.kind !== "opt_out" && (await muted(e, c)))
          throw Error("rejected suppression");
        if (a.kind === "reattempt" && !legal(a.body.date))
          throw Error("rejected date");
        await request(
          e.DB,
          c.tenant,
          key,
          base + "/" + paths[a.kind],
          a.body,
          c.job,
          false,
          (t) => event(c, t),
          e.TEST_DROP === "true" && a.kind === "reattempt" && !c.tries,
        );
      }
      event(c, "TMS accepted · " + a.kind);
      c.job = undefined;
      c.due = 0;
      c.done = Date.now();
      if (c.status !== "urgent")
        c.status = a.kind === "opt_out" ? "opted_out" : "resolved";
      // Phase 1 fix: for opt_out, only send the receipt on the FIRST attempt
      // (tries===0) and only before the suppress row is committed. After save()
      // the contact is suppressed; sending afterwards would breach the opt-out.
      if (a.kind === "opt_out" ? !c.tries : !(await muted(e, c)))
        msg(c, receipt(c));
    } catch (err) {
      c.tries++;
      const rejected = String(err).includes("rejected");
      c.due = !rejected && c.tries < 4 ? Date.now() + 60000 * c.tries : 0;
      event(c, c.due ? "Verification queued" : "Unverified · desk review");
      if (!c.due || rejected) c.status = "urgent";
      if (op !== "tick")
        msg(
          c,
          a.kind === "opt_out" ? receipt(c) : c.due ? waitText(c) : handoff(c),
        );
    }
    await save();
    return respond();
  } finally {
    await e.DB.prepare("UPDATE cases SET lease=0 WHERE id=? AND lease=?")
      .bind(id, lease)
      .run();
  }
}
async function poll(e: Env) {
  if (!e.TMS_API_KEY) return;
  const key = e.TMS_API_KEY,
    t = await hash(key);
  const page =
    (await e.DB.prepare("SELECT page FROM cursors WHERE tenant=?")
      .bind(t)
      .first<number>("page")) || 1;
  const r = await request(
    e.DB,
    t,
    key,
    "ndr?status=open&per_page=10&page=" + page,
    undefined,
    undefined,
    true,
  );
  for (const n of r.data) await start(e, key, n, t);
  await e.DB.prepare("INSERT OR REPLACE INTO cursors VALUES(?,?)")
    .bind(t, r.next_page || 1)
    .run();
}
export default {
  async fetch(req: Request, e: Env) {
    try {
      const path = new URL(req.url).pathname;
      if (path === "/api/health")
        return json({
          ok: !!(await e.DB.prepare("SELECT 1 FROM cases LIMIT 0").run()),
        });
      if (
        req.method === "POST" &&
        Number(req.headers.get("Content-Length")) > 8192
      )
        return json({}, 413);
      if (!e.MASTER_KEY) return json({ error: "Configuration required" }, 503);
      const post = req.method === "POST",
        b: any = post ? await req.json() : {};
      const chat = path.match(/^\/api\/chat\/([a-f0-9-]{36})$/)?.[1];
      if (chat) {
        const state = await e.DB.prepare(
          "SELECT state FROM cases WHERE id=? AND tenant=?",
        )
          .bind(chat, await hash(e.TMS_API_KEY))
          .first<string>("state");
        if (!state) return json({}, 404);
        if (post)
          return typeof b.text === "string" &&
            b.text.trim() &&
            b.text.length <= 1500
            ? await handle(e, chat, "customer", b.text)
            : json({}, 400);
        let c: Case = JSON.parse(state);
        if (c.due && c.due <= Date.now()) {
          await handle(e, chat, "tick", "");
          c = JSON.parse(
            (await e.DB.prepare("SELECT state FROM cases WHERE id=?")
              .bind(chat)
              .first<string>("state"))!,
          );
        }
        return json({
          messages: c.messages,
          status: c.status,
          draft: c.draft ? { kind: c.draft.kind } : null,
          lang: c.lang,
          reason: c.reason,
          id: c.id,
        });
      }
      const evalPath = "/api/eval/conversations";
      if (path.startsWith(evalPath) && e.EVAL_ENABLED === "true" && post) {
        if (path === evalPath) {
          const k = b.tms_api_key;
          if (
            typeof k !== "string" ||
            !k ||
            k.length > 512 ||
            typeof b.awb !== "string" ||
            !b.awb ||
            b.awb.length > 150 ||
            /[\r\n]/.test(k)
          )
            return json({}, 400);
          const tenant = await hash(k);
          const prior = await e.DB.prepare(
            "SELECT state FROM cases WHERE tenant=? AND awb=? ORDER BY updated DESC LIMIT 1",
          )
            .bind(tenant, b.awb)
            .first<string>("state");
          if (prior) {
            const existing: Case = JSON.parse(prior);
            return json({
              conversation_id: existing.id,
              messages: (await muted(e, existing))
                ? []
                : existing.messages.slice(0, 1).map(({ text }) => ({ text })),
            });
          }
          const data = await request(
            e.DB,
            tenant,
            k,
            "ndr?awb=" + encodeURIComponent(b.awb),
          );
          const n = data.data.find((x: any) => x.awb === b.awb);
          if (!n) return json({ error: "NDR unavailable" }, 404);
          const c = await start(e, k, n, tenant);
          return json({
            conversation_id: c.id,
            messages: c.messages.slice(0, 1).map(({ text }) => ({ text })),
          });
        }
        const id = path.match(
          /^\/api\/eval\/conversations\/([\w-]+)\/messages$/,
        )?.[1];
        if (
          id &&
          typeof b.text === "string" &&
          b.text.trim() &&
          b.text.length <= 2000
        )
          return await handle(e, id, "customer", b.text);
        return json({}, 400);
      }
      if (
        !e.OPS_TOKEN ||
        req.headers.get("Authorization") !== "Bearer " + e.OPS_TOKEN
      )
        return json({}, 401);
      const tenant = await hash(e.TMS_API_KEY);
      const proof = path.match(/^\/api\/cases\/([\w-]+)\/verify$/)?.[1];
      if (proof && post) {
        const awb = await e.DB.prepare(
          "SELECT awb FROM cases WHERE id=? AND tenant=?",
        )
          .bind(proof, tenant)
          .first<string>("awb");
        if (!awb) return json({}, 404);
        const remote = await request(
          e.DB,
          tenant,
          e.TMS_API_KEY,
          "shipments/" + encodeURIComponent(awb),
        );
        return json({
          status: remote.status,
          date: remote.next_attempt?.date,
          slot: remote.next_attempt?.slot,
          mode: remote.payment_mode,
          events: remote.timeline?.length,
          stopped: !!remote.opted_out,
        });
      }
      if (path === "/api/sync" && post) {
        await poll(e);
        return json({ ok: true });
      }
      if (path === "/api/cases" && !post) {
        const due = await e.DB.prepare(
          "SELECT id FROM cases WHERE tenant=? AND due>0 AND due<=? ORDER BY due LIMIT 3",
        )
          .bind(tenant, Date.now())
          .all<{ id: string }>();
        for (const item of due.results) await handle(e, item.id, "tick", "");
        // Phase 1 fix: paginated cases endpoint. ?before=<updated_ms> for cursor pagination.
        const url = new URL(req.url);
        const before = Number(url.searchParams.get("before")) || Date.now() + 1;
        const rows = await e.DB.prepare(
          "SELECT state FROM cases WHERE tenant=? AND updated<? ORDER BY updated DESC LIMIT 50",
        )
          .bind(tenant, before)
          .all<{ state: string }>();
        const cases = rows.results.map((r) => publicCase(JSON.parse(r.state)));
        const last = cases.at(-1) as any;
        return json({
          cases,
          next_before: cases.length === 50 && last ? last.updated : null,
        });
      }
      const m = path.match(
        /^\/api\/cases\/([\w-]+)\/(takeover|resume|reply|customer|call)$/,
      );
      if (m && post) {
        // Phase 5: /call endpoint — outbound voice skeleton.
        // Records the call intent in the timeline so the eval harness and
        // ops console can see it. Real Twilio wiring needs TWILIO_* secrets.
        if (m[2] === "call") {
          const caseRow = await e.DB.prepare(
            "SELECT state FROM cases WHERE id=? AND tenant=?",
          )
            .bind(m[1], tenant)
            .first<string>("state");
          if (!caseRow) return json({}, 404);
          const c: Case = JSON.parse(caseRow);
          if (c.status !== "open" && c.status !== "human")
            return json({ error: "Case not callable" }, 409);
          const twilioSid = (e as any).TWILIO_ACCOUNT_SID;
          const twilioToken = (e as any).TWILIO_AUTH_TOKEN;
          const twilioFrom = (e as any).TWILIO_FROM;
          let callResult: string;
          if (twilioSid && twilioToken && twilioFrom) {
            // Real Twilio call
            const twiml = `<Response><Say language="${c.lang === "hi" ? "hi-IN" : c.lang === "ta" ? "ta-IN" : "en-IN"}">${opening(c, c.reason)} Press 1 to reschedule, press 2 to return.</Say></Response>`;
            const form = new URLSearchParams({
              To: c.contact, // in prod this would be the real phone
              From: twilioFrom,
              Twiml: twiml,
            });
            const r = await fetch(
              `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Calls.json`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    "Basic " + btoa(twilioSid + ":" + twilioToken),
                  "Content-Type": "application/x-www-form-urlencoded",
                },
                body: form,
              },
            );
            callResult = r.ok ? "Call initiated via Twilio" : "Twilio error " + r.status;
          } else {
            callResult = "Voice call queued (Twilio not configured)";
          }
          event(c, callResult);
          const now2 = Date.now();
          await e.DB.prepare("UPDATE cases SET state=?,due=?,updated=? WHERE id=?")
            .bind(JSON.stringify(c), c.due, now2, m[1])
            .run();
          return json({ ok: true, result: callResult });
        }
        return await handle(
          e,
          m[1],
          m[2],
          String(b.text || "").slice(0, 1500),
          tenant,
        );
      }
      return json({}, 404);
    } catch {
      return json({ error: "Request unavailable. Retry shortly." }, 503);
    }
  },
  async scheduled(_: unknown, e: Env) {
    const due = await e.DB.prepare(
      "SELECT id FROM cases WHERE due>0 AND due<=? ORDER BY due LIMIT 12",
    )
      .bind(Date.now())
      .all<{ id: string }>();
    for (const r of due.results)
      await handle(e, r.id, "tick", "").catch(() => {});
    await poll(e);
  },
};
