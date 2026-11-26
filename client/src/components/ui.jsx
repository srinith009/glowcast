import { useState } from 'react';
import Proof from './Proof.jsx';
import { AlertTriangle, RefreshCw, Info, ShieldAlert, ExternalLink, ChevronDown } from 'lucide-react';
import { scoreColor } from '../lib/format.js';
import { api, fileUrl, DEMO } from '../lib/api.js';

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-2xl bg-surface-2 ${className}`} aria-hidden="true" />;
}

export function PageSkeleton({ cards = 3 }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: cards }).map((_, i) => <Skeleton key={i} className="h-40" />)}</div>
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  return (
    <div role="alert" className="card flex flex-col items-start gap-3">
      <div className="flex items-center gap-2 font-semibold text-rose-700 dark:text-rose-300"><AlertTriangle size={18} /> {title}</div>
      <p className="text-sm text-stone-700 dark:text-stone-300">{error?.message || String(error)}</p>
      {error?.detail && <p className="hint">{error.detail}</p>}
      {onRetry && <button className="btn-ghost btn-sm" onClick={onRetry}><RefreshCw size={14} /> Try again</button>}
    </div>
  );
}

export function Notice({ children, tone = 'info', icon }) {
  const tones = { info: 'bg-[#bcd3ff]', warn: 'bg-[#ffd23f]', danger: 'bg-[#ff8fab]', ok: 'bg-[#3ddc97]' };
  const Icon = icon || (tone === 'info' ? Info : ShieldAlert);
  return <div className={`flex gap-2.5 rounded-[8px] border-[2.5px] border-[#111] p-3 text-sm font-semibold text-[#111] ${tones[tone]}`}><Icon size={18} className="mt-0.5 shrink-0" /><div className="min-w-0">{children}</div></div>;
}

export function EvidenceBadge({ level }) {
  const s = { strong: 'bg-[#3ddc97] text-[#111]', moderate: 'bg-[#ffd23f] text-[#111]', limited: 'bg-white text-[#111]' }[level] || 'bg-white text-[#111]';
  return <span className={`chip ${s}`} title="Strength of scientific evidence">{level === 'limited' ? 'limited data' : `${level} evidence`}</span>;
}

export function ScoreRing({ score, size = 52 }) {
  const r = (size - 8) / 2; const c = 2 * Math.PI * r; const off = c * (1 - score / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`Match Score ${score}/100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth="5" className="fill-none stroke-sand-200 dark:stroke-ink-600" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} className={`fill-none stroke-current ${scoreColor(score)}`} />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-sm font-bold ${scoreColor(score)}`}>{score}</span>
    </div>
  );
}

const SECTION = { skinType: 'Skin-type fit', concerns: 'Concern fit', efficacy: 'Ingredient efficacy', environment: 'Weather / AQI fit', safety: 'Safety', price: 'Price' };
export function ScoreBreakdown({ breakdown }) {
  return (
    <div className="space-y-2.5">
      {Object.entries(breakdown).map(([k, v]) => (
        <div key={k}>
          <div className="mb-1 flex justify-between text-xs font-medium"><span>{SECTION[k]}</span><span className="tabular-nums text-stone-500">{v.score}/{v.max}</span></div>
 <div className="h-3 overflow-hidden rounded-[4px] border-2 border-line bg-surface"><div className="h-full bg-sun" style={{ width: `${(v.score / v.max) * 100}%` }} /></div>
          <ul className="mt-1 space-y-0.5">
            {(v.pros || []).map((r) => <li key={r} className="text-xs text-stone-600 dark:text-stone-400">+ {r}<Proof ids={v.proof?.[r]} /></li>)}
            {(v.cons || []).map((r) => <li key={r} className="text-xs text-amber-700 dark:text-amber-400">− {r}<Proof ids={v.proof?.[r]} /></li>)}
            {!(v.pros?.length || v.cons?.length) && v.reasons.map((r) => <li key={r} className="text-xs text-stone-500">· {r}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Disclosure({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between py-1 text-left text-sm font-bold text-ink" aria-expanded={open}>
        {title}<ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pt-2">{children}</div>}
    </div>
  );
}

export function SourceLink({ href, children }) {
  if (!href) return null;
  return <a href={href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs text-glow-700 underline-offset-2 hover:underline dark:text-glow-300">{children}<ExternalLink size={11} /></a>;
}

export function Segmented({ value, onChange, options, name }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`rounded-[8px] border-[2.5px] border-line px-3.5 py-2.5 text-sm font-extrabold transition ${value === v ? 'bg-sun text-[#111] shadow-[3px_3px_0_var(--shadow)] -translate-x-0.5 -translate-y-0.5' : 'bg-surface hover:bg-surface-2'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function MultiChips({ values, onChange, options }) {
  const toggle = (v) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={values.includes(v)} onClick={() => toggle(v)}
          className={`rounded-[8px] border-[2.5px] border-line px-3.5 py-2 text-sm font-extrabold transition ${values.includes(v) ? 'bg-mint text-[#111] shadow-[3px_3px_0_var(--shadow)] -translate-x-0.5 -translate-y-0.5' : 'bg-surface hover:bg-surface-2'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function TagInput({ values, onChange, placeholder }) {
  const [text, setText] = useState('');
  const add = () => { const v = text.trim(); if (v.length >= 2 && !values.includes(v)) onChange([...values, v]); setText(''); };
  return (
    <div>
      <div className="flex gap-2">
        <input className="input" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} />
        <button type="button" className="btn-ghost" onClick={add}>Add</button>
      </div>
      {values.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{values.map((v) => (
        <span key={v} className="chip bg-surface-2 py-1 text-ink">{v}<button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="ml-1 opacity-60 hover:opacity-100">×</button></span>
      ))}</div>}
    </div>
  );
}

/** Download link: a plain link in the full app; in the single-page demo it generates the file in the browser. */
export function FileLink({ path, className, children }) {
  const [state, setState] = useState(null);
  if (!DEMO) return <a className={className} href={fileUrl(path)}>{children}</a>;
  const go = async (e) => {
    e.preventDefault(); setState('busy');
    try { await api(path); setState(null); } catch (x) { setState(x.message); }
  };
  return (
    <span className="inline-flex flex-col">
      <a href="#" className={className} onClick={go} aria-busy={state === 'busy'}>{children}{state === 'busy' && '…'}</a>
      {state && state !== 'busy' && <span className="mt-1 max-w-xs text-xs text-amber-700 dark:text-amber-400">{state}</span>}
    </span>
  );
}

/** US EPA AQI colours (standard scale). */
export const AQI_SCALE = [
  [50, 'Good', '#3ddc97'], [100, 'Moderate', '#ffd23f'], [150, 'Unhealthy for sensitive groups', '#ff9f43'],
  [200, 'Unhealthy', '#ff4d4d'], [300, 'Very unhealthy', '#b07cff'], [Infinity, 'Hazardous', '#c2185b'],
];
export const aqiInfo = (aqi) => { const r = AQI_SCALE.find(([max]) => (aqi ?? 0) <= max); return { label: r[1], color: r[2] }; };
export function AqiPill({ aqi, short = false }) {
  if (aqi == null) return <span className="chip bg-surface">AQI n/a</span>;
  const { label, color } = aqiInfo(aqi);
  return <span className="chip !border-[#111] text-[#111]" style={{ background: color }}>AQI {Math.round(aqi)}{short ? '' : ` · ${label}`}</span>;
}
export const IDX_COLOR = { Calm: '#3ddc97', Mild: '#ffd23f', High: '#ff9f43', Severe: '#ff4d4d' };
/** Neo-brutalist index meter: big number block + 4-segment bar with a marker. */
export function IndexDial({ score, level }) {
  const segs = [['Calm', 25], ['Mild', 50], ['High', 75], ['Severe', 100]];
  return (
    <div className="w-full" role="img" aria-label={`Skin weather index ${score} of 100, ${level}`}>
      <div className="flex items-end gap-3">
        <span className="font-display text-7xl leading-[0.85] tabular">{score}</span>
        <span className="mb-1 rounded-[6px] border-[2.5px] border-[#111] px-2 py-1 font-display text-lg leading-none text-[#111] shadow-[3px_3px_0_#111]" style={{ background: IDX_COLOR[level] }}>{level}</span>
      </div>
      <div className="relative mt-4">
        <div className="flex h-4 overflow-hidden rounded-[4px] border-[2.5px] border-line">
          {segs.map(([l]) => <div key={l} className="flex-1 border-r-2 border-line last:border-r-0" style={{ background: IDX_COLOR[l] }} />)}
        </div>
        <div className="absolute -top-2 h-8 w-1.5 rounded-sm border border-white bg-[#111]" style={{ left: `calc(${score}% - 3px)` }} />
        <div className="mt-1 flex justify-between font-mono text-[10px] font-bold uppercase text-muted">{segs.map(([l]) => <span key={l}>{l}</span>)}</div>
      </div>
    </div>
  );
}
