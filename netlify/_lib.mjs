import { randomUUID } from 'node:crypto';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const eventTypes = ['session', 'generation', 'share'];

export function json(statusCode, data, headers = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
    body: JSON.stringify(data),
  };
}

export function header(event, name) {
  return Object.entries(event.headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1];
}

export function readBody(event) {
  const site = header(event, 'sec-fetch-site');
  const contentType = header(event, 'content-type');
  if (site && site !== 'same-origin' && site !== 'none') return null;
  if (contentType && !/^application\/json(?:\s*;|$)/i.test(contentType)) return null;
  if (typeof event.body !== 'string' || event.body.length > 8192) return null;
  try {
    const body = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    return Buffer.byteLength(body) <= 4096 ? JSON.parse(body) : null;
  } catch {
    return null;
  }
}

export function inTestMode(event, body) {
  return header(event, 'x-giftsleuth-test') === '1' || body.test === true;
}

export function rateLimit(limit, windowMs) {
  const clients = new Map();
  let nextSweep = 0;
  // A warm function instance has its own counters. Netlify can run other instances independently.
  return (event, now = Date.now()) => {
    const ip = (header(event, 'x-nf-client-connection-ip') ??
      header(event, 'x-forwarded-for'))?.split(',')[0].trim().slice(0, 128) || 'unknown';
    if (now >= nextSweep) {
      for (const [key, timestamps] of clients) {
        if (timestamps.at(-1) <= now - windowMs) clients.delete(key);
      }
      nextSweep = now + windowMs;
    }
    let timestamps = clients.get(ip);
    if (!timestamps) {
      if (clients.size >= 20_000) return Math.ceil(windowMs / 1000);
      timestamps = [];
      clients.set(ip, timestamps);
    }
    while (timestamps[0] <= now - windowMs) timestamps.shift();
    if (timestamps.length >= limit) return Math.ceil((timestamps[0] + windowMs - now) / 1000);
    timestamps.push(now);
    return 0;
  };
}

// Azure/self-host fallback: when GIFTSLEUTH_EVENTS_FILE is set, events are
// append-only JSONL on disk (one line per event, same key shape as Blobs).
function fileEventStore(file) {
  return {
    async setJSON(key, value) {
      await mkdir(dirname(file), { recursive: true });
      await appendFile(file, JSON.stringify({ key, value }) + '\n', 'utf8');
    },
    async *list() {
      let text = '';
      try { text = await readFile(file, 'utf8'); } catch { /* no events yet */ }
      const blobs = text.split('\n').filter(Boolean).flatMap((line) => {
        try { const { key } = JSON.parse(line); return key ? [{ key }] : []; }
        catch { return []; }
      });
      yield { blobs };
    },
  };
}

export async function withEventStore(event, timeoutMs, operation) {
  if (process.env.GIFTSLEUTH_EVENTS_FILE) {
    return operation(fileEventStore(process.env.GIFTSLEUTH_EVENTS_FILE));
  }
  const signal = AbortSignal.timeout(timeoutMs);
  const work = import('@netlify/blobs').then(({ connectLambda, getStore }) => {
    signal.throwIfAborted();
    connectLambda(event);
    return operation(getStore('giftsleuth-events', {
      fetch: (input, options) => fetch(input, { ...options, signal }),
    }));
  });
  // The SDK retries internally. Limit how long the handler waits for those retries.
  const timeout = new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  return Promise.race([work, timeout]);
}

export async function recordEvent(event, type) {
  const ts = new Date().toISOString();
  const key = `events/${ts.slice(0, 10)}/${type}/${randomUUID()}`;
  await withEventStore(event, 650, (store) => store.setJSON(key, { type, ts }));
}
