export class UpstreamError extends Error { constructor(m, o = {}) { super(m); Object.assign(this, o); } }
export async function fetchJson(url, { timeoutMs = 10000 } = {}) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
  let r;
  try { r = await fetch(url, { signal: ctrl.signal }); } catch (e) { throw new UpstreamError(`${new URL(url).host} unreachable`, { retryable: true }); } finally { clearTimeout(t); }
  if (!r.ok) throw new UpstreamError(`${new URL(url).host} responded ${r.status}`, { status: r.status });
  return r.json();
}
