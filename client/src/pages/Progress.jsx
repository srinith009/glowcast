import { useState } from 'react';
import { Camera, Loader2, Trash2, Check } from 'lucide-react';
import { api, useApi, fileUrl } from '../lib/api.js';
import { Skeleton, ErrorState, Notice, Disclosure, MultiChips } from '../components/ui.jsx';
import { usePlan } from '../lib/plan.js';
import { useProfile } from '../lib/profile.jsx';
import Proof from '../components/Proof.jsx';

const REACTIONS = [['stinging', 'Stinging / burning'], ['redness', 'Redness'], ['peeling', 'Peeling / flaking'], ['rash', 'Rash / itchy'], ['dryness', 'Dry / tight'], ['breakouts', 'New breakouts'], ['itchy_bumps', 'Small itchy bumps']];
const RX_LABEL = Object.fromEntries(REACTIONS);

/** The products currently in the user's routine (top pick of each step), for "which product do you suspect?". */
function routineProducts(plan) {
  if (!plan) return [];
  const steps = [...plan.am, ...plan.pm.base.filter((s) => !s.rotation), ...Object.values(plan.pm.nights || {})];
  const seen = new Map();
  for (const s of steps) { const p = s.products?.[0]; if (p?.sourceId && !seen.has(p.sourceId)) seen.set(p.sourceId, p); }
  return [...seen.values()];
}
import { today } from '../lib/format.js';

const METRICS = [['overall', 'Overall', 'How happy are you with your skin?', true], ['oiliness', 'Oiliness', '1 = not oily, 5 = very oily'], ['dryness', 'Dryness / tightness', '1 = none, 5 = very dry'], ['redness', 'Redness / irritation', '1 = none, 5 = a lot']];

function Rating({ value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onChange(value === n ? null : n)}
          className={`h-9 w-9 rounded-full border text-sm font-semibold transition ${value === n ? 'border-glow-500 bg-glow-500 text-white' : 'border-sand-200 bg-white hover:border-glow-300 dark:border-ink-600 dark:bg-ink-700'}`}>{n}</button>
      ))}
    </div>
  );
}

/** Minimal accessible trend chart (SVG) for one metric over the last 30 check-ins. */
function Trend({ rows, k, label, better = 'low' }) {
  const pts = rows.filter((r) => r[k] != null).slice(0, 30).reverse();
  if (pts.length < 2) return null;
  const W = 280; const H = 70; const x = (i) => 8 + (i * (W - 16)) / (pts.length - 1); const y = (v) => H - 8 - ((v - 1) * (H - 16)) / 4;
  const first = pts[0][k]; const last = pts[pts.length - 1][k]; const delta = last - first;
  const improving = better === 'high' ? delta > 0 : delta < 0;
  return (
    <div className="rounded-xl border border-sand-200 p-3 dark:border-ink-600">
      <div className="flex justify-between text-sm"><span className="font-medium">{label}</span><span className={delta === 0 ? 'text-stone-500' : improving ? 'text-emerald-600' : 'text-amber-600'}>{delta === 0 ? 'steady' : `${delta > 0 ? '+' : ''}${delta} since ${pts[0].date}`}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label={`${label} trend from ${first} to ${last}`}>
        {[1, 3, 5].map((v) => <line key={v} x1="8" x2={W - 8} y1={y(v)} y2={y(v)} className="stroke-sand-200 dark:stroke-ink-600" strokeDasharray="2 3" />)}
        <polyline fill="none" strokeWidth="2.5" strokeLinejoin="round" className="stroke-glow-500" points={pts.map((p, i) => `${x(i)},${y(p[k])}`).join(' ')} />
        {pts.map((p, i) => <circle key={p.id} cx={x(i)} cy={y(p[k])} r="3" className="fill-glow-500"><title>{`${p.date}: ${p[k]}`}</title></circle>)}
      </svg>
    </div>
  );
}

export default function Progress() {
  const list = useApi('/checkins');
  const blank = { date: today(), overall: null, oiliness: null, dryness: null, redness: null, breakouts: '', routineDone: 'both', notes: '', reactions: [], suspects: [] };
  const { data: plan } = usePlan();
  const { refreshPlan } = useProfile();
  const mine = routineProducts(plan);
  const [f, setF] = useState(blank);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(null); const [ok, setOk] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null); setOk(false);
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => { if (Array.isArray(v)) { if (v.length) fd.append(k, v.join(',')); } else if (v != null && v !== '') fd.append(k, v); });
    if (photo) fd.append('photo', photo);
    try { await api('/checkins', { method: 'POST', form: fd }); setF(blank); setPhoto(null); setOk(true); list.reload(); refreshPlan(); } catch (x) { setErr(x); }
    setBusy(false);
  };
  const rows = list.data || [];

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">Daily check-in</h1>
        <p className="text-sm text-stone-500">10 seconds a day. Most routines need 6–12 weeks to judge.</p>
      </div>
      <form onSubmit={submit} className="card space-y-4">
        <div><span className="label">How does your skin feel today?</span>
          <div className="flex justify-between gap-1" role="radiogroup" aria-label="Overall">
            {[[1, '😣', 'Bad'], [2, '😕', 'Meh'], [3, '🙂', 'Okay'], [4, '😊', 'Good'], [5, '🤩', 'Great']].map(([n, e, l]) => (
              <button key={n} type="button" role="radio" aria-checked={f.overall === n} onClick={() => setF({ ...f, overall: n })}
                className={`flex flex-1 flex-col items-center rounded-2xl border py-2 text-xs transition ${f.overall === n ? 'border-glow-400 bg-glow-50 font-semibold dark:bg-glow-900/30' : 'border-sand-200 dark:border-ink-600'}`}><span className="text-2xl" aria-hidden="true">{e}</span>{l}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="btn-ghost btn-sm cursor-pointer"><Camera size={14} />{photo ? photo.name.slice(0, 18) : 'Add photo'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] || null)} /></label>
        </div>
        <div><span className="label">Anything new since last time?</span>
          <MultiChips values={f.reactions} onChange={(v) => setF({ ...f, reactions: v, suspects: v.length ? f.suspects : [] })} options={REACTIONS} />
          {f.reactions.some((r) => r !== 'dryness') && mine.length > 0 && (
            <div className="mt-3"><span className="label !mb-1">Which product do you suspect? (optional)</span>
              <p className="hint mb-2">We'll pause only that product for 4 weeks and go gentler on the same type of active.<Proof ids={['mukherjee2006', 'yentzer2009']} label="Why" /></p>
              <MultiChips values={f.suspects} onChange={(v) => setF({ ...f, suspects: v })} options={mine.map((p) => [p.sourceId, `${p.brand} ${p.name.length > 34 ? `${p.name.slice(0, 32)}…` : p.name}`])} />
            </div>
          )}
        </div>
        <input className="input" maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Note (optional): new product, stress, period…" />
        <Disclosure title="More details (oiliness, redness, breakouts…)">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
              <label className="block"><span className="label">Date</span><input type="date" className="input" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
              <label className="block"><span className="label">Routine done</span>
                <select className="input" value={f.routineDone} onChange={(e) => setF({ ...f, routineDone: e.target.value })}><option value="both">AM + PM</option><option value="am">AM only</option><option value="pm">PM only</option><option value="none">Skipped</option></select></label>
              <label className="block"><span className="label">New breakouts</span><input type="number" min="0" className="input w-24" value={f.breakouts} onChange={(e) => setF({ ...f, breakouts: e.target.value })} /></label>
            </div>
            {METRICS.filter(([k]) => k !== 'overall').map(([k, label, hint]) => (
              <div key={k}><span className="label">{label}</span><Rating label={label} value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} /><p className="hint mt-1">{hint}</p></div>
            ))}
          </div>
        </Disclosure>
        <p className="hint">Photos stay private to you and are never sent to AI.</p>
        {err && <ErrorState error={err} title="Check-in not saved" />}
        {ok && <p className="flex items-center gap-1 text-sm font-semibold text-emerald-700"><Check size={16} />Saved with today's weather. Your routine has re-learned from it — see “Tuned for you” on Today.</p>}
        <button className="btn-primary w-full" disabled={busy || !f.overall}>{busy && <Loader2 size={16} className="animate-spin" />}Save check-in</button>
      </form>

      {list.loading && <Skeleton className="h-40" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {rows.length >= 2 && (
        <section><h2 className="h-section mb-2">Trends</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Trend rows={rows} k="overall" label="Overall" better="high" /><Trend rows={rows} k="oiliness" label="Oiliness" /><Trend rows={rows} k="dryness" label="Dryness" /><Trend rows={rows} k="redness" label="Redness" />
          </div>
        </section>
      )}
      {rows.length === 1 && <Notice>Add one more check-in to start seeing trends.</Notice>}
      {rows.length > 0 && (
        <section><h2 className="h-section mb-2">History</h2>
          <ul className="space-y-2">{rows.map((r) => (
            <li key={r.id} className="card flex gap-3 !p-3">
              {r.has_photo && <a href={fileUrl(`/checkins/${r.id}/photo`)} target="_blank" rel="noreferrer"><img src={fileUrl(`/checkins/${r.id}/photo`)} alt={`Skin photo ${r.date}`} className="h-16 w-16 rounded-lg object-cover" loading="lazy" /></a>}
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex justify-between"><strong>{r.date}</strong><button aria-label="Delete check-in" className="text-stone-400 hover:text-rose-600" onClick={async () => { await api(`/checkins/${r.id}`, { method: 'DELETE' }); list.reload(); refreshPlan(); }}><Trash2 size={14} /></button></div>
                <p className="text-stone-600 dark:text-stone-400">{[r.overall && `overall ${r.overall}/5`, r.oiliness && `oil ${r.oiliness}`, r.dryness && `dry ${r.dryness}`, r.redness && `red ${r.redness}`, r.breakouts != null && `${r.breakouts} breakouts`, r.routine_done && `routine: ${r.routine_done}`].filter(Boolean).join(' · ')}</p>
                {r.env_snapshot && <p className="hint">Weather: {r.env_snapshot.temp != null ? `${Math.round(r.env_snapshot.temp)}°C` : ''} · RH {r.env_snapshot.humidity ?? '–'}% · UV {r.env_snapshot.uv ?? '–'} · AQI {r.env_snapshot.aqi ?? '–'}</p>}
                {r.reactions?.length > 0 && <p className="mt-1 font-semibold">Reported: {r.reactions.map((x) => RX_LABEL[x] || x).join(', ')}{r.suspects?.length ? ` · suspected ${r.suspects.length} product${r.suspects.length > 1 ? 's' : ''}` : ''}</p>}
                {r.notes && <p className="mt-1">{r.notes}</p>}
              </div>
            </li>))}</ul>
        </section>
      )}
    </div>
  );
}
