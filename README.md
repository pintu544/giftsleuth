# GiftSleuth

GiftSleuth suggests three Christmas gifts based on the recipient, their interests and dislikes, and a budget in INR or USD. Each idea includes a reason, a price estimate, a detail to check, and an Amazon search. Share a shortlist by copying its link or opening the WhatsApp or X share composer.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm install
npm test
npm run build
npm run preview
```

Open [localhost:3000](http://127.0.0.1:3000). The preview serves the Next.js static export and runs the same three Lambda-style handlers used on Netlify. With no provider keys configured, it uses the curated catalog. Open [test mode](http://127.0.0.1:3000/?test=1) to skip analytics for the browser tab session. Use `npm run dev` to edit the Next.js UI with hot reload. The function routes require the preview server or Netlify's local tooling.

The UI uses React, TypeScript, and handwritten CSS. Node's test runner covers input validation, curated and AI response handling, share links, rate limits, and analytics logic.

## Environment variables

Set these in the environment of the functions. For local preview, export them in the shell before starting the server.

Generation tries OpenAI, Nebius, FastRouter, then OpenRouter once each when their keys are set. The chain has a shared nine-second deadline and uses the curated catalog if no provider returns valid picks. A successful AI response includes `source: 'ai'` and a lowercase `provider` name. Curated picks use `source: 'fallback'`.

| Name | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Server-side OpenAI key. |
| `OPENAI_MODEL` | Optional OpenAI model override. Defaults to `gpt-5.6-sol`. |
| `NEBIUS_API_KEY` | Server-side Nebius Token Factory key. |
| `NEBIUS_MODEL` | Optional Token Factory model override. Defaults to `moonshotai/Kimi-K3.1-Pro`. |
| `FASTROUTER_API_KEY` | Server-side FastRouter key. |
| `FASTROUTER_MODEL` | Optional FastRouter model override. Defaults to `openai/gpt-5.2`. |
| `FASTROUTER_BASE_URL` | Optional FastRouter base URL. Defaults to `https://go.fastrouter.ai/api/v1`. |
| `OPENROUTER_API_KEY` | Server-side OpenRouter key. |
| `OPENROUTER_MODEL` | Optional OpenRouter model override. Defaults to `openai/gpt-5.2`. |
| `STATS_TOKEN` | Private bearer credential for `/api/stats`. The endpoint rejects all requests while this variable is unset. |

## Live deployment (Azure)

Live at https://giftsleuth-pintu.azurewebsites.net (Azure App Service, Node 22, startup `node scripts/preview.mjs`). The preview server is the production server: it serves the static export in `out/` and dispatches `/api/*` to the same handlers. Set `GIFTSLEUTH_EVENTS_FILE` to a persistent path (e.g. `/home/data/events.jsonl`) for file-backed analytics; without it, handlers use Netlify Blobs. Build with `URL=https://giftsleuth-pintu.azurewebsites.net npm run build` so the OG image URL is absolute (`public/og.png`, 1200×630).

## Netlify (alternative)

Build with `npm run build` and publish `out/`. The `netlify.toml` settings map `/api/generate`, `/api/track`, and `/api/stats` to the three esbuild-bundled functions. The shared modules live outside the function discovery directory. Set Netlify's runtime to Node.js 22.12 or newer.

## Analytics

Analytics stores one UTC-dated event per session, generation, or share action — append-only JSONL on Azure (`GIFTSLEUTH_EVENTS_FILE`), Netlify Blobs keys on Netlify. Each value contains the type and timestamp. The app counts a share when a link is copied or an external share composer opens. It does not know whether the message was sent. The Blobs store lives on the Netlify site.

```sh
curl --header "Authorization: Bearer ${STATS_TOKEN}" https://giftsleuth-pintu.azurewebsites.net/api/stats
```

Stats return `total` and `byDate` counts. If the listing reaches its 100-page cap, the response includes `X-GiftSleuth-Stats-Capped: 1`. Automated API checks can send `x-giftsleuth-test: 1` or set `test: true` in the body.

## Limits

- Rate limits are best-effort per function instance. Session counts use browser session storage.
- Prices are estimates and can vary by seller and location. Buy links open Amazon searches and carry no affiliate IDs.
- Gift links contain the pick text and anyone with the URL can read it. Each AI provider attempted during generation receives the supplied gift preferences.
- The fallback uses keyword matching. If the remaining catalog cannot supply three picks within the budget and avoid list, the finder asks the user to revise those details.
