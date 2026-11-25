/**
 * Optional Claude integration. Used ONLY for:
 *  1. Plain-language "why this for you" explanations of already-computed scores.
 *  2. Researching unknown ingredients (with web search) — results are labelled AI-researched.
 *  3. Looking up a current price on the web (labelled, with source URL).
 * Claude never changes a Match Score; scoring stays deterministic in scoring.js.
 * Only non-identifying context is sent (skin type, concerns, weather flags, product data) —
 * never pregnancy status, medications, conditions, location name or check-in notes.
 */
import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { db } from '../db.js';

const client = config.anthropicKey ? new Anthropic({ apiKey: config.anthropicKey, maxRetries: 3, timeout: 90_000 }) : null;
export const claudeEnabled = () => !!client;

export class AiLimitError extends Error { constructor(m) { super(m); this.status = 429; } }

function checkBudget(profileId) {
  const since = Date.now() - 3600_000;
  db.prepare('DELETE FROM ai_usage WHERE at < ?').run(since - 86400_000);
  const n = db.prepare('SELECT COUNT(*) n FROM ai_usage WHERE profile_id = ? AND at > ?').get(profileId || 'anon', since).n;
  if (n >= config.claudeHourlyLimit) throw new AiLimitError(`AI request limit reached (${config.claudeHourlyLimit}/hour). Deterministic results are still shown.`);
  db.prepare('INSERT INTO ai_usage (profile_id, at) VALUES (?, ?)').run(profileId || 'anon', Date.now());
}

const cacheGet = (k, maxAgeMs) => {
  const row = db.prepare('SELECT value, created_at FROM ai_cache WHERE key = ?').get(k);
  return row && Date.now() - row.created_at < maxAgeMs ? JSON.parse(row.value) : null;
};
const cachePut = (k, v) => db.prepare('INSERT OR REPLACE INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)').run(k, JSON.stringify(v), Date.now());
const hash = (o) => crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 32);

function extractJson(text) {
  const m = text.match(/```json\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (!m) throw new Error('No JSON in model output');
  return JSON.parse(m[1]);
}

function collect(resp) {
  let text = ''; const urls = new Set();
  for (const b of resp.content) {
    if (b.type === 'text') { text += b.text; (b.citations || []).forEach((c) => c.url && urls.add(c.url)); }
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) b.content.forEach((r) => r.url && urls.add(r.url));
  }
  return { text, urls: [...urls] };
}

/** 1. Explanations for ranked picks. Input is already-scored data; output is text only. */
export async function explainPicks(profileId, { skinType, concerns, envFlags, picks }) {
  if (!client) return null;
  const payload = { skinType, concerns, envFlags, picks: picks.map((p) => ({ id: p.id, product: `${p.brand} ${p.name}`, step: p.step, score: p.score, keyActives: p.keyActives.map((k) => `${k.name}${k.concentration ? ` ${k.concentration}%` : ''} (${k.evidence})`), reasons: Object.fromEntries(Object.entries(p.breakdown).map(([k, v]) => [k, v.reasons.slice(0, 2)])) })) };
  const key = `explain:${hash(payload)}`;
  const hit = cacheGet(key, 7 * 86400_000);
  if (hit) return hit;
  checkBudget(profileId);
  const resp = await client.messages.create({
    model: config.claudeModel, max_tokens: 2000,
    system: 'You write short, plain-language skincare explanations for a consumer app. Rules: use ONLY the facts provided; never invent ingredients, prices, results or studies; never promise results ("may help", not "will"); mention evidence level when relevant; no medical diagnosis; max 45 words per product; second person; no marketing tone.',
    messages: [{ role: 'user', content: `Write a "why this for you" note for each product. Return JSON: {"<id>": "<text>"}.\n\n${JSON.stringify(payload)}` }],
  });
  const out = extractJson(collect(resp).text);
  cachePut(key, out);
  return out;
}

/** 2. Unknown-ingredient research with web search. */
export async function researchIngredient(profileId, name) {
  if (!client) return null;
  const key = `ing:${name.toLowerCase().trim()}`;
  const hit = cacheGet(key, 30 * 86400_000);
  if (hit) return hit;
  checkBudget(profileId);
  const resp = await client.messages.create({
    model: config.claudeModel, max_tokens: 2500,
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4 }],
    system: 'You are a cautious cosmetic-science researcher. Prefer primary sources: EU CosIng, PubMed/peer-reviewed reviews, dermatology society guidance, CIR safety assessments. If evidence is thin say "limited data". Never overstate. Output a single JSON object only.',
    messages: [{ role: 'user', content: `Research the cosmetic ingredient "${name}". Return JSON with keys: inciName, otherNames (array), functions (array, CosIng functions if found), whatItDoes, evidenceLevel ("strong"|"moderate"|"limited"), evidenceSummary, goodFor (array of skin types/concerns), avoidIf (array), irritancy ("low"|"medium"|"high"|"unknown"), comedogenicRating (number 0-5 or null), pregnancy ("generally considered ok"|"caution"|"avoid"|"unknown"), sources (array of URLs you actually used).` }],
  });
  const { text, urls } = collect(resp);
  const data = extractJson(text);
  const out = { ...data, sources: [...new Set([...(data.sources || []), ...urls])].slice(0, 8), generatedBy: `Claude (${config.claudeModel}) with web search`, generatedAt: new Date().toISOString(), label: 'AI-researched summary — verify with the linked sources' };
  cachePut(key, out);
  return out;
}

/** 3. Price lookup on the web; returns null if nothing trustworthy is found. */
export async function lookupPrice(profileId, { brand, name, quantity, currency }) {
  if (!client) return null;
  checkBudget(profileId);
  const resp = await client.messages.create({
    model: config.claudeModel, max_tokens: 1500,
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }],
    system: 'Find the current list price of a specific skincare product, preferring the brand\'s official site, then major authorised retailers. Do not guess. If you cannot find a clear price for this exact product, return {"found": false}. Output a single JSON object only.',
    messages: [{ role: 'user', content: `Product: ${brand} ${name}${quantity ? ` (${quantity})` : ''}. Preferred currency/market: ${currency}. Return JSON {"found": boolean, "amount": number, "currency": "ISO code", "size": string, "sourceUrl": string, "retailer": string}.` }],
  });
  const { text } = collect(resp);
  const d = extractJson(text);
  if (!d.found || !d.amount || !d.currency || !/^https?:\/\//.test(d.sourceUrl || '')) return null;
  return d;
}
