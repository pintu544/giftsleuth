import { isObject } from '../../lib/picks.mjs';
import { inTestMode, json, rateLimit, readBody, recordEvent } from '../_lib.mjs';

const limitTracking = rateLimit(60, 60_000);

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Use POST to track an event.' }, { Allow: 'POST' });
  const body = readBody(event);
  if (!isObject(body) || !['session', 'share'].includes(body.type)) {
    return json(400, { error: 'Choose a session or share event.' });
  }
  const retryAfter = limitTracking(event);
  if (retryAfter) return json(429, { error: 'Too many events.' }, { 'Retry-After': String(retryAfter) });
  if (!inTestMode(event, body)) {
    try {
      await recordEvent(event, body.type);
    } catch {
      return json(503, { error: 'Tracking is temporarily unavailable.' });
    }
  }
  return json(200, { ok: true });
};
