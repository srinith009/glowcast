import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X, AlertTriangle, Repeat2, Info } from 'lucide-react';
import { ProductImage, BuyButtons } from './Shop.jsx';
import { ProductArt } from './Pack.jsx';
import Proof from './Proof.jsx';
import { INGREDIENT_REFS } from '../../../server/data/research.js';
import { ScoreBreakdown, EvidenceBadge, Disclosure } from './ui.jsx';
import { priceLabel } from '../lib/format.js';

export const matchLabel = (s) => (s >= 85 ? 'Excellent match' : s >= 75 ? 'Great match' : s >= 60 ? 'Good match' : 'Fair match');
export const shortWhy = (why = '') => {
  const main = why.split(/\s*Trade-off:/)[0].replace(/\.$/, '');
  const parts = main.split(';').map((x) => x.trim()).filter(Boolean).slice(0, 2);
  return parts.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join('. ');
};

/** The studies behind the main reason shown on the card (concern fit first, then efficacy). */
export const cardProof = (p) => {
  const b = p?.breakdown || {};
  for (const k of ['concerns', 'efficacy', 'skinType', 'environment']) { const v = Object.values(b[k]?.proof || {}); if (v.length) return [...new Set(v.flat())].slice(0, 3); }
  return [];
};

export function WhySheet({ p, onClose }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  if (!p) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Why ${p.name}`}>
      <div className="nb max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-bg p-5 pb-8 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <ProductImage p={p} tiny className="h-16 w-16 shrink-0" />
          <div className="min-w-0 flex-1"><p className="eyebrow text-muted">{p.brand}</p><h2 className="text-xl">{p.name}</h2></div>
          <button onClick={onClose} className="btn-ghost btn-sm !p-2" aria-label="Close"><X size={16} /></button>
        </div>
        <div className="mt-4 rounded-[8px] border-[2.5px] border-[#111] bg-[#3ddc97] p-4 text-[#111]">
          <p className="eyebrow">{matchLabel(p.score)} · {p.score}/100</p>
          <p className="mt-1 text-sm">{p.why}</p>
        </div>
        {p.keyActives?.length > 0 && (
          <div className="mt-4"><p className="eyebrow mb-2">What's inside that matters</p>
            <ul className="space-y-2">{p.keyActives.slice(0, 5).map((a) => <li key={a.id} className="text-sm"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{a.name.replace(/ \(.*\)/, '')}{a.concentration ? ` ${a.concentration}%` : ''}</span><EvidenceBadge level={a.evidence} /></div><Proof ids={INGREDIENT_REFS[a.id]} label="Proof" /></li>)}</ul>
          </div>
        )}
        {p.warnings?.length > 0 && <ul className="mt-4 space-y-1.5">{p.warnings.map((w) => <li key={w} className="flex gap-2 rounded-[6px] border-2 border-[#111] bg-sun p-2 text-xs font-semibold text-[#111]"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{w}</li>)}</ul>}
        <div className="mt-4 border-t-[2.5px] border-dashed border-line pt-3"><Disclosure title="How the score is worked out"><ScoreBreakdown breakdown={p.breakdown} /></Disclosure></div>
        <Link to={`/product/${p.id}`} className="btn-ghost mt-3 w-full" onClick={onClose}>See all ingredients</Link>
      </div>
    </div>
  );
}

function StepCard({ s, i, n, onWhy }) {
  const [alts, setAlts] = useState(false);
  const [pick, setPick] = useState(0);
  const options = s.products || [];
  const p = options[pick];
  return (
    <article className="w-full shrink-0 snap-center px-1" aria-roledescription="slide" aria-label={`Step ${i + 1} of ${n}: ${s.title}`}>
      <div className="card flex h-full flex-col !p-4">
        <div className="-mx-4 -mt-4 mb-1 flex items-center gap-3 border-b-[2.5px] border-line px-4 py-2.5">
          <span className="rounded-[6px] border-[2.5px] border-[#111] bg-accent px-1.5 font-display text-xl leading-tight text-white">{String(i + 1).padStart(2, '0')}</span>
          <h3 className="flex-1 text-xl uppercase">{s.title.replace(' (always)', '')}</h3>
          <span className="font-mono text-xs font-bold">{i + 1}/{n}{s.optional ? ' · OPT' : ''}</span>
        </div>
        {!p ? (
          <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-[8px] border-[2.5px] border-dashed border-line p-6 text-center text-sm">
            <p className="font-extrabold uppercase">Nothing in our list fits you here yet</p>
            <p className="mt-1">{s.instructions}</p>
          </div>
        ) : (
          <>
            <div className="mt-3 flex gap-3">
              <ProductImage p={p} showProductLink className="h-[150px] w-[150px] shrink-0 rounded-[10px] shadow-[3px_3px_0_var(--shadow)]" />
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="font-mono text-[10px] font-bold uppercase text-muted">{p.brand}</p>
                <p className="line-clamp-3 text-[15px] font-extrabold leading-snug">{p.name}</p>
                {p.quantity && <p className="mt-0.5 font-mono text-[11px] text-muted">{p.quantity}</p>}
                <p className="mt-auto pt-2 font-mono text-lg font-extrabold">{priceLabel(p.price)}</p>
                <span className={`mt-1 w-fit rounded-[5px] border-2 border-[#111] px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#111] ${p.score >= 75 ? 'bg-[#3ddc97]' : 'bg-[#ffd23f]'}`}>{matchLabel(p.score)}</span>
              </div>
            </div>
            <div className="mt-3 text-sm font-medium leading-relaxed">{shortWhy(p.why)}.<Proof ids={cardProof(p)} label="Proof" /></div>
            {s.note && <p className="mt-2 rounded-[6px] border-2 border-[#111] bg-sun px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#111]">{s.note}</p>}
            <div className="mt-3"><BuyButtons p={p} /></div>
            <div className="mt-4 flex items-center justify-between border-t-[2.5px] border-dashed border-line pt-3 text-sm font-extrabold uppercase">
              <button className="inline-flex items-center gap-1.5" onClick={() => onWhy(p)}><Info size={15} />Why this</button>
              {options.length > 1 && <button className="inline-flex items-center gap-1.5 text-muted hover:text-ink" onClick={() => setAlts(!alts)} aria-expanded={alts}><Repeat2 size={15} />{alts ? 'Close' : `Swap (${options.length - 1})`}</button>}
            </div>
            {alts && (
              <ul className="mt-2 space-y-2">{options.map((o, k) => k !== pick && (
                <li key={o.id}><button className="flex w-full items-center gap-3 rounded-[8px] border-[2.5px] border-line bg-surface p-2 text-left hover:bg-sun hover:text-[#111]" onClick={() => { setPick(k); setAlts(false); }}>
                  <ProductArt p={o} tiny className="h-12 w-12 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{o.brand} {o.name}</span><span className="text-xs text-muted">{priceLabel(o.price)} · {matchLabel(o.score)}</span></span>
                </button></li>))}</ul>
            )}
          </>
        )}
      </div>
    </article>
  );
}

export default function StepCarousel({ steps }) {
  const ref = useRef(null);
  const [idx, setIdx] = useState(0);
  const [why, setWhy] = useState(null);
  const go = (i) => { const el = ref.current; if (!el) return; const t = Math.max(0, Math.min(steps.length - 1, i)); el.scrollTo({ left: t * el.clientWidth, behavior: 'smooth' }); };
  const onScroll = () => { const el = ref.current; if (el) setIdx(Math.round(el.scrollLeft / el.clientWidth)); };
  return (
    <div onKeyDown={(e) => { if (e.key === 'ArrowRight') go(idx + 1); if (e.key === 'ArrowLeft') go(idx - 1); }}>
      <div ref={ref} onScroll={onScroll} tabIndex={0} aria-label="Routine steps. Swipe or use the arrow keys" className="-mx-1 flex snap-x snap-mandatory overflow-x-auto scroll-smooth outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {steps.map((s, i) => <StepCard key={s.key + i} s={s} i={i} n={steps.length} onWhy={setWhy} />)}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button className="btn-ghost btn-sm !p-2.5" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous step"><ChevronLeft size={18} /></button>
        <div className="flex gap-1.5">{steps.map((s, i) => <button key={i} onClick={() => go(i)} aria-label={`Go to step ${i + 1}: ${s.title}`} className={`h-3 rounded-[3px] border-2 border-line transition-all ${i === idx ? 'w-8 bg-accent' : 'w-3 bg-surface'}`} />)}</div>
        <button className="btn-primary btn-sm !p-2.5" onClick={() => go(idx + 1)} disabled={idx === steps.length - 1} aria-label="Next step"><ChevronRight size={18} /></button>
      </div>
      {why && <WhySheet p={why} onClose={() => setWhy(null)} />}
    </div>
  );
}
