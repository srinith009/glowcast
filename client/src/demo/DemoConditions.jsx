import { useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { api } from '../lib/api.js';
import { bustPlan } from '../lib/plan.js';

const PRESETS = {
  'Dry & windy winter': { humidity: 22, uv: 3, aqi: 60, temp: 8, wind: 38 },
  'Humid monsoon': { humidity: 88, uv: 6, aqi: 45, temp: 31, wind: 12 },
  'Smoggy city day': { humidity: 45, uv: 5, aqi: 210, temp: 24, wind: 6 },
  'Extreme UV beach day': { humidity: 60, uv: 11, aqi: 30, temp: 34, wind: 18 },
};
const FIELDS = [['humidity', 'Humidity', 5, 100, 1, '%'], ['uv', 'UV index', 0, 12, 0.5, ''], ['aqi', 'US AQI', 0, 300, 5, ''], ['temp', 'Temperature', -5, 45, 1, '°C'], ['wind', 'Wind', 0, 60, 1, ' km/h']];

/** Demo-only panel: override today's and the week's weather to see the routine adapt. */
export default function DemoConditions({ onChange }) {
  const [c, setC] = useState({ enabled: false, humidity: 50, uv: 6, aqi: 80, temp: 26, wind: 10 });
  useEffect(() => { api('/demo/conditions').then((v) => v && setC(v)).catch(() => {}); }, []);
  const apply = async (next) => { setC(next); await api('/demo/conditions', { method: 'PUT', body: next }); bustPlan(); onChange(); };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-muted"><FlaskConical size={16} />See how your routine changes</p>
        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-4 w-4 accent-[var(--ink)]" checked={c.enabled} onChange={(e) => apply({ ...c, enabled: e.target.checked })} />On</label>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {Object.entries(PRESETS).map(([name, v]) => <button key={name} className="btn-ghost btn-sm" onClick={() => apply({ ...v, enabled: true })}>{name}</button>)}
      </div>
      <div className={`mt-3 grid gap-3 ${c.enabled ? '' : 'opacity-50'}`}>
        {FIELDS.map(([k, label, min, max, step, unit]) => (
          <label key={k} className="text-sm">
            <span className="flex justify-between"><span>{label}</span><strong className="tabular-nums">{c[k]}{unit}</strong></span>
            <input type="range" min={min} max={max} step={step} value={c[k]} disabled={!c.enabled} className="w-full accent-[var(--ink)]"
              onChange={(e) => setC({ ...c, [k]: Number(e.target.value) })} onPointerUp={() => apply(c)} onKeyUp={() => apply(c)} aria-label={label} />
          </label>
        ))}
      </div>
    </section>
  );
}
