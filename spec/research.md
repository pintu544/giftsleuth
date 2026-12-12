# Build research

Checked during implementation in December 2026.

- Next.js supports `output: 'export'` for a static App Router page. Browser-only state can hydrate in a client component. [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports)
- Netlify accepts Lambda-style modules and discovers top-level `.mjs` files as functions. Shared modules sit outside that directory. [Lambda compatibility](https://docs.netlify.com/build/functions/lambda-compatibility/) · [Netlify function finder](https://github.com/netlify/build/blob/main/packages/zip-it-and-ship-it/src/runtimes/node/finder.ts)
- The installed Blobs SDK exposes `connectLambda` and cursor iteration through `store.list({ prefix, paginate: true })`. [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)
- Token Factory serves OpenAI-compatible chat completions under `/v1`. [Nebius Token Factory integration](https://dev.nebius.com/cookbook/beam-reflection-token-factory) · [Model card](https://nebius.com/models/deepseek-ai/DeepSeek-V4.1-Flash-1017)
- Etsy Gift Mode organizes its phone experience around the recipient and their interests. GiftSleuth puts those two inputs first and keeps the shortlist compact for people arriving from chat. [Etsy's Gift Mode product screens](https://investors.etsy.com/_assets/_26c2d80389ac544a22b5b6df2ca78050/etsy/db/938/9481/presentation/For-IR-Website-Q3-2024-Earnings-Presentation.pdf#page=11)
