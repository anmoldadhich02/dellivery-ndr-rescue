# How Relay records a delivery decision

```mermaid
flowchart LR
    T[TMS open NDRs] --> P[Scheduled poll or Sync TMS]
    P --> D[(D1 cases and due jobs)]
    C[Customer web chat] --> W[Worker]
    E[Judge POST routes] --> W
    O[Authenticated desk] --> W
    W <--> D
    W --> A[Local intent model and policy]
    A --> V[PIN and IST validation]
    V --> Q[Confirm latest proposal]
    Q --> I[Persist pending action and key]
    I --> D
    I --> R[Rate limited TMS client]
    R --> T
    R --> D
    D --> O
```

## Storage and ownership

| D1 table | Contract |
|---|---|
| cases | Random conversation ID. Unique tenant digest, AWB and NDR. JSON includes transcript, events, proposed and confirmed actions, encrypted TMS key, status and retry count. Due time and lease are indexed or keyed for scheduling. |
| suppress | Tenant and keyed contact digest. Checked before outbound turns, operator replies and reminders. |
| limits | Rolling request timestamps per tenant, enforced by a conditional insert in a D1 batch. |
| cursors | Next page per developer tenant. Return to page one at the end to compensate for changes to the open list. |

A 60-second lease serializes turns. An edit withdraws the old proposal. A confirmation saves the body and UUID before calling the carrier. Retrying that action reuses the key. A crashed worker leaves a due record for recovery. A later verification can match a reattempt by date and slot. An unresolved booking blocks competing writes. A customer correction after a successful booking goes to a human. No undo operation is assumed.

The client uses a fixed HTTPS host and bearer key. It never follows redirects. The per-key budget is 30 requests in a rolling minute with background reads limited to 20. It retries transient errors with capped exponential jitter. Long rate-limit waits require deferral. Persistent ambiguity enters the desk queue. Each write has a finite retry budget. Exactly-once remote effects ultimately depend on the TMS honoring its idempotency contract.

## Boundaries

- A compact local multinomial naive Bayes classifier uses a fixed vocabulary and hand-authored multilingual intent examples. It selects clarification prompts for uncertain text. Rules parse entities, reject unsafe outcomes and bind consent. No generative model, external prompts or paid inference. No raw message logging in application code.
- D1 stores sensitive conversation content for the operator. Keys use AES-GCM with random IVs and a runtime secret. The web chat URL fragment is a bearer capability. Keep it private. TLS and trusted secret handling are required. Rotate demo secrets, delete pilot data and add retention controls before production.
- The small aggregate per conversation makes a single conditional save possible. Growth, operator identity, retention, per-brand policies, cross-case STOP races and queue fairness need more work for production. Web clients poll. The latest 100 developer cases drive the desk. Judge tenants remain isolated.
- A standard Wrangler deployment schedules a minute tick. The hosted Sites adapter serves the same Worker via HTTP with bundled React assets. On that adapter, Sync TMS imports a page and opening the desk or private chat processes due work. Without scheduled invocation reminders can be delayed until the next read. No background delivery guarantee on this adapter.
- Demo mode is browser-only with synthetic data and simulated serviceability and retry events. Live hooks, authenticated chat and sandbox writes share one Worker path. No outbound WhatsApp, voice or real payment collection.
