/**
 * Deterministic, explainable Match Score (0–100).
 *
 *   Skin-type fit      15
 *   Concern fit        25
 *   Ingredient efficacy20
 *   Weather/AQI fit    15
 *   Safety             15
 *   Price              10
 *
 * Every point change carries a human-readable reason. Hard safety exclusions (allergy match,
 * pregnancy-unsafe actives, medication conflicts, brand exclusions, fragrance-free/vegan preferences)
 * remove a product from recommendations entirely and are listed separately with the reason.
 *
 * Sponsorship/affiliate status is NEVER an input to this function.
 */
import { byId, EVIDENCE_WEIGHT } from './ingredients.js';
import { convert, priceTier } from './fx.js';
import { INGREDIENT_REFS } from '../../data/research.js';

const ingRefs = (ing) => INGREDIENT_REFS[ing?.id] || [];
const IRON_OXIDE = /iron oxides?|ci 7749[129]/i;

export const WEIGHTS = { skinType: 15, concerns: 25, efficacy: 20, environment: 15, safety: 15, price: 10 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const CONCERN_LABEL = { acne: 'acne', pigmentation: 'pigmentation', dark_circles: 'dark circles', aging: 'fine lines/aging', redness: 'redness', dullness: 'dullness', pores: 'large pores', dehydration: 'dehydration' };

// Concentration ranges with clinical support (outside → reduced efficacy credit)
const EFFECTIVE = {
  niacinamide: [2, 10], salicylic: [0.5, 2], glycolic: [5, 10], lactic: [5, 12], azelaic: [10, 20], retinol: [0.1, 1],
  ascorbic: [8, 20], hyaluronic: [0.1, 2], caffeine: [1, 5], alpha_arbutin: [1, 2], urea: [5, 20], bpo: [2.5, 5], hpr: [0.2, 2],
};

const posFactor = (m, ing) => {
  if (m.concentration != null) return 1;
  if (m.position == null) return 0.8;
  if (ing.negative) return 1;
  if (m.position <= 5) return 1;
  if (m.position <= 10) return 0.75;
  if (m.position <= 20) return 0.45;
  return 0.25;
};

export function allergyMatches(product, allergies = []) {
  const inci = (product.inci || '').toLowerCase();
  const hits = [];
  for (const a of allergies) {
    const s = a.toLowerCase().trim();
    if (s.length < 3) continue;
    // match by INCI text or by knowledge-base family (e.g. "fragrance" catches parfum + labelled allergens)
    const kb = [...byId.values()].find((i) => i.name.toLowerCase().includes(s) || i.aliases.some((al) => al.trim() === s));
    const famHit = kb && product.analysis.matches.some((m) => m.id === kb.id || (kb.class === 'fragrance' && byId.get(m.id)?.class === 'fragrance'));
    const re = new RegExp(`(^|[^a-z])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    if (re.test(inci) || famHit) hits.push(a);
  }
  return hits;
}

export function scoreProduct(product, ctx) {
  const { profile, flags, env, role = {}, fx, priceOverride } = ctx;
  const a = product.analysis;
  const ings = a.matches.map((m) => ({ m, ing: byId.get(m.id) })).filter((x) => x.ing);
  const positives = ings.filter(({ ing }) => !ing.negative);
  const B = {};
  const exclusions = [];
  const warnings = [];
  const learned = ctx.learned || null;
  const proof = {}; // reason text -> research ids (shown as "tap for proof")
  const say = (arr, text, refs) => { arr.push(text); if (refs?.length) proof[text] = [...new Set([...(proof[text] || []), ...refs])]; };
  const leaveOn = !['cleanser', 'first_cleanser'].includes(product.category);

  // ── Hard exclusions ──
  const allergyHits = allergyMatches(product, profile.skin.allergies);
  if (allergyHits.length) exclusions.push(`Contains something on your allergy/irritant list: ${allergyHits.join(', ')}`);
  for (const { ing } of ings) {
    for (const f of ing.avoidIf || []) {
      if (!flags.has(f)) continue;
      const why = {
        pregnant: `${ing.name} is not recommended during pregnancy, breastfeeding or when trying to conceive`,
        isotretinoin: `${ing.name} should be avoided while taking isotretinoin`,
        aspirin_allergy: `${ing.name} is related to aspirin (salicylates)`,
        fragrance_free: flags.has('sensitive') && !profile.prefs.fragranceFree ? `Contains fragrance (${ing.name}); fragrance is the top cause of cosmetic allergy and your skin is sensitive` : `Contains fragrance (${ing.name}) and you asked for fragrance-free`,
      }[f] || `${ing.name} conflicts with your profile (${f})`;
      if (!exclusions.includes(why)) { exclusions.push(why); if (f === 'pregnant') proof[why] = ['rau2024']; }
    }
  }
  if (flags.has('rx_retinoid') && a.classes.some((c) => ['retinoid', 'aha', 'bha'].includes(c))) exclusions.push('You already use a prescription retinoid — adding another retinoid or exfoliant should be cleared with your prescriber');
  if (profile.prefs.vegan && a.flags.animalDerived.length) exclusions.push(`May contain animal-derived ingredients (${a.flags.animalDerived.slice(0, 3).join(', ')}) — confirm with the brand`);
  if (profile.prefs.excludedBrands.some((b) => b.toLowerCase() === product.brand.toLowerCase())) exclusions.push(`You excluded the brand ${product.brand}`);
  // At-home acid peels (e.g. "32% AHA BHA PHA Peeling Solution") are weekly treatments, not daily serums
  if (/\bpeel(ing)?\b/i.test(product.name) && a.classes.some((c) => ['aha', 'bha', 'pha'].includes(c))) {
    if (flags.has('pregnant')) exclusions.push('At-home acid peels are best avoided during pregnancy, breastfeeding or when trying to conceive');
    if (flags.has('isotretinoin') || flags.has('rx_retinoid')) exclusions.push('Acid peels should not be combined with isotretinoin or prescription retinoids');
    if (flags.has('sensitive')) exclusions.push('High-strength acid peels are too strong for sensitive, rosacea- or eczema-prone skin');
    warnings.push('At-home peel: use at most once a week, for the time on the label, and never on the same night as a retinoid.');
  }
  // Only the key actives are known: hide the product whenever a full ingredient check matters for this person
  if (a.partial) {
    const why = [];
    if (profile.skin.allergies.some((x) => x.trim().length >= 3)) why.push('you have an allergy/irritant list');
    if (flags.has('pregnant')) why.push('you are pregnant, breastfeeding or trying to conceive');
    if (flags.has('isotretinoin') || flags.has('rx_retinoid')) why.push('you are on isotretinoin or a prescription retinoid');
    if (profile.prefs.fragranceFree && !a.fragranceFreeClaim) why.push('you asked for fragrance-free');
    if (profile.prefs.vegan) why.push('you asked for vegan');
    if (why.length) exclusions.push(`We haven't checked this product's full ingredient list, and ${why.join('; ')}`);
  }
  // Past reactions the user told us about (Make it more accurate → skin tolerance)
  if (leaveOn) {
    const cls = a.classes;
    const tol = [['retinoid', cls.includes('retinoid'), 'retinoids'], ['acids', cls.some((c) => ['aha', 'bha'].includes(c)), 'exfoliating acids'], ['vitamin_c', a.keyActives.includes('ascorbic'), 'pure vitamin C (L-ascorbic acid)'], ['bpo', cls.includes('bpo'), 'benzoyl peroxide']];
    for (const [k, has, label] of tol) if (has && flags.has(`tol_${k}_bad`)) { const t = `You had a bad reaction to ${label} before`; exclusions.push(t); proof[t] = k === 'retinoid' ? ['mukherjee2006'] : k === 'acids' ? ['kornhauser2010'] : []; }
  }
  // Learned from check-ins: a product the user linked to a reaction is paused for 4 weeks
  if (learned?.blocked?.has(product.id)) exclusions.push(learned.blocked.get(product.id).reason);

  // ── 1. Skin-type fit (15) ──
  {
    let s = 0.65; const r = [];
    const t = profile.skin.type;
    const tex = a.texture;
    if (t === 'oily' || (t === 'combination' && role.category !== 'moisturizer')) {
      if (tex === 'light' || tex === 'watery') { s += 0.2; r.push('Lightweight texture suits oilier skin'); }
      if (tex === 'rich') { s -= 0.25; r.push('Rich texture may feel heavy on oily skin'); }
      if (a.flags.comedogenicMax >= 4) { s -= 0.2; r.push('Contains a high-comedogenic-rated emollient'); }
      if (a.keyActives.some((k) => ['niacinamide', 'salicylic', 'zinc_pca'].includes(k))) { s += 0.15; r.push('Oil-balancing actives'); }
    }
    if (t === 'combination') {
      if (tex === 'light' || tex === 'medium') { s += 0.1; r.push('Medium/light texture works for combination skin'); }
      if (tex === 'rich' && role.category === 'moisturizer') { s -= 0.1; r.push('Rich cream may be too much for an oily T-zone'); }
    }
    if (t === 'dry') {
      if (tex === 'rich') { s += 0.2; r.push('Rich texture helps dry skin'); }
      if (positives.some(({ ing }) => ing.barrier || ing.occlusive)) { s += 0.1; r.push('Barrier lipids/occlusives'); }
      if (a.flags.dryingAlcoholHigh) { s -= 0.25; r.push('Denatured alcohol high in the list can be drying'); }
      if (a.flags.harshSurfactant) { s -= 0.25; r.push('Harsh surfactant (SLS)'); }
    }
    if (t === 'sensitive' || flags.has('sensitive')) {
      const irr = Math.max(0, ...ings.map(({ ing }) => ing.irritancy));
      if (irr >= 2) { s -= 0.2; r.push('Contains a potentially irritating ingredient'); }
      if (a.flags.essentialOil) { s -= 0.15; r.push('Essential oils'); }
      if (positives.some(({ ing }) => ['soothing', 'barrier'].includes(ing.class))) { s += 0.15; r.push('Soothing/barrier ingredients'); }
    }
    if (t === 'normal') { s += 0.15; r.push('No conflicts with normal skin'); }
    // ── deeper profile ──
    const strongAcid = a.matches.some((m) => ['glycolic', 'lactic', 'mandelic', 'salicylic'].includes(m.id) && (m.concentration ?? 0) >= 10) || /\bpeel(ing)?\b/i.test(product.name);
    if (flags.has('pih_prone') && strongAcid) { s -= 0.2; say(r, 'High-strength acid: irritation can leave dark marks in skin that marks easily', ['davis2010', 'yin2014']); }
    if (flags.has('tol_retinoid_mild') && a.classes.includes('retinoid')) { s -= 0.15; say(r, 'Retinoids irritated you a little before — start slowly', ['mukherjee2006']); }
    if ((flags.has('tol_retinoid_bad') || flags.has('tol_retinoid_mild') || flags.has('reactive')) && a.keyActives.includes('bakuchiol')) { s += 0.2; say(r, 'Bakuchiol: similar anti-aging results to retinol with less stinging', ['dhaliwal2019']); }
    if (flags.has('tol_acids_mild') && a.classes.some((c) => ['aha', 'bha'].includes(c))) { s -= 0.15; say(r, 'Acids irritated you a little before', ['kornhauser2010']); }
    if (flags.has('tol_acids_mild') && a.classes.includes('pha') && !a.classes.some((c) => ['aha', 'bha'].includes(c))) { s += 0.1; say(r, 'PHA is a gentler exfoliant for acid-sensitive skin', ['kornhauser2010']); }
    if (flags.has('tol_vitamin_c_mild') && a.keyActives.includes('ascorbic')) { s -= 0.15; say(r, 'Pure vitamin C stung you a little before; gentler derivatives score higher', ['telang2013']); }
    if (flags.has('friction') && flags.has('acne_prone') && leaveOn && (tex === 'rich' || a.flags.comedogenicMax >= 3)) { s -= 0.15; say(r, 'Heavy texture under a daily helmet or mask can add to friction acne', ['mills1975', 'rudd2021']); }
    if ((flags.has('age_45p') || flags.has('menopause')) && product.category === 'moisturizer') {
      if (tex === 'rich' || positives.some(({ ing }) => ing.barrier || ing.occlusive)) { s += 0.15; say(r, 'Richer, barrier-supporting care for skin that gets drier with age', ['thornton2013']); }
    }
    if ((flags.has('stress_high') || flags.has('low_sleep')) && positives.some(({ ing }) => ['soothing', 'barrier'].includes(ing.class))) { s += 0.1; say(r, 'Barrier-supporting ingredients while stress or short sleep slows skin repair', flags.has('stress_high') ? ['garg2001'] : ['oyetakin2015']); }
    if (learned?.classPenalty?.size && a.classes.some((c) => learned.classPenalty.has(c))) { s -= 0.25; say(r, 'Same type of active as a product you recently reacted to', ['mukherjee2006']); }
    if (learned?.dry && product.category === 'moisturizer' && (tex === 'rich' || positives.some(({ ing }) => ing.barrier))) { s += 0.15; say(r, 'Your recent check-ins report dryness', ['chamlin2002']); }
    B.skinType = { score: Math.round(WEIGHTS.skinType * clamp(s)), max: WEIGHTS.skinType, reasons: r.length ? r : ['Neutral fit'] };
  }

  // ── 2. Concern fit (25) ──
  {
    const r = [];
    const concerns = profile.skin.concerns.length ? profile.skin.concerns : ['dehydration'];
    const washOff = ['cleanser', 'first_cleanser'].includes(product.category);
    let total = 0; const found = [];
    for (const c of concerns) {
      let best = 0; let bestIng = null;
      for (const { m, ing } of positives) {
        const v = (ing.concerns?.[c] || 0) * EVIDENCE_WEIGHT[ing.evidence.level] * posFactor(m, ing);
        if (v > best) { best = v; bestIng = ing; }
      }
      if (c === 'dark_circles' && product.category === 'eye') best = Math.max(best, 1);
      const cov = clamp(best / 2.4) * (washOff ? 0.6 : 1);
      total += cov;
      if (bestIng && cov > 0.2) found.push({ cov, text: `${CONCERN_LABEL[c]}: ${bestIng.name} (${bestIng.evidence.level} evidence)`, refs: ingRefs(bestIng) });
    }
    found.sort((x, y) => y.cov - x.cov).forEach((x) => say(r, x.text, x.refs));
    // sunscreen addresses pigmentation/aging as the single most effective prevention step
    let cov = total / concerns.length;
    if (product.category === 'sunscreen' && a.sun) {
      const sunHelps = concerns.filter((c) => ['pigmentation', 'aging', 'redness'].includes(c)).length;
      if (sunHelps) { cov = Math.max(cov, 0.75); say(r, 'Daily broad-spectrum SPF is the best-evidenced step for pigmentation and photoaging', ['hughes2013', 'neagu2022']); }
    }
    // ── deeper profile ──
    const acneActive = a.keyActives.some((k) => ['salicylic', 'bpo', 'azelaic', 'retinol', 'retinal', 'hpr', 'niacinamide'].includes(k));
    if ((flags.has('jawline_acne') || flags.has('cycle_flares') || flags.has('pcos')) && concerns.includes('acne') && acneActive) { cov += 0.1; say(r, 'Hormone-linked acne still responds to proven topical acne actives', flags.has('pcos') ? ['teede2023', 'reynolds2024'] : ['dreno2013', 'reynolds2024']); }
    if (flags.has('pih_prone') && a.keyActives.some((k) => ['azelaic', 'niacinamide', 'retinol', 'retinal', 'tranexamic', 'alpha_arbutin'].includes(k)) && leaveOn) { cov += 0.1; say(r, 'Also helps fade the dark marks acne can leave', ['callender2022', 'davis2010']); }
    if ((flags.has('age_25p') || flags.has('age_35p')) && concerns.includes('aging') && a.classes.includes('retinoid') && leaveOn) { cov += 0.1; say(r, 'Retinoids have the best evidence for fine lines', ['kafi2007', 'mukherjee2006']); }
    if (product.category === 'moisturizer' || product.category === 'first_cleanser') cov = Math.max(cov, 0.45);
    B.concerns = { score: Math.round(WEIGHTS.concerns * clamp(cov)), max: WEIGHTS.concerns, reasons: r.length ? r : ['No targeted actives for your concerns'] };
  }

  // ── 3. Ingredient efficacy (20) ──
  {
    let s; const r = [];
    if (product.category === 'sunscreen') {
      const sun = a.sun;
      if (!sun) { s = 0.2; r.push('No UV filters detected in the ingredient data'); }
      else if (sun.fromClaims) {
        s = 0.35;
        if (sun.spf >= 50) { s += 0.35; r.push(`SPF ${sun.spf} (brand label)`); } else if (sun.spf >= 30) { s += 0.25; r.push(`SPF ${sun.spf} (brand label)`); } else if (sun.spf) { s += 0.05; r.push(`SPF ${sun.spf} (below the recommended 30)`); } else { s += 0.1; r.push('SPF not stated in the source data — check the label'); }
        if (sun.broadSpectrum) { s += 0.2; r.push('PA+++/broad-spectrum claim on the label (UV filters not checked)'); } else { r.push('No UVA (PA) rating stated — UVA protection not confirmed'); }
      }
      else {
        s = 0.4;
        if (sun.spf >= 50) { s += 0.35; r.push(`SPF ${sun.spf}`); } else if (sun.spf >= 30) { s += 0.25; r.push(`SPF ${sun.spf}`); } else if (sun.spf) { s += 0.05; r.push(`SPF ${sun.spf} (below the recommended 30)`); } else { s += 0.1; r.push('SPF not stated in the source data — check the label'); }
        if (sun.broadSpectrum) { s += 0.25; say(r, 'UVA filters present (broad-spectrum)', ['hughes2013']); } else { r.push('No UVA filter detected — UVB-only protection'); }
      }
      if (product.inci && IRON_OXIDE.test(product.inci) && (flags.has('tone_deep') || flags.has('pih_prone') || profile.skin.concerns.includes('pigmentation'))) { s += 0.1; say(r, 'Tinted with iron oxides: also blocks visible light, which darkens melasma and marks in deeper skin tones', ['mahmoud2010', 'castanedo2014']); }
    } else if (['cleanser', 'first_cleanser'].includes(product.category)) {
      s = 0.6; r.push('Cleansers are rinsed off, so actives have limited contact time');
      if (a.flags.harshSurfactant) { s -= 0.3; r.push('SLS can strip the barrier'); }
      if (positives.some(({ ing }) => ing.barrier || ing.humectant)) { s += 0.2; r.push('Hydrating/barrier ingredients'); }
      if (a.keyActives.includes('salicylic')) { s += 0.15; r.push('Salicylic acid (some benefit even in wash-off form)'); }
      if (product.category === 'first_cleanser') { s += 0.1; r.push('Dissolves sunscreen/makeup for a thorough clean'); }
    } else {
      const keys = positives.filter(({ m, ing }) => a.keyActives.includes(m.id) && !ing.minor);
      if (!keys.length) { s = 0.35; r.push('No well-studied key actives detected'); }
      else {
        let sum = 0;
        for (const { m, ing } of keys) {
          let v = EVIDENCE_WEIGHT[ing.evidence.level] * posFactor(m, ing);
          const range = EFFECTIVE[m.id];
          if (range && m.concentration != null) {
            if (m.concentration < range[0]) { v *= 0.6; r.push(`${ing.name} ${m.concentration}% (below the studied ${range[0]}–${range[1]}%)`); }
            else if (m.concentration > range[1]) { v *= 0.85; r.push(`${ing.name} ${m.concentration}% (above the usual ${range[0]}–${range[1]}%; more irritation, not proven more effective)`); }
            else say(r, `${ing.name} ${m.concentration}% (within studied range) — ${ing.evidence.level} evidence`, ingRefs(ing));
          } else say(r, `${ing.name} — ${ing.evidence.level} evidence${m.concentration == null ? ', concentration not disclosed' : ''}`, ingRefs(ing));
          sum += v;
        }
        s = clamp(0.25 + (sum / Math.max(1, Math.min(keys.length, 3))) * 0.6 + Math.min(keys.length, 3) * 0.05);
      }
      if (product.category === 'moisturizer') {
        const hum = positives.some(({ ing }) => ing.humectant); const occ = positives.some(({ ing }) => ing.occlusive || ing.heavy || ing.class === 'emollient'); const bar = positives.some(({ ing }) => ing.barrier);
        const n = [hum, occ, bar].filter(Boolean).length;
        s = Math.max(s, 0.4 + n * 0.18);
        r.push(`Moisturiser building blocks: ${[hum && 'humectant', occ && 'emollient/occlusive', bar && 'barrier lipids'].filter(Boolean).join(', ') || 'basic'}`);
      }
    }
    B.efficacy = { score: Math.round(WEIGHTS.efficacy * clamp(s)), max: WEIGHTS.efficacy, reasons: r };
  }

  // ── 4. Weather / AQI fit (15) ──
  {
    let s = 0.6; const r = [];
    const e = env || {};
    const tex = a.texture;
    const antiox = positives.some(({ ing }) => ing.antioxidant);
    if (['moisturizer', 'eye'].includes(product.category) || (product.category === 'sunscreen')) {
      if (e.dry || e.cold || e.windy) {
        if (tex === 'rich') { s += 0.3; r.push('Rich texture for dry/cold/windy air'); }
        else if (tex === 'light' && product.category === 'moisturizer') { s -= 0.15; r.push('May be too light for today\'s dry air'); }
        if (positives.some(({ ing }) => ing.barrier || ing.occlusive)) { s += 0.1; r.push('Barrier support for low humidity'); }
      }
      if (e.humid || e.hot) {
        if (tex === 'light' || tex === 'watery') { s += 0.3; r.push('Lightweight texture for humid/hot weather'); }
        else if (tex === 'rich') { s -= 0.25; r.push('Heavy texture in humid heat'); }
      }
    }
    if (product.category === 'sunscreen' && a.sun) {
      if (e.uvHigh || flags.has('outdoor_long')) {
        if (a.sun.spf >= 50) { s += 0.2; r.push('SPF 50 for high UV / long outdoor time'); } else { s -= 0.2; r.push('SPF below 50 on a high-UV day'); }
      }
      if ((e.hot || flags.has('sweaty')) && a.sun.waterResistant) { s += 0.15; r.push('Water/sweat-resistant'); }
    }
    if (product.category === 'serum') {
      if ((e.pollution || e.pollutionModerate || e.ozoneHigh || e.uvHigh) && antiox && role.time !== 'pm') { s += 0.3; r.push('Antioxidants to counter UV/pollution oxidative stress'); }
      if (e.dry && positives.some(({ ing }) => ing.humectant)) { s += 0.2; r.push('Humectants for dry air'); }
      if ((e.veryDry || e.windy) && a.classes.some((c) => ['aha', 'bha', 'retinoid'].includes(c))) { s -= 0.25; r.push('Strong actives are more irritating in very dry/windy weather'); }
    }
    if (product.category === 'first_cleanser' && (e.pollution || e.pollutionModerate)) { s += 0.35; r.push('Double cleansing removes particulate pollution and sunscreen'); }
    if (product.category === 'cleanser') {
      if (e.dry && tex !== 'light') { s += 0.15; r.push('Non-foaming/creamy cleansers suit dry weather'); }
      if ((e.humid || e.hot) && (tex === 'light' || a.keyActives.includes('salicylic'))) { s += 0.2; r.push('Gel/clarifying cleanser for sweat and humidity'); }
    }
    // ── indoor air, water and season ──
    const hum = positives.some(({ ing }) => ing.humectant); const occ = positives.some(({ ing }) => ing.occlusive || ing.heavy || ing.class === 'emollient' || ing.barrier);
    if (flags.has('ac_long') && product.category === 'moisturizer' && hum && occ) { s += 0.15; say(r, 'Humectant + emollient for long hours in air-conditioned, dry indoor air', ['engebretsen2016']); }
    if (flags.has('hard_water') && product.category === 'cleanser') {
      if (a.flags.harshSurfactant) { s -= 0.3; say(r, 'Harsh surfactant with hard water leaves more irritating residue', ['danby2018']); }
      else if (positives.some(({ ing }) => ing.barrier || ing.humectant)) { s += 0.1; say(r, 'Gentle, hydrating cleanser suits hard water', ['danby2018', 'jabbarlopez2021']); }
    }
    const season = ctx.season?.season;
    if (season === 'winter' && ['moisturizer', 'eye'].includes(product.category) && (tex === 'rich' || occ)) { s += 0.1; say(r, 'Winter: skin loses more water, so richer care helps', ['jiang2022']); }
    if (['summer', 'monsoon'].includes(season) && ['moisturizer', 'sunscreen'].includes(product.category) && (tex === 'light' || tex === 'watery')) { s += 0.1; say(r, `${season === 'monsoon' ? 'Monsoon' : 'Summer'}: skin is oilier, so lighter textures feel better`, ['jiang2022']); }
    if (e.pollution && product.category === 'first_cleanser') proof['Double cleansing removes particulate pollution and sunscreen'] = ['vierkotter2010'];
    if (!r.length) r.push('Neutral for today\'s conditions');
    B.environment = { score: Math.round(WEIGHTS.environment * clamp(s)), max: WEIGHTS.environment, reasons: r };
  }

  // ── 5. Safety (15) ──
  {
    let s = 1; const r = [];
    for (const { ing } of ings) {
      for (const f of ing.cautionIf || []) {
        if (!flags.has(f)) continue;
        const pen = f === 'pregnant' ? 0.25 : 0.12;
        s -= pen;
        const label = { sensitive: 'sensitive skin', eczema: 'eczema', rosacea: 'rosacea', dry: 'dry skin', pregnant: 'pregnancy (limited data)', low_sleep: 'a stressed/under-slept barrier', acne_prone: 'acne-prone skin' }[f] || f;
        r.push(`${ing.name}: caution with ${label}`);
        if (f === 'pregnant' && ing.pregnancyNote) warnings.push(ing.pregnancyNote);
      }
    }
    if (a.flags.allergens.length) { s -= 0.1; r.push(`Known contact allergens: ${a.flags.allergens.slice(0, 3).join(', ')}`); }
    if (a.partial) { s -= 0.15; r.push('Full ingredient list not checked — scored on the key actives the brand names'); }
    if (a.classes.some((c) => ['retinoid', 'aha', 'bha', 'bpo'].includes(c))) warnings.push('New active: patch test behind the ear or on the jaw for 2–3 nights first, start slowly.');
    if (ings.some(({ ing }) => ing.photosensitizing)) warnings.push('Can increase sun sensitivity — daily SPF is essential.');
    if (!r.length) r.push('No safety flags for your profile');
    B.safety = { score: Math.round(WEIGHTS.safety * clamp(s)), max: WEIGHTS.safety, reasons: [...new Set(r)] };
  }

  // ── 6. Price (10) ──
  let price = null;
  {
    const currency = profile.prefs.currency || 'USD';
    const src = priceOverride || (product.price_amount != null ? { amount: product.price_amount, currency: product.price_currency } : null);
    const r = [];
    let s = 0.5;
    if (!src) r.push('Price not available — scored neutrally');
    else {
      const local = convert(src.amount, src.currency, currency, fx);
      const usd = convert(src.amount, src.currency, 'USD', fx);
      price = {
        amount: src.amount, currency: src.currency, local: local != null ? Math.round(local * 100) / 100 : null, localCurrency: currency,
        tier: priceTier(usd), origin: priceOverride ? 'your entry' : product.price_origin, captured: priceOverride ? null : product.price_captured,
        sourceUrl: priceOverride ? null : product.price_source_url, note: product.price_note,
      };
      const budget = profile.prefs.budgetMax;
      if (budget && local != null) {
        if (local <= budget) { s = 1; r.push(`Within your budget (≤ ${budget} ${currency})`); }
        else { s = clamp((budget / local) ** 2); r.push(`Above your budget (${Math.round(local)} vs ${budget} ${currency})`); }
      } else if (local == null) r.push('Could not convert currency — scored neutrally');
      else { s = price.tier === 'budget' ? 1 : price.tier === 'mid' ? 0.75 : 0.5; r.push(`${price.tier} price tier (no budget set)`); }
    }
    B.price = { score: Math.round(WEIGHTS.price * clamp(s)), max: WEIGHTS.price, reasons: r };
  }

  // Split each section's reasons into pros and cons (cons are phrased as drawbacks above)
  for (const v of Object.values(B)) {
    v.cons = v.reasons.filter((r) => CON_RE.test(r));
    v.pros = v.reasons.filter((r) => !CON_RE.test(r) && !NEUTRAL_RE.test(r));
  }
  for (const v of Object.values(B)) { const pr = {}; for (const t of v.reasons) if (proof[t]) pr[t] = proof[t]; if (Object.keys(pr).length) v.proof = pr; }
  const exclusionProof = Object.fromEntries(exclusions.filter((t) => proof[t]).map((t) => [t, proof[t]]));
  const total = Object.values(B).reduce((acc, x) => acc + x.score, 0);
  return { total, breakdown: B, excluded: exclusions.length > 0, exclusions, exclusionProof, warnings: [...new Set(warnings)], price };
}

const CON_RE = /(recently reacted|stung you|high-strength acid|start slowly|harsh surfactant with hard water|not checked|not confirmed|above the usual|may be too|may feel|too light|too much|below|above your|heavy|caution|contains a|harsh|drying|could not|irritat|uvb-only|no uva|no well-studied|no targeted|not stated|not available|essential oils|known contact allergens|sls|high-comedogenic|strong actives are more)/i;
const NEUTRAL_RE = /^(neutral|no safety flags|no conflicts|cleansers are rinsed off)/i;
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Plain-language "why this for you" built only from the deterministic reasons. */
export function explainScore(product, score) {
  const B = score.breakdown;
  const parts = [];
  if (product.category === 'sunscreen' && B.efficacy.pros[0]) parts.push(B.efficacy.pros.join(', '));
  const concern = B.concerns.pros.find((r) => r.includes(':'));
  if (concern) { const [c, rest] = concern.split(/:\s(.+)/); parts.push(`targets ${c} with ${rest}`); }
  else if (B.concerns.pros[0]) parts.push(lc(B.concerns.pros[0]));
  if (B.skinType.pros[0]) parts.push(lc(B.skinType.pros[0]));
  if (B.environment.pros[0]) parts.push(lc(B.environment.pros[0]));
  if (B.price.pros[0]?.startsWith('Within')) parts.push(lc(B.price.pros[0]));
  const cons = Object.values(B).flatMap((v) => v.cons);
  let s = parts.length ? `${parts.slice(0, 3).join('; ')}.` : 'A balanced, gentle option for this step.';
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if (cons.length) s += ` Trade-off: ${lc(cons[0])}.`;
  return s;
}
