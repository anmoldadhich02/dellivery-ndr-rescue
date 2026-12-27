# A 90-second walkthrough

## 0–30 seconds · Listen to the correction

Open Noise in the public demo. Pick the offered morning, then type “नहीं, शाम को”. The agent should read the same date back in Hindi with the evening slot. Confirm with “हाँ”. Explain that a correction invalidates the first proposal. Neither the language classifier nor a guessed slot can authorize a booking.

## 30–60 seconds · Show the evidence

Open Shipment trail. The demo explicitly simulates a lost reply. To demonstrate the real integration separately, run the README live test with TEST_DROP enabled locally using a fresh sandbox tenant. The test discards the successful write response, retries the saved key and compares before and after shipment histories. The observed remote change was one additional event and an evening booking. The production test hook does not deliberately discard responses.

Type “I need morning instead” after confirmation. Show the urgent handoff. A second booking would put the courier at risk. Explain who will talk to the hub and who verifies the original run.

## 60–90 seconds · Explain the economics

Open Impact. Reduce the projected improvement from seven percentage points to one. At 1,000 eligible shipments and ₹175 per avoided return, freight savings fall to ₹1,750. After ₹3,000 in costs the scenario loses ₹1,250. Break-even is 18 avoided returns. Ask Ritu which cohort to audit first. Compare matched groups with the same follow-up window before claiming incremental savings.

## If asked about a wrong reschedule

“Ritu, I’ll stop further changes and get dispatch to check the current run before the courier leaves. An operator will verify the customer’s preferred slot if contact is allowed. We’ll compare their exact confirmation with the saved action and carrier timeline, coordinate the correction with the hub and confirm the result. We’ll keep that flow paused until the same case passes a regression test.”
