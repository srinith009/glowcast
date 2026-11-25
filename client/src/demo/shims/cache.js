// Browser cache: memory + localStorage, with stale-on-error like the server cache.
const mem = new Map();
const LS = 'gc-cache:';
const read = (k) => { if (mem.has(k)) return mem.get(k); try { const v = JSON.parse(localStorage.getItem(LS + k)); if (v) mem.set(k, v); return v; } catch { return null; } };
const write = (k, v) => { mem.set(k, v); try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch { /* quota: memory only */ } };
export async function cached(key, ttl, loader) {
  const hit = read(key);
  if (hit && hit.exp > Date.now()) return { value: hit.value, fetchedAt: hit.at, stale: false, cache: 'hit' };
  try {
    const value = await loader(); const at = Date.now();
    write(key, { value, at, exp: at + ttl * 1000 });
    return { value, fetchedAt: at, stale: false, cache: 'miss' };
  } catch (e) {
    if (hit) return { value: hit.value, fetchedAt: hit.at, stale: true, cache: 'stale', error: e.message };
    throw e;
  }
}
export function purgeExpired() {}
