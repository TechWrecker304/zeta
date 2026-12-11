/* 3D Witness View — stand where the witness stood and watch the sighting rebuilt */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const DIRW = { north: 0, northeast: 45, "north-east": 45, east: 90, southeast: 135, "south-east": 135, south: 180, southwest: 225, "south-west": 225, west: 270, northwest: 315, "north-west": 315 };
  const DIRS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
  Z.parseMotion = (t) => { t = (t || "").toLowerCase();
    if (/line of|string of|in a line|single file|row of|train of/.test(t)) return "line";
    if (/zig|erratic|darting around/.test(t)) return "erratic";
    if (/fell|falling|streak|tail|shooting star/.test(t)) return "fell";
    if (/rose|rising|floated|drift|lantern/.test(t)) return "rose";
    if (/shot off|took off|zoomed|darted|sped away|accelerat/.test(t)) return "dart";
    if (/hover|stationary|not moving|motionless|still in the sky/.test(t)) return "stationary";
    if (/fast|high speed|incredible speed/.test(t)) return "fast";
    return "slow"; };
  Z.parseDir = (t) => { t = (t || "").toLowerCase(); let best = null; for (const [w, a] of Object.entries(DIRW)) if (new RegExp("\\b" + w + "(ern)?\\b").test(t) && (!best || w.length > best[0].length)) best = [w, a]; return best ? best[1] : null; };
  Z.parseElev = (t) => { t = (t || "").toLowerCase(); if (/overhead|right above|directly above/.test(t)) return 72; if (/horizon|low in the sky|treetop|tree line|just above the trees/.test(t)) return 9; return 26; };

  Z.page("witness", {
    title: "Witness View", section: "Investigate", icon: "sky", crumb: "Investigate · 3D sighting reconstruction", full: true, nofilters: true,
    suggest: ["What could this have been?", "Was any planet in that direction?", "How would Starlink look from here?"],
    async render(wrap, arg) {
      let cfg = Z.store.get("wv", null) || { shape: "disk", motion: "stationary", title: "Example sighting" };
      let rep = null;
      if (arg && /^\d+$/.test(arg)) {
        rep = await Z.api("/api/report/" + arg);
        const t = (rep.desc || "") + " " + (rep.summary || "");
        cfg = { shape: rep.shape, color: Z.colorFromText(t), motion: Z.parseMotion(t), az: Z.parseDir(t), alt: Z.parseElev(t), lat: rep.lat, lon: rep.lon, utc: rep.utc,
          title: rep.location || "Reported sighting", text: rep.desc || rep.summary, date: Z.dstr(rep), suspect: rep.analysis && rep.analysis.hypotheses[0] && rep.analysis.hypotheses[0].label, id: rep.id };
      }
      if (cfg.direction && cfg.az == null) cfg.az = DIRS[cfg.direction];
      if (cfg.elevation && cfg.alt == null) cfg.alt = { low: 9, mid: 30, high: 58, overhead: 75 }[cfg.elevation];
      const az0 = cfg.az ?? 225, alt0 = cfg.alt ?? 26;
      const date = cfg.utc ? new Date(cfg.utc) : (() => { const d = new Date(); d.setUTCHours(2, 30, 0, 0); return d; })();
      const lat = cfg.lat ?? 38.9, lon = cfg.lon ?? -77.0;
      wrap.innerHTML = `<div id="wv" style="position:absolute;inset:0;background:#000;cursor:grab"></div>
        <div class="gpanel" style="left:18px;top:16px;max-width:460px"><div class="k">3D witness view · reconstruction</div>
          <div style="font:700 22px var(--disp);color:#fff">${esc(cfg.title || "Sighting")}</div><div class="mono dim" style="font-size:11.5px">${esc(cfg.date || date.toUTCString().slice(0, 22))} · ${lat.toFixed(2)}, ${lon.toFixed(2)}</div>
          ${cfg.text ? `<div class="muted gp-quote" style="font-size:12.5px;margin-top:8px;max-height:110px;overflow:auto">“${esc(cfg.text.slice(0, 600))}”</div>` : ""}
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="tag">${esc(cfg.shape || "light")}</span><span class="tag">${esc(cfg.motion || "slow")}</span>${cfg.color ? `<span class="tag">${esc(cfg.color)}</span>` : ""}<span class="tag">az ${Math.round(az0)}° · alt ${Math.round(alt0)}°</span>${cfg.suspect ? `<span class="tag ok">engine: ${esc(cfg.suspect)}</span>` : ""}</div>
          <div class="dim gp-quote" style="font-size:11px;margin-top:6px">Drag to look around · scroll to zoom. Sky, stars and planets are computed for that exact time and place.</div></div>
        <div class="gpanel gp-hide-sm" style="right:18px;top:16px;text-align:center;min-width:120px"><div class="k">Heading</div><div class="bigstat" style="font-size:34px" id="wvh">—</div><div class="mono dim" id="wvp"></div></div>
        <div class="gpanel gp-bar" style="left:50%;transform:translateX(-50%);bottom:18px;display:flex;gap:8px;align-items:center">
          <button class="btn sm pri" id="wvr">↻ Replay</button><button class="btn sm" id="wvl">◎ Look at object</button><button class="btn sm" id="wvn">Night vision</button><button class="btn sm" id="wvlab">Labels</button>
          <select id="wvm">${["stationary", "slow", "fast", "erratic", "dart", "line", "fell", "rose"].map((m) => `<option ${m === cfg.motion ? "selected" : ""}>${m}</option>`).join("")}</select>
          ${cfg.id ? `<button class="btn sm" data-act="report" data-id="${cfg.id}">Dossier</button>` : ""}</div>`;
      const el = Z.$("#wv");
      if (!Z.hasGL()) { Z.noGL(el, "Witness View"); return; }
      const T = await Z.three();
      const R = new T.WebGLRenderer({ antialias: true }); R.setPixelRatio(Math.min(Z.lite() ? 1.25 : 1.5, devicePixelRatio)); R.setSize(el.clientWidth, el.clientHeight); el.appendChild(R.domElement);
      Z.lowfx(true);
      const S = new T.Scene(); const cam = new T.PerspectiveCamera(60, el.clientWidth / el.clientHeight, 0.1, 2000); cam.position.set(0, 1.7, 0);
      const D = Math.PI / 180;
      const dir = (alt, az, r) => new T.Vector3(Math.cos(alt * D) * Math.sin(az * D) * r, Math.sin(alt * D) * r + 1.7, -Math.cos(alt * D) * Math.cos(az * D) * r);
      // --- sky
      const { STARS } = await Z.skyCalc.load();
      const B = Z.skyCalc.bodies(date, lat, lon); const sun = B.find((b) => b.name === "Sun"); const sa = sun ? sun.alt : -30;
      const night = sa < -18 ? 1 : sa > 0 ? 0 : -sa / 18;
      const top = new T.Color().lerpColors(new T.Color(0x2f6fb8), new T.Color(0x01030a), night), hor = new T.Color().lerpColors(new T.Color(0xa8cdf0), new T.Color(0x16295a), night);
      const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { top: { value: top }, hor: { value: hor } },
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
        fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = max(vP.y,0.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.55)),1.0);}" });
      S.add(new T.Mesh(new T.SphereGeometry(900, 48, 24), skyM));
      const lst = (Astronomy.SiderealTime(date) + lon / 15 + 24) % 24;
      if (night > 0.2) {
        [[ -2, 1.6, 4.2], [1.6, 3.2, 2.6], [3.2, 5.6, 1.5]].forEach(([m0, m1, sz]) => {
          const pos = [], col = [];
          for (const [ra, dec, mag, bv] of STARS) { if (mag < m0 || mag >= m1) continue; const [al, az] = Z.skyCalc.altaz(ra, dec, lat, lst); if (al < -1) continue; const v = dir(al, az, 850); pos.push(v.x, v.y, v.z);
            const c = new T.Color().setHSL(0.6 - Math.min(1, Math.max(0, (bv + 0.2) / 2)) * 0.5, 0.35, 0.85); col.push(c.r * night, c.g * night, c.b * night); }
          const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
          S.add(new T.Points(g, new T.PointsMaterial({ size: sz, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false })));
        });
      }
      const labels = [];
      const COLB = { Sun: 0xffd36b, Moon: 0xe8ecf5, Venus: 0xfff6d8, Jupiter: 0xffe0b0, Mars: 0xff8a65, Saturn: 0xf3d9a0, Mercury: 0xcccccc };
      B.forEach((b) => { if (b.alt < -2 || (b.name === "Sun" && sa < 0)) return; const sz = b.name === "Moon" ? 40 : b.name === "Sun" ? 90 : Math.max(6, 18 - (b.mag || 0) * 3);
        const sp = Z.glowSprite(T, COLB[b.name], sz); sp.position.copy(dir(b.alt, b.az, 820)); S.add(sp); labels.push({ name: b.name, pos: sp.position.clone() }); });
      // --- ground, hills, trees
      const ground = new T.Mesh(new T.CircleGeometry(1000, 64), new T.MeshBasicMaterial({ color: new T.Color().lerpColors(new T.Color(0x3a4a2a), new T.Color(0x020306), night) })); ground.rotation.x = -Math.PI / 2; S.add(ground);
      const hillPos = [], N = 240;
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; const h = 10 + 14 * Math.abs(Math.sin(a * 3.1) * Math.cos(a * 1.7)) + 6 * Math.sin(a * 11.3) ** 2; const x = Math.sin(a) * 700, z = -Math.cos(a) * 700;
        hillPos.push(x, -1, z, x, h, z); }
      const idx = []; for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      const hg = new T.BufferGeometry(); hg.setAttribute("position", new T.Float32BufferAttribute(hillPos, 3)); hg.setIndex(idx);
      S.add(new T.Mesh(hg, new T.MeshBasicMaterial({ color: new T.Color().lerpColors(new T.Color(0x2c3a2c), new T.Color(0x070b18), night), side: T.DoubleSide })));
      const treeM = new T.MeshBasicMaterial({ color: new T.Color().lerpColors(new T.Color(0x1f2a1c), new T.Color(0x000000), night) });
      for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 260, h = 6 + Math.random() * 10; const t = new T.Mesh(new T.ConeGeometry(h * 0.28, h, 6), treeM); t.position.set(Math.sin(a) * r, h / 2, -Math.cos(a) * r); S.add(t); }
      if (night > 0.4) { const glowM = Z.glowSprite(T, 0xffa860, 900); glowM.material.opacity = 0.12; glowM.position.copy(dir(0, (az0 + 140) % 360, 700)); glowM.scale.set(900, 120, 1); S.add(glowM); }
      S.add(new T.HemisphereLight(0x9ab0d0, 0x0a0c10, 0.9 + (1 - night) * 1.5)); const dl = new T.DirectionalLight(0xffffff, 1.2); dl.position.set(5, 10, 3); S.add(dl);
      // --- the object
      let motion = cfg.motion || "slow";
      const isLight = ["light", "star", "flash", "sphere", "orb", "fireball", "circle", "formation"].includes(cfg.shape);
      const DIST = isLight ? 140 : 90;
      let objs = [];
      const build = () => {
        objs.forEach((o) => S.remove(o)); objs = [];
        const n = motion === "line" ? 9 : 1;
        for (let i = 0; i < n; i++) { const o = Z.craftMesh(T, motion === "line" ? "light" : cfg.shape || "light", cfg.color); o.scale.setScalar(isLight || motion === "line" ? 1.6 : 2.2); S.add(o); objs.push(o); }
      };
      build();
      let t0 = performance.now();
      const place = (o, alt, az) => { o.position.copy(dir(alt, az, DIST)); o.lookAt(cam.position); o.rotateX(Math.PI / 2 * 0.25); };
      const animate = (t) => {
        const s = (t - t0) / 1000;
        objs.forEach((o, i) => {
          let alt = alt0, az = az0;
          if (motion === "stationary") { alt += Math.sin(s * 0.8) * 0.4; o.scale.setScalar((isLight ? 1.6 : 2.2) * (1 + Math.sin(s * 3) * 0.05)); }
          else if (motion === "slow") { const p = (s % 28) / 28; az += -25 + p * 50; alt += Math.sin(p * Math.PI) * 6; }
          else if (motion === "fast") { const p = Math.min(1, (s % 7) / 4); az += -60 + p * 120; alt += Math.sin(p * Math.PI) * 12; }
          else if (motion === "erratic") { az += Math.sin(s * 1.3) * 14 + Math.sin(s * 4.1) * 5; alt += Math.cos(s * 2.2) * 6 + Math.sin(s * 5.3) * 3; }
          else if (motion === "dart") { const p = s % 9; if (p > 5) { const q = (p - 5) / 1.2; az += q * q * 40; alt += q * q * 25; } else alt += Math.sin(s) * 0.5; }
          else if (motion === "line") { const p = (s % 40) / 40; az += -60 + p * 120 - i * 2.2; alt += 20 + Math.sin(p * Math.PI) * 15 - i * 0.6 - 15; }
          else if (motion === "fell") { const p = (s % 4) / 1.4; alt = p > 1 ? -10 : 60 - p * 55; az += p * 15; o.visible = p <= 1; }
          else if (motion === "rose") { const p = (s % 40) / 40; alt = 4 + p * 45 + Math.sin(s * 2) * 0.8; az += Math.sin(s * 0.7) * 3 + p * 10; o.children.forEach((c) => c.material && c.material.color && c.material.color.setHSL(0.07, 1, 0.5 + Math.sin(s * 9) * 0.08)); }
          place(o, alt, az);
          o.rotation.z += 0.004;
          if (o.userData.changing) o.children[0].material.color.setHSL((s * 0.15) % 1, 0.8, 0.65);
        });
      };
      // --- look controls
      let yaw = az0 * D, pitch = Math.min(60, alt0) * D, drag = null, fov = 60;
      const look = () => { const v = new T.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.cos(yaw)); cam.lookAt(cam.position.clone().add(v)); };
      const pts = new Map(); let pinch = null;
      const setFov = (f) => { fov = Math.max(12, Math.min(90, f)); cam.fov = fov; cam.updateProjectionMatrix(); };
      el.onpointerdown = (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture && el.setPointerCapture(e.pointerId);
        if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = [Math.hypot(a[0] - b[0], a[1] - b[1]), fov]; drag = null; }
        else { drag = [e.clientX, e.clientY, yaw, pitch]; el.style.cursor = "grabbing"; } };
      window.addEventListener("pointerup", (pu = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { drag = null; el.style.cursor = "grab"; } }));
      el.onpointercancel = pu;
      el.onpointermove = (e) => {
        if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; setFov(pinch[1] * pinch[0] / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1]))); return; }
        if (!drag) return; yaw = drag[2] - (e.clientX - drag[0]) * 0.004 * (fov / 60); pitch = Math.max(-0.3, Math.min(1.5, drag[3] + (e.clientY - drag[1]) * 0.004 * (fov / 60))); };
      el.onwheel = (e) => { e.preventDefault(); setFov(fov + e.deltaY * 0.03); };
      var pu;
      // labels overlay
      const lab = document.createElement("div"); lab.style.cssText = "position:absolute;inset:0;pointer-events:none;font:600 11px JetBrains Mono;color:#ffd36b"; wrap.appendChild(lab);
      let showLab = true;
      const drawLabels = () => {
        if (!showLab) { lab.innerHTML = ""; return; }
        lab.innerHTML = labels.map((L0) => { const p = L0.pos.clone().project(cam); if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return ""; return `<div style="position:absolute;left:${(p.x + 1) / 2 * el.clientWidth + 10}px;top:${(1 - p.y) / 2 * el.clientHeight - 6}px">${L0.name}</div>`; }).join("")
          + (objs[0] ? (() => { const p = objs[0].position.clone().project(cam); return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? `<div style="position:absolute;left:${(p.x + 1) / 2 * el.clientWidth - 30}px;top:${(1 - p.y) / 2 * el.clientHeight + 26}px;color:#5df2a0;border:1px dashed #5df2a0;padding:1px 6px;border-radius:6px">OBJECT</div>` : ""; })() : "");
      };
      let alive = true;
      const ro = new ResizeObserver(() => { R.setSize(el.clientWidth, el.clientHeight); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); }); ro.observe(el);
      const loop = (t) => { if (!alive) return; animate(t); look(); R.render(S, cam);
        const hd = ((yaw / D) % 360 + 360) % 360; Z.$("#wvh").textContent = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(hd / 45) % 8]; Z.$("#wvp").textContent = `${Math.round(hd)}° · ${Math.round(pitch / D)}° up`;
        drawLabels(); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      Z.onLeave(() => { alive = false; ro.disconnect(); window.removeEventListener("pointerup", pu); R.dispose(); Z.lowfx(false); });
      Z.$("#wvr").onclick = () => { t0 = performance.now(); Z.sound.ping(440, 0.5); };
      Z.$("#wvl").onclick = () => { if (objs[0]) { const p = objs[0].position.clone().sub(cam.position).normalize(); yaw = Math.atan2(p.x, -p.z); pitch = Math.asin(p.y); } };
      Z.$("#wvn").onclick = (e) => { const on = el.style.filter ? "" : "grayscale(1) sepia(1) hue-rotate(70deg) saturate(4) brightness(1.4) contrast(1.2)"; el.style.filter = on; e.target.classList.toggle("on", !!on); };
      Z.$("#wvlab").onclick = (e) => { showLab = !showLab; e.target.classList.toggle("on", showLab); };
      Z.$("#wvm").onchange = (e) => { motion = e.target.value; build(); t0 = performance.now(); };
      Z.pageCtx = { reconstruction: { shape: cfg.shape, motion, az: az0, alt: alt0, bodies_up: B.filter((b) => b.alt > 0).map((b) => ({ name: b.name, alt: Math.round(b.alt), az: Math.round(b.az), mag: b.mag })) }, report: cfg.text && cfg.text.slice(0, 400) };
    },
  });
})();
