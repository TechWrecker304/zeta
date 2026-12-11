/* Documentary tours — narrated globe fly-throughs */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const sayText = (s) => s.replace(/\s+/g, " ").trim();

  Z.page("tours", {
    title: "Documentary tours", section: "Play", icon: "globe", crumb: "Play · narrated fly-throughs", full: true, nofilters: true,
    suggest: ["What's the most convincing case on this tour?", "Which of these were later explained?", "Tell me more about this stop"],
    async render(wrap, arg) {
      const TOURS = await Z.get("/api/tours", 3600e3);
      const tour = TOURS.find((t) => t.key === arg);
      if (!tour) return pickTour(wrap, TOURS);
      const stops = tour.stops.map((s) => ({ ...s, go: s.slug ? () => Z.openCase(s.slug) : () => { Z.F.y0 = Z.F.y1 = String(s.wave.y); Z.store.set("filters", Z.F); Z.go(`#/map/${s.wave.lat},${s.wave.lon}`); } }));
      const voices = await Z.get("/api/tts/voices", 3600e3).catch(() => []);
      const vsel = Z.store.get("voice", (voices[0] || [""])[0]);
      wrap.innerHTML = `<div id="tg" style="position:absolute;inset:0"></div>
        <div class="gpanel" style="left:18px;top:16px;max-width:420px"><div class="k">Documentary tour</div><div style="font:700 24px var(--disp);color:#fff">${esc(tour.title)}</div>
          <div class="mono dim" style="font-size:11px;margin-top:4px">${stops.length} stops · narrated</div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><select id="tv" title="Narrator voice">${voices.map(([k, l]) => `<option value="${k}" ${k === vsel ? "selected" : ""}>${esc(l)}</option>`).join("")}<option value="browser">Browser voice (offline)</option><option value="mute">No narration</option></select>
          <button class="btn sm ghost" data-href="#/tours">All tours</button></div></div>
        <div id="tcap" class="gpanel gp-cap" style="left:50%;transform:translateX(-50%);bottom:86px;width:min(780px,90%);text-align:left;transition:opacity .5s"></div>
        <div class="gpanel gp-bar" style="left:50%;transform:translateX(-50%);bottom:18px;display:flex;gap:8px;align-items:center">
          <button class="btn sm" id="tprev">⏮</button><button class="btn sm pri" id="tplay">▶ Play tour</button><button class="btn sm" id="tnext">⏭</button>
          <div id="tdots" style="display:flex;gap:5px;margin:0 8px">${stops.map((s, i) => `<span data-i="${i}" title="${esc(s.title)}" style="width:9px;height:9px;border-radius:50%;background:rgba(120,150,210,.35);cursor:pointer;display:inline-block"></span>`).join("")}</div>
          <button class="btn sm" id="tmore">Open case</button></div>`;
      const g = Z.makeGlobe(Z.$("#tg"), { rotate: false, alt: 2.4 });
      Z.onLeave(() => g._zdispose());
      const col = { Explained: "#5df2a0", "Likely explained": "#3fd6ff", Disputed: "#ffb547", Unresolved: "#ff5d8f" };
      g.pointsData(stops).pointLat("lat").pointLng("lon").pointAltitude(0.02).pointRadius(0.5).pointColor((d) => col[d.status] || "#ffb547")
        .labelsData([]).labelLat("lat").labelLng("lon").labelText((d) => `${d.year}`).labelSize(0.55).labelDotRadius(0.18).labelColor(() => "rgba(255,255,255,.85)").labelResolution(2)
        .arcsData(stops.slice(1).map((s, i) => ({ a: stops[i], b: s }))).arcStartLat((d) => d.a.lat).arcStartLng((d) => d.a.lon).arcEndLat((d) => d.b.lat).arcEndLng((d) => d.b.lon)
        .arcColor(() => ["rgba(93,242,160,.05)", "rgba(139,108,255,.6)"]).arcDashLength(0.4).arcDashGap(0.2).arcDashAnimateTime(3000).arcStroke(0.4);
      let i = -1, playing = false, audio = null, timer = null, alive = true;
      const stopAudio = () => { if (audio) { audio.pause(); audio = null; } try { speechSynthesis.cancel(); } catch (e) {} clearTimeout(timer); };
      Z.onLeave(() => { alive = false; stopAudio(); });
      const speak = (key, text) => new Promise(async (res) => {
        const v = Z.$("#tv").value; Z.store.set("voice", v);
        const fallbackWait = () => { timer = setTimeout(res, Math.max(6000, text.length * 62)); };
        if (v === "mute") return fallbackWait();
        const browser = () => { try { const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; const pv = speechSynthesis.getVoices().find((x) => /Natural|Neural|Google UK|Samantha|Daniel/i.test(x.name)); if (pv) u.voice = pv; u.onend = res; u.onerror = res; speechSynthesis.speak(u); } catch (e) { fallbackWait(); } };
        const url = v === "browser" ? null : await Z.audio.url(key, v);
        if (!url) return browser();
        audio = new Audio(url); audio.onended = res;
        audio.onerror = () => { audio = null; browser(); };
        audio.play().catch(() => { audio = null; browser(); });
      });
      const caption = (h) => { const c = Z.$("#tcap"); c.style.opacity = 0; setTimeout(() => { c.innerHTML = h; c.style.opacity = 1; }, 250); };
      const show = async (k, narrate) => {
        if (!alive) return;
        stopAudio(); i = Math.max(-1, Math.min(stops.length - 1, k));
        Z.$$("#tdots span").forEach((d, j) => (d.style.background = j === i ? "#5df2a0" : j < i ? "rgba(93,242,160,.45)" : "rgba(120,150,210,.35)"));
        if (i === -1) { g.labelsData([]); g.pointOfView({ lat: 25, lng: -40, altitude: 2.6 }, 2000); caption(`<div class="k">Introduction</div><div style="font-size:15px;color:#dbe4f5;margin-top:6px">${esc(tour.intro)}</div>`); if (narrate) { await speak(`${tour.key}-intro`, tour.intro); if (playing && alive) show(0, true); } return; }
        const s = stops[i];
        g.pointOfView({ lat: s.lat - 8, lng: s.lon, altitude: 0.9 }, 2600);
        g.labelsData([s]);
        g.ringsData([s]).ringLat("lat").ringLng("lon").ringColor(() => (t) => `rgba(93,242,160,${1 - t})`).ringMaxRadius(6).ringPropagationSpeed(2).ringRepeatPeriod(900);
        Z.pageCtx = { tour: tour.title, stop: { title: s.title, year: s.year, status: s.status, text: s.text } };
        caption(`<div style="display:flex;align-items:baseline;gap:10px"><div class="mono mint" style="font-size:12px">STOP ${i + 1}/${stops.length}</div><div class="bigstat" style="font-size:28px">${s.year}</div><span class="status st-${(s.status || "").split(" ")[0]}">${esc(s.status || "")}</span></div>
          <div style="font:700 21px var(--disp);color:#fff;margin:4px 0">${esc(s.title)}</div><div style="font-size:14px;color:#dbe4f5;line-height:1.55">${esc(s.text)}</div>`);
        Z.sound.ping(523, 0.7);
        if (narrate) { await new Promise((r) => (timer = setTimeout(r, 1800))); if (!alive || !playing) return; await speak(`${tour.key}-${String(i).padStart(2, "0")}`, sayText(`${s.title}, ${s.year}. ${s.text}`)); if (playing && alive && i < stops.length - 1) show(i + 1, true); else if (i >= stops.length - 1) { playing = false; Z.$("#tplay").textContent = "↻ Replay"; } }
      };
      Z.$("#tplay").onclick = () => { if (playing) { playing = false; stopAudio(); Z.$("#tplay").textContent = "▶ Resume"; return; } playing = true; Z.$("#tplay").textContent = "❚❚ Pause"; show(i >= stops.length - 1 ? -1 : i < 0 ? -1 : i, true); };
      Z.$("#tnext").onclick = () => show(i + 1, playing);
      Z.$("#tprev").onclick = () => show(i - 1, playing);
      Z.$$("#tdots span").forEach((d) => (d.onclick = () => show(+d.dataset.i, playing)));
      Z.$("#tmore").onclick = () => { const s = stops[i]; if (s && s.go) { playing = false; stopAudio(); Z.$("#tplay").textContent = "▶ Resume"; s.go(); } };
      g.onPointClick((d) => show(stops.indexOf(d), playing));
      show(-1, false);
    },
  });

  function pickTour(wrap, TOURS) {
    wrap.style.overflow = "auto";
    wrap.innerHTML = `<div style="padding:28px;max-width:1200px;margin:auto"><div class="k">Documentary tours</div><div style="font:700 38px var(--disp);color:#fff">Sit back. <span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">We'll fly.</span></div>
      <div class="muted" style="max-width:680px;margin-bottom:22px">Narrated globe fly-throughs with natural neural voices — pick a narrator on the tour. Captions always on.</div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${TOURS.map((t, k) => `<div class="panel glow" style="cursor:pointer;min-height:180px;position:relative;overflow:hidden" data-t="${t.key}">
        <svg viewBox="0 0 300 120" style="position:absolute;right:-20px;top:-10px;width:260px;opacity:.35"><circle cx="210" cy="70" r="60" fill="none" stroke="#5df2a0" stroke-dasharray="2 4"/><path d="M60 100 Q150 ${20 + k * 10} 260 60" fill="none" stroke="#8b6cff" stroke-width="2"/>${[0, 1, 2, 3].map((j) => `<circle cx="${60 + j * 66}" cy="${100 - j * 13}" r="4" fill="#5df2a0"/>`).join("")}</svg>
        <div class="k">${t.waves ? "built from the data" : t.stops.length + " stops"}</div><div style="font:700 22px var(--disp);color:#fff;margin:6px 0;position:relative">${esc(t.title)}</div><div class="muted" style="position:relative">${esc(t.blurb)}</div>
        <button class="btn pri sm" style="margin-top:14px;position:relative">▶ Start tour</button></div>`).join("")}</div></div>`;
    Z.$$("[data-t]").forEach((e) => (e.onclick = () => Z.go("#/tours/" + e.dataset.t)));
  }
})();
