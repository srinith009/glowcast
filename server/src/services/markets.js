/**
 * Markets: which products someone can actually buy where they live.
 *
 * India keeps its own catalogue (Indian brands). The US, UK, Canada and Australia share a catalogue of
 * global brands; each product lists the countries it is sold in (`markets`). Anywhere else ("INTL") sees the
 * global products that are sold in at least three of those four countries, so region-specific formulas
 * (for example US-only FDA sunscreens) are left out.
 */
export const MARKET_INFO = {
  IN: { name: 'India', currency: 'INR' },
  US: { name: 'United States', currency: 'USD' },
  GB: { name: 'United Kingdom', currency: 'GBP' },
  CA: { name: 'Canada', currency: 'CAD' },
  AU: { name: 'Australia', currency: 'AUD' },
};

const NAME_TO_CODE = {
  india: 'IN', 'united states': 'US', 'united states of america': 'US', usa: 'US', us: 'US',
  'united kingdom': 'GB', uk: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB',
  canada: 'CA', australia: 'AU',
};

const EURO = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'];
const OTHER_CURRENCY = { SG: 'SGD', JP: 'JPY', KR: 'KRW' };

/** ISO country code for a saved location (uses the geocoder's code, then the country name). */
export function countryCodeOf(loc) {
  if (!loc) return null;
  if (loc.countryCode) return String(loc.countryCode).toUpperCase();
  const byName = NAME_TO_CODE[String(loc.country || '').trim().toLowerCase()];
  if (byName) return byName;
  // Older saved areas from the India area/PIN list have no country field
  if (!loc.country && loc.lat > 6 && loc.lat < 37.5 && loc.lon > 68 && loc.lon < 97.5) return 'IN';
  return null;
}

/** 'IN' | 'US' | 'GB' | 'CA' | 'AU' | 'INTL' | null (null = no location yet: no filtering). */
export function marketOf(loc) {
  const code = countryCodeOf(loc);
  if (!code) return loc ? 'INTL' : null;
  return MARKET_INFO[code] ? code : 'INTL';
}

/** Default currency for a location. */
export function currencyFor(loc) {
  const code = countryCodeOf(loc);
  if (!code) return 'USD';
  if (MARKET_INFO[code]) return MARKET_INFO[code].currency;
  if (EURO.includes(code)) return 'EUR';
  return OTHER_CURRENCY[code] || 'USD';
}

/** Is a product with this `markets` list sold in this market? Products without a list (imported by the user) show everywhere. */
export function inMarket(markets, market) {
  if (!market || !Array.isArray(markets)) return true;
  if (market === 'INTL') return markets.filter((m) => m !== 'IN').length >= 3;
  return markets.includes(market);
}

export const marketLabel = (m) => MARKET_INFO[m]?.name || 'your country';
