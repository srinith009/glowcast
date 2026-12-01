import { db, json } from '../db.js';
import { byId, findConflicts } from './ingredients.js';
import { scoreProduct, explainScore } from './scoring.js';
import { profileFlags, deepCompleteness, seasonFor } from './profile.js';
import { learnFromCheckins } from './personal.js';
import { envFlags, skinImpacts, alertLevel, skinWeatherIndex } from './skinImpact.js';
import { getRates } from './fx.js';
import { inMarket, marketOf, marketLabel } from './markets.js';
import PHOTO_CREDITS from '../../data/photo-credits.json' with { type: 'json' };

export const DISCLAIMER = 'GlowCast gives general skincare information, not medical advice. It cannot diagnose or treat skin conditions. See a dermatologist for persistent, painful, spreading or severe symptoms, and before using actives if you are pregnant, breastfeeding or on prescription treatment. Results vary between people and are never guaranteed.';

// Product photos: resolved by the host (server: file on disk; demo build: embedded data URI)
let imageFor = () => null;
export function setImageResolver(fn) { imageFor = fn; }

/**
 * Products, optionally limited to one market (see markets.js). In a market where the brand publishes its own
 * local price (for example The Ordinary's UK site), that price replaces the US one.
 */
export function loadProducts(market = null) {
  return db.prepare('SELECT * FROM products').all()
    .filter((p) => inMarket(json(p.markets, null), market))
    .map((p) => {
      const row = { ...p, labels: json(p.labels, []), analysis: json(p.analysis), markets: json(p.markets, null), image: imageFor(p), imageCredit: PHOTO_CREDITS[p.source_id] || null };
      const local = market && json(p.local_prices, null)?.[market];
      if (local) Object.assign(row, { price_amount: local.amount, price_currency: local.currency, price_note: `Price on the brand's ${marketLabel(market)} website`, price_source_url: local.source_url });
      return row;
    });
}

const has = (p, cls) => p.analysis.classes.includes(cls);
const STRONG = ['retinoid', 'aha', 'bha', 'bpo'];

/** Step roles: which products may fill them. */
const ROLES = {
  am_cleanser: { category: 'cleanser', time: 'am', filter: () => true },
  am_treatment: { category: 'serum', time: 'am', filter: (p) => !STRONG.some((c) => has(p, c)) && (p.analysis.keyActives.some((k) => ['niacinamide', 'ascorbic', 'vitc_derivative', 'azelaic', 'ferulic', 'green_tea', 'alpha_arbutin', 'tranexamic', 'hyaluronic'].includes(k))) },
  eye: { category: 'eye', time: 'any', filter: () => true },
  am_moisturizer: { category: 'moisturizer', time: 'am', filter: (p) => !p.analysis.sun },
  sunscreen: { category: 'sunscreen', time: 'am', filter: (p) => !!p.analysis.sun },
  first_cleanser: { category: 'first_cleanser', time: 'pm', filter: () => true },
  pm_cleanser: { category: 'cleanser', time: 'pm', filter: () => true },
  retinoid: { category: 'serum', time: 'pm', filter: (p) => has(p, 'retinoid') },
  exfoliant: { category: 'serum', time: 'pm', filter: (p) => (has(p, 'aha') || has(p, 'bha') || has(p, 'pha')) && !has(p, 'retinoid') && !has(p, 'vitamin_c') },
  targeted: { category: 'serum', time: 'pm', filter: (p) => !STRONG.some((c) => has(p, c)) && p.analysis.keyActives.some((k) => ['azelaic', 'niacinamide', 'alpha_arbutin', 'tranexamic'].includes(k)) },
  recovery: { category: 'serum', time: 'pm', filter: (p) => !STRONG.some((c) => has(p, c)) && !has(p, 'vitamin_c') && p.analysis.keyActives.some((k) => ['hyaluronic', 'panthenol', 'ceramides', 'centella', 'niacinamide', 'squalane'].includes(k)) },
  pm_moisturizer: { category: 'moisturizer', time: 'pm', filter: () => true },
};

function rank(roleKey, ctx, products) {
  const role = ROLES[roleKey];
  const pool = products.filter((p) => p.category === role.category && role.filter(p));
  const scored = pool.map((p) => {
    const s = scoreProduct(p, { ...ctx, role, priceOverride: ctx.priceOverrides?.get(p.id) });
    return { product: p, score: s };
  });
  const ok = scored.filter((x) => !x.score.excluded).sort((a, b) => b.score.total - a.score.total);
  const excluded = scored.filter((x) => x.score.excluded);
  const view = (x) => x && ({ ...publicProduct(x.product), score: x.score.total, breakdown: x.score.breakdown, warnings: x.score.warnings, price: x.score.price, why: explainScore(x.product, x.score) });
  const bestIn = (tier) => view(ok.find((x) => x.score.price?.tier === tier));
  return {
    top: ok.slice(0, 3).map(view),
    tiers: { budget: bestIn('budget'), mid: bestIn('mid'), premium: bestIn('premium') },
    excluded: excluded.map((x) => ({ id: x.product.id, brand: x.product.brand, name: x.product.name, reasons: x.score.exclusions })),
    poolSize: pool.length,
    _raw: ok,
  };
}

export function publicProduct(p) {
  const a = p.analysis;
  return {
    id: p.id, sourceId: p.source_id, brand: p.brand, name: p.name, category: p.category, quantity: p.quantity, source: p.source, sourceUrl: p.source_url,
    image: p.image || null, imageCredit: p.image ? (p.imageCredit || null) : null, sponsored: !!p.sponsored, affiliateUrl: p.affiliate_url || null,
    texture: a.texture, sun: a.sun, ingredientsChecked: !a.partial,
    keyActives: a.keyActives.map((id) => {
      const m = a.matches.find((x) => x.id === id); const ing = byId.get(id);
      return { id, name: ing.name, concentration: m?.concentration ?? null, concentrationSource: m?.concentrationSource ?? null, evidence: ing.evidence.level, position: m?.position ?? null };
    }),
    flags: a.flags,
  };
}

// ───────────── Rotation ─────────────
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function buildRotation(profile, flags, weekEnv = [], { learned = null, season = null } = {}) {
  const c = profile.skin.concerns;
  const notes = [];
  const noteRefs = {};
  const note = (t, refs) => { notes.push(t); if (refs?.length) noteRefs[t] = refs; };
  const retinoidAllowed = !flags.has('pregnant') && !flags.has('isotretinoin') && !flags.has('rx_retinoid') && c.some((x) => ['aging', 'acne', 'pigmentation', 'dullness', 'pores'].includes(x));
  const exfoliantAllowed = !flags.has('isotretinoin') && !flags.has('rx_retinoid') && c.some((x) => ['acne', 'pores', 'dullness', 'pigmentation', 'aging'].includes(x));
  if (flags.has('pregnant')) notes.push('Retinoids are left out because of pregnancy/breastfeeding/trying to conceive. Azelaic acid and niacinamide are commonly used alternatives — confirm with your clinician.');
  if (flags.has('isotretinoin')) notes.push('No retinoids or exfoliants while on isotretinoin: focus on gentle cleansing, heavy moisturising and SPF. Follow your dermatologist\'s plan.');
  if (flags.has('rx_retinoid')) notes.push('You already use a prescription retinoid: GlowCast does not add another retinoid or acid. Ask your prescriber before combining.');

  let retN = retinoidAllowed ? { never: 2, some: 3, regular: 4 }[profile.skin.retinoidExperience] : 0;
  const dryDays = weekEnv.filter((d) => d.dry || d.windy).length;
  if (retN) {
    if (flags.has('sensitive')) { retN -= 1; notes.push('Fewer retinoid nights because your skin is sensitive.'); }
    if (flags.has('low_sleep')) { retN -= 1; notes.push('Fewer retinoid nights while you are short on sleep — a tired barrier is more reactive.'); }
    if (dryDays >= 3) { retN -= 1; notes.push(`Dry or windy air on ${dryDays} of the next 7 days, so actives are spaced out more.`); }
    if (flags.has('stress_high') && !flags.has('low_sleep')) { retN -= 1; note('One less retinoid night while stress is high — stress slows barrier repair.', ['garg2001']); }
    if (flags.has('tol_retinoid_mild') || flags.has('tol_retinoid_bad')) { retN = Math.min(retN, flags.has('tol_retinoid_bad') ? 1 : 2); note(flags.has('tol_retinoid_bad') ? 'Retinoids caused a bad reaction before, so retinoid night uses bakuchiol or skips strong retinoids.' : 'Retinoids irritated you a little before: start with 2 nights a week and build up slowly.', flags.has('tol_retinoid_bad') ? ['dhaliwal2019'] : ['mukherjee2006']); }
    if (learned?.irritationDate || learned?.classPenalty?.has('retinoid')) { retN -= 1; note(`One less retinoid night for now: you reported irritation on ${learned.irritationDate}.`, ['mukherjee2006']); }
    if (season?.season === 'winter' && dryDays < 3) { retN -= 1; note('Winter: skin is drier, so retinoid nights are spaced out a little more.', ['jiang2022']); }
    retN = Math.max(1, retN);
  }
  let exfN = 0;
  if (exfoliantAllowed) {
    exfN = (['oily', 'combination'].includes(profile.skin.type) && c.some((x) => ['acne', 'pores', 'dullness'].includes(x))) ? 2 : 1;
    if (flags.has('sensitive') || flags.has('eczema')) exfN = 1;
    if (retN + exfN > 5) exfN = 1;
    if (flags.has('tol_acids_bad')) { exfN = 0; note('No acid nights: exfoliating acids caused a bad reaction before.', ['kornhauser2010']); }
    else if (flags.has('tol_acids_mild') || flags.has('pih_prone')) { exfN = Math.min(exfN, 1); if (flags.has('pih_prone')) note('One gentle exfoliation night a week: over-exfoliating can leave dark marks on skin that marks easily.', ['davis2010', 'yin2014']); }
    if (learned?.irritationDate && exfN > 0) { exfN -= 1; note('One less exfoliation night while your skin recovers from the irritation you reported.', ['mukherjee2006']); }
  }
  const targetedWanted = c.some((x) => ['pigmentation', 'redness', 'acne'].includes(x));
  const plan = Array(7).fill('recovery');
  for (let i = 0; i < retN; i++) plan[(Math.round((i * 7) / retN) + 1) % 7] = 'retinoid';
  const free = plan.map((v, i) => i).filter((i) => plan[i] === 'recovery');
  const distance = (i) => Math.min(...plan.map((v, j) => (v === 'retinoid' ? Math.min(Math.abs(i - j), 7 - Math.abs(i - j)) : 9)));
  free.sort((a, b) => distance(b) - distance(a));
  for (let k = 0; k < exfN && k < free.length; k++) plan[free[k]] = 'exfoliant';
  if (!retN && targetedWanted) plan.forEach((v, i) => { if (v === 'recovery' && i % 2 === 0) plan[i] = 'targeted'; });

  return { template: WEEKDAYS.map((d, i) => ({ weekday: d, night: plan[i] })), retinoidNights: retN, exfoliantNights: exfN, notes, noteRefs };
}

const NIGHT_LABEL = {
  retinoid: { title: 'Retinoid night', how: 'Apply a pea-sized amount to dry skin after cleansing. Buffer with moisturiser if you feel stinging. Never on the same night as acids.' },
  exfoliant: { title: 'Exfoliation night', how: 'Apply the acid after cleansing, wait a minute, then moisturise. Skip if skin stings, is peeling or sunburnt.' },
  recovery: { title: 'Recovery night', how: 'Hydrating/barrier serum on slightly damp skin, then moisturiser. No strong actives — this is when your barrier repairs.' },
  targeted: { title: 'Targeted treatment night', how: 'Use your treatment serum (e.g. azelaic acid or niacinamide) after cleansing, then moisturise.' },
};

// ───────────── Lifestyle & diet ─────────────
export function lifestyleTips(profile, flags, { season = null } = {}) {
  const t = [];
  const L = profile.lifestyle; const D = profile.diet; const c = profile.skin.concerns;
  if (flags.has('low_sleep')) t.push({ area: 'Sleep', title: 'Protect your barrier while sleep is short', text: `You average ${L.sleepHours} h (${L.sleepQuality} quality). Short sleep is associated with slower barrier recovery and more visible signs of aging in small studies. Aim for 7–9 h; your routine uses gentler actives until sleep improves.`, evidence: 'limited', refs: ['oyetakin2015'] });
  if (c.includes('dark_circles')) t.push({ area: 'Sleep', title: 'Dark circles have several causes', text: 'Caffeine products can temporarily reduce puffiness; pigment-type circles respond better to SPF and brightening actives, and hollowness/genetics do not respond to creams. Sleeping slightly elevated may reduce morning puffiness.', evidence: 'limited' });
  if (c.includes('acne') && (D.sugar === 'daily' || D.oily === 'daily')) t.push({ area: 'Diet', title: 'Try a lower-glycaemic diet', text: 'Randomised trials found low-glycaemic-load diets reduced acne lesions over ~12 weeks. Swap sugary drinks, sweets and refined flour for whole grains, legumes and vegetables.', evidence: 'moderate', refs: ['smith2007'] });
  if (c.includes('acne') && D.dairy === 'daily') t.push({ area: 'Diet', title: 'Dairy — especially skim milk', text: 'Observational studies link milk (mostly skim) with acne; cheese and yogurt show weaker links. Consider a 6–8 week reduction and track breakouts in check-ins. Keep calcium intake adequate.', evidence: 'limited', refs: ['juhl2018'] });
  if (D.oily === 'daily' && !c.includes('acne')) t.push({ area: 'Diet', title: 'Oily/fried food', text: 'Direct evidence linking fried food to skin is limited; an overall diet rich in vegetables, fruit, fish/omega-3 sources and whole grains is associated with better skin outcomes.', evidence: 'limited' });
  if (['vegan', 'vegetarian'].includes(D.pattern)) t.push({ area: 'Diet', title: 'Watch zinc, B12 and omega-3', text: 'Plant-based diets can be low in zinc, B12 and long-chain omega-3. Legumes, seeds, nuts and (if needed) supplements recommended by a clinician help cover these.', evidence: 'limited' });
  if (['weekly', 'daily'].includes(D.alcohol)) t.push({ area: 'Diet', title: 'Alcohol and flushing', text: 'Alcohol dilates blood vessels and is a common rosacea/redness trigger; regular drinking is associated with facial aging signs in observational studies.', evidence: 'limited' });
  if (D.caffeineCups >= 5) t.push({ area: 'Diet', title: 'High caffeine intake', text: 'Heavy caffeine can worsen sleep quality, which affects skin recovery. Avoid caffeine within ~8 h of bedtime.', evidence: 'limited' });
  if (flags.has('smoker')) t.push({ area: 'Lifestyle', title: 'Smoking and skin aging', text: 'Smoking is strongly linked to premature wrinkles, dullness and slower healing. Cutting down helps; antioxidants and SPF cannot offset it.', evidence: 'strong', refs: ['morita2007'] });
  if (L.waterLiters < 1.5) t.push({ area: 'Lifestyle', title: 'Hydration', text: 'Drink to thirst (around 1.5–2.5 L/day for most adults; more in heat). Evidence that extra water improves skin hydration is limited, but dehydration does not help.', evidence: 'limited' });
  if (L.screenHours >= 8) t.push({ area: 'Lifestyle', title: 'Screens and blue light', text: 'Evidence that screen light damages skin is limited — the sun emits far more visible light. If you have melasma, a tinted sunscreen with iron oxides helps against visible light.', evidence: 'limited', refs: ['mahmoud2010', 'castanedo2014'] });
  if (flags.has('sweaty')) t.push({ area: 'Lifestyle', title: 'After workouts', text: 'Rinse or cleanse soon after heavy sweating, wear water-resistant SPF outdoors, and wash face-contact fabrics regularly.', evidence: 'limited' });
  if (profile.lifestyle.makeup !== 'never') t.push({ area: 'Lifestyle', title: 'Remove makeup every night', text: 'Use a first cleanser (micellar or oil) before your regular cleanser; never sleep in makeup.', evidence: 'limited' });
  if (['never', 'sometimes'].includes(L.sunscreenHabit)) t.push({ area: 'Habit', title: 'Daily sunscreen is your highest-impact change', text: 'Daily broad-spectrum SPF reduced skin aging in a randomised trial over 4.5 years and prevents pigmentation from worsening. Apply it every morning, even indoors near windows.', evidence: 'strong', refs: ['hughes2013'] });
  if (['two_wheeler', 'walk_cycle'].includes(L.commute)) t.push({ area: 'Commute', title: 'Commute protection', text: 'On a two-wheeler, walking or cycling, UV and traffic pollution exposure are high: use SPF 50, a visor/scarf or hat, and double cleanse in the evening.', evidence: 'moderate', refs: ['vierkotter2010'] });
  // ── deeper profile ──
  if (flags.has('cycle_flares')) t.push({ area: 'Hormones', title: 'Plan for the week before your period', text: 'Many women flare in the days before their period. Keep your acne actives steady all month, and in that week add spot care (salicylic acid or benzoyl peroxide) rather than piling on new products. Note your cycle in check-ins to see your pattern.', evidence: 'moderate', refs: ['stoll2001'] });
  if (flags.has('jawline_acne') && !flags.has('pcos')) t.push({ area: 'Hormones', title: 'Jawline and chin acne', text: 'Acne along the jawline and chin in adults is often hormone-linked. Topical actives help, but if it is deep, painful or persistent, a dermatologist can discuss hormonal treatments.', evidence: 'moderate', refs: ['dreno2013'] });
  if (flags.has('pcos')) t.push({ area: 'Hormones', title: 'PCOS and acne', text: 'With PCOS, acne can be driven by higher androgens. Skincare helps, but the international PCOS guideline recommends assessment and treatment with a doctor — ask about options if acne is persistent.', evidence: 'strong', refs: ['teede2023'] });
  if (flags.has('menopause')) t.push({ area: 'Hormones', title: 'Skin around menopause', text: 'Falling estrogen makes skin thinner and drier. Your routine favours richer moisturisers with ceramides, and daily SPF protects the collagen you have.', evidence: 'moderate', refs: ['thornton2013', 'hughes2013'] });
  if (flags.has('stress_high')) t.push({ area: 'Lifestyle', title: 'Stress and your skin barrier', text: 'Stress slows how fast the skin barrier repairs. Your routine keeps strong actives lighter; regular sleep, movement and short breaks help skin as much as products do.', evidence: 'limited', refs: ['garg2001'] });
  if (flags.has('ac_long')) t.push({ area: 'Indoors', title: 'Long hours in air conditioning', text: 'Air-conditioned air is dry and pulls water from skin. Use a moisturiser with humectants and emollients, reapply on dry patches mid-day, and keep a water bottle nearby.', evidence: 'moderate', refs: ['engebretsen2016'] });
  if (flags.has('hard_water')) t.push({ area: 'Water', title: 'Hard water at home', text: 'Hard water leaves more cleanser residue on skin and can increase irritation. Use a gentle, non-foaming cleanser, rinse well, and moisturise straight after washing. A water softener reduced irritation in studies.', evidence: 'moderate', refs: ['danby2018', 'jabbarlopez2021'] });
  if (flags.has('friction')) t.push({ area: 'Commute', title: 'Helmet or mask every day', text: 'Friction, heat and sweat under a helmet or mask can cause acne. Use a light moisturiser, wear a clean cotton liner or mask, and cleanse after long rides.', evidence: 'limited', refs: ['mills1975', 'rudd2021'] });
  if (flags.has('swimmer')) t.push({ area: 'Lifestyle', title: 'Swimming', text: 'Chlorinated water dries skin: shower soon after swimming and moisturise; use water-resistant SPF for outdoor pools.', evidence: 'limited', refs: [] });
  if (flags.has('pih_prone')) t.push({ area: 'Skin tone', title: 'Preventing dark marks', text: 'Skin that marks easily keeps dark spots longer after pimples or irritation. Treat breakouts early, avoid picking and harsh scrubs, and wear SPF daily; a tinted sunscreen with iron oxides also blocks visible light.', evidence: 'moderate', refs: ['davis2010', 'yin2014', 'mahmoud2010'] });
  if (season?.season === 'monsoon' && flags.has('acne_prone') && flags.has('acne_forehead_chest')) t.push({ area: 'Season', title: 'Monsoon: itchy, uniform bumps?', text: 'In hot, humid weather, small itchy bumps of the same size on the forehead, chest or back can be fungal (Malassezia) folliculitis, which acne products do not treat. If that sounds like you, see a dermatologist for antifungal treatment.', evidence: 'moderate', refs: ['rubenstein2014'] });
  if (season?.season === 'winter') t.push({ area: 'Season', title: 'Winter skin', text: 'Skin loses more water in winter. Your routine leans on richer moisturisers and spaces out strong actives.', evidence: 'moderate', refs: ['jiang2022'] });
  return t;
}

export function avoidList(profile, flags) {
  const out = [];
  const push = (ingredient, reason, severity = 'avoid', evidence = 'moderate') => out.push({ ingredient, reason, severity, evidence });
  for (const a of profile.skin.allergies) push(a, 'On your allergy/irritant list — any product containing it is filtered out.', 'avoid', 'n/a');
  if (flags.has('pregnant')) {
    push('Retinoids (retinol, retinal, tretinoin, adapalene, tazarotene, granactive retinoid)', 'Oral retinoids cause birth defects; topical risk is low but avoidance is the standard precaution in pregnancy and breastfeeding.', 'avoid', 'moderate');
    push('Hydroquinone', 'High skin absorption and limited pregnancy safety data.', 'avoid', 'limited');
    push('High-strength salicylic acid peels', 'Leave-on ≤2% is commonly considered low risk; large-area or peel strengths are avoided.', 'caution', 'limited');
    push('Oxybenzone', 'Absorbed through skin; mineral filters are a common precaution.', 'caution', 'limited');
  }
  if (flags.has('isotretinoin')) push('All exfoliating acids, retinoids, scrubs, waxing and peels', 'Isotretinoin makes skin fragile and slow to heal.', 'avoid', 'strong');
  if (flags.has('rosacea')) push('Alcohol denat., menthol, witch hazel, camphor, fragrance, strong acids, physical scrubs', 'Common rosacea triggers (National Rosacea Society surveys).', 'avoid', 'limited');
  if (flags.has('eczema')) push('Fragrance, essential oils, sodium lauryl sulfate, high-strength acids', 'Can disrupt a barrier already weakened by eczema.', 'avoid', 'moderate');
  if (flags.has('sensitive') && !flags.has('rosacea') && !flags.has('eczema')) push('Fragrance & essential oils', 'The leading causes of cosmetic contact allergy.', 'avoid', 'strong');
  else if (flags.has('fragrance_free') && !flags.has('eczema') && !flags.has('rosacea')) push('Fragrance (parfum) and labelled fragrance allergens', 'You asked for fragrance-free products.', 'avoid', 'n/a');
  if (flags.has('acne_prone')) push('High-comedogenic emollients (isopropyl myristate, coconut oil, cocoa butter, acetylated lanolin…)', 'Old comedogenicity tests are imperfect, but these are reasonable to limit if you break out easily.', 'caution', 'limited');
  if (flags.has('aspirin_allergy')) push('Salicylic acid', 'Salicylate — related to aspirin.', 'avoid', 'moderate');
  if (flags.has('photosensitizing')) push('Unprotected sun exposure', 'Your medication can increase sun sensitivity: SPF 50, shade and covering up are essential.', 'avoid', 'strong');
  if (profile.skin.type === 'dry') push('Denatured alcohol high on the list, SLS', 'Can worsen dryness and tightness.', 'caution', 'limited');
  if (profile.prefs.vegan) push('Lanolin, beeswax, carmine, snail mucin, collagen, honey', 'Usually animal-derived (name-based check — confirm with brands).', 'avoid', 'n/a');
  return out;
}

function hhmm(mins) { const m = ((mins % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }

export function reapplyTimes(profile, flags, hourly = []) {
  const [h, m] = profile.lifestyle.wakeTime.split(':').map(Number);
  const first = h * 60 + m + 30;
  const uvHours = hourly.filter((x) => (x.uv ?? 0) >= 3).map((x) => Number(x.time.slice(11, 13)));
  if (!uvHours.length) return { first: hhmm(first), reapply: [], window: null, note: 'UV stays below 3 today — one morning application is enough unless you are near snow, water or at altitude.' };
  const start = Math.min(...uvHours) * 60; const end = (Math.max(...uvHours) + 1) * 60;
  const out = [];
  if (flags.has('outdoor_long') || profile.lifestyle.sunscreenHabit === 'daily_reapply') {
    for (let t = Math.max(first, start) + 120; t < end; t += 120) out.push(hhmm(t));
  }
  return { first: hhmm(first), reapply: out, window: `${hhmm(start)}–${hhmm(end)}`, note: out.length ? 'Reapply every 2 hours while outdoors, and after sweating, swimming or towel drying.' : 'Mostly indoors: reapply before you go out in the UV window, or after sweating.' };
}

// ───────────── What makes this routine personal ─────────────
const PERSONAL = [
  ['age_45p', 'Your age', 'Richer, barrier-supporting moisturisers score higher.', ['thornton2013']],
  ['menopause', 'Menopause', 'Skin gets thinner and drier as estrogen falls, so barrier care comes first.', ['thornton2013']],
  ['cycle_flares', 'Period-linked breakouts', 'Steady acne actives all month, with spot care in the week before your period.', ['stoll2001']],
  ['jawline_acne', 'Jawline acne', 'Proven topical acne actives rank higher; persistent jawline acne is worth a dermatologist visit.', ['dreno2013']],
  ['pcos', 'PCOS', 'Acne actives rank higher, and we suggest seeing a doctor about hormone-driven acne.', ['teede2023']],
  ['stress_high', 'High stress', 'Fewer strong-active nights and more barrier support.', ['garg2001']],
  ['low_sleep', 'Short sleep', 'Gentler actives and barrier support while sleep is short.', ['oyetakin2015']],
  ['ac_long', 'Air-conditioning', 'Moisturisers with humectants and emollients score higher.', ['engebretsen2016']],
  ['hard_water', 'Hard water', 'Gentle, non-stripping cleansers score higher.', ['danby2018']],
  ['friction', 'Helmet or mask daily', 'Lighter textures for less friction acne.', ['mills1975', 'rudd2021']],
  ['pih_prone', 'Skin that marks easily', 'Fewer harsh acids, more mark-fading actives, and tinted SPF is favoured.', ['davis2010', 'callender2022']],
  ['tol_retinoid_bad', 'Retinoids irritated you', 'Strong retinoids are left out; bakuchiol is preferred.', ['dhaliwal2019']],
  ['tol_retinoid_mild', 'Retinoids stung a little', 'Retinoid nights start at 2 a week.', ['mukherjee2006']],
  ['tol_acids_bad', 'Acids irritated you', 'No acid nights; gentler options only.', ['kornhauser2010']],
  ['tol_acids_mild', 'Acids stung a little', 'One gentle exfoliation night, PHA preferred.', ['kornhauser2010']],
  ['tol_vitamin_c_bad', 'Vitamin C irritated you', 'Pure vitamin C is left out; derivatives only.', ['telang2013']],
  ['tol_bpo_bad', 'Benzoyl peroxide irritated you', 'Leave-on benzoyl peroxide is left out.', ['reynolds2024']],
  ['reactive', 'Skin often stings', 'Treated as sensitive: fragrance-free and gentler actives.', []],
];
export function personalSummary(profile, flags, learned, season) {
  const adjustments = PERSONAL.filter(([f]) => flags.has(f)).map(([, title, text, refs]) => ({ source: 'profile', title, text, refs }));
  if (season) adjustments.push({ source: 'season', title: season.label, text: { winter: 'Drier air: richer moisturisers, actives spaced out.', summer: 'Oilier skin: lighter textures favoured.', monsoon: 'Humid and oily: lighter textures favoured.', post_monsoon: 'Weather-based changes come from your live forecast.' }[season.season] || 'Weather-based changes come from your live forecast.', refs: ['winter', 'summer', 'monsoon'].includes(season.season) ? ['jiang2022'] : [] });
  adjustments.unshift(...(learned?.notes || []).map((n) => ({ source: 'check-ins', title: n.title, text: n.text, refs: n.refs, date: n.date }))); // most personal first
  return { ...deepCompleteness(profile), season, checkinsUsed: learned?.count || 0, adjustments };
}

// ───────────── Main plan ─────────────
export async function buildPlan(profileRow, env, { priceOverrides = new Map(), checkins = [] } = {}) {
  const profile = profileRow;
  const flags = profileFlags(profile);
  const fx = await getRates();
  const market = marketOf(profile.location);
  const products = loadProducts(market);
  const today = env?.days?.[0] || null;
  const todayFlags = envFlags(today, env?.current, env?.air);
  const weekEnv = (env?.days || []).map((d) => ({ date: d.date, day: d, f: envFlags(d) }));
  const todayIso = today?.date || new Date().toISOString().slice(0, 10);
  const season = seasonFor(todayIso, profile.location?.lat, profile.location?.lon);
  const learned = learnFromCheckins(checkins, products, todayIso);
  const ctx = { profile, flags, env: todayFlags, fx, priceOverrides, learned, season };

  const needDouble = flags.has('makeup_daily') || ['daily', 'daily_reapply'].includes(profile.lifestyle.sunscreenHabit) || todayFlags.pollution || todayFlags.pollutionModerate || flags.has('outdoor_long');
  const wantEye = profile.skin.concerns.includes('dark_circles') || flags.has('low_sleep');
  const wantAmTreatment = profile.skin.concerns.length > 0 || todayFlags.pollutionModerate || todayFlags.uvHigh;

  const step = (key, title, instructions, opts = {}) => {
    const r = rank(key, ctx, products);
    return { key, title, instructions, optional: !!opts.optional, why: opts.why || null, products: r.top, tiers: r.tiers, excludedCount: r.excluded.length, poolSize: r.poolSize, _raw: r._raw, _excluded: r.excluded };
  };

  const am = [
    step('am_cleanser', 'Cleanse', profile.skin.type === 'dry' || flags.has('sensitive') ? 'A gentle cleanser — or just a lukewarm water rinse if your skin feels dry in the morning.' : 'Gentle cleanse with lukewarm water, pat dry.'),
    wantAmTreatment && step('am_treatment', 'Treatment / antioxidant serum', 'Apply 2–4 drops to dry skin before moisturiser.', { why: todayFlags.pollutionModerate || todayFlags.uvHigh ? 'Antioxidants help neutralise free radicals from today\'s UV and air pollution; they add to — never replace — sunscreen.' : 'Targets your main concerns.' }),
    wantEye && step('eye', 'Eye care', 'Tap a rice-grain amount around the orbital bone.', { optional: true }),
    step('am_moisturizer', 'Moisturise', todayFlags.humid ? 'Use a thin layer — humid air means you need less.' : 'Apply to slightly damp skin to lock in hydration.', { optional: profile.skin.type === 'oily' && todayFlags.humid }),
    step('sunscreen', 'Sunscreen (always)', 'Two finger-lengths for face and neck, 15 minutes before going out. ' + (todayFlags.uvHigh ? 'High UV today — SPF 50 and reapply every 2 hours outdoors.' : 'Reapply if you go outside for long.'), { why: 'Broad-spectrum SPF is the single best-evidenced step against sunburn, pigmentation and photoaging.' }),
  ].filter(Boolean);

  const rotation = buildRotation(profile, flags, weekEnv.map((x) => x.f), { learned, season });
  const nightSteps = {};
  for (const n of ['retinoid', 'exfoliant', 'recovery', 'targeted']) {
    if (rotation.template.some((t) => t.night === n)) nightSteps[n] = step(n, NIGHT_LABEL[n].title, NIGHT_LABEL[n].how);
  }
  const pmBase = [
    needDouble && step('first_cleanser', 'First cleanse', 'Massage micellar water or cleansing oil on dry skin to dissolve sunscreen, makeup and pollution particles, then rinse.', { why: 'You wear sunscreen/makeup or were exposed to pollution today.' }),
    step('pm_cleanser', needDouble ? 'Second cleanse' : 'Cleanse', 'Gentle cleanser, 30–60 seconds, lukewarm water.'),
    { key: 'pm_treatment', title: 'Tonight\'s treatment (rotates)', instructions: 'See the rotation below.', rotation: true },
    wantEye && step('eye', 'Eye care', 'Rice-grain amount, avoid the lash line.', { optional: true }),
    step('pm_moisturizer', 'Moisturise', todayFlags.dry || profile.skin.type === 'dry' ? 'Use a richer layer tonight; dry air increases overnight water loss.' : 'Seal everything in with moisturiser.'),
  ].filter(Boolean);

  // Conflicts among the default picks (AM set; each night set)
  const pick = (s) => s?._raw?.[0]?.product;
  const amSet = am.map(pick).filter(Boolean);
  const conflicts = [];
  for (const night of Object.keys(nightSteps)) {
    const set = [...pmBase.filter((s) => !s.rotation).map(pick), pick(nightSteps[night])].filter(Boolean);
    findConflicts(set).forEach((c) => conflicts.push({ ...c, when: `${NIGHT_LABEL[night].title}` }));
  }
  findConflicts(amSet).forEach((c) => conflicts.push({ ...c, when: 'Morning' }));
  // Cross AM/PM: e.g. AM vitamin C with PM acids is fine, but same-time stacking is flagged above.

  // Weekly view with forecast-driven adaptations
  const byWeekday = Object.fromEntries(rotation.template.map((t) => [t.weekday, t.night]));
  const moistPick = (f) => { const r = rank('pm_moisturizer', { ...ctx, env: f }, products); return r.top[0]; };
  const sunPick = (f) => { const r = rank('sunscreen', { ...ctx, env: f }, products); return r.top[0]; };
  const defaultMoist = pmBase.find((s) => s.key === 'pm_moisturizer')?.products[0];
  const defaultSun = am.find((s) => s.key === 'sunscreen')?.products[0];
  const weekly = weekEnv.map(({ date, day, f }) => {
    const wd = WEEKDAYS[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7];
    let night = byWeekday[wd]; const changes = []; const amNotes = []; const pmNotes = [];
    if (night === 'exfoliant' && (f.veryDry || f.windy)) { changes.push(`Exfoliation moved off tonight: ${f.veryDry ? 'very dry air' : 'strong wind'} makes acids more irritating.`); night = 'recovery'; }
    if (night === 'retinoid' && f.veryDry && flags.has('sensitive')) { changes.push('Retinoid skipped tonight: very dry air + sensitive skin.'); night = 'recovery'; }
    if (f.uvVeryHigh) amNotes.push(`UV ${f.uv}: SPF 50, reapply every 2 h outdoors, hat/shade at midday.`); else if (f.uvHigh) amNotes.push(`UV ${f.uv}: SPF 50 and reapply outdoors.`);
    if (f.pollution) { amNotes.push('Poor air: antioxidant serum in the morning.'); pmNotes.push('Double cleanse tonight.'); }
    if (f.humid) amNotes.push('Humid: gel or lightweight layers.');
    if (f.dry) pmNotes.push('Dry air: hydrating serum on damp skin + richer moisturiser.');
    if (f.cold || f.windy) amNotes.push('Cold/windy: barrier cream on cheeks and nose.');
    const m = moistPick(f); const s = sunPick(f);
    const swaps = [];
    if (m && defaultMoist && m.id !== defaultMoist.id) swaps.push({ step: 'Moisturiser', product: `${m.brand} ${m.name}`, reason: m.breakdown.environment.reasons[0] });
    if (s && defaultSun && s.id !== defaultSun.id) swaps.push({ step: 'Sunscreen', product: `${s.brand} ${s.name}`, reason: s.breakdown.environment.reasons[0] });
    return {
      date, weekday: wd, night, nightTitle: NIGHT_LABEL[night].title, changes, amNotes, pmNotes, swaps,
      weather: { tempMax: day.tempMax, tempMin: day.tempMin, humidity: day.humidityMean, uvMax: day.uvMax, windMax: day.windMax, precipProb: day.precipProb, weatherCode: day.weatherCode, aqiMax: day.air?.aqiMax ?? null, pm25: day.air?.pm25Mean ?? null },
      alert: alertLevel(f), index: skinWeatherIndex(f).score,
    };
  });

  const impacts = skinImpacts(todayFlags);
  const idxNow = skinWeatherIndex(todayFlags);
  const level = { Calm: 'low', Mild: 'elevated', High: 'high', Severe: 'high' }[idxNow.level] || alertLevel(todayFlags);
  const actions = [...new Set(impacts.flatMap((i) => i.actions))].slice(0, 5);
  const todayAlert = {
    level,
    headline: !today ? 'Live weather unavailable — showing your standard routine.'
      : idxNow.level === 'Severe' ? 'Tough day for your skin' : level === 'high' ? 'High-stress day for your skin' : level === 'elevated' ? 'Some extra protection needed today' : 'Easy-going conditions today',
    summary: impacts.length ? impacts.map((i) => (i.value.startsWith(i.factor) || /^(AQI|UV|O₃)/.test(i.value) ? i.value : `${i.factor} ${i.value}`)).join(' · ') : 'No significant weather or air-quality stressors.',
    actions: actions.length ? actions : ['Stick to your regular routine and daily SPF.'],
    tonight: weekly[0] ? `${weekly[0].nightTitle}${weekly[0].changes.length ? ` (${weekly[0].changes[0]})` : ''}` : null,
  };

  const allExcluded = new Map();
  [...am, ...pmBase, ...Object.values(nightSteps)].forEach((s) => (s._excluded || []).forEach((e) => allExcluded.set(e.id, e)));
  const strip = (s) => { if (!s) return s; const { _raw, _excluded, ...rest } = s; return rest; };

  return {
    generatedAt: new Date().toISOString(),
    disclaimer: DISCLAIMER,
    profileSummary: { skinType: profile.skin.type, concerns: profile.skin.concerns, flags: [...flags].filter((f) => !['pregnant', 'isotretinoin', 'rx_retinoid', 'photosensitizing', 'aspirin_allergy'].includes(f)), safetyFiltersApplied: [...flags].some((f) => ['pregnant', 'isotretinoin', 'rx_retinoid', 'photosensitizing', 'aspirin_allergy', 'eczema', 'rosacea'].includes(f)) },
    location: profile.location,
    market: { code: market, name: market && market !== 'INTL' ? marketLabel(market) : null, productCount: products.length },
    environment: env ? { current: env.current, air: env.air, sources: env.sources, errors: env.errors, meta: env.meta, live: env.live !== false, simulated: !!env.simulated } : null,
    todayAlert, impacts, skinIndex: today || env?.current ? skinWeatherIndex(todayFlags) : null,
    am: am.map(strip),
    pm: { base: pmBase.map(strip), nights: Object.fromEntries(Object.entries(nightSteps).map(([k, v]) => [k, strip(v)])), rotation },
    weekly, conflicts, avoid: avoidList(profile, flags), tips: lifestyleTips(profile, flags, { season }),
    personal: personalSummary(profile, flags, learned, season),
    sunscreen: reapplyTimes(profile, flags, env?.hourlyToday || []),
    filteredOut: [...allExcluded.values()],
    patchTest: 'Introduce one new product at a time. Patch test new actives on a small area (side of neck or behind the ear) for 2–3 days. Stop if you get burning, swelling, hives or a spreading rash.',
    fx: fx ? { date: fx.date, source: 'European Central Bank via Frankfurter' } : null,
  };
}
