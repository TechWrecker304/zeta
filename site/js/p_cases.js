/* Case Files — landmark incidents as cinematic dossiers */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const ST = { Explained: "#5df2a0", "Likely explained": "#3fd6ff", Disputed: "#ffb547", Unresolved: "#ff5d8f", Hoax: "#aaa" };
  const stClass = (s) => "st-" + s.split(" ")[0];
  function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
  function art(cv, c) {
    const w = (cv.width = cv.clientWidth * 2), h = (cv.height = cv.clientHeight * 2), x = cv.getContext("2d");
    let s = hash(c.slug); const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0), (s % 10000) / 10000);
    const col = ST[c.status] || "#8b6cff";
    const g = x.createRadialGradient(w * (0.5 + rnd() * 0.4), h * 0.3, 10, w * 0.6, h * 0.4, w * 0.9);
    g.addColorStop(0, col + "55"); g.addColorStop(0.5, "#0a1124"); g.addColorStop(1, "#03050b");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.8})`; x.fillRect(rnd() * w, rnd() * h, rnd() * 2.4, rnd() * 2.4); }
    // horizon silhouette
    x.fillStyle = "#03050b"; x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= 20; i++) x.lineTo((i / 20) * w, h * (0.78 + rnd() * 0.1));
    x.lineTo(w, h); x.fill();
    // the object
    const ox = w * (0.25 + rnd() * 0.5), oy = h * (0.22 + rnd() * 0.25), r = 10 + rnd() * 20;
    const og = x.createRadialGradient(ox, oy, 0, ox, oy, r * 6); og.addColorStop(0, "#fff"); og.addColorStop(0.15, col); og.addColorStop(1, "transparent");
    x.fillStyle = og; x.beginPath(); x.arc(ox, oy, r * 6, 0, 6.3); x.fill();
    if (/disk|saucer|disc|Tic|egg|craft/i.test(c.summary + c.reported)) { x.strokeStyle = "#ffffffcc"; x.lineWidth = 3; x.beginPath(); x.ellipse(ox, oy, r * 2.2, r * 0.7, -0.2, 0, 6.3); x.stroke(); }
    if (/triang|V |formation|lights/i.test(c.summary)) { x.fillStyle = "#fff"; [[-1, 0.6], [1, 0.6], [0, -0.8]].forEach(([a, b]) => { x.beginPath(); x.arc(ox + a * r * 2, oy + b * r * 2, 4, 0, 6.3); x.fill(); }); }
    // scan rings
    x.strokeStyle = col + "44"; x.lineWidth = 1.5; for (let i = 1; i < 4; i++) { x.beginPath(); x.arc(ox, oy, r * 3 * i, 0, 6.3); x.stroke(); }
  }

  Z.closeCase = () => { const d = Z.$("#dossier"); d.classList.remove("on"); d.innerHTML = ""; if (Z._caseMap) { Z._caseMap.remove(); Z._caseMap = null; } };
  Z.openCase = async (slug) => {
    Z.closeDrawer();
    const j = await Z.api("/api/case/" + slug);
    const c = j.case, n = j.near, ev = c.evidence;
    const d = Z.$("#dossier"); d.classList.add("on"); d.scrollTop = 0;
    const col = ST[c.status] || "#8b6cff";
    d.innerHTML = `<div class="dos">
      <div style="display:flex;justify-content:space-between;align-items:center"><div class="k">ZETA CASE FILE // ${esc(c.category.toUpperCase())} // ${esc(c.cc)}</div><button class="iconbtn" id="cx">✕</button></div>
      <div class="head"><div><div class="mono dim">${esc(c.date)} · ${esc(c.location)}</div><h1><span class="typer" id="ttl"></span></h1><p style="font-size:17px;color:#cfd8ea;max-width:720px">${esc(c.summary)}</p></div>
        <div style="text-align:right"><div class="stamp" style="color:${col}">${esc(c.status.toUpperCase())}</div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:18px"><button class="btn pri" id="cai">AI dossier</button><button class="btn" id="cexp">Export</button></div></div></div>
      <div class="grid g4" style="margin-top:24px">
        <div class="panel kpi"><div class="k">Hynek class</div><div class="v">${esc(c.hynek)}</div></div>
        <div class="panel kpi"><div class="k">Witnesses</div><div class="v">${Z.fmt(ev.witnesses)}${ev.witnesses >= 50 ? "+" : ""}</div></div>
        <div class="panel kpi"><div class="k">Database reports nearby</div><div class="v">${Z.fmt(n.count)}</div><div class="d">150 km · ±1 year</div></div>
        <div class="panel kpi"><div class="k">Evidence strength</div><div class="v" id="evs"></div><div class="meter" style="margin-top:8px"><i id="evm"></i></div></div></div>
      <div class="grid g64" style="margin-top:16px">
        <div class="panel" style="padding:0;overflow:hidden"><div class="minimap" id="cmap" style="height:340px;border:0;border-radius:0"></div></div>
        <div class="panel"><div class="ph"><h3>Evidence profile</h3></div><div id="crad" style="display:grid;place-items:center"></div></div></div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>What was reported</h3></div><p style="font-size:15px">${esc(c.reported)}</p></div>
      <div class="grid g3" style="margin-top:16px">${c.explanations.map((x, i) => `<div class="panel" style="border-top:2px solid ${["#8b6cff", "#3fd6ff", "#ff5d8f"][i]}"><div class="k">${esc(x.view)}</div><p style="margin:8px 0 0">${esc(x.text)}</p></div>`).join("")}</div>
      <div class="panel glow" style="margin-top:16px;display:none" id="caibox"><div class="ph"><h3>AI analyst dossier</h3></div><div class="ai" id="caiout"></div></div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>Reports in ZETA within 150 km, ±1 year</h3><span class="sub">${Z.fmt(n.count)} found</span></div><div class="list">${n.top.slice(0, 20).map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}${r.month ? "-" + String(r.month).padStart(2, "0") : ""}${r.day ? "-" + String(r.day).padStart(2, "0") : ""}</span></div><div class="s">${esc(r.txt || "")}</div><div class="m">${r.km} km · ${esc((Z.ref.sources || {})[r.src] || r.src)}</div></div><span></span></div>`).join("") || '<div class="muted">None in the database.</div>'}</div></div>
      <div class="panel" style="margin-top:16px"><div class="ph"><h3>Sources</h3></div>${c.sources.map((s) => `<a class="btn sm" style="margin:4px" target="_blank" rel="noopener noreferrer" href="${esc(s.u)}">${esc(s.t)} ↗</a>`).join("")}<div class="dim" style="font-size:12px;margin-top:8px">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join(" ")}</div></div>
    </div>`;
    // typewriter
    let i = 0; const T = c.title; const tt = Z.$("#ttl"); const ty = setInterval(() => { tt.textContent = T.slice(0, ++i); if (i >= T.length) { clearInterval(ty); tt.style.borderRight = "0"; } }, 32);
    Z.sound.ping(330, 0.9);
    const score = [Math.min(1, Math.log10(ev.witnesses + 1) / 3), ev.trained, ev.radar, ev.photo || ev.video, ev.physical, ev.military || ev.official, ev.independent].map((v) => +v);
    const total = Math.round((100 * score.reduce((a, b) => a + b, 0)) / score.length);
    Z.$("#evs").textContent = total; setTimeout(() => (Z.$("#evm").style.width = total + "%"), 100);
    Z.ch.radar(Z.$("#crad"), ["Witnesses", "Trained", "Radar", "Imagery", "Physical", "Official", "Independent"], score, { size: 300 });
    Z.$("#cx").onclick = Z.closeCase;
    Z.$$("#dossier [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
    const m = (Z._caseMap = L.map("cmap", { zoomControl: false, attributionControl: false }).setView([c.lat, c.lon], 7));
    Z.baseLayer(m);
    L.circle([c.lat, c.lon], { radius: 150000, color: "#5df2a0", weight: 1, dashArray: "5 6", fillOpacity: 0.03 }).addTo(m);
    L.marker([c.lat, c.lon], { icon: L.divIcon({ className: "", html: `<div style="width:18px;height:18px;border-radius:50%;background:${col};box-shadow:0 0 0 6px ${col}44,0 0 30px ${col}"></div>` }) }).addTo(m);
    n.top.forEach((r) => r.lat && L.circleMarker([r.lat, r.lon], { radius: 4, color: Z.sigColor(r.signal), weight: 1, fillOpacity: 0.7 }).addTo(m).on("click", () => Z.openReport(r.id)));
    setTimeout(() => m.invalidateSize(), 300);
    let aiText = null;
    Z.$("#cai").onclick = async (e) => {
      e.target.disabled = true; Z.$("#caibox").style.display = "block"; Z.$("#caiout").innerHTML = '<span class="dots">Compiling dossier</span>';
      try { const j2 = await Z.api("/api/ai/case/" + slug, { method: "POST" }); if (j2.error) throw new Error(j2.error); aiText = j2.answer; Z.$("#caiout").innerHTML = Z.md(j2.answer); }
      catch (err) { Z.$("#caiout").innerHTML = `<span class="amb">${esc(err.message)}</span>`; }
      e.target.disabled = false;
    };
    Z.$("#cexp").onclick = async () => { const j3 = await Z.api("/api/export", { method: "POST", body: { kind: "case", slug, ai: aiText } }); window.open(j3.url, "_blank"); };
  };

  Z.page("cases", {
    title: "Case Files", section: "Investigate", crumb: "Investigate · Landmark incidents", nofilters: true,
    suggest: ["Which case files have the strongest evidence?", "Compare Rendlesham and Tehran", "Which famous cases were solved?"],
    async render(wrap, arg) {
      const C = await Z.get("/api/cases", 3600e3);
      let flt = "All", sort = "year";
      wrap.innerHTML = `<div class="ph"><h3 style="font-size:22px">Landmark case files</h3><span class="sub">${C.length} incidents · from 1561 to 2024</span>
        <div class="r"><div class="seg" id="cst">${["All", "Explained", "Likely explained", "Disputed", "Unresolved"].map((s) => `<button data-v="${s}" class="${s === "All" ? "on" : ""}">${s}</button>`).join("")}</div>
        <select id="csort"><option value="year">Chronological</option><option value="ev">Evidence strength</option></select></div></div>
        <div class="cases" id="cgrid" style="margin-top:12px"></div>`;
      const evs = (c) => { const e = c.evidence; return [Math.min(1, Math.log10(e.witnesses + 1) / 3), e.trained, e.radar, e.photo || e.video, e.physical, e.military || e.official, e.independent].reduce((a, b) => a + +b, 0); };
      const draw = () => {
        let L2 = C.filter((c) => flt === "All" || c.status === flt);
        L2 = sort === "ev" ? L2.sort((a, b) => evs(b) - evs(a)) : L2.sort((a, b) => a.year - b.year);
        Z.$("#cgrid").innerHTML = L2.map((c) => `<div class="case" data-slug="${c.slug}"><canvas></canvas><div class="yr">${c.year}</div><div class="in">
          <div style="display:flex;gap:6px"><span class="status ${stClass(c.status)}">${esc(c.status)}</span><span class="tag">${esc(c.hynek)}</span><span class="tag">${esc(c.category)}</span></div>
          <h4>${esc(c.title)}</h4><div class="loc">${esc(c.location)} · ${esc(c.date)}</div></div></div>`).join("");
        Z.$$(".case").forEach((el) => { const c = C.find((x) => x.slug === el.dataset.slug); requestAnimationFrame(() => art(el.querySelector("canvas"), c)); el.onclick = () => Z.openCase(c.slug); });
      };
      Z.$$("#cst button").forEach((b) => (b.onclick = () => { Z.$$("#cst button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); flt = b.dataset.v; draw(); }));
      Z.$("#csort").onchange = (e) => { sort = e.target.value; draw(); };
      draw();
      Z.pageCtx = { cases: C.map((c) => ({ slug: c.slug, title: c.title, status: c.status, year: c.year })) };
      if (arg) Z.openCase(arg);
    },
  });
})();
