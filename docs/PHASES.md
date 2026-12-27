# One-hour build · repeatable prompts
Run each prompt in order. At each handoff rerun earlier checks. Keep evidence and name unverified items.

| Minutes | Prompt | Gate |
|---|---|---|
| 0–8 | Inspect pilot schemas, confirm free tools and isolate credentials. | No raw fixtures or secrets tracked. Read one real NDR. |
| 8–20 | Implement judge routes, per-key limits, immutable write intents, recovery and polling. | A successful write with a lost reply creates one booking. |
| 20–32 | Add multilingual correction, validation, safety and reminder rules. | Replay every sample, test STOP, invalid dates and ambiguous consent. |
| 32–45 | Build mobile chat, desk takeover, evidence and ROI. | A judge can follow a correction through the timeline and change projected savings. |
| 45–53 | Run regression tests, build, live sandbox smoke and review failure handling. | Report exact results. Never claim unobserved remote outcomes. |
| 53–60 | Document, scan, publish with authenticated access and verify from a clean session. | Public URL and repository verified, or blockers named. |

## Evaluation log

1. **Inputs** — Read the supplied v1.1 schemas and live API. Verified a private tenant and an unserviceable six-digit PIN. Raw data is excluded.
2. **Transport** — Initial local smoke returned 503. Worker fetch rejected the redirect setting. Changed to manual redirect handling. Re-ran a real sandbox test with response loss. Remote status was REATTEMPT_SCHEDULED with one additional timeline event for evening.
3. **Agent** — First replay 286/300. Off-topic sports questions contained a day word. Fixed precedence. Second replay 300/300, 130/130 distinct turn arrays. All 97 sample reattempts and 55 address changes matched structured fields under stub conditions.
4. **Interface** — Opened the mobile queue and tested morning → evening → confirmation, desktop timeline and ₹9,250 projected savings. Simulator events are labelled. No customer contact.
5. **Regression** — 11 initial automated checks passed including concurrent confirmations, suppression, one reminder then handoff, tenant isolation and invalid PIN replacement. Run npm test for current coverage.
6. **Release** — Anonymous hosted homepage returned 200, health returned ok and anonymous ops returned 401. Deployed judge hooks booked one evening retry with a single added remote event. The hosted adapter depends on reads for due jobs. No outbound voice test or real savings measurement.

## Follow-up checks after release

- A Tamil payment request left the carrier in PREPAID_PENDING. The initial smoke test incorrectly expected a completed change. Updated the assertion to match a pending payment link.
- A Hindi refusal produced RTO_CONFIRMED. STOP set opted_out and a later message produced zero replies. A subsequent synthetic NDR reused the same phone and was correctly suppressed. Test opt-out with an isolated tenant.
- With another mock tenant, the agent rejected a five-digit PIN, checked a valid replacement through the TMS, and saved the expected address line. The carrier status stayed NDR, so the action does not prove delivery.
- Added coverage for ambiguous slots, multilingual corrections, the interrupted-write recovery path, partial addresses, restricted brand actions, disabled judge routes and ops access. All 19 tests pass locally. These checks use an in-memory SQLite adapter for Worker tests and mock network responses.
