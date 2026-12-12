import { createHash, timingSafeEqual } from 'node:crypto';
import { eventTypes, header, json, withEventStore } from '../_lib.mjs';

const eventKey = /^events\/(\d{4}-\d{2}-\d{2})\/(session|generation|share)\/[0-9a-f-]{36}$/i;
const emptyCounts = () => Object.fromEntries(eventTypes.map((type) => [type, 0]));
const digest = (text) => createHash('sha256').update(text).digest();

export async function countEvents(pages, pageLimit = 100) {
  const total = emptyCounts();
  const byDate = {};
  let pagesRead = 0;
  for await (const { blobs } of pages) {
    for (const { key } of blobs) {
      const parsed = eventKey.exec(key);
      if (!parsed) continue;
      const [, day, type] = parsed;
      if (!eventTypes.includes(type)) continue;
      byDate[day] ??= emptyCounts();
      byDate[day][type] += 1;
      total[type] += 1;
    }
    if (++pagesRead >= pageLimit) return { total, byDate, capped: true };
  }
  return { total, byDate, capped: false };
}

export const handler = async (event) => {
  const token = process.env.STATS_TOKEN;
  const authorization = header(event, 'authorization') ?? '';
  if (!token || !timingSafeEqual(digest(authorization), digest(`Bearer ${token}`))) {
    return json(401, { error: 'Unauthorized.' }, { 'WWW-Authenticate': 'Bearer' });
  }
  if (event.httpMethod !== 'GET') return json(405, { error: 'Use GET to view stats.' }, { Allow: 'GET' });
  try {
    const { total, byDate, capped } = await withEventStore(event, 5000, (store) =>
      countEvents(store.list({ prefix: 'events/', paginate: true })));
    return json(200, { total, byDate }, capped ? { 'X-GiftSleuth-Stats-Capped': '1' } : {});
  } catch {
    return json(503, { error: 'Stats are temporarily unavailable.' });
  }
};
