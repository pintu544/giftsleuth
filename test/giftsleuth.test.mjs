import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkedPicks, decodeShare, encodeShare } from '../lib/picks.mjs';
import { rateLimit } from '../netlify/_lib.mjs';
import { curatedPicks } from '../netlify/catalog.mjs';
import { handler as generate, parseAIResponse, validateInput } from '../netlify/functions/generate.mjs';
import { handler as track } from '../netlify/functions/track.mjs';
import { countEvents, handler as stats } from '../netlify/functions/stats.mjs';

const input = { relationship: 'friend', likes: 'coffee, books and music', dislikes: '', budget: 1000, currency: 'INR' };
const firstPick = { name: 'Pour-over dripper', why: 'Helps make a good cup of coffee.', priceBand: '₹300–₹600', risk: 'Check filter size.' };
const aiPicks = [firstPick, { ...firstPick, name: 'Soft book sleeve' }, { ...firstPick, name: 'Concert earplugs' }];
const request = (body, ip = '127.0.0.1', extra = {}) => ({
  httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': ip }, body: JSON.stringify(body), ...extra,
});
const providerKeys = {
  OPENAI_API_KEY: 'local-openai',
  NEBIUS_API_KEY: 'local-nebius',
  FASTROUTER_API_KEY: 'local-fastrouter',
  OPENROUTER_API_KEY: 'local-openrouter',
};

function setProviderEnv(t, overrides = {}) {
  for (const name of [
    ...Object.keys(providerKeys), 'OPENAI_MODEL', 'NEBIUS_MODEL', 'FASTROUTER_MODEL',
    'FASTROUTER_BASE_URL', 'OPENROUTER_MODEL',
  ]) {
    const previous = process.env[name];
    if (overrides[name] === undefined) delete process.env[name];
    else process.env[name] = overrides[name];
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
}

function chatResponse(content = JSON.stringify({ picks: aiPicks })) {
  return Response.json({ choices: [{ message: { content } }] });
}

test('validates caps, trimmed likes, enums and budget type/range', () => {
  assert.deepEqual(validateInput({ ...input, likes: ' coffee ' }), { ...input, likes: 'coffee' });
  for (const patch of [
    { likes: ' ' }, { likes: 'a'.repeat(201) }, { dislikes: 'a'.repeat(201) },
    { dislikes: 1 }, { budget: 0 }, { budget: 1_000_001 }, { budget: '20' },
    { budget: Infinity }, { currency: 'GBP' }, { relationship: 'pet' },
  ]) assert.equal(validateInput({ ...input, ...patch }), null);
  assert.equal(validateInput(null), null);
  assert.equal(validateInput({ ...input, budget: 1 }).budget, 1);
  assert.equal(validateInput({ ...input, budget: 1_000_000 }).budget, 1_000_000);
});

test('curated picks prefer relevant, distinct gifts and avoid recognized dislikes', () => {
  const picks = curatedPicks(input, () => .99);
  assert.equal(picks.length, 3);
  assert.match(picks[0].name, /coffee/i);
  assert.match(picks[1].why, /read/i);
  assert.match(picks[2].why, /song/i);
  const safe = curatedPicks({ ...input, dislikes: 'coffee and books' }, () => .99);
  assert.ok(safe.every(({ name, why }) => !/\b(coffee|books?|reading)\b/i.test(`${name} ${why}`)));
  assert.equal(new Set(safe.map(({ name }) => name)).size, 3);
  assert.notDeepEqual(curatedPicks(input, () => 0), picks);
});

test('curated picks stay relevant for a single interest and recognize records as music', () => {
  const coffeeOnly = curatedPicks({ ...input, likes: 'coffee', budget: 1500 }, () => .99);
  assert.ok(coffeeOnly.every(({ name, why }) => /coffee/i.test(`${name} ${why}`)));
  // The form placeholder example: "Good coffee and old records".
  const placeholder = curatedPicks({ ...input, likes: 'Good coffee and old records', budget: 1500 }, () => .99);
  assert.ok(placeholder.every(({ name }) => !/lint brush|tote|sleep mask/i.test(name)));
  assert.match(placeholder[1].why, /song|music|concert/i);
});

test('both currencies get usable fallback bands below even very small budgets', () => {
  for (const currency of ['INR', 'USD']) {
    for (const budget of [1, 20.25, 1000, 1_000_000]) {
      const picks = curatedPicks({ ...input, currency, budget });
      assert.deepEqual(checkedPicks(picks, currency, budget), picks);
      const domain = currency === 'INR' ? 'www.amazon.in' : 'www.amazon.com';
      for (const pick of picks) {
        const url = new URL(pick.searchUrl);
        assert.equal(url.hostname, domain);
        assert.equal(url.searchParams.get('k'), pick.name);
      }
    }
  }
});

test('parses strictly, normalizes price ranges and strips model-supplied URLs', () => {
  const data = { picks: [{ ...firstPick, why: 'Fits their morning routine. example.xyz/item' }, ...aiPicks.slice(1)] };
  const result = parseAIResponse(`\`\`\`json\n${JSON.stringify(data)}\n\`\`\``, input);
  assert.equal(result[0].why, 'Fits their morning routine.');
  assert.equal(result[0].priceBand, '₹300–₹600');
  assert.equal(result[0].searchUrl, 'https://www.amazon.in/s?k=Pour-over%20dripper');
  for (const patch of [
    { priceBand: '₹800–₹1,200' }, { priceBand: '$5–$9' }, { priceBand: '₹600–₹300' },
    { priceBand: 'about ₹800' }, { why: 'x '.repeat(26) }, { risk: 'x '.repeat(16) },
    { name: 'x'.repeat(65) }, { name: 'www.example.com' }, { searchUrl: 'https://example.com' },
  ]) assert.equal(parseAIResponse(JSON.stringify({ picks: [{ ...firstPick, ...patch }, ...aiPicks.slice(1)] }), input), null);
  assert.equal(parseAIResponse(JSON.stringify({ picks: [firstPick, firstPick, firstPick] }), input), null);
  assert.equal(parseAIResponse(JSON.stringify({ picks: aiPicks, extra: true }), input), null);
  assert.equal(parseAIResponse(JSON.stringify({ picks: aiPicks }), { ...input, dislikes: 'drippers' }), null);
  assert.equal(parseAIResponse(JSON.stringify({ picks: aiPicks }), { ...input, dislikes: 'coffee' }), null);
});

test('shares round-trip Unicode and rebuild only trusted store links', () => {
  const picks = [{ ...firstPick, name: 'Café sampler ☕', searchUrl: 'https://example.org' }, ...aiPicks.slice(1)];
  const encoded = encodeShare(picks, 'INR');
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  const card = decodeShare(encoded);
  assert.equal(card.currency, 'INR');
  assert.equal(card.picks[0].name, 'Café sampler ☕');
  assert.equal(new URL(card.picks[0].searchUrl).hostname, 'www.amazon.in');
  for (const value of ['', '<script>', 'a'.repeat(4401), 'not-a-card']) assert.equal(decodeShare(value), null);
  assert.equal(encodeShare([firstPick], 'INR'), null);
});

test('smoke: generate handler returns three curated picks without any provider keys', async (t) => {
  setProviderEnv(t);
  const provider = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('A test-mode request without a provider key should make no outbound calls');
  });
  const result = await generate(request({ ...input, test: true }, '127.0.0.2'));
  assert.equal(result.statusCode, 200);
  const body = JSON.parse(result.body);
  assert.equal(body.source, 'fallback');
  assert.equal(Object.hasOwn(body, 'provider'), false);
  assert.equal(body.picks.length, 3);
  assert.equal(provider.mock.callCount(), 0);
});

test('tries each provider once in order and reports the provider with valid picks', async (t) => {
  setProviderEnv(t, providerKeys);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, { headers, body }) => {
    const { messages, ...payload } = JSON.parse(body);
    requests.push({ url, authorization: headers.Authorization, payload, messages });
    if (requests.length === 1) return new Response('Rate limited', { status: 429 });
    if (requests.length === 2) return chatResponse('invalid');
    if (requests.length === 3) throw new Error('Provider unreachable');
    return chatResponse();
  });
  const result = await generate(request(input, '127.0.0.3', { headers: { 'X-GiftSleuth-Test': '1' } }));
  assert.equal(result.statusCode, 200);
  assert.deepEqual(JSON.parse(result.body), {
    picks: checkedPicks(aiPicks, input.currency, input.budget), source: 'ai', provider: 'openrouter',
  });
  assert.deepEqual(requests.map(({ url, authorization, payload }) => [url, authorization, payload]), [
    ['https://api.openai.com/v1/chat/completions', 'Bearer local-openai',
      { model: 'gpt-5.6-sol', max_completion_tokens: 700 }],
    ['https://api.tokenfactory.nebius.com/v1/chat/completions', 'Bearer local-nebius',
      { model: 'moonshotai/Kimi-K3.1-Pro', max_tokens: 700, temperature: 0.8 }],
    ['https://go.fastrouter.ai/api/v1/chat/completions', 'Bearer local-fastrouter',
      { model: 'openai/gpt-5.2', max_tokens: 700 }],
    ['https://openrouter.ai/api/v1/chat/completions', 'Bearer local-openrouter',
      { model: 'openai/gpt-5.2', max_tokens: 700 }],
  ]);
  for (const { messages } of requests) {
    assert.deepEqual(JSON.parse(messages[1].content), { occasion: 'Christmas', ...input });
  }
});

test('skips unconfigured providers and stops after the first valid response', async (t) => {
  setProviderEnv(t, {
    FASTROUTER_API_KEY: providerKeys.FASTROUTER_API_KEY,
    FASTROUTER_BASE_URL: 'https://router.invalid/custom/v1/',
    FASTROUTER_MODEL: 'custom-model',
    OPENROUTER_API_KEY: providerKeys.OPENROUTER_API_KEY,
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => chatResponse());
  const result = await generate(request({ ...input, test: true }, '127.0.0.10'));
  assert.equal(result.statusCode, 200);
  assert.equal(JSON.parse(result.body).provider, 'fastrouter');
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://router.invalid/custom/v1/chat/completions');
  assert.equal(JSON.parse(options.body).model, 'custom-model');
});

test('reserves time for later providers within a nine-second deadline', async (t) => {
  setProviderEnv(t, providerKeys);
  let elapsed = 0;
  const timeouts = [];
  t.mock.method(performance, 'now', () => elapsed);
  t.mock.method(AbortSignal, 'timeout', (milliseconds) => {
    timeouts.push(milliseconds);
    return new AbortController().signal;
  });
  t.mock.method(globalThis, 'fetch', async () => {
    elapsed += timeouts.at(-1);
    throw new DOMException('Provider timed out', 'TimeoutError');
  });
  const result = await generate(request({ ...input, test: true }, '127.0.0.11'));
  assert.equal(result.statusCode, 200);
  assert.equal(JSON.parse(result.body).source, 'fallback');
  assert.deepEqual(timeouts, [4500, 2500, 1000, 1000]);
});

test('analytics failure leaves successful generation intact', async (t) => {
  setProviderEnv(t);
  const result = await generate(request(input, '127.0.0.4'));
  assert.equal(result.statusCode, 200);
  assert.equal(JSON.parse(result.body).source, 'fallback');
});

test('generation rejects other methods, invalid JSON and excess requests', async (t) => {
  setProviderEnv(t);
  assert.equal((await generate({ httpMethod: 'GET' })).statusCode, 405);
  assert.equal((await generate({ ...request(input), body: '{' })).statusCode, 400);
  assert.equal((await generate({ ...request(input), body: 'x'.repeat(8193) })).statusCode, 400);
  for (let i = 0; i < 10; i += 1) {
    assert.equal((await generate(request({ ...input, test: true }, '127.0.0.5'))).statusCode, 200);
  }
  const over = await generate(request({ ...input, test: true }, '127.0.0.5'));
  assert.equal(over.statusCode, 429);
  assert.ok(Number(over.headers['Retry-After']) > 0);
});

test('rate limiter isolates callers and frees capacity after the window', () => {
  const limit = rateLimit(2, 1000);
  const event = request(input);
  assert.equal(limit(event, 0), 0);
  assert.equal(limit(event, 1), 0);
  assert.equal(limit(event, 2), 1);
  assert.equal(limit(request(input, '127.0.0.2'), 2), 0);
  assert.equal(limit(event, 1000), 0);
  assert.equal(limit(event, 1000), 1);
  assert.equal(limit(event, 1001), 0);
});

test('track validates event type and honors both test markers without Blobs', async () => {
  assert.equal((await track({ httpMethod: 'GET' })).statusCode, 405);
  assert.equal((await track(request({ type: 'generation' }))).statusCode, 400);
  assert.equal((await track(request({ type: 'session', test: true }))).statusCode, 200);
  assert.equal((await track(request({ type: 'share' }, '127.0.0.7', { headers: { 'x-giftsleuth-test': '1' } }))).statusCode, 200);
});

test('stats protects access and counts event keys across paginated dates', async (t) => {
  const previous = process.env.STATS_TOKEN;
  delete process.env.STATS_TOKEN;
  t.after(() => {
    if (previous === undefined) delete process.env.STATS_TOKEN;
    else process.env.STATS_TOKEN = previous;
  });
  assert.equal((await stats({ httpMethod: 'GET', headers: { authorization: 'Bearer undefined' } })).statusCode, 401);
  process.env.STATS_TOKEN = 'local-test';
  assert.equal((await stats({ httpMethod: 'GET', headers: { authorization: 'Bearer wrong' } })).statusCode, 401);
  assert.equal((await stats({ httpMethod: 'POST', headers: { Authorization: 'Bearer local-test' } })).statusCode, 405);
  const one = '550e8400-e29b-41d4-a716-446655440000';
  const two = '550e8400-e29b-41d4-a716-446655440001';
  const pages = [
    { blobs: [{ key: `events/2026-12-12/session/${one}` }, { key: `events/2026-12-12/generation/${two}` }] },
    { blobs: [{ key: `events/2026-12-13/share/${one}` }, { key: 'events/2026-12-13/invalid/whatever' }] },
  ];
  const results = await countEvents(pages);
  assert.deepEqual(results, {
    total: { session: 1, generation: 1, share: 1 },
    byDate: {
      '2026-12-12': { session: 1, generation: 1, share: 0 },
      '2026-12-13': { session: 0, generation: 0, share: 1 },
    },
    capped: false,
  });
  assert.deepEqual((await countEvents(pages, 1)).total, { session: 1, generation: 1, share: 0 });
});

test('tight-budget suggestions never restore excluded catalog options', () => {
  const dislikes = 'vouchers, origami, card, calendar, garland, postcard, list';
  const picks = curatedPicks({ ...input, currency: 'USD', budget: 1, dislikes }, () => .99);
  assert.equal(picks.length, 3);
  assert.ok(picks.every(({ name }) => !/voucher|origami|card|calendar|garland|postcard|list/i.test(name)));
});

test('Blobs integration writes one event key and requests the next stats page', async (t) => {
  const previous = process.env.STATS_TOKEN;
  process.env.STATS_TOKEN = 'local-stats';
  t.after(() => {
    if (previous === undefined) delete process.env.STATS_TOKEN;
    else process.env.STATS_TOKEN = previous;
  });
  const blobs = Buffer.from(JSON.stringify({ url: 'https://blobs.invalid', token: 'local-blobs' })).toString('base64');
  const headers = { 'x-nf-site-id': 'local-site', 'x-nf-deploy-id': 'local-deploy', authorization: 'Bearer local-stats' };
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (href, options) => {
    const url = new URL(href);
    requests.push({ url, ...options });
    if (options.method === 'PUT') return new Response(null, { status: 200 });
    if (!url.searchParams.has('cursor')) {
      return Response.json({
        blobs: [{ key: 'events/2026-12-12/share/550e8400-e29b-41d4-a716-446655440001' }],
        next_cursor: 'page-two',
      });
    }
    return Response.json({ blobs: [{ key: 'events/2026-12-13/session/550e8400-e29b-41d4-a716-446655440002' }] });
  });
  const tracked = await track(request({ type: 'share' }, '127.0.0.8', { blobs, headers }));
  assert.equal(tracked.statusCode, 200);
  const listed = await stats({ httpMethod: 'GET', blobs, headers });
  assert.equal(listed.statusCode, 200);
  assert.equal(requests.length, 3);
  assert.equal(requests[0].url.hostname, 'blobs.invalid');
  assert.match(requests[0].url.pathname, /\/site:giftsleuth-events\/events\/\d{4}-\d{2}-\d{2}\/share\/[0-9a-f-]{36}$/);
  assert.deepEqual(Object.keys(JSON.parse(requests[0].body)), ['type', 'ts']);
  assert.equal(requests[1].url.searchParams.get('prefix'), 'events/');
  assert.equal(requests[2].url.searchParams.get('cursor'), 'page-two');
  assert.deepEqual(JSON.parse(listed.body).total, { session: 1, generation: 0, share: 1 });
});

test('rejects cross-site and non-JSON browser POSTs', async () => {
  for (const headers of [
    { 'Content-Type': 'text/plain; charset=UTF-8' },
    { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site' },
  ]) {
    assert.equal((await generate(request({ ...input, test: true }, '127.0.0.9', { headers }))).statusCode, 400);
    assert.equal((await track(request({ type: 'session', test: true }, '127.0.0.9', { headers }))).statusCode, 400);
  }
});
