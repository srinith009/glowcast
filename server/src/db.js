import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  skin TEXT NOT NULL,        -- skin type, concerns, allergies, current products
  health TEXT NOT NULL,      -- minimal safety flags only (no free-text medical notes)
  prefs TEXT NOT NULL,
  lifestyle TEXT NOT NULL,
  diet TEXT NOT NULL,
  location TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  source_id TEXT NOT NULL UNIQUE,
  source_url TEXT,
  brand TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  quantity TEXT,
  inci TEXT NOT NULL,
  labels TEXT,
  image_url TEXT,
  price_amount REAL,
  price_currency TEXT,
  price_note TEXT,
  price_source_url TEXT,
  price_captured TEXT,
  price_origin TEXT,          -- 'curated' | 'ai-web-search'
  sponsored INTEGER NOT NULL DEFAULT 0,
  affiliate_url TEXT,
  analysis TEXT NOT NULL,     -- cached deterministic INCI analysis
  markets TEXT,               -- JSON list of country codes where it is sold (null = everywhere)
  local_prices TEXT,          -- JSON {country: {amount, currency, source_url}} from the brand's local site
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category);

CREATE TABLE IF NOT EXISTS price_overrides (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  currency TEXT NOT NULL,
  PRIMARY KEY (profile_id, product_id)
);

CREATE TABLE IF NOT EXISTS api_cache (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_cache (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_usage (
  profile_id TEXT NOT NULL,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS routines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  overall INTEGER, oiliness INTEGER, dryness INTEGER, redness INTEGER, breakouts INTEGER,
  routine_done TEXT,
  notes TEXT,
  photo_path TEXT,
  env_snapshot TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_checkins_profile ON checkins(profile_id, date);
`);

// Databases created before markets existed: add the two columns
for (const col of ['markets', 'local_prices']) {
  if (!db.prepare('PRAGMA table_info(products)').all().some((c) => c.name === col)) db.exec(`ALTER TABLE products ADD COLUMN ${col} TEXT`);
}

export const json = (s, fallback = null) => {
  if (s == null) return fallback;
  try { return JSON.parse(s); } catch { return fallback; }
};
