import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(ROOT, '.env') });

const resolveFromRoot = (p, fallback) => path.resolve(ROOT, p || fallback);

export const config = {
  port: Number(process.env.PORT || 8787),
  dbPath: resolveFromRoot(process.env.DATABASE_PATH, 'server/data/glowcast.db'),
  uploadDir: resolveFromRoot(process.env.UPLOAD_DIR, 'server/uploads'),
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  claudeModel: process.env.CLAUDE_MODEL || 'claude-sonnet-4-5',
  claudeHourlyLimit: Number(process.env.CLAUDE_HOURLY_LIMIT || 30),
  weatherTtl: Number(process.env.WEATHER_CACHE_TTL || 1800),
  airTtl: Number(process.env.AIR_CACHE_TTL || 3600),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  userAgent: 'GlowCast/1.0 (self-hosted skincare routine generator)',
};
