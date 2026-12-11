/* ZETA core: router, API, filters, starfield, drawer, AI orb, sound */
(function () {
  const Z = (window.ZETA = { pages: {}, order: [], state: {}, cache: {}, pageCtx: null, cleanup: [] });
  const mq = matchMedia("(max-width: 820px)");
  Z.isMobile = () => mq.matches;
  Z.lite = () => mq.matches || matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  Z.$ = $; Z.$$ = $$;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  Z.esc = esc;
  Z.fmt = (n) => (n == null ? "—" : Number(n).toLocaleString());
  Z.store = {
    get(k, d) { try { const v = localStorage.getItem("zeta." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("zeta." + k, JSON.stringify(v)); } catch (e) {} },
  };
  Z.dstr = (r) => {
    if (!r.year) return "undated";
    const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    let s = (r.day ? r.day + " " : "") + (r.month ? M[r.month - 1] + " " : "") + r.year;
    if (r.hour != null) s += ` · ${String(r.hour).padStart(2, "0")}:${String(r.minute || 0).padStart(2, "0")}`;
    return s;
  };
  Z.sigColor = (v) => d3.interpolateRgbBasis(["#2b3a63", "#3fd6ff", "#5df2a0", "#ffd36b", "#ff5d8f"])(Math.min(1, (v || 0) / 90));
  Z.rgba = (c, a) => { const x = d3.color(c); x.opacity = a; return x.formatRgb(); };
  Z.sigBadge = (v) => { const c = Z.sigColor(v); return `<div class="sig" style="background:linear-gradient(140deg,${Z.rgba(c, 0.28)},${Z.rgba(c, 0.06)});box-shadow:inset 0 0 0 1px ${Z.rgba(c, 0.5)},0 0 18px ${Z.rgba(c, 0.18)};color:${c}">${Math.round(v || 0)}</div>`; };
  Z.hyTag = (h) => (h ? `<span class="tag ${h.startsWith("CE") ? "ce" : h === "RV" ? "vi" : ""}">${h}</span>` : "");
  Z.REL = { A: "Completely reliable", B: "Usually reliable", C: "Fairly reliable", D: "Not usually reliable", E: "Unreliable (hoax-flagged)", F: "Reliability cannot be judged" };
  Z.CRED = { 1: "Confirmed by other sources", 2: "Probably true", 3: "Possibly true", 4: "Doubtful", 5: "Improbable", 6: "Cannot be judged" };
  Z.qTag = (rel, cred) => { if (!rel) return ""; const lvl = rel === "E" || cred === 5 ? "e" : "ABC".includes(rel) && cred <= 3 ? (rel === "A" || cred === 1 ? "a" : "b") : rel === "F" || cred === 6 ? "f" : "d";
    return `<span class="tag qg q${lvl}" title="Source: ${Z.REL[rel]} · Information: ${Z.CRED[cred]}">${rel}${cred}</span>`; };
  Z.ifoTag = (t) => (t ? `<span class="tag ok">${esc(t)}</span>` : `<span class="tag warn">Unexplained</span>`);

  // ---------------------------------------------------------------- API
  Z.api = async (path, opt = {}) => {
    const o = { headers: { "Content-Type": "application/json" }, ...opt };
    if (o.body && typeof o.body !== "string") o.body = JSON.stringify(o.body);
    const r = await fetch(path, o);
    let j;
    try { j = await r.json(); } catch (e) { throw new Error("Server error " + r.status); }
    if (!r.ok && j && j.error) throw new Error(j.error);
    return j;
  };
  Z.get = async (path, ttl = 60000) => {
    const c = Z.cache[path];
    if (c && Date.now() - c.t < ttl) return c.v;
    const v = await Z.api(path);
    Z.cache[path] = { t: Date.now(), v };
    return v;
  };
  Z.toast = (msg, ms = 2600) => {
    const t = document.createElement("div");
    t.className = "toast"; t.innerHTML = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };

  // ---------------------------------------------------------------- filters
  Z.F = Object.assign({ y0: "", y1: "", ifo: "", hynek: "", shape: "", src: "", cc: "", q: "", qual: "" }, Z.store.get("filters", {}));
  Z.qs = (extra = {}) => {
    const o = { ...Z.F, ...extra };
    const p = Object.entries(o).filter(([k, v]) => v !== "" && v != null).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
    return p.join("&");
  };
  Z.setF = (patch) => { Object.assign(Z.F, patch); Z.store.set("filters", Z.F); Z.renderFilters(); Z.rerender(); };
  const ERAS = [["All time", "", ""], ["Pre-1947", "", "1946"], ["Blue Book era", "1947", "1969"], ["1970–1999", "1970", "1999"], ["2000–2018", "2000", "2018"], ["Starlink era", "2019", ""]];
  Z.renderFilters = () => {
    const el = $("#filters"), pg = Z.pages[Z.cur];
    if (!pg || pg.nofilters) { el.style.display = "none"; return; }
    el.style.display = "flex";
    const era = ERAS.find((e) => e[1] === (Z.F.y0 || "") && e[2] === (Z.F.y1 || ""));
    const ref = Z.ref || { sources: {}, countries: {} };
    el.innerHTML = `<span class="lbl">Era</span>${ERAS.map((e) => `<span class="chip ${era && era[0] === e[0] ? "on" : ""}" data-era="${e[1]}|${e[2]}">${e[0]}</span>`).join("")}
      <span class="yr"><input type="number" id="fy0" placeholder="from" value="${Z.F.y0}"><span class="dim">–</span><input type="number" id="fy1" placeholder="to" value="${Z.F.y1}"></span>
      <span class="lbl" style="margin-left:8px">Verdict</span>
      ${[["All", ""], ["Unexplained", "unexplained"], ["Explained", "explained"]].map(([l, v]) => `<span class="chip v ${Z.F.ifo === v ? "on" : ""}" data-ifo="${v}">${l}</span>`).join("")}
      <span class="chip q ${Z.F.qual === "1" ? "on" : ""}" data-qual="1" title="Admiralty grade A–C source reliability and 1–3 information credibility">◆ Qualified only</span>
      ${Z.F.rel || Z.F.cred ? `<span class="chip on" data-clearg="1">Grade ${esc(Z.F.rel || "")}${esc(Z.F.cred || "")} <span class="x">✕</span></span>` : ""}
      <select id="fhy"><option value="">Any class</option>${["NL", "DD", "RV", "CE1", "CE2", "CE3", "CE4"].map((h) => `<option ${Z.F.hynek === h ? "selected" : ""}>${h}</option>`).join("")}</select>
      <select id="fsh"><option value="">Any shape</option>${["light", "triangle", "disk", "sphere", "orb", "circle", "fireball", "cigar", "oval", "formation", "rectangle", "chevron", "diamond", "tic-tac", "changing", "flash"].map((s) => `<option ${Z.F.shape === s ? "selected" : ""}>${s}</option>`).join("")}</select>
      <select id="fsrc"><option value="">All sources</option>${Object.entries(ref.sources).map(([k, v]) => `<option value="${k}" ${Z.F.src === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>
      <select id="fcc"><option value="">All countries</option>${Object.entries(ref.countries).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => `<option value="${k}" ${Z.F.cc === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>
      ${Z.F.region ? `<span class="chip on" data-clearreg="1">${esc(Z.F.region)} <span class="x">✕</span></span>` : ""}
      ${Z.F.q ? `<span class="chip on" data-clearq="1">“${esc(Z.F.q)}” <span class="x">✕</span></span>` : ""}
      ${Object.values(Z.F).some((v) => v) ? `<span class="chip" data-reset="1">Reset</span>` : ""}`;
    $$("[data-era]", el).forEach((c) => (c.onclick = () => { const [a, b] = c.dataset.era.split("|"); Z.setF({ y0: a, y1: b }); }));
    $$("[data-ifo]", el).forEach((c) => (c.onclick = () => Z.setF({ ifo: c.dataset.ifo })));
    $$("[data-qual]", el).forEach((c) => (c.onclick = () => Z.setF({ qual: Z.F.qual === "1" ? "" : "1" })));
    $$("[data-clearg]", el).forEach((c) => (c.onclick = () => Z.setF({ rel: "", cred: "" })));
    $("#fy0", el).onchange = (e) => Z.setF({ y0: e.target.value });
    $("#fy1", el).onchange = (e) => Z.setF({ y1: e.target.value });
    $("#fhy", el).onchange = (e) => Z.setF({ hynek: e.target.value });
    $("#fsh", el).onchange = (e) => Z.setF({ shape: e.target.value });
    $("#fsrc", el).onchange = (e) => Z.setF({ src: e.target.value });
    $("#fcc", el).onchange = (e) => Z.setF({ cc: e.target.value });
    const cq = $("[data-clearq]", el); if (cq) cq.onclick = () => { $("#q").value = ""; Z.setF({ q: "" }); };
    const cr = $("[data-clearreg]", el); if (cr) cr.onclick = () => Z.setF({ region: "" });
    const rs = $("[data-reset]", el); if (rs) rs.onclick = () => { $("#q").value = ""; Z.setF({ y0: "", y1: "", ifo: "", hynek: "", shape: "", src: "", cc: "", q: "", region: "", qual: "", rel: "", cred: "" }); };
  };

  // ---------------------------------------------------------------- router
  const ICON = {
    command: '<path d="M3 12 12 3l9 9"/><path d="M5 10v10h14V10"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    explorer: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    patterns: '<path d="M3 3v18h18"/><path d="m7 15 4-6 4 4 5-8"/>',
    corr: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M9.5 9.5l5 5M17 7h.01M7 17h.01"/>',
    cases: '<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    sky: '<path d="M12 3v2M12 19v2M3 12h2M19 12h2"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    game: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M16 12h.01M18 14h.01"/>',
    analyst: '<path d="M12 3a7 7 0 0 1 7 7c0 3-2 5-4 6v3H9v-3c-2-1-4-3-4-6a7 7 0 0 1 7-7z"/><path d="M9 21h6"/>',
    archives: '<path d="M4 6h16v4H4zM6 10v10h12V10"/><path d="M10 14h4"/>',
    reports: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h7M9 17h7"/>',
    watch: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    sources: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1A2 2 0 1 1 4.3 17l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1A2 2 0 1 1 7.3 4.3l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.5"/>',
  };
  Z.icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ""}</svg>`;
  Z.page = (id, def) => { Z.pages[id] = { id, ...def }; Z.order.push(id); };

  function renderNav() {
    const secs = {};
    Z.order.forEach((id) => { const p = Z.pages[id]; (secs[p.section] = secs[p.section] || []).push(p); });
    $("#nav").innerHTML = Object.entries(secs).map(([s, ps]) => `<div class="navsec">${s}</div>` + ps.map((p) => `<div class="nav" data-go="${p.id}">${Z.icon(p.icon || p.id)}<span>${p.title}</span>${p.badge ? `<span class="badge" id="badge-${p.id}"></span>` : ""}</div>`).join("")).join("");
    $$("[data-go]").forEach((n) => (n.onclick = () => (location.hash = "#/" + n.dataset.go)));
  }
  Z.go = (h) => (location.hash = h);
  Z.rerender = () => route(true);
  let lastHash = null;
  async function route(force) {
    const h = location.hash.replace(/^#\/?/, "") || "command";
    if (!force && h === lastHash) return;
    lastHash = h;
    const [id, ...rest] = h.split("/");
    const pg = Z.pages[id] || Z.pages.command;
    Z.closeDrawer(); if (Z.closeCase) Z.closeCase();
    Z.cleanup.forEach((f) => { try { f(); } catch (e) {} });
    Z.cleanup = [];
    Z.cur = pg.id;
    Z.pageCtx = null;
    $$(".nav").forEach((n) => n.classList.toggle("on", n.dataset.go === pg.id));
    document.body.classList.remove("navopen");
    $$("#tabs [data-tab]").forEach((t) => t.classList.toggle("on", t.dataset.tab === pg.id));
    document.body.dataset.page = pg.id;
    $("#ptitle").textContent = pg.title;
    $("#crumb").textContent = pg.crumb || pg.section;
    $("#chatctx").textContent = "Guide · " + pg.title;
    const v = $("#view");
    v.className = pg.full ? "full" : "";
    v.innerHTML = "";
    v.scrollTop = 0;
    Z.renderFilters();
    const wrap = document.createElement("div");
    wrap.className = "page"; if (pg.full) wrap.style.height = "100%";
    v.appendChild(wrap);
    try { await pg.render(wrap, rest.join("/")); if (Z.isMobile()) Z.mobilePanels(wrap); }
    catch (e) { console.error(e); wrap.innerHTML = `<div class="empty"><h2>Something went sideways</h2><p class="muted">${esc(e.message)}</p></div>`; }
  }
  // ------------------------------------------------------------ NEATLABS™ — who built this
  Z.NEAT = {
    site: "https://neatlabs.ai", book: "https://calendly.com/security360llc", github: "https://github.com/neatlabs-ai",
    linkedin: "https://www.linkedin.com/company/neatlabs-ai",
    tools: [["INTELCAST", "Live OSINT board", "https://intelcast.neatlabs.ai"], ["NIGHTWATCH", "Daily intel & threat brief", "https://neatlabs.ai/nightwatch"]],
  };
  const ext = (href, label, cls = "btn sm") => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${label}</a>`;
  /** the "built by NEATLABS" card — used on Command, Help and Sources */
  Z.neatCard = () => `<div class="panel neat" style="margin-top:16px">
    <div class="neat-in"><div class="neat-mark" aria-hidden="true">N</div>
      <div style="flex:1;min-width:240px"><div class="k">Built by NEATLABS™</div>
        <h3 style="margin:4px 0 6px;font:700 20px var(--disp);color:#fff">Applied AI &amp; security, built by practitioners.</h3>
        <div class="muted" style="font-size:13px;max-width:640px">ZETA is a NEATLABS™ build. NEATLABS designs and ships intelligence, OSINT, cyber and AI platforms — fast, analyst-grade, and open source where it can be. If you want something like this for your mission or your data, let's talk.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${ext(Z.NEAT.site, "Visit neatlabs.ai ↗", "btn sm pri")}${ext(Z.NEAT.book, "Book a call ↗")}${ext(Z.NEAT.github, "GitHub ↗")}${ext(Z.NEAT.linkedin, "LinkedIn ↗")}</div></div>
      <div class="neat-tools"><div class="k">More free from NEATLABS</div>${Z.NEAT.tools.map(([n, d, u]) => `<a href="${u}" target="_blank" rel="noopener"><b>${n}</b><span>${d}</span><i>↗</i></a>`).join("")}</div></div></div>`;
  Z.onLeave = (f) => Z.cleanup.push(f);
  /** phones: big overlay control panels start collapsed to a one-line header with a toggle */
  Z.mobilePanels = (root) => {
    $$(".gpanel", root).forEach((p) => {
      const st = p.getAttribute("style") || "";
      if (!/width:\s*3\d\dpx|width:\s*4\d\dpx|max-width:\s*4\d\dpx/.test(st) || p.id === "ghex" || p.id === "marea" || p.classList.contains("gp-col")) return;
      p.classList.add("gp-col");
      const b = document.createElement("button"); b.className = "gp-tog"; b.type = "button"; b.setAttribute("aria-label", "Show controls"); b.textContent = "▾";
      b.onclick = (e) => { e.stopPropagation(); p.classList.toggle("open"); b.textContent = p.classList.contains("open") ? "▴" : "▾"; };
      p.prepend(b);
    });
  };

  // ---------------------------------------------------------------- starfield
  function stars() {
    const c = $("#stars"), x = c.getContext("2d");
    let W, H, S = [], shoot = null;
    const rs = () => { W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; S = Array.from({ length: Z.lite() ? 140 : 420 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + 0.2, p: Math.random() * 6.28, s: 0.3 + Math.random() * 1.4, z: Math.random() })); };
    rs(); addEventListener("resize", rs);
    let mx = 0, my = 0; addEventListener("mousemove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    let t = 0;
    let frame = 0, cleared = false;
    (function loop() {
      frame++;
      const idle = document.hidden || document.body.classList.contains("lowfx");
      if (idle && !cleared) { x.clearRect(0, 0, W, H); cleared = true; }
      if (!idle) cleared = false;
      if (!idle && frame % 2 === 0 && !document.body.classList.contains("reduce")) {
        t += 0.016; x.clearRect(0, 0, W, H);
        for (const s of S) {
          const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.s + s.p));
          x.fillStyle = `rgba(${200 + 55 * s.z | 0},${215 + 40 * s.z | 0},255,${a * (0.35 + s.z * 0.6)})`;
          x.beginPath(); x.arc(s.x - mx * 30 * s.z * devicePixelRatio, s.y - my * 30 * s.z * devicePixelRatio, s.r * devicePixelRatio, 0, 6.28); x.fill();
        }
        if (!shoot && Math.random() < 0.004) shoot = { x: Math.random() * W, y: Math.random() * H * 0.5, vx: 9 + Math.random() * 6, vy: 3 + Math.random() * 3, l: 1 };
        if (shoot) {
          const g = x.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 14, shoot.y - shoot.vy * 14);
          g.addColorStop(0, `rgba(180,255,220,${shoot.l})`); g.addColorStop(1, "rgba(180,255,220,0)");
          x.strokeStyle = g; x.lineWidth = 2 * devicePixelRatio; x.beginPath(); x.moveTo(shoot.x, shoot.y); x.lineTo(shoot.x - shoot.vx * 14, shoot.y - shoot.vy * 14); x.stroke();
          shoot.x += shoot.vx * devicePixelRatio; shoot.y += shoot.vy * devicePixelRatio; shoot.l -= 0.015; if (shoot.l <= 0) shoot = null;
        }
      }
      requestAnimationFrame(loop);
    })();
  }

  // ---------------------------------------------------------------- sound (WebAudio ambient)
  const snd = { on: false };
  Z.sound = {
    toggle() {
      snd.on = !snd.on;
      $("#btnSound").classList.toggle("on", snd.on);
      if (snd.on) this.start(); else this.stop();
      Z.store.set("sound", snd.on);
    },
    start() {
      if (!snd.ctx) snd.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const C = snd.ctx; C.resume();
      snd.master = C.createGain(); snd.master.gain.value = 0; snd.master.connect(C.destination);
      snd.master.gain.linearRampToValueAtTime(0.16, C.currentTime + 3);
      const lp = C.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700; lp.connect(snd.master);
      snd.oscs = [55, 82.4, 110, 164.8, 220.5].map((f, i) => {
        const o = C.createOscillator(); o.type = i % 2 ? "sine" : "triangle"; o.frequency.value = f;
        const g = C.createGain(); g.gain.value = 0.12 / (i + 1);
        const lfo = C.createOscillator(); lfo.frequency.value = 0.05 + i * 0.03; const lg = C.createGain(); lg.gain.value = 0.05 / (i + 1);
        lfo.connect(lg); lg.connect(g.gain); lfo.start(); o.connect(g); g.connect(lp); o.start(); return [o, lfo];
      });
    },
    stop() { if (!snd.ctx) return; const C = snd.ctx; snd.master.gain.linearRampToValueAtTime(0, C.currentTime + 1); const os = snd.oscs; setTimeout(() => os && os.forEach(([o, l]) => { o.stop(); l.stop(); }), 1200); },
    ping(f = 880, d = 0.5) {
      if (!snd.on || !snd.ctx) return; const C = snd.ctx, o = C.createOscillator(), g = C.createGain();
      o.frequency.value = f; o.type = "sine"; g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.18, C.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, C.currentTime + d);
      o.connect(g); g.connect(C.destination); o.start(); o.stop(C.currentTime + d + 0.05);
    },
  };

  // ---------------------------------------------------------------- tooltip
  const tip = () => $("#tip");
  Z.tipShow = (e, html) => { const t = tip(); t.innerHTML = html; t.style.opacity = 1; const x = Math.min(innerWidth - 340, e.clientX + 14); t.style.left = x + "px"; t.style.top = e.clientY + 14 + "px"; };
  Z.tipHide = () => (tip().style.opacity = 0);

  // ---------------------------------------------------------------- drawer (report detail)
  Z.closeDrawer = () => { $("#drawer").classList.remove("open"); $("#scrim").classList.remove("on"); };
  Z.openDrawer = (headHtml, bodyHtml) => { $("#dh").innerHTML = headHtml; $("#db").innerHTML = bodyHtml; $("#drawer").classList.add("open"); $("#scrim").classList.add("on"); $("#db").scrollTop = 0; };
  Z.openReport = async (id) => {
    Z.openDrawer(`<div class="dots">Loading report</div>`, "");
    let r;
    try { r = await Z.api("/api/report/" + id); } catch (e) { Z.openDrawer("Error", esc(e.message)); return; }
    const a = r.analysis;
    Z.sound.ping(660, 0.6);
    const flags = (r.flags || []).map((f) => `<span class="tag ce">${f}</span>`).join(" ");
    const wit = (r.witness || []).map((f) => `<span class="tag vi">${f}</span>`).join(" ");
    const hyp = a.hypotheses.length ? a.hypotheses.map((h) => `<div class="hyp"><div>${esc(h.label)}</div><div class="meter"><i style="width:0" data-w="${h.score}"></i></div><div class="mono">${h.score}</div><div class="why">${h.why.map(esc).join(" · ")}</div></div>`).join("") : `<div class="muted">No conventional explanation matched this report's details.</div>`;
    const ctx = (r.context || []).map((c) => `<span class="tag ${c.kind === "nuke" ? "ce" : c.kind === "site" ? "vi" : "cyan"}">${esc(c.text)}</span>`).join(" ");
    const cor = r.corroboration.length ? r.corroboration.map((x) => `<div class="item" data-rid="${x.id}"><span class="tag">${x.km} km</span><div><div class="t">${esc(x.location || "")}</div><div class="s">${esc(x.txt || "")}</div></div><span class="mono dim">${x.hour != null ? String(x.hour).padStart(2, "0") + "h" : ""}</span></div>`).join("") : `<div class="muted">No other reports within 250 km on the same night (±1 day).</div>`;
    const grp = r.group.length ? r.group.map((g) => `<div class="item" data-rid="${g.id}"><span class="tag vi">${esc(g.src_name)}</span><div class="s">${esc(g.txt || "")}</div><span></span></div>`).join("") : "";
    const head = `<div style="flex:1"><div class="k">${esc(r.src_name)} · #${r.id}</div>
      <div style="font:700 22px var(--disp);color:#fff;margin:4px 0">${esc(r.location || "Unknown location")}</div>
      <div class="mono muted" style="font-size:12px">${Z.dstr(r)} ${r.utc ? `· UTC ${r.utc.slice(11, 16)}` : ""} · shape: ${esc(r.shape)} ${r.duration_s ? "· " + Math.round(r.duration_s) + " s" : ""}</div>
      <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${Z.hyTag(r.hynek)} ${Z.ifoTag(r.ifo_top)} ${r.qual ? Z.qTag(r.qual.rel, r.qual.cred) : ""} ${r.credibility ? `<span class="tag">Hatch cred ${r.credibility}/15</span>` : ""} ${r.strangeness ? `<span class="tag">Hatch strange ${r.strangeness}/15</span>` : ""}</div></div>
      <div style="text-align:right">${Z.sigBadge(a.signal)}<div class="k" style="margin-top:6px">signal</div></div>
      <button class="iconbtn" data-act="close">✕</button>`;
    const body = `
      <div class="quote ${(r.desc || r.summary || "").length > 700 ? "clamp" : ""}" id="dq">${esc(r.desc || r.summary || "(no description)").replace(/&lt;br\s*\/?&gt;/g, "<br>")}</div>
      ${(r.desc || r.summary || "").length > 700 ? `<button class="btn sm ghost" style="margin-top:6px" data-act="clamp">Read full account ↓</button>` : ""}
      ${r.ref ? `<div class="mono dim" style="font-size:11px;margin-top:6px">Ref: ${esc(String(r.ref).replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1"))}</div>` : ""}
      <div class="grid g3" style="margin-top:16px">
        <div class="panel kpi"><div class="k">Strangeness</div><div class="v">${a.strange}</div><div class="meter warm" style="margin-top:8px"><i data-w="${a.strange}"></i></div></div>
        <div class="panel kpi"><div class="k">Explained score</div><div class="v">${a.explained}</div><div class="meter" style="margin-top:8px"><i data-w="${a.explained}"></i></div></div>
        <div class="panel kpi"><div class="k">Signal (what's left)</div><div class="v" style="color:${Z.sigColor(a.signal)}">${a.signal}</div><div class="d">strangeness × (1 − explained)</div></div>
      </div>
      ${r.qual ? `<div class="panel" style="margin-top:14px"><div class="ph"><h3>Qualification</h3><span class="sub">Admiralty-style grade · source vs. information, kept separate from strangeness</span></div>
        <div class="grid g2">
          <div style="display:grid;grid-template-columns:64px 1fr;gap:12px;align-items:start"><div class="qbig q${"AB".includes(r.qual.rel) ? "a" : r.qual.rel === "C" ? "b" : r.qual.rel === "E" ? "e" : r.qual.rel === "F" ? "f" : "d"}">${r.qual.rel}</div>
            <div><div class="k">Source reliability</div><div style="font:700 15px var(--disp);color:#fff">${esc(r.qual.rel_desc)}</div>${r.qual.rel_why.map((w) => `<div class="dim" style="font-size:12px">◆ ${esc(w)}</div>`).join("")}</div></div>
          <div style="display:grid;grid-template-columns:64px 1fr;gap:12px;align-items:start"><div class="qbig q${r.qual.cred <= 2 ? "a" : r.qual.cred === 3 ? "b" : r.qual.cred === 5 ? "e" : r.qual.cred === 6 ? "f" : "d"}">${r.qual.cred}</div>
            <div><div class="k">Information credibility</div><div style="font:700 15px var(--disp);color:#fff">${esc(r.qual.cred_desc)}</div>${r.qual.cred_why.map((w) => `<div class="dim" style="font-size:12px">◆ ${esc(w)}</div>`).join("")}</div></div></div>
        <div class="dim" style="font-size:11px;margin-top:8px">Grades the report, not the claim. A–C / 1–3 counts as qualified. Signal says how strange it is; this says how much weight it can bear.</div></div>` : ""}
      <div class="panel" style="margin-top:14px"><div class="ph"><h3>Conventional explanations</h3><span class="sub">IFO engine · transparent rules</span></div>${hyp}</div>
      <div class="grid g2" style="margin-top:14px">
        <div class="panel"><div class="ph"><h3>What makes it strange</h3></div>${a.strange_why.length ? a.strange_why.map((s) => `<div class="pill2">◆ ${esc(s)}</div>`).join("<br>") : `<div class="muted">Nothing beyond a light in the sky.</div>`}
          <div style="margin-top:10px">${wit} ${flags}</div></div>
        <div class="panel"><div class="ph"><h3>Sky at that moment</h3><span class="sub">${r.utc ? "computed" : "needs time + place"}</span><div class="r">${r.lat != null && r.utc ? `<button class="btn sm" id="dSky">Open in Sky Check</button>` : ""}</div></div>
          ${r.lat != null && r.utc ? `<canvas id="dDome" width="600" height="600" style="width:100%;max-width:300px;display:block;margin:0 auto"></canvas>` : `<div class="muted">This record lacks an exact time or location for a sky reconstruction.</div>`}</div>
      </div>
      ${ctx ? `<div class="panel" style="margin-top:14px"><div class="ph"><h3>Context</h3></div>${ctx}</div>` : ""}
      <div class="panel" style="margin-top:14px"><div class="ph"><h3>Same-night corroboration</h3><span class="sub">±1 day · 250 km</span></div><div class="list">${cor}</div></div>
      ${grp ? `<div class="panel" style="margin-top:14px"><div class="ph"><h3>Same event in other catalogs</h3></div><div class="list">${grp}</div></div>` : ""}
      ${r.lat != null ? `<div class="panel" style="margin-top:14px;padding:0;overflow:hidden"><div id="dMap" style="height:240px"></div></div>` : ""}
      <div class="grid g2" style="margin-top:14px">
        <div class="panel"><div class="ph"><h3>Live checks</h3><span class="sub">weather · launches · satellites</span><div class="r"><button class="btn sm" id="dLive">Run checks</button></div></div><div id="dLiveOut" class="muted" style="font-size:12.5px">Pulls the actual weather at that hour, any rocket launches within 6 hours, and bright satellites or Starlink trains overhead (satellites only for reports from the last 14 days).</div></div>
        <div class="panel"><div class="ph"><h3>Reports like this one</h3><span class="sub">text similarity across all catalogs</span></div><div id="dSim" class="list"><div class="dots muted">Finding look-alikes</div></div></div></div>
      <div class="panel glow" style="margin-top:14px"><div class="ph"><h3>AI analyst assessment</h3><div class="r"><button class="btn pri sm" id="dAI">Assess this report</button></div></div><div id="dAIout" class="ai muted">Get a structured BLUF, ranked explanations, what's anomalous and what would resolve it.</div></div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
        <button class="btn" id="dWatch">${r.watched ? "★ On watchlist" : "☆ Add to watchlist"}</button>
        <button class="btn" id="dExp">Export dossier (HTML)</button>
        <button class="btn pri" id="dWit">◎ 3D Witness View</button>
        <button class="btn" id="dPost">Postcard</button>
        ${r.lat != null ? `<button class="btn" id="dNear">Area analysis here</button>` : ""}
      </div>`;
    Z.openDrawer(head, body);
    setTimeout(() => $$("#db .meter i").forEach((i) => (i.style.width = i.dataset.w + "%")), 60);
    $$("#db [data-rid]").forEach((el) => (el.onclick = () => Z.openReport(el.dataset.rid)));
    let aiText = null;
    $("#dAI").onclick = async (e) => {
      e.target.disabled = true; $("#dAIout").innerHTML = '<span class="dots">Analyst is working</span>';
      try { const j = await Z.api("/api/ai/report/" + r.id, { method: "POST" }); if (j.error) throw new Error(j.error); aiText = j.answer; $("#dAIout").innerHTML = Z.md(j.answer); $("#dAIout").classList.remove("muted"); }
      catch (err) { $("#dAIout").innerHTML = `<span class="amb">${esc(err.message)}</span>`; }
      e.target.disabled = false;
    };
    $("#dWatch").onclick = async () => { if (r.watched) { await Z.api("/api/watch?id=" + r.id, { method: "DELETE" }); r.watched = false; $("#dWatch").textContent = "☆ Add to watchlist"; } else { await Z.api("/api/watch", { method: "POST", body: { id: r.id } }); r.watched = true; $("#dWatch").textContent = "★ On watchlist"; Z.toast("Added to watchlist"); } };
    $("#dExp").onclick = async () => { const j = await Z.api("/api/export", { method: "POST", body: { kind: "report", id: r.id, ai: aiText } }); window.open(j.url, "_blank"); };
    if ($("#dNear")) $("#dNear").onclick = () => { Z.closeDrawer(); Z.go(`#/map/${r.lat},${r.lon}`); };
    $("#dWit").onclick = () => { Z.closeDrawer(); Z.go("#/witness/" + r.id); };
    $("#dPost").onclick = () => Z.postcard({ kicker: `${r.src_name} · #${r.id}`, title: r.location || "Unknown location", sub: Z.dstr(r) + " · " + r.shape, body: (r.desc || r.summary || "").replace(/<[^>]+>/g, " "), stat: [Math.round(a.signal), "signal"], shape: r.shape, stamp: a.signal >= 60 ? "UNEXPLAINED" : a.explained >= 60 ? "LIKELY " + (a.hypotheses[0] ? a.hypotheses[0].label.toUpperCase() : "IFO") : "OPEN" });
    Z.api("/api/similar/" + r.id).then((j) => { const el = $("#dSim"); if (!el) return; el.innerHTML = (j.rows || []).slice(0, 6).map((x) => `<div class="item" data-rid="${x.id}">${Z.sigBadge(x.signal)}<div><div class="t">${esc(x.location || "")} <span class="dim mono">${x.year || ""}</span></div><div class="s">${esc(x.txt || "")}</div></div><span></span></div>`).join("") || `<div class="muted">Nothing close enough.</div>`; $$("#dSim [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid))); }).catch(() => { const el = $("#dSim"); if (el) el.innerHTML = `<div class="muted">Similarity index unavailable.</div>`; });
    $("#dLive").onclick = async (e) => {
      e.target.disabled = true; $("#dLiveOut").innerHTML = '<span class="dots">Checking</span>';
      try { const j = await Z.api("/api/live/" + r.id); $("#dLiveOut").classList.remove("muted"); $("#dLiveOut").innerHTML = Z.liveHTML(j); }
      catch (err) { $("#dLiveOut").innerHTML = `<span class="amb">${esc(err.message)}</span>`; }
      e.target.disabled = false;
    };
    if ($("#dSky")) $("#dSky").onclick = () => { Z.closeDrawer(); Z.go(`#/sky/${r.lat},${r.lon},${r.utc}`); };
    if ($("#dDome") && Z.sky) Z.sky.draw($("#dDome"), { lat: r.lat, lon: r.lon, date: new Date(r.utc), mini: true });
    if ($("#dMap")) {
      const m = L.map("dMap", { zoomControl: false, attributionControl: false }).setView([r.lat, r.lon], 7);
      Z.baseLayer(m);
      L.circleMarker([r.lat, r.lon], { radius: 9, color: "#5df2a0", weight: 2, fillOpacity: 0.4 }).addTo(m);
      r.corroboration.forEach((x) => L.circleMarker([x.lat, x.lon], { radius: 5, color: "#8b6cff", weight: 1, fillOpacity: 0.6 }).addTo(m));
      setTimeout(() => m.invalidateSize(), 400);
    }
  };
  Z.liveHTML = (j) => {
    if (j.error) return `<span class="amb">${esc(j.error)}</span>`;
    const w = j.weather || {}, la = j.launches || {}, sa = j.satellites || {};
    const row = (k, v) => `<div style="display:grid;grid-template-columns:84px 1fr;gap:8px;margin:6px 0"><span class="k">${k}</span><span>${v}</span></div>`;
    const dim = (t) => `<span class="dim">${esc(t)}</span>`;
    const wx = w.error ? dim(w.error) : `<b>${esc(w.desc || "")}</b> · ${w.temp_c != null ? Math.round(w.temp_c) + "°C" : ""} · cloud ${w.cloud ?? "—"}% · wind ${w.wind_kmh != null ? Math.round(w.wind_kmh) : "—"} km/h${(w.notes || []).map((n) => `<div class="cyan" style="font-size:12px;margin-top:3px">◆ ${esc(n)}</div>`).join("")}`;
    const L0 = la.launches || [];
    const lx = la.error ? dim(la.error) : L0.length ? L0.slice(0, 4).map((l) => `<div><b>${esc(l.name || "")}</b> <span class="dim">${esc(l.site || l.pad || "")} · ${l.minutes_from_sighting != null ? (l.minutes_from_sighting > 0 ? "+" : "") + Math.round(l.minutes_from_sighting) + " min" : ""}${l.km != null ? " · " + Z.fmt(l.km) + " km" : ""}</span>${l.visible_likely ? ' <span class="tag ok">likely visible</span>' : ""}</div>`).join("") : dim(la.note || "No launches within ±6 h.");
    const P = sa.passes || [];
    const sx = sa.unavailable ? dim(sa.reason) : sa.error ? dim(sa.error) : `${(sa.trains || []).map((t) => `<span class="tag ok">Starlink train ×${t.count} (${esc(t.launch)}) · max ${t.max_alt}°</span>`).join(" ")}
      ${(sa.iss || []).map((p) => `<span class="tag cyan">ISS up · max ${p.max_alt}°</span>`).join("")}
      ${P.length ? `<div class="dim" style="font-size:12px;margin-top:3px">${sa.visible_count} sunlit satellites above 10° within ±${sa.window_min} min${sa.starlink_visible ? ` (${sa.starlink_visible} Starlink)` : ""}</div>` + P.filter((p) => p.at_sighting).slice(0, 5).map((p) => `<div>${esc(p.name)} <span class="dim mono">${p.at_sighting.alt}° alt · az ${Math.round(p.at_sighting.az)}°</span></div>`).join("") : dim("No sunlit satellites above 10°.")}`;
    return row("Weather", wx) + row("Launches", lx) + row("Satellites", sx);
  };
  // ---------------------------------------------------------------- postcards (shareable PNG)
  Z.postcard = async (o) => {
    const W = 1200, H = 675, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const g = x.createRadialGradient(W * 0.7, H * 0.35, 20, W * 0.6, H * 0.5, W * 0.8); g.addColorStop(0, "#132650"); g.addColorStop(0.6, "#060b1a"); g.addColorStop(1, "#02040a"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(220,230,255,${Math.random() * 0.8})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * H, Math.random() * 1.3, 0, 6.28); x.fill(); }
    if (o.shape && Z.glyph) { const img = new Image(); const svg = Z.glyph(o.shape).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="300"'); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await new Promise((r) => { img.onload = r; img.onerror = r; }); x.save(); x.shadowColor = "#5df2a0"; x.shadowBlur = 40; x.globalAlpha = 0.95; try { x.drawImage(img, W - 500, 90, 420, 300); } catch (e) {} x.restore(); }
    const grd = x.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, "#5df2a0"); grd.addColorStop(1, "#8b6cff"); x.fillStyle = grd; x.fillRect(0, 0, W, 6);
    x.fillStyle = "#5df2a0"; x.font = "600 18px 'JetBrains Mono', monospace"; x.fillText((o.kicker || "ZETA").toUpperCase().slice(0, 70), 60, 80);
    x.fillStyle = "#fff"; x.font = "700 54px 'Space Grotesk', Inter, sans-serif"; const words = (o.title || "").split(" "); let line = "", y = 150;
    for (const w of words) { if (x.measureText(line + w).width > 640) { x.fillText(line, 60, y); y += 60; line = ""; } line += w + " "; } x.fillText(line, 60, y); y += 40;
    if (o.sub) { x.fillStyle = "#93a3c4"; x.font = "500 22px 'JetBrains Mono', monospace"; x.fillText(o.sub.slice(0, 60), 60, y); y += 46; }
    x.fillStyle = "#dbe4f5"; x.font = "italic 400 22px Inter, sans-serif"; const bw = (o.body || "").replace(/\s+/g, " ").trim().split(" "); line = "“"; let n = 0;
    for (const w of bw) { if (x.measureText(line + w).width > 640) { x.fillText(line, 60, y); y += 32; line = ""; if (++n >= 5) { line = "…"; break; } } line += w + " "; } x.fillText(line.trim() + (n < 5 ? "”" : ""), 60, y);
    if (o.stat) { x.fillStyle = "#5df2a0"; x.font = "700 96px 'Space Grotesk', sans-serif"; x.textAlign = "right"; x.fillText(String(o.stat[0]), W - 70, H - 120); x.fillStyle = "#93a3c4"; x.font = "500 20px 'JetBrains Mono', monospace"; x.fillText(String(o.stat[1]).toUpperCase(), W - 70, H - 88); x.textAlign = "left"; }
    if (o.stamp) { x.save(); x.translate(W - 250, 395); x.rotate(-0.18); x.strokeStyle = "rgba(255,93,143,.85)"; x.lineWidth = 4; x.font = "800 30px 'JetBrains Mono', monospace"; const sw = x.measureText(o.stamp).width + 36; x.strokeRect(-sw / 2, -30, sw, 52); x.fillStyle = "rgba(255,93,143,.9)"; x.textAlign = "center"; x.fillText(o.stamp.slice(0, 24), 0, 7); x.restore(); }
    x.fillStyle = "#5f6f90"; x.font = "500 16px 'JetBrains Mono', monospace"; x.fillText("ZETA · UFO/UAP OBSERVATORY · NEATLABS™", 60, H - 40);
    const url = c.toDataURL("image/png");
    Z.openDrawer(`<div style="flex:1"><div class="k">Postcard</div><div style="font:700 20px var(--disp);color:#fff">Ready to share</div></div><button class="iconbtn" data-act="close">✕</button>`,
      `<img src="${url}" style="width:100%;border-radius:12px;border:1px solid var(--line2)"><div style="display:flex;gap:8px;margin-top:12px"><a class="btn pri" download="zeta-postcard.png" href="${url}">Download PNG</a><button class="btn" id="pcCopy">Copy image</button></div>`);
    $("#pcCopy").onclick = async () => { try { const b = await (await fetch(url)).blob(); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); Z.toast("Copied — paste it anywhere"); } catch (e) { Z.toast("Copy blocked by browser — use Download"); } };
  };
  // ---------------------------------------------------------------- basemaps (no API keys)
  const BASEMAPS = {
    "esri-dark": { name: "Dark (Esri)", url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", max: 16, attr: "Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors",
      labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}" },
    "osm-dark": { name: "Dark (OpenStreetMap)", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", max: 19, attr: "© OpenStreetMap contributors", cls: "tiles-dark" },
    "esri-sat": { name: "Satellite (Esri)", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", max: 18, attr: "Tiles © Esri — Maxar, Earthstar Geographics" },
    "osm": { name: "Street (OpenStreetMap)", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", max: 19, attr: "© OpenStreetMap contributors" },
    "vector": { name: "Offline vector", offline: true },
  };
  Z.BASEMAPS = BASEMAPS;
  const CHAIN = ["esri-dark", "osm-dark", "vector"];
  let WORLD = null;
  async function vectorLayer() {
    if (!WORLD) {
      const t = await (await fetch("vendor/sky/countries-50m.json")).json(); WORLD = topojson.feature(t, t.objects.countries);
      // unwrap rings that cross the antimeridian so Leaflet doesn't draw lines across the map
      const fix = (ring) => { for (let i = 1; i < ring.length; i++) if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) return ring.map(([x, y]) => [x < 0 ? x + 360 : x, y]); return ring; };
      WORLD.features.forEach((f) => { const g = f.geometry; if (!g) return; if (g.type === "Polygon") g.coordinates = g.coordinates.map(fix); else if (g.type === "MultiPolygon") g.coordinates = g.coordinates.map((p) => p.map(fix)); });
    }
    return WORLD;
  }
  Z.baseLayer = (map, key) => {
    key = key || Z.store.get("basemap", "esri-dark");
    const state = { layers: [] };
    const clear = () => { state.layers.forEach((l) => map.removeLayer(l)); state.layers = []; };
    const use = async (k) => {
      clear(); state.key = k;
      const b = BASEMAPS[k] || BASEMAPS["esri-dark"];
      if (b.offline) {
        const W = await vectorLayer();
        if (!map.getPane("zbase")) { map.createPane("zbase"); map.getPane("zbase").style.zIndex = 150; }
        const v = L.geoJSON(W, { pane: "zbase", renderer: L.canvas({ pane: "zbase" }), interactive: false, style: { color: "#2a3a63", weight: 0.8, fillColor: "#0d1630", fillOpacity: 1 } });
        v.addTo(map); state.layers.push(v); map.getContainer().style.background = "#050a18"; return;
      }
      const t = L.tileLayer(b.url, { maxZoom: b.max, maxNativeZoom: b.max, attribution: b.attr, className: b.cls || "", crossOrigin: true });
      let ok = 0, bad = 0, done = false;
      const next = () => { if (done) return; done = true; const i = CHAIN.indexOf(k); const n = CHAIN[i + 1] || "vector"; if (n !== k) { console.warn("[ZETA] basemap", k, "unavailable, falling back to", n); use(n); } };
      t.on("tileload", () => { ok++; done = true; });
      t.on("tileerror", () => { bad++; if (!ok && bad >= 3) next(); });
      setTimeout(() => { if (!ok && state.key === k) next(); }, 7000);
      t.addTo(map); state.layers.push(t);
      if (b.labels) { const lb = L.tileLayer(b.labels, { maxZoom: b.max, maxNativeZoom: b.max, pane: "overlayPane", opacity: 0.9 }); lb.addTo(map); state.layers.push(lb); }
    };
    use(key);
    state.set = (k) => { Z.store.set("basemap", k); use(k); };
    return state;
  };
  Z.lowfx = (on) => document.body.classList.toggle("lowfx", on);

  Z.md = (t) => {
    let s = esc(t || "");
    s = s.replace(/^### (.+)$/gm, "<b style='font-size:14px'>$1</b>").replace(/^## (.+)$/gm, "<b style='font-size:15px'>$1</b>").replace(/^# (.+)$/gm, "<b style='font-size:16px'>$1</b>");
    s = s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>");
    s = s.replace(/\[#(\d+)\]/g, `<span class="cite" data-act="report" data-id="$1">#$1</span>`);
    s = s.replace(/\[case:([a-z0-9-]+)\]/g, `<span class="cite" data-act="case" data-slug="$1">case:$1</span>`);
    return s;
  };

  // ---------------------------------------------------------------- AI orb chat
  const chatHist = [];
  function chatAdd(role, html) { const d = document.createElement("div"); d.className = "msg " + (role === "user" ? "u" : "a"); d.innerHTML = html; $("#chatb").appendChild(d); $("#chatb").scrollTop = 1e9; return d; }
  function chatSuggest() {
    const pg = Z.pages[Z.cur] || {};
    const s = (pg.suggest || ["What should I look at first here?", "Which reports are the strangest?", "How does the IFO engine decide?"]);
    const el = chatAdd("a", `I'm the ZETA analyst. I can explain anything on <b>${esc(pg.title || "this page")}</b> or dig into the data.<div class="sugg" style="margin-top:8px">${s.map((q) => `<span class="chip" data-q="${esc(q)}">${esc(q)}</span>`).join("")}</div>`);
    $$("[data-q]", el).forEach((c) => (c.onclick = () => ask(c.dataset.q)));
  }
  async function ask(q) {
    if (!q.trim()) return;
    chatAdd("user", esc(q)); chatHist.push({ role: "user", content: q });
    const w = chatAdd("a", '<span class="dots">Thinking</span>');
    try {
      const j = await Z.api("/api/ai/ask", { method: "POST", body: { q, history: chatHist.slice(-6), page: (Z.pages[Z.cur] || {}).title, page_ctx: Z.pageCtx, filters: Z.F } });
      if (j.error) throw new Error(j.error);
      w.innerHTML = `<div class="ai">${Z.md(j.answer)}</div><div class="k" style="margin-top:6px">${esc(j.model)}</div>`;
      chatHist.push({ role: "assistant", content: j.answer });
    } catch (e) { w.innerHTML = `<span class="amb">${esc(e.message)}</span>${/API key/.test(e.message) ? ` <a href="#/settings">Open Settings →</a>` : ""}`; }
  }
  Z.ask = ask;

  // ---------------------------------------------------------------- start
  Z.start = async () => {
    stars();
    renderNav();
    if (Z.store.get("motion", false)) document.body.classList.add("reduce");
    $("#btnMotion").classList.toggle("on", document.body.classList.contains("reduce"));
    $("#btnMotion").onclick = () => { document.body.classList.toggle("reduce"); const on = document.body.classList.contains("reduce"); Z.store.set("motion", on); $("#btnMotion").classList.toggle("on", on); };
    $("#btnSound").onclick = () => Z.sound.toggle();
    $("#btnHelp").onclick = () => Z.go("#/help");
    $("#scrim").onclick = Z.closeDrawer;
    $("#orb").onclick = () => { const c = $("#chat"); c.classList.toggle("on"); if (c.classList.contains("on") && !$("#chatb").children.length) chatSuggest(); $("#chatq").focus(); };
    $("#chatx").onclick = () => $("#chat").classList.remove("on");
    $("#chatgo").onclick = () => { const q = $("#chatq").value; $("#chatq").value = ""; ask(q); };
    $("#chatq").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatgo").click(); } };
    const q = $("#q"); q.value = Z.F.q || "";
    q.onkeydown = (e) => { if (e.key === "Enter") { Z.F.q = q.value.trim(); Z.store.set("filters", Z.F); if (Z.cur !== "explorer") Z.go("#/explorer"); else Z.setF({}); } };
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { Z.closeDrawer(); if (Z.closeCase) Z.closeCase(); $("#chat").classList.remove("on"); }
      if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") { e.preventDefault(); q.focus(); }
    });
    $("#btnMenu").onclick = () => document.body.classList.toggle("navopen");
    $("#tabMore").onclick = () => document.body.classList.toggle("navopen");
    $("#navscrim").onclick = () => document.body.classList.remove("navopen");
    $("#app").appendChild($("#navscrim"));          // same stacking context as the slide-out rail
    try { await Z.D.ready; }
    catch (e) { $("#bootmsg").innerHTML = `COULDN'T LOAD THE DATA<br><span style="text-transform:none;letter-spacing:0">${esc(e.message)}</span>`; return; }
    Z.ref = await Z.api("/api/ref");
    $("#railstat").textContent = `${Z.fmt(Z.D.N - Z.D.hide.reduce((a, b) => a + b, 0))} reports · data ${String(Z.D.meta.built).slice(0, 10)}`;
    addEventListener("hashchange", () => route());
    setTimeout(() => $("#boot").classList.add("gone"), 250);
    await route(true);
  };

})();
