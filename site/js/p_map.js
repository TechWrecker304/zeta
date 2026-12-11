/* Map — 2D tactical map with clusters, heat and radius analysis */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  Z.page("map", {
    title: "Map", section: "Observatory", crumb: "Observatory · Tactical map", full: true,
    suggest: ["What's unusual about this area?", "Are there hotspots near military bases?", "Which area has the most close encounters?"],
    async render(wrap, arg) {
      wrap.innerHTML = `<div class="mapwrap" id="mw"></div>
        <div class="gpanel" style="left:58px;top:16px;width:340px">
          <div style="display:flex;gap:6px"><input type="text" id="mplace" placeholder="Go to a place — “Roswell, NM”" style="flex:1"><button class="btn sm" id="mgo">Go</button></div>
          <select id="mbase" style="width:100%;margin-top:10px">${Object.entries(Z.BASEMAPS).map(([k, b]) => `<option value="${k}" ${Z.store.get("basemap", "esri-dark") === k ? "selected" : ""}>Basemap · ${b.name}</option>`).join("")}</select>
          <div class="seg" id="mmode" style="margin-top:10px"><button data-v="heat" class="on">Heat</button><button data-v="cl">Clusters</button><button data-v="sig">Signal</button></div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"><span class="chip" data-l="sites">◎ Strategic sites</span><span class="chip" data-l="nuke">☢ Nuclear tests</span><span class="chip" data-l="cases">✦ Case files</span></div>
          <div class="muted" style="font-size:12px;margin-top:10px" id="mstat">Loading…</div>
          <div class="dim" style="font-size:11.5px;margin-top:4px">Click anywhere on the map to analyse the area around it.</div>
        </div>
        <div class="gpanel" id="marea" style="right:16px;top:16px;width:400px;max-height:calc(100% - 32px);overflow:auto;display:none"></div>`;
      const map = L.map("mw", { zoomControl: true, worldCopyJump: true, preferCanvas: true }).setView([36, -40], 3);
      const base = Z.baseLayer(map);
      Z.$("#mbase").onchange = (e) => base.set(e.target.value);
      Z.onLeave(() => { try { if (layer) { if (layer.clearLayers) layer.clearLayers(); map.removeLayer(layer); } } catch (e) {} try { map.remove(); } catch (e) {} });
      const G = await Z.get("/api/grid?" + Z.qs({ cell: 0.25 }));
      Z.$("#mstat").innerHTML = `<b class="mint">${Z.fmt(G.cells.reduce((s, c) => s + c[2], 0))}</b> geocoded reports`;
      let P = null;
      const pts = async () => { if (!P) { Z.$("#mstat").innerHTML = '<span class="dots">Loading individual reports</span>'; P = await Z.get("/api/points?" + Z.qs()); Z.$("#mstat").innerHTML = `<b class="mint">${Z.fmt(P.pts.length)}</b> geocoded reports`; } return P; };
      let layer = null, mode = "heat";
      const draw = async () => {
        if (layer) { if (layer.clearLayers) layer.clearLayers(); map.removeLayer(layer); layer = null; }
        if (mode !== "heat") await pts();
        if (mode === "cl") {
          layer = L.markerClusterGroup({ chunkedLoading: true, chunkInterval: 120, showCoverageOnHover: false, maxClusterRadius: 50 });
          const ms = P.pts.map((p) => { const m = L.circleMarker([p[1], p[2]], { radius: 5, color: Z.sigColor(p[5]), weight: 1, fillOpacity: 0.7 }); m._zid = p[0]; m.bindTooltip(`${p[3]} · ${P.shapes[p[4]]} · signal ${p[5]}`); m.on("click", (e) => { L.DomEvent.stopPropagation(e); Z.openReport(p[0]); }); return m; });
          layer.addLayers(ms);
        } else if (mode === "heat") {
          const tot = G.cells.reduce((s, c) => s + c[2], 0), sparse = tot < 8000;      // few reports (tight filters): brighter, bigger blobs
          layer = L.heatLayer(G.cells.map((c) => [c[0], c[1], Math.min(1, (sparse ? 0.55 : 0.15) + Math.log1p(c[2]) / (sparse ? 3 : 6))]), { radius: sparse ? 20 : 14, blur: sparse ? 16 : 18, maxZoom: 9, minOpacity: sparse ? 0.45 : 0.05, gradient: { 0.2: "#1d3a7a", 0.45: "#3fd6ff", 0.65: "#5df2a0", 0.82: "#ffd36b", 1: "#ff5d8f" } });
        } else {
          layer = L.layerGroup(P.pts.filter((p) => p[5] >= 45).map((p) => L.circleMarker([p[1], p[2]], { radius: 3 + p[5] / 14, color: Z.sigColor(p[5]), weight: 1, fillOpacity: 0.55 }).bindTooltip(`signal ${p[5]} · ${p[3]}`).on("click", (e) => { L.DomEvent.stopPropagation(e); Z.openReport(p[0]); })));
        }
        layer.addTo(map);
      };
      draw();
      Z.$$("#mmode button").forEach((b) => (b.onclick = () => { Z.$$("#mmode button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); mode = b.dataset.v; draw(); }));
      const extra = {};
      Z.$$("[data-l]").forEach((c) => (c.onclick = async () => {
        const k = c.dataset.l; c.classList.toggle("on");
        if (extra[k]) { map.removeLayer(extra[k]); extra[k] = null; return; }
        if (k === "sites") extra[k] = L.layerGroup(Z.ref.sites.map(([n, la, lo, t]) => L.circle([la, lo], { radius: 50000, color: "#8b6cff", weight: 1, fillOpacity: 0.08 }).bindTooltip(`${n} (${t}) · 50 km ring`)));
        if (k === "nuke") { const T = await Z.get("/api/nuclear_tests", 3600e3); extra[k] = L.layerGroup(T.map((t) => L.circleMarker([t.lat, t.lon], { radius: 3, color: "#ffd36b", weight: 1, fillOpacity: 0.8 }).bindTooltip(`☢ ${t.name || ""} ${t.country} ${t.year}`))); }
        if (k === "cases") { const C = await Z.get("/api/cases", 3600e3); extra[k] = L.layerGroup(C.map((cs) => L.marker([cs.lat, cs.lon], { icon: L.divIcon({ className: "", html: `<div style="width:14px;height:14px;border-radius:50%;background:#5df2a0;box-shadow:0 0 0 4px rgba(93,242,160,.25),0 0 18px #5df2a0"></div>` }) }).bindTooltip(cs.title).on("click", () => Z.openCase(cs.slug)))); }
        extra[k].addTo(map);
      }));
      let circle = null, radius = 100, center = null;
      const area = async (lat, lon) => {
        center = [lat, lon];
        if (circle) map.removeLayer(circle);
        circle = L.circle([lat, lon], { radius: radius * 1000, color: "#5df2a0", weight: 1.5, dashArray: "6 6", fillOpacity: 0.05 }).addTo(map);
        const box = Z.$("#marea"); box.style.display = "block"; box.innerHTML = '<div class="dots">Analysing area</div>';
        const n = await Z.api(`/api/near?lat=${lat}&lon=${lon}&r=${radius}&${Z.qs()}`);
        Z.pageCtx = { area: { lat, lon, radius_km: radius }, count: n.count, verdicts: n.ifo, sites: n.sites };
        box.innerHTML = `<div class="ph"><h3>Area analysis</h3><span class="sub">${lat.toFixed(3)}, ${lon.toFixed(3)}</span><div class="r"><button class="iconbtn" style="width:28px;height:28px" id="ax">✕</button></div></div>
          <div class="k">Radius · <span id="rv">${radius}</span> km</div><input type="range" min="10" max="500" step="10" value="${radius}" id="rr" style="width:100%">
          <div class="grid g2" style="margin:12px 0"><div><div class="k">Reports</div><div class="bigstat" style="font-size:42px">${Z.fmt(n.count)}</div></div>
          <div><div class="k">Unexplained</div><div class="bigstat" style="font-size:42px">${Z.fmt((n.ifo.find((x) => x[0] === "Unexplained") || [0, 0])[1])}</div></div></div>
          <div class="k">By decade</div><div id="adec"></div>
          ${n.sites.length ? `<div class="k" style="margin-top:10px">Strategic sites nearby</div>${n.sites.map((s) => `<span class="tag vi">${esc(s.name)} · ${s.km} km</span>`).join(" ")}` : ""}
          <div class="k" style="margin-top:10px">Verdicts</div><div>${n.ifo.map(([k, v]) => `<span class="tag ${k === "Unexplained" ? "warn" : "ok"}">${esc(k)} ${v}</span>`).join(" ")}</div>
          <div class="k" style="margin-top:10px">Shapes</div><div>${n.shapes.map(([k, v]) => `<span class="tag">${esc(k)} ${v}</span>`).join(" ")}</div>
          <div style="display:flex;gap:6px;margin:12px 0"><button class="btn sm pri" id="aexp">Export area report</button><button class="btn sm" id="aai">Ask the analyst</button></div>
          <div class="k">Highest-signal reports</div><div class="list" style="margin-top:6px">${n.top.slice(0, 30).map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div><div class="m">${r.km} km · ${r.shape}</div></div><span></span></div>`).join("")}</div>`;
        Z.ch.bars(Z.$("#adec"), n.decades.map(([d, c]) => ({ label: d + "s", value: c })), { labelW: 50, rowH: 20, color: "#3fd6ff" });
        Z.$$("#marea [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
        Z.$("#ax").onclick = () => { box.style.display = "none"; if (circle) map.removeLayer(circle); };
        Z.$("#rr").oninput = (e) => (Z.$("#rv").textContent = e.target.value);
        Z.$("#rr").onchange = (e) => { radius = +e.target.value; area(lat, lon); };
        Z.$("#aexp").onclick = async () => { const j = await Z.api("/api/export", { method: "POST", body: { kind: "area", lat, lon, r: radius, label: (n.top[0] && n.top[0].location ? n.top[0].location.split(",")[0] : "area") } }); window.open(j.url, "_blank"); };
        Z.$("#aai").onclick = () => { Z.$("#chat").classList.add("on"); Z.ask(`Analyse the area within ${radius} km of ${lat.toFixed(3)}, ${lon.toFixed(3)}: what stands out, what's likely conventional, and which reports deserve a closer look?`); };
      };
      map.on("click", (e) => area(e.latlng.lat, e.latlng.lng));
      const go = async () => {
        const q = Z.$("#mplace").value.trim(); if (!q) return;
        const g = await Z.api("/api/geocode?q=" + encodeURIComponent(q));
        if (g.error) return Z.toast(esc(g.error));
        map.setView([g.lat, g.lon], 8); area(g.lat, g.lon);
      };
      Z.$("#mgo").onclick = go; Z.$("#mplace").onkeydown = (e) => e.key === "Enter" && go();
      if (arg) { const [la, lo] = arg.split(",").map(Number); if (!isNaN(la)) { map.setView([la, lo], 8); area(la, lo); } }
    },
  });
})();
