# DESIGN
Next.js single page + /api/generate. Warm Christmas, not kitsch: deep green, cream, red accent, big type, gift-card results. Impeccable UI.
Audience: phone scrollers from shorts/WhatsApp — one screen form, instant result, share first.
AI prompt: structured JSON 3 picks, budget-aware, no invented brands/prices as facts. Validate JSON, retry once, fallback curated.
Deploy personal Vercel, repo pintu544/giftsleuth description/homepage/topics. Analytics privacy-light counters.

## Local build contract

BUILD-BRIEF.md governs this implementation. Netlify serves the static export and three Lambda-style functions. Deployment and repository setup are handled separately.

The phone layout starts with a compact evergreen header and a single cream gift form. Following the recipient-first ordering of Etsy Gift Mode, the two leading questions are relationship and interests. An adjacent hero opens up on desktop. Gloock and Instrument Serif give the dark green panel the feel of a printed Christmas card, with DM Sans for controls and descriptions. Red marks the main action and gold highlights the seasonal heading and ribbon. The result state brings sharing and regeneration above the shortlist.

The generation endpoint accepts a capped JSON POST and returns three sanitized picks with estimated prices. The tracking endpoint accepts a session or share POST. Bearer-protected stats aggregate UTC dates and event types from immutable Blobs keys. Query-encoded share cards carry only the three picks and currency and reconstruct the store links on open. See [research.md](research.md) for source notes.
