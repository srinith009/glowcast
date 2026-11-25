import { fetchJson } from '../lib/http.js';
import { cached } from '../lib/cache.js';

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'SGD', 'JPY', 'KRW', 'AED'];

/** Daily ECB reference rates via Frankfurter (free, no key). Returns null if unavailable. */
export async function getRates() {
  try {
    const { value, fetchedAt, stale } = await cached('fx:USD', 12 * 3600, () => fetchJson('https://api.frankfurter.dev/v1/latest?base=USD'));
    return { base: 'USD', date: value.date, rates: { USD: 1, ...value.rates }, fetchedAt, stale };
  } catch {
    return null;
  }
}

export function convert(amount, from, to, fx) {
  if (amount == null || !from) return null;
  if (from === to) return amount;
  if (!fx?.rates[from] || !fx?.rates[to]) return null;
  return (amount / fx.rates[from]) * fx.rates[to];
}

/** Per-item price tiers, defined in USD so they are consistent across currencies. */
export const TIERS_USD = { budget: 12, mid: 30 };
export function priceTier(usd) {
  if (usd == null) return 'unknown';
  if (usd < TIERS_USD.budget) return 'budget';
  if (usd <= TIERS_USD.mid) return 'mid';
  return 'premium';
}
