/* Command — the hero overview */
(function () {
  const Z = window.ZETA, esc = Z.esc;

  Z.makeGlobe = (el, o = {}) => {
    if (!Z.hasGL()) return Z.flatGlobe(el, o);
    const w = el.clientWidth, h = el.clientHeight;
    let g;
    try { g = Globe({ animateIn: true })(el); } catch (e) { console.warn("WebGL globe unavailable, using 2D", e); el.innerHTML = ""; return Z.flatGlobe(el, o); }
    g
      .width(w).height(h)
      .backgroundColor("rgba(0,0,0,0)")
      .globeImageUrl("vendor/img/" + (o.texture || "earth-night.jpg"))
      .bumpImageUrl("vendor/img/earth-topology.png")
      .showAtmosphere(true).atmosphereColor(o.atmo || "#3fd6ff").atmosphereAltitude(0.2);
    try { g.renderer().setPixelRatio(Math.min(Z.lite() ? 1.25 : 1.5, window.devicePixelRatio || 1)); } catch (e) {}
    Z.lowfx(true);
    const c = g.controls(); c.autoRotate = o.rotate !== false; c.autoRotateSpeed = o.speed || 0.35; c.enableDamping = true;
    g.pointOfView({ lat: o.lat ?? 30, lng: o.lng ?? -60, altitude: o.alt ?? 2.2 }, 0);
    const ro = new ResizeObserver(() => g.width(el.clientWidth).height(el.clientHeight));
    ro.observe(el);
    g._zdispose = () => { Z.lowfx(false); ro.disconnect(); try { g.pauseAnimation(); } catch (e) {} try { g._destructor && g._destructor(); } catch (e) {} el.innerHTML = ""; };
    return g;
  };
  Z.hexColor = (d) => { let n = 0, s = 0; for (const p of d.points) { n += p[2]; s += p[3] * p[2]; } return Z.sigColor((s / Math.max(1, n)) * 1.6 + 10); };
  Z.hexSide = (d) => Z.rgba(Z.hexColor(d), 0.55);

  async function collecting(wrap) {
    wrap.innerHTML = `<div class="hero" style="display:grid;place-items:center;min-height:70vh"><div class="reticle" style="transform:translate(-50%,-50%)"></div>
      <div style="text-align:center;z-index:3;max-width:640px">
        <div class="k">First contact</div><h1 style="font:700 44px var(--disp);color:#fff;margin:10px 0">Acquiring the world's UFO archives</h1>
        <p class="muted">ZETA is downloading and fusing NUFORC, Larry Hatch's <i>U</i> database, NICAP, Project Blue Book unknowns, Vallée's Magonia and a dozen historical chronologies — then geocoding, de-duplicating and scoring every report. This takes a few minutes the first time.</p>
        <div class="progress" style="margin:22px 0 8px"><i id="cprog" style="width:2%"></i></div>
        <div class="mono mint" id="cstage">Starting…</div>
        <pre class="mono dim" id="clog" style="text-align:left;font-size:11px;max-height:190px;overflow:auto;margin-top:16px;background:rgba(5,9,20,.6);padding:12px;border-radius:12px;border:1px solid var(--line)"></pre>
      </div></div>`;
    Z.onStatus = (s) => {
      const p = Z.$("#cprog"); if (!p) return;
      p.style.width = Math.max(2, s.ingest.pct) + "%"; Z.$("#cstage").textContent = s.ingest.stage; Z.$("#clog").textContent = s.log.join("\n");
    };
    Z.onLeave(() => (Z.onStatus = null));
  }

  Z.page("command", {
    title: "Command", section: "Observatory", crumb: "Observatory · Overview",
    suggest: ["What are the biggest UFO waves in history?", "What fraction of reports turn out to be Starlink?", "Show me the strangest reports of all time"],
    async render(wrap) {
      const st = await Z.api("/api/status");
      if (!st.rows) { await collecting(wrap); return; }
      const ov = await Z.get("/api/overview?" + Z.qs());
      Z.pageCtx = { total: ov.total, span: [ov.y_min, ov.y_max], top_ifo: ov.ifo.slice(0, 5) };
      const now = new Date();
      wrap.innerHTML = `
      <div class="hero" id="hero"><div class="globe" id="hg"></div><div class="scan"></div><div class="reticle"></div>
        <div class="overlay"><div class="k">ZETA · Global UFO & UAP Observatory</div>
          <h1>Every sighting.<br><em>One sky.</em></h1>
          <p>${Z.fmt(ov.total)} reports from ${ov.by_src.length} catalogs, ${ov.y_min < 0 ? Math.abs(ov.y_min) + " BC" : ov.y_min < 1000 ? "AD " + ov.y_min : ov.y_min}–${ov.y_max}. Each one geocoded, classified and tested against Starlink, Venus, lanterns, meteors and launches — so what's left really is strange.</p>
          <div style="display:flex;gap:8px;margin-top:16px;pointer-events:auto;flex-wrap:wrap;max-width:520px"><button class="btn pri" data-href="#/demo/auto">▶ Watch the demo</button><button class="btn" data-href="#/globe">Enter the globe</button><button class="btn" data-href="#/cases">Case files</button><button class="btn ghost" data-href="#/game">Play IFO or UFO?</button></div>
        </div>
        <div class="hud">
          <div class="hudcard"><div class="k">Reports fused</div><div class="kpi" style="padding:0"><div class="v" id="k1">0</div><div class="d">${Z.fmt(ov.all_rows)} rows incl. cross-catalog duplicates</div></div></div>
          <div class="hudcard"><div class="k">Explained by the IFO engine</div><div class="kpi" style="padding:0"><div class="v"><span id="k2">0</span><small> · ${(100 * (ov.total - ov.unexplained) / Math.max(1, ov.total)).toFixed(1)}%</small></div><div class="d">Starlink, Venus, lanterns, meteors, launches…</div></div></div>
          <div class="hudcard"><div class="k">High-signal residue</div><div class="kpi" style="padding:0"><div class="v rose" id="k3">0</div><div class="d">signal ≥ 60 — <b class="cy" id="k3q">${Z.fmt(ov.qual_residue || 0)}</b> of them qualified (A–C · 1–3)</div></div></div>
          <div class="hudcard"><div class="k">Close encounters (CE1–CE4)</div><div class="kpi" style="padding:0"><div class="v" id="k4">0</div><div class="d">${Z.fmt(ov.hynek.CE3 || 0)} with reported entities</div></div></div>
        </div>
        <div class="legend"><span class="lg"><i style="background:#2b3a63"></i>quiet</span><span class="lg"><i style="background:#3fd6ff"></i>active</span><span class="lg"><i style="background:#5df2a0"></i>strange</span><span class="lg"><i style="background:#ff5d8f"></i>very strange</span><span class="dim">· hex height = report density</span></div>
      </div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>The waves</h3><span class="sub">Reports through time · flaps annotated</span>
        <div class="r"><div class="seg" id="stk">${["src:Source", "shape:Shape", "hynek:Class", "ifo:Verdict"].map((s, i) => `<button data-v="${s.split(":")[0]}" class="${i === 0 ? "on" : ""}">${s.split(":")[1]}</button>`).join("")}</div>
        <div class="seg" id="gran"><button data-v="year" class="on">Year</button><button data-v="month">Month</button></div></div></div>
        <div class="chart" id="waves"></div></div>
      <div class="grid g3" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>What they turn out to be</h3><span class="sub">IFO engine</span></div><div id="ifo"></div></div>
        <div class="panel"><div class="ph"><h3>Hynek classification</h3><span class="sub">NL · DD · RV · CE1–4</span></div><div style="display:flex;gap:14px;align-items:center"><div id="hy"></div><div id="hyl" style="font-size:12px"></div></div></div>
        <div class="panel"><div class="ph"><h3>Shapes</h3><span class="sub">what witnesses describe</span></div><div id="shp"></div></div>
      </div>
      <div class="grid g64" style="margin-top:16px">
        <div class="panel glow"><div class="ph"><h3>Signal board</h3><span class="sub">highest residual strangeness</span><div class="r"><button class="btn sm" data-setf="{}" data-href="#/explorer">All reports →</button></div></div><div class="list" id="board"></div></div>
        <div class="panel"><div class="ph"><h3>On this day</h3><span class="sub">${now.toLocaleString("en", { month: "long", day: "numeric" })} in UFO history</span></div><div class="list" id="otd"></div></div>
      </div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>Qualification matrix</h3><span class="sub">source reliability × information credibility · click a cell to filter</span>
        <div class="r"><button class="btn sm" id="qq">◆ Qualified residue →</button></div></div>
        <div class="grid g64" style="align-items:center"><div class="qmx" id="qmx"></div>
        <div class="muted" style="font-size:12.5px"><b class="mint">Signal</b> says how strange a report is after the boring explanations are tested. <b class="cy">Qualification</b> says how much weight it can bear — kept separate on purpose, in the Admiralty style analysts use.
          <div style="margin-top:8px"><b>A–F</b> source reliability: catalog curation, witness type (pilot, police, military, ATC), instruments.<br><b>1–6</b> information credibility: independent reports of a similar object nearby the same night, other catalogs, radar, multiple witnesses.</div>
          <div style="margin-top:8px"><span class="mono cy">${Z.fmt(ov.qualified || 0)}</span> reports grade A–C / 1–3 — the dashed box.</div></div></div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>Sources fused</h3></div><div id="srcs"></div></div>
        <div class="panel"><div class="ph"><h3>Top countries</h3></div><div id="ctry"></div></div>
      </div>${Z.neatCard()}`;
      // qualification matrix
      const MX = ov.matrix || {}, mmax = Math.max(1, ...Object.values(MX));
      Z.$("#qmx").innerHTML = `<div></div>${[1, 2, 3, 4, 5, 6].map((k) => `<div class="h" title="${Z.CRED[k]}">${k}</div>`).join("")}` + "ABCDEF".split("").map((g) => `<div class="h" style="padding:10px 8px" title="${Z.REL[g]}">${g}</div>` +
        [1, 2, 3, 4, 5, 6].map((k) => { const n = MX[g + k] || 0, t = Math.pow(n / mmax, 0.45), q = "ABC".includes(g) && k <= 3;
          return `<div class="c ${q ? "qz" : ""}" data-g="${g}${k}" style="background:${n ? Z.rgba(q ? "#3fd6ff" : "#8b6cff", 0.08 + t * 0.6) : "rgba(120,150,210,.04)"}" title="${g}${k}: ${Z.REL[g]} / ${Z.CRED[k]} — ${Z.fmt(n)} reports">${n ? (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : n) : "·"}</div>`; }).join("")).join("");
      Z.$$("#qmx [data-g]").forEach((c) => (c.onclick = () => { Z.F.rel = c.dataset.g[0]; Z.F.cred = c.dataset.g[1]; Z.F.qual = ""; Z.store.set("filters", Z.F); Z.go("#/explorer"); }));
      Z.$("#qq").onclick = () => { Z.F.qual = "1"; Z.F.ifo = "unexplained"; Z.store.set("filters", Z.F); if (Z.explorer) Z.explorer.sort = "signal"; Z.go("#/explorer"); };
      // KPIs
      Z.ch.counter(Z.$("#k1"), ov.total); Z.ch.counter(Z.$("#k2"), ov.total - ov.unexplained);
      Z.ch.counter(Z.$("#k4"), ["CE1", "CE2", "CE3", "CE4"].reduce((s, k) => s + (ov.hynek[k] || 0), 0));
      Z.get("/api/search?" + Z.qs({ minsig: 60, size: 1 })).then((j) => Z.ch.counter(Z.$("#k3"), j.total));
      // globe
      const hg = Z.$("#hg");
      const g = Z.makeGlobe(hg, { lat: 28, lng: -40, alt: 2.3 });
      Z.onLeave(() => g._zdispose());
      Z.get("/api/grid?" + Z.qs()).then((G) => {
        if (!document.body.contains(hg)) return;
        g.hexBinPointsData(G.cells).hexBinPointLat((d) => d[0]).hexBinPointLng((d) => d[1]).hexBinPointWeight((d) => d[2]).hexBinResolution(3).hexMargin(0.18)
          .hexAltitude((d) => Math.min(0.42, Math.pow(d.sumWeight, 0.5) * 0.0065)).hexTopColor(Z.hexColor).hexSideColor(Z.hexSide)
          .hexBinMerge(true).hexTransitionDuration(0);
        const top = ov.top.filter((t) => t).slice(0, 8);
        Z.get("/api/search?" + Z.qs({ size: 12, geo: 1 })).then((s) => g.ringsData(s.rows).ringLat((d) => d.lat).ringLng((d) => d.lon).ringColor(() => (t) => `rgba(255,93,143,${1 - t})`).ringMaxRadius(4).ringPropagationSpeed(1.6).ringRepeatPeriod(1600));
      });
      // waves
      let stack = "src", gran = "year";
      const drawWaves = async () => {
        const T = await Z.get(`/api/timeline?${Z.qs({ stack, gran, y0: Z.F.y0 || (gran === "month" ? 1990 : 1900) })}`);
        Z.ch.stacked(Z.$("#waves"), T.rows, T.keys, { height: 280, flaps: gran === "year" ? T.flaps : null, names: T.names, id: "w", onClick: (b) => { const y = String(b).slice(0, 4); Z.setF({ y0: y, y1: y }); Z.go("#/explorer"); } });
      };
      Z.$$("#stk button").forEach((b) => (b.onclick = () => { Z.$$("#stk button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); stack = b.dataset.v; drawWaves(); }));
      Z.$$("#gran button").forEach((b) => (b.onclick = () => { Z.$$("#gran button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); gran = b.dataset.v; drawWaves(); }));
      drawWaves();
      // IFO
      const ifoData = ov.ifo.map((x) => ({ label: x.label, value: x.n }));
      Z.$("#ifo").insertAdjacentHTML("beforebegin", `<div style="display:flex;gap:16px;align-items:baseline;margin-bottom:8px;cursor:pointer" data-setf='{"ifo":"unexplained"}' data-href="#/explorer"><span class="bigstat" style="font-size:34px">${(100 * ov.unexplained / Math.max(1, ov.total)).toFixed(0)}%</span><span class="muted" style="font-size:12.5px">${Z.fmt(ov.unexplained)} reports match no conventional pattern — the rest break down like this:</span></div>`);
      Z.ch.bars(Z.$("#ifo"), ifoData.slice(0, 10), { labelW: 170, rowH: 24, onClick: (d) => { Z.setF({ ifo: d.label }); Z.go("#/explorer"); } });
      const HY = { NL: "Nocturnal lights", DD: "Daylight discs", RV: "Radar-visual", CE1: "Close encounter", CE2: "Physical effects", CE3: "Entities seen", CE4: "Abduction" };
      const hyCol = { NL: "#3fd6ff", DD: "#6ea8ff", RV: "#8b6cff", CE1: "#ffd36b", CE2: "#ffb547", CE3: "#ff9e6e", CE4: "#ff5d8f" };
      const hyd = Object.keys(HY).map((k) => ({ label: k, value: ov.hynek[k] || 0, color: hyCol[k] }));
      Z.ch.donut(Z.$("#hy"), hyd, { size: 190, sub: "REPORTS", onClick: (d) => { Z.setF({ hynek: d.label }); Z.go("#/explorer"); } });
      Z.$("#hyl").innerHTML = hyd.map((d) => `<div class="lg" style="margin:3px 0;cursor:pointer" data-setf='{"hynek":"${d.label}"}' data-href="#/explorer"><i style="background:${d.color}"></i><b class="mono" style="width:34px;display:inline-block">${d.label}</b> <span class="muted">${HY[d.label]}</span> <span class="mono dim">${Z.fmt(d.value)}</span></div>`).join("");
      Z.ch.bars(Z.$("#shp"), ov.shapes.slice(0, 10).map((s, i) => ({ label: s.shape, value: s.n })), { labelW: 90, color: "#8b6cff", onClick: (d) => { Z.setF({ shape: d.label }); Z.go("#/explorer"); } });
      Z.$("#board").innerHTML = ov.top.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "Unknown")} <span class="dim mono" style="font-size:11px">· ${r.year || "?"}</span></div><div class="s">${esc(r.txt || "")}</div><div class="m">${esc((Z.ref.sources || {})[r.src] || r.src)} · ${r.shape} ${Z.hyTag(r.hynek)} ${Z.qTag(r.rel, r.cred)}</div></div><span></span></div>`).join("");
      Z.$$("#board [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
      Z.get(`/api/onthisday?m=${now.getMonth() + 1}&d=${now.getDate()}`).then((o) => {
        Z.$("#otd").innerHTML = `<div class="muted" style="font-size:12px;margin-bottom:4px">${Z.fmt(o.count)} reports on this date across history</div>` + o.rows.slice(0, 7).map((r) => `<div class="item" data-rid="${r.id}"><span class="tag cyan">${r.year}</span><div><div class="t">${esc(r.location || "Unknown")}</div><div class="s">${esc(r.txt || "")}</div></div><span></span></div>`).join("");
        Z.$$("#otd [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
      });
      Z.ch.bars(Z.$("#srcs"), ov.by_src.map((s) => ({ label: s.name, value: s.n })), { labelW: 220, color: "#3fd6ff", onClick: (d) => { const s = ov.by_src.find((x) => x.name === d.label); Z.setF({ src: s.src }); } });
      Z.ch.bars(Z.$("#ctry"), ov.countries.slice(0, 12).map((c) => ({ label: c.name, value: c.n })), { labelW: 140, color: "#5df2a0", onClick: (d) => { const c = ov.countries.find((x) => x.name === d.label); Z.setF({ cc: c.cc }); } });
    },
  });
})();
