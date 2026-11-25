import { Sun, Droplets, Factory, Wind, Moon, Sunrise, Repeat } from 'lucide-react';
import { usePlan } from '../lib/plan.js';
import { PageSkeleton, ErrorState, Notice } from '../components/ui.jsx';
import { dayName, weatherLabel } from '../lib/format.js';

const NIGHT = { retinoid: 'border-violet-300 dark:border-violet-800', exfoliant: 'border-amber-300 dark:border-amber-800', recovery: 'border-sky-300 dark:border-sky-800', targeted: 'border-emerald-300 dark:border-emerald-800' };
const ALERT = { high: 'bg-rose-500', elevated: 'bg-amber-400', low: 'bg-emerald-400' };

export default function Week() {
  const { data: plan, loading, error, reload } = usePlan();
  if (loading && !plan) return <PageSkeleton cards={6} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">This week</h1>
        <p className="text-sm text-stone-500">Your rotation adjusted to the 7-day forecast. It updates automatically as the forecast changes{plan.environment?.sources?.air ? '; air-quality forecasts cover ~5 days' : ''}.</p>
      </div>
      {!plan.weekly.length && <Notice tone="warn">No forecast available right now — your standard rotation still applies (see Routine).</Notice>}
      <div className="grid gap-3 md:grid-cols-2">
        {plan.weekly.map((d, i) => (
          <article key={d.date} className={`card border-l-4 ${NIGHT[d.night]}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{i === 0 ? 'Today' : dayName(d.date)}</h2>
                <p className="text-xs text-stone-500">{weatherLabel(d.weather.weatherCode) || ''}</p>
              </div>
              <span className="flex items-center gap-1.5 text-xs text-stone-500"><span className={`h-2.5 w-2.5 rounded-full ${ALERT[d.alert]}`} />{d.alert} stress</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600 dark:text-stone-400">
              <span>{d.weather.tempMin != null ? `${Math.round(d.weather.tempMin)}–${Math.round(d.weather.tempMax)}°C` : '–'}</span>
              <span className="inline-flex items-center gap-1"><Droplets size={13} />{d.weather.humidity ?? '–'}%</span>
              <span className="inline-flex items-center gap-1"><Sun size={13} />UV {d.weather.uvMax ?? '–'}</span>
              <span className="inline-flex items-center gap-1"><Wind size={13} />{d.weather.windMax != null ? Math.round(d.weather.windMax) : '–'} km/h</span>
              <span className="inline-flex items-center gap-1"><Factory size={13} />AQI {d.weather.aqiMax ?? 'n/a'}</span>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold"><Moon size={15} />{d.nightTitle}</p>
            {d.changes.map((c) => <p key={c} className="text-sm text-amber-700 dark:text-amber-400">↻ {c}</p>)}
            {d.amNotes.length > 0 && <div className="mt-2"><p className="flex items-center gap-1 text-xs font-semibold uppercase text-stone-500"><Sunrise size={12} />Morning</p>{d.amNotes.map((n) => <p key={n} className="text-sm">• {n}</p>)}</div>}
            {d.pmNotes.length > 0 && <div className="mt-2"><p className="flex items-center gap-1 text-xs font-semibold uppercase text-stone-500"><Moon size={12} />Evening</p>{d.pmNotes.map((n) => <p key={n} className="text-sm">• {n}</p>)}</div>}
            {d.swaps.map((s) => <p key={s.step} className="mt-2 flex gap-1.5 rounded-lg bg-glow-50 p-2 text-xs dark:bg-glow-900/20"><Repeat size={13} className="mt-0.5 shrink-0 text-glow-600" /><span><strong>{s.step} swap:</strong> {s.product} — {s.reason}</span></p>)}
            {!d.changes.length && !d.amNotes.length && !d.pmNotes.length && !d.swaps.length && <p className="mt-1 text-sm text-stone-500">No adjustments needed — follow your standard routine.</p>}
          </article>
        ))}
      </div>
    </div>
  );
}
