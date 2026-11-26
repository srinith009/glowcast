import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_PATH = './server/data/test.db';

const { analyzeProduct, parseInci, findConflicts, concentrationsFromName } = await import('../src/services/ingredients.js');
const { scoreProduct, allergyMatches } = await import('../src/services/scoring.js');
const { profileFlags } = await import('../src/services/profile.js');
const { envFlags, skinImpacts, skinWeatherIndex } = await import('../src/services/skinImpact.js');
const { buildRotation, avoidList } = await import('../src/services/recommend.js');

const baseProfile = () => ({
  skin: { type: 'combination', concerns: ['acne', 'pigmentation'], allergies: [], currentProducts: '', retinoidExperience: 'some' },
  health: { pregnancy: 'no', conditions: [], medications: [] },
  prefs: { fragranceFree: false, vegan: false, crueltyFree: false, excludedBrands: [], budgetMax: null, currency: 'USD' },
  lifestyle: { sleepHours: 7.5, sleepQuality: 'good', wakeTime: '07:00', outdoorHours: 1, commute: 'car', screenHours: 6, exercise: 'light', makeup: 'never', sunscreenHabit: 'daily', smoking: 'no', waterLiters: 2 },
  diet: { pattern: 'non_vegetarian', sugar: 'weekly', dairy: 'weekly', oily: 'weekly', alcohol: 'none', caffeineCups: 1 },
  location: null,
});
const product = (over) => {
  const p = { id: Math.random(), brand: 'Test', name: 'Serum', category: 'serum', inci: 'Aqua, Glycerin', price_amount: null, ...over };
  p.analysis = analyzeProduct(p);
  return p;
};
const ctx = (profile, env = {}) => ({ profile, flags: profileFlags(profile), env, fx: { rates: { USD: 1, INR: 90, EUR: 0.9 } }, role: { category: 'serum' } });

test('INCI parsing handles bullets, headers and dots', () => {
  assert.deepEqual(parseInci('Ingredients: AQUA • GLYCERIN • NIACINAMIDE'), ['aqua', 'glycerin', 'niacinamide']);
  assert.equal(parseInci('Active ingredients: Avobenzone 3%, Homosalate 10%. Inactive ingredients: Water, Glycerin').length, 4);
});

test('whole-word matching: phenoxyethanol is not drying alcohol; benzyl alcohol is not', () => {
  const a = analyzeProduct({ name: 'X', inci: 'Aqua, Glycerin, Phenoxyethanol, Benzyl Alcohol' });
  assert.ok(!a.matches.some((m) => m.id === 'alcohol_denat'));
  const b = analyzeProduct({ name: 'X', inci: 'Alcohol Denat., Aqua, Glycerin' });
  assert.ok(b.flags.dryingAlcoholHigh);
});

test('concentrations are read from product names and labels', () => {
  assert.deepEqual(concentrationsFromName('Niacinamide 10% + Zinc 1%'), { niacinamide: 10, zinc_pca: 1 });
  assert.equal(concentrationsFromName('Skin Perfecting 2% BHA Liquid').salicylic, 2);
  const a = analyzeProduct({ name: 'Acne wash', inci: 'Salicylic Acid (2%), Water' });
  assert.equal(a.matches.find((m) => m.id === 'salicylic').concentration, 2);
});

test('sunscreen facts: SPF and UVA coverage', () => {
  const s = analyzeProduct({ name: 'Fluid SPF 50+', category: 'sunscreen', inci: 'Aqua, Homosalate, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine' });
  assert.equal(s.sun.spf, 50); assert.equal(s.sun.broadSpectrum, true);
  const u = analyzeProduct({ name: 'Lotion SPF 30', category: 'sunscreen', inci: 'Aqua, Homosalate, Octocrylene' });
  assert.equal(u.sun.broadSpectrum, false);
});

test('allergy list hard-excludes matching products', () => {
  const p = baseProfile(); p.skin.allergies = ['coconut oil'];
  const prod = product({ inci: 'Aqua, Cocos Nucifera Oil, Coconut Oil, Glycerin' });
  assert.deepEqual(allergyMatches(prod, p.skin.allergies), ['coconut oil']);
  assert.equal(scoreProduct(prod, ctx(p)).excluded, true);
});

test('pregnancy excludes retinoids but not niacinamide', () => {
  const p = baseProfile(); p.health.pregnancy = 'pregnant';
  assert.equal(scoreProduct(product({ name: 'Retinol 0.5%', inci: 'Squalane, Retinol' }), ctx(p)).excluded, true);
  assert.equal(scoreProduct(product({ name: 'Niacinamide 5%', inci: 'Aqua, Niacinamide' }), ctx(p)).excluded, false);
});

test('fragrance-free preference and sensitive skin exclude parfum', () => {
  const p = baseProfile(); p.prefs.fragranceFree = true;
  assert.equal(scoreProduct(product({ inci: 'Aqua, Glycerin, Parfum' }), ctx(p)).excluded, true);
  const s = baseProfile(); s.skin.type = 'sensitive';
  assert.equal(scoreProduct(product({ inci: 'Aqua, Glycerin, Linalool' }), ctx(s)).excluded, true);
});

test('Match Score is bounded 0–100 and breakdown sums to total', () => {
  const r = scoreProduct(product({ name: 'Niacinamide 10% + Zinc 1%', inci: 'Aqua, Niacinamide, Zinc PCA, Glycerin', price_amount: 6, price_currency: 'USD' }), ctx(baseProfile()));
  const sum = Object.values(r.breakdown).reduce((a, b) => a + b.score, 0);
  assert.equal(sum, r.total); assert.ok(r.total >= 0 && r.total <= 100);
});

test('rich moisturiser scores higher on a dry day than on a humid day', () => {
  const p = baseProfile(); p.skin.type = 'dry';
  const rich = product({ category: 'moisturizer', name: 'Barrier Cream', inci: 'Aqua, Petrolatum, Glycerin, Ceramide NP, Cholesterol' });
  const c = (env) => ({ ...ctx(p, env), role: { category: 'moisturizer' } });
  const dry = scoreProduct(rich, c(envFlags({ humidityMean: 25, dewPointMean: -2, humidityMin: 18 })));
  const humid = scoreProduct(rich, c(envFlags({ humidityMean: 85, dewPointMean: 23, tempMax: 33 })));
  assert.ok(dry.breakdown.environment.score > humid.breakdown.environment.score);
});

test('conflict detection: retinoid + AHA flagged, cleanser ignored', () => {
  const r = product({ name: 'Retinol 0.5%', inci: 'Squalane, Retinol' });
  const g = product({ name: 'Glycolic Acid 7%', inci: 'Aqua, Glycolic Acid' });
  const c = product({ category: 'cleanser', name: 'SA cleanser', inci: 'Aqua, Salicylic Acid' });
  const out = findConflicts([r, g, c]);
  assert.equal(out.length, 1); assert.equal(out[0].severity, 'high');
});

test('rotation: no retinoids in pregnancy; fewer with short sleep', () => {
  const p = baseProfile(); p.health.pregnancy = 'pregnant';
  assert.equal(buildRotation(p, profileFlags(p)).retinoidNights, 0);
  const s = baseProfile(); s.lifestyle.sleepHours = 5;
  assert.ok(buildRotation(s, profileFlags(s)).retinoidNights < buildRotation(baseProfile(), profileFlags(baseProfile())).retinoidNights);
  const t = buildRotation(baseProfile(), profileFlags(baseProfile())).template;
  assert.equal(t.length, 7);
});

test('environment translation', () => {
  const f = envFlags({ uvMax: 9, humidityMean: 30, dewPointMean: 2, air: { aqiMax: 160, pm25Mean: 60 } });
  assert.ok(f.uvVeryHigh && f.dry && f.pollution);
  const factors = skinImpacts(f).map((i) => i.factor);
  assert.ok(factors.includes('UV') && factors.includes('Air quality') && factors.includes('Humidity'));
});

test('avoid list reflects isotretinoin and rosacea', () => {
  const p = baseProfile(); p.health.medications = ['isotretinoin']; p.health.conditions = ['rosacea'];
  const items = avoidList(p, profileFlags(p)).map((a) => a.ingredient).join(' | ');
  assert.match(items, /exfoliating acids/); assert.match(items, /menthol/);
});

test('skin weather index: calm day low, harsh day high, one bad factor raises it', () => {
  const calm = skinWeatherIndex(envFlags({ uvMax: 2, humidityMean: 55, dewPointMean: 14, tempMax: 24, windMax: 8, air: { aqiMax: 30 } }));
  const harsh = skinWeatherIndex(envFlags({ uvMax: 11, humidityMean: 20, dewPointMean: -3, tempMax: 36, windMax: 45, air: { aqiMax: 220 } }));
  assert.ok(calm.score < 25 && calm.level === 'Calm');
  assert.ok(harsh.score > 75 && harsh.level === 'Severe');
  const smog = skinWeatherIndex(envFlags({ uvMax: 4, humidityMean: 68, tempMax: 22, air: { aqiMax: 186 } }));
  assert.equal(smog.level, 'High'); // one severe factor is enough
});

test('key-actives-only products: scored on named actives, flagged, and hidden when a full check matters', () => {
  const p = product({ name: '10% Niacinamide Serum', inci: '', key_actives: [{ id: 'niacinamide', label: 'Niacinamide', pct: 10, source: 'product name' }, { id: 'zinc_pca', label: 'Zinc PCA', pct: null, source: 'brand description' }], claims: {} });
  assert.equal(p.analysis.partial, true);
  assert.deepEqual(p.analysis.keyActives.sort(), ['niacinamide', 'zinc_pca']);
  const ok = scoreProduct(p, ctx(baseProfile()));
  assert.equal(ok.excluded, false);
  assert.ok(ok.breakdown.safety.cons.some((r) => /not checked/.test(r)));
  const full = product({ name: '10% Niacinamide Serum', inci: 'Aqua, Niacinamide, Zinc PCA, Glycerin, Phenoxyethanol' });
  assert.ok(scoreProduct(full, ctx(baseProfile())).breakdown.safety.score > ok.breakdown.safety.score);
  for (const change of [
    (pr) => { pr.skin.allergies = ['coconut oil']; },
    (pr) => { pr.health.pregnancy = 'pregnant'; },
    (pr) => { pr.health.medications = ['isotretinoin']; },
    (pr) => { pr.prefs.fragranceFree = true; },
    (pr) => { pr.prefs.vegan = true; },
  ]) {
    const pr = baseProfile(); change(pr);
    const s = scoreProduct(p, ctx(pr));
    assert.equal(s.excluded, true);
    assert.match(s.exclusions.join(' '), /full ingredient list/);
  }
  // a brand fragrance-free claim keeps it for fragrance-free users
  const ff = product({ name: 'Gentle Cleanser', category: 'cleanser', inci: '', key_actives: [], claims: { fragranceFree: true } });
  const pr = baseProfile(); pr.prefs.fragranceFree = true;
  assert.equal(scoreProduct(ff, ctx(pr)).excluded, false);
});

test('key-actives-only sunscreen uses the label SPF and PA rating', () => {
  const s = product({ name: 'Aqua Gel Sunscreen SPF 50 PA++++', category: 'sunscreen', inci: '', key_actives: [], claims: { spf: 50, broadSpectrum: true } });
  assert.equal(s.analysis.sun.spf, 50);
  assert.equal(s.analysis.sun.broadSpectrum, true);
  const r = scoreProduct(s, { ...ctx(baseProfile()), role: { category: 'sunscreen' } });
  assert.ok(r.breakdown.efficacy.pros.some((x) => /SPF 50/.test(x)));
  assert.ok(r.breakdown.efficacy.pros.some((x) => /PA\+\+\+/.test(x)) || r.breakdown.efficacy.reasons.some((x) => /PA\+\+\+/.test(x)));
});
