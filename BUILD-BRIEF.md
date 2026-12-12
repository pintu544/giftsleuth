# GiftSleuth — Codex build brief (12 Dec 2026)

Read spec/SPEC.md, spec/DESIGN.md, spec/TASKS.md first. Build the complete app in this directory. Do not deploy, do not create a GitHub repo, do not read any .env or token files, do not commit secrets. The orchestrator handles deploy/env/repo.

## Stack (fixed)
- Next.js (current stable) + React + TypeScript, static export (`output: 'export'`), single page. No Tailwind — hand-written CSS in app/globals.css for a distinctive look. No extra UI libraries.
- Netlify Functions (Lambda-style `export const handler = async (event) => ...`, .mjs, bundled with esbuild at deploy time by orchestrator): `netlify/functions/generate.mjs`, `track.mjs`, `stats.mjs`. Shared code in `netlify/functions/_lib.mjs` (esbuild bundles it; underscore files are not deployed as functions — verify naming is safe, otherwise inline shared code).
- `netlify.toml`: publish `out`, redirects /api/generate, /api/track, /api/stats to the functions (status 200), security headers (X-Content-Type-Options, Referrer-Policy, X-Frame-Options DENY or frame-ancestors).
- Deps: next, react, react-dom, @netlify/blobs; devDeps: typescript, @types/react, @types/node, esbuild.

## Product
Mobile-first, no login. One screen: who it's for (relationship select: partner/friend/family/colleague/other), likes (text), dislikes (optional text), budget amount + currency INR/USD toggle, occasion fixed Christmas. Submit → 3 gift picks, each: name, why it fits, estimated price band (labelled estimate), buy-search link, risk note. Regenerate button. Share: copy link, WhatsApp, X. Share link encodes picks in `?s=` (base64url JSON, capped); opening it shows the shared picks as a gift card + "Make your own" CTA. OG meta + public/og.svg (orchestrator may add PNG). Honest copy: price bands are estimates, links are searches not affiliate/stock claims.

## generate function
- POST only, JSON body caps: likes ≤200 chars, dislikes ≤200, relationship enum, budget number 1..1,000,000, currency INR|USD. 400 on invalid.
- Rate limit: in-memory per-IP (x-nf-client-connection-ip / x-forwarded-for), 10 generations / 10 min → 429 with friendly message. Note in code it's best-effort per instance.
- AI: Nebius Token Factory OpenAI-compatible: POST https://api.tokenfactory.nebius.com/v1/chat/completions, Authorization Bearer process.env.NEBIUS_API_KEY, model process.env.NEBIUS_MODEL || 'deepseek-ai/DeepSeek-V4.1-Flash-1017-fast', temperature 0.8, max_tokens 700, timeout ~8s (AbortController). Prompt: structured JSON only {"picks":[{name,why,priceBand,risk} x3]}, budget-aware, generic product types (no invented brands/models), priceBand within budget in chosen currency, respect dislikes, varied categories, why ≤25 words, risk ≤15 words.
- Validate parsed JSON strictly (3 picks, string fields, length caps, strip any URLs). Retry once on invalid/failed AI call. Then curated fallback: category pools keyed by keywords in likes (coffee, book/reading, music, fitness, cooking/food, tech/gadget, art, travel, gaming, skincare/beauty, plants/garden, default), price bands scaled to budget+currency. Response {picks:[{name,why,priceBand,risk,searchUrl}], source:'ai'|'fallback'}.
- searchUrl built server-side: INR → https://www.amazon.in/s?k=<encoded name>, USD → https://www.amazon.com/s?k=<encoded name>. Label in UI "Search to buy".
- Analytics: after a successful generation, write one Blobs event key (see below) type=generation, unless test mode (header x-giftsleuth-test: 1 or body.test===true). Never let analytics failure fail the response.

## Analytics (Netlify Blobs, event-per-key, no read-modify-write)
- @netlify/blobs: `connectLambda(event)` then `getStore('giftsleuth-events')`.
- Event key: `events/<YYYY-MM-DD>/<type>/<uuid>` value JSON {type, ts}. Types: session, generation, share.
- track.mjs: POST {type: session|share, test?} → writes event unless test. Validate type enum. Rate-limit lightly per IP.
- stats.mjs: GET, requires Authorization: Bearer process.env.STATS_TOKEN (401 otherwise, also 401 if env unset). Lists keys with prefix events/ (paginate with cursor), aggregates counts by date and type, returns JSON {total:{...}, byDate:{...}}. Cap listing iterations defensively.
- UI: on first load per browser session (sessionStorage flag) POST /api/track session; share buttons POST share. If URL has ?test=1, set sessionStorage test flag and send test:true / header on generate; do not count. Tracking failures are silent.

## UI / design (Impeccable bar)
Warm Christmas, not kitsch: deep green (#0e3b2e-ish), cream, red accent, big confident type, gift-card results. One-screen form on mobile, instant-feeling result, share first. No purple/blue gradients, no generic AI-slop cards, no emoji as UI icons (use inline SVG/CSS marks; a small tree/gift SVG motif is fine). Accessible: labels, focus states, aria-live for results/status, sufficient contrast, tap targets ≥44px, works 360px and desktop. Loading state with honest progress copy; error state with retry; fallback source shown subtly ("Curated picks — AI is taking a breather") only when source=fallback. Example chips to fill likes quickly (coffee, books, music...). Footer: honest estimates note + "Built for Merry Shipmas".

## Tests & verification (run them)
- `npm run build` must pass (static export to out/).
- Unit tests with node:test for pure logic you extract (validation, fallback selection, JSON parsing/validation, share encode/decode if shared): `npm test`. Keep logic importable without Netlify runtime (guard blobs usage).
- Local smoke: run the generate handler directly in node with a fake event and no API key → must return fallback picks (proves offline-key fallback). Include as a test or script and run it.
- README.md: what it is, stack, env vars (NEBIUS_API_KEY, NEBIUS_MODEL optional, STATS_TOKEN), local dev, deploy notes (Netlify static + functions), analytics/stats usage, honest limitations (rate limit best-effort, price estimates).
- .gitignore: node_modules, .next, out, .env* (except .env.example), .netlify. Add .env.example with names only.

## Done means
Build + tests pass, file list + commands run reported in your final message. Keep it lean — one evening hackathon scope, no login/payments/scraping.
