import { fetchJson, UpstreamError } from '../lib/http.js';
import { cached } from '../lib/cache.js';
import { config } from '../config.js';
import { searchPlaces } from './places.js';

const r2 = (n) => Math.round(n * 100) / 100;
const avg = (a) => { const v = a.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const max = (a) => { const v = a.filter((x) => x != null); return v.length ? Math.max(...v) : null; };
const min = (a) => { const v = a.filter((x) => x != null); return v.length ? Math.min(...v) : null; };
const round = (n, d = 0) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

/** Manual location search: India area names or 6-digit PIN codes (offline GeoNames data) + worldwide cities (Open-Meteo). */
let indiaIndex = null;
export function setIndiaIndex(idx) { indiaIndex = idx; }
export async function geocode(q) {
  const india = indiaIndex ? searchPlaces(indiaIndex, q, 8) : [];
  if (/^\d+$/.test(q.trim())) return india;
  let world = [];
  try { world = await worldGeocode(q); } catch { /* offline India results still work */ }
  const out = [...india];
  for (const w of world) if (!out.some((x) => Math.abs(x.lat - w.lat) < 0.05 && Math.abs(x.lon - w.lon) < 0.05)) out.push(w);
  const ql = q.trim().toLowerCase();
  return out.map((r, i) => [r.name.toLowerCase() === ql ? 0 : 1, i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]).slice(0, 10);
}

async function worldGeocode(q) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
  const { value } = await cached(`geo:${q.toLowerCase()}`, 7 * 24 * 3600, () => fetchJson(url));
  return (value.results || []).map((r) => ({
    name: r.name, admin1: r.admin1 || null, country: r.country || null, countryCode: r.country_code || null,
    lat: r.latitude, lon: r.longitude, timezone: r.timezone || null, label: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
  }));
}

// ───────────────────────── Weather ─────────────────────────
async function openMeteoWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: '7',
    current: 'temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,wind_speed_10m,uv_index,is_day,weather_code',
    hourly: 'temperature_2m,relative_humidity_2m,dew_point_2m,uv_index,wind_speed_10m',
    daily: 'temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max,wind_speed_10m_max,weather_code,sunrise,sunset',
  });
  const d = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  const hourly = d.hourly.time.map((t, i) => ({
    time: t, temp: d.hourly.temperature_2m[i], humidity: d.hourly.relative_humidity_2m[i],
    dewPoint: d.hourly.dew_point_2m[i], uv: d.hourly.uv_index[i], wind: d.hourly.wind_speed_10m[i],
  }));
  const days = d.daily.time.map((date, i) => {
    const hs = hourly.filter((h) => h.time.startsWith(date));
    return {
      date, tempMax: d.daily.temperature_2m_max[i], tempMin: d.daily.temperature_2m_min[i], uvMax: round(d.daily.uv_index_max[i], 1),
      precipProb: d.daily.precipitation_probability_max[i], windMax: d.daily.wind_speed_10m_max[i], weatherCode: d.daily.weather_code[i],
      humidityMean: round(avg(hs.map((h) => h.humidity))), humidityMin: round(min(hs.map((h) => h.humidity))),
      dewPointMean: round(avg(hs.map((h) => h.dewPoint)), 1), sunrise: d.daily.sunrise[i], sunset: d.daily.sunset[i],
    };
  });
  return {
    source: 'Open-Meteo', timezone: d.timezone, utcOffsetSeconds: d.utc_offset_seconds,
    current: {
      time: d.current.time, temp: d.current.temperature_2m, feelsLike: d.current.apparent_temperature, humidity: d.current.relative_humidity_2m,
      dewPoint: d.current.dew_point_2m, wind: d.current.wind_speed_10m, uv: d.current.uv_index, isDay: !!d.current.is_day, weatherCode: d.current.weather_code,
    },
    hourly, days,
  };
}

/** Fallback: MET Norway Locationforecast (free, needs a User-Agent). UV is a clear-sky estimate. */
async function metNoWeather(lat, lon) {
  const d = await fetchJson(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${r2(lat)}&lon=${r2(lon)}`);
  const ts = d.properties.timeseries;
  const hourly = ts.map((t) => {
    const x = t.data.instant.details;
    return { time: t.time.slice(0, 16), temp: x.air_temperature, humidity: x.relative_humidity, dewPoint: x.dew_point_temperature, uv: x.ultraviolet_index_clear_sky ?? null, wind: x.wind_speed != null ? x.wind_speed * 3.6 : null };
  });
  const dates = [...new Set(hourly.map((h) => h.time.slice(0, 10)))].slice(0, 7);
  const days = dates.map((date) => {
    const hs = hourly.filter((h) => h.time.startsWith(date));
    return {
      date, tempMax: max(hs.map((h) => h.temp)), tempMin: min(hs.map((h) => h.temp)), uvMax: round(max(hs.map((h) => h.uv)), 1), precipProb: null,
      windMax: round(max(hs.map((h) => h.wind))), weatherCode: null, humidityMean: round(avg(hs.map((h) => h.humidity))),
      humidityMin: round(min(hs.map((h) => h.humidity))), dewPointMean: round(avg(hs.map((h) => h.dewPoint)), 1), sunrise: null, sunset: null,
    };
  });
  const c = hourly[0];
  return {
    source: 'MET Norway (fallback; times in UTC, UV is a clear-sky estimate)', timezone: 'UTC', utcOffsetSeconds: 0,
    current: { time: c.time, temp: c.temp, feelsLike: null, humidity: c.humidity, dewPoint: c.dewPoint, wind: round(c.wind), uv: c.uv, isDay: null, weatherCode: null },
    hourly, days,
  };
}

// ───────────────────────── Air quality ─────────────────────────
async function openMeteoAir(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: '5',
    current: 'us_aqi,european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide',
    hourly: 'us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide',
  });
  const d = await fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`);
  const hourly = d.hourly.time.map((t, i) => ({ time: t, aqi: d.hourly.us_aqi[i], pm25: d.hourly.pm2_5[i], pm10: d.hourly.pm10[i], ozone: d.hourly.ozone[i], no2: d.hourly.nitrogen_dioxide[i] }));
  const dates = [...new Set(hourly.map((h) => h.time.slice(0, 10)))];
  return {
    source: 'Open-Meteo Air Quality (CAMS)',
    current: { time: d.current.time, aqi: d.current.us_aqi, euAqi: d.current.european_aqi, pm25: d.current.pm2_5, pm10: d.current.pm10, ozone: d.current.ozone, no2: d.current.nitrogen_dioxide },
    days: dates.map((date) => {
      const hs = hourly.filter((h) => h.time.startsWith(date));
      return { date, aqiMax: max(hs.map((h) => h.aqi)), aqiMean: round(avg(hs.map((h) => h.aqi))), pm25Mean: round(avg(hs.map((h) => h.pm25)), 1), ozoneMax: round(max(hs.map((h) => h.ozone))), no2Mean: round(avg(hs.map((h) => h.no2)), 1) };
    }),
  };
}

export function aqiCategory(aqi) {
  if (aqi == null) return { label: 'Unknown', level: 0 };
  if (aqi <= 50) return { label: 'Good', level: 1 };
  if (aqi <= 100) return { label: 'Moderate', level: 2 };
  if (aqi <= 150) return { label: 'Unhealthy for sensitive groups', level: 3 };
  if (aqi <= 200) return { label: 'Unhealthy', level: 4 };
  if (aqi <= 300) return { label: 'Very unhealthy', level: 5 };
  return { label: 'Hazardous', level: 6 };
}

export function uvCategory(uv) {
  if (uv == null) return { label: 'Unknown', level: 0 };
  if (uv < 3) return { label: 'Low', level: 1 };
  if (uv < 6) return { label: 'Moderate', level: 2 };
  if (uv < 8) return { label: 'High', level: 3 };
  if (uv < 11) return { label: 'Very high', level: 4 };
  return { label: 'Extreme', level: 5 };
}

/**
 * Combined, cached environment snapshot. Each upstream is independent: if air quality fails we still
 * return weather (and vice-versa) with a clear `errors` list so the UI can show partial data honestly.
 */
export async function getEnvironment(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new UpstreamError('Invalid coordinates', { status: 400 });
  const key = `${r2(lat)},${r2(lon)}`;
  const errors = [];
  const meta = {};

  let weather = null;
  try {
    const w = await cached(`wx:${key}`, config.weatherTtl, async () => {
      try { return await openMeteoWeather(lat, lon); } catch (e) {
        errors.push(`Open-Meteo weather unavailable (${e.status || e.message}); using MET Norway fallback.`);
        return await metNoWeather(lat, lon);
      }
    });
    weather = w.value; meta.weather = { fetchedAt: w.fetchedAt, stale: w.stale, cache: w.cache };
    if (w.stale) errors.push(`Weather providers unreachable — showing cached data from ${new Date(w.fetchedAt).toISOString()}.`);
  } catch (e) { errors.push(`Weather unavailable: ${e.message}`); }

  let air = null;
  try {
    const a = await cached(`aq:${key}`, config.airTtl, () => openMeteoAir(lat, lon));
    air = a.value; meta.air = { fetchedAt: a.fetchedAt, stale: a.stale, cache: a.cache };
    if (a.stale) errors.push(`Air-quality provider unreachable — showing cached data from ${new Date(a.fetchedAt).toISOString()}.`);
  } catch (e) { errors.push(`Air quality unavailable: ${e.message}`); }

  if (!weather && !air) throw new UpstreamError(errors.join(' '), { status: 503 });

  // Merge per-day so the engine has one object per date
  const days = (weather?.days || air?.days || []).map((d) => {
    const a = air?.days.find((x) => x.date === d.date) || null;
    return { ...(weather ? d : { date: d.date }), air: a };
  });

  return {
    location: { lat, lon }, timezone: weather?.timezone || null,
    current: weather ? { ...weather.current, uvCategory: uvCategory(weather.current.uv) } : null,
    air: air ? { ...air.current, category: aqiCategory(air.current.aqi) } : null,
    days, hourlyToday: weather ? weather.hourly.filter((h) => h.time.startsWith(days[0]?.date)) : [],
    sources: { weather: weather?.source || null, air: air?.source || null },
    meta, errors,
  };
}
