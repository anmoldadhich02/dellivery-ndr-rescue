# Relay · Dellivery NDR Rescue

[Open the live desk](https://relay-ndr-rescue.pluckydaisy2048.chatgpt.site) · [90-second demo](docs/DEMO.md) · [Architecture](ARCHITECTURE.md) · [Discovery](docs/discovery.md) · [Build prompts and evaluation](docs/PHASES.md)

Relay asks customers how to fix a failed COD delivery, confirms their latest decision and records one action against the shipment. The desk shows the proposal, corrections, retries and outcome. A later change goes to an operator.

## Try it in 90 seconds

**Public test login** — none. The default screen uses synthetic browser-only cases. Open Noise, choose the suggested morning, select “Actually evening”, then “Yes”. Check the shipment trail. The demo illustrates losing a successful response and retrying the same key. Type a new request after booking to trigger urgent review. On mobile, open the trail icon. Reset demo to start again.

Open Impact and vary the assumed RTO reduction. At 1,000 shipments, seven percentage points, ₹175 freight and ₹3,000 operating costs, the scenario saves ₹9,250 net. These inputs are illustrations. The dashboard separates recorded actions from final delivery evidence.

**Live sandbox access** — the exact judge hooks below take your own sandbox tenant key. Ops access needs the private OPS_TOKEN configured for the developer tenant. No password is committed. To test as an operator in your own installation, use the token you generated below, click Sync TMS, choose a case, and copy its private chat URL via Chat. Open it in another browser. Take over in the desk to pause the agent and send a manual reply. Sign out to clear the session token.

## Run locally

Use Node 24 and npm. Generate secrets locally. Keep the developer tenant separate from evaluation tenants.

```sh
npm ci
cp .env.example .dev.vars
node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
# Run the generator twice. Set OPS_TOKEN and MASTER_KEY to different results.
# Set TMS_API_KEY to a fresh private sandbox key and EVAL_ENABLED=true.
npx wrangler d1 migrations apply DB --local
npm run dev
```

Create a free developer key with POST /v1/sandbox/tenants and a JSON name on the [sandbox](https://d2fx6o52qv8n2b.cloudfront.net/). Never post keys to issues, screenshots or source. See [.env.example](.env.example). Open the localhost URL Wrangler prints. The React demo can also run alone via `npx vite`.

## Judge contract

Use the live origin above. POST JSON without an extra login or custom authentication headers. The server trusts only the fixed sandbox host. The sample values below are placeholders.

```http
POST /api/eval/conversations
{"awb":"<shipment>","tms_api_key":"<your sandbox key>"}

{"conversation_id":"<opaque id>","messages":[{"text":"..."}]}

POST /api/eval/conversations/{id}/messages
{"text":"Tomorrow evening"}

{"messages":[{"text":"..."}]}
```

Confirm the proposed slot with a separate “Yes”. If tomorrow is Sunday, choose another date in the allowed window. The Worker waits for applicable writes. If retries run out, it reports uncertainty and retains the pending action. Do not put secrets in query parameters. GET /api/health checks the database.

## Tests and evidence

```sh
npm test
npm run build
npm run replay -- /absolute/path/to/dellivery_pack_v1.1.zip
# With the local Worker running and a disposable developer tenant
node tests/live.ts
```

The last command creates a test NDR and changes the mock TMS. To exercise the real lost-response branch, start the local Worker after building with `npx wrangler dev --var TEST_DROP:true` instead of the normal dev command. Keep this switch off in public deployments. The live test checks the remote date, evening slot and timeline count. Only pass an explicitly trusted deployment origin to the test since it uses your sandbox key.

The v1.1 offline replay matched 300/300 supplied action labels and checked applicable slot, date, address and rejected PIN fields across 130 distinct customer-turn sequences. This is an in-sample regression result. Examples informed development. The replay uses a fixed Monday in IST, accepts any six-digit PIN in its stub, and counts empty input as silence. Separate tests exercise reminder scheduling and takeover. It does not measure unseen accuracy, physical deliveries or production savings.

## Deploy

The linked app is a public Sites deployment using Cloudflare Workers and D1. The public demo is isolated from the live backend. Hosted reads process due reminders and pending work. Use the native Wrangler configuration for independent minute scheduling.

1. Sign in using `npx wrangler login`. Create a free D1 database with `npx wrangler d1 create rescue-desk`. Replace the placeholder database ID in wrangler.jsonc.
2. Apply `npx wrangler d1 migrations apply DB --remote`. Use `npx wrangler secret put` separately for MASTER_KEY, OPS_TOKEN and TMS_API_KEY. Keep MASTER_KEY stable across deployments. Review quotas before enabling unattended polling.
3. Deploy with `npm run deploy`. Confirm /api/health, an unauthenticated 401 on /api/cases, and the judge round trip. Set EVAL_ENABLED to false after judging. No paid API is required.

## Feature status and AI usage log

- Implemented polling, deduplication, retry keys, structured outcomes, English, Hinglish, Hindi and Tamil, PIN lookup, web chat, one reminder, opt-out, authenticated takeover, timeline and ROI controls.
- Runtime AI is a small local multilingual intent classifier for clarification, paired with deterministic extraction, translated templates and safety rules. No free text is sent to an external LLM. Unfamiliar phrasing may require rewording. No voice calls or external WhatsApp delivery.
- Codex helped with planning, pilot analysis, TypeScript, test execution, interface review, deployment and documentation. The offline score is a development check. No hidden tests were available.
- Limitations include the latest 100-case view, simple operator authentication, no final delivery feed, and no unattended cron on the linked Sites adapter. See [trade-offs](ARCHITECTURE.md) before handling real customers.

## Additional checks

```sh
node tests/live.ts http://localhost:8787 --isolated
node tests/outcomes.ts http://localhost:8787
```

These commands create disposable sandbox tenants and NDRs. Use isolated mode if the test phone has opted out. The sandbox may reuse a phone for multiple generated shipments. Check the authenticated shipment trail with **Verify with TMS** for a separate carrier read. The event count includes the initial NDR.

**Brand overrides** are optional. Set BRAND_POLICIES to a JSON object keyed by exact brand. For example, the following value restricts a fictional brand to address and schedule changes. Unsupported languages and actions go to the desk. STOP always wins. Changes apply to new cases.

```json
{"Example":{"tone":"warm","languages":["hi","en","hinglish","ta"],"actions":["address_update","reattempt"]}}
```
