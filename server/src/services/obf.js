import { fetchJson } from '../lib/http.js';
import { cached } from '../lib/cache.js';

const FIELDS = 'code,brands,product_name,product_name_en,ingredients_text,ingredients_text_en,quantity,labels_tags,image_front_small_url,categories_tags';

export function guessCategory(name = '', cats = []) {
  const s = `${name} ${cats.join(' ')}`.toLowerCase();
  if (/spf|sunscreen|sun cream|sun fluid|solaire|anthelios|uv /.test(s)) return 'sunscreen';
  if (/micellar|cleansing oil|cleansing balm|makeup remover|démaquill/.test(s)) return 'first_cleanser';
  if (/cleanser|face wash|facial wash|foaming|nettoyant|lavant|wash/.test(s)) return 'cleanser';
  if (/eye/.test(s)) return 'eye';
  if (/serum|sérum|solution|toner|essence|exfoliant|ampoule|treatment|retinol|acid/.test(s)) return 'serum';
  if (/cream|moistur|lotion|gel|balm|baume|crème|hydrat/.test(s)) return 'moisturizer';
  return null;
}

/** Live search on Open Beauty Facts (cached 24h). Only results with an ingredient list are useful for analysis. */
export async function searchObf(q) {
  const url = `https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&json=1&page_size=15&fields=${FIELDS}`;
  const { value } = await cached(`obf:s:${q.toLowerCase()}`, 24 * 3600, () => fetchJson(url, { timeoutMs: 15000 }));
  return (value.products || []).map((p) => ({
    code: p.code, brand: (p.brands || '').split(',')[0].trim() || 'Unknown brand', name: (p.product_name_en || p.product_name || '').trim(),
    hasIngredients: !!(p.ingredients_text_en || p.ingredients_text), quantity: p.quantity || null, imageUrl: p.image_front_small_url || null,
    suggestedCategory: guessCategory(p.product_name_en || p.product_name, p.categories_tags || []),
    sourceUrl: `https://world.openbeautyfacts.org/product/${p.code}`,
  })).filter((p) => p.name);
}

export async function fetchObfProduct(code) {
  const { value } = await cached(`obf:p:${code}`, 7 * 24 * 3600, () => fetchJson(`https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${FIELDS}`));
  const p = value.product;
  if (!p) return null;
  const inci = p.ingredients_text_en || p.ingredients_text;
  return {
    source: 'Open Beauty Facts', source_id: p.code, source_url: `https://world.openbeautyfacts.org/product/${p.code}`,
    brand: (p.brands || '').split(',')[0].trim() || 'Unknown brand', name: (p.product_name_en || p.product_name || '').trim(),
    quantity: p.quantity || null, inci: inci ? inci.replace(/\s+/g, ' ').trim() : null, labels: p.labels_tags || [], image_url: p.image_front_small_url || null,
    suggestedCategory: guessCategory(p.product_name_en || p.product_name, p.categories_tags || []),
  };
}
