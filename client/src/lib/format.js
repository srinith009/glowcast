export const CONCERNS = [
  ['acne', 'Acne & breakouts'], ['pigmentation', 'Pigmentation / dark spots'], ['dark_circles', 'Dark circles'], ['aging', 'Fine lines / aging'],
  ['redness', 'Redness'], ['dullness', 'Dullness'], ['pores', 'Large pores'], ['dehydration', 'Dehydration'],
];
export const CONCERN_LABEL = Object.fromEntries(CONCERNS);
export const CATEGORY_LABEL = { cleanser: 'Cleanser', first_cleanser: 'First cleanser', serum: 'Serum / treatment', eye: 'Eye care', moisturizer: 'Moisturiser', sunscreen: 'Sunscreen' };

export function money(amount, currency) {
  if (amount == null) return null;
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: amount >= 100 ? 0 : 2 }).format(amount); } catch { return `${amount} ${currency}`; }
}

export function currencySymbol(currency) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).formatToParts(0).find((x) => x.type === 'currency')?.value || currency; } catch { return currency; }
}

export function priceLabel(price) {
  if (!price) return 'Price in store';
  if (price.local != null) {
    const local = money(price.local, price.localCurrency);
    return price.currency !== price.localCurrency ? `≈ ${local}` : local;
  }
  return money(price.amount, price.currency);
}

const WMO = { 0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Showers', 81: 'Showers', 82: 'Violent showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };
export const weatherLabel = (code) => (code == null ? null : WMO[code] || 'Mixed');

export const dayName = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const scoreColor = (s) => (s >= 80 ? 'text-emerald-600 dark:text-emerald-400' : s >= 65 ? 'text-lime-600 dark:text-lime-400' : s >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
