import { Link } from 'react-router-dom';
import { AlertTriangle, Ban, Check } from 'lucide-react';
import { EvidenceBadge, ScoreRing, ScoreBreakdown, Notice, Disclosure } from './ui.jsx';

const PREG = { avoid: ['Avoid in pregnancy', 'text-rose-700 dark:text-rose-400'], caution: ['Pregnancy: caution', 'text-amber-700 dark:text-amber-400'], generally_ok: ['Generally considered OK in pregnancy', 'text-stone-500'], unknown: ['Pregnancy: limited data', 'text-stone-500'] };
const IRR = ['none', 'low', 'medium', 'high'];

export function MatchPanel({ match }) {
  if (!match) return <Notice>Complete onboarding to see a personal Match Score for this product.</Notice>;
  return (
    <div className="card">
      <div className="flex items-center gap-4">
        <ScoreRing score={match.score} size={72} />
        <div>
          <h2 className="font-semibold">Your Match Score</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">{match.why}</p>
        </div>
      </div>
      {match.excluded && (
        <div className="mt-3"><Notice tone="danger" icon={Ban}><strong>Filtered out of your recommendations:</strong><ul className="mt-1 list-disc pl-4">{match.exclusions.map((e) => <li key={e}>{e}</li>)}</ul></Notice></div>
      )}
      {match.warnings?.length > 0 && <ul className="mt-3 space-y-1">{match.warnings.map((w) => <li key={w} className="flex gap-1.5 text-sm text-amber-700 dark:text-amber-400"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{w}</li>)}</ul>}
      <div className="mt-3 border-t border-sand-200 pt-2 dark:border-ink-600"><Disclosure title="How the score is calculated"><ScoreBreakdown breakdown={match.breakdown} /></Disclosure></div>
    </div>
  );
}

export function IngredientTable({ d }) {
  const positives = d.ingredients.filter((i) => !i.negative);
  const watch = d.ingredients.filter((i) => i.negative);
  return (
    <div className="space-y-4">
      {d.internalConflicts?.length > 0 && <Notice tone="warn"><strong>Within this formula:</strong> {d.internalConflicts.map((c) => `${c.ingredients.join(' + ')} — ${c.advice}`).join(' ')}</Notice>}
      <div className="card">
        <h2 className="h-section">{d.partial ? 'Key actives' : 'Ingredient analysis'}</h2>
        {d.partial
          ? <p className="hint">Full ingredient list not checked. These are the key actives {d.brand} names for this product{d.sourceUrl && <> (<a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">see the brand page</a>)</>}, so fragrance, allergens and other ingredients are unknown.</p>
          : <p className="hint">{d.ingredients.length} of {d.totalIngredients} ingredients matched to the curated knowledge base. The other {d.unanalysedCount} are mostly base, texture and preservative ingredients — <em>limited data</em> in GlowCast for those.</p>}
        <ul className="mt-3 divide-y divide-sand-200 dark:divide-ink-600">
          {positives.map((i) => (
            <li key={i.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/explore?ingredient=${i.id}`} className="font-semibold hover:text-glow-700">{d.partial && i.raw?.[0] && i.raw[0] !== i.name ? i.raw[0] : i.name}</Link>
                {i.concentration != null && <span className="chip bg-glow-100 text-glow-800 dark:bg-glow-900/40 dark:text-glow-100">{i.concentration}% ({i.concentrationSource})</span>}
                {i.position && <span className="hint">#{i.position} on list</span>}
                <EvidenceBadge level={i.evidence} />
              </div>
              <p className="mt-1 text-sm text-stone-700 dark:text-stone-300">{i.what}</p>
              <p className="hint mt-0.5">Evidence: {i.evidenceBasis}</p>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-stone-500">
                <span>Irritation: {IRR[i.irritancy]}</span>
                <span>Comedogenic rating: {i.comedogenic ?? 'not rated'}</span>
                <span className={PREG[i.pregnancy][1]}>{PREG[i.pregnancy][0]}</span>
                {i.avoidIf?.length > 0 && <span>Avoid if: {i.avoidIf.join(', ').replace('fragrance_free', 'you need fragrance-free')}</span>}
                {i.cautionIf?.length > 0 && <span>Caution: {i.cautionIf.join(', ').replaceAll('_', ' ')}</span>}
              </div>
            </li>
          ))}
        </ul>
      </div>
      {watch.length > 0 && (
        <div className="card">
          <h2 className="h-section">Watch-outs</h2>
          <ul className="mt-2 space-y-2">{watch.map((i) => <li key={i.id} className="text-sm"><span className="font-medium">{i.name}</span> <span className="text-stone-500">({i.raw.join(', ')})</span> — {i.what}</li>)}</ul>
          {d.flags.comedogenicMax >= 4 && <p className="mt-2 text-sm text-amber-700">Contains an ingredient rated ≥4 in old comedogenicity tests (limited predictive value).</p>}
        </div>
      )}
      {!watch.length && <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400"><Check size={16} />No fragrance, essential oils, harsh surfactants or known high-allergy preservatives detected.</p>}
      <div className="card"><Disclosure title="Full ingredient list (INCI)"><p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">{d.inci}</p></Disclosure></div>
    </div>
  );
}
