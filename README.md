# ZETA — UFO & UAP Observatory (web edition)

**Every sighting. One sky.** A free, open observatory of 136,000+ UFO/UAP reports from every major open catalog, fused, geocoded,
tested against the boring explanations first (Starlink, Venus, sky lanterns, meteors, rocket launches, aircraft, balloons, flares),
and graded for how much weight each report can bear.

Built by [NEATLABS™](https://neatlabs.ai). Runs entirely in your browser — no server, no account, no trackers.

## What's inside
- **Command** — 3D globe of report density and strangeness, the great waves through time, and the qualification matrix
- **Globe** & **Map** — time-lapse of eight decades of sightings, heat, clusters, area analysis anywhere on Earth
- **Explorer** — full-text search across every report, with filters for era, verdict, shape, Hynek class, source, country, witness type and grade
- **Report dossiers** — ranked conventional explanations, the computed sky at that minute, same-night corroboration, context (bases, launches, nuclear tests, meteor showers), and an Admiralty-style grade
- **Field Guide** — 3D specimen drawer of 22 reported craft types, the reported cast of beings, Hynek's scale, behaviors, the five observables, an effects atlas and crash legends
- **3D Witness View** — stand where the witness stood: the real sky for that minute with the object rebuilt and animated
- **What did I just see?** — live check of a fresh sighting against planets, satellites, Starlink trains, launches and the weather
- **Case Files** (51 landmark incidents), **Sky Check**, **Patterns Lab**, **Correlations** (nuclear tests, strategic sites, holidays, meteor showers, Starlink, flap radar), **Disclosure 2026**
- **Play** — IFO or UFO? (daily challenge, Hynek classifier, ranks, collectible cards), narrated **documentary tours**, and a hands-free **auto demo** (`#/demo/auto`, or `#/demo/loop` for a kiosk)
- **AI analyst** — optional, bring your own Anthropic (Claude) or OpenAI (GPT) key; it stays in your browser

## The scores
| Score | Meaning |
|---|---|
| **Explained** (0–100) | How strongly a report matches a conventional cause — transparent rules plus a real ephemeris check |
| **Strangeness** (0–100) | Radar, trained or multiple witnesses, traces, EM effects, close range, landings, entities, extreme maneuvers |
| **Signal** | strangeness × (1 − explained): strange *and* not explained by the usual suspects — a triage score, not a verdict |
| **Grade** A1–F6 | Admiralty-style: source reliability **A–F** (catalog curation, witness type, instruments) × information credibility **1–6** (independent similar reports nearby that night, other catalogs, radar, multiple witnesses). Kept separate from signal on purpose: strange ≠ credible |

## Deploy (Netlify, no build step)
1. Push this repo to GitHub.
2. Netlify → **Add new site → Import an existing project** → pick the repo. Netlify reads `netlify.toml`: publish directory `site`, no build command.
3. Optional: add a custom domain (e.g. `zeta.neatlabs.ai`).

Working in **Bolt**: import the repo, keep it static. `.bolt/prompt` tells Bolt the rules and `.bolt/ignore` keeps the large generated data out of its context.

## Refreshing the data (on the computer that runs desktop ZETA)
The site's data is a snapshot built from your local desktop ZETA install (v1.2.0+). One command rebuilds it, records the neural narration, commits and pushes:

```
tools\refresh.bat
```
(or `python tools/build_data.py --zeta C:\NEATLABS\ZETA` and commit `site/data` + `site/audio` yourself). Netlify redeploys on push.

## Security & privacy
- Static files only; strict Content-Security-Policy, no inline scripts, all libraries self-hosted in `site/vendor`.
- No cookies, analytics or third-party trackers. Watchlist, scores and settings live in the visitor's browser (erasable in Settings).
- Report text is redacted for emails and phone numbers at build time.
- The optional AI key is kept in the visitor's browser (session-only by default) and sent only to that provider (`api.anthropic.com` or `api.openai.com`).
- Outside services the browser may contact: map tiles (Esri, OpenStreetMap) and, only when a live check is run, Open-Meteo, The Space Devs and CelesTrak.
See [SECURITY.md](SECURITY.md).

## Data & credits
See [CREDITS.md](CREDITS.md). Witness reports are self-reported and unverified; catalogs differ in quality.

## About NEATLABS™

ZETA is a [NEATLABS™](https://neatlabs.ai) build. NEATLABS designs and ships applied AI and security platforms — intelligence, OSINT, cyber and AI tools for analysts, investigators and federal teams — and open-sources what it can.

- 🌐 [neatlabs.ai](https://neatlabs.ai) · 📅 [Book a call](https://calendly.com/security360llc) · 💼 [LinkedIn](https://www.linkedin.com/company/neatlabs-ai) · 🧰 [More open-source tools](https://github.com/neatlabs-ai)
- Free from NEATLABS: [INTELCAST](https://intelcast.neatlabs.ai) (live OSINT board) · [NIGHTWATCH](https://neatlabs.ai/nightwatch) (daily intel & threat brief)

## License
Code: MIT. Data: under the terms of each source (see CREDITS.md).
