/* Analyst, Watchlist, Archives, Reports, Sources, Settings, Help */
(function () {
  const Z = window.ZETA, esc = Z.esc;

  Z.page("analyst", {
    title: "AI Analyst", section: "Investigate", crumb: "Investigate · Ask the archive", nofilters: false,
    async render(wrap) {
      const st = await Z.api("/api/status");
      const qs = ["What are the 10 most compelling cases with radar and visual confirmation?", "How did the shapes people report change after 1990, and why?",
        "Which reports mention car engines stalling, and what do they have in common?", "Is there evidence UFO reports cluster near nuclear facilities?",
        "Explain the Belgian wave and what was later debunked", "What share of 2020–2023 reports are likely Starlink?"];
      wrap.innerHTML = `<div class="grid g64" style="align-items:start">
        <div class="panel glow" style="min-height:70vh;display:flex;flex-direction:column">
          <div class="ph"><h3>Ask the archive</h3><span class="sub">${st.ai ? "model: " + esc(st.model) : '<a href="#/settings">add an Anthropic or OpenAI key in Settings</a> — optional'}</span></div>
          <div id="alog" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:12px;padding:4px"></div>
          <div style="display:flex;gap:8px;margin-top:10px"><textarea id="aq" style="flex:1;height:60px;resize:vertical" placeholder="Ask about any place, era, shape, witness type, case, or pattern. Current filters apply."></textarea><button class="btn pri" id="ago">Ask</button></div></div>
        <div class="panel"><div class="ph"><h3>Try asking</h3></div><div class="list">${qs.map((q) => `<div class="item" data-q="${esc(q)}" style="grid-template-columns:1fr"><div class="s" style="-webkit-line-clamp:3;color:#dbe4f5">${esc(q)}</div></div>`).join("")}</div>
          <div class="dim" style="font-size:12px;margin-top:12px">Answers are grounded in ZETA's own database: the analyst receives matching reports, statistics and case files, and cites reports as clickable <span class="mint">#IDs</span>.</div></div></div>`;
      const hist = [];
      const add = (role, html) => { const d = document.createElement("div"); d.className = "msg " + (role === "user" ? "u" : "a"); d.style.maxWidth = "96%"; d.innerHTML = html; Z.$("#alog").appendChild(d); Z.$("#alog").scrollTop = 1e9; return d; };
      const ask = async (q) => {
        if (!q.trim()) return; add("user", esc(q)); const w = add("a", '<span class="dots">Searching the archive</span>');
        try { const j = await Z.api("/api/ai/ask", { method: "POST", body: { q, history: hist.slice(-6), page: "AI Analyst", filters: Z.F } }); if (j.error) throw new Error(j.error);
          w.innerHTML = `<div class="ai">${Z.md(j.answer)}</div><div class="k" style="margin-top:6px">${esc(j.model)}</div>`; hist.push({ role: "user", content: q }, { role: "assistant", content: j.answer }); }
        catch (e) { w.innerHTML = `<span class="amb">${esc(e.message)}</span> ${/API key/.test(e.message) ? '<a href="#/settings">Settings →</a>' : ""}`; }
      };
      Z.$("#ago").onclick = () => { const q = Z.$("#aq").value; Z.$("#aq").value = ""; ask(q); };
      Z.$("#aq").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); Z.$("#ago").click(); } };
      Z.$$("[data-q]").forEach((e) => (e.onclick = () => ask(e.dataset.q)));
    },
  });

  Z.page("watch", {
    title: "Watchlist", section: "Investigate", icon: "watch", crumb: "Investigate · Reports you flagged", nofilters: true,
    async render(wrap) {
      const W = await Z.api("/api/watch");
      wrap.innerHTML = W.length ? `<div class="list">${W.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div><div class="m">added ${esc(r.ts)}</div></div><span></span></div>`).join("")}</div>`
        : `<div class="empty"><h2>Nothing flagged yet</h2><p>Open any report and press ☆ Add to watchlist.</p></div>`;
      Z.$$("[data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
    },
  });

  Z.page("disclosure", {
    title: "Disclosure 2026", section: "Library", icon: "archives", crumb: "Library · Government releases", nofilters: true,
    suggest: ["What has PURSUE actually released so far?", "Which PURSUE files involve military sensors?", "What's in the National Archives UAP collection?"],
    async render(wrap) {
      const J = await Z.api("/api/gov");
      const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const fdate = (d) => { const [y, m, dd] = d.split("-"); return `${+dd} ${M[+m - 1]} ${y}`; };
      wrap.innerHTML = `
      <div class="hero" style="min-height:0;padding:clamp(16px,4vw,28px) clamp(16px,4vw,30px)"><div class="scan"></div>
        <div class="herogrid" style="position:relative;z-index:3;display:grid;grid-template-columns:1.4fr 1fr;gap:24px;align-items:end">
          <div><div class="k">Presidential Unsealing and Reporting System for UAP Encounters</div>
            <h1 style="font:700 40px/1.05 var(--disp);color:#fff;margin:8px 0">The 2026 disclosure record</h1>
            <p class="muted" style="max-width:640px">Since 8 May 2026 the Department of War has published declassified UAP files in rolling tranches at WAR.GOV/UFO. In parallel, agencies are transferring UAP records to the National Archives' RG 615 collection under the FY2024 NDAA. The originals live on those sites — open them directly.</p>
            <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><a class="btn pri" href="https://www.war.gov/UFO/" target="_blank" rel="noopener noreferrer">Open WAR.GOV/UFO ↗</a><a class="btn" href="https://www.archives.gov/research/topics/uaps/rg-615" target="_blank" rel="noopener noreferrer">NARA RG 615 ↗</a><a class="btn" href="https://www.aaro.mil/" target="_blank" rel="noopener noreferrer">AARO ↗</a></div></div>
          <div class="grid g2"><div class="hudcard"><div class="k">PURSUE tranches</div><div class="bigstat">${J.releases.length}</div><div class="dim" style="font-size:11px">May → Nov 2026</div></div>
            ${J.files.length ? `<div class="hudcard"><div class="k">File links indexed</div><div class="bigstat">${Z.fmt(J.files.length)}</div><div class="dim" style="font-size:11px">${[...new Set(J.files.map((f) => f.agency))].join(" · ")}</div></div>` : `<div class="hudcard"><div class="k">Official archives</div><div class="bigstat">3</div><div class="dim" style="font-size:11px">WAR.GOV · NARA · AARO</div></div>`}</div></div></div>
      <div class="ph" style="margin-top:22px"><h3 style="font-size:18px">PURSUE release timeline</h3><span class="sub">Department of War · WAR.GOV/UFO</span></div>
      <div class="grid g4" id="grel"></div>
      ${J.files.length ? `<div class="panel" style="margin-top:18px"><div class="ph"><h3>File browser</h3><span class="sub">document, video, image and audio links indexed at build time</span>
        <div class="r"><select id="fag"><option value="">All agencies</option>${[...new Set(J.files.map((f) => f.agency))].map((a) => `<option>${esc(a)}</option>`).join("")}</select>
        <select id="fk"><option value="">All types</option><option value="document">Documents</option><option value="video">Videos</option><option value="image">Images</option><option value="audio">Audio</option><option value="catalog">NARA catalog</option></select>
        <input type="text" id="fq" placeholder="filter by name…" style="width:200px"></div></div><div id="gfiles"></div></div>` : ""}`;
      Z.$("#grel").innerHTML = J.releases.map((r) => `<div class="panel" style="border-top:2px solid ${r.n >= 7 ? "#ffb547" : "#5df2a0"}">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><div class="bigstat" style="font-size:34px">${String(r.n).padStart(2, "0")}</div><span class="mono dim">${fdate(r.date)}</span></div>
        <div class="k" style="margin:6px 0">${r.files ? Z.fmt(r.files) + (r.n === 3 ? "+" : "") + " files" : "files: see site"}</div>
        <div class="muted" style="font-size:12.5px">${esc(r.summary)}</div><div class="dim mono" style="font-size:10px;margin-top:8px">${esc(r.src)}</div></div>`).join("");
      if (J.files.length) {
        const ICON = { document: "📄", video: "🎞", image: "🖼", audio: "🎙", catalog: "🗂", archive: "🗜" }, F = { agency: "", kind: "", q: "" };
        const safe = (u) => (/^https:\/\//i.test(u) ? u : "#");
        const draw = () => {
          const fs = J.files.filter((f) => (!F.agency || f.agency === F.agency) && (!F.kind || f.kind === F.kind) && (!F.q || f.title.toLowerCase().includes(F.q.toLowerCase())));
          Z.$("#gfiles").innerHTML = d3.groups(fs, (f) => f.agency + " · " + f.release).map(([rel, xs]) => `<div class="k" style="margin:14px 0 6px">${esc(rel)} · ${xs.length}</div>
            <div class="grid g3">${xs.slice(0, 300).map((f) => `<a class="item" style="grid-template-columns:auto 1fr" href="${esc(safe(f.url))}" target="_blank" rel="noopener noreferrer">
              <span style="font-size:20px">${ICON[f.kind] || "🔗"}</span><div><div class="t" style="font-size:12.5px">${esc(f.title)}</div><div class="m">${esc(f.kind)} · ${esc(new URL(safe(f.url), location.href).hostname)}</div></div></a>`).join("")}</div>`).join("") || '<div class="muted">Nothing matches.</div>';
        };
        Z.$("#fag").onchange = (e) => { F.agency = e.target.value; draw(); };
        Z.$("#fk").onchange = (e) => { F.kind = e.target.value; draw(); };
        let tq; Z.$("#fq").oninput = (e) => { clearTimeout(tq); tq = setTimeout(() => { F.q = e.target.value; draw(); }, 200); };
        draw();
      }
      Z.pageCtx = { releases: J.releases, files_indexed: J.files.length };
    },
  });

  const ARCH = [
    ["Government", [
      ["WAR.GOV/UFO — PURSUE releases (2026)", "https://www.war.gov/UFO/", "Department of War rolling releases of declassified UAP files (PDFs, videos, images) under the Presidential Unsealing and Reporting System for UAP Encounters, since May 2026."],
      ["National Archives — UAP Records Collection (RG 615)", "https://www.archives.gov/research/topics/uaps", "Records agencies must transfer under the FY2024 NDAA, added on a rolling basis, plus legacy Blue Book series."],
      ["National Archives — UAP bulk download", "https://www.archives.gov/research/catalog/catalog-bulk-downloads/uap-bulk-download", "JSON catalog exports and zipped digital copies for machine processing."],
      ["AARO — All-domain Anomaly Resolution Office", "https://www.aaro.mil/", "DoD office for UAP analysis: official imagery, case resolutions, historical report."],
      ["NASA UAP independent study", "https://science.nasa.gov/uap/", "NASA's study team report on data quality and scientific approach."],
      ["UK National Archives — MoD UFO files", "https://www.nationalarchives.gov.uk/explore-the-collection/explore-by-time-period/postwar/ufo-reports/", "Ministry of Defence UFO desk files, released 2008–2013."],
      ["GEIPAN (France, CNES)", "https://www.geipan.fr/en", "France's official UAP office — investigated cases with A/B/C/D classification and downloadable database files."],
      ["Library and Archives Canada — UFOs", "https://www.canada.ca/en/library-archives/collection/research-help/science-technology/ufos.html", "Federal UFO records 1947–early 1980s (DND, Transport, NRC, RCMP)."],
      ["Arquivo Nacional (Brazil) — OVNI fund", "https://www.gov.br/arquivonacional/pt-br/canais_atendimento/imprensa/noticias/conheca-o-fundo-sobre-ovnis-do-arquivo-nacional", "Brazilian Air Force UFO records, searchable via SIAN."],
    ]],
    ["Document troves", [
      ["The Black Vault — Project Blue Book", "https://www.theblackvault.com/documentarchive/project-blue-book/", "~130,000 searchable pages of Sign, Grudge and Blue Book files."],
      ["The Black Vault — CIA UFO collection", "https://www.theblackvault.com/documentarchive/ufos-the-central-intelligence-agency-cia-collection/", "CIA's declassified UFO records gathered by FOIA."],
      ["Internet Archive — Canadian UFO documents", "https://archive.org/details/CanadaUFO", "~8,000 pages of declassified Canadian documents."],
      ["NICAP", "https://www.nicap.org/", "Case directories and documents from the 1956–1980 civilian investigation committee."],
    ]],
    ["Databases & datasets", [
      ["NUFORC", "https://nuforc.org/", "The largest open public-report database (150k+)."],
      ["UPDB — Unexplained Phenomena Database", "https://updb.app/", "Aggregates ~300k reports incl. NUFORC, MUFON, Blue Book, NICAP, UK, Canada, Brazil."],
      ["Larry Hatch *U* database", "https://sites.google.com/view/ufodb/home", "18k curated global cases with credibility and strangeness ratings."],
      ["CUFOS / UFOCAT", "https://www.cufos.org/", "Hynek's Center for UFO Studies; UFOCAT-2023 catalog description and scanned journals."],
      ["Enigma Labs", "https://www.enigmalabs.io/", "Modern structured sighting app & database (proprietary)."],
      ["Hugging Face — NUFORC scrape", "https://huggingface.co/datasets/kcimc/NUFORC", "147,890 reports with full narratives (Jan 2024)."],
      ["Hugging Face — UPDB", "https://huggingface.co/datasets/findjammer/updb", "UPDB export used by ZETA's optional collector."],
    ]],
    ["Open source on GitHub", [
      ["richgel999/ufo_data — “Dataset of the Damned”", "https://github.com/richgel999/ufo_data", "Hatch, Magonia, NICAP, Blue Book unknowns, chronologies, nuclear tests — ZETA's backbone."],
      ["timothyrenner/nuforc_sightings_data", "https://github.com/timothyrenner/nuforc_sightings_data", "Scraper + geocoder for NUFORC."],
      ["rfordatascience/tidytuesday (2023-06-20)", "https://github.com/rfordatascience/tidytuesday/tree/main/data/2023/2023-06-20", "Cleaned, geocoded NUFORC with time zones — ZETA's NUFORC feed."],
      ["jamsoft/uap-data-vis-tool", "https://github.com/jamsoft/uap-data-vis-tool", "Desktop visualiser for UPDB + Hatch (318k events)."],
      ["RR0/uDb", "https://github.com/RR0/uDb", "Reader for Hatch's original DOS binary database."],
      ["Sky360", "https://github.com/Sky360-Repository", "Open-source all-sky UAP monitoring stations."],
    ]],
    ["Science & sensors", [
      ["Galileo Project (Harvard)", "https://projects.iq.harvard.edu/galileo", "Multi-sensor observatories conducting an aerial census."],
      ["Project Hessdalen", "https://www.hessdalen.org/", "Long-running instrumented study of the Hessdalen lights."],
    ]],
  ];
  Z.page("archives", {
    title: "Archives", section: "Library", crumb: "Library · Where the records live", nofilters: true,
    async render(wrap) {
      wrap.innerHTML = ARCH.map(([sec, items]) => `<div class="ph" style="margin-top:18px"><h3 style="font-size:18px">${sec}</h3></div>
        <div class="grid g3">${items.map(([t, u, d]) => `<a class="panel linkcard" href="${u}" target="_blank" rel="noopener noreferrer" style="display:block">
        <div style="font:700 15px var(--disp);color:#fff">${esc(t)} <span class="mint">↗</span></div><div class="muted" style="font-size:12.5px;margin-top:6px">${esc(d)}</div><div class="mono dim" style="font-size:10.5px;margin-top:8px">${esc(u.replace(/^https?:\/\//, "").slice(0, 60))}</div></a>`).join("")}</div>`).join("");
    },
  });

  Z.page("reports", {
    title: "Reports", section: "Library", crumb: "Library · Exportable briefs", nofilters: true,
    async render(wrap) {
      wrap.innerHTML = `<div class="grid g4">
        <div class="panel glow"><div class="k">Global</div><h3 style="font:700 18px var(--disp);color:#fff">Analytic brief</h3><p class="muted" style="font-size:12.5px">Sources, verdicts, qualification, holiday & meteor effects, nuclear-test test, top states, highest-signal records.</p><button class="btn pri" id="rb">Generate</button></div>
        <div class="panel"><div class="k">Single report</div><h3 style="font:700 18px var(--disp);color:#fff">Sighting dossier</h3><p class="muted" style="font-size:12.5px">Open any report → <b>Export dossier</b>. Includes the AI assessment if you ran one.</p></div>
        <div class="panel"><div class="k">Landmark</div><h3 style="font:700 18px var(--disp);color:#fff">Case file</h3><p class="muted" style="font-size:12.5px">Open a case file → <b>Export</b>. Includes nearby database reports and AI dossier.</p></div>
        <div class="panel"><div class="k">Area</div><h3 style="font:700 18px var(--disp);color:#fff">Area report</h3><p class="muted" style="font-size:12.5px">Map → click a spot → <b>Export area report</b>.</p></div></div>
        <div class="panel" style="margin-top:16px"><div class="ph"><h3>Made this session</h3><span class="sub">generated in your browser — nothing is uploaded</span></div><div id="rl"></div></div>`;
      const list = () => { const L2 = Z.exports || []; Z.$("#rl").innerHTML = L2.length ? `<table class="t"><tr><th>File</th><th>Size</th><th></th></tr>${L2.map((f) => `<tr><td>${esc(f.file)}</td><td class="mono">${f.kb} KB</td><td><a class="btn sm" href="${f.url}" target="_blank" rel="noopener noreferrer">Open</a> <a class="btn sm" href="${f.url}" download="${esc(f.file)}">Download</a></td></tr>`).join("")}</table>` : '<div class="muted">No exports yet.</div>'; };
      Z.$("#rb").onclick = async (e) => { e.target.disabled = true; const j = await Z.api("/api/export", { method: "POST", body: { kind: "brief" } }); e.target.disabled = false; window.open(j.url, "_blank"); list(); };
      list();
    },
  });

  Z.page("sources", {
    title: "Sources", section: "System", crumb: "System · Where the data comes from", nofilters: true,
    async render(wrap) {
      const j = await Z.api("/api/sources"), st = await Z.api("/api/status");
      wrap.innerHTML = `<div class="panel glow"><div class="ph"><h3>Data snapshot</h3><span class="sub">built ${esc((st.built || "").replace("T", " "))} · ${Z.fmt(st.rows)} reports fused from ${Z.fmt(st.all_rows)} catalog rows</span></div>
        <div class="muted" style="font-size:13px">This is the public web edition: the catalogs were collected, de-duplicated, geocoded, scored and graded once, then published as static files. Nothing is collected from your browser. The full desktop edition (and the code that builds this data) is on GitHub.</div></div>
        <div class="panel" style="margin-top:16px;overflow:auto"><table class="t" id="stab"></table></div>`;
      Z.$("#stab").innerHTML = `<tr><th>Source</th><th>Rows</th><th>Geocoded</th><th>Collected</th></tr>` + j.sources.filter((s) => s.rows).map((s) => `<tr>
        <td><b>${esc(s.name)}</b><div class="dim" style="font-size:11.5px">${esc(s.desc || "")}</div></td>
        <td class="mono">${Z.fmt(s.rows)}</td><td class="mono">${Z.fmt(s.geocoded)}</td><td class="mono dim" style="white-space:nowrap">${esc((s.last_run || "").slice(0, 10))}</td></tr>`).join("");
    },
  });

  Z.page("settings", {
    title: "Settings", section: "System", crumb: "System · Key, voice & privacy", nofilters: true,
    async render(wrap) {
      const j = await Z.api("/api/settings");
      const s = j.settings, P = j.providers[j.provider];
      wrap.innerHTML = `<div class="grid g2" style="align-items:start">
        <div class="panel glow"><div class="ph"><h3>AI analyst</h3><span class="sub">optional · bring your own key</span></div>
          <div class="seg" id="sprov" role="tablist" style="margin-bottom:10px">${Object.entries(j.providers).map(([k, v]) => `<button type="button" data-p="${k}" class="${k === j.provider ? "on" : ""}">${esc(v.name)}${v.key ? ' <span class="mint">●</span>' : ""}</button>`).join("")}</div>
          <div class="muted" style="font-size:12.5px;margin:0 0 10px">Your key stays in <b>this browser</b> and is sent only to <span class="mono">${esc(P.host)}</span>, straight from your browser. By default it's forgotten when you close the tab. ${P.key ? `Current: <span class="mono mint">${esc(P.key)}</span>${P.remembered ? " (remembered on this device)" : " (this session only)"}` : `No ${esc(P.name)} key yet — <a href="${P.keys}" target="_blank" rel="noopener noreferrer">get one ↗</a>. Everything else works without it.`}</div>
          <div style="display:flex;gap:6px"><input type="password" id="skey" placeholder="${esc(P.ph)}" autocomplete="off" spellcheck="false" style="flex:1"><button class="btn pri" id="ssave">Save</button></div>
          <label class="pill2" style="display:flex;margin:8px 0"><input type="checkbox" id="srem"> Remember on this device <span class="dim" style="margin-left:6px;font-size:11px">(only on a private computer)</span></label>
          <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><button class="btn sm" id="stest">Test connection</button>${P.key ? '<button class="btn sm" id="sclear">Forget key</button><button class="btn sm" id="slist">Load my models</button>' : ""}</div><div id="sres" style="margin-top:8px"></div>
          <div class="k" style="margin-top:16px">Model</div>
          <div style="display:flex;gap:6px;margin-top:6px"><select id="smodel" style="flex:1">${j.models.map((m) => `<option ${j.model === m ? "selected" : ""}>${esc(m)}</option>`).join("")}${j.models.includes(j.model) ? "" : `<option selected>${esc(j.model)}</option>`}</select>
            <input id="scustom" placeholder="or type a model id" autocomplete="off" spellcheck="false" style="width:42%"></div>
          <div class="dim" style="font-size:11.5px;margin-top:4px">${esc(P.tip)} You pay the provider directly for what you use.</div>
          <div class="grid g2" style="margin-top:14px"><div><div class="k">Daily AI call cap</div><input type="number" id="scap" min="0" value="${s.ai_daily_cap ?? 50}" style="width:100%;margin-top:6px"><div class="dim" style="font-size:11px">0 = unlimited. Protects your bill.</div></div>
          <div><div class="k">Used today</div><div class="bigstat" style="font-size:30px">${j.ai_today ?? 0}</div></div></div></div>
        <div class="panel"><div class="ph"><h3>Experience</h3></div>
          <div class="k">Narrator voice (tours)</div><div style="display:flex;gap:6px;margin-top:6px"><select id="svoice" style="flex:1">${(j.voices || []).map(([k, l]) => `<option value="${k}" ${Z.store.get("voice", (j.voices[0] || [""])[0]) === k ? "selected" : ""}>${esc(l)}</option>`).join("")}<option value="browser">Browser voice</option></select><button class="btn sm" id="svtest">▶ Hear it</button></div>
          <div class="dim" style="font-size:11.5px;margin-top:4px">Neural narration is pre-recorded and served with the site — no third-party voice service is called.</div>
          <label class="pill2" style="display:flex;margin:12px 0 6px"><input type="checkbox" id="ssnd" ${Z.store.get("sound", false) ? "checked" : ""}> Ambient soundscape on start</label>
          <div class="k" style="margin-top:10px">Map style</div><select id="sbase" style="margin:6px 0 4px">${Object.entries(Z.BASEMAPS).map(([k, b]) => `<option value="${k}" ${Z.store.get("basemap", "esri-dark") === k ? "selected" : ""}>${b.name}</option>`).join("")}</select>
          <div class="dim" style="font-size:11.5px;margin-bottom:8px">Map tiles load from Esri or OpenStreetMap (they see your IP, like any map). “Offline vector” uses no outside tiles at all.</div>
          <label class="pill2" style="display:flex;margin:6px 0"><input type="checkbox" id="satt" ${Z.store.get("attract", false) ? "checked" : ""}> Attract mode — run the demo on a loop after 2 minutes idle (kiosk / booth)</label>
          <label class="pill2" style="display:flex;margin:6px 0"><input type="checkbox" id="smot" ${document.body.classList.contains("reduce") ? "checked" : ""}> Reduce motion</label>
          <div class="ph" style="margin-top:16px"><h3>Privacy</h3></div>
          <div class="muted" style="font-size:12.5px">No accounts, cookies, analytics or trackers. Your watchlist, game scores, sighting log and settings live only in this browser. Location is used only when you press “Use my location”, and never leaves your device except as coordinates you choose to check.</div>
          <button class="btn sm" id="swipe" style="margin-top:10px">Erase everything ZETA stored in this browser</button></div></div>`;
      const post = (b) => Z.api("/api/settings", { method: "POST", body: b });
      Z.$$("#sprov [data-p]").forEach((b) => (b.onclick = () => post({ provider: b.dataset.p }).then(() => Z.rerender())));
      Z.$("#ssave").onclick = async () => { const k = Z.$("#skey").value.trim(); if (!k) return; try { await post({ key: k, remember: Z.$("#srem").checked }); Z.$("#skey").value = ""; Z.toast((Z.ai.detect(k) === "openai" ? "OpenAI" : "Anthropic") + " key saved"); Z.rerender(); } catch (e) { Z.toast(esc(e.message)); } };
      Z.$("#skey").onkeydown = (e) => { if (e.key === "Enter") Z.$("#ssave").click(); };
      if (Z.$("#sclear")) Z.$("#sclear").onclick = async () => { await post({ key: "", provider: j.provider }); Z.toast("Key forgotten"); Z.rerender(); };
      Z.$("#stest").onclick = async () => { Z.$("#sres").innerHTML = '<span class="dots">Testing</span>'; const r = await Z.api("/api/ai/test", { method: "POST" }); Z.$("#sres").innerHTML = r.error ? `<span class="amb">${esc(r.error)}</span>` : `<span class="mint">✓ ${esc(r.reply)} (${esc(r.model)})</span>`; };
      if (Z.$("#slist")) Z.$("#slist").onclick = async () => {
        Z.$("#sres").innerHTML = '<span class="dots">Asking the provider</span>';
        try { const list = await Z.api("/api/ai/models", { method: "POST" }); await post({ extra_models: list }); Z.toast(`${list.length} models available to your key`); Z.rerender(); }
        catch (e) { Z.$("#sres").innerHTML = `<span class="amb">${esc(e.message)}</span>`; } };
      Z.$("#smodel").onchange = (e) => post({ model: e.target.value }).then(() => Z.toast("Model set"));
      Z.$("#scustom").onkeydown = (e) => { const v = e.target.value.trim(); if (e.key === "Enter" && /^[A-Za-z0-9._:\-\/]{2,80}$/.test(v)) post({ model: v }).then(() => { Z.toast("Model set"); Z.rerender(); }); };
      Z.$("#scap").onchange = (e) => post({ ai_daily_cap: Math.max(0, +e.target.value || 0) }).then(() => Z.toast("Daily cap saved"));
      Z.$("#svoice").onchange = (e) => Z.store.set("voice", e.target.value);
      Z.$("#svtest").onclick = () => Z.audio.play("sample", Z.$("#svoice").value, "Welcome to ZETA. Something is out there — let's find out what.");
      Z.$("#sbase").onchange = (e) => { Z.store.set("basemap", e.target.value); Z.toast("Map style saved"); };
      Z.$("#ssnd").onchange = (e) => Z.store.set("sound", e.target.checked);
      Z.$("#smot").onchange = () => Z.$("#btnMotion").click();
      Z.$("#satt").onchange = (e) => { Z.store.set("attract", e.target.checked); Z.toast(e.target.checked ? "Attract mode on" : "Attract mode off"); };
      Z.$("#swipe").onclick = () => { if (!confirm("Erase your watchlist, game progress, sighting log, settings and any saved API key from this browser?")) return;
        try { Object.keys(localStorage).filter((k) => k.startsWith("zeta.")).forEach((k) => localStorage.removeItem(k)); Object.keys(sessionStorage).filter((k) => k.startsWith("zeta.") || k.startsWith("zl.")).forEach((k) => sessionStorage.removeItem(k)); } catch (e) {}
        Z.toast("Erased"); setTimeout(() => location.reload(), 600); };
    },
  });

  Z.page("help", {
    title: "Help", section: "System", crumb: "System · Quick start & glossary", nofilters: true,
    async render(wrap) {
      wrap.innerHTML = `<div class="help panel" style="max-width:1100px">
      <div class="k">Quick start</div><h2 style="margin-top:6px">Five minutes with ZETA</h2>
      <ol><li><b>Command</b> is the overview: the glowing globe shows report density (height) and strangeness (colour). Click a bar or slice anywhere to filter.</li>
      <li>Use the <b>filter bar</b> (era, verdict, class, shape, source, country) — it applies to every page. Search with <kbd>/</kbd>.</li>
      <li>Open any report for its <b>dossier</b>: the IFO engine's ranked explanations, the computed sky at that moment, same-night corroboration and context (bases, launches, nuclear tests, meteor showers).</li>
      <li><b>Globe</b> → press <b>Time-lapse</b> to watch eight decades of sightings sweep the planet. <b>Map</b> → click anywhere for an area analysis.</li>
      <li><b>Disclosure 2026</b> tracks the Department of War PURSUE releases and the National Archives UAP collection, with links straight to the originals.</li>
      <li><b>Qualification (A1–F6)</b> — every report carries an Admiralty-style grade: source reliability A–F (catalog curation, witness type, instruments) and information credibility 1–6 (independent similar reports nearby that night, other catalogs, radar, multiple witnesses). It's separate from <i>signal</i> on purpose: strange ≠ credible. Use <b>◆ Qualified only</b> in the filter bar, or click the matrix on Command.</li>
      <li><b>Field Guide</b> — 3D specimen drawer of craft types, the reported cast of beings, Hynek's encounter scale, behaviors, the five observables, an effects atlas, crash legends and Build-a-sighting.</li>
      <li><b>Witness View</b> — stand where the witness stood: the real sky for that minute, with the object rebuilt and animated. Open it from any report.</li>
      <li><b>What did I just see?</b> — enter place, time, direction and motion; ZETA checks satellites, Starlink trains, launches, planets, weather and past reports.</li>
      <li><b>Documentary tours</b> — narrated globe fly-throughs with natural neural voices (pick one in Settings or on the tour).</li>
      <li><b>IFO or UFO?</b> now has a Daily challenge (same five for everyone, shareable result), a Hynek classifier mode, ranks and collectible specimen cards.</li>
      <li><b>Case Files</b> hold 51 landmark incidents as full dossiers; <b>Sky Check</b> rebuilds any witness's sky; <b>IFO or UFO?</b> tests your eye.</li>
      <li>Optional: add your own Anthropic or OpenAI key in <b>Settings</b> to unlock the <b>AI analyst</b> — the glowing orb bottom-right knows which page you're on. The key stays in your browser.</li></ol>
      <h2>Web edition</h2><p>Everything runs in your browser from a static snapshot of the data — there is no server and no account. Searches, filters, maps and statistics are computed on your device. Live checks (weather, launches, satellites) call free public services directly: Open-Meteo, The Space Devs and CelesTrak. Your watchlist, scores and settings stay in this browser; erase them any time in Settings.</p>
      <h2>The scores</h2>
      <p><b class="mint">Explained (0–100)</b> — how strongly a report matches a conventional cause. Rules look for tell-tales (“string of evenly spaced lights” after May 2019 → Starlink; orange flickering lights that drift and burn out → lanterns; seconds-long streaks near a shower peak → meteors) and, where time and place are known, compute whether Venus, Jupiter or Sirius were actually up and in the direction described.</p>
      <p><b class="rose">Strangeness (0–100)</b> — what makes a report hard to dismiss: radar, trained or multiple witnesses, physical traces, EM effects, close range, landing, entities, extreme maneuvers; for Hatch records, his own credibility and strangeness ratings.</p>
      <p><b style="color:#ffd36b">Signal</b> = strangeness × (1 − explained). High signal means strange <i>and</i> not explained by the usual suspects. It is a triage score, not a verdict.</p>
      <h2>Hynek classes</h2>
      <p><b>NL</b> nocturnal lights · <b>DD</b> daylight discs · <b>RV</b> radar-visual · <b>CE1</b> close encounter · <b>CE2</b> physical effects (traces, EM, injuries) · <b>CE3</b> entities seen · <b>CE4</b> abduction reports.</p>
      <h2>Data & honesty</h2>
      <p>Reports are self-reported and unverified. Catalogs overlap — ZETA links the same event across catalogs (same day, within 75 km) and counts it once. Geocoding uses GeoNames places; records without precise places are placed at city, region or country level. US per-capita figures use the 2020 census. NUFORC volume reflects who reports (mostly the US), not where things happen.</p>
      <h2>Sources</h2><p>NUFORC (via TidyTuesday 2023), Larry Hatch's *U* database, Vallée's Magonia, NICAP, Project Blue Book unknowns (Berliner), Johnson, Eberhart, Van Overmeire, RR0, Wonders in the Sky, Dolan, Hall, Fawcett, Scully and trace cases via <a href="https://github.com/richgel999/ufo_data" target="_blank" rel="noopener noreferrer">richgel999/ufo_data</a>; optional full NUFORC and UPDB via Hugging Face. Star catalog from d3-celestial (Hipparcos), planetary positions from Astronomy Engine and PyEphem, satellites via CelesTrak + satellite.js, places from GeoNames (CC-BY), base maps © Esri / OpenStreetMap contributors.</p>
      <h2>Keyboard</h2><p><kbd>/</kbd> search · <kbd>Esc</kbd> close panels</p></div>${Z.neatCard()}`;
    },
  });
})();
