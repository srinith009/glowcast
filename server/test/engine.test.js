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

const { learnFromCheckins } = await import('../src/services/personal.js');
const { seasonFor, deepCompleteness } = await import('../src/services/profile.js');
const { REFS, INGREDIENT_REFS } = await import('../data/research.js');

test('research library: every referenced study exists and links to PubMed', () => {
  for (const ids of Object.values(INGREDIENT_REFS)) for (const id of ids) assert.ok(REFS[id], id);
  for (const r of Object.values(REFS)) { assert.match(r.url, /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/$/); assert.ok(r.finding.length > 20); }
});

test('deeper profile: past reactions exclude or soften matching actives, with proof', () => {
  const retinol = product({ name: 'Retinol 0.3% Serum', inci: 'Aqua, Squalane, Retinol, Glycerin, Phenoxyethanol' });
  const pr = baseProfile(); pr.deep = { reactions: { retinoid: 'bad' } };
  const s = scoreProduct(retinol, ctx(pr));
  assert.equal(s.excluded, true);
  assert.deepEqual(s.exclusionProof['You had a bad reaction to retinoids before'], ['mukherjee2006']);
  const mild = baseProfile(); mild.deep = { reactions: { retinoid: 'mild' } };
  const m = scoreProduct(retinol, ctx(mild));
  assert.equal(m.excluded, false);
  assert.ok(m.breakdown.skinType.cons.some((x) => /irritated you a little/.test(x)));
  const bak = product({ name: 'Bakuchiol Serum', inci: 'Aqua, Squalane, Bakuchiol, Glycerin' });
  assert.ok(scoreProduct(bak, ctx(mild)).breakdown.skinType.proof['Bakuchiol: similar anti-aging results to retinol with less stinging']);
});

test('skin that marks easily: strong acids score lower, mark-fading actives higher', () => {
  const peel = product({ name: '30% AHA Peeling Solution', inci: 'Glycolic Acid (30%), Aqua, Salicylic Acid' });
  const base = baseProfile(); const pih = baseProfile(); pih.deep = { fitzpatrick: '5', darkMarks: 'yes' };
  assert.ok(scoreProduct(peel, ctx(pih)).breakdown.skinType.score < scoreProduct(peel, ctx(base)).breakdown.skinType.score);
  const nia = product({ name: 'Niacinamide 5% Serum', inci: 'Aqua, Niacinamide, Glycerin' });
  assert.ok(scoreProduct(nia, ctx(pih)).breakdown.concerns.score >= scoreProduct(nia, ctx(base)).breakdown.concerns.score);
});

test('check-in learning: a suspected product is paused, its active type softened, retinoid nights reduced', () => {
  const ret = product({ name: 'Retinol Serum', inci: 'Aqua, Retinol, Glycerin' }); ret.id = 7; ret.source_id = 'x-retinol';
  const other = product({ name: 'Retinal Serum', inci: 'Aqua, Retinal, Glycerin' }); other.id = 8; other.source_id = 'x-retinal';
  const learned = learnFromCheckins([{ date: '2026-11-20', reactions: ['stinging', 'redness'], suspects: ['x-retinol'] }], [ret, other], '2026-11-26');
  assert.ok(learned.blocked.has(7));
  assert.ok(learned.classPenalty.has('retinoid'));
  const pr = baseProfile();
  const s = scoreProduct(ret, { ...ctx(pr), learned });
  assert.equal(s.excluded, true);
  const s2 = scoreProduct(other, { ...ctx(pr), learned });
  assert.equal(s2.excluded, false);
  assert.ok(s2.breakdown.skinType.cons.some((x) => /recently reacted/.test(x)));
  const flags = profileFlags(pr);
  const before = buildRotation(pr, flags, []).retinoidNights;
  const after = buildRotation(pr, flags, [], { learned }).retinoidNights;
  assert.ok(after < before);
  // old check-ins (over 4 weeks) are ignored
  assert.equal(learnFromCheckins([{ date: '2026-09-01', reactions: ['stinging'], suspects: ['x-retinol'] }], [ret], '2026-11-26').blocked.size, 0);
});

test('season and accuracy meter', () => {
  assert.equal(seasonFor('2026-07-10', 19.07, 72.88).season, 'monsoon');
  assert.equal(seasonFor('2026-01-10', 28.6, 77.2).season, 'winter');
  assert.equal(seasonFor('2026-01-10', -33.9, 151.2).season, 'summer');
  const p = baseProfile();
  assert.equal(deepCompleteness(p).answered, 0);
  p.deep = { ageGroup: '25_34', stress: 'high', fitzpatrick: '4' };
  assert.ok(deepCompleteness(p).accuracy > deepCompleteness(baseProfile()).accuracy);
});

test('markets: country detection, currency and which products show where', async () => {
  const { marketOf, currencyFor, inMarket } = await import('../src/services/markets.js');
  assert.equal(marketOf({ lat: 17.4, lon: 78.4, name: 'Banjara Hills', country: 'India' }), 'IN');
  assert.equal(marketOf({ lat: 17.4, lon: 78.4, name: 'Old saved area' }), 'IN');            // pre-country saved areas
  assert.equal(marketOf({ lat: 51.5, lon: -0.1, country: 'United Kingdom', countryCode: 'GB' }), 'GB');
  assert.equal(marketOf({ lat: 40.7, lon: -74, country: 'United States' }), 'US');
  assert.equal(marketOf({ lat: 52.5, lon: 13.4, country: 'Germany', countryCode: 'DE' }), 'INTL');
  assert.equal(marketOf(null), null);
  assert.equal(currencyFor({ countryCode: 'AU' }), 'AUD');
  assert.equal(currencyFor({ countryCode: 'DE' }), 'EUR');
  assert.equal(currencyFor({ country: 'India' }), 'INR');
  assert.ok(inMarket(['US', 'GB', 'CA', 'AU'], 'INTL'));
  assert.ok(!inMarket(['US'], 'INTL'));          // US-only formulas (FDA sunscreens) are not shown elsewhere
  assert.ok(!inMarket(['IN'], 'GB'));
  assert.ok(inMarket(null, 'GB'));               // user-imported products show everywhere

  const { seedProducts } = await import('../src/seed.js');
  const { loadProducts } = await import('../src/services/recommend.js');
  seedProducts({ force: true });
  const india = loadProducts('IN'); const uk = loadProducts('GB'); const us = loadProducts('US');
  assert.ok(india.length >= 400 && india.every((p) => p.markets.includes('IN')));
  assert.ok(uk.length > 100 && uk.every((p) => !p.markets || p.markets.includes('GB')));
  assert.ok(!uk.some((p) => p.brand === 'Minimalist'));            // Indian brands stay in India
  for (const m of [uk, us, loadProducts('CA'), loadProducts('AU')]) {
    for (const cat of ['cleanser', 'serum', 'moisturizer', 'sunscreen']) assert.ok(m.filter((p) => p.category === cat).length >= 4, cat);
  }
  // The Ordinary's UK site price replaces the US price in the UK
  const niaUk = uk.find((p) => p.brand === 'The Ordinary' && /Niacinamide 10%/.test(p.name));
  const niaUs = us.find((p) => p.brand === 'The Ordinary' && /Niacinamide 10%/.test(p.name));
  assert.equal(niaUk.price_currency, 'GBP'); assert.equal(niaUs.price_currency, 'USD');
  // every global sunscreen states its SPF
  for (const m of ['US', 'GB', 'CA', 'AU']) for (const p of loadProducts(m).filter((x) => x.category === 'sunscreen')) assert.ok(p.analysis.sun?.spf >= 15, `${m} ${p.name}`);
});
