/* ZETA auto demo — a cinematic, self-driving tour of the whole observatory.
   Start: Demo page, the "Watch the demo" button, #/demo/auto, or attract mode (Settings). Esc / ✕ exits. */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const STOP = Symbol("stop");
  let run = null;

  const el = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; };
  const $ = (s) => document.querySelector(s);

  function overlay() {
    const o = el(`<div id="demo" class="demo">
      <div class="dm-bars"><i></i><i></i></div>
      <div class="dm-card" id="dmcard"></div>
      <div class="dm-cap" id="dmcap"><div class="k" id="dmk"></div><div class="dm-t" id="dmt"></div><div class="dm-x" id="dmx"></div></div>
      <div class="dm-ctl"><div class="dm-prog" id="dmprog"></div>
        <button class="iconbtn" id="dmpause" title="Pause (space)" aria-label="Pause">❚❚</button>
        <button class="iconbtn" id="dmnext" title="Next scene (→)" aria-label="Next">⏭</button>
        <button class="iconbtn" id="dmsnd" title="Narration on/off" aria-label="Narration">🔊</button>
        <button class="iconbtn" id="dmexit" title="Exit (Esc)" aria-label="Exit demo">✕</button></div></div>`);
    document.body.appendChild(o);
    return o;
  }

  async function start(opts = {}) {
    if (run) return;
    const SC = await Z.D.json("demo.json");
    const by = Object.fromEntries(SC.map((s) => [s.id, s]));
    const st = (run = { alive: true, paused: false, skip: false, audio: null, mute: !!Z.store.get("demo_mute", false), loop: !!opts.loop });
    const o = overlay();
    document.body.classList.add("demoing");
    Z.closeDrawer(); $("#chat").classList.remove("on");
    const savedF = { ...Z.F };
    Object.keys(Z.F).forEach((k) => (Z.F[k] = ""));
    if (!Z.store.get("sound", false) && !st.mute) { try { Z.sound.start(); st.music = true; } catch (e) {} }
    $("#dmprog").innerHTML = SC.map((s) => `<i data-s="${s.id}"><b></b></i>`).join("");
    $("#dmsnd").textContent = st.mute ? "🔇" : "🔊";

    // ---------- control plumbing
    const check = () => { if (!st.alive) throw STOP; if (st.skip) { st.skip = false; throw "skip"; } };
    const wait = async (ms) => { let t = 0; while (t < ms) { check(); await new Promise((r) => setTimeout(r, 100)); if (!st.paused) t += 100; } };
    const waitFor = async (sel, ms = 8000) => { let t = 0; while (t < ms) { check(); const e = document.querySelector(sel); if (e) return e; await new Promise((r) => setTimeout(r, 120)); t += 120; } return null; };
    const click = async (sel) => { const e = await waitFor(sel, 5000); if (e) e.click(); return e; };
    const into = (sel, block = "center") => { const e = document.querySelector(sel); if (e) e.scrollIntoView({ behavior: "smooth", block }); };
    const go = async (h) => { if (location.hash !== h) { Z.go(h); await wait(250); } else Z.rerender(); await wait(700); };
    const exit = () => { if (!st.alive) return; st.alive = false; stopVoice(); if (st.music) Z.sound.stop(); document.removeEventListener("keydown", keys); o.classList.add("out"); setTimeout(() => o.remove(), 500);
      document.body.classList.remove("demoing"); Object.assign(Z.F, savedF); Z.store.set("filters", Z.F); run = null; };
    const keys = (e) => { if (e.key === "Escape") exit(); if (e.key === " " && e.target.tagName !== "INPUT") { e.preventDefault(); togglePause(); } if (e.key === "ArrowRight") next(); };
    const togglePause = () => { st.paused = !st.paused; $("#dmpause").textContent = st.paused ? "▶" : "❚❚"; if (st.audio) st.paused ? st.audio.pause() : st.audio.play().catch(() => {}); o.classList.toggle("paused", st.paused); };
    const next = () => { st.skip = true; stopVoice(); };
    document.addEventListener("keydown", keys);
    $("#dmexit").onclick = exit; $("#dmpause").onclick = togglePause; $("#dmnext").onclick = next;
    $("#dmsnd").onclick = () => { st.mute = !st.mute; Z.store.set("demo_mute", st.mute); $("#dmsnd").textContent = st.mute ? "🔇" : "🔊"; if (st.mute) stopVoice(); };

    // ---------- narration + captions
    function stopVoice() { if (st.audio) { st.audio.pause(); st.audio = null; } try { speechSynthesis.cancel(); } catch (e) {} }
    async function say(id) {
      const s = by[id]; if (!s) return 0;
      $("#dmk").textContent = s.kicker; $("#dmt").textContent = s.title; $("#dmx").textContent = s.text;
      const cap = $("#dmcap"); cap.classList.remove("in"); void cap.offsetWidth; cap.classList.add("in");
      $$prog(id);
      const minMs = Math.max(6500, s.text.length * 58);
      if (st.mute) return minMs;
      const voice = Z.store.get("voice", ""), url = voice !== "browser" ? await Z.audio.url("demo-" + id, voice || ((await Z.audio.manifest()).voices[0] || [""])[0]) : null;
      if (url) {
        const a = (st.audio = new Audio(url));
        const dur = await new Promise((res) => { a.onloadedmetadata = () => res(a.duration * 1000); a.onerror = () => res(0); setTimeout(() => res(0), 2500); });
        a.play().catch(() => {});
        return Math.max(minMs, dur + 900);
      }
      if (voice === "browser") { try { const u = new SpeechSynthesisUtterance(s.text); u.rate = 1; speechSynthesis.speak(u); } catch (e) {} }
      return minMs;
    }
    function $$prog(id) { let past = true; o.querySelectorAll("#dmprog i").forEach((i) => { const me = i.dataset.s === id; i.className = me ? "on" : past ? "done" : ""; if (me) past = false; }); }
    const card = (html) => { const c = $("#dmcard"); c.innerHTML = html; c.classList.toggle("on", !!html); o.classList.toggle("carded", !!html); };

    // ---------- the show
    const scenes = [
      ["open", async () => {
        card(`<div class="dm-hero"><div class="dm-ufo">${Z.glyph("disk")}</div><div class="dm-beam"></div>
          <div class="k">NEATLABS™ presents</div><h1>ZETA</h1><div class="dm-sub">Every sighting. <em>One sky.</em></div><div class="dm-count" id="dmcount">0</div><div class="k">reports · 15 catalogs · 1561 → today</div></div>`);
        const ms = await say("open");
        Z.ch.counter($("#dmcount"), Z.D.N - Z.D.hide.reduce((a, b) => a + b, 0));
        await wait(ms); card("");
      }],
      ["command", async () => { await go("#/command"); const ms = await say("command"); await wait(ms); }],
      ["matrix", async () => { await waitFor("#qmx"); into("#qmx"); const ms = await say("matrix"); await wait(ms * 0.55); const c = document.querySelector('#qmx [data-g="A1"]'); if (c) { c.classList.add("dm-pulse"); } await wait(ms * 0.45); }],
      ["globe", async () => { await go("#/globe"); await click("#gplay"); const ms = await say("globe"); await wait(Math.max(ms, 14000)); }],
      ["craft", async () => {
        await go("#/field/craft"); await waitFor("#fgg .item"); const ms = await say("craft");
        const order = ["disk", "triangle", "sphere", "cigar", "light"].filter((k) => document.querySelector(`#fgg [data-s="${k}"]`));
        const step = ms / Math.max(1, order.length);
        for (const k of order) { await click(`#fgg [data-s="${k}"]`); await wait(step); }
      }],
      ["tictac", async () => { if (await click('#fgg [data-s="tic-tac"]')) { into("#fgv", "start"); } const ms = await say("tictac"); await wait(ms); }],
      ["entities", async () => { await go("#/field/entities"); const ms = await say("entities"); await wait(ms * 0.45); into("#fgdr"); await click("#fgplay"); await wait(ms * 0.55); }],
      ["behaviors", async () => { await go("#/field/behaviors"); const ms = await say("behaviors"); await wait(ms); }],
      ["roswell", async () => { await go("#/cases"); await Z.openCase("roswell-1947"); const ms = await say("roswell"); await wait(ms); }],
      ["nimitz", async () => { Z.closeCase && Z.closeCase(); await Z.openCase("nimitz-2004"); const ms = await say("nimitz"); await wait(ms); Z.closeCase && Z.closeCase(); }],
      ["report", async () => {
        await go("#/explorer"); await waitFor("#elist [data-rid]"); const first = document.querySelector("#elist [data-rid]");
        if (first) Z.openReport(+first.dataset.rid);
        const ms = await say("report"); await wait(ms * 0.4);
        const q = await waitFor("#db .qbig", 4000); if (q) q.scrollIntoView({ behavior: "smooth", block: "center" });
        await wait(ms * 0.6); Z.closeDrawer();
      }],
      ["witness", async () => {
        Z.store.set("wv", { lat: 33.45, lon: -112.07, utc: "1997-03-14T03:30:00Z", shape: "chevron", motion: "slow", az: 200, alt: 32, color: "orange",
          title: "Phoenix Lights · 13 Mar 1997", date: "13 Mar 1997 · 20:30 MST", text: "A vast V-shaped formation of lights passed slowly and silently over Phoenix. Thousands of people watched." });
        await go("#/witness"); const ms = await say("witness"); await wait(1500); await click("#wvl"); await wait(Math.max(ms - 1500, 6000));
      }],
      ["waves", async () => { await go("#/corr"); const m = await waitFor("#wvmap"); if (m) m.scrollIntoView({ behavior: "smooth", block: "center" }); const ms = await say("waves"); await wait(2500); await click('#wvlist [data-w="0"]'); await wait(ms - 2500); }],
      ["wdijs", async () => {
        await go("#/wdijs"); const p = await waitFor("#wplace"); if (!p) return;
        const set = (s, v) => { const e = document.querySelector(s); if (e) { e.value = v; e.dispatchEvent(new Event("change")); } };
        const ms = await say("wdijs");
        const d = new Date(); set("#wplace", "Phoenix, AZ"); set("#wdate", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
        set("#wtime", "05:45"); set("#wtz", "-7");
        for (const s of ['.wdir[data-d="SE"]', '[data-el="mid"]', '[data-mo="stationary"]', '[data-co="white"]']) { await wait(450); const e = document.querySelector(s); if (e) e.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
        await wait(600); await click("#wgo"); await waitFor("#w3d", 15000); window.scrollTo(0, 0); document.querySelector("#view").scrollTop = 0; await wait(Math.max(2500, ms - 5000));
      }],
      ["game", async () => { await go("#/game"); await waitFor(".opt"); const ms = await say("game"); await wait(ms * 0.55); await click(".opt"); await wait(ms * 0.45); }],
      ["tour", async () => {
        await go("#/tours/history"); const tv = await waitFor("#tv"); if (tv) tv.value = "mute";
        const ms = await say("tour"); await wait(2000); await click("#tnext"); await wait(ms / 2); await click("#tnext"); await wait(ms / 2);
      }],
      ["finale", async () => {
        await go("#/command");
        card(`<div class="dm-hero"><div class="dm-ufo">${Z.glyph("triangle")}</div><div class="dm-beam"></div><div class="k">ZETA · UFO & UAP Observatory</div>
          <h1 style="font-size:clamp(34px,7vw,72px);letter-spacing:.01em;line-height:1.05">The truth is in the data.</h1><div class="dm-sub">Every sighting. <em>One sky.</em></div>
          <div class="dm-cta"><button class="btn pri" data-dm="explore">Start exploring</button><button class="btn" data-dm="play">Play IFO or UFO?</button><button class="btn ghost" data-dm="replay">↻ Replay demo</button></div>
          <a class="dm-neat" href="https://neatlabs.ai" target="_blank" rel="noopener">A <b>NEATLABS™</b> build · neatlabs.ai ↗</a></div>`);
        o.querySelector('[data-dm="explore"]').onclick = () => { exit(); Z.go("#/explorer"); };
        o.querySelector('[data-dm="play"]').onclick = () => { exit(); Z.go("#/game/daily"); };
        o.querySelector('[data-dm="replay"]').onclick = () => { exit(); setTimeout(() => start(opts), 600); };
        const ms = await say("finale"); await wait(Math.max(ms, 9000));
      }],
    ];
    try {
      do {
        for (const [, fn] of scenes) {
          try { await fn(); } catch (e) { if (e === STOP) throw e; if (e !== "skip") console.warn("[demo]", e); stopVoice(); card(""); }
        }
        if (st.loop) card("");
      } while (st.loop && st.alive);
      if (!st.loop) { /* hold on the finale card until the visitor chooses (auto-closes after 45 s) */ let t = 0; while (st.alive && t < 45) { try { await wait(1000); t++; } catch (e) { if (e === STOP) throw e; } } exit(); }
    } catch (e) { if (e !== STOP && e !== "skip") console.error(e); }
  }
  Z.demo = { start, running: () => !!run };

  // ---------- launcher page + attract mode
  Z.page("demo", {
    title: "Demo", section: "Play", icon: "globe", crumb: "Play · Watch ZETA show itself off", nofilters: true,
    async render(wrap, arg) {
      wrap.innerHTML = `<div class="hero" style="min-height:0;padding:clamp(22px,5vw,46px)"><div class="scan"></div>
        <div style="position:relative;z-index:3;display:grid;grid-template-columns:1fr 280px;gap:30px;align-items:center" class="herogrid">
          <div><div class="k">Auto demo · about 4 minutes</div><h1 style="font:700 clamp(32px,6vw,56px)/1.02 var(--disp);color:#fff;margin:10px 0">Sit back. <em style="font-style:normal;background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">ZETA drives.</em></h1>
            <p class="muted" style="max-width:560px">A narrated, hands-free tour of everything here: the 3D globe time-lapse, the field guide of craft and beings, Roswell and the Nimitz Tic Tac, a 3D rebuild of the Phoenix Lights, the flap radar, a live “what did I just see?” check, the game and the documentary tours.</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button class="btn pri" id="dmgo" style="font-size:16px;padding:12px 22px">▶ Start the demo</button><button class="btn" id="dmloop">Loop it (kiosk)</button></div>
            <div class="dim" style="font-size:12px;margin-top:10px">Space pauses · → skips a scene · Esc exits. Turn on attract mode in Settings to start it automatically when the site sits idle.</div></div>
          <div style="height:220px;filter:drop-shadow(0 0 30px rgba(93,242,160,.35))" class="dm-float">${Z.glyph("disk")}</div></div></div>`;
      Z.$("#dmgo").onclick = () => start();
      Z.$("#dmloop").onclick = () => start({ loop: true });
      if (arg === "auto" || arg === "loop") setTimeout(() => start({ loop: arg === "loop" }), 600);
    },
  });

  let idle = 0;
  const reset = () => (idle = 0);
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach((ev) => addEventListener(ev, reset, { passive: true }));
  setInterval(() => { idle += 5; if (Z.store.get("attract", false) && idle >= 120 && !run && !document.hidden) { idle = 0; start({ loop: true }); } }, 5000);
})();
