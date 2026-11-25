#!/usr/bin/env node
/**
 * Pulls real product records (brand, name, INCI ingredient list) from Open Beauty Facts
 * for a curated list of widely-available skincare products, and writes
 * server/data/products.obf.json.
 *
 * - Only products that exist in Open Beauty Facts AND have an ingredient list are kept.
 * - Category is assigned from the curated list (what the product is sold as).
 * - Nothing is invented: missing fields stay null and are shown as "not available".
 *
 * Usage:  node scripts/fetch-obf.mjs
 * Data licence: Open Beauty Facts data is available under the Open Database License (ODbL).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'data', 'products.obf.json');
const UA = 'GlowCast/1.0 (open-source skincare routine generator)';

// [category, brand, search terms, must-include words in product_name (lowercase)]
const CURATED = [
  // Cleansers
  ['cleanser', 'CeraVe', 'cerave hydrating facial cleanser', ['hydrating', 'cleanser']],
  ['cleanser', 'CeraVe', 'cerave foaming facial cleanser', ['foaming']],
  ['cleanser', 'CeraVe', 'cerave sa smoothing cleanser', ['sa']],
  ['cleanser', 'Cetaphil', 'cetaphil gentle skin cleanser', ['gentle']],
  ['cleanser', 'La Roche-Posay', 'effaclar purifying foaming gel', ['effaclar']],
  ['cleanser', 'La Roche-Posay', 'toleriane hydrating gentle cleanser', ['toleriane']],
  ['cleanser', 'Simple', 'simple refreshing facial wash', ['wash']],
  ['cleanser', 'Neutrogena', 'neutrogena oil-free acne wash', ['acne']],
  ['cleanser', 'The Ordinary', 'the ordinary squalane cleanser', ['squalane']],
  ['cleanser', 'Vanicream', 'vanicream gentle facial cleanser', ['cleanser']],
  ['cleanser', 'COSRX', 'cosrx low ph good morning gel cleanser', ['cleanser']],
  ['first_cleanser', 'Bioderma', 'bioderma sensibio h2o', ['sensibio', 'h2o']],
  ['first_cleanser', 'Garnier', 'garnier micellar cleansing water', ['micellar']],
  ['first_cleanser', 'Banila Co', 'banila co clean it zero', ['clean it zero']],
  ['first_cleanser', 'DHC', 'dhc deep cleansing oil', ['cleansing oil']],
  // Treatments / serums
  ['serum', 'The Ordinary', 'the ordinary niacinamide 10% zinc 1%', ['niacinamide']],
  ['serum', 'The Ordinary', 'the ordinary hyaluronic acid 2% b5', ['hyaluronic']],
  ['serum', 'The Ordinary', 'the ordinary azelaic acid suspension 10%', ['azelaic']],
  ['serum', 'The Ordinary', 'the ordinary retinol 0.5% in squalane', ['retinol']],
  ['serum', 'The Ordinary', 'the ordinary granactive retinoid 2% emulsion', ['retinoid']],
  ['serum', 'The Ordinary', 'the ordinary glycolic acid 7% toning solution', ['glycolic']],
  ['serum', 'The Ordinary', 'the ordinary salicylic acid 2% solution', ['salicylic']],
  ['serum', 'The Ordinary', 'the ordinary alpha arbutin 2% ha', ['arbutin']],
  ['serum', 'The Ordinary', 'the ordinary lactic acid 10% ha', ['lactic']],
  ['serum', 'The Ordinary', 'the ordinary ascorbyl glucoside solution 12%', ['ascorbyl']],
  ['serum', 'The Ordinary', 'the ordinary multi-peptide ha serum', ['peptide']],
  ['eye', 'The Ordinary', 'the ordinary caffeine solution 5% egcg', ['caffeine']],
  ['serum', "Paula's Choice", 'paulas choice 2% bha liquid exfoliant', ['bha']],
  ['serum', 'Minimalist', 'minimalist niacinamide 10%', ['niacinamide']],
  ['serum', 'Minimalist', 'minimalist salicylic acid 2%', ['salicylic']],
  ['serum', 'Minimalist', 'minimalist retinol 0.3%', ['retinol']],
  ['serum', 'Minimalist', 'minimalist vitamin c', ['vitamin']],
  ['serum', 'La Roche-Posay', 'la roche posay hyalu b5 serum', ['hyalu']],
  ['serum', 'La Roche-Posay', 'la roche posay niacinamide 10 serum', ['niacinamide']],
  ['serum', 'CeraVe', 'cerave resurfacing retinol serum', ['retinol']],
  ['serum', 'Timeless', 'timeless 20% vitamin c e ferulic', ['vitamin c']],
  ['serum', 'The Inkey List', 'inkey list niacinamide', ['niacinamide']],
  ['eye', 'The Inkey List', 'inkey list caffeine eye cream', ['caffeine']],
  ['eye', 'CeraVe', 'cerave eye repair cream', ['eye']],
  // Moisturisers
  ['moisturizer', 'CeraVe', 'cerave moisturizing cream', ['moisturizing cream', 'moisturising cream']],
  ['moisturizer', 'CeraVe', 'cerave pm facial moisturizing lotion', ['pm']],
  ['moisturizer', 'CeraVe', 'cerave moisturising lotion', ['lotion']],
  ['moisturizer', 'Cetaphil', 'cetaphil moisturising cream', ['cream']],
  ['moisturizer', 'Neutrogena', 'neutrogena hydro boost water gel', ['hydro boost']],
  ['moisturizer', 'La Roche-Posay', 'toleriane double repair face moisturizer', ['double repair']],
  ['moisturizer', 'La Roche-Posay', 'cicaplast baume b5', ['cicaplast']],
  ['moisturizer', 'La Roche-Posay', 'effaclar mat', ['effaclar']],
  ['moisturizer', 'Clinique', 'clinique moisture surge', ['moisture surge']],
  ['moisturizer', 'Clinique', 'clinique dramatically different moisturizing gel', ['gel']],
  ['moisturizer', 'Simple', 'simple hydrating light moisturiser', ['moistur']],
  ['moisturizer', 'The Ordinary', 'the ordinary natural moisturizing factors ha', ['moisturizing factors', 'natural moisturizing']],
  ['moisturizer', 'Vanicream', 'vanicream moisturizing cream', ['cream']],
  ['moisturizer', 'Avène', 'avene cicalfate', ['cicalfate']],
  ['moisturizer', 'Bioderma', 'bioderma sebium hydra', ['sebium']],
  ['moisturizer', 'Eucerin', 'eucerin aquaphor', ['aquaphor']],
  ['moisturizer', 'Nivea', 'nivea soft', ['soft']],
  // Sunscreens
  ['sunscreen', 'La Roche-Posay', 'anthelios uvmune 400 invisible fluid', ['uvmune', 'anthelios']],
  ['sunscreen', 'La Roche-Posay', 'anthelios shaka fluid', ['anthelios']],
  ['sunscreen', 'Beauty of Joseon', 'beauty of joseon relief sun rice probiotics', ['relief sun']],
  ['sunscreen', 'Neutrogena', 'neutrogena ultra sheer dry touch spf 50', ['ultra sheer']],
  ['sunscreen', 'Bioderma', 'bioderma photoderm', ['photoderm']],
  ['sunscreen', 'Isntree', 'isntree hyaluronic acid watery sun gel', ['sun']],
  ['sunscreen', 'Skin1004', 'skin1004 centella hyaluronic sun serum', ['sun']],
  ['sunscreen', 'EltaMD', 'eltamd uv clear spf 46', ['uv clear']],
  ['sunscreen', 'Supergoop', 'supergoop unseen sunscreen', ['unseen']],
  ['sunscreen', 'CeraVe', 'cerave am facial moisturizing lotion spf', ['am']],
  ['sunscreen', 'Avène', 'avene very high protection fluid spf 50', ['spf']],
  ['sunscreen', 'Garnier', 'garnier ambre solaire sensitive advanced spf 50', ['spf', '50']],
  ['sunscreen', 'Minimalist', 'minimalist spf 50 sunscreen', ['spf']],
  ['sunscreen', 'Eucerin', 'eucerin sun oil control spf 50', ['oil control']],
  ['sunscreen', 'Cetaphil', 'cetaphil sun spf 50 light gel', ['sun']],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(terms) {
  const url = new URL('https://world.openbeautyfacts.org/cgi/search.pl');
  url.search = new URLSearchParams({
    search_terms: terms, json: '1', page_size: '20',
    fields: 'code,brands,product_name,product_name_en,ingredients_text,ingredients_text_en,quantity,labels_tags,image_front_small_url,last_modified_t',
  }).toString();
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 429 || res.status >= 500) { await sleep(1500 * 2 ** attempt); continue; }
    if (!res.ok) throw new Error(`OBF ${res.status}`);
    return (await res.json()).products || [];
  }
  throw new Error('OBF unavailable after retries');
}

const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9%. ]+/g, ' ').replace(/\s+/g, ' ').trim();

function pick(products, brand, mustWords) {
  const b = norm(brand).split(' ')[0];
  const scored = products
    .map((p) => ({ p, name: norm(p.product_name_en || p.product_name), inci: p.ingredients_text_en || p.ingredients_text }))
    .filter((x) => x.inci && x.inci.length > 30)
    .filter((x) => norm(x.p.brands).includes(b))
    .filter((x) => mustWords.some((w) => x.name.includes(w)));
  // prefer the record with the longest (most complete) ingredient list
  scored.sort((a, z) => z.inci.length - a.inci.length);
  return scored[0];
}

// Exact Open Beauty Facts barcodes found by browsing brand listings on OBF: [code, category, brand]
const EXTRA_CODES = [
  ['3337875863377', 'serum', 'La Roche-Posay'],      // Effaclar Duo+
  ['3337875583657', 'serum', 'La Roche-Posay'],      // Hyalu B5 serum
  ['3600542541633', 'serum', 'Garnier'],             // Vitamin C Super Brightening Night Serum
  ['3337875829007', 'serum', 'CeraVe'],              // Retinol serum (post-acne marks)
  ['5060879820685', 'serum', 'The Inkey List'],      // Retinol Serum
  ['0769915193954', 'serum', 'The Ordinary'],        // Granactive Retinoid 5% in Squalane
  ['3337872414527', 'sunscreen', 'La Roche-Posay'],  // Anthelios XL 50+ ultra-light
  ['0062600953674', 'sunscreen', 'Neutrogena'],      // Ultra Sheer Dry-Touch
  ['0885229966425', 'sunscreen', 'Cetaphil'],        // Pro Oil Absorbing Moisturizer SPF 30
  ['8904430201070', 'sunscreen', 'Plum'],            // Rice water & Niacinamide Hybrid Sunscreen
  ['3600542520454', 'sunscreen', 'Garnier'],         // Sensitive Expert+ SPF50+
  ['3282770100778', 'sunscreen', 'Avène'],           // SunsiMed
  ['3337875398961', 'cleanser', 'La Roche-Posay'],   // Effaclar H cleansing cream
  ['3337872412516', 'first_cleanser', 'La Roche-Posay'], // Effaclar micellar water
  ['3600542663045', 'moisturizer', 'Garnier'],       // Vitamin C sorbet cream
];

const extrasOnly = process.argv.includes('--extras-only');
const out = extrasOnly ? JSON.parse(await fs.readFile(OUT, 'utf8')) : [];
const have = new Set(out.map((p) => p.source_id));

for (const [code, category, brand] of EXTRA_CODES) {
  if (have.has(code)) continue;
  try {
    const res = await fetch(`https://world.openbeautyfacts.org/api/v2/product/${code}?fields=code,product_name,product_name_en,ingredients_text,ingredients_text_en,quantity,labels_tags,image_front_small_url,last_modified_t`, { headers: { 'User-Agent': UA } });
    const p = (await res.json()).product;
    const inci = p && (p.ingredients_text_en || p.ingredients_text);
    if (!inci) { console.warn(`  - no INCI for ${code}`); continue; }
    out.push({
      source: 'Open Beauty Facts', source_id: code,
      source_url: `https://world.openbeautyfacts.org/product/${code}`,
      brand, name: (p.product_name_en || p.product_name).trim(), category,
      quantity: p.quantity || null, inci: inci.replace(/\s+/g, ' ').trim(),
      labels: p.labels_tags || [], image_url: p.image_front_small_url || null,
      source_last_modified: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString().slice(0, 10) : null,
    });
    console.log(`  + ${brand} — ${p.product_name} (${code})`);
  } catch (e) { console.warn(`  ! ${code}: ${e.message}`); }
  await sleep(500);
}

for (const [category, brand, terms, must] of (extrasOnly ? [] : CURATED)) {
  try {
    const hit = pick(await search(terms), brand, must);
    if (!hit) { console.warn(`  - not found with INCI: ${brand} / ${terms}`); continue; }
    const p = hit.p;
    out.push({
      source: 'Open Beauty Facts',
      source_id: p.code,
      source_url: `https://world.openbeautyfacts.org/product/${p.code}`,
      brand,
      name: (p.product_name_en || p.product_name).trim(),
      category,
      quantity: p.quantity || null,
      inci: hit.inci.replace(/\s+/g, ' ').trim(),
      labels: p.labels_tags || [],
      image_url: p.image_front_small_url || null,
      source_last_modified: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString().slice(0, 10) : null,
    });
    console.log(`  + ${brand} — ${p.product_name} (${p.code})`);
  } catch (e) {
    console.warn(`  ! ${brand} / ${terms}: ${e.message}`);
  }
  await sleep(700); // be polite to the free API
}

await fs.writeFile(OUT, JSON.stringify(out, null, 2));
console.log(`\nWrote ${out.length} products to ${OUT}`);
