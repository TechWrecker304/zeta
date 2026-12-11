/* Sky Check — reconstruct the witness's sky (planets, Moon, stars) */
(function () {
  const Z = window.ZETA, esc = Z.esc, A = window.Astronomy;
  let STARS = null, LINES = null;
  const D = Math.PI / 180;
  async function loadSky() {
    if (!STARS) { STARS = await (await fetch("vendor/sky/stars.json")).json(); LINES = await (await fetch("vendor/sky/clines.json")).json(); }
  }
  function altaz(raDeg, dec, lat, lst) {
    const H = (lst * 15 - raDeg) * D, d = dec * D, p = lat * D;
    const sa = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H);
    const alt = Math.asin(sa);
    const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H));
    return [alt / D, ((az / D) + 360) % 360];
  }
  const BODIES = [["Sun", "#ffd36b"], ["Moon", "#e8ecf5"], ["Venus", "#fff6d8"], ["Jupiter", "#ffe0b0"], ["Mars", "#ff8a65"], ["Saturn", "#f3d9a0"], ["Mercury", "#c9c9c9"]];
  function bodies(date, lat, lon) {
    const obs = new A.Observer(lat, lon, 0), out = [];
    for (const [b, col] of BODIES) {
      try {
        const eq = A.Equator(b, date, obs, true, true), hz = A.Horizon(date, obs, eq.ra, eq.dec, "normal");
        let mag = null; try { mag = A.Illumination(b, date).mag; } catch (e) {}
        out.push({ name: b, alt: hz.altitude, az: hz.azimuth, mag, col });
      } catch (e) {}
    }
    return out;
  }
  Z.skyCalc = { altaz, bodies, load: async () => { await loadSky(); return { STARS, LINES }; } };
  const compass = (az) => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round(az / 22.5) % 16];

  Z.sky = {
    async draw(cv, o) {
      await loadSky();
      const S = cv.width, x = cv.getContext("2d"), cx = S / 2, cy = S / 2, R = S / 2 - (o.mini ? 14 : 34);
      const date = o.date, lat = o.lat, lon = o.lon;
      const lst = (A.SiderealTime(date) + lon / 15 + 24) % 24;
      const B = bodies(date, lat, lon);
      const sun = B.find((b) => b.name === "Sun");
      const sa = sun ? sun.alt : -30;
      // sky colour by sun altitude
      const night = sa < -18 ? 1 : sa > 0 ? 0 : -sa / 18;
      const top = d3.interpolateRgb("#2f6fb8", "#02040c")(night), bot = d3.interpolateRgb("#9cc7f0", "#0a1530")(night);
      x.clearRect(0, 0, S, S);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, top); g.addColorStop(1, bot);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 6.3); x.fill();
      x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 6.3); x.clip();
      const P = (alt, az) => { const r = R * (90 - alt) / 90; return [cx - r * Math.sin(az * D), cy - r * Math.cos(az * D)]; };
      // alt rings
      x.strokeStyle = "rgba(140,170,230,.12)"; x.lineWidth = 1;
      [30, 60].forEach((a) => { x.beginPath(); x.arc(cx, cy, R * (90 - a) / 90, 0, 6.3); x.stroke(); });
      // constellation lines
      if (!o.mini || night > 0.5) {
        x.strokeStyle = `rgba(120,160,255,${0.22 * night})`; x.lineWidth = o.mini ? 0.8 : 1.1;
        for (const con of LINES) for (const seg of con) {
          x.beginPath(); let started = false;
          for (const [ra, dec] of seg) { const [al, az] = altaz(ra, dec, lat, lst); if (al < -2) { started = false; continue; } const [px, py] = P(al, az); started ? x.lineTo(px, py) : x.moveTo(px, py); started = true; }
          x.stroke();
        }
      }
      // stars
      const named = [];
      for (const [ra, dec, mag, bv, nm] of STARS) {
        if (night < 0.25 && mag > 1) continue;
        const [al, az] = altaz(ra, dec, lat, lst); if (al < 0) continue;
        const [px, py] = P(al, az); const r = Math.max(0.4, (o.mini ? 2.6 : 4.2) - mag * (o.mini ? 0.45 : 0.7));
        const c = d3.interpolateRgb("#a9c7ff", "#ffd2a1")(Math.min(1, Math.max(0, (bv + 0.2) / 1.8)));
        x.fillStyle = c; x.globalAlpha = Math.min(1, night * 1.2 * (1.2 - mag / 6)); x.beginPath(); x.arc(px, py, r, 0, 6.3); x.fill();
        if (nm && mag < 1.6) named.push({ px, py, nm, mag, al, az });
      }
      x.globalAlpha = 1;
      if (!o.mini) { x.fillStyle = "rgba(190,210,255,.55)"; x.font = "11px Inter"; named.forEach((n) => x.fillText(n.nm, n.px + 6, n.py - 4)); }
      // bodies
      const vis = [];
      for (const b of B) {
        if (b.alt < -1) continue;
        const [px, py] = P(Math.max(0, b.alt), b.az);
        const big = b.name === "Sun" ? 16 : b.name === "Moon" ? 12 : Math.max(4, 8 - (b.mag || 0) * 1.2);
        const gl = x.createRadialGradient(px, py, 0, px, py, big * (o.mini ? 2.2 : 3.4)); gl.addColorStop(0, b.col); gl.addColorStop(0.3, b.col + "aa"); gl.addColorStop(1, "transparent");
        x.fillStyle = gl; x.beginPath(); x.arc(px, py, big * (o.mini ? 2.2 : 3.4), 0, 6.3); x.fill();
        x.fillStyle = "#fff"; x.beginPath(); x.arc(px, py, big * (o.mini ? 0.35 : 0.45), 0, 6.3); x.fill();
        x.fillStyle = "#fff"; x.font = `${o.mini ? 600 : 700} ${o.mini ? 20 : 13}px Space Grotesk`; x.fillText(b.name, px + big + 4, py + 4);
        vis.push(b);
      }
      if (o.highlight) { const [px, py] = P(o.highlight.alt, o.highlight.az); x.strokeStyle = "#ff5d8f"; x.lineWidth = 2; x.setLineDash([6, 5]); x.beginPath(); x.arc(px, py, 22, 0, 6.3); x.stroke(); x.setLineDash([]); }
      x.restore();
      // horizon ring + compass
      x.strokeStyle = "rgba(93,242,160,.55)"; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R, 0, 6.3); x.stroke();
      x.fillStyle = "#5df2a0"; x.font = `700 ${o.mini ? 22 : 14}px JetBrains Mono`; x.textAlign = "center";
      [["N", 0], ["E", 90], ["S", 180], ["W", 270]].forEach(([l, a]) => { const r = R + (o.mini ? 0 : 18); x.fillText(l, cx - r * Math.sin(a * D) * (o.mini ? 0.9 : 1), cy - r * Math.cos(a * D) * (o.mini ? 0.9 : 1) + 5); });
      x.textAlign = "left";
      return { bodies: B, sunAlt: sa, lst, night };
    },
  };

  Z.page("sky", {
    title: "Sky Check", section: "Investigate", crumb: "Investigate · Was it Venus?", nofilters: true,
    suggest: ["How do I tell Venus from a UFO?", "What's the brightest thing in this sky?", "Why do planets seem to move or change colour?"],
    async render(wrap, arg) {
      let lat = 33.4, lon = -104.5, date = new Date(), rep = null;
      if (arg) { const p = arg.split(","); lat = +p[0]; lon = +p[1]; if (p[2]) date = new Date(p.slice(2).join(",")); }
      else { const off = Math.round(lon / 15); const loc = new Date(Date.now() + off * 3600e3); date = new Date(Date.UTC(loc.getUTCFullYear(), loc.getUTCMonth(), loc.getUTCDate(), 21 - off, 0)); }
      const rid = new URLSearchParams(location.hash.split("?")[1] || "").get("r");
      wrap.innerHTML = `<div class="skywrap"><div class="dome" id="dome"><canvas id="skycv" width="1400" height="1400"></canvas>
          <div class="gpanel" style="left:14px;bottom:14px;right:14px;display:flex;gap:12px;align-items:center;padding:10px 14px">
            <button class="btn sm pri" id="splay">▶ Animate</button><span class="mono dim">−12h</span><input type="range" id="soff" min="-720" max="720" step="5" value="0" style="flex:1"><span class="mono dim">+12h</span><span class="mono mint" id="stime" style="min-width:150px;text-align:right"></span></div></div>
        <div class="panel" style="overflow:auto">
          <div class="ph"><h3>Witness sky</h3><span class="sub">reconstructed</span></div>
          <div class="k">Place</div><div style="display:flex;gap:6px;margin:6px 0"><input type="text" id="splace" placeholder="City, State / Country" style="flex:1"><button class="btn sm" id="sgo">Go</button></div>
          <div style="display:flex;gap:6px"><input type="number" step="0.01" id="slat" value="${lat.toFixed(3)}" style="width:50%"><input type="number" step="0.01" id="slon" value="${lon.toFixed(3)}" style="width:50%"></div>
          <div class="k" style="margin-top:10px">Date & time (UTC)</div>
          <div style="display:flex;gap:6px;margin-top:6px"><input type="date" id="sdate" style="flex:1"><input type="time" id="stm" style="width:110px"></div>
          <div class="dim" style="font-size:11.5px;margin-top:4px">Local ≈ UTC ${lon >= 0 ? "+" : "−"}${Math.abs(Math.round(lon / 15))}h (solar). Use the slider to scan the night.</div>
          <button class="btn" id="snow" style="margin-top:8px;width:100%">Now</button>
          <div id="srep"></div>
          <div class="k" style="margin-top:14px">Above the horizon</div><div id="sbods"></div>
          <div class="panel" style="margin-top:14px;background:rgba(93,242,160,.05)"><div class="k">Field notes</div>
            <ul class="muted" style="padding-left:18px;font-size:12.5px;margin:6px 0">
              <li><b>Venus</b> (mag −4) is the #1 “UFO”: low, brilliant, seems to follow your car, twinkles in colours near the horizon.</li>
              <li><b>Jupiter</b> and <b>Sirius</b> come next; Sirius flashes red, green and blue when low.</li>
              <li>Starlink trains and the ISS move and fade; they can't be reconstructed here, but the IFO engine flags their tell-tale descriptions.</li></ul></div>
        </div></div>`;
      const cv = Z.$("#skycv");
      const fit = () => { const r = Z.$("#dome").getBoundingClientRect(); const s = Math.min(r.width, r.height); cv.style.width = s + "px"; cv.style.height = s + "px"; cv.style.margin = "0 auto"; };
      fit(); addEventListener("resize", fit); Z.onLeave(() => removeEventListener("resize", fit));
      let off = 0, anim = null;
      const setInputs = () => { const iso = date.toISOString(); Z.$("#sdate").value = iso.slice(0, 10); Z.$("#stm").value = iso.slice(11, 16); };
      setInputs();
      const render = async () => {
        const t = new Date(date.getTime() + off * 60000);
        const res = await Z.sky.draw(cv, { lat, lon, date: t });
        const loc = new Date(t.getTime() + Math.round(lon / 15) * 3600e3);
        Z.$("#stime").textContent = `${t.toISOString().slice(0, 16).replace("T", " ")} UTC · ~${loc.toISOString().slice(11, 16)} local`;
        const up = res.bodies.filter((b) => b.alt > 0).sort((a, b) => (a.mag ?? 0) - (b.mag ?? 0));
        Z.$("#sbods").innerHTML = (up.length ? up.map((b) => `<div class="item" style="grid-template-columns:auto 1fr auto;cursor:default"><span style="width:12px;height:12px;border-radius:50%;background:${b.col};box-shadow:0 0 10px ${b.col};margin-top:4px"></span>
          <div><div class="t">${b.name}</div><div class="m">${b.alt.toFixed(1)}° up · ${compass(b.az)} (${b.az.toFixed(0)}°)</div></div><span class="mono">${b.mag != null ? "mag " + b.mag.toFixed(1) : ""}</span></div>`).join("") : '<div class="muted">No planets or Moon above the horizon.</div>')
          + `<div class="muted" style="font-size:12px;margin-top:6px">Sun ${res.sunAlt.toFixed(1)}° — ${res.sunAlt > 0 ? "daytime" : res.sunAlt > -6 ? "civil twilight" : res.sunAlt > -12 ? "nautical twilight" : res.sunAlt > -18 ? "astronomical twilight" : "full night"}</div>`;
        Z.pageCtx = { lat, lon, utc: t.toISOString(), bodies_up: up.map((b) => ({ name: b.name, alt: +b.alt.toFixed(1), az: +b.az.toFixed(0), mag: b.mag })), report: rep && { id: rep.id, text: (rep.desc || rep.summary || "").slice(0, 400) } };
      };
      const readInputs = () => { lat = +Z.$("#slat").value; lon = +Z.$("#slon").value; date = new Date(Z.$("#sdate").value + "T" + (Z.$("#stm").value || "00:00") + ":00Z"); off = 0; Z.$("#soff").value = 0; render(); };
      ["#slat", "#slon", "#sdate", "#stm"].forEach((s) => (Z.$(s).onchange = readInputs));
      Z.$("#soff").oninput = (e) => { off = +e.target.value; render(); };
      Z.$("#snow").onclick = () => { date = new Date(); setInputs(); off = 0; Z.$("#soff").value = 0; render(); };
      Z.$("#splay").onclick = () => {
        if (anim) { clearInterval(anim); anim = null; Z.$("#splay").textContent = "▶ Animate"; return; }
        Z.$("#splay").textContent = "❚❚ Pause"; anim = setInterval(() => { off += 6; if (off > 720) off = -720; Z.$("#soff").value = off; render(); }, 60);
      };
      Z.onLeave(() => anim && clearInterval(anim));
      const go = async () => { const g = await Z.api("/api/geocode?q=" + encodeURIComponent(Z.$("#splace").value)); if (g.error) return Z.toast(esc(g.error)); Z.$("#slat").value = g.lat.toFixed(3); Z.$("#slon").value = g.lon.toFixed(3); readInputs(); };
      Z.$("#sgo").onclick = go; Z.$("#splace").onkeydown = (e) => e.key === "Enter" && go();
      render();
    },
  });
})();
