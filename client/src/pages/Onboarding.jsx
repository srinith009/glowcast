import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin, Search, Loader2, Check, Lock } from 'lucide-react';
import { useProfile } from '../lib/profile.jsx';
import { api } from '../lib/api.js';
import { CONCERNS, currencySymbol } from '../lib/format.js';
import { currencyFor } from '../../../server/src/services/markets.js';
import { Segmented, MultiChips, TagInput, Notice, ErrorState, Disclosure, AqiPill, Skeleton } from '../components/ui.jsx';
import { Sun, Droplets, Thermometer, Wind } from 'lucide-react';
import { Logo } from '../components/Layout.jsx';

const DRAFT = 'glowcast-onboarding-draft';
const DEFAULT = {
  skin: { type: 'combination', concerns: [], allergies: [], currentProducts: '', retinoidExperience: 'never' },
  health: { pregnancy: 'no', conditions: [], medications: [] },
  prefs: { fragranceFree: false, vegan: false, crueltyFree: false, excludedBrands: [], budgetMax: null, currency: 'INR' },
  lifestyle: { sleepHours: 7, sleepQuality: 'fair', wakeTime: '07:00', outdoorHours: 1, commute: 'none', screenHours: 6, exercise: 'light', makeup: 'never', sunscreenHabit: 'sometimes', smoking: 'no', waterLiters: 2 },
  diet: { pattern: 'vegetarian', sugar: 'weekly', dairy: 'weekly', oily: 'weekly', alcohol: 'none', caffeineCups: 1 },
  location: null,
};
const STEPS = [
  ['Your skin', 'Pick what fits best — you can change it later.'],
  ['Safety', 'Only used to filter out unsafe ingredients.'],
  ['Your day', 'Optional — makes the routine smarter.'],
  ['Your area', 'Type your area, town or city (or an Indian PIN code). We show its live air quality straight away.'],
];
const FREQ = [['rarely', 'Rarely'], ['weekly', 'Weekly'], ['daily', 'Daily']];

function Q({ label, children }) { return <div><p className="label">{label}</p>{children}</div>; }

/** Live conditions for the chosen area, shown the moment it is picked. */
export function LiveConditions({ loc }) {
  const [env, setEnv] = useState(null); const [err, setErr] = useState(null);
  useEffect(() => {
    let on = true; setEnv(null); setErr(null);
    api(`/environment?lat=${loc.lat}&lon=${loc.lon}`).then((e) => on && setEnv(e)).catch((e) => on && setErr(e.message));
    return () => { on = false; };
  }, [loc.lat, loc.lon]);
  if (err) return <p className="text-sm text-muted">Couldn't load conditions: {err}</p>;
  if (!env) return <Skeleton className="h-28" />;
  const day = env.days?.[0];
  return (
    <div className="card !p-4">
      <div className="flex items-center justify-between"><p className="eyebrow">{env.live ? 'Right now' : 'Latest saved reading'} in {loc.name.split(',')[0]}</p>{env.live ? <span className="chip bg-[#3ddc97] text-[#111]"><span className="h-2 w-2 animate-pulse rounded-full bg-[#111]" />Live</span> : <span className="chip bg-surface">Saved</span>}</div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-6xl leading-none tabular">{env.air?.aqi ?? '–'}</p>
          <p className="mt-1 text-xs font-bold text-muted">US AQI · PM2.5 {env.air?.pm25 ?? '–'} µg/m³</p>
        </div>
        <AqiPill aqi={env.air?.aqi} />
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs font-bold tabular">
        <div className="rounded-[6px] border-2 border-line py-2"><Sun size={14} className="mx-auto mb-0.5 text-muted" />UV {day?.uvMax ?? '–'}</div>
        <div className="rounded-[6px] border-2 border-line py-2"><Droplets size={14} className="mx-auto mb-0.5 text-muted" />{env.current?.humidity ?? '–'}%</div>
        <div className="rounded-[6px] border-2 border-line py-2"><Thermometer size={14} className="mx-auto mb-0.5 text-muted" />{env.current ? Math.round(env.current.temp) : '–'}°C</div>
        <div className="rounded-[6px] border-2 border-line py-2"><Wind size={14} className="mx-auto mb-0.5 text-muted" />{env.current ? Math.round(env.current.wind) : '–'} km/h</div>
      </div>
      {env.index && <p className="mt-3 text-sm"><strong>Skin weather {env.index.score}/100 ({env.index.level.toLowerCase()})</strong><span className="text-muted">{env.impacts?.[0] ? ` · ${env.impacts[0].impact}` : ''}</span></p>}
      {!env.live && env.errors?.[0] && <p className="hint mt-2">{env.errors[0]}</p>}
    </div>
  );
}

/** One box: area / town / city anywhere, or an Indian 6-digit PIN. No automatic location detection. */
export function AreaPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const timer = useRef();
  useEffect(() => {
    clearTimeout(timer.current);
    const t = q.trim();
    if (t.length < 3 || (/^\d+$/.test(t) && t.length < 6)) { setRes([]); setMsg(null); return; }
    timer.current = setTimeout(async () => {
      setBusy(true); setMsg(null);
      try { const r = await api(`/geocode?q=${encodeURIComponent(t)}`); setRes(r); if (!r.length) setMsg(/^\d{6}$/.test(t) ? 'No area found for that PIN code.' : 'No matching place. Try your neighbourhood, town or city name.'); }
      catch (e) { setMsg(e.message); }
      setBusy(false);
    }, 300);
    return () => clearTimeout(timer.current);
  }, [q]);
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
        <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Banjara Hills, Brooklyn, Camden or 500034" aria-label="Area, town, city or PIN code" autoComplete="address-level2" />
        {busy && <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-stone-400" />}
      </div>
      {msg && <p className="text-sm text-amber-700 dark:text-amber-400">{msg}</p>}
      {res.length > 0 && (
        <ul className="nb divide-y-2 divide-line overflow-hidden rounded-[8px] bg-surface">
          {res.map((r) => (
            <li key={`${r.name}${r.pin || ''}${r.lat}`}><button type="button" className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-sun hover:text-[#111]"
              onClick={() => { onChange({ lat: r.lat, lon: r.lon, name: [r.name, r.district || r.admin1].filter(Boolean).join(', ') + (r.pin ? ` ${r.pin}` : ''), country: r.country, countryCode: r.countryCode || null, timezone: r.timezone }); setRes([]); setQ(''); }}>
              <MapPin size={15} className="mt-0.5 shrink-0 text-accent" />
              <span><span className="font-medium">{r.name}</span>{r.pin && <span className="text-stone-500"> · {r.pin}</span>}<span className="block text-xs text-stone-500">{[r.district, r.admin1, r.country].filter(Boolean).join(', ')}</span></span>
            </button></li>
          ))}
        </ul>
      )}
      {value && <div className="flex items-center gap-2 text-sm"><Check size={16} className="text-[#16a34a]" /><span><strong>{value.name}</strong>{value.country ? `, ${value.country}` : ''}</span></div>}
      {value && <LiveConditions loc={value} />}
      <p className="hint">We never read your device location. Only rounded coordinates of the area you choose are stored.</p>
    </div>
  );
}

export default function Onboarding({ editing = false }) {
  const { profile, save } = useProfile();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [p, setP] = useState(() => {
    if (editing && profile) { const { id, createdAt, updatedAt, ...rest } = profile; return { ...DEFAULT, ...rest }; } // eslint-disable-line no-unused-vars
    try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d) return d; } catch { /* ignore */ }
    return DEFAULT;
  });
  useEffect(() => { if (!editing) try { localStorage.setItem(DRAFT, JSON.stringify(p)); } catch { /* ignore */ } }, [p, editing]);
  const set = (section, key) => (v) => setP((s) => ({ ...s, [section]: { ...s[section], [key]: v } }));
  const last = step === STEPS.length - 1;
  const submit = async () => {
    setSaving(true); setError(null);
    try { await save(p); try { localStorage.removeItem(DRAFT); } catch { /* ignore */ } nav('/'); } catch (e) { setError(e); }
    setSaving(false);
  };
  const safetyFlags = [
    ...(p.health.pregnancy !== 'no' ? [p.health.pregnancy] : []), ...p.health.conditions, ...p.health.medications,
  ];

  const body = [
    <div key="skin" className="space-y-5">
      <Q label="Skin type"><Segmented name="Skin type" value={p.skin.type} onChange={set('skin', 'type')} options={[['oily', 'Oily'], ['dry', 'Dry'], ['combination', 'Combination'], ['normal', 'Normal'], ['sensitive', 'Sensitive']]} /></Q>
      <Q label="What bothers you most? (up to 3)"><MultiChips values={p.skin.concerns} onChange={(v) => set('skin', 'concerns')(v.slice(-3))} options={CONCERNS} /></Q>
    </div>,
    <div key="safety" className="space-y-5">
      <Q label="Anything that applies to you?">
        <MultiChips values={safetyFlags} onChange={(v) => setP((s) => ({
          ...s, health: {
            pregnancy: ['pregnant', 'breastfeeding', 'trying'].find((x) => v.includes(x) && !safetyFlags.includes(x)) || (v.includes(s.health.pregnancy) ? s.health.pregnancy : 'no'),
            conditions: v.filter((x) => ['eczema', 'rosacea', 'psoriasis', 'seborrheic'].includes(x)),
            medications: v.filter((x) => ['isotretinoin', 'rx_retinoid', 'photosensitizing', 'aspirin_allergy'].includes(x)),
          },
        }))} options={[['pregnant', 'Pregnant'], ['breastfeeding', 'Breastfeeding'], ['trying', 'Trying to conceive'], ['eczema', 'Eczema'], ['rosacea', 'Rosacea'], ['isotretinoin', 'On isotretinoin'], ['rx_retinoid', 'Prescription retinoid'], ['photosensitizing', 'Sun-sensitising medicine']]} />
      </Q>
      <Q label="Ingredients that irritate you (optional)"><TagInput values={p.skin.allergies} onChange={set('skin', 'allergies')} placeholder="e.g. fragrance, coconut oil" /></Q>
      <div className="grid grid-cols-2 gap-3">
        <label className="nb-sm flex items-center gap-2 rounded-[8px] bg-surface p-3 text-sm font-extrabold uppercase"><input type="checkbox" className="h-4 w-4 accent-[#111]" checked={p.prefs.fragranceFree} onChange={(e) => set('prefs', 'fragranceFree')(e.target.checked)} />Fragrance-free</label>
        <label className="nb-sm flex items-center gap-2 rounded-[8px] bg-surface p-3 text-sm font-extrabold uppercase"><input type="checkbox" className="h-4 w-4 accent-[#111]" checked={p.prefs.vegan} onChange={(e) => set('prefs', 'vegan')(e.target.checked)} />Vegan</label>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-stone-500"><Lock size={12} />Health answers are stored as simple flags and never sent to AI.</p>
    </div>,
    <div key="day" className="space-y-5">
      <Q label="Sleep on most nights"><Segmented name="Sleep" value={p.lifestyle.sleepHours <= 5.5 ? 5 : p.lifestyle.sleepHours >= 8 ? 8 : 7} onChange={(v) => set('lifestyle', 'sleepHours')(v)} options={[[5, 'Under 6 h'], [7, '6–8 h'], [8, '8 h +']]} /></Q>
      <Q label="Time outdoors on a typical day"><Segmented name="Outdoors" value={p.lifestyle.outdoorHours >= 3 ? 3 : p.lifestyle.outdoorHours >= 1 ? 1 : 0} onChange={(v) => set('lifestyle', 'outdoorHours')(v)} options={[[0, 'Mostly indoors'], [1, '1–2 h'], [3, '3 h +']]} /></Q>
      <Q label="How do you commute?"><Segmented name="Commute" value={p.lifestyle.commute} onChange={set('lifestyle', 'commute')} options={[['none', 'WFH'], ['car', 'Car / cab'], ['public', 'Bus / metro'], ['two_wheeler', 'Two-wheeler'], ['walk_cycle', 'Walk / cycle']]} /></Q>
      <Q label="Sugary food or sweets"><Segmented name="Sugar" value={p.diet.sugar} onChange={set('diet', 'sugar')} options={FREQ} /></Q>
      <Disclosure title="More (makeup, workouts, dairy, smoking…)">
        <div className="space-y-4">
          <Q label="Makeup"><Segmented name="Makeup" value={p.lifestyle.makeup} onChange={set('lifestyle', 'makeup')} options={[['never', 'Never'], ['sometimes', 'Sometimes'], ['daily', 'Daily']]} /></Q>
          <Q label="Workouts / sweating"><Segmented name="Exercise" value={p.lifestyle.exercise} onChange={set('lifestyle', 'exercise')} options={[['none', 'Rarely'], ['light', 'Light'], ['moderate', 'Moderate'], ['intense', 'Intense']]} /></Q>
          <Q label="Sunscreen habit"><Segmented name="Sunscreen" value={p.lifestyle.sunscreenHabit} onChange={set('lifestyle', 'sunscreenHabit')} options={[['never', 'Never'], ['sometimes', 'Sometimes'], ['daily', 'Daily']]} /></Q>
          <Q label="Dairy"><Segmented name="Dairy" value={p.diet.dairy} onChange={set('diet', 'dairy')} options={FREQ} /></Q>
          <Q label="Oily / fried food"><Segmented name="Oily" value={p.diet.oily} onChange={set('diet', 'oily')} options={FREQ} /></Q>
          <Q label="Smoking"><Segmented name="Smoking" value={p.lifestyle.smoking} onChange={set('lifestyle', 'smoking')} options={[['no', 'No'], ['occasional', 'Sometimes'], ['daily', 'Daily']]} /></Q>
          <Q label="Used retinol before?"><Segmented name="Retinoid" value={p.skin.retinoidExperience} onChange={set('skin', 'retinoidExperience')} options={[['never', 'Never'], ['some', 'A little'], ['regular', 'Regularly']]} /></Q>
        </div>
      </Disclosure>
    </div>,
    <div key="area" className="space-y-5">
      <AreaPicker value={p.location} onChange={(v) => setP((s) => {
        const currency = currencyFor(v);
        return { ...s, location: v, prefs: { ...s.prefs, currency, budgetMax: currency === s.prefs.currency ? s.prefs.budgetMax : null } };
      })} />
      {p.location && <Q label={`Max price per product (${currencySymbol(p.prefs.currency)}, optional)`}><input type="number" min="0" inputMode="numeric" className="input" value={p.prefs.budgetMax ?? ''} placeholder="No limit" onChange={(e) => set('prefs', 'budgetMax')(e.target.value ? Number(e.target.value) : null)} /></Q>}
    </div>,
  ];

  return (
    <div className="min-h-dvh bg-bg">
      <div className="mx-auto max-w-md px-4 py-6">
        <div className="mb-6 flex items-center justify-between"><Logo />{editing && <button className="btn-ghost btn-sm" onClick={() => nav(-1)}>Cancel</button>}</div>
        <div className="mb-4 flex gap-1.5">{STEPS.map((_, i) => <div key={i} className={`h-3 flex-1 rounded-[3px] border-2 border-line ${i <= step ? 'bg-accent' : 'bg-surface'}`} />)}</div>
        <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
        <h1 className="mt-1 text-4xl uppercase">{STEPS[step][0]}</h1>
        <p className="mb-6 mt-1 text-sm text-muted">{STEPS[step][1]}</p>
        {body[step]}
        {error && <div className="mt-4"><ErrorState error={error} title="Could not save" /></div>}
        <div className="mt-6 flex justify-between gap-3">
          <button className="btn-ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowLeft size={16} />Back</button>
          <div className="flex gap-2">
            {step === 2 && <button className="btn-ghost" onClick={() => setStep(3)}>Skip</button>}
            {last
              ? <button className="btn-accent" onClick={submit} disabled={saving || !p.location}>{saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}{editing ? 'Save' : 'Show my routine'}</button>
              : <button className="btn-primary" onClick={() => setStep((s) => s + 1)}>Next<ArrowRight size={16} /></button>}
          </div>
        </div>
        {step === 0 && !editing && <p className="mt-6 text-center text-xs text-muted">About a minute. Your answers stay on this device. Not medical advice.</p>}
      </div>
    </div>
  );
}
