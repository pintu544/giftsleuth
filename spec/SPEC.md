# GiftSleuth — SPEC
Merry Shipmas online. Verified 12 Dec 03:25 IST: official merryshipmas.com says app opens Sat 12 Dec 03:00 UTC = 08:30 IST, sprint to 20 Dec 07:59 UTC = 13:29 IST. Luma listing shows 10:00 PT start (23:30 IST) — conflict; use official site 08:30 IST, confirm challenges in app before code. No code before open.

## Problem
Choosing a Christmas gift under budget is slow; generic lists ignore the person.
## User
Anyone buying for friend/partner/family, mobile-first, no login.
## Core flow (<30s)
Likes/dislikes + relationship + budget INR/USD → 3 picks, each: name, why it fits, price band, buy-search link, risk note. Regenerate, share card/link.
## Must
- AI picks via best authorised model server-side (OpenAI credits if claimed, else Nebius Token Factory balance), no key client-side.
- Honest: price bands labelled estimates, search links not affiliate claims, no fake stock.
- Rate limit, input caps, graceful AI failure fallback (curated picks by category).
- Analytics: sessions, generations, shares — real users only, daily log.
- Shareable OG card, copy link, WhatsApp/X share.
## Won't
Login, payments, scraping stores, accounts, Secret Santa groups.
## Win proof
Live day one, 1 short + posts (the maintainer confirms), target 50+ real sessions, 10 shares before 19 Dec; submit 19 Dec evening IST.
## Acceptance
Mobile+desktop, generation <10s, fallback works offline-key, share card renders, counts visible to the maintainer only.
