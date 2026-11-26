import { INGREDIENTS, CONFLICTS } from '../../data/ingredients.js';

export const EVIDENCE_WEIGHT = { strong: 1, moderate: 0.8, limited: 0.5 };
export const byId = new Map(INGREDIENTS.map((i) => [i.id, i]));

const clean = (s) => s.toLowerCase()
  .replace(/^(ingredients?|ingrédients?|inactive ingredients?|active ingredients?)\s*[:/]\s*/g, '')
  .replace(/\s+/g, ' ').trim();

/** Split an INCI list into ordered tokens. Handles commas, bullets, " - " separators and "Active/Inactive" headers. */
export function parseInci(text) {
  if (!text) return [];
  const t = text
    .replace(/\b(in)?active ingredients?\s*(\(w\/w\))?\s*[:/]?/gi, ',')
    .replace(/ingr[ée]dients?\s*[:/]/gi, ',')
    .replace(/[•·|;\n]/g, ',')
    .replace(/\s+-\s+/g, ',')
    .replace(/\.\s+(?=[A-Za-z])/g, ', '); // some OBF lists use ". " as a separator
  return t.split(',').map(clean).filter((s) => s.length > 1 && s.length < 120 && !/^may contain|^\+\/-|^\[\+\/-\]/.test(s));
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Whole-word alias matching so that e.g. "phenoxyethanol" never matches "ethanol".
const MATCHERS = INGREDIENTS.map((ing) => ({
  ing,
  re: new RegExp(`(^|[^a-z0-9])(${ing.aliases.map((a) => esc(a.replace(/[ ,]+$/, ''))).join('|')})(?=[^a-z0-9]|$)`),
}));

function matchToken(token) {
  for (const { ing, re } of MATCHERS) {
    // excluded phrases are removed first, e.g. "benzyl alcohol" must not count as drying alcohol
    const t = ing.exclude ? ing.exclude.reduce((s, x) => s.replaceAll(x, ' '), token) : token;
    if (re.test(t)) return ing;
  }
  return null;
}

const pctRe = /(\d+(?:[.,]\d+)?)\s*%/;
const NAME_ACTIVE_WORDS = [
  [/niacinamide/, 'niacinamide'], [/salicylic|\bbha\b/, 'salicylic'], [/glycolic/, 'glycolic'], [/lactic/, 'lactic'],
  [/mandelic/, 'mandelic'], [/azelaic/, 'azelaic'], [/granactive/, 'hpr'], [/retinol/, 'retinol'], [/retinal\b/, 'retinal'],
  [/hyaluronic|\bha\b/, 'hyaluronic'], [/caffeine/, 'caffeine'], [/arbutin/, 'alpha_arbutin'], [/ascorbyl|ethyl ascorbic/, 'vitc_derivative'],
  [/vitamin c|ascorbic/, 'ascorbic'], [/zinc/, 'zinc_pca'], [/tranexamic/, 'tranexamic'], [/benzoyl peroxide/, 'bpo'], [/urea/, 'urea'],
];

/** Concentrations stated in the product name, e.g. "Niacinamide 10% + Zinc 1%", "2% BHA". */
export function concentrationsFromName(name = '') {
  const n = name.toLowerCase();
  const out = {};
  const parts = n.split(/\+|&|\bwith\b|,/);
  for (const part of parts) {
    const pct = part.match(pctRe);
    if (!pct) continue;
    for (const [re, id] of NAME_ACTIVE_WORDS) {
      if (re.test(part)) { out[id] = parseFloat(pct[1].replace(',', '.')); break; }
    }
  }
  return out;
}

const RICH_WORDS = /\b(cream|crème|creme|baume|balm|butter|ointment|aquaphor|cicalfate|rich|intensive)\b/i;
const GEL_CREAM = /\b(gel[- ]cream|sorbet|water cream|aqua cream)\b/i;
const LIGHT_WORDS = /\b(gel|water gel|fluid|fluide|aqua|lotion|serum|solution|toner|essence|mist|ultra[- ]?light|lightweight|matte?|dry[- ]touch|oil control|oil absorbing|sheer)\b/i;

/**
 * Deterministic analysis of a product's INCI list.
 * Returns matched actives with position/concentration, watch-out flags, texture and sun-protection facts.
 */
export function analyzeProduct({ name = '', inci = '', category = '', key_actives: keyList = null, claims = null }) {
  // No full ingredient list: work only from the key actives the brand names (structured list), flagged as partial.
  const partial = !inci && Array.isArray(keyList);
  const tokens = partial ? [] : parseInci(inci);
  const nameConc = concentrationsFromName(name);
  const matches = [];
  const seen = new Set();
  const unknown = [];

  tokens.forEach((token, idx) => {
    const ing = matchToken(token);
    if (!ing) { unknown.push(token); return; }
    const conc = token.match(pctRe);
    const key = ing.id;
    if (seen.has(key)) {
      const m = matches.find((x) => x.id === key);
      if (m && !m.raw.includes(token)) m.raw.push(token);
      return;
    }
    seen.add(key);
    matches.push({
      id: ing.id, name: ing.name, class: ing.class, position: idx + 1, raw: [token],
      concentration: conc ? parseFloat(conc[1].replace(',', '.')) : (nameConc[ing.id] ?? null),
      concentrationSource: conc ? 'label' : (nameConc[ing.id] != null ? 'product name' : null),
      evidence: ing.evidence.level, negative: !!ing.negative,
    });
  });

  if (partial) {
    for (const k of keyList) {
      const ing = byId.get(k.id);
      if (!ing || seen.has(k.id)) continue;
      seen.add(k.id);
      matches.push({ id: k.id, name: ing.name, class: ing.class, position: null, raw: [k.label || ing.name], concentration: k.pct ?? nameConc[k.id] ?? null,
        concentrationSource: k.pct != null ? k.source : (nameConc[k.id] != null ? 'product name' : null), evidence: ing.evidence.level, negative: !!ing.negative });
    }
  }

  // Name-declared actives that the INCI parser did not match (e.g. truncated lists)
  for (const [id, pct] of Object.entries(nameConc)) {
    if (!seen.has(id) && byId.has(id)) {
      const ing = byId.get(id);
      matches.push({ id, name: ing.name, class: ing.class, position: null, raw: [], concentration: pct, concentrationSource: 'product name', evidence: ing.evidence.level, negative: false });
    }
  }

  const ings = matches.map((m) => ({ m, ing: byId.get(m.id) }));
  const has = (pred) => ings.some(({ ing }) => pred(ing));
  const classes = [...new Set(ings.map(({ ing }) => ing.class))];
  const lowerName = name.toLowerCase();

  // Watch-outs
  const dryingAlcohol = ings.find(({ ing, m }) => ing.id === 'alcohol_denat' && m.position && m.position <= 5);
  const flags = {
    fragrance: partial ? !!claims?.fragrance : has((i) => i.flags?.includes('fragrance')) && !/fragrance[- ]free|sans parfum|unscented/i.test(name),
    essentialOil: has((i) => i.flags?.includes('essential_oil')),
    allergens: ings.filter(({ ing }) => ing.flags?.includes('allergen')).map(({ m }) => m.raw[0]),
    dryingAlcoholHigh: !!dryingAlcohol,
    animalDerived: ings.filter(({ ing }) => ing.flags?.includes('animal_derived')).flatMap(({ m }) => m.raw),
    comedogenicMax: Math.max(0, ...ings.filter(({ ing, m }) => ing.comedogenic != null && (m.position ?? 99) <= 10).map(({ ing }) => ing.comedogenic)),
    harshSurfactant: has((i) => i.class === 'harsh_surfactant'),
  };

  // Texture heuristic (transparent: we show the reason)
  const heavyTop = ings.some(({ ing, m }) => ing.heavy && m.position && m.position <= 5);
  const firstIsOil = /oil|olea|caprylic\/capric|squalane|isododecane/.test(tokens[0] || '') && !/^aqua|^water/.test(tokens[0] || '');
  let texture = 'medium'; let textureReason = 'No strong texture signals';
  if (/micellar|eau micellaire|h2o/i.test(name)) { texture = 'watery'; textureReason = 'Micellar water'; }
  else if (/cleansing oil|oil cleanser|\boil\b/i.test(name) && firstIsOil) { texture = 'oil'; textureReason = 'Oil-based formula'; }
  else if (GEL_CREAM.test(name) && !heavyTop) { texture = 'light'; textureReason = 'Gel-cream format'; }
  else if (heavyTop || RICH_WORDS.test(name)) { texture = 'rich'; textureReason = heavyTop ? 'Heavy occlusive in the first five ingredients' : 'Cream/balm format'; }
  else if (LIGHT_WORDS.test(name)) { texture = 'light'; textureReason = 'Gel/fluid/lotion format'; }
  else if (firstIsOil) { texture = 'oil'; textureReason = 'Water-free, oil-based formula'; }

  // Sun protection facts
  const spfMatch = (name + ' ' + (lowerName.includes('spf') ? '' : inci)).match(/spf\s*(\d{2,3})|(\d{2,3})\s*spf|fps\s*(\d{2,3})/i)
    || name.match(/(\d{2})\s*\+/);
  const spf = spfMatch ? Number(spfMatch[1] || spfMatch[2] || spfMatch[3]) : (category === 'sunscreen' && /\b50\+/.test(name) ? 50 : null);
  const uvFilters = ings.filter(({ ing }) => ing.class === 'uv_filter');
  const uva = uvFilters.some(({ ing }) => ing.uv === 'uva' || ing.uv === 'broad');
  const mineralOnly = uvFilters.length > 0 && uvFilters.every(({ ing }) => ['zinc_oxide', 'titanium_dioxide'].includes(ing.id));
  const waterResistant = /water[- ]resistant|sport|sweat|ultra[- ]resistant|wet skin|peau mouill/i.test(name);

  const keyActives = matches.filter((m) => {
    const ing = byId.get(m.id);
    if (ing.negative || ing.minor || ing.class === 'uv_filter') return false;
    if (partial) return true; // the brand chose to name it as a key ingredient
    if (m.concentration != null) return true;
    // strong actives count even lower in the list (effective at low %), but not when they are clearly pH adjusters at the very end
    if (['retinoid', 'aha', 'bha', 'bpo', 'azelaic', 'vitamin_c'].includes(ing.class)) return (m.position ?? 99) <= Math.max(15, Math.ceil(tokens.length * 0.6));
    return (m.position ?? 99) <= 12;
  });

  let sun = uvFilters.length && (category === 'sunscreen' || spf) ? { spf, broadSpectrum: uva, mineralOnly, waterResistant, filters: uvFilters.map(({ m }) => m.raw[0]) } : null;
  if (partial && category === 'sunscreen') {
    // UV filters are not known; use the brand's own label claims (SPF, PA rating / broad-spectrum) and say so
    sun = {
      spf: claims?.spf ?? spf, broadSpectrum: !!claims?.broadSpectrum || uva, mineralOnly: !!claims?.mineral || mineralOnly,
      waterResistant: !!claims?.waterResistant || waterResistant, filters: uvFilters.map(({ m }) => m.raw[0]), fromClaims: true,
    };
  }

  return {
    tokens: tokens.length, matches, keyActives: keyActives.map((m) => m.id), classes, flags,
    texture, textureReason, sun, unknownCount: unknown.length,
    partial, fragranceFreeClaim: partial ? !!claims?.fragranceFree : undefined,
  };
}

/** Detect conflicts between a set of products (or a single product's own actives). */
export function findConflicts(products) {
  const presence = []; // {class, id, product}
  for (const p of products) {
    // Rinse-off cleansers have too little contact time to matter for layering conflicts
    if (['cleanser', 'first_cleanser'].includes(p.category)) continue;
    for (const m of p.analysis.matches) {
      if (byId.get(m.id)?.minor || !p.analysis.keyActives.includes(m.id)) continue;
      presence.push({ cls: m.class === 'retinoid_weak' ? 'retinoid_weak' : m.class, id: m.id, product: p });
    }
  }
  const out = [];
  for (const rule of CONFLICTS) {
    const matchA = presence.filter((x) => (rule.a.startsWith('id:') ? x.id === rule.a.slice(3) : x.cls === rule.a));
    const matchB = presence.filter((x) => (rule.b.startsWith('id:') ? x.id === rule.b.slice(3) : x.cls === rule.b));
    for (const a of matchA) {
      const b = matchB.find((x) => x.product !== a.product || (rule.a !== rule.b && x.id !== a.id));
      if (!b) continue;
      if (rule.a === rule.b && a.product === b.product) continue;
      const pair = [a.product.id, b.product.id].sort().join('-') + rule.a + rule.b;
      if (out.some((o) => o.key === pair)) continue;
      const highStrength = rule.a === 'vitamin_c' && rule.b === 'niacinamide'
        ? ((a.product.analysis.matches.find((m) => m.id === 'niacinamide')?.concentration || b.product.analysis.matches.find((m) => m.id === 'niacinamide')?.concentration || 0) >= 10)
        : true;
      if (!highStrength) continue;
      out.push({
        key: pair, severity: rule.severity, between: [`${a.product.brand} ${a.product.name}`, `${b.product.brand} ${b.product.name}`],
        ingredients: [byId.get(a.id).name, byId.get(b.id).name], advice: rule.advice, evidence: rule.evidence, basis: rule.basis,
        sameProduct: a.product === b.product,
      });
    }
  }
  return out;
}

/** Ingredient-level search over the knowledge base. */
export function searchIngredients(q) {
  const s = q.toLowerCase().trim();
  if (!s) return [];
  return INGREDIENTS.filter((i) => i.name.toLowerCase().includes(s) || i.aliases.some((a) => a.trim().includes(s) || s.includes(a.trim())) || i.id.includes(s))
    .slice(0, 12);
}

export function publicIngredient(ing) {
  const { aliases, exclude, ...rest } = ing;
  return { ...rest, inciNames: aliases.map((a) => a.trim()) };
}

export { INGREDIENTS, CONFLICTS };
