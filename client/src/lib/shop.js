/**
 * "Where to buy" search links. Plain store searches for the exact product name:
 * no affiliate tags, no commission, and they never influence rankings.
 */
const q = (p) => encodeURIComponent(`${p.brand} ${p.name}`.replace(/\s+-\s+/g, ' ').replace(/[()]/g, '').replace(/\s+/g, ' ').trim());

const INDIA = [
  { id: 'blinkit', label: 'Blinkit', cls: 'bg-[#f8cb46] text-[#111]', url: (p) => `https://blinkit.com/s/?q=${q(p)}` },
  { id: 'zepto', label: 'Zepto', cls: 'bg-[#7b2cbf] text-white', url: (p) => `https://www.zepto.com/search?query=${q(p)}` },
  { id: 'amazon', label: 'Amazon', cls: 'bg-[#111] text-white', url: (p) => `https://www.amazon.in/s?k=${q(p)}` },
  { id: 'flipkart', label: 'Flipkart', cls: 'bg-[#2f6bff] text-white', url: (p) => `https://www.flipkart.com/search?q=${q(p)}` },
];
const AMAZON_TLD = { 'United Kingdom': 'co.uk', 'United Arab Emirates': 'ae', Singapore: 'sg', Australia: 'com.au', Canada: 'ca', Germany: 'de', France: 'fr', Japan: 'co.jp' };

export function storesFor(country) {
  if (!country || country === 'India') return INDIA;
  return [
    { id: 'amazon', label: 'Amazon', cls: 'bg-[#111] text-white', url: (p) => `https://www.amazon.${AMAZON_TLD[country] || 'com'}/s?k=${q(p)}` },
    { id: 'google', label: 'Google Shopping', cls: 'bg-white text-[#111]', url: (p) => `https://www.google.com/search?tbm=shop&q=${q(p)}` },
  ];
}
