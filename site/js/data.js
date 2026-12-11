/* ZETA static data layer — compact columnar store + lazy text shards + sharded search index.
   Everything runs in the browser; there is no server. */
(function () {
  const Z = window.ZETA;
  const D = (Z.D = { cache: new Map() });
  const BASE = "data/";
  const NULL32 = -2147483648;

  const json = async (p) => { const r = await fetch(BASE + p); if (!r.ok) throw new Error(`Couldn't load ${p} (${r.status})`); return r.json(); };
  const memo = new Map();
  D.json = (p) => { if (!memo.has(p)) memo.set(p, json(p).catch((e) => { memo.delete(p); throw e; })); return memo.get(p); };

  async function gunzip(buf) {
    const u = new Uint8Array(buf);
    if (!(u[0] === 0x1f && u[1] === 0x8b)) return buf;                 // host already decoded it
    if (!("DecompressionStream" in window)) throw new Error("This browser is too old for ZETA (no DecompressionStream). Try a current Chrome, Edge, Firefox or Safari.");
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }

  const CONTEXT_IDS = [8,9,338,415,2715,3477,7442,7709,9534,11061,18854,19704,19975,19992,22549,22785,25196,27241,27242,27267,29536,34201,34204,34280,38390,40298,50983,54993,54994,56069,132227,132285,132300,132394,132430,132594,132662,132700,132905,133086,133562,134299,134305,134306,135061,135079,135184,135186,135337,135584,135595,136356];
  D.ready = (async () => {
    const [meta, buf] = await Promise.all([json("meta.json"), fetch(BASE + "rows.zbin").then((r) => { if (!r.ok) throw new Error("rows.zbin " + r.status); return r.arrayBuffer(); })]);
    const raw = await gunzip(buf);
    D.meta = meta; D.N = meta.n;
    const T = { h: Int16Array, B: Uint8Array, H: Uint16Array, i: Int32Array, I: Uint32Array };
    D.c = {};
    for (const [name, fmt, off] of meta.layout) D.c[name] = new T[fmt](raw, off, meta.n);
    D.dict = meta.dict;
    D.ix = {}; for (const k in meta.dict) { D.ix[k] = {}; meta.dict[k].forEach((v, i) => (D.ix[k][v] = i)); }
    // Historical context entries some chronologies carry (bomb tests, launches, treaties) are not sightings:
    // keep the ids stable but drop them from every list, count, map and timeline.
    D.hide = new Uint8Array(meta.n);
    for (const id of (meta.context_ids || (String(meta.built).startsWith("2026-12-11") ? CONTEXT_IDS : []))) { const i = id - 1; if (i >= 0 && i < meta.n) { D.hide[i] = 1; D.c.lat[i] = NULL32; D.c.lon[i] = NULL32; D.c.year[i] = 0; D.c.month[i] = 0; D.c.day[i] = 0; } }
    D.locP = D.json("loc.json").then((l) => (D.loc = l));
    return D;
  })();

  // ------------------------------------------------------------------ rows
  D.lat = (i) => (D.c.lat[i] === NULL32 ? null : D.c.lat[i] / 1e4);
  D.lon = (i) => (D.c.lon[i] === NULL32 ? null : D.c.lon[i] / 1e4);
  D.wit = (i) => D.meta.wit.filter((_, b) => D.c.wit[i] & (1 << b));
  D.flags = (i) => D.meta.flags.filter((_, b) => D.c.flags[i] & (1 << b));
  D.row = (i) => {
    const c = D.c, n = (v, z) => (v === z ? null : v);
    return { id: i + 1, src: D.dict.src[c.src[i]], src_name: D.meta.ref.sources[D.dict.src[c.src[i]]] || D.dict.src[c.src[i]],
      year: n(c.year[i], 0), month: n(c.month[i], 0), day: n(c.day[i], 0), hour: n(c.hour[i], 255), lat: D.lat(i), lon: D.lon(i),
      shape: D.dict.shape[c.shape[i]], hynek: D.dict.hynek[c.hynek[i]] || null, cc: D.dict.cc[c.cc[i]] || null, region: D.dict.region[c.region[i]] || null,
      ifo_top: D.dict.ifo[c.ifo[i]] || null, signal: c.signal[i], strange: c.strange[i], explained: c.explained[i],
      rel: "ABCDEF"[c.rel[i]], cred: c.cred[i], location: D.loc ? D.loc[i] : "" };
  };

  // ------------------------------------------------------------------ text shards
  D.shard = (k) => D.json(`txt/${String(k).padStart(4, "0")}.json`);
  D.detail = async (i) => (await D.shard(Math.floor(i / D.meta.shard)))[i % D.meta.shard];
  D.why = (xs) => (xs || []).map((x) => (typeof x === "number" ? D.meta.why[x] : x));
  /** attach txt (first n chars) to row objects; loads only the shards needed */
  D.withText = async (rows, n = 260) => {
    await D.locP;
    const ks = [...new Set(rows.map((r) => Math.floor((r.id - 1) / D.meta.shard)))];
    await Promise.all(ks.map(D.shard));
    for (const r of rows) { const e = (await D.detail(r.id - 1)) || {}; r.txt = (e.t || "").slice(0, n); if (!r.location) r.location = D.loc[r.id - 1]; }
    return rows;
  };

  // ------------------------------------------------------------------ search index
  const STOP = new Set();
  D.ready.then(() => D.meta.stop.forEach((w) => STOP.add(w)));
  D.tokens = (s) => (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().match(/[a-z0-9]+/g)?.filter((t) => (t.length > 1 || /^\d$/.test(t)) && !STOP.has(t)) || [];
  const fnv = (s) => { let h = 0x811c9dc5; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const postCache = new Map();
  D.postings = async (term) => {
    if (postCache.has(term)) return postCache.get(term);
    const sh = await D.json(`idx/${String(fnv(term) % D.meta.idx_shards).padStart(2, "0")}.json`);
    const b = sh[term];
    let out = new Int32Array(0);
    if (b) {
      const bin = atob(b), ids = []; let cur = 0, shift = 0, v = 0;
      for (let k = 0; k < bin.length; k++) { const x = bin.charCodeAt(k); v |= (x & 0x7f) << shift; if (x & 0x80) shift += 7; else { cur += v; ids.push(cur - 1); v = 0; shift = 0; } }
      out = Int32Array.from(ids);
    }
    postCache.set(term, out);
    return out;
  };
  const inter = (a, b) => { const o = []; let i = 0, j = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { o.push(a[i]); i++; j++; } else if (a[i] < b[j]) i++; else j++; } return Int32Array.from(o); };
  const minus = (a, b) => { const s = new Set(b); return a.filter((x) => !s.has(x)); };
  /** query → sorted Int32Array of row indices. Supports "phrases", OR, NOT / -term, AND (default). */
  D.search = async (q) => {
    const key = "q:" + q; if (D.cache.has(key)) return D.cache.get(key);
    const groups = q.split(/\s+OR\s+/);
    const parts = [];
    for (const g of groups) {
      const neg = [], pos = [];
      const re = /(-|NOT\s+)?("([^"]+)"|(\S+))/g; let m;
      while ((m = re.exec(g))) { const word = (m[3] || m[4] || "").replace(/\*$/, ""); if (/^AND$/i.test(word)) continue; const ts = D.tokens(word); (m[1] ? neg : pos).push(...ts); }
      if (!pos.length) continue;
      const lists = await Promise.all(pos.map(D.postings));
      lists.sort((a, b) => a.length - b.length);
      let cur = lists[0]; for (let k = 1; k < lists.length && cur.length; k++) cur = inter(cur, lists[k]);
      for (const n of neg) cur = minus(cur, await D.postings(n));
      parts.push(cur);
    }
    let out;
    if (!parts.length) out = new Int32Array(0);
    else if (parts.length === 1) out = parts[0];
    else { const s = new Set(); parts.forEach((p) => p.forEach((x) => s.add(x))); out = Int32Array.from([...s].sort((a, b) => a - b)); }
    D.cache.set(key, out);
    return out;
  };

  // ------------------------------------------------------------------ filters (port of analytics.where)
  D.filter = async (args = {}) => {
    await D.ready;
    const key = "f:" + JSON.stringify(Object.entries(args).filter(([k, v]) => v !== "" && v != null && !["page", "size", "sort", "stack", "gran", "cell", "limit", "terms", "r", "m", "d"].includes(k)).sort());
    if (D.cache.has(key)) return D.cache.get(key);
    const c = D.c, N = D.N, tests = [];
    const set = (k, list) => { const s = new Set(list.map((v) => D.ix[k][v]).filter((v) => v != null)); return s; };
    if (args.y0) { const v = +args.y0; tests.push((i) => c.year[i] >= v && c.year[i] !== 0); }
    if (args.y1) { const v = +args.y1; tests.push((i) => c.year[i] <= v && c.year[i] !== 0); }
    if (args.src) { const s = set("src", String(args.src).split(",")); tests.push((i) => s.has(c.src[i])); }
    if (args.cc) { const v = D.ix.cc[args.cc] ?? -1; tests.push((i) => c.cc[i] === v); }
    if (args.region) { const us = D.meta.ref.us_states, ab = Object.keys(us).find((k) => us[k] === args.region); const s = set("region", [args.region, ab].filter(Boolean)); tests.push((i) => s.has(c.region[i])); }
    if (args.shape) { const s = set("shape", String(args.shape).split(",")); tests.push((i) => s.has(c.shape[i])); }
    if (args.hynek) { const s = set("hynek", String(args.hynek).split(",")); tests.push((i) => s.has(c.hynek[i])); }
    if (args.ifo === "unexplained") tests.push((i) => c.ifo[i] === 0);
    else if (args.ifo === "explained") tests.push((i) => c.ifo[i] !== 0);
    else if (args.ifo) { const v = D.ix.ifo[args.ifo] ?? -1; tests.push((i) => c.ifo[i] === v); }
    if (args.qual === "1") tests.push((i) => c.rel[i] <= 2 && c.cred[i] <= 3);
    if (args.rel) { const s = new Set(String(args.rel).split(",").map((x) => "ABCDEF".indexOf(x)).filter((x) => x >= 0)); tests.push((i) => s.has(c.rel[i])); }
    if (args.cred) { const s = new Set(String(args.cred).split(",").map(Number)); tests.push((i) => s.has(c.cred[i])); }
    if (args.minsig) { const v = +args.minsig; tests.push((i) => c.signal[i] >= v); }
    if (args.geo === "1" || args.geo === 1) tests.push((i) => c.lat[i] !== NULL32);
    if (args.flag) { const b = 1 << D.meta.flags.indexOf(args.flag); tests.push((i) => (c.flags[i] & b) !== 0); }
    if (args.wit) { const b = 1 << D.meta.wit.indexOf(args.wit); tests.push((i) => (c.wit[i] & b) !== 0); }
    if (args.bbox) { const [s, w, n, e] = String(args.bbox).split(",").map(Number); tests.push((i) => { const la = c.lat[i] / 1e4, lo = c.lon[i] / 1e4; return c.lat[i] !== NULL32 && la >= s && la <= n && lo >= w && lo <= e; }); }
    let cand = null;
    if (args.q && String(args.q).trim()) cand = await D.search(String(args.q).trim());
    const out = [];
    const T = tests.length;
    if (cand) { for (let k = 0; k < cand.length; k++) { const i = cand[k]; let ok = !D.hide[i]; for (let t = 0; t < T && ok; t++) ok = tests[t](i); if (ok) out.push(i); } }
    else for (let i = 0; i < N; i++) { let ok = !D.hide[i]; for (let t = 0; t < T && ok; t++) ok = tests[t](i); if (ok) out.push(i); }
    const res = Int32Array.from(out);
    if (D.cache.size > 60) D.cache.delete(D.cache.keys().next().value);
    D.cache.set(key, res);
    return res;
  };

  // ------------------------------------------------------------------ geo helpers
  D.km = (a, b, c2, d) => { const R = 6371, r = Math.PI / 180, p1 = a * r, p2 = c2 * r, dp = p2 - p1, dl = (d - b) * r; const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
  const gnorm = (s) => (s || "").toLowerCase().replace(/^(st\.?|saint)\s/, "saint ").replace(/^(ft\.?)\s/, "fort ").replace(/^(mt\.?)\s/, "mount ").replace(/[^a-z0-9]/g, "");
  /** offline forward geocoder (port of the app's GeoNames gazetteer). → {lat, lon, cc, admin, prec} | null */
  D.geocode = async (location) => {
    await D.ready;
    const R = D.meta.ref;
    let loc = String(location || "").replace(/\(.*?\)/g, "").trim().replace(/;/g, ",");
    const ll = loc.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
    if (ll) return { lat: +ll[1], lon: +ll[3], cc: null, admin: null, prec: "exact" };
    const parts = loc.split(",").map((p) => p.trim()).filter(Boolean);
    if (!parts.length) return null;
    let cc = null, admin = null;
    const tail = parts.slice(1).map((p) => p.toUpperCase().replace(/^[. ]+|[. ]+$/g, ""));
    for (const t of [...tail].reverse()) {
      if (R.us_states[t] && (cc == null || cc === "US")) { cc = "US"; admin = R.us_states[t]; break; }
      if (R.us_by_name[t] && (cc == null || cc === "US")) { cc = "US"; admin = t.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase()); break; }
      if (R.ca[t] && (cc == null || cc === "CA")) { cc = "CA"; admin = R.ca[t]; break; }
      if (R.country_by_name[t] && cc == null) { cc = R.country_by_name[t]; continue; }
      if (cc && admin == null && t.length > 2) admin = t;
    }
    let head = parts[0].replace(/^(near|over|off|nr\.?|outside|above|south of|north of|east of|west of)\s+/i, "").replace(/^\d+\s*(mi|km|miles)\.?\s*[nsew]{0,3}\s*(of)?\s*/i, "");
    const key = gnorm(head);
    if (key) {
      const shard = await D.json(`geo/${/[a-z]/.test(key[0]) ? key[0] : "0"}.json`).catch(() => []);
      const cand = shard.filter((e) => gnorm(e[0]) === key);
      if (cand.length) {
        let best = null;
        for (const e of cand) { let s = 0; if (cc && e[4] === cc) s += 2; if (admin && gnorm(e[3]) === gnorm(admin)) s += 3; if (!best || s > best[0]) best = [s, e]; }
        if (best && (best[0] > 0 || cand.length === 1 || !cc)) { const e = best[1]; return { lat: e[1], lon: e[2], cc: e[4], admin: e[3], prec: "city" }; }
      }
    }
    const idx = await D.json("geo/index.json");
    const whole = loc.toUpperCase().replace(/^[. ]+|[. ]+$/g, "");
    for (const t of [whole, head.toUpperCase()]) {
      if (R.country_by_name[t]) { const k = R.country_by_name[t]; if (idx.country[k]) return { lat: idx.country[k][0], lon: idx.country[k][1], cc: k, admin: null, prec: "country" }; }
      if (R.us_states[t] || R.us_by_name[t]) { const nm = R.us_states[t] || t; const a = idx.admin["US|" + gnorm(nm)]; if (a) return { lat: a[0], lon: a[1], cc: "US", admin: nm, prec: "region" }; }
    }
    if (cc && admin && idx.admin[cc + "|" + gnorm(admin)]) { const a = idx.admin[cc + "|" + gnorm(admin)]; return { lat: a[0], lon: a[1], cc, admin, prec: "region" }; }
    if (cc && idx.country[cc]) return { lat: idx.country[cc][0], lon: idx.country[cc][1], cc, admin: null, prec: "country" };
    return null;
  };
})();
