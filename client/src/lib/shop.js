/**
 * "Where to buy" search links for the user's country. Plain store searches for the exact product name:
 * no affiliate tags, no commission, and they never influence rankings.
 */
import { countryCodeOf } from '../../../server/src/services/markets.js';

const q = (p) => encodeURIComponent(`${p.brand} ${p.name}`.replace(/\s+-\s+/g, ' ').replace(/[()*]/g, '').replace(/\s+/g, ' ').trim());
const amazon = (tld) => ({ id: 'amazon', label: 'Amazon', cls: 'bg-[#111] text-white', url: (p) => `https://www.amazon.${tld}/s?k=${q(p)}` });
const google = (host = 'google.com') => ({ id: 'google', label: 'Google Shopping', short: 'Google', cls: 'bg-white text-[#111]', url: (p) => `https://www.${host}/search?tbm=shop&q=${q(p)}` });

const STORES = {
  IN: [
    { id: 'blinkit', label: 'Blinkit', cls: 'bg-[#f8cb46] text-[#111]', url: (p) => `https://blinkit.com/s/?q=${q(p)}` },
    { id: 'zepto', label: 'Zepto', cls: 'bg-[#7b2cbf] text-white', url: (p) => `https://www.zepto.com/search?query=${q(p)}` },
    amazon('in'),
    { id: 'flipkart', label: 'Flipkart', cls: 'bg-[#2f6bff] text-white', url: (p) => `https://www.flipkart.com/search?q=${q(p)}` },
  ],
  US: [
    amazon('com'),
    { id: 'target', label: 'Target', cls: 'bg-[#cc0000] text-white', url: (p) => `https://www.target.com/s?searchTerm=${q(p)}` },
    { id: 'walmart', label: 'Walmart', cls: 'bg-[#0071ce] text-white', url: (p) => `https://www.walmart.com/search?q=${q(p)}` },
    { id: 'ulta', label: 'Ulta', cls: 'bg-[#f26b3a] text-[#111]', url: (p) => `https://www.ulta.com/search?search=${q(p)}` },
  ],
  GB: [
    amazon('co.uk'),
    { id: 'boots', label: 'Boots', cls: 'bg-[#05054b] text-white', url: (p) => `https://www.boots.com/sitesearch?searchTerm=${q(p)}` },
    { id: 'superdrug', label: 'Superdrug', cls: 'bg-[#e6007e] text-white', url: (p) => `https://www.superdrug.com/search?text=${q(p)}` },
    { id: 'lookfantastic', label: 'LOOKFANTASTIC', cls: 'bg-white text-[#111]', url: (p) => `https://www.lookfantastic.com/search?q=${q(p)}` },
  ],
  CA: [
    amazon('ca'),
    { id: 'walmart', label: 'Walmart', cls: 'bg-[#0071ce] text-white', url: (p) => `https://www.walmart.ca/search?q=${q(p)}` },
    { id: 'sephora', label: 'Sephora', cls: 'bg-white text-[#111]', url: (p) => `https://www.sephora.com/ca/en/search?keyword=${q(p)}` },
    google('google.ca'),
  ],
  AU: [
    amazon('com.au'),
    { id: 'lookfantastic', label: 'LOOKFANTASTIC', cls: 'bg-white text-[#111]', url: (p) => `https://www.lookfantastic.com.au/search?q=${q(p)}` },
    google('google.com.au'),
  ],
};
const AMAZON_TLD = { AE: 'ae', SG: 'sg', DE: 'de', FR: 'fr', IT: 'it', ES: 'es', NL: 'nl', JP: 'co.jp', MX: 'com.mx', SA: 'sa' };

/** Store buttons for a saved location (or a bare country name, as older code passed). */
export function storesFor(loc) {
  const code = countryCodeOf(typeof loc === 'string' ? { country: loc } : loc) || 'IN';
  return STORES[code] || [amazon(AMAZON_TLD[code] || 'com'), google()];
}
