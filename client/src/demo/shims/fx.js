// Exchange rates: live ECB rates via Frankfurter when reachable, otherwise the captured snapshot.
import snap from '../snapshots.json';
import { cached } from './cache.js';
import { fetchJson } from './http.js';
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'SGD', 'JPY', 'KRW'];
export async function getRates() {
  try { const { value } = await cached('fx', 12 * 3600, () => fetchJson('https://api.frankfurter.dev/v1/latest?base=USD', { timeoutMs: 4000 })); return { base: 'USD', date: value.date, rates: { USD: 1, ...value.rates } }; }
  catch { return snap.fx; }
}
export function convert(amount, from, to, fx) {
  if (amount == null || !from) return null; if (from === to) return amount;
  if (!fx?.rates[from] || !fx?.rates[to]) return null; return (amount / fx.rates[from]) * fx.rates[to];
}
export const TIERS_USD = { budget: 12, mid: 30 };
export function priceTier(usd) { if (usd == null) return 'unknown'; if (usd < TIERS_USD.budget) return 'budget'; if (usd <= TIERS_USD.mid) return 'mid'; return 'premium'; }
