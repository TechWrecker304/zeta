/* Field Guide — craft, entities, encounters, behaviors, observables, effects, legends, build-a-sighting */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const NAMES = { disk: "Disc / saucer", triangle: "Triangle", cigar: "Cigar", sphere: "Sphere", orb: "Orb", "tic-tac": "Tic Tac", light: "Point of light", fireball: "Fireball",
    oval: "Oval", rectangle: "Rectangle", chevron: "Chevron / boomerang", diamond: "Diamond", formation: "Formation of lights", cylinder: "Cylinder", cone: "Cone", cross: "Cross",
    egg: "Egg", teardrop: "Teardrop", star: "Star-like", changing: "Shape-shifter", flash: "Flash", circle: "Circle / ring" };
  const TABS = [["craft", "Craft"], ["entities", "Entities"], ["encounters", "Encounter types"], ["behaviors", "Behaviors"], ["observables", "Five observables"], ["effects", "Effects atlas"], ["legends", "Crash legends"], ["build", "Build-a-sighting"]];
  const ECOL = { grey: "#9fd8ff", nordic: "#ffd36b", tall: "#c38bff", robot: "#8aa0c0", reptilian: "#5df2a0", insectoid: "#7dffd1", hairy: "#ff9e6e", shadow: "#a0a8c0" };
  Z.cards = () => Z.store.get("cards", {});
  Z.unlock = (key) => { const c = Z.cards(); if (!c[key]) { c[key] = Date.now(); Z.store.set("cards", c); return true; } return false; };
  const spark = (vals, color = "#5df2a0", w = 120, h = 28) => { const m = Math.max(1e-9, ...vals); return `<svg width="${w}" height="${h}"><polyline fill="none" stroke="${color}" stroke-width="1.8" points="${vals.map((v, i) => `${(i / Math.max(1, vals.length - 1)) * w},${h - 2 - (v / m) * (h - 4)}`).join(" ")}"/></svg>`; };
  const goSearch = (q, extra = {}) => { Z.F.q = q; Object.assign(Z.F, extra); Z.store.set("filters", Z.F); Z.$("#q").value = q; Z.go("#/explorer"); };
  Z.goSearch = goSearch;

  Z.page("field", {
    title: "Field Guide", section: "Investigate", icon: "cases", crumb: "Investigate · Craft, entities & phenomena", nofilters: true,
    suggest: ["Why did saucers give way to triangles?", "How did descriptions of aliens change over time?", "Which entity type is most common outside the US?"],
    async render(wrap, arg) {
      const tab = TABS.find((t) => t[0] === arg) ? arg : "craft";
      wrap.innerHTML = `<div style="display:flex;align-items:flex-end;gap:16px;margin-bottom:14px;flex-wrap:wrap">
        <div><div class="k">ZETA field guide</div><div style="font:700 34px/1.05 var(--disp);color:#fff">What people <span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">report seeing</span></div>
        <div class="muted" style="max-width:720px">Every specimen is drawn from witness descriptions and backed by real counts from ZETA's catalogs. Original illustrations — reported, not confirmed.</div></div>
        <div class="seg" id="fgt" style="margin-left:auto;flex-wrap:wrap">${TABS.map(([k, l]) => `<button data-v="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div id="fgb"><div class="dots muted">Compiling the field guide</div></div>`;
      Z.$$("#fgt button").forEach((b) => (b.onclick = () => Z.go("#/field/" + b.dataset.v)));
      const F = await Z.get("/api/fieldguide", 3600e3);
      Z.pageCtx = { tab, craft: F.craft.slice(0, 8).map((c) => ({ shape: c.shape, n: c.n, peak: c.peak })), entities: F.entities.map((e) => ({ type: e.name, n: e.n })) };
      const box = Z.$("#fgb");
      ({ craft, entities, encounters, behaviors, observables, effects, legends, build })[tab](box, F);
    },
  });

  // ------------------------------------------------------------ CRAFT
  async function craft(box, F) {
    const cards = Z.cards();
    box.innerHTML = `<div class="grid g46">
        <div class="panel glow" style="padding:0;overflow:hidden;position:relative;min-height:420px;background:radial-gradient(80% 80% at 50% 40%,#0e1a38,#03050b)">
          <div id="fgv" style="position:absolute;inset:0"></div>
          <div style="position:absolute;left:18px;top:14px"><div class="k">Specimen</div><div id="fgn" style="font:700 30px var(--disp);color:#fff"></div><div class="mono dim" id="fgs"></div></div>
          <div style="position:absolute;left:18px;bottom:14px;display:flex;gap:6px;flex-wrap:wrap" id="fgcol"></div></div>
        <div class="panel" id="fgstat"></div></div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>The specimen drawer</h3><span class="sub">${F.craft.length} reported craft types · ★ = collected in IFO or UFO?</span></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))" id="fgg"></div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>Shape fashion</h3><span class="sub">share of reports by decade — the saucer→triangle→orb shift</span></div><div id="fgfash"></div></div>
        <div class="panel"><div class="ph"><h3>How big?</h3><span class="sub">median size witnesses gave, vs. things you know</span></div><div id="fgsize"></div></div></div>`;
    const sorted = F.craft;
    Z.$("#fgg").innerHTML = sorted.map((c) => `<div class="item" data-s="${c.shape}" style="grid-template-columns:1fr;text-align:center;padding:10px;position:relative">
      ${cards["shape:" + c.shape] ? `<span style="position:absolute;right:8px;top:6px;color:#ffd36b">★</span>` : ""}
      <div style="height:64px">${Z.glyph(c.shape)}</div><div class="t">${esc(NAMES[c.shape] || c.shape)}</div><div class="m">${Z.fmt(c.n)} · peak ${c.peak}s</div></div>`).join("");
    const show = async (s) => {
      const c = sorted.find((x) => x.shape === s); if (!c) return;
      Z.$$("#fgg .item").forEach((x) => x.style.borderColor = x.dataset.s === s ? "rgba(93,242,160,.6)" : "");
      Z.$("#fgn").textContent = NAMES[s] || s;
      Z.$("#fgs").textContent = `${Z.fmt(c.n)} reports · first catalogued ${c.first < 1000 ? "AD " + c.first : c.first} · peak ${c.peak}s`;
      const topColor = c.colors[0] && c.colors[0][0];
      Z.$("#fgcol").innerHTML = c.colors.map(([k, p]) => `<span class="tag" style="border-color:${"#" + (Z.COLOR[k] || 0xffffff).toString(16).padStart(6, "0")}">${k} ${p}%</span>`).join("");
      await Z.spinViewer(Z.$("#fgv"), s, s === "triangle" || s === "disk" ? null : topColor);
      const decs = F.decades.map((d) => c.share[d] || 0);
      Z.$("#fgstat").innerHTML = `<div class="ph"><h3>Field notes</h3><span class="sub">${esc(NAMES[s] || s)}</span></div>
        <div class="grid g2"><div><div class="k">Reports</div><div class="bigstat" style="font-size:38px">${Z.fmt(c.n)}</div></div><div><div class="k">Explained by engine</div><div class="bigstat" style="font-size:38px">${c.explained}%</div></div></div>
        <div class="k" style="margin-top:10px">Popularity by decade (per 1,000 reports)</div>${spark(decs, "#5df2a0", 300, 46)}
        <div class="mono dim" style="font-size:10px;display:flex;justify-content:space-between;width:300px"><span>${F.decades[0]}s</span><span>${F.decades[F.decades.length - 1]}s</span></div>
        <div class="grid g2" style="margin-top:10px">
          <div><div class="k">Typical duration</div><div style="font:700 18px var(--disp);color:#fff">${c.median_s ? (c.median_s < 120 ? Math.round(c.median_s) + " s" : Math.round(c.median_s / 60) + " min") : "—"}</div></div>
          <div><div class="k">Reported size</div><div style="font:700 18px var(--disp);color:#fff">${c.size_m ? "~" + c.size_m + " m" : "—"}</div><div class="dim" style="font-size:11px">${c.size_n} reports gave a size</div></div>
          <div><div class="k">Silent</div><div style="font:700 18px var(--disp);color:#fff">${c.silent}%</div></div><div><div class="k">Hum / roar</div><div style="font:700 18px var(--disp);color:#fff">${c.sound}%</div></div></div>
        <div class="k" style="margin-top:10px">Where</div><div>${c.countries.map((x) => `<span class="tag">${esc((Z.ref.countries || {})[x.cc] || x.cc)} ${Z.fmt(x.n)}</span>`).join(" ")}</div>
        <div class="k" style="margin-top:10px">Strongest reports</div><div class="list">${c.top.slice(0, 3).map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div></div><span></span></div>`).join("")}</div>
        <div style="display:flex;gap:6px;margin-top:10px"><button class="btn sm" id="fgall">All ${esc(NAMES[s] || s)} reports →</button><button class="btn sm" id="fgw">See it in 3D Witness View</button></div>`;
      Z.$$("#fgstat [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
      Z.$("#fgall").onclick = () => { Z.F.shape = s; Z.F.q = ""; Z.store.set("filters", Z.F); Z.go("#/explorer"); };
      Z.$("#fgw").onclick = () => { Z.store.set("wv", { shape: s, color: topColor, motion: "stationary", title: NAMES[s] }); Z.go("#/witness"); };
      Z.pageCtx = { specimen: s, stats: { n: c.n, peak: c.peak, size_m: c.size_m, colors: c.colors, silent: c.silent } };
    };
    Z.$$("#fgg .item").forEach((e) => (e.onclick = () => show(e.dataset.s)));
    Z.onLeave(() => { const v = Z.$("#fgv"); if (v && v._v) v._v.dispose(); });
    show(sorted.find((c) => c.shape === "disk") ? "disk" : sorted[0].shape);
    // fashion heat
    const top = sorted.filter((c) => !["unknown", "light", "circle"].includes(c.shape)).slice(0, 10);
    const decs = F.decades.filter((d) => d >= 1940);
    const mx = Math.max(...top.flatMap((c) => decs.map((d) => c.share[d] || 0)));
    Z.$("#fgfash").innerHTML = `<table class="t" style="font-size:11px"><tr><th></th>${decs.map((d) => `<th>${String(d).slice(2)}s</th>`).join("")}</tr>${top.map((c) => `<tr><td style="white-space:nowrap"><span style="display:inline-block;width:34px;height:22px;vertical-align:middle">${Z.glyph(c.shape)}</span> ${esc(NAMES[c.shape] || c.shape)}</td>${decs.map((d) => { const v = c.share[d] || 0; const a = Math.pow(v / mx, 0.6); return `<td title="${v}‰" style="background:rgba(93,242,160,${a.toFixed(2)});color:${a > 0.5 ? "#03110a" : "#93a3c4"};text-align:center">${v ? Math.round(v) : ""}</td>`; }).join("")}</tr>`).join("")}</table>`;
    // size comparison (log scale)
    const refs = [["Human", 1.8, "#93a3c4"], ["School bus", 12, "#93a3c4"], ["Boeing 747", 70, "#93a3c4"], ["Football field", 110, "#93a3c4"], ["Aircraft carrier", 333, "#93a3c4"]];
    const items = sorted.filter((c) => c.size_m).map((c) => [NAMES[c.shape] || c.shape, c.size_m, "#5df2a0", c.size_p90, c.shape]).concat(refs).sort((a, b) => a[1] - b[1]);
    const W = 520, lx = (v) => 150 + (Math.log10(v) + 0.5) / 3.2 * (W - 160);
    Z.$("#fgsize").innerHTML = `<svg width="100%" viewBox="0 0 ${W} ${items.length * 24 + 24}">${items.map((it, i) => `<g transform="translate(0,${i * 24 + 6})">
      <text x="140" y="13" text-anchor="end" fill="${it[2] === "#5df2a0" ? "#dbe4f5" : "#5f6f90"}" font-size="11" font-family="Inter">${esc(it[0])}</text>
      ${it[3] ? `<rect x="150" y="6" width="${lx(it[3]) - 150}" height="4" fill="rgba(93,242,160,.18)"/>` : ""}
      <rect x="150" y="3" width="${Math.max(2, lx(it[1]) - 150)}" height="10" rx="3" fill="${it[2]}" opacity="${it[2] === "#5df2a0" ? 0.9 : 0.35}"/>
      <text x="${lx(it[1]) + 6}" y="12" fill="#fff" font-size="10" font-family="JetBrains Mono">${it[1] >= 10 ? Math.round(it[1]) : it[1]} m</text></g>`).join("")}
      <text x="150" y="${items.length * 24 + 20}" fill="#5f6f90" font-size="10" font-family="JetBrains Mono">log scale · faint bar = 90th-percentile "big ones"</text></svg>`;
  }

  // ------------------------------------------------------------ ENTITIES
  function entities(box, F) {
    const E = F.entities.filter((e) => e.n > 0).sort((a, b) => b.n - a.n);
    const decs = [1950, 1960, 1970, 1980, 1990, 2000, 2010];
    box.innerHTML = `<div class="panel glow"><div class="ph"><h3>The reported cast</h3><span class="sub">${Z.fmt(F.entity_total)} reports describe occupants or beings · original art from witness descriptions</span></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">${E.map((e) => `<div class="panel" style="background:rgba(6,10,22,.6);display:grid;grid-template-columns:90px 1fr;gap:10px">
          <div style="height:170px">${Z.entitySVG(e.key, { color: ECOL[e.key] })}</div>
          <div><div style="font:700 17px var(--disp);color:#fff">${esc(e.name)}</div><div class="bigstat" style="font-size:30px">${Z.fmt(e.n)}</div>
          <div class="k">typical height ~${e.h} m</div>${spark(decs.map((d) => e.dec[d] || 0), ECOL[e.key], 130, 30)}
          <div style="margin-top:4px">${e.cc.slice(0, 3).map(([cc, n]) => `<span class="tag">${esc((Z.ref.countries || {})[cc] || cc)} ${n}</span>`).join(" ")}</div>
          ${e.top[0] ? `<div class="s muted" style="font-size:11.5px;margin-top:6px;cursor:pointer" data-rid="${e.top[0].id}">“${esc(e.top[0].txt.slice(0, 110))}…” <span class="mint">#${e.top[0].id}</span></div>` : ""}</div></div>`).join("")}</div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel"><div class="ph"><h3>Height lineup</h3><span class="sub">typical reported heights vs. a 1.8 m human</span></div><div id="fgline"></div></div>
        <div class="panel"><div class="ph"><h3>How the alien changed</h3><span class="sub">share of entity reports by decade</span><div class="r"><button class="btn sm pri" id="fgplay">▶ Play</button></div></div>
          <div style="display:grid;grid-template-columns:170px 1fr;gap:16px;align-items:end"><div id="fgmorph" style="height:300px;position:relative"></div><div><div class="bigstat" id="fgdec" style="font-size:54px"></div><div id="fgshares"></div></div></div>
          <input type="range" min="0" max="${decs.length - 1}" value="0" id="fgdr" style="width:100%;margin-top:10px"></div></div>
      <div class="panel" style="margin-top:16px;padding:0;overflow:hidden"><div id="fgemap" style="height:420px"></div></div>`;
    Z.$$("#fgb [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
    // lineup
    const LU = [{ key: "human", name: "Human", h: 1.8 }].concat(E.map((e) => ({ key: e.key, name: e.name, h: e.h }))).sort((a, b) => a.h - b.h);
    const H = 300, sc = (H - 30) / 2.8;
    Z.$("#fgline").innerHTML = `<div style="display:flex;align-items:flex-end;gap:4px;height:${H}px;border-bottom:1px solid var(--line2);position:relative">
      ${[1, 2].map((m) => `<div style="position:absolute;left:0;right:0;bottom:${m * sc}px;border-top:1px dashed rgba(120,150,210,.15)"><span class="mono dim" style="font-size:9px">${m} m</span></div>`).join("")}
      ${LU.map((e) => `<div style="flex:1;text-align:center"><div style="height:${e.h * sc}px">${e.key === "human" ? `<svg viewBox="0 0 100 200" preserveAspectRatio="xMidYMax meet" style="height:100%"><circle cx="50" cy="18" r="12" fill="#3a4660"/><path d="M36 34 H64 L66 110 H58 L56 196 H44 L42 110 H34 Z" fill="#3a4660"/></svg>` : Z.entitySVG(e.key, { color: ECOL[e.key] })}</div></div>`).join("")}</div>
      <div style="display:flex;gap:4px">${LU.map((e) => `<div style="flex:1;text-align:center;font-size:10px" class="muted">${esc(e.name.split(" ")[0])}<br><span class="mono">${e.h} m</span></div>`).join("")}</div>`;
    // morph
    let di = 0, timer = null;
    const shares = decs.map((d) => { const tot = E.reduce((s, e) => s + (e.dec[d] || 0), 0) || 1; return E.map((e) => ({ key: e.key, name: e.name, p: (100 * (e.dec[d] || 0)) / tot })); });
    const setDec = (i) => {
      di = i; Z.$("#fgdr").value = i; Z.$("#fgdec").textContent = decs[i] + "s";
      const sh = [...shares[i]].sort((a, b) => b.p - a.p);
      const m = Z.$("#fgmorph");
      m.innerHTML = sh.slice(0, 3).map((s, k) => `<div style="position:absolute;inset:0;opacity:${k === 0 ? 1 : 0.18};transform:translateX(${k * 26}px) scale(${1 - k * 0.15});transform-origin:bottom;transition:all .8s">${Z.entitySVG(s.key, { color: ECOL[s.key] })}</div>`).join("");
      Z.$("#fgshares").innerHTML = sh.map((s) => `<div style="display:grid;grid-template-columns:110px 1fr 40px;gap:8px;align-items:center;margin:3px 0;font-size:12px"><span>${esc(s.name)}</span><div class="meter"><i style="width:${s.p}%;background:${ECOL[s.key]}"></i></div><span class="mono">${s.p.toFixed(0)}%</span></div>`).join("");
    };
    Z.$("#fgdr").oninput = (e) => setDec(+e.target.value);
    Z.$("#fgplay").onclick = () => { if (timer) { clearInterval(timer); timer = null; Z.$("#fgplay").textContent = "▶ Play"; return; } Z.$("#fgplay").textContent = "❚❚ Pause"; timer = setInterval(() => setDec((di + 1) % decs.length), 1600); };
    Z.onLeave(() => timer && clearInterval(timer));
    setDec(0);
    // map
    const map = L.map("fgemap", { worldCopyJump: true }).setView([30, -20], 2); Z.baseLayer(map);
    E.forEach((e) => e.pts.forEach(([la, lo]) => L.circleMarker([la, lo], { radius: 3, color: ECOL[e.key], weight: 0, fillOpacity: 0.7 }).bindTooltip(e.name).addTo(map)));
    const lg = L.control({ position: "topright" }); lg.onAdd = () => { const d = L.DomUtil.create("div", "gpanel"); d.style.position = "static"; d.innerHTML = E.map((e) => `<div class="lg"><i style="background:${ECOL[e.key]}"></i>${esc(e.name)}</div>`).join(""); return d; }; lg.addTo(map);
    Z.onLeave(() => map.remove());
  }

  // ------------------------------------------------------------ ENCOUNTERS
  function encounters(box, F) {
    const C = [["NL", "Nocturnal lights", "Lights in the night sky, seen at a distance.", 0.95], ["DD", "Daylight discs", "Objects seen in daylight, often metallic.", 0.8], ["RV", "Radar-visual", "Seen by eye and tracked on radar.", 0.7],
      ["CE1", "Close encounter (1st kind)", "Seen up close — within about 150 m — but no interaction.", 0.45], ["CE2", "Close encounter (2nd kind)", "Physical effects: burns, ground traces, stalled engines, animal panic.", 0.32],
      ["CE3", "Close encounter (3rd kind)", "Occupants or beings are seen.", 0.22], ["CE4", "Close encounter (4th kind)", "Witness reports being taken aboard.", 0.08]];
    box.innerHTML = `<div class="panel glow"><div class="ph"><h3>Hynek's scale, from distant lights to abduction</h3><span class="sub">astronomer J. Allen Hynek, 1972 · CE4 added later</span></div>
      <div class="grid" style="grid-template-columns:repeat(7,1fr);gap:10px">${C.map(([k, n, d, dist], i) => `<div class="panel" style="padding:12px;background:rgba(6,10,22,.6);cursor:pointer" data-h="${k}">
        <svg viewBox="0 0 160 90" width="100%"><rect width="160" height="90" fill="${k === "DD" ? "#1d3a6a" : "#050a18"}" rx="8"/><path d="M0 74 Q40 68 80 72 T160 70 V90 H0Z" fill="#02040a"/>
          <g transform="translate(14,52)"><circle cx="0" cy="0" r="4" fill="#93a3c4"/><path d="M0 4 V18 M-5 9 H5 M0 18 L-4 26 M0 18 L4 26" stroke="#93a3c4" stroke-width="2"/></g>
          <g transform="translate(${30 + dist * 120},${68 - dist * 50})">${k === "RV" ? `<circle r="16" fill="none" stroke="#8b6cff" stroke-dasharray="3 3"/>` : ""}${k.startsWith("CE") ? `<ellipse rx="${14 - dist * 8}" ry="${4 - dist * 2}" fill="#c9d2de"/>` : `<circle r="3" fill="#fff"/>`}<circle r="${10 - dist * 4}" fill="#5df2a0" opacity=".25"/></g>
          ${k === "CE2" ? `<path d="M100 74 l6 -4 l6 4" stroke="#ffb547" stroke-width="2" fill="none"/>` : ""}${k === "CE3" ? `<g transform="translate(64,58)"><ellipse rx="3" ry="4" fill="#9fd8ff"/><path d="M0 4 V12" stroke="#9fd8ff" stroke-width="2"/></g>` : ""}
          ${k === "CE4" ? `<path d="M36 10 L28 58 L44 58 Z" fill="#5df2a0" opacity=".18"/>` : ""}</svg>
        <div class="mono mint" style="margin-top:6px">${k}</div><div class="t" style="font-size:12.5px">${esc(n)}</div><div class="dim" style="font-size:11px">${esc(d)}</div><div class="bigstat" style="font-size:24px;margin-top:6px">${Z.fmt(F.hynek[k] || 0)}</div></div>`).join("")}</div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="panel" id="fgeh"><div class="muted">Pick a class to see its strongest reports.</div></div>
        <div class="panel"><div class="ph"><h3>The abduction narrative</h3><span class="sub">stages researchers keep finding · ${Z.fmt(F.abduction.n)} CE4 reports</span></div>
          ${(() => { const st = F.abduction.stages, n = st.length; const pts = st.map((s, i) => [40 + (i / (n - 1)) * 440, 150 - Math.sin((i / (n - 1)) * Math.PI) * 90]);
            const path = d3.line().curve(d3.curveCatmullRom)(pts);
            return `<svg viewBox="0 0 520 210" width="100%"><defs><linearGradient id="ag"><stop offset="0" stop-color="#5df2a0"/><stop offset="1" stop-color="#ff5d8f"/></linearGradient></defs>
              <path d="${path}" fill="none" stroke="url(#ag)" stroke-width="3"/>
              ${st.map((s, i) => { const [x, y] = pts[i]; const up = y < 110; return `<g transform="translate(${x},${y})"><circle r="${6 + s.pct / 3}" fill="#ff5d8f" opacity=".22"/><circle r="5" fill="#fff"/>
                <text y="${up ? -16 : 26}" text-anchor="middle" fill="#dbe4f5" font-size="11" font-family="Inter">${s.stage}</text><text y="${up ? -30 : 40}" text-anchor="middle" fill="#5df2a0" font-size="11" font-family="JetBrains Mono">${s.pct}%</text></g>`; }).join("")}</svg>`; })()}
          <div class="dim" style="font-size:11.5px">Share of CE4 reports whose text mentions each stage. ${(() => { const t = [...F.abduction.stages].sort((a, b) => b.pct - a.pct); return `“${t[0].stage}” is the most common element; “${t[t.length - 1].stage}” the rarest.`; })()}</div></div></div>`;
    const showH = (h) => {
      const R = F.hynek_top[h] || [];
      Z.$("#fgeh").innerHTML = `<div class="ph"><h3>${h} — strongest reports</h3><div class="r"><button class="btn sm" id="fgeall">All ${h} →</button></div></div><div class="list">${R.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div></div><span></span></div>`).join("")}</div>`;
      Z.$$("#fgeh [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
      Z.$("#fgeall").onclick = () => { Z.F.hynek = h; Z.F.q = ""; Z.store.set("filters", Z.F); Z.go("#/explorer"); };
    };
    Z.$$("[data-h]").forEach((e) => (e.onclick = () => showH(e.dataset.h)));
    showH("CE3");
  }

  // ------------------------------------------------------------ BEHAVIORS (animated SVG loops)
  const ANIM = {
    "hover-dart": `<circle r="6" fill="#fff"><animateMotion dur="3s" repeatCount="indefinite" keyPoints="0;0.05;0.05;1" keyTimes="0;0.6;0.62;1" calcMode="linear" path="M60 50 L64 47 L240 10"/></circle>`,
    "right-angle": `<circle r="6" fill="#fff"><animateMotion dur="3s" repeatCount="indefinite" path="M20 70 L130 70 L130 10"/></circle>`,
    zigzag: `<circle r="6" fill="#fff"><animateMotion dur="3s" repeatCount="indefinite" path="M10 50 L50 20 L90 70 L130 25 L170 65 L230 30"/></circle>`,
    split: `<circle r="6" fill="#fff"><animate attributeName="cy" values="50;50;20" dur="3s" repeatCount="indefinite"/><animate attributeName="cx" values="40;120;200" dur="3s" repeatCount="indefinite"/></circle><circle r="6" fill="#5df2a0"><animate attributeName="cy" values="50;50;80" dur="3s" repeatCount="indefinite"/><animate attributeName="cx" values="40;120;200" dur="3s" repeatCount="indefinite"/></circle>`,
    merge: `<circle r="6" fill="#fff"><animate attributeName="cy" values="15;50;50" dur="3s" repeatCount="indefinite"/><animate attributeName="cx" values="30;120;200" dur="3s" repeatCount="indefinite"/></circle><circle r="6" fill="#5df2a0"><animate attributeName="cy" values="85;50;50" dur="3s" repeatCount="indefinite"/><animate attributeName="cx" values="30;120;200" dur="3s" repeatCount="indefinite"/></circle>`,
    "falling-leaf": `<ellipse rx="12" ry="3" fill="#c9d2de"><animateMotion dur="4s" repeatCount="indefinite" path="M120 5 Q60 20 120 35 Q180 50 120 65 Q60 80 120 90"/></ellipse>`,
    pacing: `<rect x="-12" y="-4" width="24" height="8" rx="3" fill="#8aa0c0"><animate attributeName="x" values="-12;200" dur="4s" repeatCount="indefinite"/></rect><circle r="5" fill="#ffd36b" cy="45"><animate attributeName="cx" values="0;212" dur="4s" repeatCount="indefinite"/></circle>`,
    beam: `<ellipse cx="120" cy="20" rx="20" ry="5" fill="#c9d2de"/><path d="M110 24 L90 90 L150 90 L130 24 Z" fill="#5df2a0" opacity=".3"><animate attributeName="opacity" values="0;.45;0" dur="2.5s" repeatCount="indefinite"/></path>`,
    water: `<rect x="0" y="62" width="240" height="40" fill="#0b2a4a"/><circle r="6" fill="#fff"><animateMotion dur="3.5s" repeatCount="indefinite" path="M20 10 Q120 30 150 62 Q170 90 230 95"/></circle>`,
  };
  function behaviors(box, F) {
    box.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(270px,1fr))">${F.behaviors.map((b) => `<div class="panel">
      <svg viewBox="0 0 240 100" width="100%" style="background:radial-gradient(#0e1a38,#03050b);border-radius:12px"><g filter="url(#bgl)">${ANIM[b.key] || ""}</g><defs><filter id="bgl"><feGaussianBlur stdDeviation="1.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs></svg>
      <div style="display:flex;align-items:baseline;justify-content:space-between;margin-top:8px"><div style="font:700 15px var(--disp);color:#fff">${esc(b.name)}</div><div class="bigstat" style="font-size:26px">${Z.fmt(b.n)}</div></div>
      ${b.top[0] ? `<div class="s muted" style="font-size:11.5px;cursor:pointer" data-rid="${b.top[0].id}">“${esc(b.top[0].txt.slice(0, 120))}…”</div>` : ""}
      <button class="btn sm" style="margin-top:8px" data-q='${esc(b.q)}'>See the reports →</button></div>`).join("")}</div>`;
    Z.$$("#fgb [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
    Z.$$("#fgb [data-q]").forEach((e) => (e.onclick = () => goSearch(e.dataset.q)));
  }

  // ------------------------------------------------------------ FIVE OBSERVABLES
  function observables(box, F) {
    const icon = { lift: ANIM["falling-leaf"].replace("falling", ""), accel: ANIM["hover-dart"], hyper: `<path d="M10 50 H230" stroke="#5df2a0" stroke-width="2" stroke-dasharray="20 200"><animate attributeName="stroke-dashoffset" values="0;-220" dur=".9s" repeatCount="indefinite"/></path>`,
      lowobs: `<circle cx="120" cy="50" r="10" fill="#fff"><animate attributeName="opacity" values="1;1;0;0;1" dur="3s" repeatCount="indefinite"/></circle>`, transmed: ANIM.water };
    box.innerHTML = `<div class="panel glow" style="margin-bottom:16px"><div class="muted">The Pentagon's former AATIP program used <b>five observables</b> to describe what makes some UAP reports hard to explain. Below: how often each shows up in witness text, and the strongest examples — description, not proof.</div></div>
      <div class="grid g5">${F.observables.map((o) => `<div class="panel"><svg viewBox="0 0 240 100" width="100%" style="background:radial-gradient(#0e1a38,#03050b);border-radius:12px">${icon[o.key] || ""}</svg>
        <div style="font:700 16px var(--disp);color:#fff;margin-top:8px">${esc(o.name)}</div><div class="dim" style="font-size:11.5px">${esc(o.desc)}</div>
        <div class="bigstat" style="font-size:32px;margin-top:6px">${Z.fmt(o.n)}</div>${spark(F.decades.map((d) => o.dec[d] || 0), "#8b6cff", 200, 30)}
        <div class="list" style="margin-top:6px">${o.top.slice(0, 2).map((r) => `<div class="item" data-rid="${r.id}" style="grid-template-columns:1fr"><div class="s" style="font-size:11.5px">${esc(r.txt || "")}</div><div class="m">${esc(r.location || "")} · ${r.year}</div></div>`).join("")}</div>
        <button class="btn sm" style="margin-top:8px" data-q='${esc(o.q)}'>All →</button></div>`).join("")}</div>`;
    Z.$$("#fgb [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
    Z.$$("#fgb [data-q]").forEach((e) => (e.onclick = () => goSearch(e.dataset.q)));
  }

  // ------------------------------------------------------------ EFFECTS ATLAS
  function effects(box, F) {
    const K = [["em", "Electromagnetic (cars, radios, power)", "#ffd36b"], ["trace", "Ground traces", "#ff9e6e"], ["physical", "Physiological effects", "#ff5d8f"], ["radar", "Radar contacts", "#8b6cff"], ["landing", "Landings", "#5df2a0"], ["animals", "Animal reactions", "#3fd6ff"]];
    box.innerHTML = `<div class="panel" style="padding:0;overflow:hidden;position:relative"><div id="fgfx" style="height:calc(100vh - 250px);min-height:480px"></div>
      <div class="gpanel" style="left:14px;top:14px;width:300px"><div class="k">Physical effects atlas</div><div class="dim" style="font-size:11.5px;margin:4px 0 8px">Up to 1,500 highest-signal reports per effect. Click a dot for the dossier.</div>
      ${K.map(([k, n, c]) => `<label class="pill2" style="display:flex;margin:5px 0"><input type="checkbox" data-fx="${k}" checked><i style="width:10px;height:10px;border-radius:50%;background:${c};display:inline-block"></i>${n} <span class="mono dim" style="margin-left:auto">${Z.fmt(F.effects[k].n)}</span></label>`).join("")}</div></div>`;
    const map = L.map("fgfx", { worldCopyJump: true, preferCanvas: true }).setView([35, -40], 3); Z.baseLayer(map);
    const layers = {};
    K.forEach(([k, n, c]) => { layers[k] = L.layerGroup(F.effects[k].pts.map(([id, la, lo, y, sg]) => L.circleMarker([la, lo], { radius: 3 + sg / 30, color: c, weight: 0, fillOpacity: 0.75 }).bindTooltip(`${n} · ${y}`).on("click", () => Z.openReport(id)))).addTo(map); });
    Z.$$("[data-fx]").forEach((cb) => (cb.onchange = () => (cb.checked ? layers[cb.dataset.fx].addTo(map) : map.removeLayer(layers[cb.dataset.fx]))));
    Z.onLeave(() => map.remove());
  }

  // ------------------------------------------------------------ CRASH LEGENDS
  const EXTRA = [
    { title: "Maury Island", date: "1947-06-21", year: 1947, location: "Puget Sound, Washington, USA", lat: 47.37, lon: -122.45, status: "Hoax", summary: "Harbor patrolmen claimed doughnut-shaped craft dropped slag on their boat. The Air Force concluded it was a hoax; two investigating officers died in a plane crash carrying the 'samples'." },
    { title: "Aztec, New Mexico", date: "1948-03-25", year: 1948, location: "Aztec, New Mexico, USA", lat: 36.82, lon: -107.99, status: "Hoax", summary: "Frank Scully's 1950 book claimed a saucer with small bodies was recovered. The story traced to two con men selling a 'doodlebug' oil-finding device." },
    { title: "Ubatuba fragments", date: "1957-09-14", year: 1957, location: "Ubatuba, Brazil", lat: -23.43, lon: -45.08, status: "Disputed", summary: "A newspaper columnist received magnesium fragments said to come from an exploding disc. Purity claims were later disputed; origin never established." },
    { title: "Kingman", date: "1953-05-21", year: 1953, location: "Kingman, Arizona, USA", lat: 35.19, lon: -114.05, status: "Unresolved", summary: "Second-hand testimony of a recovered craft and body; no documentary evidence has surfaced." },
  ];
  async function legends(box) {
    const C = (await Z.get("/api/cases", 3600e3)).filter((c) => c.category === "Crash/retrieval").map((c) => ({ ...c, slug: c.slug })).concat(EXTRA).sort((a, b) => a.year - b.year);
    const col = { Explained: "#5df2a0", "Likely explained": "#3fd6ff", Disputed: "#ffb547", Unresolved: "#ff5d8f", Hoax: "#aaa" };
    box.innerHTML = `<div class="grid g46" style="align-items:start"><div class="panel" style="padding:0;overflow:hidden;position:sticky;top:10px"><div id="fglm" style="height:560px"></div></div>
      <div class="list">${C.map((c) => `<div class="item" ${c.slug ? `data-slug="${c.slug}"` : ""} style="grid-template-columns:auto 1fr"><span class="status st-${c.status.split(" ")[0]}">${esc(c.status)}</span>
        <div><div class="t">${esc(c.title)} <span class="dim mono">${c.year}</span></div><div class="m">${esc(c.location)}</div><div class="s" style="-webkit-line-clamp:3">${esc(c.summary)}</div></div></div>`).join("")}</div></div>`;
    const map = L.map("fglm").setView([30, -60], 2); Z.baseLayer(map);
    C.forEach((c) => L.circleMarker([c.lat, c.lon], { radius: 8, color: col[c.status] || "#fff", weight: 2, fillOpacity: 0.4 }).bindTooltip(`${c.title} · ${c.status}`).addTo(map).on("click", () => c.slug && Z.openCase(c.slug)));
    Z.$$("[data-slug]").forEach((e) => (e.onclick = () => Z.openCase(e.dataset.slug)));
    Z.onLeave(() => map.remove());
  }

  // ------------------------------------------------------------ BUILD-A-SIGHTING
  function build(box, F) {
    const S = { shape: "triangle", color: "", motion: "", sound: "", wit: "" };
    const opts = {
      shape: F.craft.slice(0, 16).map((c) => c.shape),
      color: ["white", "red", "orange", "green", "blue", "silver", "black"],
      motion: [["hovering", '"hovered" OR hovering'], ["fast", '"fast" OR "high speed"'], ["zigzag", "zigzag OR erratic"], ["silent glide", '"silent" OR "no sound"'], ["shot away", '"shot off" OR "took off"']],
      sound: [["silent", '"no sound" OR silent'], ["humming", "hum OR humming OR buzzing"]],
      wit: [["pilot", "pilot"], ["police", "police"], ["military", "military"], ["family", "wife OR husband OR family"]],
    };
    box.innerHTML = `<div class="grid g46"><div class="panel glow">
        <div class="ph"><h3>Build your sighting</h3><span class="sub">ZETA finds the real reports that match</span></div>
        <div class="k">Shape</div><div style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:6px 0 12px">${opts.shape.map((s) => `<div class="item" data-shape="${s}" title="${esc(NAMES[s] || s)}" style="grid-template-columns:1fr;padding:4px;height:52px">${Z.glyph(s)}</div>`).join("")}</div>
        <div class="k">Color</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px">${opts.color.map((c) => `<span class="chip" data-color="${c}">${c}</span>`).join("")}</div>
        <div class="k">Motion</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px">${opts.motion.map(([l, q]) => `<span class="chip" data-motion='${esc(q)}'>${l}</span>`).join("")}</div>
        <div class="k">Sound</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px">${opts.sound.map(([l, q]) => `<span class="chip" data-sound='${esc(q)}'>${l}</span>`).join("")}</div>
        <div class="k">Witness</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px">${opts.wit.map(([l, q]) => `<span class="chip" data-wit='${esc(q)}'>${l}</span>`).join("")}</div>
        <div style="display:flex;gap:6px"><button class="btn pri" id="bsw">See it in 3D</button><button class="btn" id="bsp">Make a postcard</button></div></div>
      <div class="panel"><div style="display:flex;gap:18px;align-items:center"><div style="width:140px;height:110px" id="bsg"></div><div><div class="k">Matching reports</div><div class="bigstat" id="bsn">…</div><div class="muted" id="bsr"></div></div></div>
        <div class="list" id="bsl" style="margin-top:10px"></div></div></div>`;
    const total = (F.craft.reduce((s, c) => s + c.n, 0)) || 1;
    let last = null;
    const run = async () => {
      Z.$("#bsg").innerHTML = Z.glyph(S.shape);
      const parts = [S.color && `"${S.color}"`, S.motion && `(${S.motion})`, S.sound && `(${S.sound})`, S.wit && `(${S.wit})`].filter(Boolean);
      const qs = new URLSearchParams({ shape: S.shape, size: 8, sort: "signal" }); if (parts.length) qs.set("q", parts.join(" AND "));
      const j = await Z.api("/api/search?" + qs); last = j;
      Z.$("#bsn").textContent = Z.fmt(j.total);
      const pct = (100 * j.total) / total;
      Z.$("#bsr").innerHTML = j.total === 0 ? "Nobody has ever reported exactly this — you'd be the first." : `${pct < 0.05 ? "Ultra-rare" : pct < 0.5 ? "Rare" : pct < 3 ? "Uncommon" : "Common"} — ${pct.toFixed(pct < 1 ? 3 : 1)}% of all shaped reports. ${j.rows[0] ? `Strongest match: ${esc(j.rows[0].location || "")}, ${j.rows[0].year}.` : ""}`;
      Z.$("#bsl").innerHTML = j.rows.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div></div><span></span></div>`).join("");
      Z.$$("#bsl [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
      Z.$$("[data-shape]").forEach((e) => (e.style.borderColor = e.dataset.shape === S.shape ? "rgba(93,242,160,.7)" : ""));
    };
    const tog = (attr, key) => Z.$$(`[data-${attr}]`).forEach((c) => (c.onclick = () => { const v = c.dataset[attr]; S[key] = S[key] === v ? "" : v; Z.$$(`[data-${attr}]`).forEach((x) => x.classList.toggle("on", S[key] === x.dataset[attr])); run(); }));
    Z.$$("[data-shape]").forEach((e) => (e.onclick = () => { S.shape = e.dataset.shape; run(); }));
    tog("color", "color"); tog("motion", "motion"); tog("sound", "sound"); tog("wit", "wit");
    const motionKey = () => (/zigzag/.test(S.motion) ? "erratic" : /shot/.test(S.motion) ? "fast" : /fast/.test(S.motion) ? "fast" : /hover/.test(S.motion) ? "stationary" : "slow");
    Z.$("#bsw").onclick = () => { Z.store.set("wv", { shape: S.shape, color: S.color, motion: motionKey(), title: "Your sighting" }); Z.go("#/witness"); };
    Z.$("#bsp").onclick = () => Z.postcard && Z.postcard({ kicker: "MY SIGHTING · BUILT IN ZETA", title: `${S.color ? S.color[0].toUpperCase() + S.color.slice(1) + " " : ""}${NAMES[S.shape] || S.shape}`,
      body: `${Z.$("#bsr").textContent}`, stat: [Z.fmt(last ? last.total : 0), "matching reports"], shape: S.shape, stamp: last && last.total < 10 ? "RARE" : "LOGGED" });
    run();
  }
})();
