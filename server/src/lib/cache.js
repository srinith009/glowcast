import { db } from '../db.js';

const getStmt = db.prepare('SELECT value, fetched_at, expires_at FROM api_cache WHERE key = ?');
const putStmt = db.prepare('INSERT OR REPLACE INTO api_cache (key, value, fetched_at, expires_at) VALUES (?, ?, ?, ?)');
const inflight = new Map();

/**
 * Read-through cache backed by SQLite.
 * - Fresh hit → returned immediately.
 * - Miss → loader() runs once even with concurrent callers (in-flight de-duplication).
 * - Loader failure with a stale entry → stale value is returned with `stale: true`
 *   so the UI can say "showing data from HH:MM" instead of failing.
 */
export async function cached(key, ttlSeconds, loader) {
  const now = Date.now();
  const row = getStmt.get(key);
  if (row && row.expires_at > now) return { value: JSON.parse(row.value), fetchedAt: row.fetched_at, stale: false, cache: 'hit' };

  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    try {
      const value = await loader();
      putStmt.run(key, JSON.stringify(value), now, now + ttlSeconds * 1000);
      return { value, fetchedAt: now, stale: false, cache: 'miss' };
    } catch (err) {
      if (row) return { value: JSON.parse(row.value), fetchedAt: row.fetched_at, stale: true, cache: 'stale', error: err.message };
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

export function purgeExpired(olderThanMs = 7 * 24 * 3600 * 1000) {
  db.prepare('DELETE FROM api_cache WHERE expires_at < ?').run(Date.now() - olderThanMs);
}
