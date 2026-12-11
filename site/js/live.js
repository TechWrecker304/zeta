/* Live checks in the browser: weather (Open-Meteo), launches (Launch Library 2), satellites (CelesTrak + satellite.js),
   plus the "What did I just see?" fusion and a JS port of the IFO engine. All free, keyless services. */
(function () {
  const Z = window.ZETA, D = Z.D;
  const L = (Z.live = {});
  const deg = 180 / Math.PI;
  const cache = (k, ttl, fn) => {               // sessionStorage cache — be polite to free APIs
    try { const v = JSON.parse(sessionStorage.getItem("zl." + k) || "null"); if (v && Date.now() - v.t < ttl) return Promise.resolve(v.d); } catch (e) {}
    return fn().then((d) => { try { sessionStorage.setItem("zl." + k, JSON.stringify({ t: Date.now(), d })); } catch (e) {} return d; });
  };
  const get = async (url) => { const r = await fetch(url, { referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).host}`); return r; };
  const short = (e) => (/Failed to fetch|NetworkError|Load failed/i.test(e.message) ? "service unreachable or blocked by the browser" : e.message.slice(0, 120));
  const iso = (d) => d.toISOString().slice(0, 19) + "Z";

  // ------------------------------------------------------------------ weather
  const WMO = { 0: "Clear", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 80: "Rain showers", 81: "Rain showers", 82: "Violent showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Severe thunderstorm" };
  L.weather = async (lat, lon, utc) => {
    if (!utc || lat == null) return { error: "Needs an exact time and place." };
    if (utc.getUTCFullYear() < 1940) return { error: "Weather reanalysis starts in 1940." };
    const day = utc.toISOString().slice(0, 10), recent = (Date.now() - utc) / 864e5 < 6;
    const host = recent ? "https://api.open-meteo.com/v1/forecast" : "https://archive-api.open-meteo.com/v1/archive";
    const q = new URLSearchParams({ latitude: lat.toFixed(3), longitude: lon.toFixed(3), start_date: day, end_date: day, timezone: "GMT",
      hourly: "temperature_2m,relative_humidity_2m,cloud_cover,cloud_cover_low,cloud_cover_high,precipitation,wind_speed_10m,weather_code" });
    let j;
    try { j = await cache(`wx|${lat.toFixed(2)}|${lon.toFixed(2)}|${day}`, recent ? 3600e3 : 864e5, () => get(`${host}?${q}`).then((r) => r.json())); }
    catch (e) { return { error: `Weather service unavailable (${short(e)})` }; }
    const h = j.hourly || {}, t = h.time || [], i = t.indexOf(utc.toISOString().slice(0, 13) + ":00");
    if (i < 0) return { error: "No weather for that hour." };
    const pick = (k) => (h[k] || [])[i] ?? null, code = pick("weather_code");
    const out = { temp_c: pick("temperature_2m"), humidity: pick("relative_humidity_2m"), cloud: pick("cloud_cover"), cloud_low: pick("cloud_cover_low"), cloud_high: pick("cloud_cover_high"),
      precip_mm: pick("precipitation"), wind_kmh: pick("wind_speed_10m"), code, desc: WMO[code] || "—", source: "Open-Meteo (ERA5)", notes: [] };
    if (out.cloud != null) { if (out.cloud >= 85) out.notes.push("Overcast — stars and planets would have been hidden; lights could be on/under cloud (aircraft, searchlights)."); else if (out.cloud <= 20) out.notes.push("Clear sky — planets, satellites and meteors would have been easy to see."); }
    if ([95, 96, 99].includes(code)) out.notes.push("Thunderstorm in the area — lightning, ball-lightning reports and radar clutter are plausible.");
    if (out.humidity > 90 && (out.wind_kmh || 0) < 8) out.notes.push("Humid, calm air — conditions associated with temperature inversions and mirage/radar ducting.");
    return out;
  };

  // ------------------------------------------------------------------ launches
  L.launches = async (utc, lat, lon, hours = 6) => {
    if (!utc) return { error: "Needs an exact time." };
    if (utc.getUTCFullYear() < 1957) return { launches: [], note: "Before the space age." };
    const a = iso(new Date(+utc - hours * 36e5)), b = iso(new Date(+utc + hours * 36e5));
    let j;
    try { j = await cache(`ll2|${a}|${b}`, 864e5, () => get(`https://ll.thespacedevs.com/2.2.0/launch/?${new URLSearchParams({ net__gte: a, net__lte: b, limit: 20, mode: "normal" })}`).then((r) => r.json())); }
    catch (e) { return { error: `Launch Library unavailable (${short(e)}) — free tier allows ~15 lookups/hour.` }; }
    const out = (j.results || []).map((x) => {
      const pad = x.pad || {}, pla = +pad.latitude, plo = +pad.longitude, km = lat != null && isFinite(pla) ? Math.round(D.km(lat, lon, pla, plo)) : null;
      const dt = x.net ? Math.round((new Date(x.net) - utc) / 6e4) : null;
      return { name: x.name, net: x.net, minutes_from_sighting: dt, pad: pad.name, site: (pad.location || {}).name, km, status: (x.status || {}).name, visible_likely: km != null && km < 1500 };
    }).sort((x, y) => (x.km ?? 1e9) - (y.km ?? 1e9));
    return { launches: out, source: "Launch Library 2 (The Space Devs)" };
  };

  // ------------------------------------------------------------------ satellites
  const GROUPS = [["stations", "Space stations"], ["visual", "100 brightest"], ["starlink", "Starlink"]];
  async function tles() {
    const sats = [], errors = [];
    for (const [g, label] of GROUPS) {
      try {
        const txt = await cache("tle|" + g, 6 * 36e5, () => get(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`).then((r) => r.text()));
        const ln = txt.split(/\r?\n/).filter((l) => l.trim());
        for (let i = 0; i + 2 < ln.length; i += 3) if (ln[i + 1].startsWith("1 ") && ln[i + 2].startsWith("2 ")) sats.push([ln[i].trim(), ln[i + 1], ln[i + 2], g]);
      } catch (e) { errors.push(`${label}: ${short(e)}`); }
    }
    return { sats, errors };
  }
  L.satellites = async (lat, lon, utc, windowMin = 20, minAlt = 10) => {
    if (!utc || lat == null) return { error: "Needs an exact time and place." };
    const age = Math.abs(Date.now() - utc) / 864e5;
    if (age > 14) return { unavailable: true, reason: `Orbit data is only accurate within ~14 days of today; this sighting is ${Math.round(age).toLocaleString()} days old.` };
    if (!window.satellite) return { error: "Satellite engine failed to load." };
    const S = window.satellite, { sats, errors } = await tles();
    if (!sats.length) return { error: "Could not download orbit data from CelesTrak. " + errors.join("; ") };
    const obs = { longitude: S.degreesToRadians(lon), latitude: S.degreesToRadians(lat), height: 0.1 };
    const recs = sats.map(([n, l1, l2, g]) => [n, S.twoline2satrec(l1, l2), g, l1]);
    const out = new Map();
    for (let m = -windowMin; m <= windowMin; m += 2) {
      const t = new Date(+utc + m * 6e4);
      const sun = Astronomy.Equator("Sun", t, new Astronomy.Observer(lat, lon, 0), true, true), sh = Astronomy.Horizon(t, new Astronomy.Observer(lat, lon, 0), sun.ra, sun.dec);
      if (sh.altitude > -4) continue;
      const gmst = S.gstime(t), sunEci = sunVec(t);
      for (const [name, rec, g, l1] of recs) {
        const pv = S.propagate(rec, t); if (!pv.position) continue;
        const la = S.ecfToLookAngles(obs, S.eciToEcf(pv.position, gmst)), el = la.elevation * deg;
        if (el < minAlt) continue;
        const p = pv.position, proj = p.x * sunEci[0] + p.y * sunEci[1] + p.z * sunEci[2];
        const perp = Math.sqrt(Math.max(0, p.x * p.x + p.y * p.y + p.z * p.z - proj * proj));
        if (!(proj > 0 || perp > 6378.137)) continue;                     // in Earth's shadow
        let d = out.get(name); if (!d) out.set(name, (d = { name, group: g, intl: l1.slice(9, 17).trim(), track: [] }));
        d.track.push({ t: m, alt: Math.round(el * 10) / 10, az: Math.round(((la.azimuth * deg) + 360) % 360 * 10) / 10, km: Math.round(la.rangeSat) });
      }
    }
    const passes = [...out.values()].map((d) => { const best = d.track.reduce((a, b) => (b.alt > a.alt ? b : a)); const cl = d.track.reduce((a, b) => (Math.abs(b.t) < Math.abs(a.t) ? b : a));
      return { ...d, max_alt: best.alt, at_sighting: Math.abs(cl.t) <= 2 ? cl : null }; });
    const tr = new Map(); passes.filter((p) => p.group === "starlink").forEach((p) => { const k = p.intl.slice(0, 5); if (!tr.has(k)) tr.set(k, []); tr.get(k).push(p); });
    const trains = [...tr.entries()].filter(([, v]) => v.length >= 4).map(([k, v]) => ({ launch: k, count: v.length, sats: v.map((x) => x.name).slice(0, 12), max_alt: Math.max(...v.map((x) => x.max_alt)) }));
    passes.sort((a, b) => (a.at_sighting ? 0 : 1) - (b.at_sighting ? 0 : 1) || b.max_alt - a.max_alt);
    return { passes: passes.slice(0, 60), visible_count: passes.length, starlink_visible: passes.filter((p) => p.group === "starlink").length, trains,
      iss: passes.filter((p) => /ISS|ZARYA/.test(p.name)).slice(0, 1), window_min: windowMin, tle_errors: errors, source: "CelesTrak + satellite.js" };
  };
  function sunVec(t) { // low-precision Sun unit vector, ECI
    const jd = t / 864e5 + 2440587.5, n = jd - 2451545, r = Math.PI / 180;
    const Lm = ((280.46 + 0.9856474 * n) % 360) * r, g = ((357.528 + 0.9856003 * n) % 360) * r;
    const lam = Lm + 1.915 * r * Math.sin(g) + 0.02 * r * Math.sin(2 * g), eps = (23.439 - 0.0000004 * n) * r;
    return [Math.cos(lam), Math.cos(eps) * Math.sin(lam), Math.sin(eps) * Math.sin(lam)];
  }

  L.forReport = async (r) => {
    if (!r.utc || r.lat == null) return { error: "This record needs an exact date, time and place for live checks." };
    const utc = new Date(r.utc);
    const [weather, launches, satellites] = await Promise.all([L.weather(r.lat, r.lon, utc), L.launches(utc, r.lat, r.lon), L.satellites(r.lat, r.lon, utc)]);
    return { utc: r.utc, weather, launches, satellites };
  };

  // ------------------------------------------------------------------ JS port of the IFO engine (for fresh sightings)
  let RX = null;
  const rx = () => {
    if (RX) return RX;
    const R = D.meta.rules, mk = (p) => new RegExp(p, "i");
    RX = { ifo: Object.fromEntries(Object.entries(R.ifo).map(([k, v]) => [k, mk(v)])), shape: R.shape.map(([n, p]) => [n, mk(p)]),
      wit: Object.entries(R.witness).map(([k, v]) => [k, mk(v)]), flags: Object.entries(R.flags).map(([k, v]) => [k, mk(v)]) };
    return RX;
  };
  L.textFeatures = (t) => [rx().wit.filter(([, re]) => re.test(t)).map(([k]) => k), rx().flags.filter(([, re]) => re.test(t)).map(([k]) => k)];
  L.inferShape = (t, given) => { if (given && !["na", "", "unknown", "other"].includes(given)) return given; for (const [n, re] of rx().shape) if (re.test(t)) return n; return "unknown"; };
  L.hynek = (flags, hour, text, shape) => { const f = new Set(flags); if (f.has("abduction")) return "CE4"; if (f.has("entity")) return "CE3"; if (["trace", "em", "physical", "landing"].some((x) => f.has(x))) return "CE2";
    if (f.has("close")) return "CE1"; if (f.has("radar")) return "RV"; if (hour != null && hour >= 7 && hour <= 18) return "DD"; return "NL"; };
  const showerNear = (m, d) => { for (const [n, sm, sd] of D.meta.ref.showers) if (Math.abs(Date.UTC(2001, m - 1, d) - Date.UTC(2001, sm - 1, sd)) / 864e5 <= 2) return n; return null; };
  L.analyze = (rep, sky) => {
    const X = rx().ifo, t = (rep.desc || "") + " ", y = rep.year, mo = rep.month, d = rep.day, h = rep.hour, dur = rep.duration_s, flags = new Set(rep.flags || []), shape = rep.shape || "unknown";
    const H = {}; const add = (k, p, why) => { const c = (H[k] = H[k] || { score: 0, why: [] }); c.score += p; c.why.push(why); };
    const twilight = h != null && [4, 5, 6, 18, 19, 20, 21, 22].includes(h);
    if (y >= 2019) { if (X.starlink_strong.test(t)) add("Starlink satellite train", 70, "Description names Starlink / satellite train");
      if (X.starlink.test(t)) { add("Starlink satellite train", 45, "Line or string of evenly spaced lights"); if (twilight) add("Starlink satellite train", 15, "Seen near dusk/dawn, when fresh trains are sunlit"); if (["formation", "light"].includes(shape)) add("Starlink satellite train", 10, `Shape reported as '${shape}'`); } }
    const holiday = (mo === 7 && [3, 4, 5].includes(d)) || (mo === 12 && d === 31) || (mo === 1 && d === 1);
    if (X.lantern.test(t)) { add("Sky lantern", 30, "Orange / flickering / fire-like light"); if (X.lantern2.test(t)) add("Sky lantern", 25, "Floated, drifted or burned out one by one"); }
    if (holiday) { add("Fireworks / lanterns (holiday)", 35, "Date is July 3–5 or New Year's Eve/Day"); if (X.firework.test(t)) add("Fireworks / lanterns (holiday)", 30, "Mentions fireworks / holiday"); }
    const pl = X.planet.test(t);
    if (pl) { add("Venus / bright planet or star", 25, "Stationary / star-like / colour-changing light"); if (dur >= 1200) add("Venus / bright planet or star", 15, "Watched 20+ minutes without leaving");
      if (X.moving.test(t) && !/stationary|not moving|didn'?t move/i.test(t)) add("Venus / bright planet or star", -25, "…but it was described as moving (−)"); }
    if (X.satellite.test(t) && !X.starlink.test(t)) { add("Satellite / ISS pass", 30, "Steady, silent, star-like mover that faded out"); if (twilight) add("Satellite / ISS pass", 15, "Dusk/dawn — satellites are sunlit"); if (dur && dur <= 600) add("Satellite / ISS pass", 10, "Pass lasted under 10 minutes"); }
    if (X.meteor.test(t)) { add("Meteor / fireball", 35, "Streak, tail or falling fireball"); if (dur != null && dur <= 15) add("Meteor / fireball", 20, "Lasted only seconds"); const sh = mo && d && showerNear(mo, d); if (sh) add("Meteor / fireball", 15, `Within 2 days of the ${sh} peak`); }
    if (X.rocket.test(t)) add("Rocket launch / re-entry", 25, "Spiral, plume, jellyfish or exhaust cone");
    if (X.aircraft.test(t)) { add("Aircraft / helicopter", 30, "Blinking/strobe/nav lights or engine sound"); if (flags.has("silent")) add("Aircraft / helicopter", -15, "…but reported silent (−)"); }
    if (X.balloon.test(t)) add("Balloon", 45, "Balloon-like / drifting silver object");
    if (X.drone.test(t) && y >= 2013) add("Drone", 45, "Drone era (2013+) and drone language");
    if (X.flares.test(t)) add("Military flares", 40, "Flares / slowly descending lights");
    if (X.searchlight.test(t)) add("Searchlight / laser on clouds", 45, "Spotlight/laser/sky-beam language");
    if (X.birds.test(t)) add("Birds / insects (lit from below)", 30, "Birds or insects mentioned");
    if (sky && sky.Sun.alt < -3) {
      const bright = ["Venus", "Jupiter", "Mars", "Sirius"].filter((n) => sky[n] && sky[n].alt > 3 && sky[n].mag < 0.5);
      if (pl && !bright.length && H["Venus / bright planet or star"]) add("Venus / bright planet or star", -20, "…but no bright planet or Sirius was above the horizon then (−)");
      for (const pn of ["Venus", "Jupiter"]) { const b = sky[pn]; if (!b || b.alt <= 3) continue; let p = pl ? 15 : 5; if (X.moving.test(t)) p -= 10; let dt = "";
        if (b.az > 180 && X.west.test(t)) { p += 15; dt = " in the west, matching the report"; } if (b.az < 180 && X.east.test(t)) { p += 15; dt = " in the east, matching the report"; } if (b.alt < 25) p += 5;
        add("Venus / bright planet or star", p, `${pn} was up (${b.alt}° alt, mag ${b.mag})${dt}`); }
    }
    const hyps = Object.entries(H).map(([label, v]) => ({ label, score: Math.max(0, Math.min(98, v.score)), why: v.why })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    const explained = hyps.length ? hyps[0].score : 0;
    let s = 0; const sw = []; const st = (p, w) => { s += p; sw.push(w); };
    const SF = [["abduction", 30, "Abduction / missing time"], ["entity", 25, "Entities / occupants reported"], ["landing", 18, "Landing / ground contact"], ["trace", 18, "Physical traces"], ["em", 18, "Electromagnetic effects"],
      ["physical", 15, "Physiological effects"], ["radar", 18, "Radar involvement"], ["maneuver", 14, "Extreme maneuvers"], ["close", 12, "Close range"], ["beam", 8, "Beam of light"], ["photo", 5, "Photo / video taken"]];
    SF.forEach(([k, p, w]) => flags.has(k) && st(p, w));
    const structured = ["triangle", "disk", "cigar", "tic-tac", "rectangle", "chevron", "diamond"];
    if (flags.has("silent") && structured.includes(shape)) st(10, `Silent structured ${shape}`); else if (structured.slice(0, 4).concat("chevron").includes(shape)) st(6, `Structured shape (${shape})`);
    const W = new Set(rep.witness || []);
    [["pilot", 12, "Pilot / aircrew witness"], ["military", 10, "Military witness"], ["police", 10, "Police witness"], ["atc", 10, "Air traffic control"], ["scientist", 8, "Scientist / trained observer"], ["multiple", 8, "Multiple witnesses"]].forEach(([k, p, w]) => W.has(k) && st(p, w));
    const strange = Math.round(1000 * (1 - Math.exp(-Math.max(0, s) / 55))) / 10;
    return { hypotheses: hyps.slice(0, 5), explained, strange, strange_why: sw, signal: Math.round(strange * (1 - explained / 100) * 10) / 10 };
  };
  L.skyBodies = (lat, lon, utc) => {
    const A = Astronomy, obs = new A.Observer(lat, lon, 0), out = {};
    for (const n of ["Venus", "Jupiter", "Mars", "Saturn", "Moon", "Sun"]) {
      const eq = A.Equator(n, utc, obs, true, true), hz = A.Horizon(utc, obs, eq.ra, eq.dec, "normal");
      let mag = 0; try { mag = A.Illumination(n, utc).mag; } catch (e) {}
      out[n] = { alt: Math.round(hz.altitude * 10) / 10, az: Math.round(hz.azimuth * 10) / 10, mag: Math.round(mag * 10) / 10 };
    }
    const sir = A.Horizon(utc, obs, 6.7525, -16.7161, "normal");     // Sirius (J2000, close enough)
    out.Sirius = { alt: Math.round(sir.altitude * 10) / 10, az: Math.round(sir.azimuth * 10) / 10, mag: -1.4 };
    return out;
  };

  // ------------------------------------------------------------------ "What did I just see?" fusion
  const DIRS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
  const ELEV = { low: [2, 22], mid: [18, 52], high: [45, 82], overhead: [70, 90] };
  const MOTION_TEXT = { stationary: "stationary, not moving", slow: "moving slowly and steadily", fast: "moving fast", erratic: "erratic zigzag movement", line: "a line of evenly spaced lights",
    fell: "fell like a streak with a tail", rose: "rose slowly and drifted", spiral: "a glowing spiral or jellyfish-shaped plume" };
  const azd = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  L.whatDidISee = async (j) => {
    let lat = j.lat, lon = j.lon;
    if ((lat == null || lon == null) && j.place) { const g = await D.geocode(j.place); if (!g) throw new Error(`Couldn't find “${j.place}”. Try “City, State” or click the map.`); lat = g.lat; lon = g.lon; }
    lat = +lat; lon = +lon;
    const off = j.tz !== "" && j.tz != null ? +j.tz : Math.round(lon / 15);
    const [Y, M, Dd] = j.date.split("-").map(Number), [hh, mm] = j.time.split(":").map(Number);
    const utc = new Date(Date.UTC(Y, M - 1, Dd, hh, mm) - off * 36e5);
    const motion = j.motion || "";
    const desc = [j.desc || "", MOTION_TEXT[motion] || "", j.color ? j.color + " light" : "", j.direction ? `in the ${j.direction} sky` : ""].filter(Boolean).join(" ");
    const [wit, flags] = L.textFeatures(desc);
    const shape = L.inferShape(desc.toLowerCase(), j.shape || null);
    const sky = L.skyBodies(lat, lon, utc);
    const rep = { desc, year: Y, month: M, day: Dd, hour: hh, duration_s: j.duration_s ? +j.duration_s : null, shape, flags, witness: wit };
    const a = L.analyze(rep, sky);
    const [sats, lch, wx, hist] = await Promise.all([L.satellites(lat, lon, utc), L.launches(utc, lat, lon, 3), L.weather(lat, lon, utc), Z.near(lat, lon, 100, {})]);
    let sim = [];
    try { const toks = [...new Set(D.tokens(j.desc || "").filter((t) => t.length >= 4))].slice(0, 6); if (toks.length) { const ids = await D.search(toks.join(" OR ")); sim = await D.withText(Array.from(ids.slice(0, 8)).map(D.row), 200); } } catch (e) {}
    const H = Object.fromEntries(a.hypotheses.map((h) => [h.label, { label: h.label, score: h.score, why: [...h.why] }]));
    const bump = (label, p, why) => { const d = (H[label] = H[label] || { label, score: 0, why: [] }); d.score = Math.min(99, d.score + p); d.why.push(why); };
    const az = DIRS[(j.direction || "").toUpperCase()], band = ELEV[j.elevation || ""];
    if (sats && sats.passes) {
      for (const t of sats.trains || []) bump("Starlink satellite train", 35 + (motion === "line" ? 20 : 0), `${t.count} Starlink satellites from launch ${t.launch} were overhead and sunlit (max ${t.max_alt}°)`);
      let now = sats.passes.filter((p) => p.at_sighting); if (az != null) now = now.filter((p) => azd(p.at_sighting.az, az) <= 60);
      for (const p of sats.iss || []) if (p.at_sighting) bump("Satellite / ISS pass", ["slow", "fast"].includes(motion) ? 45 : 25, `The ISS was ${p.at_sighting.alt}° up at ${p.at_sighting.az}° at that minute`);
      if (now.length && ["slow", "fast", "line", ""].includes(motion)) bump("Satellite / ISS pass", 15, `${now.length} sunlit satellites were in that part of the sky at that minute`);
    }
    for (const x of (lch.launches || []).slice(0, 3)) if (x.km != null && x.km < 1500 && x.minutes_from_sighting != null && x.minutes_from_sighting >= -15 && x.minutes_from_sighting <= 45)
      bump("Rocket launch / re-entry", 55 + (["spiral", "rose"].includes(motion) ? 20 : 0), `${x.name} launched ${Math.abs(x.minutes_from_sighting)} min ${x.minutes_from_sighting <= 0 ? "before" : "after"} the sighting, ${x.km} km away`);
    if (sky.Sun.alt < -3) for (const pn of ["Venus", "Jupiter", "Mars", "Saturn", "Sirius", "Moon"]) {
      const b = sky[pn]; if (b.alt <= 2 || (pn !== "Moon" && b.mag > 0.6)) continue;
      const okDir = az == null || azd(b.az, az) <= 40, okEl = !band || (b.alt >= band[0] - 5 && b.alt <= band[1] + 5);
      if (okDir && okEl && ["stationary", "", "slow"].includes(motion)) bump(pn !== "Moon" ? "Venus / bright planet or star" : "The Moon (low / through cloud)", 30 + (motion === "stationary" ? 15 : 0) + (az != null ? 10 : 0), `${pn} (mag ${b.mag}) was exactly there: ${b.alt}° up at ${b.az}°`);
    }
    if (wx && wx.cloud >= 85) bump("Searchlight / laser on clouds", 10, `Cloud cover ${wx.cloud}% — lights reflecting on cloud are possible`);
    const ranked = Object.values(H).sort((x, y) => y.score - x.score), topH = ranked[0] && ranked[0].score >= 40 ? ranked[0] : null;
    const local = `${j.date}T${j.time}`;
    return { lat, lon, utc: utc.toISOString(), local, tz: off, verdict: topH ? topH.label : "Unidentified — keep the details", confidence: topH ? topH.score : ranked[0] ? ranked[0].score : 0,
      ranked: ranked.slice(0, 6), strange: a.strange, strange_why: a.strange_why, sky, satellites: sats, launches: lch, weather: wx, similar: sim,
      history: { count: hist.count, decades: hist.decades, top: hist.top.slice(0, 5) }, shape, hynek: L.hynek(flags, hh, desc, shape), desc, motion, direction: j.direction, elevation: j.elevation, color: j.color };
  };
})();
