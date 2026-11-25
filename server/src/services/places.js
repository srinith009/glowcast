/**
 * Offline India area / PIN-code lookup built from GeoNames postal codes (CC BY 4.0).
 * Pure functions so both the server and the in-browser demo can use them.
 * One search box accepts either a 6-digit PIN code or an area name ("Banjara Hills", "Koramangala Bengaluru").
 */
const titleCase = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

export function buildIndex(placesCsv, districtsCsv) {
  const districts = districtsCsv.trim().split('\n').slice(1).map((l) => { const [, d, s] = l.split(','); return { district: titleCase(d), state: s }; });
  const rows = placesCsv.trim().split('\n').slice(1).map((l) => {
    const [name, pin, d, lat, lon] = l.split(',');
    const dist = districts[Number(d)] || {};
    return { name, pin, lat: Number(lat), lon: Number(lon), district: dist.district, state: dist.state, hay: `${name} ${dist.district} ${dist.state} ${pin}`.toLowerCase() };
  });
  return { rows };
}

export function searchPlaces(index, query, limit = 8) {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (q.length < 2) return [];
  let hits;
  if (/^\d{6}$/.test(q)) hits = index.rows.filter((r) => r.pin === q);
  else if (/^\d{3,5}$/.test(q)) hits = index.rows.filter((r) => r.pin.startsWith(q)).slice(0, 200);
  else {
    const tokens = q.split(' ').filter(Boolean);
    hits = index.rows.filter((r) => tokens.every((t) => r.hay.includes(t)));
    const first = tokens[0];
    const rank = (r) => { const n = r.name.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.startsWith(first) ? 2 : (r.district || '').toLowerCase().startsWith(first) ? 3 : 4; };
    hits = hits.map((r) => [rank(r), r]).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).map((x) => x[1]);
  }
  const seen = new Set();
  const out = [];
  for (const r of hits) {
    const k = `${r.name}|${r.pin}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ name: r.name, district: r.district, admin1: r.state, country: 'India', countryCode: 'IN', pin: r.pin, lat: r.lat, lon: r.lon, timezone: 'Asia/Kolkata', label: `${r.name}, ${r.district} ${r.pin}` });
    if (out.length >= limit) break;
  }
  return out;
}
