/* "What did I just see?" — real-time sighting checker */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const MOT = [["stationary", "Hovering / still"], ["slow", "Slow, steady"], ["fast", "Fast, steady"], ["line", "Line of lights"], ["erratic", "Erratic / zigzag"], ["fell", "Fell / streaked"], ["rose", "Rose / drifted up"], ["spiral", "Spiral / cloud"]];
  const ELEV = [["low", "Near horizon"], ["mid", "Halfway up"], ["high", "High"], ["overhead", "Overhead"]];
  const COLS = ["white", "orange", "red", "green", "blue", "multi"];
  const SHAPES = ["light", "orb", "fireball", "triangle", "disk", "cigar", "formation", "tic-tac", "diamond", "changing"];

  Z.page("wdijs", {
    title: "What did I just see?", section: "Play", icon: "sky", crumb: "Live · check a sighting right now", nofilters: true,
    suggest: ["How do I tell a satellite from a plane?", "What does a Starlink train look like?", "Why does Venus seem to move?"],
    async render(wrap) {
      const now = new Date(); const pad = (n) => String(n).padStart(2, "0");
      const F = Z.store.get("wdijs_last", {}) || {};
      const S = { lat: F.lat ?? null, lon: F.lon ?? null, place: F.place || "", date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
        tz: -now.getTimezoneOffset() / 60, direction: "", elevation: "", motion: "", color: "", shape: "", duration_s: "", desc: "" };
      wrap.innerHTML = `<div class="grid g46" style="align-items:start">
        <div class="panel glow">
          <div class="k">Live sighting check</div><div style="font:700 30px/1.1 var(--disp);color:#fff">What did I <span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">just see?</span></div>
          <div class="muted" style="margin:4px 0 14px">Tell ZETA where you were and what it did. It checks satellites, Starlink trains, rocket launches, planets, weather and 140,000 past reports.</div>
          <div class="k">Where</div>
          <div style="display:flex;gap:6px;margin:6px 0"><input id="wplace" type="text" placeholder="City, State — or click the map" value="${esc(S.place)}" style="flex:1"><button class="btn sm" id="wgeo">📍 Use my location</button></div>
          <div id="wmap" style="height:190px;border-radius:12px;overflow:hidden;margin-bottom:12px"></div>
          <div class="grid g3"><div><div class="k">Date</div><input id="wdate" type="date" value="${S.date}" style="width:100%"></div><div><div class="k">Local time</div><input id="wtime" type="time" value="${S.time}" style="width:100%"></div><div><div class="k">UTC offset</div><input id="wtz" type="number" step="0.5" value="${S.tz}" style="width:100%"></div></div>
          <div class="grid g2" style="margin-top:12px">
            <div><div class="k">Which way were you looking?</div><svg viewBox="0 0 160 160" width="150" style="display:block;margin:6px auto">
              <circle cx="80" cy="80" r="70" fill="rgba(10,16,32,.8)" stroke="rgba(120,150,210,.3)"/>
              ${DIRS.map((d, i) => { const a = (i * 45 - 90) * Math.PI / 180; return `<g class="wdir" data-d="${d}" style="cursor:pointer"><circle cx="${80 + Math.cos(a) * 52}" cy="${80 + Math.sin(a) * 52}" r="15" fill="rgba(93,242,160,.06)" stroke="rgba(93,242,160,.35)"/><text x="${80 + Math.cos(a) * 52}" y="${84 + Math.sin(a) * 52}" text-anchor="middle" fill="#dbe4f5" font-size="11" font-family="JetBrains Mono">${d}</text></g>`; }).join("")}
              <circle cx="80" cy="80" r="5" fill="#5df2a0"/></svg></div>
            <div><div class="k">How high?</div><div style="display:flex;flex-direction:column;gap:5px;margin-top:6px">${ELEV.map(([k, l]) => `<span class="chip" data-el="${k}">${l}</span>`).join("")}</div></div></div>
          <div class="k" style="margin-top:12px">What did it do?</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${MOT.map(([k, l]) => `<span class="chip" data-mo="${k}">${l}</span>`).join("")}</div>
          <div class="k" style="margin-top:8px">Color</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${COLS.map((c) => `<span class="chip" data-co="${c}">${c}</span>`).join("")}</div>
          <div class="k" style="margin-top:8px">Shape</div><div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin:6px 0">${SHAPES.map((s) => `<div class="item" data-sh="${s}" title="${s}" style="grid-template-columns:1fr;padding:3px;height:40px">${Z.glyph(s)}</div>`).join("")}</div>
          <div class="grid g2" style="margin-top:8px"><div><div class="k">How long (seconds)</div><input id="wdur" type="number" placeholder="e.g. 90" style="width:100%"></div><div><div class="k">&nbsp;</div><button class="btn pri" id="wgo" style="width:100%">Check it ✦</button></div></div>
          <textarea id="wdesc" placeholder="Anything else — 'string of lights in a perfect line, silent, faded one by one'" style="width:100%;height:64px;margin-top:10px"></textarea></div>
        <div id="wout"><div class="panel" style="min-height:480px;display:grid;place-items:center;text-align:center"><div><div style="width:160px;height:120px;margin:0 auto;opacity:.6">${Z.glyph("formation")}</div>
          <div class="muted" style="max-width:380px;margin:auto">Fill in what you can — place and time matter most. Then press <b>Check it</b>.</div><div id="wlog" style="margin-top:24px;text-align:left"></div></div></div></div></div>`;
      // map
      const map = L.map("wmap", { zoomControl: false, attributionControl: false }).setView(S.lat != null ? [S.lat, S.lon] : [38.9, -77], S.lat != null ? 7 : 3); Z.baseLayer(map);
      let mk = S.lat != null ? L.circleMarker([S.lat, S.lon], { radius: 8, color: "#5df2a0", fillOpacity: 0.5 }).addTo(map) : null;
      const setPt = (la, lo) => { S.lat = la; S.lon = lo; if (mk) mk.setLatLng([la, lo]); else mk = L.circleMarker([la, lo], { radius: 8, color: "#5df2a0", fillOpacity: 0.5 }).addTo(map); Z.$("#wplace").value = `${la.toFixed(3)}, ${lo.toFixed(3)}`; };
      map.on("click", (e) => setPt(e.latlng.lat, e.latlng.lng));
      setTimeout(() => map.invalidateSize(), 300);
      Z.onLeave(() => map.remove());
      Z.$("#wgeo").onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { setPt(p.coords.latitude, p.coords.longitude); map.setView([S.lat, S.lon], 8); }, () => Z.toast("Location blocked — type a city or click the map")) : Z.toast("No geolocation in this browser");
      Z.$("#wplace").onchange = () => { const v = Z.$("#wplace").value.trim(); const m = v.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/); if (m) setPt(+m[1], +m[3]); else { S.lat = S.lon = null; S.place = v; } };
      const pick = (sel, key, attr) => Z.$$(sel).forEach((e) => (e.onclick = () => { S[key] = S[key] === e.dataset[attr] ? "" : e.dataset[attr]; Z.$$(sel).forEach((x) => x.classList.toggle("on", x.dataset[attr] === S[key])); if (sel === ".wdir") Z.$$(".wdir circle").forEach((c, i) => c.setAttribute("fill", Z.$$(".wdir")[i].dataset.d === S.direction ? "rgba(93,242,160,.5)" : "rgba(93,242,160,.06)")); if (sel === "[data-sh]") Z.$$("[data-sh]").forEach((x) => (x.style.borderColor = x.dataset.sh === S.shape ? "rgba(93,242,160,.7)" : "")); }));
      pick(".wdir", "direction", "d"); pick("[data-el]", "elevation", "el"); pick("[data-mo]", "motion", "mo"); pick("[data-co]", "color", "co"); pick("[data-sh]", "shape", "sh");
      const showLog = () => { const lg = Z.store.get("wdijs_log", []); const el = Z.$("#wlog"); if (!el || !lg.length) return;
        el.innerHTML = `<div class="k">Your sighting log</div><div class="list">${lg.slice(0, 6).map((x) => `<div class="item" style="grid-template-columns:1fr auto"><div><div class="t">${esc(x.verdict)}</div><div class="m">${esc(x.when)} · ${esc(x.where)}</div></div><span class="mono dim">${x.conf}</span></div>`).join("")}</div>`; };
      showLog();
      Z.$("#wgo").onclick = async () => {
        const body = { lat: S.lat, lon: S.lon, place: S.lat == null ? Z.$("#wplace").value.trim() : null, date: Z.$("#wdate").value, time: Z.$("#wtime").value, tz: Z.$("#wtz").value,
          direction: S.direction, elevation: S.elevation, motion: S.motion, color: S.color, shape: S.shape, duration_s: Z.$("#wdur").value, desc: Z.$("#wdesc").value };
        if (body.lat == null && !body.place) return Z.toast("Where were you? Type a city or click the map.");
        Z.store.set("wdijs_last", { lat: S.lat, lon: S.lon, place: body.place });
        Z.$("#wout").innerHTML = `<div class="panel" style="min-height:480px;display:grid;place-items:center"><div style="text-align:center"><div class="radar" style="width:140px;height:140px;margin:auto;border-radius:50%;border:1px solid rgba(93,242,160,.4);background:conic-gradient(from 0deg,rgba(93,242,160,.35),transparent 30%);animation:spin2 1.6s linear infinite"></div>
          <div class="dots muted" style="margin-top:16px">Checking satellites, launches, planets and weather</div></div></div>`;
        let j; try { j = await Z.api("/api/whatdidisee", { method: "POST", body }); if (j.error) throw new Error(j.error); }
        catch (e) { Z.$("#wout").innerHTML = `<div class="panel"><span class="amb">${esc(e.message)}</span></div>`; return; }
        render(j, body);
      };
      const render = (j, body) => {
        const un = /^Unidentified/.test(j.verdict);
        const col = un ? "#ff5d8f" : "#5df2a0";
        Z.pageCtx = { check: { verdict: j.verdict, confidence: j.confidence, ranked: j.ranked.map((r) => [r.label, r.score]), desc: j.desc, sky_up: Object.entries(j.sky || {}).filter(([k, b]) => b.alt > 0).map(([k, b]) => `${k} ${b.alt}°/${b.az}°`) } };
        const lg = Z.store.get("wdijs_log", []); lg.unshift({ verdict: j.verdict, conf: j.confidence, when: j.local.replace("T", " ").slice(0, 16), where: body.place || `${(+j.lat).toFixed(2)}, ${(+j.lon).toFixed(2)}` }); Z.store.set("wdijs_log", lg.slice(0, 40));
        Z.$("#wout").innerHTML = `<div class="panel glow" style="background:linear-gradient(135deg,${Z.rgba(col, 0.12)},rgba(6,10,22,.7))">
            <div style="display:flex;gap:18px;align-items:center"><div style="width:120px;height:90px">${Z.glyph(j.shape || "light")}</div>
            <div style="flex:1"><div class="k">Most likely</div><div style="font:700 32px/1.05 var(--disp);color:#fff">${esc(j.verdict)}</div>
            <div class="meter" style="margin-top:10px;max-width:360px"><i style="width:${j.confidence}%;background:${col}"></i></div><div class="mono dim" style="font-size:11.5px;margin-top:4px">confidence ${j.confidence}/100 · ${j.hynek || ""} · strangeness ${j.strange}</div></div></div>
            <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn pri" id="w3d">◎ Reconstruct in 3D</button><button class="btn" id="wpc">Postcard</button><button class="btn" id="wsky">Open Sky Check</button><button class="btn ghost" id="wagain">New check</button></div></div>
          <div class="panel" style="margin-top:14px"><div class="ph"><h3>Evidence, ranked</h3></div>${j.ranked.length ? j.ranked.map((h) => `<div class="hyp"><div>${esc(h.label)}</div><div class="meter"><i style="width:${h.score}%"></i></div><div class="mono">${h.score}</div><div class="why">${h.why.map(esc).join(" · ")}</div></div>`).join("") : `<div class="muted">Nothing conventional lined up. ${j.strange_why.map(esc).join(" · ")}</div>`}</div>
          <div class="grid g2" style="margin-top:14px">
            <div class="panel"><div class="ph"><h3>Your sky then</h3></div><canvas id="wdome" width="600" height="600" style="width:100%;max-width:280px;display:block;margin:auto"></canvas></div>
            <div class="panel"><div class="ph"><h3>Live checks</h3></div><div style="font-size:12.5px">${Z.liveHTML({ weather: j.weather, launches: j.launches, satellites: j.satellites })}</div></div></div>
          <div class="grid g2" style="margin-top:14px">
            <div class="panel"><div class="ph"><h3>Past reports within 100 km</h3><span class="sub">${Z.fmt(j.history.count)}</span></div><div class="list">${j.history.top.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div></div><span></span></div>`).join("") || '<div class="muted">None — you may be first.</div>'}</div></div>
            <div class="panel"><div class="ph"><h3>Others who saw something like it</h3></div><div class="list">${j.similar.slice(0, 5).map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}<div><div class="t">${esc(r.location || "")} <span class="dim mono">${r.year}</span></div><div class="s">${esc(r.txt || "")}</div></div><span></span></div>`).join("") || '<div class="muted">Add a description for look-alikes.</div>'}</div></div></div>`;
        Z.$$("#wout [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
        if (Z.sky) Z.sky.draw(Z.$("#wdome"), { lat: j.lat, lon: j.lon, date: new Date(j.utc), mini: true });
        Z.$("#w3d").onclick = () => { Z.store.set("wv", { lat: j.lat, lon: j.lon, utc: j.utc, shape: j.shape, color: j.color, motion: j.motion || "slow", direction: j.direction, elevation: j.elevation, title: "Your sighting", text: j.desc, date: j.local.replace("T", " ").slice(0, 16), suspect: un ? null : j.verdict }); Z.go("#/witness"); };
        Z.$("#wpc").onclick = () => Z.postcard({ kicker: "WHAT DID I JUST SEE? · ZETA", title: j.verdict, sub: `${j.local.replace("T", " ").slice(0, 16)} · ${body.place || (+j.lat).toFixed(2) + ", " + (+j.lon).toFixed(2)}`, body: j.ranked[0] ? j.ranked[0].why.join(". ") : j.desc, stat: [j.confidence, "confidence"], shape: j.shape, stamp: un ? "UNIDENTIFIED" : "IDENTIFIED" });
        Z.$("#wsky").onclick = () => Z.go(`#/sky/${j.lat},${j.lon},${j.utc}`);
        Z.$("#wagain").onclick = () => Z.rerender();
      };
    },
  });
})();
