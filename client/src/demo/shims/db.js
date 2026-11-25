// Browser shim for server/src/db.js — products live in memory (see demo/localApi.js).
export const store = { products: [] };
export const db = { prepare: () => ({ all: () => store.products, get: () => null, run: () => ({}) }) };
export const json = (s, fallback = null) => { if (s == null) return fallback; if (typeof s !== 'string') return s; try { return JSON.parse(s); } catch { return fallback; } };
