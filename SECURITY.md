# Security

ZETA's web edition is a static site with no server-side code, no database and no user accounts.

**Hardening in this repo**
- `netlify.toml` sets a strict Content-Security-Policy (`script-src 'self'`, no inline scripts or event handlers, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'none'`), HSTS, `nosniff`, `X-Frame-Options: DENY`, a tight `Permissions-Policy` and `Cross-Origin-Opener-Policy`.
- `connect-src` allows only: this site, `api.anthropic.com` and `api.openai.com` (optional AI, bring your own key), `api.open-meteo.com` / `archive-api.open-meteo.com`, `ll.thespacedevs.com`, `celestrak.org`.
- All third-party libraries are vendored in `site/vendor` (no CDNs at runtime).
- All report text is HTML-escaped before rendering; external links use `rel="noopener noreferrer"`; links to government files are restricted to `https:`.
- Build-time privacy pass redacts emails and phone numbers from report narratives.
- The optional Anthropic or OpenAI key is validated, kept in `sessionStorage` (or `localStorage` only if the visitor ticks "remember"), and sent only to that provider's API (`api.anthropic.com` or `api.openai.com`). Each provider's key is stored separately. A daily call cap protects the visitor's bill.

**Reporting a problem:** open a GitHub issue marked `security`, or email the maintainer listed on neatlabs.ai.
