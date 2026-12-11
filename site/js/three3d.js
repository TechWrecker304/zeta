/* ZETA 3D kit: three.js loader, procedural craft models, glyphs, entity art */
(function () {
  const Z = window.ZETA;
  Z.three = () => Z._three || (Z._three = import(new URL("vendor/three/three.module.js", document.baseURI).href));

  const COLOR = { white: 0xf4f7ff, red: 0xff4a5a, orange: 0xff9a3c, green: 0x5df2a0, blue: 0x4aa8ff, yellow: 0xffe066, silver: 0xd6dde8,
    metallic: 0xc9d2de, black: 0x1a1d24, purple: 0xb36bff, gold: 0xffc94a, amber: 0xffb547 };
  Z.colorFromText = (t) => { t = (t || "").toLowerCase(); for (const k of ["orange", "red", "green", "blue", "yellow", "purple", "gold", "amber", "silver", "metallic", "white", "black"]) if (t.includes(k)) return k; return null; };
  Z.COLOR = COLOR;

  let glowTex = null;
  function glow(T) {
    if (glowTex) return glowTex;
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.18, "rgba(255,255,255,.75)"); g.addColorStop(0.45, "rgba(255,255,255,.18)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    glowTex = new T.CanvasTexture(c); return glowTex;
  }
  Z.glowSprite = (T, color, size) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow(T), color, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.set(size, size, 1); return s;
  };

  // ------------------------------------------------------------ procedural craft
  Z.craftMesh = (T, shape, colorName) => {
    const g = new T.Group();
    const accent = COLOR[colorName] || 0xffffff;
    const hull = new T.MeshStandardMaterial({ color: colorName === "black" ? 0x15181f : 0xb9c3d1, metalness: 0.85, roughness: 0.28, emissive: 0x0a0f1a });
    const dark = new T.MeshStandardMaterial({ color: 0x0c0f16, metalness: 0.6, roughness: 0.5 });
    const lightMat = (c) => new T.MeshBasicMaterial({ color: c });
    const lamp = (x, y, z, c, s = 0.16, gs = 1.2) => { const m = new T.Mesh(new T.SphereGeometry(s, 16, 12), lightMat(c)); m.position.set(x, y, z); g.add(m); const sp = Z.glowSprite(T, c, gs); sp.position.copy(m.position); g.add(sp); return m; };
    const orb = (c, r = 0.7, gs = 4) => { g.add(new T.Mesh(new T.SphereGeometry(r, 32, 24), lightMat(c))); g.add(Z.glowSprite(T, c, gs)); };
    switch (shape) {
      case "disk": case "circle": {
        const pts = [[0, -0.18], [1.4, -0.12], [2.2, 0], [1.4, 0.16], [0.6, 0.22], [0, 0.24]].map(([a, b]) => new T.Vector2(a, b));
        g.add(new T.Mesh(new T.LatheGeometry(pts, 64), hull));
        const dome = new T.Mesh(new T.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9fd8ff, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.75, emissive: 0x1a4a6a }));
        dome.position.y = 0.2; g.add(dome);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; lamp(Math.cos(a) * 1.85, 0.02, Math.sin(a) * 1.85, i % 2 ? accent : 0xffffff, 0.08, 0.7); }
        break;
      }
      case "triangle": case "chevron": {
        const sh = new T.Shape();
        if (shape === "triangle") { sh.moveTo(0, 2.2); sh.lineTo(-2, -1.3); sh.lineTo(2, -1.3); sh.lineTo(0, 2.2); }
        else { sh.moveTo(0, 1.2); sh.lineTo(-2.4, -1.2); sh.lineTo(-1.9, -1.4); sh.lineTo(0, 0.2); sh.lineTo(1.9, -1.4); sh.lineTo(2.4, -1.2); sh.lineTo(0, 1.2); }
        const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 }), dark);
        m.rotation.x = Math.PI / 2; m.position.y = 0.12; g.add(m);
        if (shape === "triangle") { lamp(0, -0.05, -2.0, 0xffffff, 0.18, 1.6); lamp(-1.8, -0.05, 1.2, 0xffffff, 0.18, 1.6); lamp(1.8, -0.05, 1.2, 0xffffff, 0.18, 1.6); lamp(0, -0.1, 0.1, colorName ? accent : 0xff4a5a, 0.22, 2.2); }
        else for (let i = -4; i <= 4; i++) lamp(i * 0.48, -0.05, -Math.abs(i) * 0.3 + 0.9, accent, 0.09, 0.8);
        break;
      }
      case "cigar": case "cylinder": {
        const m = new T.Mesh(new T.CapsuleGeometry(0.5, 3.4, 12, 32), hull); m.rotation.z = Math.PI / 2; g.add(m);
        for (let i = -3; i <= 3; i++) lamp(i * 0.48, 0, 0.48, accent === 0xffffff ? 0xffe9b0 : accent, 0.07, 0.6);
        break;
      }
      case "tic-tac": { const m = new T.Mesh(new T.CapsuleGeometry(0.55, 2.2, 12, 32), new T.MeshStandardMaterial({ color: 0xf6f8fb, metalness: 0.1, roughness: 0.35, emissive: 0x2a2f38 })); m.rotation.z = Math.PI / 2; g.add(m); break; }
      case "diamond": { g.add(new T.Mesh(new T.OctahedronGeometry(1.4), hull)); lamp(0, 0, 0, accent, 0.25, 3); break; }
      case "rectangle": { g.add(new T.Mesh(new T.BoxGeometry(3.2, 0.25, 1.8), dark)); [[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]].forEach(([a, b]) => lamp(a, -0.15, b, 0xffffff, 0.12, 1.1)); break; }
      case "cone": { const m = new T.Mesh(new T.ConeGeometry(1, 2.4, 32), hull); g.add(m); lamp(0, -1.2, 0, accent, 0.25, 2.4); break; }
      case "cross": { g.add(new T.Mesh(new T.BoxGeometry(3, 0.3, 0.6), hull)); g.add(new T.Mesh(new T.BoxGeometry(0.6, 0.3, 3), hull)); break; }
      case "egg": case "oval": { const m = new T.Mesh(new T.SphereGeometry(1, 32, 24), hull); m.scale.set(1.6, 0.9, 1); g.add(m); g.add(Z.glowSprite(T, accent, 4)); break; }
      case "teardrop": { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new T.Vector2(Math.sin(t * Math.PI) * (1 - t * 0.7) * 0.9, -1.2 + t * 2.6)); } g.add(new T.Mesh(new T.LatheGeometry(pts, 40), hull)); break; }
      case "formation": { for (let i = 0; i < 7; i++) lamp((i - 3) * 0.9, 0, -Math.abs(i - 3) * 0.6, colorName ? accent : 0xffd9a0, 0.14, 1.4); break; }
      case "fireball": { orb(colorName ? accent : 0xff8a3c, 0.6, 5); for (let i = 1; i < 9; i++) { const s = Z.glowSprite(T, 0xff6a2c, 3.2 - i * 0.3); s.position.set(i * 0.45, i * 0.12, 0); s.material.opacity = 1 - i / 10; g.add(s); } break; }
      case "sphere": case "orb": { orb(colorName ? accent : (shape === "orb" ? 0xffb070 : 0xe8f0ff), 0.7, 5); break; }
      case "changing": { orb(0x9ad7ff, 0.7, 5); g.userData.changing = true; break; }
      default: { orb(colorName ? accent : 0xfff3d6, 0.35, 3.6); }
    }
    g.userData.shape = shape;
    return g;
  };

  // ------------------------------------------------------------ 2D glyphs (cards, postcards)
  Z.glyph = (shape, color = "#5df2a0") => {
    const l = (x, y, r = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" filter="url(#gl)"/>`;
    const body = {
      disk: `<ellipse cx="60" cy="52" rx="44" ry="11" fill="url(#mt)"/><path d="M42 46 Q60 26 78 46 Z" fill="#9fd8ff" opacity=".8"/>${[24, 38, 52, 66, 80, 94].map((x) => l(x, 55, 2)).join("")}`,
      circle: `<circle cx="60" cy="50" r="24" fill="none" stroke="${color}" stroke-width="3" filter="url(#gl)"/>`,
      triangle: `<path d="M60 18 L98 78 L22 78 Z" fill="#11151d" stroke="${color}" stroke-width="1.5"/>${l(60, 30)}${l(30, 72)}${l(90, 72)}${l(60, 58, 5).replace("#fff", "#ff4a5a")}`,
      chevron: `<path d="M60 30 L104 72 L94 76 L60 46 L26 76 L16 72 Z" fill="#11151d" stroke="${color}" stroke-width="1.5"/>${[22, 34, 46, 60, 74, 86, 98].map((x, i) => l(x, 70 - (3 - Math.abs(i - 3)) * 9, 2.5)).join("")}`,
      cigar: `<rect x="14" y="42" width="92" height="18" rx="9" fill="url(#mt)"/>${[30, 44, 58, 72, 86].map((x) => l(x, 51, 2)).join("")}`,
      cylinder: `<rect x="18" y="38" width="84" height="24" rx="4" fill="url(#mt)"/>`,
      "tic-tac": `<rect x="22" y="40" width="76" height="22" rx="11" fill="#f2f5fa"/>`,
      sphere: `<circle cx="60" cy="50" r="18" fill="#e8f0ff" filter="url(#gl)"/>`, orb: `<circle cx="60" cy="50" r="16" fill="#ffb070" filter="url(#gl)"/>`,
      light: `${l(60, 50, 7)}`, star: `${l(60, 50, 6)}<path d="M60 30V70M40 50H80" stroke="#fff" stroke-width="1" opacity=".6"/>`, flash: `<path d="M60 22 L66 46 L90 50 L66 54 L60 78 L54 54 L30 50 L54 46Z" fill="#fff" filter="url(#gl)"/>`,
      fireball: `<circle cx="44" cy="54" r="14" fill="#ff8a3c" filter="url(#gl)"/><path d="M54 48 Q86 40 104 30" stroke="#ff6a2c" stroke-width="8" stroke-linecap="round" opacity=".5"/>`,
      oval: `<ellipse cx="60" cy="50" rx="30" ry="17" fill="url(#mt)"/>`, egg: `<ellipse cx="60" cy="50" rx="18" ry="26" fill="url(#mt)"/>`,
      diamond: `<path d="M60 18 L88 50 L60 82 L32 50 Z" fill="url(#mt)"/>${l(60, 50, 4)}`, rectangle: `<rect x="22" y="38" width="76" height="26" rx="2" fill="#11151d" stroke="${color}"/>${l(28, 44)}${l(92, 44)}${l(28, 58)}${l(92, 58)}`,
      cone: `<path d="M60 20 L84 76 L36 76 Z" fill="url(#mt)"/>${l(60, 74, 5)}`, cross: `<rect x="24" y="45" width="72" height="10" fill="url(#mt)"/><rect x="55" y="20" width="10" height="60" fill="url(#mt)"/>`,
      teardrop: `<path d="M60 20 Q84 60 60 80 Q36 60 60 20Z" fill="url(#mt)"/>`, formation: `${[20, 36, 52, 68, 84, 100].map((x, i) => l(x, 40 + Math.abs(i - 2.5) * 7, 3)).join("")}`,
      changing: `<circle cx="60" cy="50" r="18" fill="url(#rb)" filter="url(#gl)"/>`,
    }[shape] || l(60, 50, 6);
    return `<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg"><defs><filter id="gl" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <linearGradient id="mt" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#eef3fa"/><stop offset=".5" stop-color="#8d99ab"/><stop offset="1" stop-color="#3a4252"/></linearGradient>
      <linearGradient id="rb"><stop offset="0" stop-color="#ff5d8f"/><stop offset=".5" stop-color="#5df2a0"/><stop offset="1" stop-color="#3fd6ff"/></linearGradient></defs>${body}</svg>`;
  };

  // ------------------------------------------------------------ entity illustrations (original, stylized)
  Z.entitySVG = (key, opt = {}) => {
    const c = opt.color || "#5df2a0", glow = `filter="url(#eg)"`;
    const defs = `<defs><filter id="eg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <linearGradient id="ef" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity=".04"/></linearGradient></defs>`;
    const st = `fill="url(#ef)" stroke="${c}" stroke-width="2" ${glow}`;
    const fig = {
      grey: `<ellipse cx="50" cy="38" rx="22" ry="27" ${st}/><ellipse cx="41" cy="40" rx="7" ry="11" transform="rotate(-20 41 40)" fill="#000" stroke="${c}"/><ellipse cx="59" cy="40" rx="7" ry="11" transform="rotate(20 59 40)" fill="#000" stroke="${c}"/>
        <path d="M44 66 Q50 70 56 66 L58 120 Q50 124 42 120 Z" ${st}/><path d="M43 74 L28 112 M57 74 L72 112 M46 120 L44 160 M54 120 L56 160" stroke="${c}" stroke-width="2.5" ${glow}/>`,
      nordic: `<ellipse cx="50" cy="30" rx="11" ry="14" ${st}/><path d="M38 24 Q36 50 34 56 M62 24 Q64 50 66 56" stroke="${c}" stroke-width="2" opacity=".7"/><path d="M36 48 L64 48 L66 112 L34 112 Z" ${st}/>
        <path d="M36 52 L24 104 M64 52 L76 104 M42 112 L40 172 M58 112 L60 172" stroke="${c}" stroke-width="3" ${glow}/><circle cx="46" cy="30" r="1.6" fill="${c}"/><circle cx="54" cy="30" r="1.6" fill="${c}"/>`,
      tall: `<ellipse cx="50" cy="16" rx="8" ry="12" ${st}/><path d="M42 30 L58 30 L60 110 L40 110 Z" ${st}/><path d="M42 34 L30 112 M58 34 L70 112 M44 110 L42 192 M56 110 L58 192" stroke="${c}" stroke-width="2.2" ${glow}/>`,
      robot: `<rect x="36" y="16" width="28" height="24" rx="3" ${st}/><path d="M50 16 V6" stroke="${c}" stroke-width="2"/><circle cx="50" cy="5" r="3" fill="${c}" ${glow}/><rect x="42" y="24" width="16" height="5" fill="${c}" opacity=".8"/>
        <rect x="32" y="44" width="36" height="50" rx="4" ${st}/><path d="M32 50 L18 92 M68 50 L82 92" stroke="${c}" stroke-width="5" ${glow}/><rect x="36" y="96" width="10" height="56" ${st}/><rect x="54" y="96" width="10" height="56" ${st}/>`,
      reptilian: `<path d="M38 22 Q50 6 64 20 L72 30 Q60 40 46 36 Z" ${st}/><path d="M52 24 L60 24" stroke="#000" stroke-width="3"/><path d="M40 40 L62 40 L66 110 L38 110 Z" ${st}/><path d="M40 46 L24 100 M62 46 L78 100 M44 110 L40 172 M58 110 L62 172 M60 108 Q86 140 94 170" stroke="${c}" stroke-width="3" ${glow}/>`,
      insectoid: `<path d="M50 8 L68 30 L50 44 L32 30 Z" ${st}/><ellipse cx="42" cy="28" rx="5" ry="8" fill="#000" stroke="${c}"/><ellipse cx="58" cy="28" rx="5" ry="8" fill="#000" stroke="${c}"/><path d="M50 44 V120" stroke="${c}" stroke-width="5" ${glow}/>
        <path d="M50 58 L26 70 L18 96 M50 58 L74 70 L82 96 M50 120 L36 176 M50 120 L64 176" stroke="${c}" stroke-width="2" ${glow}/>`,
      hairy: `<path d="M50 20 l6 6 l8 -2 l2 8 l8 4 l-4 8 l6 8 l-8 4 l2 10 l-8 0 l-2 10 l-8 -4 l-8 6 l-4 -8 l-10 2 l2 -10 l-8 -6 l6 -6 l-4 -10 l10 0 l0 -10 l8 2 Z" ${st}/>
        <circle cx="44" cy="44" r="3.5" fill="#ffd36b" ${glow}/><circle cx="58" cy="44" r="3.5" fill="#ffd36b" ${glow}/><path d="M40 84 L34 120 M60 84 L66 120" stroke="${c}" stroke-width="5" ${glow}/>`,
      shadow: `<path d="M50 10 Q64 10 64 26 Q64 40 56 44 L70 60 L68 120 L60 120 L58 176 L42 176 L40 120 L32 120 L30 60 L44 44 Q36 40 36 26 Q36 10 50 10 Z" fill="#000" stroke="${c}" stroke-width="1.2" opacity=".9" ${glow}/>`,
    }[key] || "";
    return `<svg viewBox="0 0 100 200" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet">${defs}${fig}</svg>`;
  };

  // ------------------------------------------------------------ small spinning 3D viewer (one renderer, reused)
  Z.spinViewer = async (el, shape, color) => {
    if (!Z.hasGL()) { if (!el._nogl) { Z.noGL(el, "The 3D model"); el._nogl = 1; } return { set() {}, dispose() {} }; }
    const T = await Z.three();
    if (el._v) { el._v.set(shape, color); return el._v; }
    const r = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(Z.lite() ? 1.25 : 1.5, devicePixelRatio)); r.setSize(el.clientWidth, el.clientHeight); el.appendChild(r.domElement);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(36, el.clientWidth / el.clientHeight, 0.1, 100);
    cam.position.set(0, 2.2, 8.5); cam.lookAt(0, 0, 0);
    sc.add(new T.HemisphereLight(0xbfd8ff, 0x10131c, 1.6)); const dl = new T.DirectionalLight(0xffffff, 2.2); dl.position.set(4, 6, 5); sc.add(dl);
    const rim = new T.DirectionalLight(0x5df2a0, 1.2); rim.position.set(-5, -2, -4); sc.add(rim);
    let obj = null, t0 = performance.now(), alive = true;
    const fit = () => { if (!obj) return; const sp = new T.Box3().setFromObject(obj).getBoundingSphere(new T.Sphere()); const vf = (cam.fov * Math.PI) / 360, hf = Math.atan(Math.tan(vf) * cam.aspect);
      const d = (sp.radius * 1.35) / Math.sin(Math.min(vf, hf)); cam.position.set(0, d * 0.25, d); cam.lookAt(0, 0, 0); };
    const set = (s, c) => { if (obj) sc.remove(obj); obj = Z.craftMesh(T, s, c); sc.add(obj); fit(); };
    set(shape, color);
    const ro = new ResizeObserver(() => { r.setSize(el.clientWidth, el.clientHeight); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); fit(); }); ro.observe(el);
    (function loop() {
      if (!alive) return; const t = (performance.now() - t0) / 1000;
      if (obj) { obj.rotation.y = t * 0.5; obj.rotation.x = Math.sin(t * 0.7) * 0.18; obj.position.y = Math.sin(t * 1.3) * 0.15;
        if (obj.userData.changing) obj.children[0].material.color.setHSL((t * 0.15) % 1, 0.8, 0.65); }
      r.render(sc, cam); requestAnimationFrame(loop);
    })();
    el._v = { set, dispose() { alive = false; ro.disconnect(); r.dispose(); el.innerHTML = ""; el._v = null; } };
    return el._v;
  };
})();
