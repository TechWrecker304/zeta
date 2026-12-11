/* Globe — immersive 3D observatory with time-lapse (performance-tuned) */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  Z.page("globe", {
    title: "Globe", section: "Observatory", crumb: "Observatory · Immersive globe", full: true,
    suggest: ["Why is North America so dense?", "Which regions have the highest strangeness?", "What happened in 1952?"],
    async render(wrap) {
      wrap.innerHTML = `<div class="globewrap" id="gw"><div id="gg" style="position:absolute;inset:0"></div></div>
        <div class="gpanel" style="left:20px;top:18px;width:330px">
          <div class="k">View</div>
          <div class="seg" id="gmode" style="margin:6px 0 12px">${["hex:Density", "heat:Heat", "part:Points", "sig:Signal"].map((m, i) => `<button data-v="${m.split(":")[0]}" class="${i === 0 ? "on" : ""}">${m.split(":")[1]}</button>`).join("")}</div>
          <div class="k">Layers</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px">
            <span class="chip" data-l="nuke">☢ Nuclear tests</span><span class="chip" data-l="sites">◎ Strategic sites</span><span class="chip" data-l="launch">🚀 Launch sites</span><span class="chip" data-l="cases">✦ Case files</span></div>
          <div class="k">Texture</div>
          <div class="seg" id="gtex" style="margin:6px 0 10px"><button data-v="earth-night.jpg" class="on">Night</button><button data-v="earth-dark.jpg">Dark</button><button data-v="earth-blue-marble.jpg">Day</button></div>
          <label class="pill2" style="display:flex;margin-bottom:8px"><input type="checkbox" id="grot" checked> Auto-rotate</label>
          <div id="gstat" class="muted" style="font-size:12px"></div>
        </div>
        <div class="gpanel" id="ghex" style="right:20px;top:18px;width:360px;max-height:60vh;overflow:auto;display:none"></div>
        <div class="bigyear" id="gyear"></div>
        <div class="timebar gpanel" style="padding:10px 14px">
          <button class="btn pri sm" id="gplay">▶ Time-lapse</button>
          <span class="mono dim" id="gy0">1940</span><input type="range" id="grange" min="1940" max="2023" value="2023"><span class="mono dim" id="gy1"></span>
          <select id="gspeed"><option value="700">Slow</option><option value="350" selected>Normal</option><option value="160">Fast</option></select>
          <label class="pill2"><input type="checkbox" id="gcum"> cumulative</label>
          <button class="btn sm" id="gall">All years</button>
        </div>`;
      const el = Z.$("#gg");
      const g = Z.makeGlobe(el, { alt: 2.0, speed: 0.25 });
      let playing = null;
      Z.onLeave(() => { stop(); g._zdispose(); });
      const G = await Z.get("/api/grid?" + Z.qs({ cell: 0.5 }));
      const cells = G.cells;                 // [lat, lon, n, avgSig, unexplained, maxSig]
      const total = cells.reduce((s, c) => s + c[2], 0);
      let P = null;                          // full points, loaded only for Points / time-lapse
      const loadPoints = async () => { if (!P) { Z.$("#gstat").innerHTML = '<span class="dots">Loading individual reports</span>'; P = await Z.get("/api/points?" + Z.qs()); } return P; };
      const statAll = () => (Z.$("#gstat").innerHTML = `<b class="mint">${Z.fmt(total)}</b> geocoded reports · drag to spin · scroll to zoom · <b>click anywhere</b> to drill in`);
      statAll();
      let mode = "hex";
      const clear = () => g.hexBinPointsData([]).heatmapsData([]).particlesData([]).pointsData([]);
      const draw = async (yearPts) => {
        clear();
        if (mode === "hex") {
          g.hexBinPointsData(cells).hexBinPointLat((d) => d[0]).hexBinPointLng((d) => d[1]).hexBinPointWeight((d) => d[2]).hexBinResolution(3).hexMargin(0.2)
            .hexAltitude((d) => Math.min(0.5, Math.pow(d.sumWeight, 0.5) * 0.0075)).hexTopColor(Z.hexColor).hexSideColor(Z.hexSide).hexBinMerge(true).hexTransitionDuration(0);
        } else if (mode === "heat") {
          g.heatmapsData([cells]).heatmapPointLat((d) => d[0]).heatmapPointLng((d) => d[1]).heatmapPointWeight((d) => Math.log1p(d[2]) * (1 + d[3] / 40)).heatmapBandwidth(1.1).heatmapColorSaturation(2.2).heatmapBaseAltitude(0.005).heatmapTopAltitude(0.1);
        } else if (mode === "part") {
          const pts = yearPts || (await loadPoints()).pts;
          const un = pts.filter((p) => p[7]), ex = pts.filter((p) => !p[7]);
          g.particlesData([ex, un]).particlesList((d) => d).particleLat((d) => d[1]).particleLng((d) => d[2]).particleAltitude(0.006).particlesSize(1.4)
            .particlesColor((d) => (d === un ? "rgba(255,110,160,.95)" : "rgba(63,214,255,.75)")).particlesSizeAttenuation(false);
          if (!yearPts) Z.$("#gstat").innerHTML = `<b class="mint">${Z.fmt(pts.length)}</b> reports · <span class="rose">■</span> unexplained · <span class="cy">■</span> explained · click anywhere to drill in`;
        } else {
          const pts = (await loadPoints()).pts.filter((p) => p[5] >= 50).sort((a, b) => b[5] - a[5]).slice(0, 2500);
          g.pointsData(pts).pointLat((d) => d[1]).pointLng((d) => d[2]).pointAltitude((d) => d[5] / 280).pointRadius(0.18).pointColor((d) => Z.sigColor(d[5])).pointsMerge(true).pointsTransitionDuration(0);
          Z.$("#gstat").innerHTML = `Top <b class="mint">${Z.fmt(pts.length)}</b> highest-signal reports · column height = signal · click anywhere to drill in`;
        }
      };
      // click anywhere -> area drill-down (works for every view; merged layers stay cheap)
      g.onGlobeClick(({ lat, lng }) => showArea(lat, lng));
      async function showArea(lat, lng) {
        const box = Z.$("#ghex"); box.style.display = "block"; box.innerHTML = '<div class="dots muted">Analysing</div>';
        g.controls().autoRotate = false; Z.$("#grot").checked = false;
        g.pointOfView({ lat, lng, altitude: Math.min(g.pointOfView().altitude, 1.4) }, 900);
        g.ringsData([{ lat, lng }]).ringLat((d) => d.lat).ringLng((d) => d.lng).ringColor(() => (t) => `rgba(93,242,160,${1 - t})`).ringMaxRadius(2).ringPropagationSpeed(2).ringRepeatPeriod(900);
        const n = await Z.api(`/api/near?lat=${lat}&lon=${lng}&r=150&${Z.qs()}`);
        Z.pageCtx = { area: { lat, lng, radius_km: 150 }, count: n.count, verdicts: n.ifo };
        box.innerHTML = `<div class="ph"><h3>${Z.fmt(n.count)} reports within 150 km</h3><div class="r"><button class="iconbtn" style="width:28px;height:28px" id="gx">✕</button></div></div>
          <div class="muted" style="font-size:12px;margin-bottom:8px">${n.decades.map(([d, c]) => `${d}s: ${c}`).join(" · ") || "No reports here."}</div>
          ${n.sites.length ? `<div style="margin-bottom:8px">${n.sites.slice(0, 3).map((s) => `<span class="tag vi">${esc(s.name)} · ${s.km} km</span>`).join(" ")}</div>` : ""}
          <button class="btn sm" id="garea" style="margin-bottom:10px">Full area analysis on the map →</button>
          <div class="list">${n.top.slice(0, 40).map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div><div class="m">${r.km} km · ${r.shape}</div></div><span></span></div>`).join("")}</div>`;
        Z.$$("#ghex [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
        Z.$("#garea").onclick = () => Z.go(`#/map/${lat},${lng}`);
        Z.$("#gx").onclick = () => { box.style.display = "none"; g.ringsData([]); };
      }
      Z.$$("#gmode button").forEach((b) => (b.onclick = () => { Z.$$("#gmode button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); mode = b.dataset.v; stop(); Z.$("#gyear").textContent = ""; if (mode !== "part" && mode !== "sig") statAll(); draw(); }));
      Z.$$("#gtex button").forEach((b) => (b.onclick = () => { Z.$$("#gtex button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); g.globeImageUrl("vendor/img/" + b.dataset.v); }));
      Z.$("#grot").onchange = (e) => (g.controls().autoRotate = e.target.checked);
      // layers
      const layers = {};
      const refreshLayers = async () => {
        const labels = [];
        if (layers.nuke) { const T = await Z.get("/api/nuclear_tests", 3600e3); T.forEach((t) => labels.push({ lat: t.lat, lng: t.lon, text: "", size: 0, dot: 0.22, color: "rgba(255,211,107,.9)", label: `☢ ${t.name || "test"} · ${t.country} · ${t.year}${t.yield_kt ? " · " + t.yield_kt + " kt" : ""}` })); }
        if (layers.sites) Z.ref.sites.forEach(([n, la, lo, k]) => labels.push({ lat: la, lng: lo, text: n, size: 0.55, dot: 0.35, color: "#c3b4ff", label: `${n} (${k})` }));
        if (layers.launch) Z.ref.launch.forEach(([n, la, lo]) => labels.push({ lat: la, lng: lo, text: "🚀 " + n, size: 0.55, dot: 0.35, color: "#ffcf8a", label: n }));
        if (layers.cases) { const C = await Z.get("/api/cases", 3600e3); C.forEach((c) => labels.push({ lat: c.lat, lng: c.lon, text: c.title, size: 0.65, dot: 0.4, color: "#a8ffd0", label: `${c.title} · ${c.year}`, slug: c.slug })); }
        g.labelsData(labels).labelLat((d) => d.lat).labelLng((d) => d.lng).labelText((d) => d.text).labelSize((d) => d.size).labelDotRadius((d) => d.dot).labelColor((d) => d.color).labelResolution(1).labelAltitude(0.012)
          .labelLabel((d) => `<div class="hudcard">${esc(d.label)}</div>`).onLabelClick((d) => d.slug && Z.openCase(d.slug));
      };
      Z.$$("[data-l]").forEach((c) => (c.onclick = () => { layers[c.dataset.l] = !layers[c.dataset.l]; c.classList.toggle("on", layers[c.dataset.l]); refreshLayers(); }));
      // time-lapse (particles only — cheap to rebuild every step)
      let byYear = null;
      const setYear = (y) => {
        const cum = Z.$("#gcum").checked;
        let pts = byYear.get(y) || [];
        if (cum) { pts = []; for (const [yy, a] of byYear) if (yy <= y) pts = pts.concat(a); }
        Z.$("#gyear").textContent = y; Z.$("#grange").value = y;
        Z.$("#gstat").innerHTML = `<b class="mint">${Z.fmt(pts.length)}</b> reports ${cum ? "through" : "in"} ${y}`;
        draw(pts);
        if (playing && Z.sound) { const n = (byYear.get(y) || []).length; Z.sound.ping(180 + Math.min(1, Math.log10(n + 1) / 4.3) * 900, 0.35); }
      };
      function stop() { if (playing) clearInterval(playing); playing = null; const b = Z.$("#gplay"); if (b) b.textContent = "▶ Time-lapse"; }
      const prepYears = async () => { if (!byYear) { const p = (await loadPoints()).pts; byYear = d3.group(p, (x) => x[3]); const ys = [...byYear.keys()].filter((y) => y >= 1940); Z.$("#grange").min = Math.min(...ys); Z.$("#grange").max = Math.max(...ys); Z.$("#gy0").textContent = Math.min(...ys); Z.$("#gy1").textContent = Math.max(...ys); } };
      Z.$("#gplay").onclick = async () => {
        if (playing) return stop();
        await prepYears();
        mode = "part"; Z.$$("#gmode button").forEach((x) => x.classList.toggle("on", x.dataset.v === "part"));
        const ymax = +Z.$("#grange").max;
        let y = +Z.$("#grange").value >= ymax ? 1940 : +Z.$("#grange").value;
        Z.$("#gplay").textContent = "❚❚ Pause"; Z.sound.ping(520, 0.4);
        playing = setInterval(() => { setYear(y); y++; if (y > ymax) stop(); }, +Z.$("#gspeed").value);
      };
      Z.$("#grange").oninput = async (e) => { stop(); await prepYears(); mode = "part"; Z.$$("#gmode button").forEach((x) => x.classList.toggle("on", x.dataset.v === "part")); setYear(+e.target.value); };
      Z.$("#gall").onclick = () => { stop(); Z.$("#gyear").textContent = ""; statAll(); draw(); };
      draw();
      Z.pageCtx = { mode, reports: total, cells: cells.length };
    },
  });
})();
