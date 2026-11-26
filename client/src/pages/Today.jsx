import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sun, Moon, Droplets, Wind, Thermometer, FileDown, Plus, Minus, ArrowRight, RefreshCw } from 'lucide-react';
import { usePlan } from '../lib/plan.js';
import { PageSkeleton, ErrorState, EvidenceBadge, IndexDial, aqiInfo } from '../components/ui.jsx';
import StepCarousel from '../components/StepCarousel.jsx';
import Tuned from '../components/Tuned.jsx';

const NIGHT = { retinoid: ['R', 'Retinoid', '#c4a1ff'], exfoliant: ['E', 'Exfoliate', '#ff9f43'], recovery: ['H', 'Hydrate', '#74b9ff'], targeted: ['T', 'Treat', '#3ddc97'] };

export function LiveTag({ env }) {
  if (!env) return null;
  if (env.simulated) return <span className="chip bg-[#c4a1ff] text-[#111]">Simulated</span>;
  if (env.live) return <span className="chip bg-[#3ddc97] text-[#111]"><span className="h-2 w-2 animate-pulse rounded-full bg-[#111]" />Live</span>;
  return <span className="chip bg-surface">Saved reading</span>;
}

function Stat({ icon: Icon, label, value, bg }) {
  return (
    <div className="rounded-[8px] border-[2.5px] border-[#111] p-2 text-[#111]" style={{ background: bg }}>
      <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase"><Icon size={12} />{label}</div>
      <div className="mt-0.5 font-display text-xl leading-none tabular">{value}</div>
    </div>
  );
}

export default function Today() {
  const { data: plan, loading, error, reload } = usePlan();
  const [tab, setTab] = useState(() => (new Date().getHours() >= 16 || new Date().getHours() < 4 ? 'pm' : 'am'));
  const [more, setMore] = useState(false);

  const steps = useMemo(() => {
    if (!plan) return [];
    if (tab === 'am') return plan.am.map((s) => (s.key === 'sunscreen' ? { ...s, note: `Put on at ${plan.sunscreen.first}${plan.sunscreen.reapply.length ? `, again at ${plan.sunscreen.reapply.join(' and ')}` : ''}` } : s));
    const tonight = plan.weekly[0]?.night;
    return plan.pm.base.map((s) => {
      if (!s.rotation) return s;
      const n = plan.pm.nights[tonight];
      return n ? { ...n, key: `night-${tonight}` } : { ...s, products: [] };
    });
  }, [plan, tab]);

  if (loading && !plan) return <PageSkeleton cards={1} />;
  if (error) return <ErrorState error={error} onRetry={reload} title="Couldn't build today's routine" />;

  const env = plan.environment; const cur = env?.current; const air = env?.air; const day = plan.weekly[0]?.weather;
  const idx = plan.skinIndex; const a = plan.todayAlert;
  const aq = aqiInfo(air?.aqi);
  const uv = day?.uvMax ?? cur?.uv;

  return (
    <div className="mx-auto max-w-md space-y-6">
      {/* Skin weather block */}
      <section className="card !p-0 overflow-hidden" aria-label="Today's skin weather">
        <div className="flex items-center justify-between border-b-[2.5px] border-line bg-sun px-4 py-2 text-[#111]">
          <p className="eyebrow !text-[#111]">Skin weather / {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()}</p>
          <div className="flex items-center gap-2"><LiveTag env={env} /><button onClick={reload} aria-label="Refresh weather"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /></button></div>
        </div>
        <div className="p-4">
          {idx ? <IndexDial score={idx.score} level={idx.level} /> : <p className="text-sm">Add your area in Profile to see today's skin weather.</p>}
          {cur && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat icon={Wind} label="Air (US AQI)" value={air?.aqi ?? '–'} bg={air ? aq.color : '#fff'} />
              <Stat icon={Sun} label="UV max" value={uv ?? '–'} bg={uv >= 8 ? '#ff4d4d' : uv >= 6 ? '#ff9f43' : uv >= 3 ? '#ffd23f' : '#3ddc97'} />
              <Stat icon={Droplets} label="Humidity" value={`${cur.humidity}%`} bg="#74b9ff" />
              <Stat icon={Thermometer} label="Temp" value={`${Math.round(cur.temp)}°`} bg="#fff" />
            </div>
          )}
          <h1 className="mt-5 text-[26px]">{a.headline}.</h1>
          <ul className="mt-2 space-y-1.5">{a.actions.slice(0, 2).map((x, i) => <li key={x} className="flex gap-2 text-sm font-semibold"><span className="font-mono font-extrabold text-accent">{String(i + 1).padStart(2, '0')}</span>{x}</li>)}</ul>
          <div className="mt-5 flex gap-2">
            <Link to="/report" className="btn-primary flex-1"><FileDown size={16} />Skin report PDF</Link>
            <button className="btn-ghost" onClick={() => setMore(!more)} aria-expanded={more}>{more ? <Minus size={16} /> : <Plus size={16} />}Why</button>
          </div>
          {more && (
            <div className="mt-4 space-y-3 border-t-[2.5px] border-dashed border-line pt-4">
              {plan.impacts.length === 0 && <p className="text-sm">No weather or pollution stress today.</p>}
              {plan.impacts.map((i) => (
                <div key={i.factor}><div className="flex items-center justify-between gap-2"><p className="text-sm font-extrabold uppercase">{i.factor} <span className="font-mono font-bold normal-case text-muted">{i.value}</span></p><EvidenceBadge level={i.evidence} /></div><p className="text-sm text-muted">{i.impact}</p></div>
              ))}
              {env?.errors?.[0] && <p className="hint">{env.errors[0]}</p>}
            </div>
          )}
        </div>
      </section>

      <Tuned personal={plan.personal} />

      {/* Routine */}
      <section aria-label="Your routine">
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="text-3xl">Routine</h2>
          <div className="flex overflow-hidden rounded-[8px] border-[2.5px] border-line shadow-[3px_3px_0_var(--shadow)]" role="tablist" aria-label="Time of day">
            <button role="tab" aria-selected={tab === 'am'} onClick={() => setTab('am')} className={`flex items-center gap-1 px-3 py-1.5 text-sm font-extrabold uppercase ${tab === 'am' ? 'bg-sun text-[#111]' : 'bg-surface'}`}><Sun size={14} />AM</button>
            <button role="tab" aria-selected={tab === 'pm'} onClick={() => setTab('pm')} className={`flex items-center gap-1 border-l-[2.5px] border-line px-3 py-1.5 text-sm font-extrabold uppercase ${tab === 'pm' ? 'bg-[#111] text-white dark:bg-[#c4a1ff] dark:text-[#111]' : 'bg-surface'}`}><Moon size={14} />PM</button>
          </div>
        </div>
        {tab === 'pm' && plan.weekly[0] && <p className="mb-3 text-sm font-semibold">Tonight: <span className="rounded-[4px] border-2 border-[#111] px-1.5 text-[#111]" style={{ background: NIGHT[plan.weekly[0].night][2] }}>{plan.weekly[0].nightTitle}</span>{plan.weekly[0].changes[0] ? ` ${plan.weekly[0].changes[0]}` : ''}</p>}
        <StepCarousel key={tab} steps={steps} />
      </section>

      {/* Week */}
      <Link to="/week" className="card block !p-4 transition hover:-translate-y-0.5">
        <div className="mb-3 flex items-center justify-between"><p className="eyebrow">Next 7 nights</p><ArrowRight size={18} /></div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {plan.weekly.map((d) => {
            const [letter, label, color] = NIGHT[d.night];
            return (
              <div key={d.date} className="flex flex-col items-center gap-1">
                <span className="font-mono text-[10px] font-bold uppercase">{d.weekday.slice(0, 2)}</span>
                <span className="flex h-9 w-full items-center justify-center rounded-[6px] border-[2.5px] border-[#111] font-display text-sm text-[#111]" style={{ background: color }} title={label}>{letter}</span>
                <span className="font-mono text-[9px] font-bold">UV{Math.round(d.weather.uvMax ?? 0)}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 font-mono text-[10px] font-bold uppercase text-muted">R retinoid · E exfoliate · H hydrate · T treat</p>
      </Link>

      <p className="pb-2 text-center font-mono text-[11px] font-bold uppercase text-muted">Patch test new products 2–3 days · Not medical advice</p>
    </div>
  );
}
