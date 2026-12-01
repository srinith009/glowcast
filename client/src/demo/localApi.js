/**
 * In-browser "backend" for the GlowCast demo build (a single self-contained page).
 * It runs the SAME engine modules as the server (ingredients, scoring, recommend, skinImpact, profile, pdf),
 * with product data embedded and state kept in this browser's localStorage.
 * Live weather can't be fetched from a sandboxed page, so weather/AQI come from snapshots captured with the
 * build, plus an optional "simulate conditions" panel to test how the routine adapts.
 */
import catalogue from '../../../server/data/products.json';
import { REFS, INGREDIENT_REFS } from '../../../server/data/research.js';
import snapshots from './snapshots.json';
import { assetUrl } from '../lib/env.js';
import { store } from './shims/db.js';
import { analyzeProduct, findConflicts, searchIngredients, publicIngredient, byId, parseInci } from '../../../server/src/services/ingredients.js';
import { scoreProduct, explainScore, WEIGHTS } from '../../../server/src/services/scoring.js';
import { ProfileSchema, profileFlags } from '../../../server/src/services/profile.js';
import { envFlags, skinImpacts, skinWeatherIndex } from '../../../server/src/services/skinImpact.js';
import { buildPlan, loadProducts as loadAll, publicProduct, DISCLAIMER } from '../../../server/src/services/recommend.js';
import { marketOf } from '../../../server/src/services/markets.js';
import { aqiCategory, uvCategory, getEnvironment, geocode as liveGeocode, setIndiaIndex } from '../../../server/src/services/environment.js';
import { searchObf, fetchObfProduct } from '../../../server/src/services/obf.js';
import { renderPlanPdf } from '../../../server/src/services/pdf.js';
import { setImageResolver } from '../../../server/src/services/recommend.js';
import { buildIndex, searchPlaces } from '../../../server/src/services/places.js';

// Product photos: static files in /photos (unpacked at build time from server/data/photos/photos.pack)
import PHOTO_INDEX from '../../../server/data/photos/photos.index.json';
setImageResolver((p) => (PHOTO_INDEX[p.source_id] ? assetUrl(`photos/${p.source_id}.webp`) : p.image_url || null));

// India area / PIN gazetteer, shipped beside the page as CSV files and loaded on first search
let placesIndex = null;
async function places() {
  if (placesIndex) return placesIndex;
  const [a, b] = await Promise.all(['in_places.csv', 'in_districts.csv'].map((f) => fetch(assetUrl(f)).then((r) => { if (!r.ok) throw new Error('Area list unavailable'); return r.text(); })));
  placesIndex = buildIndex(a, b);
  setIndiaIndex(placesIndex);
  return placesIndex;
}
import { getRates, CURRENCIES, TIERS_USD } from './shims/fx.js';

// ── products (same pipeline as server/src/seed.js) ──
let nextId = 1;
const now = new Date().toISOString();
for (const p of catalogue) {
  const price = p.price;
  store.products.push({
    id: nextId++, source: p.source, source_id: p.source_id, source_url: p.source_url, brand: p.brand, name: p.name, category: p.category,
    quantity: p.quantity || null, inci: p.inci, inci_source: p.inci_source, key_actives: p.key_actives, claims: p.claims, labels: '[]', image_url: null,
    price_amount: price?.amount ?? null, price_currency: price?.currency ?? null, price_note: price?.note ?? null, price_source_url: price?.source_url ?? null,
    price_captured: price?.captured ?? null, price_origin: price ? 'brand' : null, sponsored: 0, affiliate_url: null,
    markets: p.markets ? JSON.stringify(p.markets) : null, local_prices: p.local_prices ? JSON.stringify(p.local_prices) : null,
    analysis: JSON.stringify(analyzeProduct(p)), created_at: now,
  });
}

function addProduct(p) {
  const row = {
    id: nextId++, source: p.source, source_id: p.source_id, source_url: p.source_url, brand: p.brand, name: p.name, category: p.category,
    quantity: p.quantity || null, inci: p.inci, labels: JSON.stringify(p.labels || []), image_url: p.image_url || null,
    price_amount: null, price_currency: null, price_note: null, price_source_url: null, price_captured: null, price_origin: null, sponsored: 0, affiliate_url: null,
    analysis: JSON.stringify(analyzeProduct(p)), created_at: new Date().toISOString(),
  };
  store.products.push(row);
  return row;
}

// ── persisted state (this browser only) ──
const KEY = 'glowcast-demo-state';
let mem = null;
const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { mem = {}; } mem.routines ||= []; mem.checkins ||= []; mem.prices ||= {}; return mem; };
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* storage full or blocked: keep in memory */ } };

try { (JSON.parse(localStorage.getItem('glowcast-demo-state'))?.imported || []).forEach(addProduct); } catch { /* none */ }

// Products sold where the user lives (India: Indian brands; US/UK/CA/AU: global brands)
const loadProducts = () => loadAll(marketOf(load().profile?.location));

class HttpError extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }
const need = () => { const s = load(); if (!s.profile) throw new HttpError(404, 'No profile found. Complete onboarding first.', 'NO_PROFILE'); return s.profile; };

// ── environment: nearest snapshot city + optional simulated conditions ──
const dist = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180));
const envCache = new Map();
async function baseEnvironment(loc) {
  const key = `${loc.lat},${loc.lon}`;
  if (envCache.has(key) && Date.now() - envCache.get(key).at < 10 * 60_000) return envCache.get(key).env;
  let env;
  try {
    env = await getEnvironment(loc.lat, loc.lon);
    env.live = true;
    env.errors = env.errors || [];
  } catch {
    const city = snapshots.cities.reduce((best, c) => (dist(c, loc) < dist(best, loc) ? c : best), snapshots.cities[0]);
    const km = Math.round(dist(city, loc) * 111);
    env = structuredClone(city.env); env.live = false;
    const captured = new Date(snapshots.capturedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    env.errors = [`Live weather isn't reachable here, so this is a saved reading for ${city.name}${km > 5 ? ` (${km} km away)` : ''} from ${captured}.`];
  }
  envCache.set(key, { at: Date.now(), env });
  return env;
}

export async function environmentFor(loc) {
  if (!loc) return null;
  const env = structuredClone(await baseEnvironment(loc));
  const sim = load().conditions;
  if (sim?.enabled) {
    const { humidity, uv, aqi, temp, wind } = sim;
    const dew = Math.round((temp - (100 - humidity) / 5) * 10) / 10; // standard approximation
    if (env.current) Object.assign(env.current, { humidity, dewPoint: dew, temp, feelsLike: temp, wind, uvCategory: uvCategory(uv) });
    if (env.air) Object.assign(env.air, { aqi, pm25: Math.round(aqi * 0.42), category: aqiCategory(aqi) });
    env.days = env.days.map((d) => ({ ...d, humidityMean: humidity, humidityMin: Math.max(5, humidity - 12), dewPointMean: dew, uvMax: uv, tempMax: temp, tempMin: temp - 6, windMax: wind, air: { ...(d.air || {}), aqiMax: aqi, aqiMean: aqi, pm25Mean: Math.round(aqi * 0.42) } }));
    const peak = Math.max(0.1, ...env.hourlyToday.map((h) => h.uv || 0));
    env.hourlyToday = env.hourlyToday.map((h) => ({ ...h, uv: Math.round(((h.uv || 0) * uv) / peak * 10) / 10 }));
    env.simulated = true;
  }
  return env;
}

const ctxFor = async () => {
  const profile = load().profile;
  if (!profile) return null;
  const env = await environmentFor(profile.location);
  return { profile, flags: profileFlags(profile), env: envFlags(env?.days?.[0], env?.current, env?.air), fx: await getRates(), overrides: overrides() };
};
const overrides = () => new Map(Object.entries(load().prices).map(([k, v]) => [Number(k), v]));

function detail(p, ctx) {
  const a = p.analysis;
  const base = { ...publicProduct(p), inci: p.inci, price: p.price_amount != null ? { amount: p.price_amount, currency: p.price_currency, note: p.price_note, sourceUrl: p.price_source_url, captured: p.price_captured, origin: p.price_origin } : null };
  base.ingredients = a.matches.map((m) => { const ing = byId.get(m.id); return { ...m, what: ing.what, functions: ing.functions, evidenceBasis: ing.evidence.basis, irritancy: ing.irritancy, comedogenic: ing.comedogenic, pregnancy: ing.pregnancy, negative: !!ing.negative, suits: ing.suits, avoidIf: ing.avoidIf, cautionIf: ing.cautionIf }; });
  base.unanalysedCount = a.unknownCount; base.totalIngredients = a.tokens; base.internalConflicts = findConflicts([p]);
  base.partial = !!a.partial; base.inciSource = p.inci_source || null;
  if (ctx) {
    const s = scoreProduct(p, { profile: ctx.profile, flags: ctx.flags, env: ctx.env, fx: ctx.fx, role: { category: p.category }, priceOverride: ctx.overrides.get(p.id) });
    base.match = { score: s.total, breakdown: s.breakdown, excluded: s.excluded, exclusions: s.exclusions, warnings: s.warnings, price: s.price, why: explainScore(p, s) };
  }
  return base;
}

async function plan() { const p = need(); return buildPlan(p, await environmentFor(p.location), { priceOverrides: overrides(), checkins: load().checkins }); }

// ── downloads via the artifact "downloads" capability ──
async function save(filename, data) {
  const dl = window.claude?.use ? await window.claude.use('downloads') : null;
  if (!dl) {
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000); return;
  }
  try { await dl.save({ filename, data }); } catch (e) { if (e?.code === 'declined') return; throw new HttpError(500, e?.message || 'Download failed'); }
}
let pdfkitLoading = null;
const loadPdfkit = () => pdfkitLoading ||= new Promise((res, rej) => {
  if (window.PDFDocument) return res(window.PDFDocument);
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/pdfkit@0.17.2/js/pdfkit.standalone.js';
  s.onload = () => res(window.PDFDocument); s.onerror = () => { pdfkitLoading = null; rej(new HttpError(503, 'Could not load the PDF library.')); }; document.head.appendChild(s);
});
async function pdfBlob(p) {
  const Doc = await loadPdfkit();
  return new Promise((res) => { const chunks = []; const doc = renderPlanPdf(p, null, Doc); doc.on('data', (c) => chunks.push(c)); doc.on('end', () => res(new Blob(chunks, { type: 'application/pdf' }))); });
}

function resizePhoto(file) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, 480 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.75)); };
    img.onerror = () => rej(new HttpError(400, 'Could not read that image.')); img.src = url;
  });
}

// ── router ──
export { save as saveFile };
export async function localApi(path, { method = 'GET', body, form } = {}) {
  const url = new URL(path, 'http://demo'); const q = url.searchParams; const parts = url.pathname.split('/').filter(Boolean);
  const s = load();
  const route = `${method} /${parts.map((x) => (/^\d+$/.test(x) ? ':id' : x)).join('/')}`;
  const id = Number(parts.find((x) => /^\d+$/.test(x)));

  switch (route) {
    case 'GET /meta': return { claude: false, demo: false, currencies: CURRENCIES, weights: WEIGHTS, tiersUsd: TIERS_USD, disclaimer: DISCLAIMER, productCount: loadProducts().length };
    case 'GET /profile': return need();
    case 'PUT /profile': {
      const r = ProfileSchema.safeParse(body);
      if (!r.success) throw new HttpError(400, 'Invalid profile');
      const t = new Date().toISOString();
      s.profile = { id: 'demo', createdAt: s.profile?.createdAt || t, updatedAt: t, ...r.data }; persist(); return s.profile;
    }
    case 'DELETE /profile': mem = { routines: [], checkins: [], prices: {} }; try { localStorage.removeItem(KEY); } catch { /* ignore */ } return { deleted: true, removed: ['profile', 'health flags', 'routines', 'check-ins', 'photos', 'price entries'] };
    case 'GET /profile/export': need(); await save('glowcast-my-data.json', JSON.stringify({ exportedAt: new Date().toISOString(), ...s }, null, 2)); return { ok: true };
    case 'GET /geocode': {
      const t = (q.get('q') || '').trim();
      await places();
      try { const r = await liveGeocode(t); if (r.length || /^\d+$/.test(t)) return r; } catch { /* fall through */ }
      const india = searchPlaces(placesIndex, t, 8);
      if (/^\d+$/.test(t)) return india;
      const world = snapshots.cities.filter((c) => c.country !== 'India' && c.name.toLowerCase().startsWith(t.toLowerCase())).map(({ env, ...c }) => ({ ...c, label: c.name })); // eslint-disable-line no-unused-vars
      return [...india, ...world];
    }
    case 'GET /environment': {
      const env = await environmentFor({ lat: Number(q.get('lat')), lon: Number(q.get('lon')), name: '' });
      const f = envFlags(env.days[0], env.current, env.air);
      return { ...env, impacts: skinImpacts(f), index: skinWeatherIndex(f) };
    }
    case 'GET /demo/cities': return snapshots.cities.map(({ env, ...c }) => ({ ...c, countryCode: c.countryCode || (c.country === 'India' ? 'IN' : null) })); // eslint-disable-line no-unused-vars
    case 'GET /demo/conditions': return s.conditions || null;
    case 'PUT /demo/conditions': s.conditions = body; persist(); return body;
    case 'GET /plan': return plan();
    case 'GET /plan/pdf': {
      let p; if (q.get('routineId')) { p = s.routines.find((r) => r.id === Number(q.get('routineId')))?.plan; if (!p) throw new HttpError(404, 'Routine not found'); } else p = await plan();
      await save(`glowcast-routine-${new Date().toISOString().slice(0, 10)}.pdf`, await pdfBlob(p)); return { ok: true };
    }
    case 'GET /plan/reminders.ics': throw new HttpError(501, 'Calendar files can’t be saved from this demo page. The full app offers them; your reminder times are shown above.');
    case 'GET /routines': need(); return s.routines.map(({ plan: _p, ...r }) => r); // eslint-disable-line no-unused-vars
    case 'POST /routines': { const p = await plan(); const r = { id: Date.now(), name: (body?.name || '').trim() || `Routine ${new Date().toLocaleDateString()}`, created_at: new Date().toISOString(), plan: p }; s.routines.unshift(r); persist(); return { id: r.id, name: r.name }; }
    case 'DELETE /routines/:id': s.routines = s.routines.filter((r) => r.id !== id); persist(); return { deleted: true };
    case 'GET /research': return { refs: REFS, ingredients: INGREDIENT_REFS };
    case 'GET /checkins': need(); return s.checkins.map(({ photo, ...c }) => ({ ...c, has_photo: !!photo })).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    case 'POST /checkins': {
      const p = need(); const f = Object.fromEntries(form.entries()); const n = (k) => (f[k] ? Number(f[k]) : null);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '')) throw new HttpError(400, 'Invalid date');
      const env = await environmentFor(p.location);
      const c = { id: Date.now(), date: f.date, overall: n('overall'), oiliness: n('oiliness'), dryness: n('dryness'), redness: n('redness'), breakouts: f.breakouts !== undefined ? n('breakouts') : null, routine_done: f.routineDone || null, notes: f.notes || null,
        reactions: (f.reactions || '').split(',').filter((x) => ['stinging', 'redness', 'peeling', 'rash', 'dryness', 'breakouts', 'itchy_bumps'].includes(x)),
        suspects: (f.suspects || '').split(',').filter(Boolean).slice(0, 5), env_snapshot: env ? { humidity: env.current?.humidity, uv: env.days[0]?.uvMax, aqi: env.air?.aqi, temp: env.current?.temp } : null };
      if (f.photo instanceof File && f.photo.size) c.photo = await resizePhoto(f.photo);
      s.checkins.push(c); persist(); return { id: c.id };
    }
    case 'DELETE /checkins/:id': s.checkins = s.checkins.filter((c) => c.id !== id); persist(); return { deleted: true };
    case 'GET /products': {
      const ctx = await ctxFor(); let list = loadProducts(); if (q.get('category')) list = list.filter((p) => p.category === q.get('category'));
      return list.map((p) => { const v = publicProduct(p); if (ctx) { const r = scoreProduct(p, { ...ctx, role: { category: p.category }, priceOverride: ctx.overrides.get(p.id) }); v.score = r.total; v.excluded = r.excluded; v.price = r.price; } else v.price = p.price_amount != null ? { amount: p.price_amount, currency: p.price_currency } : null; return v; }).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    }
    case 'GET /products/:id': { const p = loadProducts().find((x) => x.id === id); if (!p) throw new HttpError(404, 'Product not found'); return detail(p, await ctxFor()); }
    case 'GET /search': {
      const t = (q.get('q') || '').trim().toLowerCase(); if (t.length < 2) return { products: [], ingredients: [], obf: [], obfError: null };
      const products = loadProducts().filter((p) => t.split(/\s+/).every((w) => `${p.brand} ${p.name} ${p.category} ${p.inci || ''} ${(p.key_actives || []).map((k) => k.label).join(' ')}`.toLowerCase().includes(w))).slice(0, 30)
        .map((p) => ({ ...publicProduct(p), price: p.price_amount != null ? { amount: p.price_amount, currency: p.price_currency } : null }));
      const ingredients = searchIngredients(t).map((i) => ({ id: i.id, name: i.name, class: i.class, evidence: i.evidence.level, what: i.what }));
      let obf = []; let obfError = null;
      try { const have = new Set(store.products.map((p) => p.source_id)); obf = (await searchObf(t)).filter((x) => !have.has(x.code)).slice(0, 10); }
      catch { obfError = 'Open Beauty Facts search is not reachable from here.'; }
      return { products, ingredients, obf, obfError };
    }
    case 'POST /products/import': {
      const code = String(body?.code || '').replace(/[^0-9a-zA-Z-]/g, '');
      const raw = await fetchObfProduct(code).catch(() => null);
      if (!raw) throw new HttpError(404, 'Could not load this product from Open Beauty Facts.');
      if (!raw.inci) throw new HttpError(422, 'This product has no ingredient list on Open Beauty Facts yet, so it cannot be analysed.');
      const rec = { ...raw, category: body.category };
      s.imported = [...(s.imported || []).filter((x) => x.source_id !== rec.source_id), rec]; persist();
      const row = addProduct(rec);
      return detail({ ...row, labels: [], analysis: JSON.parse(row.analysis), image: row.image_url }, await ctxFor());
    }
    case 'PUT /products/:id/my-price': { const a = Number(body?.amount); if (!(a > 0)) throw new HttpError(400, 'Provide a positive amount'); s.prices[id] = { amount: a, currency: body.currency }; persist(); return { saved: true }; }
    case 'DELETE /products/:id/my-price': delete s.prices[id]; persist(); return { deleted: true };
    case 'GET /compare': {
      const all = loadProducts(); const A = all.find((x) => x.id === Number(q.get('a'))); const B = all.find((x) => x.id === Number(q.get('b')));
      if (!A || !B) throw new HttpError(404, 'Pick two products to compare');
      const ctx = await ctxFor(); const ta = new Set(parseInci(A.inci)); const tb = new Set(parseInci(B.inci));
      return { a: detail(A, ctx), b: detail(B, ctx), shared: [...ta].filter((x) => tb.has(x)), onlyA: [...ta].filter((x) => !tb.has(x)), onlyB: [...tb].filter((x) => !ta.has(x)), conflictsIfLayered: findConflicts([A, B]).filter((c) => !c.sameProduct) };
    }
    case 'POST /analyze': {
      const inci = String(body?.inci || ''); const category = body?.category || 'serum';
      if (parseInci(inci).length < 2) throw new HttpError(400, 'Paste a full ingredient list (comma-separated).');
      return detail({ id: 0, brand: '', name: 'Pasted ingredient list', category, inci, source: 'pasted', analysis: analyzeProduct({ name: '', inci, category }) }, await ctxFor());
    }
    case 'GET /ingredients': return searchIngredients(q.get('q') || '').map(publicIngredient);
    default:
      if (method === 'GET' && parts[0] === 'ingredients' && parts[1]) {
        const i = byId.get(parts[1]); if (!i) throw new HttpError(404, 'Not in the curated knowledge base');
        return { ...publicIngredient(i), products: loadProducts().filter((p) => p.analysis.matches.some((m) => m.id === i.id)).map((p) => ({ id: p.id, brand: p.brand, name: p.name, category: p.category })) };
      }
      if (route === 'POST /ingredients/research' || route === 'POST /products/:id/price-lookup' || route === 'POST /plan/explain') throw new HttpError(503, 'AI features need the full app with a Claude API key.', 'AI_DISABLED');
      throw new HttpError(404, `Not available in the demo: ${route}`);
  }
}

export const photoUrl = (id) => load().checkins.find((c) => c.id === id)?.photo || '';
