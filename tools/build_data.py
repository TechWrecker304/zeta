"""
ZETA static-site data builder.

Reads the database of your local ZETA install (read-only) and writes the compact
static data the public site runs on, into site/data (and narration into site/audio).

    python tools/build_data.py --zeta C:\\NEATLABS\\ZETA

Options:
    --voices en-US-AndrewNeural,en-GB-SoniaNeural   narration voices to pre-record (needs internet + edge-tts)
    --no-audio                                       skip narration
    --days 400                                       daily-challenge days to pre-generate
"""
import argparse, asyncio, base64, gzip, hashlib, json, math, os, re, shutil, struct, sys, time, unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHARD = 250            # reports per text shard
IDX_SHARDS = 64        # search-index shards
TEXT_CAP = 4000        # characters of narrative kept per report
STOP = set("""a an and are as at be been but by for from had has have he her his i in into is it its me my no not of on
or our out over she so than that the their them then there they this to up us was we were what when which who with you
your very just also about after before like one""".split())

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE = re.compile(r"(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)")
URLRX = re.compile(r"https?://\S+")


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def redact(s):
    """Privacy pass: public narratives can contain emails/phone numbers; drop them."""
    if not s:
        return s
    s = EMAIL.sub("[email removed]", s)
    s = PHONE.sub("[phone removed]", s)
    return s


def tokens(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return [t for t in re.findall(r"[a-z0-9]+", s) if (len(t) > 1 or t.isdigit()) and t not in STOP]


def fnv(s):
    h = 0x811C9DC5
    for ch in s.encode():
        h ^= ch
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def varint_b64(ids):
    out = bytearray()
    prev = 0
    for i in ids:
        d = i - prev
        prev = i
        while d >= 0x80:
            out.append((d & 0x7F) | 0x80)
            d >>= 7
        out.append(d)
    return base64.b64encode(bytes(out)).decode()


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"), default=str)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--zeta", default=os.environ.get("ZETA_HOME") or r"C:\NEATLABS\ZETA", help="path to your local ZETA install")
    ap.add_argument("--out", default=os.path.join(ROOT, "site"))
    ap.add_argument("--voices", default="en-US-AndrewNeural,en-GB-SoniaNeural")
    ap.add_argument("--no-audio", action="store_true")
    ap.add_argument("--days", type=int, default=400)
    ap.add_argument("--audio-only", action="store_true", help="only (re)record narration from the data already in site/data")
    ap.add_argument("--allow-partial", action="store_true", help="build even if the NUFORC catalog is missing")
    a = ap.parse_args()
    if a.audio_only:
        d = os.path.join(a.out, "data")
        narrate(json.load(open(os.path.join(d, "tours.json"), encoding="utf-8")), [v for v in a.voices.split(",") if v], os.path.join(a.out, "audio"),
                json.load(open(os.path.join(d, "demo.json"), encoding="utf-8")))
        return

    if not os.path.isfile(os.path.join(a.zeta, "data", "zeta.db")):
        sys.exit(f"Can't find {os.path.join(a.zeta, 'data', 'zeta.db')} — pass --zeta <your ZETA folder> (run ZETA once first).")
    sys.path.insert(0, a.zeta)
    from zeta import db, ifo, analytics, cases, gov, refdata
    try:
        from zeta import qualify
    except ImportError:
        sys.exit("Your ZETA install is older than v1.2.0 (no qualification module). Upgrade ZETA first, then rebuild.")
    from zeta.config import VERSION

    nuf = db.scalar("SELECT COUNT(*) FROM reports WHERE src='nuforc'") or 0
    if nuf < 50000 and not a.allow_partial:
        sys.exit(f"Your ZETA database has only {nuf:,} NUFORC reports (a full collection has ~96,000) — the modern era would be nearly empty.\n"
                 "Open ZETA → Sources → NUFORC → Collect, then run this again (or pass --allow-partial).")
    DATA = os.path.join(a.out, "data")
    tmp = DATA + ".building"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    c = db.conn()

    # ------------------------------------------------------------ 1. analyse every primary report
    log("Scoring reports with the IFO engine …")
    rows = [dict(r) for r in c.execute("SELECT * FROM reports WHERE is_primary=1")]
    for r in rows:
        r["flags"] = json.loads(r["flags"] or "[]")
        r["witness"] = json.loads(r["witness"] or "[]")
        an = ifo.analyze(r, with_sky=True)
        r["_a"] = an
        r["signal"], r["strange"], r["explained"] = an["signal"], an["strange"], an["explained"]
        r["ifo_top"] = an["hypotheses"][0]["label"] if an["hypotheses"] and an["explained"] >= 35 else None   # same rule as ingest
    log("Grading source reliability / information credibility …")
    corr = qualify.corroboration_counts((r["id"], r["year"], r["month"], r["day"], r["lat"], r["lon"], r["event_group"], r["shape"]) for r in rows)
    cats = {g: n for g, n in c.execute("SELECT event_group, COUNT(DISTINCT src) FROM reports GROUP BY event_group")}
    for r in rows:
        r["_q"] = qualify.explain(r, corr.get(r["id"], 0), cats.get(r["event_group"], 1))
    rows.sort(key=lambda r: (-(r["signal"] or 0), r["id"]))
    NEW = {r["id"]: i + 1 for i, r in enumerate(rows)}          # new id = rank by signal (1 = strangest)
    N = len(rows)
    log(f"{N:,} reports")

    # ------------------------------------------------------------ 2. dictionaries + columnar row store
    def dic(key, first=None):
        vals = [first] if first is not None else []
        seen = set(vals)
        for r in rows:
            v = r.get(key)
            if v is not None and v not in seen:
                seen.add(v); vals.append(v)
        return vals
    D = {"shape": dic("shape", "unknown"), "hynek": dic("hynek", ""), "src": dic("src"), "cc": dic("cc", ""),
         "region": dic("region", ""), "ifo": dic("ifo_top", "")}
    IX = {k: {v: i for i, v in enumerate(vs)} for k, vs in D.items()}
    WIT = ["pilot", "police", "military", "multiple", "scientist", "atc", "highquality"]
    FLG = ["radar", "photo", "trace", "em", "entity", "abduction", "landing", "beam", "maneuver", "silent", "close",
           "physical", "sound", "hoax", "misid", "nuclear", "submersible"]
    NULL32 = -2147483648
    cols = [  # name, struct fmt, getter
        ("year", "h", lambda r: r["year"] or 0), ("month", "B", lambda r: r["month"] or 0), ("day", "B", lambda r: r["day"] or 0),
        ("hour", "B", lambda r: 255 if r["hour"] is None else r["hour"]),
        ("lat", "i", lambda r: NULL32 if r["lat"] is None else round(r["lat"] * 1e4)),
        ("lon", "i", lambda r: NULL32 if r["lon"] is None else round(r["lon"] * 1e4)),
        ("shape", "B", lambda r: IX["shape"].get(r["shape"] or "unknown", 0)), ("hynek", "B", lambda r: IX["hynek"].get(r["hynek"] or "", 0)),
        ("src", "B", lambda r: IX["src"][r["src"]]), ("cc", "H", lambda r: IX["cc"].get(r["cc"] or "", 0)),
        ("region", "H", lambda r: IX["region"].get(r["region"] or "", 0)), ("ifo", "B", lambda r: IX["ifo"].get(r["ifo_top"] or "", 0)),
        ("signal", "B", lambda r: max(0, min(100, round(r["signal"] or 0)))), ("strange", "B", lambda r: max(0, min(100, round(r["strange"] or 0)))),
        ("explained", "B", lambda r: max(0, min(100, round(r["explained"] or 0)))),
        ("wit", "B", lambda r: sum(1 << i for i, w in enumerate(WIT) if w in r["witness"])),
        ("flags", "I", lambda r: sum(1 << i for i, f in enumerate(FLG) if f in r["flags"])),
        ("rel", "B", lambda r: "ABCDEF".index(r["_q"]["rel"])), ("cred", "B", lambda r: r["_q"]["cred"]),
    ]
    blob = bytearray(); layout = []
    for name, fmt, g in cols:
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob += struct.pack("<%d%s" % (N, fmt), *[g(r) for r in rows])
        layout.append([name, fmt, off])
    with open(os.path.join(tmp, "rows.zbin"), "wb") as f:
        f.write(gzip.compress(bytes(blob), 9))
    dump(os.path.join(tmp, "loc.json"), [r["location"] or "" for r in rows])

    # ------------------------------------------------------------ 3. text shards + search index
    log("Writing text shards and search index …")
    wc = Counter()
    for r in rows:
        for h in r["_a"]["hypotheses"]:
            wc.update(h["why"])
        wc.update(r["_a"]["strange_why"]); wc.update(r["_q"]["rel_why"]); wc.update(r["_q"]["cred_why"])
    WHY = [w for w, n in wc.most_common() if n >= 8]
    WI = {w: i for i, w in enumerate(WHY)}
    HL = sorted({h["label"] for r in rows for h in r["_a"]["hypotheses"]})
    HI = {l: i for i, l in enumerate(HL)}
    wz = lambda xs: [WI.get(x, x) for x in xs]
    post = defaultdict(list)
    groups = defaultdict(list)
    for g in c.execute("SELECT event_group, id, src, substr(coalesce(desc,summary),1,220) FROM reports WHERE event_group IN (SELECT event_group FROM reports GROUP BY event_group HAVING COUNT(*)>1)"):
        groups[g[0]].append(g[1:])
    SRCN = {k: v[0] for k, v in refdata.SOURCE_INFO.items()}
    shard, CTX = [], []
    for i, r in enumerate(rows):
        nid = i + 1
        text = r["desc"] or r["summary"] or ""
        text = redact(text)[:TEXT_CAP]
        if is_context(text):
            CTX.append(nid)
        an = r["_a"]
        u = ifo._utc_from(r)
        grp = [[SRCN.get(s, s), redact(t or ""), NEW.get(gid)] for gid, s, t in groups.get(r["event_group"], []) if gid != r["id"]][:8]
        shard.append({k: v for k, v in {"t": text, "r": redact(re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", r["ref"] or "")) or None, "d": r["duration_s"], "mi": r["minute"],
                      "u": u.isoformat() if u else None, "cr": r["credibility"], "st": r["strangeness"],
                      "h": [[HI[h["label"]], h["score"], wz(h["why"])] for h in an["hypotheses"]] or None, "w": wz(an["strange_why"]) or None,
                      "q": [wz(r["_q"]["rel_why"]), wz(r["_q"]["cred_why"])], "g": grp or None}.items() if v is not None})
        for t in set(tokens(text + " " + (r["location"] or "") + " " + (r["region"] or ""))):
            post[t].append(nid)
        if len(shard) == SHARD or i == N - 1:
            dump(os.path.join(tmp, "txt", f"{i // SHARD:04d}.json"), shard)
            shard = []
    sh = defaultdict(dict)
    for t, ids in post.items():
        sh[fnv(t) % IDX_SHARDS][t] = varint_b64(ids)
    for k in range(IDX_SHARDS):
        dump(os.path.join(tmp, "idx", f"{k:02d}.json"), sh.get(k, {}))
    log(f"{len(post):,} search terms")

    # ------------------------------------------------------------ 4. precomputed analyses (ids remapped)
    def remap(o):
        if isinstance(o, dict):
            return {k: (NEW.get(v) if k == "id" and isinstance(v, int) else remap(v)) for k, v in o.items()}
        if isinstance(o, list):
            return [remap(x) for x in o]
        return o
    log("Field guide, waves, correlations …")
    fg = analytics.fieldguide()
    fg = remap(fg)
    for k, e in fg.get("effects", {}).items():
        e["pts"] = [[NEW.get(p[0])] + list(p[1:]) for p in e["pts"] if NEW.get(p[0])]
    dump(os.path.join(tmp, "fieldguide.json"), fg)
    dump(os.path.join(tmp, "waves.json"), remap(analytics.waves({})))
    dump(os.path.join(tmp, "corr.json"), {"nuclear": analytics.nuclear_correlation({}), "sites": analytics.sites_correlation({}),
                                         "showers": analytics.shower_correlation({}), "starlink": analytics.starlink_effect({}),
                                         "holidays": analytics.holiday_effect({})})
    dump(os.path.join(tmp, "nuclear.json"), [dict(r) for r in db.q("SELECT year, month, day, lat, lon, country, name, yield_kt FROM nuclear_tests WHERE lat IS NOT NULL")])
    dump(os.path.join(tmp, "cases.json"), cases.all_cases())
    try:
        gov.init()
        gf = [dict(r) for r in db.q("SELECT agency, release, title, url, kind FROM gov_files WHERE url NOT LIKE 'local:%' ORDER BY agency, release, id")]
    except Exception:
        gf = []
    dump(os.path.join(tmp, "gov.json"), {"releases": gov.RELEASES, "files": gf})
    src_rows = [dict(r) for r in c.execute("SELECT key, name, status, rows, geocoded, last_run, url FROM sources ORDER BY rows DESC")]
    for s in src_rows:
        s["desc"] = refdata.SOURCE_INFO.get(s["key"], ("", ""))[1]
    dump(os.path.join(tmp, "sources.json"), src_rows)

    # ------------------------------------------------------------ 5. game rounds (built from the scored rows — fast)
    log("Game rounds …")
    import random
    POOL = ["Starlink satellite train", "Venus / bright planet or star", "Sky lantern", "Meteor / fireball", "Satellite / ISS pass",
            "Aircraft / helicopter", "Rocket launch / re-entry", "Balloon", "Drone", "Military flares", "Searchlight / laser on clouds"]
    HN = analytics.HYNEK_NAMES
    txt = lambda r: redact(r["desc"] or r["summary"] or "")
    ex_pool = [r for r in rows if r["explained"] >= 60 and r["ifo_top"] and not r["ifo_top"].startswith(("Catalog", "Hoax")) and len(txt(r)) > 70]
    un_pool = [r for r in rows if r["ifo_top"] is None and r["strange"] >= 55 and len(txt(r)) > 70]
    hy_pool = defaultdict(list)
    for r in rows:
        if r["hynek"] and 90 < len(txt(r)) < 1600:
            hy_pool[r["hynek"]].append(r)

    def rnd(r, answer, opts, accept, why):
        a_ = r["_a"]
        return {"accept": accept, "id": NEW[r["id"]], "year": r["year"], "month": r["month"], "day": r["day"], "hour": r["hour"],
                "location": r["location"], "shape": r["shape"], "src_name": SRCN.get(r["src"], r["src"]), "text": txt(r)[:900],
                "lat": r["lat"], "lon": r["lon"], "options": opts, "answer": answer, "why": why, "strange": a_["strange"],
                "explained": a_["explained"], "sky": bool(a_.get("sky")), "hynek": r["hynek"], "grade": r["_q"]["code"]}

    def round_(mode, seed):
        g = random.Random(seed)
        if mode == "hynek":
            h = g.choice(["NL", "DD", "CE1", "CE2", "CE3", "CE4", "RV", "CE2", "CE3"])
            r = g.choice(hy_pool[h])
            others = [k for k in HN if k != h]; g.shuffle(others)
            opts = [HN[k] for k in others[:3]] + [HN[h]]; g.shuffle(opts)
            return rnd(r, HN[h], opts, [HN[h]], [f"Hynek class {h}: {HN[h]}"] + r["_a"]["strange_why"][:3])
        r = g.choice(ex_pool if g.random() < 0.65 else un_pool)
        a_ = r["_a"]
        answer = a_["hypotheses"][0]["label"] if (a_["hypotheses"] and a_["explained"] >= 50) else "Still unexplained"
        opts = [answer] + (["Still unexplained"] if answer != "Still unexplained" else [])
        for h in a_["hypotheses"][1:3]:
            if h["label"] not in opts:
                opts.append(h["label"])
        pool = POOL[:]; g.shuffle(pool)
        for p_ in pool:
            if len(opts) >= 4:
                break
            if p_ not in opts:
                opts.append(p_)
        g.shuffle(opts)
        accept = [answer]
        if answer != "Still unexplained":
            accept += [h["label"] for h in a_["hypotheses"][1:] if h["score"] >= max(50, a_["explained"] - 15)]
            if answer in ("Sky lantern", "Fireworks / lanterns (holiday)"):
                accept += ["Sky lantern", "Fireworks / lanterns (holiday)"]
        why = (a_["hypotheses"][0]["why"] if a_["hypotheses"] else []) if answer != "Still unexplained" else a_["strange_why"]
        return rnd(r, answer, opts, accept, why)

    classic = [round_("mixed", 900000 + k) for k in range(1500)]
    hyn = [round_("hynek", 800000 + k) for k in range(800)]
    for k in range(0, len(classic), 100):
        dump(os.path.join(tmp, "game", f"classic_{k // 100:02d}.json"), classic[k:k + 100])
    for k in range(0, len(hyn), 100):
        dump(os.path.join(tmp, "game", f"hynek_{k // 100:02d}.json"), hyn[k:k + 100])
    daily = defaultdict(dict)
    d0 = date.today() - timedelta(days=2)
    for k in range(a.days):
        d = d0 + timedelta(days=k)
        base = int(d.strftime("%Y%m%d")) * 100
        daily[d.strftime("%Y-%m")][d.isoformat()] = [round_("mixed", base + j) for j in range(5)]
    for m, v in daily.items():
        dump(os.path.join(tmp, "game", f"daily_{m}.json"), v)
    game_meta = {"classic": (len(classic) + 99) // 100, "hynek": (len(hyn) + 99) // 100, "daily_from": d0.isoformat(), "days": a.days}

    # ------------------------------------------------------------ 6. tours (shared with narration)
    W = analytics.waves({})
    M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    CS = {x["slug"]: x for x in cases.all_cases()}
    TOURS = json.load(open(os.path.join(ROOT, "tools", "tours.json"), encoding="utf-8"))
    for t in TOURS:
        if t.get("waves"):
            seen, stops = set(), []
            for w in W["waves"]:
                key = (w.get("place"), w["y"])
                if key in seen:
                    continue
                seen.add(key)
                likely = w.get("likely")
                stops.append({"lat": w["lat"], "lon": w["lon"], "year": w["y"], "title": f"{w.get('place') or 'Unknown area'}, {M[w['m'] - 1]} {w['y']}",
                              "status": ("Likely " + likely) if likely else ("Mostly unexplained" if w["unexplained"] >= 60 else "Mixed"),
                              "text": f"{w['obs']} reports in one month where about {w['exp']} would be normal — {w['x']} times the usual rate. Most described {' and '.join(w['shapes'])}"
                                      + (f", and ZETA's engine points to {likely.lower()}." if likely else f", and {w['unexplained']} percent remain unexplained."),
                              "wave": {"y": w["y"], "lat": w["lat"], "lon": w["lon"]}})
                if len(stops) >= 9:
                    break
            t["stops"] = stops
        else:
            t["stops"] = [{"lat": CS[s]["lat"], "lon": CS[s]["lon"], "year": CS[s]["year"], "title": CS[s]["title"], "status": CS[s]["status"],
                           "text": CS[s]["summary"], "slug": s} for s in t["cases"] if s in CS]
    dump(os.path.join(tmp, "tours.json"), TOURS)
    DEMO = json.load(open(os.path.join(ROOT, "tools", "demo.json"), encoding="utf-8"))
    dump(os.path.join(tmp, "demo.json"), DEMO)

    # ------------------------------------------------------------ 7. geocoder shards + reference tables
    log("Geocoder …")
    from zeta.normalize import _norm, SHAPE_RULES, WITNESS_RULES, FLAG_RULES
    gaz = defaultdict(list); acc = {}; aacc = {}
    import csv
    with open(os.path.join(a.zeta, "zeta", "gazetteer.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                la, lo = round(float(r["lat"]), 4), round(float(r["lon"]), 4)
            except ValueError:
                continue
            k = _norm(r["name"])
            if not k:
                continue
            ch = k[0] if k[0].isalpha() else "0"
            gaz[ch].append([r["name"], la, lo, r["admin1"], r["cc"]])
            x = acc.setdefault(r["cc"], [0, 0, 0]); x[0] += la; x[1] += lo; x[2] += 1
            y = aacc.setdefault(r["cc"] + "|" + _norm(r["admin1"]), [0, 0, 0]); y[0] += la; y[1] += lo; y[2] += 1
    for ch, v in gaz.items():
        dump(os.path.join(tmp, "geo", f"{ch}.json"), v)
    cent = {k: [round(v[0] / v[2], 3), round(v[1] / v[2], 3)] for k, v in acc.items()}
    cent.update({"US": [39.5, -98.35], "CA": [56.1, -106.3], "RU": [61.5, 90.0], "AU": [-25.3, 133.8], "BR": [-10.3, -53.2],
                 "CN": [35.9, 104.2], "FR": [46.6, 2.4], "GB": [54.0, -2.5], "NZ": [-41.5, 172.8]})
    dump(os.path.join(tmp, "geo", "index.json"), {"country": cent, "admin": {k: [round(v[0] / v[2], 3), round(v[1] / v[2], 3)] for k, v in aacc.items()}})

    meta = {
        "version": VERSION, "built": datetime.now().isoformat(timespec="minutes"), "n": N, "context_ids": CTX,
        "all_rows": c.execute("SELECT COUNT(*) FROM reports").fetchone()[0],
        "layout": layout, "dict": D, "wit": WIT, "flags": FLG, "shard": SHARD, "idx_shards": IDX_SHARDS, "stop": sorted(STOP),
        "game": game_meta, "why": WHY, "hyp": HL, "hynek_names": analytics.HYNEK_NAMES,
        "rel_desc": qualify.REL_DESC, "cred_desc": {str(k): v for k, v in qualify.CRED_DESC.items()},
        "ref": {"flaps": refdata.FLAPS, "sites": refdata.STRATEGIC_SITES, "launch": refdata.LAUNCH_SITES, "countries": refdata.COUNTRIES,
                "showers": refdata.METEOR_SHOWERS, "sources": SRCN, "source_desc": {k: v[1] for k, v in refdata.SOURCE_INFO.items()},
                "us_states": refdata.US_STATES, "us_pop": refdata.US_STATE_POP_K, "us_by_name": refdata.US_STATE_BY_NAME,
                "ca": refdata.CA_PROVINCES, "country_by_name": refdata.COUNTRY_BY_NAME},
        "rules": {"ifo": {k: v.pattern for k, v in ifo.RX.items()}, "shape": SHAPE_RULES, "witness": WITNESS_RULES, "flags": FLAG_RULES},
    }
    dump(os.path.join(tmp, "meta.json"), meta)

    # swap in atomically
    old = DATA + ".old"
    shutil.rmtree(old, ignore_errors=True)
    if os.path.isdir(DATA):
        os.rename(DATA, old)
    os.rename(tmp, DATA)
    shutil.rmtree(old, ignore_errors=True)
    size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(DATA) for f in fs)
    log(f"Data written: {size / 1e6:.1f} MB in {DATA}")

    # ------------------------------------------------------------ 8. narration (optional)
    if not a.no_audio:
        narrate(TOURS, [v for v in a.voices.split(",") if v], os.path.join(a.out, "audio"), DEMO)


VOICE_LABELS = {"en-US-AndrewNeural": "Andrew — warm documentary (US)", "en-US-AvaNeural": "Ava — clear, calm (US)",
                "en-GB-RyanNeural": "Ryan — British narrator", "en-GB-SoniaNeural": "Sonia — British, crisp",
                "en-US-BrianNeural": "Brian — conversational (US)", "en-US-EmmaNeural": "Emma — bright (US)",
                "en-US-GuyNeural": "Guy — news anchor (US)", "en-US-JennyNeural": "Jenny — friendly (US)",
                "en-AU-WilliamNeural": "William — Australian", "en-US-ChristopherNeural": "Christopher — deep, authoritative (US)"}


# Chronologies carry historical context lines (bomb tests, launches, treaties, project histories) that are not
# sightings. They keep their ids but the site drops them from lists, counts, maps and timelines.
CTX_RX = re.compile(r"\b(a-?bomb|atom(ic)? bomb|atomic bombs|h-?bomb|plutonium bomb|thermonuclear tests?|nuclear (weapon |device )?tests?|atomic tests?|nuclear accident|bomb tests?|nuclear stockpile|maud committee|s-1 section|test ban treaty|nuclear shot|nuclear reactor)\b", re.I)
UFO_RX = re.compile(r"\b(ufos?|saucers?|discs?|disks?|objects?|lights?|crafts?|unidentified|orbs?|spheres?|ovoids?|cigars?|fireballs?|seen|sees|saw|observ\w*|witness\w*|hover\w*|radar|blips?|clouds?|beings?|entit\w+|humanoids?|telepath\w*|landing|fibers|shapes?|sky)\b", re.I)


def is_context(text):
    t = (text or "").split("NUFORC Note")[0]
    return bool(CTX_RX.search(t)) and not UFO_RX.search(t)


def narrate(tours, voices, outdir, demo=()):
    try:
        import edge_tts
    except ImportError:
        log("edge-tts not installed — skipping narration (pip install edge-tts). The site falls back to the browser voice.")
        return
    man_path = os.path.join(outdir, "manifest.json")
    man = json.load(open(man_path)) if os.path.exists(man_path) else {"voices": [], "clips": {}}
    clips = {"sample": "Welcome to ZETA. Something is out there — let's find out what."}
    for d in demo:
        clips[f"demo-{d['id']}"] = d["text"]
    for t in tours:
        clips[f"{t['key']}-intro"] = t["intro"]
        for i, s in enumerate(t["stops"]):
            clips[f"{t['key']}-{i:02d}"] = f"{s['title']}, {s['year']}. {s['text']}"

    async def one(voice, key, text):
        h = hashlib.sha1(f"{voice}|{text}".encode()).hexdigest()[:12]
        fn = f"{key}-{h}.mp3"
        path = os.path.join(outdir, voice, fn)
        if not os.path.exists(path) or os.path.getsize(path) < 2000:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            await edge_tts.Communicate(text, voice, rate="-4%").save(path)
            if os.path.getsize(path) < 2000:          # service unreachable → empty file
                os.remove(path)
                raise RuntimeError("no audio returned (is speech.platform.bing.com reachable?)")
        return key, f"{voice}/{fn}"

    async def run():
        for v in voices:
            log(f"Narration: {v} ({len(clips)} clips) …")
            got, sem = {}, asyncio.Semaphore(4)
            async def job(k, t):
                async with sem:
                    for attempt in range(3):
                        try:
                            kk, p = await one(v, k, t); got[kk] = p; return
                        except Exception as e:
                            err = e; await asyncio.sleep(1.5 * (attempt + 1))
                    log(f"  skipped {k}: {err}")
            await asyncio.gather(*(job(k, t) for k, t in clips.items()))
            man["clips"][v] = got
            if v not in [x[0] for x in man["voices"]]:
                man["voices"].append([v, VOICE_LABELS.get(v, v)])
            keep = set(got.values())     # tidy stale files for this voice
            for f in (os.listdir(os.path.join(outdir, v)) if os.path.isdir(os.path.join(outdir, v)) and got else []):
                if f"{v}/{f}" not in keep:
                    os.remove(os.path.join(outdir, v, f))
    asyncio.run(run())
    man["clips"] = {k: v for k, v in man["clips"].items() if v}
    man["voices"] = [x for x in man["voices"] if x[0] in man["clips"]]
    dump(man_path, man)
    log("Narration done.")


if __name__ == "__main__":
    main()
