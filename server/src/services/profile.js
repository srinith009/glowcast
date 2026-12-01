import { z } from 'zod';

const freq = z.enum(['rarely', 'weekly', 'daily']);
export const ProfileSchema = z.object({
  skin: z.object({
    type: z.enum(['oily', 'dry', 'combination', 'normal', 'sensitive']),
    concerns: z.array(z.enum(['acne', 'pigmentation', 'dark_circles', 'aging', 'redness', 'dullness', 'pores', 'dehydration'])).max(8).default([]),
    allergies: z.array(z.string().trim().min(2).max(60)).max(30).default([]),
    currentProducts: z.string().max(1000).default(''),
    retinoidExperience: z.enum(['never', 'some', 'regular']).default('never'),
  }),
  health: z.object({
    pregnancy: z.enum(['no', 'pregnant', 'breastfeeding', 'trying']).default('no'),
    conditions: z.array(z.enum(['eczema', 'rosacea', 'psoriasis', 'seborrheic'])).default([]),
    medications: z.array(z.enum(['isotretinoin', 'rx_retinoid', 'photosensitizing', 'aspirin_allergy'])).default([]),
  }).default({}),
  prefs: z.object({
    fragranceFree: z.boolean().default(false),
    vegan: z.boolean().default(false),
    crueltyFree: z.boolean().default(false),
    excludedBrands: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    budgetMax: z.number().positive().max(1e7).nullable().default(null),
    currency: z.string().length(3).default('USD'),
  }),
  lifestyle: z.object({
    sleepHours: z.number().min(0).max(14).default(7),
    sleepQuality: z.enum(['poor', 'fair', 'good']).default('fair'),
    wakeTime: z.string().regex(/^\d{2}:\d{2}$/).default('07:00'),
    outdoorHours: z.number().min(0).max(16).default(1),
    commute: z.enum(['none', 'car', 'public', 'two_wheeler', 'walk_cycle']).default('none'),
    screenHours: z.number().min(0).max(18).default(6),
    exercise: z.enum(['none', 'light', 'moderate', 'intense']).default('light'),
    makeup: z.enum(['never', 'sometimes', 'daily']).default('never'),
    sunscreenHabit: z.enum(['never', 'sometimes', 'daily', 'daily_reapply']).default('sometimes'),
    smoking: z.enum(['no', 'occasional', 'daily']).default('no'),
    waterLiters: z.number().min(0).max(8).default(2),
  }),
  diet: z.object({
    pattern: z.enum(['vegetarian', 'non_vegetarian', 'vegan', 'eggetarian', 'pescatarian']).default('non_vegetarian'),
    sugar: freq.default('weekly'), dairy: freq.default('weekly'), oily: freq.default('weekly'),
    alcohol: z.enum(['none', 'occasional', 'weekly', 'daily']).default('none'),
    caffeineCups: z.number().min(0).max(15).default(1),
  }),
  // Optional "Make it more accurate" answers. Every field can stay blank ('' / null / []).
  deep: z.object({
    ageGroup: z.enum(['', 'u18', '18_24', '25_34', '35_44', '45_54', '55p']).default(''),
    cycle: z.enum(['', 'regular', 'irregular', 'none', 'na']).default(''),
    cycleFlares: z.enum(['', 'yes', 'no', 'unsure']).default(''),
    pcos: z.enum(['', 'yes', 'no', 'unsure']).default(''),
    menopause: z.enum(['', 'no', 'peri', 'post']).default(''),
    acneZones: z.array(z.enum(['forehead', 'cheeks', 'nose', 'jawline', 'chest_back'])).max(5).default([]),
    stress: z.enum(['', 'low', 'medium', 'high']).default(''),
    acHours: z.number().min(0).max(24).nullable().default(null),
    hardWater: z.enum(['', 'yes', 'no', 'unsure']).default(''),
    helmetMask: z.enum(['', 'daily', 'sometimes', 'never']).default(''),
    swim: z.enum(['', 'yes', 'no']).default(''),
    reactions: z.object({
      retinoid: z.enum(['', 'fine', 'mild', 'bad', 'never']).default(''),
      acids: z.enum(['', 'fine', 'mild', 'bad', 'never']).default(''),
      vitamin_c: z.enum(['', 'fine', 'mild', 'bad', 'never']).default(''),
      bpo: z.enum(['', 'fine', 'mild', 'bad', 'never']).default(''),
    }).default({}),
    stingFreq: z.enum(['', 'rarely', 'sometimes', 'often']).default(''),
    fitzpatrick: z.enum(['', '1', '2', '3', '4', '5', '6']).default(''),
    darkMarks: z.enum(['', 'yes', 'no', 'unsure']).default(''),
  }).default({}),
  location: z.object({
    lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
    name: z.string().max(120).default(''), country: z.string().max(80).nullable().optional(), countryCode: z.string().length(2).nullable().optional(), timezone: z.string().max(60).nullable().optional(),
  }).nullable().default(null),
});

/** Derived, explainable flags used by the engine. */
export function profileFlags(p) {
  const conditions = p.health?.conditions || [];
  const meds = p.health?.medications || [];
  const pregnancy = p.health?.pregnancy || 'no';
  const flags = new Set();
  flags.add(p.skin.type);
  if (['pregnant', 'breastfeeding', 'trying'].includes(pregnancy)) flags.add('pregnant');
  if (p.skin.type === 'sensitive' || conditions.includes('rosacea') || conditions.includes('eczema')) flags.add('sensitive');
  conditions.forEach((c) => flags.add(c));
  meds.forEach((m) => flags.add(m));
  if (p.skin.concerns.includes('acne')) flags.add('acne_prone');
  if (p.lifestyle.sleepHours < 6 || p.lifestyle.sleepQuality === 'poor') flags.add('low_sleep');
  if (p.lifestyle.outdoorHours >= 2 || ['two_wheeler', 'walk_cycle'].includes(p.lifestyle.commute)) flags.add('outdoor_long');
  if (['moderate', 'intense'].includes(p.lifestyle.exercise)) flags.add('sweaty');
  if (p.lifestyle.makeup === 'daily') flags.add('makeup_daily');
  if (p.lifestyle.smoking !== 'no') flags.add('smoker');
  if (p.diet.sugar === 'daily' || p.diet.dairy === 'daily' || p.diet.oily === 'daily') flags.add('high_glycemic_diet');
  // ── optional deeper answers ──
  const d = p.deep || {};
  if (d.stingFreq === 'often') { flags.add('sensitive'); flags.add('reactive'); }
  if (d.ageGroup === 'u18') flags.add('age_teen');
  if (['25_34', '35_44', '45_54', '55p'].includes(d.ageGroup)) flags.add('age_25p');
  if (['35_44', '45_54', '55p'].includes(d.ageGroup)) flags.add('age_35p');
  if (['45_54', '55p'].includes(d.ageGroup)) flags.add('age_45p');
  if (d.cycleFlares === 'yes') flags.add('cycle_flares');
  if (d.pcos === 'yes') flags.add('pcos');
  if (['peri', 'post'].includes(d.menopause)) flags.add('menopause');
  if ((d.acneZones || []).includes('jawline') && p.skin.concerns.includes('acne')) flags.add('jawline_acne');
  if ((d.acneZones || []).includes('forehead') || (d.acneZones || []).includes('chest_back')) flags.add('acne_forehead_chest');
  if (d.stress === 'high') flags.add('stress_high');
  if (d.acHours != null && d.acHours >= 6) flags.add('ac_long');
  if (d.hardWater === 'yes') flags.add('hard_water');
  if (d.helmetMask === 'daily') flags.add('friction');
  if (d.swim === 'yes') flags.add('swimmer');
  for (const [k, v] of Object.entries(d.reactions || {})) { if (v === 'bad') flags.add(`tol_${k}_bad`); if (v === 'mild') flags.add(`tol_${k}_mild`); }
  if (['4', '5', '6'].includes(d.fitzpatrick)) flags.add('tone_deep');
  if (d.darkMarks === 'yes' || (flags.has('tone_deep') && p.skin.concerns.includes('acne'))) flags.add('pih_prone');
  if (p.prefs.fragranceFree || flags.has('sensitive')) flags.add('fragrance_free');
  return flags;
}

/** How much of the optional "Make it more accurate" section is filled in (shown as an accuracy meter). */
export const DEEP_FIELDS = ['ageGroup', 'cycle', 'pcos', 'menopause', 'acneZones', 'stress', 'acHours', 'hardWater', 'helmetMask', 'swim', 'reactions', 'stingFreq', 'fitzpatrick', 'darkMarks'];
export function deepCompleteness(p) {
  const d = p.deep || {};
  const answered = DEEP_FIELDS.filter((k) => {
    const v = d[k];
    if (k === 'reactions') return Object.values(v || {}).some(Boolean);
    if (k === 'acneZones') return (v || []).length > 0 || !p.skin.concerns.includes('acne');
    if (k === 'menopause') return !!v || ['u18', '18_24', '25_34'].includes(d.ageGroup);
    if (k === 'pcos') return !!v || d.cycle === 'na';
    return v !== '' && v != null;
  }).length;
  return { answered, total: DEEP_FIELDS.length, accuracy: Math.round(40 + (60 * answered) / DEEP_FIELDS.length) };
}

/** Season for a date and place. India uses the IMD calendar; elsewhere, meteorological seasons by hemisphere. */
export function seasonFor(dateIso, lat, lon) {
  const m = Number((dateIso || new Date().toISOString()).slice(5, 7));
  if (lat != null && lon != null && lat > 6 && lat < 37.5 && lon > 68 && lon < 97.5) {
    const s = m <= 2 ? 'winter' : m <= 5 ? 'summer' : m <= 9 ? 'monsoon' : 'post_monsoon';
    const label = { winter: 'Winter (Jan–Feb)', summer: 'Summer (Mar–May)', monsoon: 'Monsoon (Jun–Sep)', post_monsoon: 'Post-monsoon (Oct–Dec)' }[s];
    return { season: s, label, source: 'India Meteorological Department season calendar' };
  }
  const north = lat == null || lat >= 0;
  const idx = Math.floor((m % 12) / 3); // 0 Dec–Feb, 1 Mar–May, 2 Jun–Aug, 3 Sep–Nov
  const names = north ? ['winter', 'spring', 'summer', 'autumn'] : ['summer', 'autumn', 'winter', 'spring'];
  return { season: names[idx], label: names[idx][0].toUpperCase() + names[idx].slice(1), source: 'Meteorological seasons' };
}
