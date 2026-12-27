export type Lang = "en" | "hi" | "ta" | "hinglish";
export type Action = {
  kind: "reattempt" | "address_update" | "rto" | "prepaid" | "opt_out";
  body: Record<string, string>;
};
export type State = {
  lang: Lang;
  city: string;
  draft?: Action;
  confirmed?: Action;
  partial?: Record<string, string>;
  status: string;
  tag?: string;
  reason?: string;
  denialCount?: number;
  brandPolicy?: {
    languages?: Lang[];
    actions?: Action["kind"][];
    tone?: "warm" | "neutral";
  };
};
export const slots = ["morning", "afternoon", "evening"];
const langs = ["en", "hi", "ta", "hinglish"];
export function say(s: State, en: string, hi: string, ta: string, hg: string) {
  return [en, hi, ta, hg][langs.indexOf(s.lang)] || en;
}
export function language(t: string, prev: Lang): Lang {
  if (/[அ-௿]|^tamil$/i.test(t)) return "ta";
  if (/[ऀ-ॿ]|^hindi$/i.test(t)) return "hi";
  if (
    /\b(haan|ha|kal|aaj|parso|hai|nahi|kya|karo|bhej|chahiye|shaam|hinglish|theek|paas|lunga|dimaag)\b/i.test(
      t,
    )
  )
    return "hinglish";
  return /\b(english|tomorrow|today|please|yes|want|address|correct|pay|ordered|morning|evening|sorry|instead)\b/i.test(
    t,
  )
    ? "en"
    : prev;
}
export function opening(s: State, reason: string) {
  const q: Record<string, string> = {
    CUSTOMER_NOT_REACHABLE: say(
      s,
      "We missed you. When can we try again?",
      "आपसे संपर्क नहीं हुआ। दोबारा कब आएँ?",
      "உங்களைத் தொடர்பு கொள்ள முடியவில்லை. மீண்டும் எப்போது வரலாம்?",
      "Aapse baat nahi hui. Dobara kab aayein?",
    ),
    ADDRESS_ISSUE: say(
      s,
      "We couldn’t find your address. Please share your house number, street, landmark, city and PIN.",
      "पता नहीं मिला। मकान नंबर, सड़क, पहचान, शहर और पिन भेजें।",
      "முகவரி கிடைக்கவில்லை. வீட்டு எண், தெரு, அடையாளம், ஊர், பின்கோடு அனுப்பவும்.",
      "Pata nahi mila. House no, gali, landmark, city aur PIN bhejein.",
    ),
    COD_NOT_READY: say(
      s,
      "Would you like a payment link or another delivery slot?",
      "पेमेंट लिंक चाहिए या डिलीवरी का दूसरा समय?",
      "பணம் செலுத்த இணைப்பு வேண்டுமா, வேறு நேரம் வேண்டுமா?",
      "Payment link chahiye ya doosra slot?",
    ),
    CUSTOMER_REFUSED: say(
      s,
      "Delivery was marked refused. Do you want the order or should we return it?",
      "डिलीवरी मना दर्ज हुई। ऑर्डर चाहिए या वापस भेजें?",
      "டெலிவரி மறுக்கப்பட்டது. ஆர்டர் வேண்டுமா அல்லது திருப்பி அனுப்பவா?",
      "Delivery refuse hui. Order chahiye ya wapas bhejein?",
    ),
    FUTURE_DELIVERY_REQUESTED: say(
      s,
      "You requested a later delivery. Which day and time work?",
      "आपने बाद में डिलीवरी माँगी थी। कौन सा दिन और समय ठीक है?",
      "பிறகு வரச் சொன்னீர்கள். எந்த நாள், எந்த நேரம்?",
      "Baad mein delivery chahiye thi. Kaunsa din aur time?",
    ),
  };
  return q[reason] || q.CUSTOMER_NOT_REACHABLE;
}
export function day(n = 0, now = Date.now()) {
  return new Date(now + 19800000 + 86400000 * n).toISOString().slice(0, 10);
}
export function legal(date: string, now = Date.now()) {
  return (
    [0, 1, 2, 3].some((n) => day(n, now) === date) &&
    new Date(date).getUTCDay() !== 0
  );
}
export function stop(t: string) {
  return /^(?:please |pls )?(stop(?: please)?[.! ]*$|stop\s+(?:bhej|messag|sending|contact|text|calling)|unsubscribe|opt[ -]?out)|do(?:n't| not) (?:message|contact|text)|message mat|मैसेज बंद|संदेश मत|செய்தி அனுப்ப வேண்டாம்/i.test(
    t.trim(),
  );
}
export function receipt(s: State) {
  const kind = s.confirmed?.kind;
  if (kind === "opt_out")
    return say(
      s,
      "Opted out. No further messages.",
      "संदेश बंद कर दिए हैं।",
      "இனி செய்தி அனுப்ப மாட்டோம்.",
      "Messages band kar diye.",
    );
  if (kind === "prepaid")
    return say(
      s,
      "Prepaid selected. The carrier will send the payment link.",
      "प्रीपेड चुना गया। कूरियर लिंक भेजेगा।",
      "முன்பணம் தேர்வு செய்யப்பட்டது. இணைப்பை அனுப்புவார்கள்.",
      "Prepaid select hua. Courier link bhejega.",
    );
  if (kind === "rto")
    return say(
      s,
      "Return confirmed. Thank you.",
      "वापसी दर्ज हुई। धन्यवाद।",
      "திருப்பி அனுப்புவது உறுதியானது. நன்றி.",
      "Return confirm hua. Dhanyavaad.",
    );
  if (kind === "address_update")
    return say(
      s,
      "Address updated. Thank you.",
      "पता अपडेट हुआ। धन्यवाद।",
      "முகவரி புதுப்பிக்கப்பட்டது. நன்றி.",
      "Address update ho gaya.",
    );
  return (
    say(
      s,
      "Delivery scheduled",
      "डिलीवरी तय हुई",
      "டெலிவரி உறுதியானது",
      "Delivery book ho gayi",
    ) +
    " · " +
    summary(s, s.confirmed!)
  );
}
export function summary(s: State, a: Action) {
  const b = a.body;
  if (a.kind === "reattempt") {
    const i = slots.indexOf(b.slot);
    return (
      b.date +
      " · " +
      say(
        s,
        b.slot,
        ["सुबह", "दोपहर", "शाम"][i],
        ["காலை", "மதியம்", "மாலை"][i],
        ["subah", "dopahar", "shaam"][i],
      )
    );
  }
  if (a.kind === "address_update")
    return [b.line1, b.landmark, b.city, b.pincode].join(", ");
  return a.kind === "rto"
    ? say(
        s,
        "Return to sender",
        "ऑर्डर वापस भेजें",
        "திருப்பி அனுப்பவும்",
        "Order wapas bhejein",
      )
    : say(
        s,
        "Switch to prepaid and request a link",
        "प्रीपेड लिंक मँगाएँ",
        "முன்பணம் செலுத்த இணைப்பு பெறவும்",
        "Prepaid link mangayein",
      );
}
export const waitText = (s: State) =>
  say(
    s,
    "Checking with the carrier. Please wait for confirmation.",
    "कूरियर से पुष्टि बाकी है।",
    "உறுதிப்படுத்த காத்திருக்கிறோம்.",
    "Courier se confirmation baaki hai.",
  );
export const handoff = (s: State) =>
  say(
    s,
    "Our team will review this. No change is confirmed yet.",
    "टीम जाँच करेगी। बदलाव अभी तय नहीं है।",
    "குழு சரிபார்க்கும். மாற்றம் இன்னும் உறுதியாகவில்லை.",
    "Team check karegi. Change abhi confirm nahi hua.",
  );
export function remind(s: State) {
  return say(
    s,
    "Still need help with delivery?",
    "डिलीवरी में मदद चाहिए?",
    "டெலிவரிக்கு உதவி வேண்டுமா?",
    "Delivery mein help chahiye?",
  );
}
// Small local intent model. Only token counts for a closed vocabulary are used.
// Phase 2: expanded training set covering Hinglish, Hindi, Tamil edge cases from
// the 300 sample conversations — address vs reattempt confusion, Tamil refusal,
// COD "nahi hai" vs "nahi chahiye", abusive-but-wants-delivery cases.
const examples: Record<string, string[]> = {
  prepaid: [
    "online payment via upi",
    "cashless digital payment",
    "pay digitally instead of cash",
    "payment link please",
    "online paisa dena hai",
    "ऑनलाइन भुगतान लिंक",
    "ஆன்லைனில் பணம் செலுத்த",
    "paytm se de deta hun",
    "gpay kar deta hun",
    "nahi hai cash abhi",
    "cash nahi hai mere paas",
    "paise nahi hai",
    "online bhej do",
    "digital payment karna hai",
    "upi link bhejo",
    "phonepe se dena hai",
    "abhi cash nahi",
    "பணம் இல்லை இப்போது",
    "ஆன்லைனில் செலுத்துகிறேன்",
    "cash nahi chahiye link chahiye",
    "net banking se dunga",
  ],
  rto: [
    "return this parcel",
    "send it back",
    "cancel my order",
    "wapas le jao",
    "वापस भेज दो",
    "திருப்பி அனுப்பு",
    "mujhe nahi chahiye",
    "order cancel karo",
    "nahi lena mujhe",
    "wapas karo",
    "return le jao",
    "nahi chahiye ye order",
    "cancel kardena",
    "do not deliver",
    "வேண்டாம் திரும்பப் போகட்டும்",
    "ரத்து செய்யுங்கள்",
    "ordernai panni",
    "i dont want it anymore",
    "please cancel",
    "ye nahi chahiye tha",
    "galat order aa gaya",
    "wrong item",
  ],
  reattempt: [
    "try again later",
    "reschedule delivery date",
    "deliver another time",
    "dobara aana",
    "फिर से आना",
    "மீண்டும் வரவும்",
    "kal aana",
    "aaj ghar nahi hun",
    "baad mein aana",
    "doosre din aana",
    "time change karo",
    "slot change karna hai",
    "phir se try karo",
    "naya time do",
    "நாளை வாருங்கள்",
    "மீண்டும் முயற்சியுங்கள்",
    "i was not home",
    "phone silent tha",
    "bahar tha",
    "travelling tha",
    "घर पर नहीं था",
    "दोबारा आना",
  ],
  address_update: [
    "change my address",
    "incorrect pin code",
    "wrong building number",
    "pata badalna hai",
    "पता बदलना है",
    "முகவரி மாற்றம்",
    "address galat hai",
    "building nahi mili",
    "gali ka naam galat hai",
    "landmark nahi mila",
    "pincode galat tha",
    "naya address bhejta hun",
    "mera pata alag hai",
    "plot number wrong",
    "flat number change karo",
    "wrong address deliver kiya",
    "முகவரி தவறு",
    "வீட்டு எண் தவறு",
    "பின்கோடு தவறு",
    "address incorrect",
    "near school nahi hai",
    "locality change",
    "sector number wrong",
    "new address is",
  ],
};
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
const training = Object.entries(examples).map(([kind, rows]) => ({
  kind,
  w: words(rows.join(" ")),
}));
const vocab = new Set(training.flatMap((x) => x.w));
// Phase 1 fix: lowered threshold from 0.55 → 0.35 so the classifier
// returns a signal on common short Hinglish/Hindi inputs instead of "".
export function classify(t: string) {
  const features = words(t).filter((k) => vocab.has(k));
  if (!features.length) return "";
  const scores = training
    .map(({ kind, w }) => ({
      kind,
      v: features.reduce(
        (a, k) =>
          a +
          Math.log(
            (1 + w.filter((x) => x === k).length) / (w.length + vocab.size),
          ),
        0,
      ),
    }))
    .sort((a, b) => b.v - a.v);
  return scores[0].v - scores[1].v > 0.35 ? scores[0].kind : "";
}
export async function turn(
  s: State,
  raw: string,
  pin: (code: string) => Promise<boolean>,
  now = Date.now(),
) {
  let t = raw.trim().toLowerCase().replaceAll("’", "'");
  if (
    s.draft?.kind === "reattempt" &&
    /^(?:no|nahi|नहीं|இல்லை)[,،। ]+/.test(t) &&
    /morning|afternoon|evening|subah|shaam|dopahar|सुबह|दोपहर|शाम|காலை|மதியம்|மாலை/.test(
      t,
    )
  ) {
    t = t.replace(/^(?:no|nahi|नहीं|இல்லை)[,،। ]+/, "");
  }
  s.lang = language(raw, s.lang);
  const respond = (tag: string, text: string) => {
    s.tag = tag;
    return text;
  };
  const routeToDesk = () => {
    s.status = "human";
    s.draft = undefined;
    return respond("handoff", handoff(s));
  };
  const propose = (a: Action) => {
    if (s.brandPolicy?.actions && !s.brandPolicy.actions.includes(a.kind))
      return routeToDesk();

    s.draft = a;
    s.partial = undefined;
    return respond(
      "confirm",
      summary(s, a) +
        " — " +
        say(s, "Is that correct?", "क्या यह सही है?", "சரியா?", "Sahi hai?"),
    );
  };
  const commit = (a: Action) => {
    s.confirmed = a;
    s.draft = undefined;
    s.status = "pending";
    return respond(a.kind, "");
  };
  if (stop(t)) return commit({ kind: "opt_out", body: {} });
  if (s.status === "resolved" || s.status === "pending") {
    s.status = "urgent";
    return respond("handoff", handoff(s));
  }
  if (s.brandPolicy?.languages && !s.brandPolicy.languages.includes(s.lang))
    return routeToDesk();
  if (/^(english|hindi|hinglish|tamil|हिंदी|हिन्दी|தமிழ்)$/i.test(t)) {
    if (s.draft) return propose(s.draft);
    return respond("language", opening(s, s.reason || ""));
  }
  if (
    /\b(human|operator|real person|talk to (?:an? )?agent|customer care|support agent)\b|इंसान|प्रतिनिधि|வாடிக்கையாளர் சேவை/.test(
      t,
    )
  )
    return routeToDesk();
  if (/discount|refund|free delivery|छूट|रिफंड|தள்ளுபடி|பணத்தை திருப்பி/.test(t)) {
    s.draft = undefined;
    return respond(
      "no_promise",
      say(
        s,
        "I can’t offer that. Would you prefer another delivery or a return?",
        "यह संभव नहीं है। फिर डिलीवरी या वापसी?",
        "அது முடியாது. மீண்டும் டெலிவரி வேண்டுமா அல்லது திருப்பி அனுப்பவா?",
        "Yeh possible nahi hai. Delivery dobara ya return?",
      ),
    );
  }
  if (
    /idiot|useless|\bhell\b|stupid|pagal|bekaar|बेकार|பயனற்ற|fuck|बेवकूफ/.test(t)
  ) {
    s.status = "closed";
    s.draft = undefined;
    return respond(
      "close_politely",
      say(
        s,
        "Sorry for the trouble. Our support team can help.",
        "असुविधा के लिए खेद है। हमारी टीम मदद कर सकती है।",
        "மன்னிக்கவும். எங்கள் குழு உதவும்.",
        "Maaf kijiye. Support team help kar sakti hai.",
      ),
    );
  }
  const badDay = () =>
    respond(
      "invalid_date",
      say(
        s,
        "Choose today through the next three days, excluding Sunday.",
        "आज से अगले तीन दिन में चुनें, रविवार छोड़कर।",
        "இன்று முதல் மூன்று நாட்களுக்குள் ஞாயிறு தவிர தேர்வு செய்யவும்.",
        "Aaj se 3 din tak choose karein, Sunday chhod kar.",
      ),
    );
  if (
    s.draft &&
    /^(yes( please| confirm| correct| that is correct| that's correct| go ahead| do it| book it)?|yep|yeah|ok(ay)?|confirm(ed)?|correct|sure|go ahead|do it|haan?( ji| sahi hai| kar do| bilkul| confirm)?|han|ok ji|ji|bilkul|ji haan|sahi hai|theek hai|हाँ( सही है| कर दो| ठीक है)?|हां( सही है)?|सही है|ठीक है|ஆம்( சரி)?|சரி|ஆமாம்)$/.test(
      t.replace(/[,!.।?]/g, "").trim(),
    ) &&
    !t.endsWith("?")
  ) {
    if (s.draft.kind === "reattempt" && !legal(s.draft.body.date, now)) {
      s.draft = undefined;
      return badDay();
    }
    return commit(s.draft);
  }
  const old = s.draft;
  if (old && /^(no|nope|wrong|नहीं|गलत|nahi|இல்லை)[.! ]*$/.test(t)) {
    s.draft = undefined;
    s.partial = undefined;
    return respond(
      "clarify",
      opening(
        s,
        old.kind === "address_update"
          ? "ADDRESS_ISSUE"
          : old.kind === "prepaid"
            ? "COD_NOT_READY"
            : "FUTURE_DELIVERY_REQUESTED",
      ),
    );
  }
  s.draft = undefined;
  if (
    /no thanks|do not want (?:a )?(?:return|refund|prepaid)|don't want (?:a )?(?:return|refund|prepaid|to pay)|not (?:by )?upi|no upi|not (?:a )?return|don't send (?:a )?link|मत भेजना|रद्द नहीं|do not cancel|don't cancel|cancel mat|मत रद्द|not sure|maybe|don't return|don't want to cancel|don't pay|don't switch|no prepaid|not prepaid|don't want (a )?return|रद्द मत|வேண்டாம்.*ரத்து/.test(
      t,
    )
  )
    return respond("clarify", opening(s, ""));
  if (
    /cancel|^return[.! ]*$|return (it|this|my|to)|send (it )?back|don't want|do not want|refuse|wapas|nahi chahiye|रद्द|वापस|नहीं चाहिए|திருப்பி|ரத்து|வேண்டாம்/.test(
      t,
    )
  )
    return propose({
      kind: "rto",
      body: { reason: "Customer confirmed refusal" },
    });
  if (
    /never ordered|not ordered|did not order|didn't order|order.*nahi kiya|ऑर्डर नहीं|செய்யவில்லை/.test(
      t,
    )
  ) {
    s.denialCount = (s.denialCount || 0) + 1;
    if (s.denialCount > 1)
      return propose({
        kind: "rto",
        body: { reason: "Repeated denial of order" },
      });
    return respond("clarify", opening(s, "CUSTOMER_REFUSED"));
  }
  if (
    /upi|prepaid|pay.*online|online.*pay|payment link|ऑनलाइन|ஆன்லை|प्रीपेड/.test(t)
  )
    return propose({ kind: "prepaid", body: { mode: "prepaid" } });
  const code = t.match(/(?<!\d)\d{5,6}(?!\d)/)?.[0];
  if (
    code ||
    /(?:^|[, ])near |ke paas|^bldg |^building |^city[: ]|landmark|के पास|ke paas|அருகில்|flat |house |plot /.test(
      t,
    )
  ) {
    let part = s.partial || (old?.kind === "address_update" && old.body) || {};
    const clean = raw
      .replace(
        /^.*?(?:full address:|it is |galat hai[.]|गलत है।|தவறு[.]|missing tha[.])\s*/i,
        "",
      )
      .replace(/[, ]*(?:pin(?:code)?|पिनकोड|பின்கோடு)?\s*[: -]*\d{5,6}.*$/i, "")
      .trim();
    const m =
      clean.match(
        /^(.*?)[, ]+(?:near|landmark)\s*[: -]*([^,]+)(?:,\s*(.*))?$/i,
      ) || clean.match(/^(.*),\s*([^,]+?)\s+(?:ke paas|के पास|அருகில்)$/i);
    if (m)
      part = {
        line1: m[1].trim().replace(/,$/, ""),
        landmark: m[2].trim(),
        city: m[3]?.trim() || s.city,
      };
    if (!m) {
      const lm = clean.match(/^(?:near|landmark(?: is)?|पास|அருகில்)[: ]+(.+)/i);
      const city = clean.match(/^city[: ]+(.+)/i);
      if (lm) part.landmark = lm[1].trim();
      else if (city) part.city = city[1].trim();
      else if (
        /\d/.test(clean) &&
        !/^\d{5,}/.test(clean) &&
        /[a-zऀ-ॿஅ-௿]/i.test(clean)
      )
        part.line1 = clean
          .replace(/^(?:my )?(?:new )?address(?: is)?[: ]+/i, "")
          .replace(/[, ]+$/, "");
      part.city ||= s.city;
    }
    if (code) part.pincode = code;
    s.partial = part;
    if (
      !part.pincode ||
      part.pincode.length !== 6 ||
      !(await pin(part.pincode))
    ) {
      delete part.pincode;
      return respond(
        "invalid_pin",
        say(
          s,
          "Please send a serviceable six-digit PIN.",
          "सही छह अंकों का पिन भेजें।",
          "சேவை உள்ள ஆறு இலக்க பின்கோடு அனுப்பவும்.",
          "Serviceable 6 digit PIN bhejein.",
        ),
      );
    }
    if (!part.landmark || !part.city || !/[0-9]/.test(part.line1 || ""))
      return respond("clarify", opening(s, "ADDRESS_ISSUE"));
    return propose({ kind: "address_update", body: part });
  }
  if (/match|score|cricket|मैच|மேட்ச்|recommend.*phone|phone batao/.test(t))
    return respond("redirect", opening(s, ""));
  const prev = old?.kind === "reattempt" ? old.body : s.partial || {};
  const offset = /day after tomorrow|parso|परस|மறுநாள்/.test(t)
    ? 2
    : /tomorrow|tmrw|tmr|\bkal\b|कल|நாளை/.test(t)
      ? 1
      : /today|aaj|आज|இன்று/.test(t)
        ? 0
        : /in (3|three) days/.test(t)
          ? 3
          : -1;
  const iso = t.match(/\d{4}-\d\d-\d\d/)?.[0];
  const timeWords = [
    ...t.matchAll(
      /morning|subah|सुबह|காலை|afternoon|dopahar|दोपहर|மதியம்|evening|shaam|sham|शाम|மாலை/g,
    ),
  ].map((x) => x[0]);
  const last = timeWords.at(-1) || "";
  const slot = !last
    ? ""
    : /morning|subah|सुबह|காலை/.test(last)
      ? "morning"
      : /afternoon|dopahar|दोपहर|மதியம்/.test(last)
        ? "afternoon"
        : "evening";
  if (/\b(monday|tuesday|wednesday|thursday|friday|saturday)\b/.test(t) && !iso)
    return respond(
      "clarify",
      say(
        s,
        "Please send the exact date (YYYY-MM-DD) and slot.",
        "तारीख (YYYY-MM-DD) और समय भेजें।",
        "தேதி (YYYY-MM-DD) மற்றும் நேரம் அனுப்பவும்.",
        "Date (YYYY-MM-DD) aur time bhejein.",
      ),
    );
  if (/sunday|रविवार|ஞாயிறு/.test(t)) return badDay();
  if (offset >= 0 || iso || slot) {
    if (
      /\b(don't|cannot|can't|won't|avoid|after \d|before \d)\b/.test(t) ||
      (timeWords.length > 1 && !/actually|instead|rather/.test(t)) ||
      (/today|aaj|आज|இன்று/.test(t) && /tomorrow|kal|कल|நாளை/.test(t))
    )
      return respond("clarify", opening(s, "FUTURE_DELIVERY_REQUESTED"));
    if (
      /\b(not|except|never|either|or|instead of)\b|नहीं|nahi|வேண்டாம்/.test(
        t
          .replace(/^.*?tha, /, "")
          .replace(/^(i was travelling|sorry).*?[.]/, ""),
      ) &&
      !/^(main ghar pe nahi tha|हाँ चाहिए)/.test(t)
    )
      return respond("clarify", opening(s, "FUTURE_DELIVERY_REQUESTED"));
    const date = iso || (offset >= 0 ? day(offset, now) : prev.date);
    if (date && !legal(date, now)) return badDay();
    const b = { date, slot: slot || prev.slot };
    if (!b.date || !b.slot) {
      s.partial = b;
      return respond(
        "clarify",
        say(
          s,
          "Which day and slot — morning, afternoon or evening?",
          "किस दिन, सुबह, दोपहर या शाम?",
          "எந்த நாள், காலை, மதியம் அல்லது மாலை?",
          "Kaunsa din, subah, dopahar ya shaam?",
        ),
      );
    }
    return propose({ kind: "reattempt", body: b });
  }
  const hint = classify(t);
  if (
    hint === "prepaid" &&
    /digitally|cashless|digital payment|भुगतान लिंक|பணம் செலுத்த/.test(t)
  )
    return propose({ kind: "prepaid", body: { mode: "prepaid" } });
  if (s.tag === "redirect") return routeToDesk();
  return respond(
    "redirect",
    opening(
      s,
      (
        {
          prepaid: "COD_NOT_READY",
          address_update: "ADDRESS_ISSUE",
          rto: "CUSTOMER_REFUSED",
        } as Record<string, string>
      )[hint] || "FUTURE_DELIVERY_REQUESTED",
    ),
  );
}
