import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { db, json } from '../db.js';
import { config } from '../config.js';
import { ProfileSchema, profileFlags } from '../services/profile.js';
import { geocode, getEnvironment } from '../services/environment.js';
import { envFlags, skinImpacts } from '../services/skinImpact.js';
import { buildPlan, loadProducts, publicProduct, DISCLAIMER } from '../services/recommend.js';
import { scoreProduct, explainScore, WEIGHTS } from '../services/scoring.js';
import { analyzeProduct, findConflicts, searchIngredients, publicIngredient, byId, parseInci } from '../services/ingredients.js';
import { getRates, CURRENCIES, TIERS_USD } from '../services/fx.js';
import { searchObf, fetchObfProduct } from '../services/obf.js';
import { insertProduct } from '../seed.js';
import { renderPlanPdf } from '../services/pdf.js';
import { claudeEnabled, explainPicks, researchIngredient, lookupPrice } from '../services/claude.js';

export const api = express.Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ── profile identity (anonymous UUID generated in the browser) ──
function pid(req) {
  const id = req.get('x-profile-id') || req.query.pid;
  return id && UUID.test(id) ? id : null;
}
function rowToProfile(row) {
  if (!row) return null;
  return { id: row.id, createdAt: row.created_at, updatedAt: row.updated_at, skin: json(row.skin), health: json(row.health), prefs: json(row.prefs), lifestyle: json(row.lifestyle), diet: json(row.diet), location: json(row.location) };
}
function loadProfile(req) {
  const id = pid(req);
  if (!id) return null;
  return rowToProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(id));
}
function requireProfile(req, res, next) {
  const p = loadProfile(req);
  if (!p) return res.status(404).json({ error: 'No profile found. Complete onboarding first.', code: 'NO_PROFILE' });
  req.profile = p; next();
}
const priceOverrides = (profileId) => new Map(db.prepare('SELECT product_id, amount, currency FROM price_overrides WHERE profile_id = ?').all(profileId).map((r) => [r.product_id, { amount: r.amount, currency: r.currency }]));

async function envFor(profile, req) {
  const lat = req.query.lat != null ? Number(req.query.lat) : profile?.location?.lat;
  const lon = req.query.lon != null ? Number(req.query.lon) : profile?.location?.lon;
  if (lat == null || lon == null) return null;
  try { return await getEnvironment(lat, lon); } catch (e) { return { days: [], current: null, air: null, errors: [e.message], sources: {}, hourlyToday: [] }; }
}

// ── meta ──
api.get('/meta', (req, res) => res.json({
  claude: claudeEnabled(), currencies: CURRENCIES, weights: WEIGHTS, tiersUsd: TIERS_USD, disclaimer: DISCLAIMER,
  productCount: db.prepare('SELECT COUNT(*) n FROM products').get().n,
}));

// ── profile ──
api.get('/profile', (req, res) => {
  const p = loadProfile(req);
  if (!p) return res.status(404).json({ error: 'No profile', code: 'NO_PROFILE' });
  res.json(p);
});
api.put('/profile', (req, res) => {
  const id = pid(req);
  if (!id) return res.status(400).json({ error: 'Missing or invalid X-Profile-Id header' });
  const parsed = ProfileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid profile', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
  const p = parsed.data; const now = new Date().toISOString();
  db.prepare(`INSERT INTO profiles (id, created_at, updated_at, skin, health, prefs, lifestyle, diet, location) VALUES (@id, @now, @now, @skin, @health, @prefs, @lifestyle, @diet, @location)
    ON CONFLICT(id) DO UPDATE SET updated_at=@now, skin=@skin, health=@health, prefs=@prefs, lifestyle=@lifestyle, diet=@diet, location=@location`)
    .run({ id, now, skin: JSON.stringify(p.skin), health: JSON.stringify(p.health), prefs: JSON.stringify(p.prefs), lifestyle: JSON.stringify(p.lifestyle), diet: JSON.stringify(p.diet), location: p.location ? JSON.stringify(p.location) : null });
  res.json(rowToProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(id)));
});
api.get('/profile/export', requireProfile, (req, res) => {
  const id = req.profile.id;
  res.setHeader('Content-Disposition', 'attachment; filename="glowcast-my-data.json"');
  res.json({
    exportedAt: new Date().toISOString(), profile: req.profile,
    routines: db.prepare('SELECT id, name, created_at FROM routines WHERE profile_id = ?').all(id),
    checkins: db.prepare('SELECT id, date, overall, oiliness, dryness, redness, breakouts, routine_done, notes, photo_path IS NOT NULL AS has_photo FROM checkins WHERE profile_id = ?').all(id),
    priceOverrides: db.prepare('SELECT * FROM price_overrides WHERE profile_id = ?').all(id),
  });
});
api.delete('/profile', requireProfile, (req, res) => {
  const id = req.profile.id;
  const dir = path.join(config.uploadDir, id);
  db.transaction(() => {
    db.prepare('DELETE FROM checkins WHERE profile_id = ?').run(id);
    db.prepare('DELETE FROM routines WHERE profile_id = ?').run(id);
    db.prepare('DELETE FROM price_overrides WHERE profile_id = ?').run(id);
    db.prepare('DELETE FROM ai_usage WHERE profile_id = ?').run(id);
    db.prepare('DELETE FROM profiles WHERE id = ?').run(id);
  })();
  fs.rmSync(dir, { recursive: true, force: true });
  res.json({ deleted: true, removed: ['profile', 'health flags', 'routines', 'check-ins', 'photos', 'price entries'] });
});

// ── location & environment ──
api.get('/geocode', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  res.json(await geocode(q));
}));
api.get('/environment', wrap(async (req, res) => {
  const lat = Number(req.query.lat); const lon = Number(req.query.lon);
  const env = await getEnvironment(lat, lon);
  const f = envFlags(env.days[0], env.current, env.air);
  res.json({ ...env, impacts: skinImpacts(f) });
}));

// ── plan ──
async function currentPlan(req) {
  const env = await envFor(req.profile, req);
  return buildPlan(req.profile, env, { priceOverrides: priceOverrides(req.profile.id) });
}
api.get('/plan', requireProfile, wrap(async (req, res) => res.json(await currentPlan(req))));

api.post('/plan/explain', requireProfile, wrap(async (req, res) => {
  if (!claudeEnabled()) return res.status(503).json({ error: 'Claude API key not configured — showing deterministic explanations.', code: 'AI_DISABLED' });
  const plan = await currentPlan(req);
  const picks = [];
  for (const s of [...plan.am, ...plan.pm.base, ...Object.values(plan.pm.nights)]) (s.products || []).slice(0, 3).forEach((p) => picks.push({ ...p, step: s.title }));
  const uniq = [...new Map(picks.map((p) => [p.id, p])).values()].slice(0, 20);
  const f = envFlags(null, plan.environment?.current, plan.environment?.air);
  const envSummary = Object.entries(f).filter(([, v]) => v === true).map(([k]) => k);
  const out = await explainPicks(req.profile.id, { skinType: plan.profileSummary.skinType, concerns: plan.profileSummary.concerns, envFlags: envSummary, picks: uniq });
  res.json({ explanations: out, model: config.claudeModel, label: 'AI-written explanation of the deterministic score' });
}));

api.get('/plan/pdf', requireProfile, wrap(async (req, res) => {
  let plan;
  if (req.query.routineId) {
    const r = db.prepare('SELECT data FROM routines WHERE id = ? AND profile_id = ?').get(Number(req.query.routineId), req.profile.id);
    if (!r) return res.status(404).json({ error: 'Routine not found' });
    plan = JSON.parse(r.data);
  } else plan = await currentPlan(req);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="glowcast-routine-${new Date().toISOString().slice(0, 10)}.pdf"`);
  renderPlanPdf(plan, res);
}));

api.get('/plan/reminders.ics', requireProfile, wrap(async (req, res) => {
  const plan = await currentPlan(req);
  const times = [plan.sunscreen.first, ...plan.sunscreen.reapply];
  const tz = req.profile.location?.timezone || 'UTC';
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const ev = times.map((t, i) => [
    'BEGIN:VEVENT', `UID:glowcast-spf-${i}-${req.profile.id}@glowcast`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;TZID=${tz}:${today}T${t.replace(':', '')}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${i === 0 ? 'Apply sunscreen (GlowCast)' : 'Reapply sunscreen if outdoors (GlowCast)'}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Sunscreen reminder', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="glowcast-sunscreen-reminders.ics"');
  res.send(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GlowCast//EN', ...ev, 'END:VCALENDAR'].join('\r\n'));
}));

// ── saved routines ──
api.get('/routines', requireProfile, (req, res) => res.json(db.prepare('SELECT id, name, created_at FROM routines WHERE profile_id = ? ORDER BY id DESC').all(req.profile.id)));
api.get('/routines/:id', requireProfile, (req, res) => {
  const r = db.prepare('SELECT * FROM routines WHERE id = ? AND profile_id = ?').get(Number(req.params.id), req.profile.id);
  if (!r) return res.status(404).json({ error: 'Routine not found' });
  res.json({ id: r.id, name: r.name, createdAt: r.created_at, plan: JSON.parse(r.data) });
});
api.post('/routines', requireProfile, wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80) || `Routine ${new Date().toLocaleDateString('en-GB')}`;
  const plan = await currentPlan(req);
  const info = db.prepare('INSERT INTO routines (profile_id, name, created_at, data) VALUES (?, ?, ?, ?)').run(req.profile.id, name, new Date().toISOString(), JSON.stringify(plan));
  res.status(201).json({ id: info.lastInsertRowid, name });
}));
api.delete('/routines/:id', requireProfile, (req, res) => {
  db.prepare('DELETE FROM routines WHERE id = ? AND profile_id = ?').run(Number(req.params.id), req.profile.id);
  res.json({ deleted: true });
});

// ── check-ins (photos stay on this server's disk) ──
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => { const d = path.join(config.uploadDir, req.profile.id); fs.mkdirSync(d, { recursive: true }); cb(null, d); },
    filename: (req, file, cb) => cb(null, `${Date.now()}${{ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype] || '.img'}`),
  }),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});
const rating = z.coerce.number().int().min(1).max(5).optional().nullable();
const CheckinSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), overall: rating, oiliness: rating, dryness: rating, redness: rating,
  breakouts: z.coerce.number().int().min(0).max(50).optional().nullable(), routineDone: z.enum(['am', 'pm', 'both', 'none']).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});
api.get('/checkins', requireProfile, (req, res) => {
  res.json(db.prepare('SELECT id, date, overall, oiliness, dryness, redness, breakouts, routine_done, notes, photo_path IS NOT NULL AS has_photo, env_snapshot FROM checkins WHERE profile_id = ? ORDER BY date DESC, id DESC LIMIT 400').all(req.profile.id)
    .map((r) => ({ ...r, has_photo: !!r.has_photo, env_snapshot: json(r.env_snapshot) })));
});
api.post('/checkins', requireProfile, upload.single('photo'), wrap(async (req, res) => {
  const parsed = CheckinSchema.safeParse(Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, v === '' ? null : v])));
  if (!parsed.success) { if (req.file) fs.rmSync(req.file.path, { force: true }); return res.status(400).json({ error: 'Invalid check-in', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }); }
  const c = parsed.data;
  let snap = null;
  if (req.profile.location) {
    try { const e = await getEnvironment(req.profile.location.lat, req.profile.location.lon); snap = { humidity: e.current?.humidity, uv: e.days[0]?.uvMax, aqi: e.air?.aqi, temp: e.current?.temp }; } catch { /* optional */ }
  }
  const info = db.prepare(`INSERT INTO checkins (profile_id, date, overall, oiliness, dryness, redness, breakouts, routine_done, notes, photo_path, env_snapshot, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(req.profile.id, c.date, c.overall ?? null, c.oiliness ?? null, c.dryness ?? null, c.redness ?? null, c.breakouts ?? null, c.routineDone ?? null, c.notes ?? null, req.file ? path.basename(req.file.path) : null, snap ? JSON.stringify(snap) : null, new Date().toISOString());
  res.status(201).json({ id: info.lastInsertRowid });
}));
api.get('/checkins/:id/photo', requireProfile, (req, res) => {
  const r = db.prepare('SELECT photo_path FROM checkins WHERE id = ? AND profile_id = ?').get(Number(req.params.id), req.profile.id);
  if (!r?.photo_path) return res.status(404).end();
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(path.join(config.uploadDir, req.profile.id, path.basename(r.photo_path)));
});
api.delete('/checkins/:id', requireProfile, (req, res) => {
  const r = db.prepare('SELECT photo_path FROM checkins WHERE id = ? AND profile_id = ?').get(Number(req.params.id), req.profile.id);
  if (r?.photo_path) fs.rmSync(path.join(config.uploadDir, req.profile.id, path.basename(r.photo_path)), { force: true });
  db.prepare('DELETE FROM checkins WHERE id = ? AND profile_id = ?').run(Number(req.params.id), req.profile.id);
  res.json({ deleted: true });
});

// ── products, search, analysis ──
async function scoringCtx(req) {
  const profile = loadProfile(req);
  if (!profile) return null;
  const env = await envFor(profile, req);
  return { profile, flags: profileFlags(profile), env: envFlags(env?.days?.[0], env?.current, env?.air), fx: await getRates(), overrides: priceOverrides(profile.id) };
}
function detail(p, ctx) {
  const a = p.analysis;
  const base = { ...publicProduct(p), inci: p.inci, sourceLastUpdated: null, price: p.price_amount != null ? { amount: p.price_amount, currency: p.price_currency, note: p.price_note, sourceUrl: p.price_source_url, captured: p.price_captured, origin: p.price_origin } : null };
  base.ingredients = a.matches.map((m) => {
    const ing = byId.get(m.id);
    return { ...m, what: ing.what, functions: ing.functions, evidenceBasis: ing.evidence.basis, irritancy: ing.irritancy, comedogenic: ing.comedogenic, pregnancy: ing.pregnancy, negative: !!ing.negative, suits: ing.suits, avoidIf: ing.avoidIf, cautionIf: ing.cautionIf };
  });
  base.unanalysedCount = a.unknownCount;
  base.totalIngredients = a.tokens;
  base.internalConflicts = findConflicts([p]);
  if (ctx) {
    const s = scoreProduct(p, { profile: ctx.profile, flags: ctx.flags, env: ctx.env, fx: ctx.fx, role: { category: p.category }, priceOverride: ctx.overrides.get(p.id) });
    base.match = { score: s.total, breakdown: s.breakdown, excluded: s.excluded, exclusions: s.exclusions, warnings: s.warnings, price: s.price, why: explainScore(p, s) };
  }
  return base;
}

api.get('/products', wrap(async (req, res) => {
  const ctx = await scoringCtx(req);
  let list = loadProducts();
  if (req.query.category) list = list.filter((p) => p.category === req.query.category);
  const out = list.map((p) => {
    const v = publicProduct(p);
    if (ctx) { const s = scoreProduct(p, { profile: ctx.profile, flags: ctx.flags, env: ctx.env, fx: ctx.fx, role: { category: p.category }, priceOverride: ctx.overrides.get(p.id) }); v.score = s.total; v.excluded = s.excluded; v.price = s.price; }
    else v.price = p.price_amount != null ? { amount: p.price_amount, currency: p.price_currency } : null;
    return v;
  }).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  res.json(out);
}));

api.get('/products/:id', wrap(async (req, res) => {
  const p = loadProducts().find((x) => x.id === Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json(detail(p, await scoringCtx(req)));
}));

api.get('/search', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ products: [], ingredients: [], obf: [], obfError: null });
  const s = q.toLowerCase();
  const products = loadProducts().filter((p) => `${p.brand} ${p.name}`.toLowerCase().includes(s) || s.split(/\s+/).every((w) => `${p.brand} ${p.name} ${p.category}`.toLowerCase().includes(w))).slice(0, 20).map(publicProduct);
  const ingredients = searchIngredients(q).map((i) => ({ id: i.id, name: i.name, class: i.class, evidence: i.evidence.level, what: i.what }));
  let obf = []; let obfError = null;
  if (req.query.live !== '0') {
    try {
      const have = new Set(db.prepare('SELECT source_id FROM products').all().map((r) => r.source_id));
      obf = (await searchObf(q)).filter((x) => !have.has(x.code)).slice(0, 10);
    } catch (e) { obfError = `Open Beauty Facts search unavailable: ${e.message}`; }
  }
  res.json({ products, ingredients, obf, obfError });
}));

api.post('/products/import', wrap(async (req, res) => {
  const code = String(req.body?.code || '').replace(/[^0-9a-zA-Z-]/g, '');
  const category = String(req.body?.category || '');
  if (!['cleanser', 'first_cleanser', 'serum', 'eye', 'moisturizer', 'sunscreen'].includes(category)) return res.status(400).json({ error: 'Choose a valid category' });
  const p = await fetchObfProduct(code);
  if (!p) return res.status(404).json({ error: 'Product not found on Open Beauty Facts' });
  if (!p.inci) return res.status(422).json({ error: 'This product has no ingredient list on Open Beauty Facts yet, so it cannot be analysed. You can add it at openbeautyfacts.org.' });
  insertProduct({ ...p, category });
  const row = loadProducts().find((x) => x.source_id === p.source_id);
  res.status(201).json(detail(row, await scoringCtx(req)));
}));

api.put('/products/:id/my-price', requireProfile, (req, res) => {
  const amount = Number(req.body?.amount); const currency = String(req.body?.currency || '').toUpperCase();
  if (!(amount > 0) || !/^[A-Z]{3}$/.test(currency)) return res.status(400).json({ error: 'Provide a positive amount and a 3-letter currency' });
  db.prepare('INSERT OR REPLACE INTO price_overrides (profile_id, product_id, amount, currency) VALUES (?, ?, ?, ?)').run(req.profile.id, Number(req.params.id), amount, currency);
  res.json({ saved: true });
});
api.delete('/products/:id/my-price', requireProfile, (req, res) => {
  db.prepare('DELETE FROM price_overrides WHERE profile_id = ? AND product_id = ?').run(req.profile.id, Number(req.params.id));
  res.json({ deleted: true });
});
api.post('/products/:id/price-lookup', requireProfile, wrap(async (req, res) => {
  if (!claudeEnabled()) return res.status(503).json({ error: 'Price lookup needs a Claude API key (ANTHROPIC_API_KEY).', code: 'AI_DISABLED' });
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const found = await lookupPrice(req.profile.id, { brand: p.brand, name: p.name, quantity: p.quantity, currency: req.profile.prefs.currency });
  if (!found) return res.status(404).json({ error: 'No reliable price found on the web for this exact product.' });
  db.prepare("UPDATE products SET price_amount=?, price_currency=?, price_note=?, price_source_url=?, price_captured=?, price_origin='ai-web-search' WHERE id=?")
    .run(found.amount, found.currency.toUpperCase(), [found.size, found.retailer].filter(Boolean).join(' · ') || null, found.sourceUrl, new Date().toISOString().slice(0, 10), p.id);
  res.json({ ...found, label: 'Found by AI web search — check the source link' });
}));

api.get('/compare', wrap(async (req, res) => {
  const all = loadProducts();
  const a = all.find((x) => x.id === Number(req.query.a)); const b = all.find((x) => x.id === Number(req.query.b));
  if (!a || !b) return res.status(404).json({ error: 'Pick two products to compare' });
  const ctx = await scoringCtx(req);
  const ta = new Set(parseInci(a.inci)); const tb = new Set(parseInci(b.inci));
  res.json({
    a: detail(a, ctx), b: detail(b, ctx),
    shared: [...ta].filter((x) => tb.has(x)), onlyA: [...ta].filter((x) => !tb.has(x)), onlyB: [...tb].filter((x) => !ta.has(x)),
    conflictsIfLayered: findConflicts([a, b]).filter((c) => !c.sameProduct),
  });
}));

api.post('/analyze', wrap(async (req, res) => {
  const inci = String(req.body?.inci || '').slice(0, 8000);
  const name = String(req.body?.name || 'Pasted ingredient list').slice(0, 200);
  const category = ['cleanser', 'first_cleanser', 'serum', 'eye', 'moisturizer', 'sunscreen'].includes(req.body?.category) ? req.body.category : 'serum';
  if (parseInci(inci).length < 2) return res.status(400).json({ error: 'Paste a full ingredient list (comma-separated).' });
  const pseudo = { id: 0, brand: '', name, category, inci, source: 'pasted', analysis: analyzeProduct({ name, inci, category }) };
  res.json(detail(pseudo, await scoringCtx(req)));
}));

api.get('/ingredients', (req, res) => res.json(searchIngredients(String(req.query.q || '')).map(publicIngredient)));
api.get('/ingredients/:id', (req, res) => {
  const i = byId.get(req.params.id);
  if (!i) return res.status(404).json({ error: 'Not in the curated knowledge base' });
  const products = loadProducts().filter((p) => p.analysis.matches.some((m) => m.id === i.id)).map((p) => ({ id: p.id, brand: p.brand, name: p.name, category: p.category }));
  res.json({ ...publicIngredient(i), products });
});
api.post('/ingredients/research', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (name.length < 3) return res.status(400).json({ error: 'Enter an ingredient name' });
  if (!claudeEnabled()) return res.status(503).json({ error: 'AI research needs a Claude API key. The curated knowledge base is still searchable.', code: 'AI_DISABLED' });
  res.json(await researchIngredient(pid(req), name));
}));
