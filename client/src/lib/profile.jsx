import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);

export function ProfileProvider({ children }) {
  const [profile, setProfile] = useState(undefined); // undefined = loading, null = none
  const [error, setError] = useState(null);
  const [meta, setMeta] = useState(null);
  const [planVersion, setPlanVersion] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try { setProfile(await api('/profile')); } catch (e) { if (e.status === 404) setProfile(null); else { setError(e); setProfile(null); } }
  }, []);
  useEffect(() => { load(); api('/meta').then(setMeta).catch(() => {}); }, [load]);

  const save = async (p) => { const saved = await api('/profile', { method: 'PUT', body: p }); setProfile(saved); setPlanVersion((v) => v + 1); return saved; };
  const refreshPlan = useCallback(() => setPlanVersion((v) => v + 1), []); // e.g. after a check-in, so the routine re-learns
  return <Ctx.Provider value={{ profile, setProfile, save, reload: load, error, meta, planVersion, refreshPlan }}>{children}</Ctx.Provider>;
}

export const useProfile = () => useContext(Ctx);
