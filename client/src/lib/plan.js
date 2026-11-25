import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import { useProfile } from './profile.jsx';

// Plan is shared by Today / Routine / Week; cache it for 10 minutes per profile version.
let cache = { version: -1, at: 0, data: null, promise: null };

export function bustPlan() { cache = { version: -1, at: 0, data: null, promise: null }; }

export function usePlan() {
  const { planVersion } = useProfile();
  const [state, setState] = useState(() => (cache.version === planVersion && cache.data ? { data: cache.data, loading: false, error: null } : { data: null, loading: true, error: null }));

  const load = useCallback(async (force = false) => {
    const fresh = cache.version === planVersion && cache.data && Date.now() - cache.at < 600_000;
    if (fresh && !force) { setState({ data: cache.data, loading: false, error: null }); return; }
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      if (!cache.promise || force || cache.version !== planVersion) {
        cache.version = planVersion;
        cache.promise = api('/plan').finally(() => { cache.promise = null; });
      }
      const data = await cache.promise;
      cache = { ...cache, data, at: Date.now() };
      setState({ data, loading: false, error: null });
    } catch (error) { setState({ data: null, loading: false, error }); }
  }, [planVersion]);

  useEffect(() => { load(); }, [load]);
  return { ...state, reload: () => load(true) };
}
