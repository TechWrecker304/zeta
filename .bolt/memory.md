# Project memory

## Product intent & audience

- ZETA is a static, dark-themed "observatory"-style site; no npm/build/backend by design.
- Includes an AI analyst feature that is bring-your-own-key, running entirely in the visitor's browser (`site/js/ai.js`) — never put keys in code.
- Owner is not deeply familiar with static-vs-package tooling (was confused by npm errors); explain issues in plain terms.

## Brand personality & voice

- "Observatory" aesthetic; boot screen with "ACQUIRING THE SKY" before loading the Command page (the landing experience).
- Tone in past replies: reassuring, direct, explains root cause then gives concrete next steps.

## Visual design & UX direction

- Dark theme; colors and typography come from CSS variables at the top of `site/css/app.css` — reuse those variables for any new styling.
- Mobile-first concerns: verify changes at ~390 px; phone rules in `site/css/mobile.css`.
- Interaction pattern: elements use `data-act` / `data-href` attributes handled centrally in `site/js/web.js`, plus addEventListener — no inline scripts/handlers (CSP blocks them).
- Pages register via `Z.page(id, {...})` in `site/js/p_*.js`; browser-side data calls via `Z.api("/api/...")` handled by `site/js/api.js`.

## Decisions, constraints & rationale

- Deploys to Netlify from `site/` with no build step; publish flow was identified as the missing step when "site not showing up" (no deployment had been published yet — live URL unset).
- `netlify.toml` CSP blocks inline scripts; new external API hosts must be added to `connect-src`.
- No CDN loads — vendored libraries go in `site/vendor/`.
- `site/data/` and `site/audio/` are large generated artifacts (built by owner via `tools/build_data.py`); treat as read-only/never regenerate.

## Open questions & assumptions

- Assumed deployment config in Netlify settings is already correct; unconfirmed whether the site loads correctly post-publish at runtime.
- If blank screen after publishing, runtime failure diagnosis is still pending.