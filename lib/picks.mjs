export const relationships = ['partner', 'friend', 'family', 'colleague', 'other'];
export const currencies = ['INR', 'USD'];

const limits = { name: 64, why: 150, risk: 100, priceBand: 42 };
const shareLimit = 4400;
const cleanUrls = /(?:\b[a-z][a-z\d+.-]*:\/\/|\b(?:mailto:|tel:|javascript:|data:|blob:|www\.)|(?<![\w@])(?:\/\/)?(?:[a-z\d-]+\.)+[a-z]{2,63}\b)[^\s<>"')\]]*/giu;

export function searchUrl(name, currency) {
  const domain = currency === 'INR' ? 'www.amazon.in' : 'www.amazon.com';
  return `https://${domain}/s?k=${encodeURIComponent(name.toWellFormed())}`;
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function formatBand(min, max, currency) {
  const symbol = currency === 'INR' ? '₹' : '$';
  const number = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    maximumFractionDigits: 2,
  });
  return min === max
    ? `${symbol}${number.format(min)}`
    : `${symbol}${number.format(min)}–${symbol}${number.format(max)}`;
}

function parseBand(value, currency, budget) {
  const symbol = currency === 'INR' ? '(?:₹|INR)' : '(?:\\$|USD)';
  const grouped = currency === 'INR' ? '|\\d{1,2}(?:,\\d{2})+,\\d{3}' : '';
  const amount = `((?:\\d{1,3}(?:,\\d{3})+${grouped}|\\d+)(?:\\.\\d{1,2})?)`;
  const pattern = new RegExp(
    `^${symbol}\\s*${amount}(?:\\s*(?:[-–—]|to)\\s*(?:${symbol}\\s*)?${amount})?$`,
    'i',
  );
  const match = pattern.exec(value);
  if (!match) return null;
  const min = Number(match[1].replaceAll(',', ''));
  const max = match[2] ? Number(match[2].replaceAll(',', '')) : min;
  return min <= max && max <= budget ? formatBand(min, max, currency) : null;
}

function cleanText(value, limit) {
  if (typeof value !== 'string' || value.length > limit * 4) return null;
  const clean = value.toWellFormed().replace(cleanUrls, '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return clean && clean.length <= limit ? clean : null;
}

export function checkedPicks(values, currency, budget = 1_000_000) {
  if (!currencies.includes(currency) || !Array.isArray(values) || values.length !== 3) return null;
  const picks = [];
  const names = new Set();
  for (const value of values) {
    if (!isObject(value)) return null;
    const name = cleanText(value.name, limits.name);
    const why = cleanText(value.why, limits.why);
    const risk = cleanText(value.risk, limits.risk);
    const band = cleanText(value.priceBand, limits.priceBand);
    const priceBand = band && parseBand(band, currency, budget);
    if (!name || !why || !risk || !priceBand || why.split(' ').length > 25 || risk.split(' ').length > 15) {
      return null;
    }
    const normalizedName = name.normalize('NFKC').toLowerCase();
    if (names.has(normalizedName)) return null;
    names.add(normalizedName);
    picks.push({ name, why, priceBand, risk, searchUrl: searchUrl(name, currency) });
  }
  return picks;
}

export function encodeShare(picks, currency) {
  const checked = checkedPicks(picks, currency);
  if (!checked) return null;
  const json = JSON.stringify({
    v: 1,
    c: currency,
    p: checked.map(({ name, why, priceBand, risk }) => [name, why, priceBand, risk]),
  });
  const bytes = new TextEncoder().encode(json);
  const encoded = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return encoded.length <= shareLimit ? encoded : null;
}

export function decodeShare(value) {
  if (typeof value !== 'string' || value.length > shareLimit || !/^[a-zA-Z0-9_-]+$/.test(value)) return null;
  try {
    const bytes = Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!isObject(data) || data.v !== 1 || !Array.isArray(data.p) || data.p.length !== 3) return null;
    if (!data.p.every((pick) => Array.isArray(pick) && pick.length === 4)) return null;
    const picks = checkedPicks(data.p.map(([name, why, priceBand, risk]) => ({ name, why, priceBand, risk })), data.c);
    return picks ? { currency: data.c, picks } : null;
  } catch {
    return null;
  }
}
