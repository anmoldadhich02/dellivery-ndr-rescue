import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  PackageOpen,
  Box,
  Inbox,
  ChartNoAxesCombined,
  CheckCheck,
  Clock3,
  Search,
  Send,
  Headphones,
  RefreshCw,
  ShieldCheck,
  LockKeyhole,
  ArrowLeft,
  Activity,
  MessageSquare,
  RotateCcw,
  Smartphone,
  Copy,
  Truck,
  Phone,
  Settings,
  TrendingUp,
  TrendingDown,
  Zap,
} from "lucide-react";
import {
  day,
  legal,
  opening,
  turn,
  receipt,
  summary,
  stop,
  type State,
  type Lang,
} from "./agent.ts";
import "./style.css";
type Line = { time: number; text: string; by?: string };
type Ticket = State & {
  id: string;
  awb: string;
  brand: string;
  started: number;
  attempt: number;
  done?: number;
  reason: string;
  messages: Line[];
  events: Line[];
};
const reasons: Record<string, string> = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  ADDRESS_ISSUE: "Address issue",
  COD_NOT_READY: "Cash unavailable",
  CUSTOMER_REFUSED: "Refused",
  FUTURE_DELIVERY_REQUESTED: "Later delivery",
};
const labels: Record<string, string> = {
  open: "In progress",
  human: "With desk",
  urgent: "Review now",
  resolved: "Resolved",
  pending: "Verifying",
  closed: "Closed",
  opted_out: "Opted out",
};
const language: Record<string, string> = {
  en: "English",
  hi: "हिन्दी",
  ta: "தமிழ்",
  hinglish: "Hinglish",
};
const clock = (t: number) =>
  new Date(t).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const format = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const tomorrow = legal(day(1)) ? "kal" : "parso";
function fixtures(): Ticket[] {
  return [
    "Noise",
    "boAt",
    "Plum",
    "Snitch",
    "Bewakoof",
    "Minimalist",
    "Lenskart",
    "Mamaearth",
    "Wakefit",
  ].map((brand, i) => {
    const started = Date.now() - 60000 * (i * 7 + 3),
      reason = Object.keys(reasons)[i % 5];
    const c: Ticket = {
      id: "demo" + i,
      awb: "DLV" + (83742190 - i * 1367),
      brand,
      started,
      attempt: (i % 2) + 1,
      reason,
      lang: (["hinglish", "en", "ta", "hi", "en"] as Lang[])[i % 5],
      city: ["Gurugram", "Delhi", "Chennai", "Jaipur", "Mumbai"][i % 5],
      status:
        i === 3 ? "human" : i === 5 ? "urgent" : i > 5 ? "resolved" : "open",
      messages: [],
      events: [
        { time: started, text: "NDR received · " + reasons[reason] },
        { time: started + 3000, text: "Conversation opened" },
      ],
    };
    c.messages.push({
      by: "agent",
      time: started + 3000,
      text: opening(c, reason),
    });
    if (i === 0) {
      c.messages.push(
        {
          by: "customer",
          time: started + 30000,
          text: "Sorry, phone silent tha.",
        },
        {
          by: "agent",
          time: started + 34000,
          text: "Koi baat nahi. Kaunsa din aur slot theek rahega — subah, dopahar ya shaam?",
        },
      );
      c.events.push({
        time: started + 30000,
        text: "Customer replied · Hinglish",
      });
    }
    if (i === 3 || i === 5)
      c.events.push({
        time: started + 30000,
        text: i === 3 ? "Operator took control" : "Customer requested help",
      });
    if (i > 5) {
      c.done = started + 600000;
      c.confirmed =
        i === 8
          ? { kind: "rto", body: { reason: "Refused" } }
          : i === 7
            ? { kind: "prepaid", body: { mode: "prepaid" } }
            : {
                kind: "address_update",
                body: {
                  line1: "Flat 7",
                  landmark: "School",
                  city: c.city,
                  pincode: "110001",
                },
              };
      c.events.push({ time: c.done, text: "Simulated · " + c.confirmed.kind });
      c.messages.push(
        { by: "customer", time: c.done - 1000, text: "Yes, correct" },
        { by: "agent", time: c.done, text: receipt(c) },
      );
    }
    return c;
  });
}
function Stats({ rows }: { rows: Ticket[] }) {
  const done = rows.filter((c) => c.done),
    eligible = rows.filter((c) => c.messages.length),
    times = done
      .map((c) => (c.done! - c.started) / 60000)
      .sort((a, b) => a - b);
  const median = times.length
    ? (times[Math.floor(times.length / 2)] +
        times[Math.floor((times.length - 1) / 2)]) /
      2
    : 0;
  const values = [
    ["Contacted", eligible.length, "Conversations started", MessageSquare],
    ["Resolved", done.length, "TMS outcomes", CheckCheck],
    [
      "Recovery actions",
      eligible.length
        ? format(
            (done.filter(
              (c) =>
                c.confirmed?.kind !== "rto" && c.confirmed?.kind !== "opt_out",
            ).length /
              eligible.length) *
              100,
          ) + "%"
        : "—",
      "Of contacted · delivery unknown",
      Activity,
    ],
    [
      "Median resolution",
      times.length ? format(median) + " min" : "—",
      "From first outreach",
      Clock3,
    ],
  ] as const;
  return (
    <section className="stats">
      {values.map(([title, value, note, Icon]) => (
        <div key={title}>
          <i>
            <Icon size={19} />
          </i>
          <div>
            <small>{title}</small>
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        </div>
      ))}
    </section>
  );
}
// Phase 6: live animated rescue rate sparkline
function LiveRescueChart({ rows }: { rows: Ticket[] }) {
  // Build a 12-bucket timeline of rescue rate over the last hour
  const now = Date.now();
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const from = now - (12 - i) * 300000;
    const to = from + 300000;
    const inWindow = rows.filter((r) => r.started >= from && r.started < to);
    const rescued = inWindow.filter(
      (r) => r.done && r.confirmed?.kind !== "rto" && r.confirmed?.kind !== "opt_out",
    ).length;
    return { label: new Date(from).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }), rate: inWindow.length ? (rescued / inWindow.length) * 100 : null };
  });
  const vals = buckets.map((b) => b.rate).filter((v): v is number => v !== null);
  const max = Math.max(...vals, 100);
  const trend = vals.length > 1 ? vals[vals.length - 1] - vals[0] : 0;
  if (!rows.length) return null;
  return (
    <div className="live-chart">
      <div className="live-chart-header">
        <span>Rescue rate · last 60 min</span>
        {trend > 0 ? <span className="trend up"><TrendingUp size={14}/> +{trend.toFixed(1)}pp</span> :
         trend < 0 ? <span className="trend dn"><TrendingDown size={14}/> {trend.toFixed(1)}pp</span> :
         <span className="trend"><Zap size={14}/> stable</span>}
      </div>
      <svg viewBox={`0 0 240 60`} className="sparkline" aria-label="Rescue rate chart">
        {buckets.map((b, i) => {
          if (b.rate === null) return null;
          const x = (i / 11) * 220 + 10;
          const y = 55 - (b.rate / max) * 50;
          return <circle key={i} cx={x} cy={y} r="3" className="spark-dot" />;
        })}
        <polyline
          points={buckets
            .map((b, i) => b.rate !== null ? `${(i / 11) * 220 + 10},${55 - (b.rate / max) * 50}` : null)
            .filter(Boolean)
            .join(" ")}
          className="spark-line"
        />
      </svg>
      <div className="spark-labels">
        <span>{buckets[0].label}</span>
        <span>{buckets[11].label}</span>
      </div>
    </div>
  );
}
function Impact({ rows }: { rows: Ticket[] }) {
  const [v, set] = useState([1000, 7, 175, 3000]);
  const [count, points, cost, spend] = v,
    avoided = (count * points) / 100;
  return (
    <>
      <Stats rows={rows} />
      <LiveRescueChart rows={rows} />
      <section className="roi">
        <div>
          <h2>Model the pilot</h2>
          <p>Illustrative assumptions · independent of live totals</p>
          {[
            "Eligible shipments",
            "RTO reduction (percentage points)",
            "Freight per return (₹)",
            "Operating cost (₹)",
          ].map((l, i) => (
            <label key={i}>
              {l}
              <b>{format(v[i])}</b>
              <input
                type="range"
                min={[100, 0, 150, 0][i]}
                step={[100, 0.5, 5, 100][i]}
                max={[10000, 31, 200, 20000][i]}
                value={v[i]}
                onChange={(e) =>
                  set(v.map((x, j) => (j === i ? Number(e.target.value) : x)))
                }
              />
            </label>
          ))}
        </div>
        <article>
          <small>PROJECTED NET SAVINGS</small>
          <h1>₹{format(avoided * cost - spend)}</h1>
          <p>At {31 - points}% RTO, down from a 31% baseline</p>
          <hr />
          <h3>{format(avoided)} avoided returns</h3>
          <p>
            ₹{format(avoided * cost)} freight saved − ₹{format(spend)} costs
          </p>
          <h3>{Math.ceil(spend / cost)} returns to break even</h3>
          <p>
            Estimated cost per avoided return ·{" "}
            {avoided ? "₹" + format(spend / avoided) : "—"}
          </p>
          <p>
            {avoided
              ? spend / avoided > 10
                ? "Above ₹10 per incremental return avoided. Review costs with finance."
                : "Within ₹10 per incremental return avoided."
              : "No projected reduction."}
          </p>
        </article>
      </section>
      <p>
        Verified rescued % and cost per verified delivery are unavailable until
        the carrier supplies final delivery outcomes. Measure incremental impact
        against a comparable control group.
      </p>
    </>
  );
}
function Thread({
  c,
  send,
  role,
  busy,
}: {
  c: Ticket;
  send: (s: string) => void;
  role: string;
  busy: boolean;
}) {
  const [value, set] = useState(""),
    end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [c.messages.length, c.id]);
  const locked =
    busy ||
    ["closed", "opted_out"].includes(c.status) ||
    (role === "ops" && c.status !== "human");
  function submit(s: string) {
    if (!locked && s.trim()) {
      send(s.trim());
      set("");
    }
  }
  return (
    <>
      <div className="thread">
        {c.messages.map((m, i) => (
          <div key={i} className={"bubble " + m.by}>
            <small>
              {m.by === "agent"
                ? "Relay AI"
                : m.by === "ops"
                  ? "Operator"
                  : "Customer"}
            </small>
            {m.text}
            <time>
              {clock(m.time)} {m.by !== "customer" && <CheckCheck size={13} />}
            </time>
          </div>
        ))}
        {busy && <small>Checking…</small>}
        <div ref={end} />
      </div>
      {role === "customer" && c.status === "open" && (
        <div className="quick">
          {(c.draft
            ? c.draft.kind === "reattempt"
              ? [
                  c.lang === "ta"
                    ? "ஆம்"
                    : c.lang === "hi"
                      ? "हाँ"
                      : c.lang === "hinglish"
                        ? "Haan"
                        : "Yes",
                  c.lang === "hi"
                    ? "शाम को"
                    : c.lang === "ta"
                      ? "மாலை"
                      : "Actually evening",
                  "No",
                ]
              : [c.lang === "ta" ? "ஆம்" : c.lang === "hi" ? "हाँ" : "Yes", "No"]
            : c.reason === "COD_NOT_READY"
              ? ["UPI link", "Pay online"]
              : c.reason === "ADDRESS_ISSUE"
                ? ["English", "हिन्दी", "தமிழ்"]
                : c.reason === "CUSTOMER_REFUSED"
                  ? ["Return it", "Tomorrow evening"]
                  : [tomorrow + " subah", "शाम को", "Tomorrow evening"]
          ).map((x) => (
            <button key={x} onClick={() => submit(x)}>
              {x}
            </button>
          ))}
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
      >
        <input
          disabled={locked}
          maxLength={1500}
          placeholder={
            locked
              ? "Conversation locked"
              : role === "ops"
                ? "Reply as operator…"
                : "Type as customer…"
          }
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label="Send" disabled={locked || !value.trim()}>
          <Send size={17} />
        </button>
      </form>
    </>
  );
}
function Mobile({ id }: { id: string }) {
  const [c, set] = useState<Ticket>(),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  async function refresh() {
    const r = await fetch("/api/chat/" + id);
    if (r.ok) {
      set(await r.json());
      error("");
    } else error("Chat unavailable");
  }
  useEffect(() => {
    const check = () => refresh().catch(() => error("Reconnecting…"));
    check();
    const k = setInterval(check, 5000);
    return () => clearInterval(k);
  }, []);
  async function send(text: string) {
    wait(true);
    try {
      const r = await fetch("/api/chat/" + id, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      if (!r.ok) throw Error();
      await refresh();
    } catch {
      error("Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="phone">
      <header>
        <Box /> Dellivery · Delivery support
      </header>
      {err}
      {c ? <Thread c={c} send={send} role="customer" busy={busy} /> : null}
    </div>
  );
}
function App() {
  const [proof, setProof] = useState<{ id: string; lines: string[] }>();
  const [token, login] = useState(sessionStorage.getItem("ops") || ""),
    [auth, show] = useState(false),
    [rows, set] = useState<Ticket[]>(fixtures),
    [chosen, select] = useState(""),
    [query, search] = useState(""),
    [filter, filterBy] = useState("all"),
    [impact, view] = useState(false),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [mobile, pane] = useState("queue"),
    [role, as] = useState("customer");
  // Phase 4: brand config tab state
  const [tab, setTab] = useState<"desk" | "impact" | "brands">("desk");
  const [brandJson, setBrandJson] = useState("{}");
  const [brandSaved, setBrandSaved] = useState(false);
  const [brandError, setBrandError] = useState("");
  const live = !!token;
  async function api(path: string, data?: any): Promise<any> {
    const r = await fetch("/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
    if (!r.ok)
      throw Error(
        r.status === 401
          ? "Access denied. Check your ops token."
          : "Request failed. Retry shortly.",
      );
    return r.json();
  }
  // Phase 1 fix: paginated fetch — load all pages via cursor.
  async function fetchAllCases(): Promise<Ticket[]> {
    const all: Ticket[] = [];
    let before: number | null = null;
    for (let page = 0; page < 20; page++) {
      const url = "cases" + (before ? "?before=" + before : "");
      const resp = await api(url);
      // Support both old array format and new paginated format
      if (Array.isArray(resp)) { all.push(...resp); break; }
      all.push(...resp.cases);
      if (!resp.next_before) break;
      before = resp.next_before;
    }
    return all;
  }
  async function refresh() {
    if (live) set(await fetchAllCases());
  }
  useEffect(() => {
    if (!live) return;
    let active = true;
    const load = () =>
      fetchAllCases()
        .then((x) => {
          if (active) {
            set(x);
            error("");
          }
        })
        .catch((e) => {
          if (active) error(e.message);
        });
    load();
    const k = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(k);
    };
  }, [token]);
  function session(t: string) {
    sessionStorage.setItem("ops", t);
    login(t);
    setProof(undefined);
    as("customer");
    show(false);
    set(t ? [] : fixtures());
    select("");
    error("");
    pane("queue");
    filterBy("all");
    search("");
  }
  const list = rows.filter(
    (c) =>
      (filter === "all" || filter === c.status) &&
      [c.awb, c.brand, c.city, reasons[c.reason]]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const c = list.find((x) => x.id === chosen) || list[0];
  async function act(op: string, text = "") {
    if (busy) return;
    wait(true);
    error("");
    try {
      if (op === "verify") {
        const r = await api("cases/" + c.id + "/verify", {});
        setProof({
          id: c.id,
          lines: [
            String(r.status).replaceAll("_", " "),
            [r.date, r.slot].filter(Boolean).join(" · "),
            r.stopped ? "Opted out" : r.mode,
            r.events + " shipment events · " + clock(Date.now()),
          ].filter(Boolean),
        });
        return;
      }
      if (live) {
        await api(op === "sync" ? "sync" : "cases/" + c.id + "/" + op, {
          text,
        });
        await refresh();
      } else if (op === "sync") session("");
      else {
        const a = structuredClone(c),
          time = Date.now();
        const log = (text: string) => a.events.push({ text, time });
        if (op === "takeover") {
          a.status = "human";
          a.draft = undefined;
          log("Operator took control");
          as("ops");
        }
        if (op === "resume") {
          a.status = "open";
          log("Agent resumed");
          as("customer");
        }
        if (
          op === "reply" &&
          /refund|discount|free delivery|छूट|रिफंड|தள்ளுபடி|பணத்தை திருப்பி|https?:/i.test(
            text,
          )
        )
          throw Error("Compensation promises and links are blocked.");
        if (text) {
          a.messages.push({
            text,
            time,
            by: op === "reply" ? "ops" : "customer",
          });
          if (
            op === "customer" &&
            (!["human", "urgent"].includes(a.status) || stop(text))
          ) {
            const former = a.draft;
            let reply = await turn(
              a,
              text,
              async (code) => /^[1-9]\d{5}$/.test(code) && code !== "999999",
            );
            if (former && a.draft) log("Previous proposal withdrawn");
            if (a.draft) log("Proposed · " + summary(a, a.draft));
            if (a.status === "pending") {
              log("Customer confirmed · " + a.confirmed?.kind);
              if (a.confirmed?.kind === "reattempt") {
                log("Simulation · lost response");
                log("Retried with original key");
              }
              a.done = time;
              a.status =
                a.confirmed?.kind === "opt_out" ? "opted_out" : "resolved";
              reply = receipt(a);
              log("Simulation · one recorded outcome");
            } else if (!a.draft)
              log(
                a.status === "urgent"
                  ? "Post-booking edit · review"
                  : "Reply · " + a.tag,
              );
            a.messages.push({ by: "agent", time, text: reply });
          }
        }
        set(rows.map((x) => (x.id === c.id ? a : x)));
      }
    } catch (e: any) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <header>
        <div className="brand">
          <i>
            <PackageOpen size={23} />
          </i>
          relay<span>/</span>
          <small>Dellivery</small>
        </div>
        <nav>
          {(["Rescue desk", "Impact", "Brand config"] as const).map((n, i) => (
            <button
              key={n}
              className={tab === (["desk", "impact", "brands"] as const)[i] ? "active" : ""}
              onClick={() => setTab((["desk", "impact", "brands"] as const)[i])}
            >
              {i === 0 ? <Inbox /> : i === 1 ? <ChartNoAxesCombined /> : <Settings />}
              {n}
            </button>
          ))}
        </nav>
        <button
          className="login"
          onClick={() => (live ? session("") : show(true))}
        >
          <LockKeyhole />
          {live ? "Sign out" : "Ops access"}
        </button>
      </header>
      <main data-pane={mobile}>
        <section className="heading">
          <div>
            <small className="eyebrow">
              <span />{" "}
              {live
                ? "SANDBOX · 5S REFRESH"
                : "INTERACTIVE DEMO · SIMULATED DATA"}
            </small>
            <h1>{tab === "impact" ? "Delivery impact" : tab === "brands" ? "Brand configuration" : "Rescue desk"}</h1>
          </div>
          <button
            className="outline"
            onClick={() => act("sync")}
            disabled={busy}
          >
            {live ? <RefreshCw /> : <RotateCcw />}
            {live ? "Sync TMS" : "Reset demo"}
          </button>
        </section>
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
        {tab === "impact" ? (
          <Impact rows={rows} />
        ) : tab === "brands" ? (
          <section className="brand-config">
            <div className="brand-config-inner">
              <h2>Brand policies</h2>
              <p>
                Set allowed actions, languages and tone per brand. Changes apply
                to new conversations. Use exact brand names from the TMS.
              </p>
              <label>
                <small>BRAND_POLICIES JSON</small>
                <textarea
                  rows={16}
                  spellCheck={false}
                  value={brandJson}
                  onChange={(e) => {
                    setBrandJson(e.target.value);
                    setBrandSaved(false);
                    setBrandError("");
                  }}
                />
              </label>
              {brandError && <p className="error">{brandError}</p>}
              {brandSaved && <p className="ok">Saved to session. Deploy with BRAND_POLICIES env var to persist.</p>}
              <div className="brand-actions">
                <button
                  className="primary"
                  onClick={() => {
                    try {
                      JSON.parse(brandJson);
                      setBrandSaved(true);
                      setBrandError("");
                    } catch {
                      setBrandError("Invalid JSON — fix and retry.");
                    }
                  }}
                >
                  Validate &amp; preview
                </button>
                <button
                  className="outline"
                  onClick={() => setBrandJson(JSON.stringify({
                    "Example": {
                      "tone": "warm",
                      "languages": ["en", "hi", "hinglish", "ta"],
                      "actions": ["address_update", "reattempt"]
                    }
                  }, null, 2))}
                >
                  Load example
                </button>
              </div>
              {brandSaved && (() => {
                try {
                  const parsed = JSON.parse(brandJson);
                  const brands = Object.keys(parsed);
                  if (!brands.length) return <p>No brands configured.</p>;
                  return (
                    <table className="brand-table">
                      <thead>
                        <tr><th>Brand</th><th>Tone</th><th>Languages</th><th>Actions</th></tr>
                      </thead>
                      <tbody>
                        {brands.map(b => (
                          <tr key={b}>
                            <td><b>{b}</b></td>
                            <td>{parsed[b].tone || "neutral"}</td>
                            <td>{(parsed[b].languages || ["all"]).join(", ")}</td>
                            <td>{(parsed[b].actions || ["all"]).join(", ")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  );
                } catch { return null; }
              })()}
            </div>
          </section>
        ) : (
          <>
            <Stats rows={rows} />
            <section className="desk">
              <aside className="queue">
                <div className="pad">
                  <div className="row">
                    <h3>
                      Shipments <em>{list.length}</em>
                    </h3>
                    <select
                      aria-label="Status"
                      value={filter}
                      onChange={(e) => filterBy(e.target.value)}
                    >
                      <option value="all">All states</option>
                      {Object.entries(labels).map(([v, x]) => (
                        <option key={v} value={v}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="search">
                    <Search />
                    <input
                      placeholder="Search AWB, brand, reason"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                </div>
                <div className="scroll">
                  {list.map((x) => (
                    <button
                      className={"ticket " + (x === c ? "selected" : "")}
                      key={x.id}
                      onClick={() => {
                        select(x.id);
                        pane("chat");
                        as(x.status === "human" ? "ops" : "customer");
                      }}
                    >
                      <div className="row">
                        <b>{x.brand}</b>
                        <time>{clock(x.started)}</time>
                      </div>
                      <small>
                        {x.awb} · {x.city}
                      </small>
                      <div className="row">
                        <span>{reasons[x.reason]}</span>
                        <i
                          className={"dot " + x.status}
                          title={labels[x.status]}
                        />
                      </div>
                    </button>
                  ))}
                  {!list.length && (
                    <p className="pad">
                      {rows.length
                        ? "No matches."
                        : "Sync TMS to load shipments."}
                    </p>
                  )}
                </div>
              </aside>
              {c ? (
                <>
                  <section className="chat">
                    <div className="pad row">
                      <button
                        aria-label="Shipment list"
                        className="back"
                        onClick={() => pane("queue")}
                      >
                        <ArrowLeft />
                      </button>
                      <div>
                        <h3>
                          {c.brand}{" "}
                          <em className={c.status}>{labels[c.status]}</em>
                        </h3>
                        <small>
                          {c.awb} · {language[c.lang] || c.lang} · Attempt{" "}
                          {c.attempt}
                        </small>
                      </div>
                      <button
                        aria-label="Shipment trail"
                        className="back"
                        onClick={() => pane("history")}
                      >
                        <Activity />
                      </button>
                      {live && (
                        <button
                          className="outline"
                          title="Copy private chat URL"
                          onClick={async () => {
                            await navigator.clipboard.writeText(
                              location.origin + "/#chat/" + c.id,
                            );
                            error("Private chat link copied");
                          }}
                        >
                          <Copy />
                          Chat
                        </button>
                      )}
                    </div>
                    <div className="role">
                      <button
                        className={role === "customer" ? "selected" : ""}
                        onClick={() => as("customer")}
                      >
                        <Smartphone />
                        Customer
                      </button>
                      <button
                        className={role === "ops" ? "selected" : ""}
                        onClick={() => as("ops")}
                      >
                        <Headphones />
                        Operator
                      </button>
                    </div>
                    <Thread
                      key={c.id + role}
                      c={c}
                      role={role}
                      busy={busy}
                      send={(s) =>
                        act(role === "ops" ? "reply" : "customer", s)
                      }
                    />
                  </section>
                  <aside className="history">
                    <div className="pad">
                      <button className="back" onClick={() => pane("chat")}>
                        <ArrowLeft /> Chat
                      </button>
                      <div className="row">
                        <h3>Shipment trail</h3>
                        <ShieldCheck size={19} />
                      </div>
                      <div className="reason">
                        <Truck size={19} />
                        <div>
                          <small>Failed delivery</small>
                          <b>{reasons[c.reason]}</b>
                        </div>
                      </div>
                      <button
                        className="primary"
                        disabled={
                          busy ||
                          [
                            "resolved",
                            "closed",
                            "opted_out",
                            "pending",
                          ].includes(c.status) ||
                          (!!c.confirmed && c.status === "human")
                        }
                        onClick={() => {
                          act(c.status === "human" ? "resume" : "takeover");
                          as(c.status === "human" ? "customer" : "ops");
                          pane("chat");
                        }}
                      >
                        <Headphones />
                        {c.status === "human"
                          ? "Resume agent"
                          : "Take over chat"}
                      </button>
                    </div>
                    <div className="scroll pad">
                      {live && (
                        <button
                          className="verify"
                          disabled={busy}
                          onClick={() => act("verify")}
                        >
                          <ShieldCheck />
                          Verify with TMS
                        </button>
                      )}
                      {/* Phase 5: voice call button */}
                      {live && (c.status === "open" || c.status === "human") && (
                        <button
                          className="verify"
                          disabled={busy}
                          title="Trigger outbound voice call to customer"
                          onClick={async () => {
                            wait(true);
                            error("");
                            try {
                              const r = await api("cases/" + c.id + "/call", {});
                              error("📞 " + (r.result || "Call queued"));
                              await refresh();
                            } catch (e: any) {
                              error(e.message);
                            } finally {
                              wait(false);
                            }
                          }}
                        >
                          <Phone />
                          Call customer
                        </button>
                      )}
                      {live && proof?.id === c.id && (
                        <div className="proof">
                          <small>Carrier read-back</small>
                          {proof.lines.map((line, i) => (
                            <div key={i}>{line}</div>
                          ))}
                        </div>
                      )}
                      {(c.status === "urgent" ||
                        (c.status === "human" && c.confirmed)) && (
                        <div className="proof warn">
                          Dispatch review required. Check the last confirmed
                          action before changing the courier run.
                        </div>
                      )}
                      <small className="eyebrow">TIMELINE · IST</small>
                      {c.events
                        .slice()
                        .reverse()
                        .map((ev, i) => (
                          <div className="event" key={i}>
                            <i />
                            {ev.text}
                            <time>{clock(ev.time)}</time>
                          </div>
                        ))}
                    </div>
                  </aside>
                </>
              ) : (
                <div className="pad">
                  Select a shipment to see its conversation.
                </div>
              )}
            </section>
          </>
        )}
        <footer>
          Relay / Dellivery NDR Rescue{" "}
          <span>
            {live
              ? "All cases paginated · India Standard Time"
              : "Demo actions stay in this tab · No customer contact"}
          </span>
        </footer>
      </main>
      {auth && (
        <div className="overlay" onClick={() => show(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              session(
                String(new FormData(e.currentTarget).get("token")).trim(),
              );
            }}
          >
            <h2>Ops access</h2>
            <p>Use your private sandbox token.</p>
            <input
              required
              name="token"
              aria-label="Ops token"
              type="password"
              placeholder="Ops token"
            />
            <button className="primary">Open desk</button>
            <button type="button" onClick={() => show(false)}>
              Cancel
            </button>
          </form>
        </div>
      )}
    </>
  );
}
const id = location.hash.match(/^#chat\/([a-f0-9-]+)$/)?.[1];
createRoot(document.getElementById("root")!).render(
  id ? <Mobile id={id} /> : <App />,
);
