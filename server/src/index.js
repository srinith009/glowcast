import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config, ROOT } from './config.js';
import { seedProducts } from './seed.js';
import { purgeExpired } from './lib/cache.js';
import { api } from './routes/api.js';
import { claudeEnabled } from './services/claude.js';
import { setIndiaIndex } from './services/environment.js';
import { buildIndex } from './services/places.js';
import { setImageResolver } from './services/recommend.js';

const DATA = path.join(ROOT, 'server', 'data');
setIndiaIndex(buildIndex(zlib.gunzipSync(fs.readFileSync(path.join(DATA, 'geo', 'in_places.csv.gz'))).toString('utf8'), fs.readFileSync(path.join(DATA, 'geo', 'in_districts.csv'), 'utf8')));
const photoIndex = JSON.parse(fs.readFileSync(path.join(DATA, 'photos', 'photos.index.json'), 'utf8'));
setImageResolver((p) => (photoIndex[p.source_id] ? `/photos/${p.source_id}.webp` : p.image_url || null));

const seeded = seedProducts();
purgeExpired();

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '200kb' }));
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); next(); });

// Inbound rate limits protect the free upstream APIs and your Claude budget
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use(['/api/ingredients/research', '/api/plan/explain', '/api/products/:id/price-lookup'], rateLimit({ windowMs: 60_000, limit: 6, message: { error: 'Too many AI requests — please wait a minute.' } }));

// product photos are unpacked into client/public/photos by `node client/scripts/prepare-data.mjs` and served with the built site
app.get('/api/health', (req, res) => res.json({ ok: true, claude: claudeEnabled() }));
app.use('/api', api);

// Serve the built client in production (npm run build && npm start)
const dist = path.join(ROOT, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(err);
  const body = { error: status === 503 ? 'An upstream data provider is unavailable right now. Please try again shortly.' : err.message || 'Unexpected error' };
  if (status === 503 && err.message) body.detail = err.message;
  res.status(status).json(body);
});

app.listen(config.port, () => {
  console.log(`GlowCast API on http://localhost:${config.port}  (products ${seeded.skipped ? 'loaded' : `seeded: ${seeded.inserted}`}, Claude ${claudeEnabled() ? 'enabled' : 'disabled'})`);
});
