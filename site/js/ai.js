/* AI analyst — bring your own key: Anthropic (Claude) or OpenAI (GPT). Keys never leave this browser except in
   requests sent straight to that provider's API (api.anthropic.com / api.openai.com). Session-only by default;
   "remember" stores the key in this browser. Each provider keeps its own key and model. */
(function () {
  const Z = window.ZETA, D = Z.D;
  const A = (Z.ai = {});
  const P = (A.PROVIDERS = {
    anthropic: { name: "Anthropic (Claude)", short: "Claude", host: "api.anthropic.com", store: "zeta.anthropic_key", ph: "sk-ant-…",
      rx: /^sk-ant-[A-Za-z0-9_\-]{20,}$/, bad: "That doesn't look like an Anthropic API key (sk-ant-…).",
      models: ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"],
      tip: "Haiku is fast and cheap; Sonnet and Opus write deeper dossiers.", keys: "https://console.anthropic.com/settings/keys" },
    openai: { name: "OpenAI (GPT)", short: "GPT", host: "api.openai.com", store: "zeta.openai_key", ph: "sk-proj-… or sk-…",
      rx: /^sk-(?!ant-)[A-Za-z0-9_\-]{20,}$/, bad: "That doesn't look like an OpenAI API key (sk-proj-… or sk-…).",
      models: ["gpt-5.6-luna", "gpt-6.2-sol", "gpt-6.2-astra"],
      tip: "Luna is fast and cheap; Sol and Astra write deeper dossiers. “Load my models” lists everything your key can use.", keys: "https://platform.openai.com/api-keys" },
  });
  const S = () => Z.store.get("settings", {});
  A.provider = () => (P[S().provider] ? S().provider : (A.keyFor("anthropic") || !A.keyFor("openai") ? "anthropic" : "openai"));
  A.keyFor = (p) => { try { return sessionStorage.getItem(P[p].store) || localStorage.getItem(P[p].store) || ""; } catch (e) { return ""; } };
  A.key = () => A.keyFor(A.provider());
  A.remembered = (p = A.provider()) => { try { return !!localStorage.getItem(P[p].store); } catch (e) { return false; } };
  /** guess the provider from a pasted key */
  A.detect = (k) => (/^sk-ant-/.test(k || "") ? "anthropic" : /^sk-/.test(k || "") ? "openai" : null);
  A.setKey = (k, remember, p) => {
    k = (k || "").trim(); p = p || A.detect(k) || A.provider();
    if (k && !P[p].rx.test(k)) throw new Error(P[p].bad);       // validate before touching the stored key
    try { sessionStorage.removeItem(P[p].store); localStorage.removeItem(P[p].store); } catch (e) {}
    if (!k) return p;
    (remember ? localStorage : sessionStorage).setItem(P[p].store, k);
    return p;
  };
  A.masked = (p = A.provider()) => { const k = A.keyFor(p); return k ? k.slice(0, p === "openai" ? 8 : 10) + "…" + k.slice(-4) : ""; };
  Object.defineProperty(A, "MODELS", { get: () => P[A.provider()].models.concat(S()["extra_models_" + A.provider()] || []).filter((v, i, a) => a.indexOf(v) === i) });
  A.model = (p = A.provider()) => S()["model_" + p] || (p === "anthropic" && S().model) || P[p].models[0];
  A.today = () => { const t = Z.store.get("ai_count", {}); return t.d === new Date().toISOString().slice(0, 10) ? t.n : 0; };
  const bump = () => { const d = new Date().toISOString().slice(0, 10), t = Z.store.get("ai_count", {}); Z.store.set("ai_count", { d, n: (t.d === d ? t.n : 0) + 1 }); };

  /** ask the provider which models this key can use (chat-capable ones only) */
  A.listModels = async (p = A.provider()) => {
    const key = A.keyFor(p); if (!key) throw new Error("Add a key first.");
    if (p === "openai") {
      const r = await fetch("https://api.openai.com/v1/models", { referrerPolicy: "no-referrer", credentials: "omit", headers: { Authorization: "Bearer " + key } });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(`OpenAI API ${r.status}: ${(j && j.error && j.error.message) || r.statusText}`);
      return (j.data || []).map((m) => m.id).filter((id) => /^(gpt-|o\d|chatgpt-)/.test(id) && !/(audio|realtime|transcribe|tts|image|search|embedding|moderation|instruct|codex)/.test(id)).sort().reverse();
    }
    const r = await fetch("https://api.anthropic.com/v1/models?limit=100", { referrerPolicy: "no-referrer", credentials: "omit",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(`Anthropic API ${r.status}: ${(j && j.error && j.error.message) || r.statusText}`);
    return (j.data || []).map((m) => m.id);
  };

  const SYSTEM = `You are ZETA's resident UAP analyst — part intelligence analyst, part scientist, part great storyteller.
You work inside ZETA, a UFO/UAP observatory that merges NUFORC, Larry Hatch's *U* database, NICAP, Project Blue Book unknowns,
Vallée's Magonia catalog and other historical chronologies, plus landmark case files and correlation layers (nuclear tests,
strategic sites, meteor showers, launches, Starlink era).
Rules:
- Lead with a one-line BLUF. Be concrete, vivid and readable, but rigorous.
- Ground claims in the CONTEXT provided. Cite reports as [#ID] and case files as [case:slug]. Never invent report IDs or figures.
- Separate what witnesses reported from what is established. Give conventional explanations their full weight
  (Starlink, Venus, lanterns, meteors, launches, aircraft, balloons, drones, flares) and say plainly when something
  remains unexplained after that.
- Witness reports are self-reported and unverified; catalogs differ in quality. Say so when it matters.
- Reports carry an Admiralty-style grade, e.g. B2: source reliability A–F (A completely reliable … F cannot be judged; E hoax-flagged)
  and information credibility 1–6 (1 confirmed by independent reports/instruments … 4 doubtful, 6 cannot be judged).
  Keep strangeness and credibility separate: weigh A–C / 1–3 reports most heavily.
- Neutral on contested claims (cover-ups, non-human origin): describe the evidence and the debate, don't advocate.
- Use short sections and bullets where they help. Keep it under ~450 words unless asked for more.`;

  A.call = async (messages, maxOut = 1800) => {
    const p = A.provider(), key = A.key(), model = A.model(p);
    if (!key) throw new Error("No AI key set. Add an Anthropic or OpenAI key in Settings — it stays in this browser.");
    const cap = +(S().ai_daily_cap ?? 50);
    if (cap && A.today() >= cap) throw new Error(`Daily AI limit reached (${cap} calls). Raise it in Settings.`);
    let r, j = null, answer = "";
    if (p === "openai") {
      r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", referrerPolicy: "no-referrer", credentials: "omit",
        headers: { Authorization: "Bearer " + key, "content-type": "application/json" },
        body: JSON.stringify({ model, max_completion_tokens: maxOut + 8000, messages: [{ role: "system", content: SYSTEM }, ...messages] }) });
      try { j = await r.json(); } catch (e) {}
      if (!r.ok) throw new Error(`OpenAI API ${r.status}: ${(j && j.error && j.error.message) || r.statusText}`);
      const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      answer = (Array.isArray(c) ? c.map((x) => x.text || "").join("") : c || "").trim();
    } else {
      r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", referrerPolicy: "no-referrer", credentials: "omit",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({ model, max_tokens: maxOut + 14000, system: SYSTEM, messages }) });
      try { j = await r.json(); } catch (e) {}
      if (!r.ok) throw new Error(`Anthropic API ${r.status}: ${(j && j.error && j.error.message) || r.statusText}`);
      answer = (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    }
    bump();
    if (!answer) throw new Error("The model returned no text — try a larger model or ask again.");
    return { answer, model: `${model} · ${P[p].short}` };
  };

  const rowsCtx = (rows, n = 25) => rows.slice(0, n).map((r) => `[#${r.id}] ${r.year || "?"}-${String(r.month || 0).padStart(2, "0")}-${String(r.day || 0).padStart(2, "0")} | ${r.location || "unknown place"} | src=${r.src} | shape=${r.shape} | class=${r.hynek} | signal=${r.signal} | grade=${r.rel}${r.cred} | engine=${r.ifo_top || "unexplained"} | ${(r.txt || "").slice(0, 240)}`).join("\n");
  async function statsCtx() {
    const ov = await Z.get("/api/overview", 3600e3);
    return [`Database: ${ov.total.toLocaleString()} primary records (${ov.all_rows.toLocaleString()} incl. cross-catalog duplicates), years ${ov.y_min}–${ov.y_max}, ${ov.geocoded.toLocaleString()} geocoded; ${ov.unexplained.toLocaleString()} not matched by the IFO engine; ${ov.qualified.toLocaleString()} graded A–C / 1–3.`,
      "By source: " + ov.by_src.map((s) => `${s.name} ${s.n.toLocaleString()}`).join(", "),
      "IFO engine top explanations: " + ov.ifo.slice(0, 8).map((x) => `${x.label} ${x.n.toLocaleString()}`).join(", "),
      "Hynek classes: " + Object.entries(ov.hynek).map(([k, v]) => `${k} ${v.toLocaleString()}`).join(", "),
      "Top countries: " + ov.countries.slice(0, 8).map((c) => `${c.name} ${c.n.toLocaleString()}`).join(", ")].join("\n");
  }
  async function caseCtx(q) {
    const ql = q.toLowerCase(), C = await D.json("cases.json");
    return C.filter((c) => (c.title + " " + c.location).toLowerCase().match(/[a-z]{4,}/g).some((w) => ql.includes(w)) || ql.includes(c.slug.split("-")[0])).slice(0, 4)
      .map((c) => `[case:${c.slug}] ${c.title} (${c.date}, ${c.location}) status=${c.status}. ${c.summary} Official: ${c.explanations[0].text} Conventional: ${c.explanations[1].text}`).join("\n");
  }
  const SKIP = new Set("what which where when show tell about there have were with that this from most many much does reports sightings sighting report ufos ufo".split(" "));

  A.ask = async ({ q, history = [], page, page_ctx, filters = {} }) => {
    const kws = (q.match(/[A-Za-z]{4,}/g) || []).filter((w) => !SKIP.has(w.toLowerCase())).slice(0, 8);
    let rows = [];
    if (kws.length) { try { const ids = await D.filter({ ...filters, q: kws.join(" OR ") }); rows = await D.withText(Array.from(ids.slice(0, 30)).map(D.row), 260); } catch (e) {} }
    let ctx = "STATS\n" + (await statsCtx());
    const cc = await caseCtx(q); if (cc) ctx += "\n\nCASE FILES\n" + cc;
    if (rows.length) ctx += "\n\nMATCHING REPORTS (highest signal first)\n" + rowsCtx(rows);
    if (/pursue|disclos|war\.gov|department of war|declassif|release|tranche|archives|rg ?615|aaro/i.test(q)) {
      const G = await D.json("gov.json");
      ctx += "\n\nGOVERNMENT RELEASES (PURSUE timeline)\n" + G.releases.map((r) => `Release ${String(r.n).padStart(2, "0")} ${r.date}: ${r.summary} (source: ${r.src})`).join("\n");
    }
    if (page) ctx += `\n\nUSER IS ON PAGE: ${page}`;
    if (page_ctx) ctx += `\nPAGE CONTEXT: ${JSON.stringify(page_ctx).slice(0, 3000)}`;
    const msgs = history.slice(-6).filter((h) => ["user", "assistant"].includes(h.role) && h.content).map((h) => ({ role: h.role, content: String(h.content).slice(0, 4000) }));
    msgs.push({ role: "user", content: `CONTEXT\n${ctx}\n\nQUESTION\n${q}` });
    return A.call(msgs);
  };
  A.assessReport = async (id) => {
    const r = await Z.report(id), a = r.analysis;
    const body = { id: r.id, src_name: r.src_name, year: r.year, month: r.month, day: r.day, hour: r.hour, minute: r.minute, location: r.location, region: r.region, cc: r.cc, lat: r.lat, lon: r.lon,
      shape: r.shape, duration_s: r.duration_s, desc: r.desc, ref: r.ref, credibility: r.credibility, strangeness: r.strangeness, witness: r.witness, flags: r.flags, hynek: r.hynek,
      engine_hypotheses: a.hypotheses, strangeness_factors: a.strange_why, qualification_admiralty: r.qual,
      sky_at_time: r.utc && r.lat != null ? Z.live.skyBodies(r.lat, r.lon, new Date(r.utc)) : null,
      same_night_nearby_reports: r.corroboration.slice(0, 10).map((x) => `[#${x.id}] ${x.km} km, ${x.location}: ${x.txt}`),
      same_event_other_catalogs: r.group.slice(0, 6).map((g) => `${g.id ? `[#${g.id}] ` : ""}${g.src_name}: ${g.txt}`), context: r.context.map((c) => c.text) };
    const prompt = "Produce an analyst assessment of this single report. Sections: BLUF; What was reported; Best conventional explanations (ranked, with why/why-not, using the sky data and context); What remains anomalous; Corroboration; Qualification (comment on the Admiralty grade — source reliability A–F and information credibility 1–6 — and whether you agree); What evidence would resolve it; Confidence (low/med/high) and a 0–100 'residual strangeness' number with one-line justification.\n\nREPORT JSON\n" + JSON.stringify(body).slice(0, 12000);
    return A.call([{ role: "user", content: prompt }], 1600);
  };
  A.assessCase = async (slug) => {
    const { case: c, near } = await Z.api("/api/case/" + slug);
    const prompt = "Write a compelling but rigorous intelligence-style dossier on this landmark case: BLUF; Timeline; Key witnesses & sensors; Competing explanations weighed; What the record does and doesn't support; How it shaped UFO history; 3 questions an investigator would still ask. Cite nearby database reports as [#ID] where relevant.\n\nCASE\n" + JSON.stringify(c) + "\n\nNEARBY REPORTS WITHIN 150 km AND ±1 YEAR\n" + rowsCtx(near.top, 15);
    return A.call([{ role: "user", content: prompt }], 1800);
  };
  A.test = async () => { try { const j = await A.call([{ role: "user", content: "Reply with exactly: ZETA online." }], 50); return { reply: j.answer, model: j.model }; } catch (e) { return { error: e.message }; } };
})();
