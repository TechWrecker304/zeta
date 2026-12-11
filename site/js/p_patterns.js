/* Patterns Lab + Correlations */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  Z.page("patterns", {
    title: "Patterns Lab", section: "Analyse", icon: "patterns", crumb: "Analyse · When, what and who",
    suggest: ["Why do sightings peak at 9–10 pm?", "Why did saucers give way to triangles and orbs?", "What explains the July 4 spike?"],
    async render(wrap) {
      wrap.innerHTML = `
      <div class="grid g3">
        <div class="panel"><div class="ph"><h3>The UFO clock</h3><span class="sub">local hour of sighting</span></div><div id="clk" style="display:grid;place-items:center"></div></div>
        <div class="panel" style="grid-column:span 2"><div class="ph"><h3>Week × hour</h3><span class="sub">when people look up</span></div><div id="heat"></div>
          <div class="ph" style="margin-top:14px"><h3>Seasonality</h3><span class="sub">month of year</span></div><div id="mon"></div></div>
      </div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>Calendar of the sky</h3><span class="sub">every day of the year vs. the median day · click a day</span><div class="r" id="spk"></div></div><div id="cal"></div>
        <div class="dim" style="font-size:11.5px;margin-top:6px">Bright stripes on the 1st and 15th are a filing artifact — many catalogs record events with an unknown day on those dates. July 4 and New Year are real.</div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>Shape evolution</h3><span class="sub">share of reports by decade</span></div><div id="sdec"></div></div>
        <div class="panel"><div class="ph"><h3>Close encounters through time</h3><span class="sub">Hynek class by decade</span></div><div id="hdec"></div></div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>Who's watching</h3><span class="sub">% of reports with trained or multiple witnesses</span></div><div id="wit"></div></div>
        <div class="panel"><div class="ph"><h3>What gets explained</h3><span class="sub">IFO verdict share by year</span></div><div id="exy"></div></div>
      </div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>Language of the sky</h3><span class="sub">mentions per 1,000 reports</span>
        <div class="r"><input type="text" id="terms" style="width:420px" value="saucer,triangle,orb,drone,starlink,lantern,tic tac,fireball"><button class="btn sm" id="tgo">Plot</button></div></div><div id="tt"></div></div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>US states — reports per 100k residents</h3><span class="sub">2020 census population · click to filter</span></div><div id="us"></div></div>`;
      const q = Z.qs();
      Z.get("/api/temporal?" + q).then((T) => {
        Z.pageCtx = { peak_hour: T.hours.indexOf(Math.max(...T.hours)), top_days: T.spikes.slice(0, 6) };
        Z.ch.clock(Z.$("#clk"), T.hours, { size: 300 });
        Z.ch.heat(Z.$("#heat"), T.heat, { cell: 19 });
        Z.ch.bars(Z.$("#mon"), T.months.map((v, i) => ({ label: M[i], value: v })), { labelW: 40, rowH: 17, color: "#8b6cff" });
        Z.ch.calendar(Z.$("#cal"), T.days, { onClick: (m, d) => Z.dayPopup(m, d) });
        Z.$("#spk").innerHTML = T.spikes.filter((s) => !((s.d === 1 || s.d === 15) && !(s.m === 1 && s.d === 1))).slice(0, 4).map((s) => `<span class="tag warn">${M[s.m - 1]} ${s.d} · ${s.x}×</span>`).join("");
      });
      Z.get("/api/shapes_decade?" + q).then((S) => Z.ch.stacked(Z.$("#sdec"), S.rows.map((r) => ({ ...r, b: String(r.d) + "s" })), S.keys, { bar: true, height: 260, id: "sd", pct: true }));
      Z.get("/api/hynek_decade?" + q).then((H) => {
        const keys = ["CE1", "CE2", "CE3", "CE4", "RV"];
        Z.ch.stacked(Z.$("#hdec"), H.map((r) => ({ ...r, b: r.d + "s" })), keys, { bar: true, height: 260, id: "hd", color: (k) => ({ CE1: "#ffd36b", CE2: "#ffb547", CE3: "#ff9e6e", CE4: "#ff5d8f", RV: "#8b6cff" }[k]) });
      });
      Z.get("/api/witness_trends?" + q).then((W) => Z.ch.lines(Z.$("#wit"), W, ["pilot", "police", "military", "multiple", "radar", "photo"], { x: "d", unit: "%", height: 250 }));
      Z.get("/api/explained_year?" + q).then((E) => Z.ch.stacked(Z.$("#exy"), E.rows.map((r) => ({ ...r, b: String(r.y) })), E.keys, { height: 250, id: "ey", pct: true }));
      const plotTerms = () => Z.get("/api/terms?" + Z.qs({ terms: Z.$("#terms").value, y0: Z.F.y0 || 1970 })).then((T) => Z.ch.lines(Z.$("#tt"), T.rows, T.terms, { x: "y", height: 280, marks: [[2019, "Starlink"], [2017, "AATIP story"]] }));
      Z.$("#tgo").onclick = plotTerms; plotTerms();
      Z.get("/api/us_states?" + q).then((U) => Z.ch.bars(Z.$("#us"), U.slice(0, 25).map((s) => ({ label: s.name, value: s.per100k, note: `${Z.fmt(s.n)} reports · avg signal ${s.sig}` })), { labelW: 140, rowH: 22, fmt: (v) => (v == null ? "—" : v.toFixed(1)), color: "#5df2a0", onClick: (d) => { const s = U.find((x) => x.name === d.label); Z.F.region = s.name; Z.F.cc = "US"; Z.store.set("filters", Z.F); Z.go("#/explorer"); } }));
    },
  });

  Z.dayPopup = async (m, d) => {
    const o = await Z.api(`/api/onthisday?m=${m}&d=${d}`);
    Z.openDrawer(`<div style="flex:1"><div class="k">On this day</div><div style="font:700 24px var(--disp);color:#fff">${M[m - 1]} ${d}</div><div class="muted">${Z.fmt(o.count)} reports across history</div></div><button class="iconbtn" data-act="close">✕</button>`,
      `<div class="list">${o.rows.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div><div class="m">${esc(r.src_name)} · ${r.shape}</div></div>${Z.ifoTag(r.ifo_top)}</div>`).join("")}</div>`);
    Z.$$("#db [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
  };

  Z.page("corr", {
    title: "Correlations", section: "Analyse", crumb: "Analyse · Testing the theories",
    suggest: ["Do UFOs really cluster around nuclear sites?", "How strong is the Starlink effect?", "Explain the nuclear-test control comparison"],
    async render(wrap) {
      wrap.innerHTML = `
      <div class="panel glow"><div class="ph"><h3>How to read this page</h3></div><div class="muted">Popular claims get tested against the data with a simple control: we compare what happens <i>at</i> an event or place with what happens nearby or at other times. A ratio near <b class="mint">1.0×</b> means no effect; well above 1 means a real spike. Reporting biases (population, media, who files reports) still apply.</div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>☢ Nuclear tests</h3><span class="sub">reports within 1,000 km · ±7 days vs. ±60-day control</span></div><div id="nuc"></div></div>
        <div class="panel"><div class="ph"><h3>✦ The Starlink effect</h3><span class="sub">“line / string / train of lights” share of monthly reports</span></div><div id="stl"></div></div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>🎆 Holiday effect</h3><span class="sub">reports on the day vs. the median day</span></div><div id="hol"></div></div>
        <div class="panel"><div class="ph"><h3>☄ Meteor showers</h3><span class="sub">fireball reports at peak (±1 d) vs. 10 days either side</span></div><div id="shw"></div></div>
      </div>
      <div class="panel" style="margin-top:16px;padding:0;overflow:hidden;position:relative"><div id="wvmap" style="height:460px"></div>
        <div class="gpanel" style="left:14px;top:14px;width:330px;max-height:430px;overflow:auto"><div class="k">〰 Flap radar</div><div style="font:700 17px var(--disp);color:#fff">The great waves</div>
          <div class="dim" style="font-size:11.5px;margin:4px 0 8px">Months when a 2° area reported far more than its usual rate (vs. the 3 prior years; z ≥ 4). Bubble = reports; colour = share unexplained.</div><div id="wvlist" class="list"></div></div></div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>◎ Strategic & nuclear sites</h3><span class="sub">report density within 50 km vs. the 50–100 km ring</span></div><div style="max-height:520px;overflow:auto"><table class="t" id="sites"></table></div></div>`;
      Z.get("/api/corr/nuclear").then((N) => {
        const verdict = N.ratio == null ? "—" : N.ratio > 1.3 ? `<span class="rose">elevated</span>` : N.ratio < 0.77 ? `<span class="cy">lower than control</span>` : `<span class="mint">no meaningful effect</span>`;
        Z.$("#nuc").innerHTML = `<div style="display:flex;gap:24px;align-items:center"><div><div class="bigstat">${N.ratio ?? "—"}×</div><div class="k">observed / control</div></div>
          <div class="muted" style="font-size:13px">${Z.fmt(N.observed)} reports fell within ${N.window_days} days and ${Z.fmt(N.radius_km)} km of ${Z.fmt(N.tests)} tests, against a control of ${Z.fmt(N.control)} in the same places two months earlier and later. Verdict: <b>${verdict}</b>.</div></div>
          <div id="nucc" style="margin-top:12px"></div><div class="k" style="margin-top:10px">Biggest coincidences</div>
          <div style="max-height:170px;overflow:auto">${N.top.map((t) => `<div class="pill2" style="display:flex;margin:4px 0">☢ <b>${t.date}</b> ${esc(t.name || "")} (${esc(t.country)}${t.yield ? ", " + t.yield + " kt" : ""}) — <span class="mint">${t.n}</span> reports vs ${t.ctl} control</div>`).join("")}</div>`;
        Z.ch.bars(Z.$("#nucc"), N.by_country.filter((c) => c.ctl > 0 || c.obs > 0).map((c) => ({ label: c.country, value: c.ratio || 0, note: `${c.tests} tests · ${c.obs} vs ${c.ctl}` })), { labelW: 90, rowH: 22, fmt: (v) => v.toFixed(2) + "×", color: "#ffd36b" });
        Z.pageCtx = { nuclear: N };
      });
      Z.get("/api/waves", 3600e3).then((W) => {
        const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const map = L.map("wvmap", { worldCopyJump: true }).setView([35, -40], 2); Z.baseLayer(map); Z.onLeave(() => map.remove());
        const col = (u) => d3.interpolateRgb("#3fd6ff", "#ff5d8f")(u / 100);
        const mk = W.waves.map((w) => L.circleMarker([w.lat, w.lon], { radius: 4 + Math.sqrt(w.obs) * 1.6, color: col(w.unexplained), weight: 1.5, fillOpacity: 0.35 })
          .bindTooltip(`<b>${esc(w.place || "")}</b> · ${M[w.m - 1]} ${w.y}<br>${w.obs} reports vs ~${w.exp} expected (${w.x}×)<br>${w.shapes.join(", ")}${w.likely ? " · likely " + esc(w.likely) : ""}`).addTo(map)
          .on("click", () => { Z.F.y0 = Z.F.y1 = String(w.y); Z.store.set("filters", Z.F); Z.go(`#/map/${w.lat},${w.lon}`); }));
        Z.$("#wvlist").innerHTML = W.waves.slice(0, 25).map((w, i) => `<div class="item" data-w="${i}" style="grid-template-columns:auto 1fr auto"><span class="mono mint">${w.x}×</span><div><div class="t">${esc(w.place || "")}</div><div class="m">${M[w.m - 1]} ${w.y} · ${w.obs} reports · ${w.likely ? "likely " + esc(w.likely) : w.unexplained + "% unexplained"}</div></div><span class="mono dim">z${w.z}</span></div>`).join("");
        Z.$$("#wvlist [data-w]").forEach((e) => (e.onclick = () => { const w = W.waves[+e.dataset.w]; map.flyTo([w.lat, w.lon], 6); mk[+e.dataset.w].openTooltip(); }));
      });
      Z.get("/api/corr/starlink").then((S) => {
        const rows = S.map((r) => ({ y: +r.b.slice(0, 4) + (+r.b.slice(5) - 1) / 12, "Lines-of-lights share": r.share, "Flagged as Starlink": (100 * r.starlink) / Math.max(1, r.n) }));
        Z.ch.lines(Z.$("#stl"), rows, ["Lines-of-lights share", "Flagged as Starlink"], { x: "y", unit: "%", height: 250, marks: [[2019.4, "First Starlink launch"]], dec: 2 });
        const pre = S.filter((r) => r.b < "2019-05"), post = S.filter((r) => r.b >= "2019-06");
        const avg = (a) => a.reduce((s, r) => s + r.share, 0) / Math.max(1, a.length);
        Z.$("#stl").insertAdjacentHTML("beforeend", `<div class="muted" style="margin-top:8px">“Lines of lights” averaged <b>${avg(pre).toFixed(2)}%</b> of reports before Starlink and <b class="mint">${avg(post).toFixed(2)}%</b> after — a <b>${(avg(post) / Math.max(0.01, avg(pre))).toFixed(1)}×</b> jump.</div>`);
      });
      Z.get("/api/corr/holidays").then((H) => Z.ch.bars(Z.$("#hol"), H.rows.map((r) => ({ label: r.label, value: r.x, note: `${Z.fmt(r.n)} reports (median day ${H.median})` })), { labelW: 190, fmt: (v) => v.toFixed(2) + "×", color: "#ff5d8f" }));
      Z.get("/api/corr/showers").then((S) => Z.ch.bars(Z.$("#shw"), S.map((s) => ({ label: `${s.shower} (${s.peak})`, value: s.fireball_ratio || 0, note: `${s.fireball_peak} at peak vs ${s.fireball_ctl}` })), { labelW: 170, fmt: (v) => v.toFixed(2) + "×", color: "#3fd6ff" }));
      Z.get("/api/corr/sites").then((S) => {
        Z.$("#sites").innerHTML = `<tr><th>Site</th><th>Kind</th><th>≤50 km</th><th>50–100 km</th><th>Density ratio</th><th>Close encounters</th><th>Avg signal</th><th></th></tr>` +
          S.map((s) => `<tr><td><b>${esc(s.site)}</b></td><td><span class="tag vi">${esc(s.kind)}</span></td><td class="mono">${s.within50}</td><td class="mono">${s.ring50_100}</td>
          <td class="mono ${s.density_ratio > 1.5 ? "rose" : s.density_ratio > 1 ? "amb" : "mint"}">${s.density_ratio ?? "—"}×</td><td class="mono">${s.close_enc}</td><td class="mono">${s.avg_signal}</td>
          <td><button class="btn sm" data-href="#/map/${s.lat},${s.lon}">Map</button></td></tr>`).join("");
      });
    },
  });
})();
