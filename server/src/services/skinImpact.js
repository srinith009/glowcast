/**
 * Translate weather + air quality into skin impact. Pure functions → easy to test and explain.
 * Thresholds are practical heuristics; evidence notes say how solid each link is.
 */

export function envFlags(day, current = null, air = null) {
  const humidity = current?.humidity ?? day?.humidityMean;
  const dew = current?.dewPoint ?? day?.dewPointMean;
  const uv = day?.uvMax ?? current?.uv;
  const temp = day?.tempMax ?? current?.temp;
  const tmin = day?.tempMin ?? current?.temp;
  const wind = day?.windMax ?? current?.wind;
  const aqi = air?.aqi ?? day?.air?.aqiMax;
  const pm25 = air?.pm25 ?? day?.air?.pm25Mean;
  const ozone = air?.ozone ?? day?.air?.ozoneMax;
  const no2 = air?.no2 ?? day?.air?.no2Mean;
  return {
    humidity, dew, uv, temp, tmin, wind, aqi, pm25, ozone, no2,
    dry: (humidity != null && humidity < 40) || (dew != null && dew < 5),
    veryDry: (day?.humidityMin != null && day.humidityMin < 25) || (dew != null && dew < 0),
    humid: (humidity != null && humidity > 70) || (dew != null && dew > 20),
    hot: temp != null && temp >= 30,
    cold: tmin != null && tmin <= 8,
    windy: wind != null && wind >= 30,
    uvHigh: uv != null && uv >= 6,
    uvVeryHigh: uv != null && uv >= 8,
    uvModerate: uv != null && uv >= 3,
    pollution: (aqi != null && aqi > 100) || (pm25 != null && pm25 > 35),
    pollutionModerate: (aqi != null && aqi > 50) || (pm25 != null && pm25 > 15),
    ozoneHigh: ozone != null && ozone > 100,
    no2High: no2 != null && no2 > 25,
  };
}

/** Human-readable impact cards for one day. */
export function skinImpacts(f) {
  const out = [];
  if (f.uvVeryHigh) out.push({ factor: 'UV', level: 'high', value: `UV ${f.uv}`, impact: 'Very high UV: burns can start within ~15–25 minutes on unprotected fair skin and UV drives pigmentation and photoaging.', actions: ['SPF 50 broad-spectrum, two-finger amount for face & neck', 'Reapply every 2 hours outdoors and after sweating', 'Add an antioxidant serum (vitamin C/E/ferulic) in the morning', 'Hat and shade 11:00–15:00'], evidence: 'strong' });
  else if (f.uvHigh) out.push({ factor: 'UV', level: 'high', value: `UV ${f.uv}`, impact: 'High UV: sunburn and pigment darkening likely without protection.', actions: ['SPF 50 broad-spectrum', 'Reapply every 2 hours outdoors', 'Antioxidant serum in the morning'], evidence: 'strong' });
  else if (f.uvModerate) out.push({ factor: 'UV', level: 'moderate', value: `UV ${f.uv}`, impact: 'Moderate UV: daily SPF still matters, especially for pigmentation and aging concerns.', actions: ['SPF 30–50 broad-spectrum every morning'], evidence: 'strong' });

  if (f.pollution) out.push({ factor: 'Air quality', level: 'high', value: `AQI ${f.aqi ?? '–'} · PM2.5 ${f.pm25 ?? '–'} µg/m³`, impact: 'Particulate pollution is linked with oxidative stress, pigment spots and dullness in observational studies.', actions: ['Double cleanse at night (oil or micellar, then gentle cleanser)', 'Antioxidant serum in the morning', 'Keep the barrier strong with a ceramide moisturiser'], evidence: 'moderate' });
  else if (f.pollutionModerate) out.push({ factor: 'Air quality', level: 'moderate', value: `AQI ${f.aqi ?? '–'}`, impact: 'Moderate pollution; thorough evening cleansing helps remove particles and sunscreen.', actions: ['Cleanse thoroughly at night; double cleanse if you wore SPF/makeup outdoors'], evidence: 'limited' });
  if (f.ozoneHigh) out.push({ factor: 'Ozone', level: 'moderate', value: `O₃ ${f.ozone} µg/m³`, impact: 'Ground-level ozone depletes skin-surface antioxidants (vitamin E) in lab and human exposure studies.', actions: ['Antioxidant serum in the morning'], evidence: 'limited' });

  if (f.veryDry) out.push({ factor: 'Humidity', level: 'high', value: `${f.humidity ?? '–'}% RH · dew point ${f.dew ?? '–'}°C`, impact: 'Very dry air pulls water from skin (higher water loss), causing tightness, flaking and irritation from actives.', actions: ['Richer moisturiser with ceramides/occlusives', 'Apply humectant serums on damp skin and seal them in', 'Skip exfoliating acids tonight'], evidence: 'moderate' });
  else if (f.dry) out.push({ factor: 'Humidity', level: 'moderate', value: `${f.humidity ?? '–'}% RH · dew point ${f.dew ?? '–'}°C`, impact: 'Low humidity: more hydration and barrier support needed.', actions: ['Hydrating serum + moisturiser', 'Gentle, non-foaming cleanser'], evidence: 'moderate' });
  else if (f.humid) out.push({ factor: 'Humidity', level: 'moderate', value: `${f.humidity ?? '–'}% RH · dew point ${f.dew ?? '–'}°C`, impact: 'Humid, muggy air: skin feels oilier and heavy creams can feel occlusive.', actions: ['Switch to gel/lightweight textures', 'Use a fluid or gel sunscreen'], evidence: 'limited' });

  if (f.hot) out.push({ factor: 'Heat', level: 'moderate', value: `${f.temp}°C`, impact: 'Heat increases sweat and sebum; sunscreen can slide off.', actions: ['Water-resistant SPF if sweating', 'Rinse/cleanse after heavy sweating'], evidence: 'limited' });
  if (f.cold) out.push({ factor: 'Cold', level: 'moderate', value: `${f.tmin}°C`, impact: 'Cold air and indoor heating dry the skin barrier.', actions: ['Richer night moisturiser', 'Lukewarm, not hot, water'], evidence: 'limited' });
  if (f.windy) out.push({ factor: 'Wind', level: 'moderate', value: `${f.wind} km/h`, impact: 'Wind accelerates moisture loss and can irritate sensitive skin.', actions: ['Barrier cream on exposed areas', 'Avoid exfoliating tonight'], evidence: 'limited' });
  return out;
}

export function alertLevel(f) {
  let score = 0;
  if (f.uvVeryHigh) score += 2; else if (f.uvHigh) score += 1;
  if (f.pollution) score += 2; else if (f.pollutionModerate) score += 0.5;
  if (f.veryDry) score += 1.5; else if (f.dry) score += 0.5;
  if (f.windy || f.hot || f.cold) score += 0.5;
  if (score >= 3) return 'high';
  if (score >= 1.5) return 'elevated';
  return 'low';
}

/**
 * Skin Weather Index (0–100): how much today's environment stresses skin.
 * Each factor gets a severity 0–1, weighted by how strongly it affects skin (UV and air pollution most),
 * then combined so one severe factor is enough to make the day "High":
 *   index = 100 × (1 − Π(1 − weight × severity))
 */
export const INDEX_WEIGHTS = { uv: 0.9, air: 0.85, dryness: 0.6, heat: 0.4, wind: 0.35 };
export function skinWeatherIndex(f) {
  const c = (x) => Math.max(0, Math.min(1, x));
  const sev = {
    uv: c(((f.uv ?? 0) - 2) / 9),                       // UV 2 → 0, UV 11+ → 1
    air: c(((f.aqi ?? 0) - 50) / 200),                  // AQI 50 (good) → 0, AQI 250+ → 1
    dryness: c(Math.max(f.humidity != null ? (45 - f.humidity) / 30 : 0, f.dew != null ? (8 - f.dew) / 12 : 0)),
    heat: c(((f.temp ?? 0) - 30) / 8) * (f.humidity != null && f.humidity > 60 ? 1 : 0.6),
    wind: c(((f.wind ?? 0) - 20) / 30),
  };
  const score = Math.round(100 * (1 - Object.entries(sev).reduce((acc, [k, v]) => acc * (1 - INDEX_WEIGHTS[k] * v), 1)));
  const level = score <= 25 ? 'Calm' : score <= 50 ? 'Mild' : score <= 75 ? 'High' : 'Severe';
  const parts = Object.fromEntries(Object.entries(sev).map(([k, v]) => [k, Math.round(v * 100)]));
  return { score, level, parts };
}
