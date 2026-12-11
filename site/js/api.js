/* ZETA static API — every former /api/* route answered in the browser from the static data.
   Pages keep calling Z.api("/api/...") exactly as in the desktop app. */
(function () {
  const Z = window.ZETA, D = Z.D;
  const ROUTES = [];
  const on = (method, rx, fn) => ROUTES.push([method, rx, fn]);
  const top = (counter, n) => [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  const inc = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v);
  const median = (arr) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 1; };
  const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
  const NAMES = () => D.meta.ref.sources;

  Z.api = async (path, opt = {}) => {
    await D.ready;
    const u = new URL(path, location.href);
    const method = (opt.method || "GET").toUpperCase();
    const args = Object.fromEntries(u.searchParams.entries());
    const body = opt.body ? (typeof opt.body === "string" ? JSON.parse(opt.body) : opt.body) : {};
    for (const [m, rx, fn] of ROUTES) {
      const mm = u.pathname.match(rx);
      if (mm && (m === method || m === "*")) return fn(args, mm, body, method);
    }
    throw new Error("Not available in the web edition: " + u.pathname);
  };

  // ------------------------------------------------------------------ status / reference
  on("GET", /\/api\/status$/, () => ({ version: D.meta.version, rows: D.N, all_rows: D.meta.all_rows, built: D.meta.built, web: true,
    ingest: { running: false, pct: 100, stage: "static", log: [] }, ai: !!Z.ai.key(), model: Z.ai.model() }));
  on("GET", /\/api\/ref$/, () => { const R = D.meta.ref; return { flaps: R.flaps, sites: R.sites, launch: R.launch, countries: R.countries, showers: R.showers, sources: R.sources }; });
  on("GET", /\/api\/sources$/, async () => ({ sources: await D.json("sources.json"), ingest: { running: false } }));

  // ------------------------------------------------------------------ overview & trends
  on("GET", /\/api\/overview$/, async (a) => {
    const ids = await D.filter(a), c = D.c;
    let geo = 0, un = 0, sig = 0, ymin = 1e9, ymax = 0, qual = 0, qres = 0;
    const src = new Map(), cc = new Map(), hy = {}, ifo = new Map(), sh = new Map(), dec = new Map(), mx = {};
    for (const i of ids) {
      if (c.lat[i] !== -2147483648) geo++;
      if (!c.ifo[i]) un++; else inc(ifo, D.dict.ifo[c.ifo[i]]);
      sig += c.signal[i];
      const y = c.year[i]; if (y) { if (y < ymin) ymin = y; if (y > ymax) ymax = y; if (y >= 1800) inc(dec, Math.floor(y / 10) * 10); }
      inc(src, c.src[i]); if (c.cc[i]) inc(cc, c.cc[i]);
      const h = D.dict.hynek[c.hynek[i]] || null; hy[h] = (hy[h] || 0) + 1;
      inc(sh, c.shape[i]);
      const g = "ABCDEF"[c.rel[i]] + c.cred[i]; mx[g] = (mx[g] || 0) + 1;
      if (c.rel[i] <= 2 && c.cred[i] <= 3) { qual++; if (c.signal[i] >= 60) qres++; }
    }
    const tops = (await D.withText([...ids.slice(0, 8)].map(D.row), 220));
    return { total: ids.length, all_rows: D.meta.all_rows, geocoded: geo, y_min: ymin < 1e9 ? ymin : null, y_max: ymax || null, unexplained: un,
      avg_signal: r1(sig / Math.max(1, ids.length)),
      by_src: top(src, 99).map(([k, n]) => ({ src: D.dict.src[k], n, name: NAMES()[D.dict.src[k]] || D.dict.src[k] })),
      countries: top(cc, 15).map(([k, n]) => ({ cc: D.dict.cc[k], n, name: D.meta.ref.countries[D.dict.cc[k]] || D.dict.cc[k] })),
      hynek: hy, ifo: top(ifo, 99).map(([label, n]) => ({ label, n })), shapes: top(sh, 14).map(([k, n]) => ({ shape: D.dict.shape[k], n })),
      top: tops, decades: [...dec.entries()].sort((a, b) => a[0] - b[0]).map(([d, n]) => ({ dec: d, n })), matrix: mx, qualified: qual, qual_residue: qres, last_ingest: D.meta.built };
  });

  on("GET", /\/api\/timeline$/, async (a) => {
    const gran = a.gran || "year", stack = a.stack || "src", y0 = +(a.y0 || 1900), c = D.c;
    const ids = await D.filter(a);
    const key = (i) => stack === "shape" ? D.dict.shape[c.shape[i]] : stack === "hynek" ? (D.dict.hynek[c.hynek[i]] || null) : stack === "ifo" ? (D.dict.ifo[c.ifo[i]] || "Unexplained") : D.dict.src[c.src[i]];
    const series = new Map(), keys = new Map();
    for (const i of ids) {
      const y = c.year[i]; if (!y || y < y0) continue;
      if (gran === "month" && !c.month[i]) continue;
      const b = gran === "month" ? `${y}-${String(c.month[i]).padStart(2, "0")}` : String(y), k = key(i);
      let s = series.get(b); if (!s) series.set(b, (s = new Map()));
      inc(s, k); inc(keys, k);
    }
    const tk = top(keys, 9).map((x) => x[0]), tks = new Set(tk);
    const rows = [...series.keys()].sort((a, b) => (parseInt(a) - parseInt(b)) || a.localeCompare(b)).map((b) => {
      const row = { b }; let other = 0;
      for (const [k, v] of series.get(b)) { if (tks.has(k)) row[k] = v; else other += v; }
      if (other) row.other = other; return row;
    });
    const ks = tk.concat(keys.size > 9 ? ["other"] : []);
    return { keys: ks, rows, flaps: D.meta.ref.flaps, names: Object.fromEntries(ks.map((k) => [k, NAMES()[k] || k])) };
  });

  on("GET", /\/api\/temporal$/, async (a) => {
    const ids = await D.filter(a), c = D.c;
    const hours = Array(24).fill(0), months = Array(12).fill(0), heat = Array.from({ length: 7 }, () => Array(24).fill(0)), doy = new Map();
    for (const i of ids) {
      const h = c.hour[i], m = c.month[i], d = c.day[i], y = c.year[i];
      if (h !== 255) hours[h]++;
      if (m) months[m - 1]++;
      if (h !== 255 && d && m && y >= 1900) heat[new Date(Date.UTC(y, m - 1, d)).getUTCDay()][h]++;
      if (d && m) inc(doy, m * 100 + d);
    }
    const med = median([...doy.values()]);
    return { hours, months, heat, median_day: med,
      spikes: top(doy, 12).map(([k, n]) => ({ m: Math.floor(k / 100), d: k % 100, n, x: r2(n / Math.max(1, med)) })),
      days: [...doy.entries()].sort((a, b) => a[0] - b[0]).map(([k, n]) => ({ m: Math.floor(k / 100), d: k % 100, n })) };
  });

  on("GET", /\/api\/shapes_decade$/, async (a) => {
    const ids = await D.filter(a), c = D.c, grid = new Map(), tot = new Map(), keys = new Map();
    for (const i of ids) { const y = c.year[i], s = D.dict.shape[c.shape[i]]; if (y < 1940 || s === "unknown" || s === "other") continue; const d = Math.floor(y / 10) * 10;
      let g = grid.get(d); if (!g) grid.set(d, (g = new Map())); inc(g, s); inc(tot, d); inc(keys, s); }
    const tk = top(keys, 10).map((x) => x[0]);
    return { keys: tk, rows: [...grid.keys()].sort().map((d) => ({ d, total: tot.get(d), ...Object.fromEntries(tk.map((k) => [k, r2(100 * (grid.get(d).get(k) || 0) / Math.max(1, tot.get(d)))])) })) };
  });
  on("GET", /\/api\/hynek_decade$/, async (a) => {
    const ids = await D.filter(a), c = D.c, grid = new Map();
    for (const i of ids) { const y = c.year[i]; if (y < 1900) continue; const d = Math.floor(y / 10) * 10, h = D.dict.hynek[c.hynek[i]] || "null"; let g = grid.get(d); if (!g) grid.set(d, (g = {})); g[h] = (g[h] || 0) + 1; }
    return [...grid.keys()].sort().map((d) => ({ d, ...grid.get(d) }));
  });
  on("GET", /\/api\/witness_trends$/, async (a) => {
    const ids = await D.filter(a), c = D.c, M = D.meta, g = new Map();
    const W = (k) => 1 << M.wit.indexOf(k), F = (k) => 1 << M.flags.indexOf(k);
    const bits = { pilot: ["w", W("pilot")], police: ["w", W("police")], military: ["w", W("military")], multiple: ["w", W("multiple")], radar: ["f", F("radar")], photo: ["f", F("photo")] };
    for (const i of ids) { const y = c.year[i]; if (y < 1940) continue; const d = Math.floor(y / 10) * 10; let o = g.get(d); if (!o) g.set(d, (o = { n: 0, pilot: 0, police: 0, military: 0, multiple: 0, radar: 0, photo: 0 }));
      o.n++; for (const k in bits) { const [t, b] = bits[k]; if ((t === "w" ? c.wit[i] : c.flags[i]) & b) o[k]++; } }
    return [...g.keys()].sort().map((d) => { const o = g.get(d); return { d, n: o.n, ...Object.fromEntries(Object.keys(bits).map((k) => [k, (100 * o[k]) / o.n])) }; });
  });
  on("GET", /\/api\/terms$/, async (a) => {
    const terms = (a.terms || "saucer,triangle,orb,drone,starlink,lantern,tic tac,fireball").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10);
    const base = await D.filter({ ...a, y0: a.y0 || "1990", terms: "" }), c = D.c, tot = new Map(), inBase = new Uint8Array(D.N);
    for (const i of base) { inBase[i] = 1; if (c.year[i] >= 1940) inc(tot, c.year[i]); }
    const series = {};
    for (const t of terms) { const hits = await D.search(t), s = new Map(); for (const i of hits) if (inBase[i] && c.year[i] >= 1940) inc(s, c.year[i]); series[t] = s; }
    const years = [...tot.keys()].sort((x, y) => x - y);
    return { years, terms, rows: years.map((y) => ({ y, ...Object.fromEntries(terms.map((t) => [t, r2((1000 * (series[t].get(y) || 0)) / Math.max(1, tot.get(y)))])) })) };
  });
  on("GET", /\/api\/explained_year$/, async (a) => {
    const ids = await D.filter(a), c = D.c, grid = new Map(), keys = new Map();
    for (const i of ids) { const y = c.year[i]; if (y < 1960) continue; const k = D.dict.ifo[c.ifo[i]] || "Unexplained"; let g = grid.get(y); if (!g) grid.set(y, (g = new Map())); inc(g, k); inc(keys, k); }
    const ks = top(keys, 9).map((x) => x[0]);
    return { keys: ks, rows: [...grid.keys()].sort((x, y) => x - y).map((y) => { const g = grid.get(y), t = [...g.values()].reduce((s, v) => s + v, 0); return { y, total: t, ...Object.fromEntries(ks.map((k) => [k, r2((100 * (g.get(k) || 0)) / t)])) }; }) };
  });

  // ------------------------------------------------------------------ geo
  on("GET", /\/api\/points$/, async (a) => {
    const ids = await D.filter({ ...a, geo: "1" }), c = D.c;
    return { shapes: D.dict.shape, pts: Array.from(ids, (i) => [i + 1, c.lat[i] / 1e4, c.lon[i] / 1e4, c.year[i], c.shape[i], c.signal[i], D.dict.hynek[c.hynek[i]] || null, c.ifo[i] ? 0 : 1]) };
  });
  on("GET", /\/api\/grid$/, async (a) => {
    const cell = Math.max(0.1, Math.min(5, +(a.cell || 0.5))), ids = await D.filter({ ...a, geo: "1" }), c = D.c, g = new Map();
    for (const i of ids) {
      const la = c.lat[i] / 1e4, lo = c.lon[i] / 1e4, k = Math.round(la / cell) * 100000 + Math.round(lo / cell);
      let o = g.get(k); if (!o) g.set(k, (o = [0, 0, 0, 0, 0, 0]));
      o[0] += la; o[1] += lo; o[2]++; o[3] += c.signal[i]; if (!c.ifo[i]) o[4]++; if (c.signal[i] > o[5]) o[5] = c.signal[i];
    }
    return { cell, cells: [...g.values()].map((o) => [Math.round((o[0] / o[2]) * 1000) / 1000, Math.round((o[1] / o[2]) * 1000) / 1000, o[2], r1(o[3] / o[2]), o[4], o[5]]) };
  });
  on("GET", /\/api\/us_states$/, async (a) => {
    const ids = await D.filter({ ...a, cc: "US" }), c = D.c, R = D.meta.ref, agg = new Map(), sig = new Map();
    const byName = Object.fromEntries(Object.entries(R.us_states).map(([k, v]) => [v, k]));
    for (const i of ids) { const reg = D.dict.region[c.region[i]]; if (!reg) continue; const ab = R.us_states[reg] ? reg : byName[reg]; if (!ab) continue; inc(agg, ab); inc(sig, ab, c.signal[i]); }
    return [...agg.entries()].map(([ab, n]) => { const pop = R.us_pop[ab]; return { st: ab, name: R.us_states[ab], n, per100k: pop ? r1((100 * n) / pop) : null, sig: r1(sig.get(ab) / n) }; })
      .sort((x, y) => (y.per100k || 0) - (x.per100k || 0));
  });
  async function near(lat, lon, radius, a) {
    const ids = await D.filter(a), c = D.c, dl = radius / 111, dn = radius / (111 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
    const res = [];
    for (const i of ids) {
      if (c.lat[i] === -2147483648) continue;
      const la = c.lat[i] / 1e4, lo = c.lon[i] / 1e4;
      if (Math.abs(la - lat) > dl || Math.abs(lo - lon) > dn) continue;
      const km = D.km(lat, lon, la, lo); if (km <= radius) res.push([i, km]);
    }
    const dec = new Map(), sh = new Map(), ifo = new Map();
    for (const [i] of res) { if (c.year[i]) inc(dec, Math.floor(c.year[i] / 10) * 10); inc(sh, D.dict.shape[c.shape[i]]); inc(ifo, D.dict.ifo[c.ifo[i]] || "Unexplained"); }
    res.sort((x, y) => x[0] - y[0]);              // index order == signal order
    const topRows = await D.withText(res.slice(0, 60).map(([i, km]) => ({ ...D.row(i), km: r1(km) })), 200);
    const sites = D.meta.ref.sites.map(([n, la, lo, k]) => ({ name: n, km: Math.round(D.km(lat, lon, la, lo)), kind: k })).filter((s) => s.km < 500).sort((x, y) => x.km - y.km).slice(0, 5);
    return { count: res.length, decades: [...dec.entries()].sort((x, y) => x[0] - y[0]), shapes: top(sh, 10), ifo: top(ifo, 8), top: topRows, sites };
  }
  Z.near = near;
  on("GET", /\/api\/near$/, (a) => near(+a.lat, +a.lon, +(a.r || 100), a));
  on("GET", /\/api\/geocode$/, async (a) => { const g = await D.geocode(a.q); return g || { error: `Couldn't find “${a.q}”. Try “City, State” or “City, Country”.` }; });

  // ------------------------------------------------------------------ search / detail
  on("GET", /\/api\/search$/, async (a) => {
    const ids = await D.filter(a), c = D.c, page = Math.max(0, +(a.page || 0)), size = Math.min(200, +(a.size || 50));
    let order = ids;
    const sort = a.sort || "signal";
    if (sort !== "signal") {
      const arr = Array.from(ids), dkey = (i) => c.year[i] * 10000 + c.month[i] * 100 + c.day[i];
      const cmp = { date: (x, y) => dkey(y) - dkey(x), old: (x, y) => (dkey(x) || 1e9) - (dkey(y) || 1e9), strange: (x, y) => c.strange[y] - c.strange[x] || x - y,
        explained: (x, y) => c.explained[y] - c.explained[x] || x - y,
        qualified: (x, y) => { const qx = c.rel[x] <= 2 && c.cred[x] <= 3 ? 0 : 1, qy = c.rel[y] <= 2 && c.cred[y] <= 3 ? 0 : 1; return qx - qy || c.rel[x] - c.rel[y] || c.cred[x] - c.cred[y] || x - y; } }[sort];
      if (cmp) arr.sort(cmp); order = arr;
    }
    const slice = Array.from(order.slice(page * size, page * size + size));
    const rows = await D.withText(slice.map(D.row), 260);
    return { total: ids.length, rows, page, size };
  });
  on("GET", /\/api\/onthisday$/, async (a) => {
    const m = +a.m, d = +a.d, c = D.c, out = [];
    let n = 0; for (let i = 0; i < D.N; i++) if (c.month[i] === m && c.day[i] === d && !D.hide[i]) { n++; if (out.length < 40) out.push(i); }
    return { rows: await D.withText(out.map(D.row), 260), count: n };
  });

  const HOLI = [[7, 4], [7, 3], [7, 5], [12, 31], [1, 1]];
  function showerNear(m, d) {
    if (!m || !d) return null;
    for (const [name, sm, sd] of D.meta.ref.showers) { const a = Date.UTC(2001, m - 1, Math.min(d, m === 2 ? 28 : d)), b = Date.UTC(2001, sm - 1, sd); if (Math.abs(a - b) / 864e5 <= 2) return name; }
    return null;
  }
  Z.report = async (id) => {
    const i = id - 1; if (!(i >= 0 && i < D.N)) throw new Error("Report not found");
    const [e] = await Promise.all([D.detail(i), D.locP]);
    const r = D.row(i);
    Object.assign(r, { desc: e.t || "", summary: null, ref: e.r || null, duration_s: e.d ?? null, minute: e.mi ?? null, utc: e.u || null, credibility: e.cr ?? null, strangeness: e.st ?? null,
      flags: D.flags(i), witness: D.wit(i), src_name: NAMES()[r.src] || r.src });
    r.analysis = { hypotheses: (e.h || []).map(([l, s, w]) => ({ label: D.meta.hyp[l], score: s, why: D.why(w) })), explained: r.explained, strange: r.strange,
      signal: r.signal, strange_why: D.why(e.w), sky: null };
    const q = e.q || [[], []];
    r.qual = { rel: r.rel, rel_desc: D.meta.rel_desc[r.rel], rel_why: D.why(q[0]), cred: r.cred, cred_desc: D.meta.cred_desc[r.cred], cred_why: D.why(q[1]), code: r.rel + r.cred, qualified: r.rel <= "C" && r.cred <= 3 };
    // same-night corroboration (±1 day, 250 km)
    const cor = [];
    if (r.lat != null && r.year && r.month && r.day) {
      const o = Date.UTC(r.year, r.month - 1, r.day) / 864e5, c = D.c;
      for (let k = 0; k < D.N; k++) {
        if (k === i || c.lat[k] === -2147483648 || !c.day[k] || Math.abs(c.year[k] - r.year) > 1) continue;
        const la = c.lat[k] / 1e4; if (Math.abs(la - r.lat) > 3) continue;
        const lo = c.lon[k] / 1e4; if (Math.abs(lo - r.lon) > 4) continue;
        if (Math.abs(Date.UTC(c.year[k], c.month[k] - 1, c.day[k]) / 864e5 - o) > 1) continue;
        const km = D.km(r.lat, r.lon, la, lo); if (km <= 250) cor.push({ ...D.row(k), km: Math.round(km) });
      }
    }
    cor.sort((x, y) => x.km - y.km);
    r.corroboration = await D.withText(cor.slice(0, 25), 160);
    r.group = (e.g || []).map(([sn, t, gid]) => ({ id: gid || null, src_name: sn, txt: t, location: "" }));
    // context
    const ctx = [];
    if (r.lat != null) {
      for (const [n, la, lo, k] of D.meta.ref.sites) { const km = D.km(r.lat, r.lon, la, lo); if (km < 150) ctx.push({ kind: "site", text: `${Math.round(km)} km from ${n} (${k})` }); }
      for (const [n, la, lo, since] of D.meta.ref.launch) { const km = D.km(r.lat, r.lon, la, lo); if (km < 600 && (r.year || 0) >= since) ctx.push({ kind: "launch", text: `${Math.round(km)} km from launch site ${n}` }); }
    }
    if (r.year && r.month && r.day) {
      const T = await D.json("nuclear.json");
      T.filter((t) => t.year === r.year && t.month === r.month && Math.abs(t.day - r.day) <= 3).slice(0, 5).forEach((t) => {
        const km = r.lat != null && t.lat != null ? D.km(r.lat, r.lon, t.lat, t.lon) : null; if (km != null && km > 3000) return;
        ctx.push({ kind: "nuke", text: `Nuclear test ${t.name || ""} (${t.country}) on ${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}${km ? `, ${Math.round(km).toLocaleString()} km away` : ""}` });
      });
      const sh = showerNear(r.month, r.day); if (sh) ctx.push({ kind: "shower", text: `Within 2 days of the ${sh} meteor-shower peak` });
      if (HOLI.some(([m, d]) => m === r.month && d === r.day)) ctx.push({ kind: "holiday", text: "Fireworks / sky-lantern holiday date" });
    }
    r.context = ctx;
    r.watched = !!Z.store.get("watch", {})[id];
    return r;
  };
  on("GET", /\/api\/report\/(\d+)$/, (a, m) => Z.report(+m[1]));

  /** look-alike reports: rarest distinctive words of this report, scored by IDF overlap */
  on("GET", /\/api\/similar\/(\d+)$/, async (a, m) => {
    const id = +m[1], e = await D.detail(id - 1);
    const toks = [...new Set(D.tokens(e.t).filter((t) => t.length >= 4 && !/^\d+$/.test(t)))].slice(0, 40);
    const lists = await Promise.all(toks.map(async (t) => [t, await D.postings(t)]));
    const idf = lists.filter(([, p]) => p.length > 1 && p.length < 8000).map(([t, p]) => [t, Math.log(D.N / p.length), p]).sort((x, y) => y[1] - x[1]).slice(0, 10);
    const score = new Map();
    for (const [, w, p] of idf) for (const i of p) if (i !== id - 1 && !D.hide[i]) inc(score, i, w);
    const best = top(score, 8).map(([i]) => i).sort((x, y) => x - y);
    return { terms: idf.map((x) => x[0]), rows: await D.withText(best.map(D.row), 220) };
  });

  // ------------------------------------------------------------------ precomputed analyses
  on("GET", /\/api\/corr\/(nuclear|sites|showers|starlink|holidays)$/, async (a, m) => (await D.json("corr.json"))[m[1]]);
  on("GET", /\/api\/nuclear_tests$/, () => D.json("nuclear.json"));
  on("GET", /\/api\/waves$/, () => D.json("waves.json"));
  on("GET", /\/api\/fieldguide$/, () => D.json("fieldguide.json"));
  on("GET", /\/api\/cases$/, () => D.json("cases.json"));
  on("GET", /\/api\/case\/([a-z0-9-]+)$/, async (a, m) => {
    const c = (await D.json("cases.json")).find((x) => x.slug === m[1]); if (!c) throw new Error("Case not found");
    return { case: c, near: await near(c.lat, c.lon, 150, { y0: String(c.year - 1), y1: String(c.year + 1) }) };
  });
  on("GET", /\/api\/tours$/, () => D.json("tours.json"));
  on("GET", /\/api\/gov$/, () => D.json("gov.json"));

  // ------------------------------------------------------------------ game
  on("GET", /\/api\/game$/, async (a) => {
    const G = D.meta.game;
    if (a.daily) {
      const month = await D.json(`game/daily_${a.daily.slice(0, 7)}.json`).catch(() => ({}));
      const day = month[a.daily];
      if (!day) return { error: "Today's daily set isn't in this build yet — play Classic, or rebuild the data to extend the calendar." };
      return day[+(a.i || 0) % 5];
    }
    const kind = a.mode === "hynek" ? "hynek" : "classic", n = G[kind];
    const shard = await D.json(`game/${kind}_${String(Math.floor(Math.random() * n)).padStart(2, "0")}.json`);
    return shard[Math.floor(Math.random() * shard.length)];
  });

  // ------------------------------------------------------------------ watchlist (this browser only)
  on("*", /\/api\/watch$/, async (a, m, body, method) => {
    const W = Z.store.get("watch", {});
    if (method === "POST") { W[body.id] = new Date().toISOString().slice(0, 16).replace("T", " "); Z.store.set("watch", W); }
    if (method === "DELETE") { delete W[a.id]; Z.store.set("watch", W); }
    const ids = Object.keys(W).map(Number).filter((x) => x >= 1 && x <= D.N);
    const rows = await D.withText(ids.map((id) => ({ ...D.row(id - 1), ts: W[id] })), 200);
    return rows.sort((x, y) => (y.ts > x.ts ? 1 : -1));
  });

  // ------------------------------------------------------------------ settings (this browser only)
  on("*", /\/api\/settings$/, async (a, m, body, method) => {
    const S = Z.store.get("settings", {});
    if (method === "POST") {
      if ("key" in body) { const p = Z.ai.setKey(body.key, body.remember, body.key ? null : body.provider); if (body.key) S.provider = p; }
      if (body.provider && Z.ai.PROVIDERS[body.provider]) S.provider = body.provider;
      const p = S.provider || Z.ai.provider();
      if ("model" in body) S["model_" + p] = body.model;
      if (Array.isArray(body.extra_models)) S["extra_models_" + p] = body.extra_models.slice(0, 60);
      for (const k of ["ai_daily_cap", "voice"]) if (k in body) S[k] = body[k];
      Z.store.set("settings", S);
    }
    const man = await Z.audio.manifest(), p = Z.ai.provider();
    const providers = Object.fromEntries(Object.entries(Z.ai.PROVIDERS).map(([k, v]) => [k, { name: v.name, ph: v.ph, tip: v.tip, host: v.host, keys: v.keys, key: Z.ai.masked(k), remembered: Z.ai.remembered(k) }]));
    return { settings: S, provider: p, providers, key: Z.ai.masked(), remembered: Z.ai.remembered(), models: Z.ai.MODELS, model: Z.ai.model(), default_model: Z.ai.MODELS[0], ai_today: Z.ai.today(), voices: man.voices };
  });
  on("GET", /\/api\/tts\/voices$/, async () => (await Z.audio.manifest()).voices);

  // ------------------------------------------------------------------ exports (generated in the browser)
  on("POST", /\/api\/export$/, async (a, m, body) => Z.exporter(body));
  on("GET", /\/api\/exports$/, () => Z.exports || []);

  // ------------------------------------------------------------------ AI + live checks (implemented in ai.js / live.js)
  on("POST", /\/api\/ai\/ask$/, (a, m, b) => Z.ai.ask(b));
  on("POST", /\/api\/ai\/report\/(\d+)$/, (a, m) => Z.ai.assessReport(+m[1]));
  on("POST", /\/api\/ai\/case\/([a-z0-9-]+)$/, (a, m) => Z.ai.assessCase(m[1]));
  on("POST", /\/api\/ai\/test$/, () => Z.ai.test());
  on("POST", /\/api\/ai\/models$/, () => Z.ai.listModels());
  on("GET", /\/api\/live\/(\d+)$/, async (a, m) => Z.live.forReport(await Z.report(+m[1])));
  on("POST", /\/api\/whatdidisee$/, (a, m, b) => Z.live.whatDidISee(b));
})();
