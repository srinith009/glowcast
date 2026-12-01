import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { analyzeProduct } from './services/ingredients.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(__dirname, '..', 'data');

export function insertProduct(p, price = null, priceOrigin = 'curated', captured = null) {
  const analysis = analyzeProduct(p);
  db.prepare(`INSERT INTO products (source, source_id, source_url, brand, name, category, quantity, inci, labels, image_url,
      price_amount, price_currency, price_note, price_source_url, price_captured, price_origin, analysis, markets, local_prices, created_at)
    VALUES (@source, @source_id, @source_url, @brand, @name, @category, @quantity, @inci, @labels, @image_url,
      @price_amount, @price_currency, @price_note, @price_source_url, @price_captured, @price_origin, @analysis, @markets, @local_prices, @created_at)
    ON CONFLICT(source_id) DO UPDATE SET brand=excluded.brand, name=excluded.name, category=excluded.category, inci=excluded.inci,
      analysis=excluded.analysis, markets=excluded.markets, local_prices=excluded.local_prices, price_amount=COALESCE(excluded.price_amount, products.price_amount),
      price_currency=COALESCE(excluded.price_currency, products.price_currency), price_source_url=COALESCE(excluded.price_source_url, products.price_source_url),
      price_captured=COALESCE(excluded.price_captured, products.price_captured), price_note=COALESCE(excluded.price_note, products.price_note),
      price_origin=COALESCE(excluded.price_origin, products.price_origin)`)
    .run({
      source: p.source, source_id: p.source_id, source_url: p.source_url, brand: p.brand, name: p.name, category: p.category,
      quantity: p.quantity || null, inci: p.inci || '', labels: JSON.stringify(p.labels || []), image_url: p.image_url || null,
      price_amount: price?.amount ?? null, price_currency: price?.currency ?? null, price_note: price?.note ?? null,
      price_source_url: price?.source_url ?? null, price_captured: price ? captured : null, price_origin: price ? priceOrigin : null,
      analysis: JSON.stringify(analysis), markets: p.markets ? JSON.stringify(p.markets) : null,
      local_prices: p.local_prices ? JSON.stringify(p.local_prices) : null, created_at: new Date().toISOString(),
    });
}

export function seedProducts({ force = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) c FROM products').get().c;
  if (count > 0 && !force) return { inserted: 0, skipped: true };
  // Catalogue: Indian brands (India) + global brands (US, UK, Canada, Australia), from each brand's own website (see DATA_SOURCES.md)
  const all = JSON.parse(fs.readFileSync(path.join(DATA, 'products.json'), 'utf8'));
  const tx = db.transaction(() => {
    if (force) db.prepare("DELETE FROM products WHERE source != 'Open Beauty Facts'").run();
    for (const p of all) insertProduct(p, p.price, 'brand', p.price?.captured || null);
    // Re-analyse imported products that have a full ingredient list (e.g. after a knowledge-base update)
    for (const row of db.prepare("SELECT id, name, inci, category FROM products WHERE inci != ''").all()) {
      db.prepare('UPDATE products SET analysis = ? WHERE id = ?').run(JSON.stringify(analyzeProduct(row)), row.id);
    }
  });
  tx();
  return { inserted: all.length, skipped: false };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const r = seedProducts({ force: process.argv.includes('--force') });
  console.log(r.skipped ? 'Products already seeded (use --force to refresh).' : `Seeded ${r.inserted} products.`);
}
