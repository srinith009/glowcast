import { config } from '../config.js';

export class UpstreamError extends Error {
  constructor(message, { status, host, retryable = false } = {}) {
    super(message);
    this.status = status;
    this.host = host;
    this.retryable = retryable;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastCall = new Map(); // per-host spacing so we stay polite with free APIs
const MIN_SPACING_MS = 250;

/**
 * fetch JSON with timeout, retry + exponential backoff on 429/5xx/network errors,
 * Retry-After support and per-host request spacing.
 */
export async function fetchJson(url, { retries = 3, timeoutMs = 12000, headers = {} } = {}) {
  const host = new URL(url).host;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const since = Date.now() - (lastCall.get(host) || 0);
    if (since < MIN_SPACING_MS) await sleep(MIN_SPACING_MS - since);
    lastCall.set(host, Date.now());

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': config.userAgent, Accept: 'application/json', ...headers } });
      clearTimeout(timer);
      if (res.ok) return await res.json();

      let body = '';
      try { body = (await res.text()).slice(0, 300); } catch { /* ignore */ }
      const retryable = res.status === 429 || res.status >= 500;
      lastErr = new UpstreamError(`${host} responded ${res.status}${body ? `: ${body}` : ''}`, { status: res.status, host, retryable });
      if (!retryable) throw lastErr;
      // Daily quota messages will not clear with a quick retry
      if (/daily|limit exceeded/i.test(body) && attempt >= 1) throw lastErr;
      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 10000) : 400 * 2 ** attempt);
    } catch (e) {
      clearTimeout(timer);
      if (e instanceof UpstreamError && !e.retryable) throw e;
      lastErr = e instanceof UpstreamError ? e : new UpstreamError(`${host} unreachable (${e.name === 'AbortError' ? 'timeout' : e.message})`, { host, retryable: true });
      if (attempt < retries) await sleep(400 * 2 ** attempt);
    }
  }
  throw lastErr;
}
