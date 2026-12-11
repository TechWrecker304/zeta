/* ZETA web edition — 2D globe fallback for browsers without WebGL.
 * Some machines have WebGL switched off (hardware acceleration off, corporate policy, iOS Lockdown Mode,
 * old GPUs). globe.gl throws there, so Z.makeGlobe hands back this canvas globe instead. It speaks the same
 * chained API the pages use (hexBinPointsData, pointsData, ringsData, labelsData, heatmapsData, particlesData,
 * pointOfView, controls, onGlobeClick …); anything it doesn't draw is accepted and ignored. */
(function () {
  const Z = window.ZETA;

  let glOK = null;
  Z.hasGL = () => {
    if (glOK !== null) return glOK;
    try { const c = document.createElement("canvas"); glOK = !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch (e) { glOK = false; }
    return glOK;
  };
  /** friendly panel for pure-3D views (Witness View, spin viewer) when WebGL is off */
  Z.noGL = (el, what) => {
    el.innerHTML = `<div class="empty" style="display:grid;place-items:center;height:100%;min-height:260px;text-align:center;padding:24px">
      <div><h3 style="margin:0 0 8px">${what || "This view"} needs 3D graphics</h3>
      <p class="muted" style="max-width:420px;margin:0 auto">Your browser has WebGL turned off. Switch on hardware acceleration in your browser settings (or try another browser or device) to see it. Everything else in ZETA works without it.</p></div></div>`;
  };

  let WORLD = null;
  const world = () => WORLD || (WORLD = fetch("vendor/sky/countries-50m.json").then((r) => r.json()).then((t) => topojson.feature(t, t.objects.countries)).catch(() => null));

  Z.flatGlobe = (el, o = {}) => {
    el.innerHTML = "";
    el.style.position = el.style.position || "relative";
    const cv = document.createElement("canvas");
    cv.style.cssText = "width:100%;height:100%;display:block;cursor:grab;touch-action:none";
    el.appendChild(cv);
    const tag = document.createElement("div");
    tag.className = "mono dim"; tag.style.cssText = "position:absolute;left:50%;top:8px;transform:translateX(-50%);font-size:10.5px;pointer-events:none;opacity:.6;white-space:nowrap";
    tag.textContent = "2D view · WebGL is off in this browser"; el.appendChild(tag);
    const ctx = cv.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, land = null, raf = 0, alive = true, t0 = performance.now();
    const st = { lat: o.lat ?? 30, lng: o.lng ?? -60, alt: o.alt ?? 2.2, data: {}, acc: {}, cb: {} };
    const controls = { autoRotate: o.rotate !== false, autoRotateSpeed: o.speed || 0.35, enableDamping: true, enableZoom: true, update() {} };
    const proj = d3.geoOrthographic().clipAngle(90);
    const path = d3.geoPath(proj, ctx);
    const grat = d3.geoGraticule10();
    world().then((w) => { land = w; });

    const size = () => { W = el.clientWidth || 600; H = el.clientHeight || 400; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const acc = (k, d, fb) => { const f = st.acc[k]; return f === undefined ? fb : typeof f === "function" ? f(d) : f; };
    const vis = (lng, lat) => d3.geoDistance([lng, lat], [-proj.rotate()[0], -proj.rotate()[1]]) < Math.PI / 2;

    function draw(now) {
      if (!alive) return;
      const dt = Math.min(64, now - (draw.last || now)); draw.last = now;
      if (controls.autoRotate && !drag) st.lng += (controls.autoRotateSpeed * dt) / 120;
      const r = (Math.min(W, H) / 2) * (2.25 / Math.max(1.1, st.alt)) * 0.92;
      proj.scale(r).translate([W / 2, H / 2]).rotate([-st.lng, -st.lat]);
      ctx.clearRect(0, 0, W, H);
      // atmosphere + ocean
      const g = ctx.createRadialGradient(W / 2, H / 2, r * 0.9, W / 2, H / 2, r * 1.12);
      g.addColorStop(0, "rgba(63,214,255,.20)"); g.addColorStop(1, "rgba(63,214,255,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, r * 1.12, 0, 7); ctx.fill();
      ctx.fillStyle = "#050c1c"; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(110,168,255,.08)"; ctx.lineWidth = 0.6; ctx.beginPath(); path(grat); ctx.stroke();
      if (land) { ctx.fillStyle = "#13233f"; ctx.strokeStyle = "rgba(110,168,255,.25)"; ctx.lineWidth = 0.5; ctx.beginPath(); path(land); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = "rgba(63,214,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 7); ctx.stroke();
      const dot = (lng, lat, rad, col) => { if (!vis(lng, lat)) return; const p = proj([lng, lat]); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 7); ctx.fill(); };
      // heatmap / hexbins / particles / points → dots
      for (const cells of st.data.heatmaps || []) for (const d of cells || []) { const w = acc("heatmapPointWeight", d, 1); dot(acc("heatmapPointLng", d, d.lng), acc("heatmapPointLat", d, d.lat), 1 + Math.min(6, w * 0.9), `rgba(255,120,90,${Math.min(0.75, 0.15 + w * 0.08)})`); }
      const hex = st.data.hexBinPoints || [];
      if (hex.length) {
        let mx = 1; for (const d of hex) mx = Math.max(mx, acc("hexBinPointWeight", d, 1));
        for (const d of hex) { const w = acc("hexBinPointWeight", d, 1), t = Math.sqrt(w / mx); dot(acc("hexBinPointLng", d, d.lng), acc("hexBinPointLat", d, d.lat), 0.8 + t * 5, `rgba(${Math.round(63 + 192 * t)},${Math.round(214 - 120 * t)},${Math.round(255 - 112 * t)},${0.35 + t * 0.55})`); }
      }
      for (const set of st.data.particles || []) { const list = acc("particlesList", set, set) || []; const col = acc("particlesColor", set, "rgba(63,214,255,.75)"); for (const d of list) dot(acc("particleLng", d, d.lng), acc("particleLat", d, d.lat), 1, col); }
      for (const d of st.data.points || []) dot(acc("pointLng", d, d.lng), acc("pointLat", d, d.lat), 1.6, acc("pointColor", d, "#3fd6ff"));
      // rings pulse
      const ph = ((now - t0) % 1600) / 1600;
      for (const d of st.data.rings || []) { const lng = acc("ringLng", d, d.lng), lat = acc("ringLat", d, d.lat); if (!vis(lng, lat)) continue; const p = proj([lng, lat]); ctx.strokeStyle = `rgba(255,93,143,${1 - ph})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p[0], p[1], 2 + ph * 14, 0, 7); ctx.stroke(); }
      // labels
      ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
      for (const d of st.data.labels || []) { const lng = acc("labelLng", d, d.lng), lat = acc("labelLat", d, d.lat); if (!vis(lng, lat)) continue; const p = proj([lng, lat]), col = acc("labelColor", d, "#ffd36b"); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, 7); ctx.fill(); const tx = acc("labelText", d, ""); if (tx) { ctx.fillStyle = "rgba(230,240,255,.9)"; ctx.fillText(tx, p[0] + 6, p[1] + 4); } }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);

    // drag to rotate, wheel/pinch-ish zoom, click → onGlobeClick / onLabelClick
    let drag = null, moved = 0;
    cv.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY, st.lng, st.lat]; moved = 0; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy)); const k = 180 / Math.max(80, proj.scale() * 2.2); st.lng = drag[2] - dx * k; st.lat = Math.max(-85, Math.min(85, drag[3] + dy * k)); });
    cv.addEventListener("pointerup", (e) => {
      cv.style.cursor = "grab"; const wasDrag = moved > 5; drag = null; if (wasDrag) return;
      const rect = cv.getBoundingClientRect(), xy = [e.clientX - rect.left, e.clientY - rect.top];
      for (const d of st.data.labels || []) { const lng = acc("labelLng", d, d.lng), lat = acc("labelLat", d, d.lat); if (!vis(lng, lat)) continue; const p = proj([lng, lat]); if (Math.hypot(p[0] - xy[0], p[1] - xy[1]) < 9 && st.cb.onLabelClick) return st.cb.onLabelClick(d); }
      const ll = proj.invert(xy); if (ll && d3.geoDistance(ll, [-proj.rotate()[0], -proj.rotate()[1]]) < Math.PI / 2 && st.cb.onGlobeClick) st.cb.onGlobeClick({ lat: ll[1], lng: ll[0] });
    });
    cv.addEventListener("wheel", (e) => { if (!controls.enableZoom) return; e.preventDefault(); st.alt = Math.max(0.6, Math.min(4, st.alt * (e.deltaY > 0 ? 1.08 : 0.93))); }, { passive: false });
    const ro = new ResizeObserver(size); ro.observe(el);

    // chainable stand-in for the globe.gl instance
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : sink), apply: () => sink });
    const api = {
      width() { size(); return P; }, height() { size(); return P; },
      controls: () => controls, renderer: () => sink, scene: () => sink, camera: () => sink, postProcessingComposer: () => sink,
      pointOfView(v) { if (!v) return { lat: st.lat, lng: st.lng, altitude: st.alt }; if (v.lat != null) st.lat = v.lat; if (v.lng != null) st.lng = v.lng; if (v.altitude != null) st.alt = v.altitude; return P; },
      pauseAnimation() { cancelAnimationFrame(raf); return P; }, resumeAnimation() { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); return P; },
      toGlobeCoords(x, y) { const ll = proj.invert([x, y]); return ll ? { lat: ll[1], lng: ll[0] } : null; },
      getCoords() { return { x: 0, y: 0, z: 0 }; },
      _flat: true,
      _zdispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); el.innerHTML = ""; },
    };
    const P = new Proxy(api, {
      get(t, k) {
        if (k in t) return t[k];
        if (typeof k !== "string") return undefined;
        return (...args) => {
          if (/Data$/.test(k)) { st.data[k.replace(/Data$/, "")] = args[0] || []; return P; }
          if (/^on[A-Z]/.test(k)) { st.cb[k] = args[0]; return P; }
          if (args.length) st.acc[k] = args[0];
          return P;
        };
      },
    });
    return P;
  };
})();
