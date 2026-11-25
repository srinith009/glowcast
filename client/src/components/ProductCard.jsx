import { Link } from 'react-router-dom';
import { Sparkles, Sun, Droplets, AlertTriangle, BadgeDollarSign } from 'lucide-react';
import { EvidenceBadge, ScoreBreakdown, Disclosure, SourceLink } from './ui.jsx';
import { priceLabel } from '../lib/format.js';
import { ProductImage, BuyButtons } from './Shop.jsx';

export default function ProductCard({ p, rank, aiWhy, compact = false }) {
  return (
    <div className={`rounded-xl border border-sand-200 bg-sand-50/60 p-3 dark:border-ink-600 dark:bg-ink-700/40 ${rank === 1 ? 'ring-1 ring-glow-200 dark:ring-glow-900' : ''}`}>
      <div className="flex gap-3">
        <ProductImage p={p} tiny showProductLink className="h-16 w-16 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="chip bg-sand-200 text-stone-800 dark:bg-ink-600 dark:text-stone-200">Match {p.score}</span>
            {rank === 1 && <span className="chip bg-glow-500 text-white">Top match</span>}
            {p.sponsored && <span className="chip bg-violet-100 text-violet-800">Sponsored</span>}
            {p.affiliateUrl && <span className="chip bg-violet-100 text-violet-800">Affiliate link</span>}
            {p.price?.tier && p.price.tier !== 'unknown' && <span className="chip bg-sand-200 text-stone-700 dark:bg-ink-600 dark:text-stone-300">{p.price.tier}</span>}
          </div>
          <Link to={`/product/${p.id}`} className="mt-0.5 block font-semibold leading-snug text-stone-900 hover:text-glow-700 dark:text-stone-100 dark:hover:text-glow-300">
            <span className="text-stone-500 dark:text-stone-400">{p.brand}</span> {p.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
            <span className="inline-flex items-center gap-1" title={p.price?.captured ? `Price snapshot from ${p.price.captured}` : ''}><BadgeDollarSign size={13} />{priceLabel(p.price)}{p.price?.captured && <span className="opacity-70">({p.price.captured})</span>}</span>
            {p.sun && <span className="inline-flex items-center gap-1"><Sun size={13} />SPF {p.sun.spf ?? '?'}{p.sun.broadSpectrum ? ' · broad-spectrum' : ' · UVB only'}</span>}
            <span className="inline-flex items-center gap-1"><Droplets size={13} />{p.texture}</span>
          </div>
        </div>
      </div>
      {!compact && p.keyActives?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {p.keyActives.slice(0, 4).map((a) => (
            <span key={a.id} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs dark:bg-ink-800">
              {a.name.replace(/ \(.*\)/, '')}{a.concentration ? ` ${a.concentration}%` : ''} <EvidenceBadge level={a.evidence} />
            </span>
          ))}
        </div>
      )}
      {!compact && (
        <p className="mt-2 text-sm text-stone-700 dark:text-stone-300">
          <span className="font-medium text-glow-700 dark:text-glow-300">Why this for you: </span>{aiWhy || p.why}
          {aiWhy && <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] uppercase tracking-wide text-violet-600"><Sparkles size={10} />AI-written</span>}
        </p>
      )}
      {!compact && p.warnings?.length > 0 && (
        <ul className="mt-2 space-y-1">{p.warnings.map((w) => <li key={w} className="flex gap-1.5 text-xs text-amber-700 dark:text-amber-400"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{w}</li>)}</ul>
      )}
      {!compact && <div className="mt-2"><BuyButtons p={p} size="sm" /></div>}
      {!compact && p.breakdown && (
        <div className="mt-2 border-t border-sand-200 pt-2 dark:border-ink-600">
          <Disclosure title="See score breakdown"><ScoreBreakdown breakdown={p.breakdown} />
            {p.price?.sourceUrl && <div className="mt-2"><SourceLink href={p.price.sourceUrl}>Price source</SourceLink></div>}
          </Disclosure>
        </div>
      )}
    </div>
  );
}
