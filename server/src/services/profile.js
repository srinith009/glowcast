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
  location: z.object({
    lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
    name: z.string().max(120).default(''), country: z.string().max(80).nullable().optional(), timezone: z.string().max(60).nullable().optional(),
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
  if (p.prefs.fragranceFree || flags.has('sensitive')) flags.add('fragrance_free');
  return flags;
}
