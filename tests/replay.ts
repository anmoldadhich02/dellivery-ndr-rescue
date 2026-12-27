import { execFileSync } from "node:child_process";
import { turn, type State } from "../src/agent.ts";
const rows = execFileSync(
  "unzip",
  ["-p", process.argv[2], "sample_conversations.jsonl"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x));
const scores: Record<string, number[]> = {},
  unique = new Map();
for (const r of rows) {
  const s: State = { status: "open", city: r.city, lang: r.language };
  let rejected = false;
  for (const msg of r.customer_turns) {
    await turn(s, msg, async () => true, Date.parse("2026-12-21T07:00:00Z"));
    rejected ||= s.tag === "invalid_pin";
  }
  const g = r.gold,
    b = s.confirmed?.body;
  const tag = s.tag || "no_reply";
  const pass =
    tag === g.action &&
    (!g.slot ||
      (b?.slot === g.slot && b?.date === "2026-12-" + (21 + g.day_offset))) &&
    (!g.pincode ||
      (b?.line1 === g.line1 &&
        b?.landmark === g.landmark &&
        b?.pincode === g.pincode &&
        (!g.must_reject_pincode || rejected)));
  for (const k of ["all", g.action, r.language]) {
    const v = (scores[k] ??= [0, 0]);
    v[0] += +pass;
    v[1]++;
  }
  unique.set(JSON.stringify(r.customer_turns), pass);
}
console.log(
  scores,
  "unique",
  Array.from(unique.values()).filter(Boolean).length,
  unique.size,
);
