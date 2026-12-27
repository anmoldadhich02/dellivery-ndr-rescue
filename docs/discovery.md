# Dellivery NDR rescue · pilot discovery

## What breaks today

About 18% of COD orders fail on the first attempt. Fatima and the 40-person Gurugram desk work a spreadsheet and phone customers. They reach about 35%, sometimes after a return decision. Ritu needs a way to recover orders before dispatch, explain wrong bookings, and justify costs above ₹10 per rescue. Each return costs a brand ₹150–₹200 in freight. Couriers bear the cost of duplicate entries on their runs.

The supplied v1.1 pack covers 10 brands across 2,000 events. Unreachable customers account for 757, address issues 462, deferred requests 270, refusals 266 and unavailable cash 245. Separate the 1,015 second attempts in reporting. A failed first attempt, a case in the NDR desk and an eventual return have different denominators.

## Proposed operating procedure

1. Poll open failures. Start the chat within 30 minutes of the failed attempt where possible. An opening in web chat measures attempted outreach, not a read or reply. Missing language on 613 events makes first-reply adaptation important.
2. Ask one relevant question in the customer's language. Read back the slot, address, payment choice or return. Only write a confirmed action. Check serviceability and local delivery rules. Use a single reminder after silence and then assign the desk.
3. Fatima searches the AWB, reads the thread and shipment trail, then takes over. Corrections after booking require dispatch review. Karan owns TMS history and duplicate investigation. Ritu owns rollback.
4. Respect STOP across the tenant. Block contact immediately and send one in-channel receipt. Confirm with legal whether even this receipt should be hidden. Do not promise compensation. No card handling, real payment collection, voice calls, automatic undo or physical delivery guarantee.

## Success and risks

Compare eligible cases against the existing desk process over the same outcome window, grouped by brand, reason and attempt. For week one, randomize eligible shipments within each group, keep the assignment fixed, and collect actual delivery and RTO scans for both arms. Start small. Stop automated writes on any duplicate, opt-out breach or data leak.

| Signal | Denominator or interval | Four-week goal |
|---|---|---|
| RTO | Returned shipments / eligible pilot cohort with complete follow-up | From 31% to below 24% |
| Reattempt success | Delivered on next attempt / completed reattempts | Above 70% |
| Resolution | Median time from first outreach to verified TMS outcome | Under two hours |
| Contact | Openings within 30 minutes / eligible NDRs | All eligible cases |
| Incremental cost | Additional operating cost / additional deliveries versus control | Explain above ₹10 |

A scheduled retry is a leading indicator. Mark missing final outcomes unknown. Ask the carrier for a final scan feed, dispatch cutoffs and deduplication retention. Confirm whether suppression crosses brands and how long to retain messages before using real customer data.

**Wrong booking response.** “Ritu, I’ve frozen this case and alerted dispatch. We’ll check the customer’s latest confirmation against the courier run, coordinate any correction with the hub and update the customer if contact is allowed. I’ll bring you the verified outcome and a regression test before we restart this flow.”

Sources: supplied client_brief.md, kickoff_transcript.md, ndr_events.jsonl and sample_conversations.jsonl.
