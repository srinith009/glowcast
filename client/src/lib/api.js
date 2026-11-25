import { useCallback, useEffect, useRef, useState } from 'react';
import * as local from '../demo/localApi.js';

/**
 * GlowCast runs "local-first": the recommendation engine runs in the browser and your answers,
 * routines and check-ins stay in this browser (localStorage). Live weather, air quality, area search
 * and product search are fetched directly from free public APIs (Open-Meteo, Open Beauty Facts).
 */
export const DEMO = true; // kept for components that show preview-only helpers

export class ApiError extends Error {
  constructor(message, { status, code, detail } = {}) { super(message); this.status = status; this.code = code; this.detail = detail; }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  try { return await local.localApi(path, { method, body, form }); } catch (e) { throw new ApiError(e.message, { status: e.status || 500, code: e.code }); }
}

export function profileId() { return 'local'; }
export function forgetProfileId() {}
export const fileUrl = (path) => { const m = path.match(/^\/checkins\/(\d+)\/photo/); return m ? local.photoUrl(Number(m[1])) : '#'; };

/** Small data-fetching hook with loading/error/reload. */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try { const data = await api(path); if (n === seq.current) setState({ data, error: null, loading: false }); }
    catch (error) { if (n === seq.current) setState({ data: null, error, loading: false }); }
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: load, setData: (d) => setState((s) => ({ ...s, data: d })) };
}
