import { useSearchParams, Link } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { PageSkeleton, ErrorState, Notice, ScoreRing, EvidenceBadge, Disclosure } from '../components/ui.jsx';
import { CATEGORY_LABEL, money } from '../lib/format.js';

const ROWS = [['skinType', 'Skin-type fit'], ['concerns', 'Concern fit'], ['efficacy', 'Ingredient efficacy'], ['environment', 'Weather / AQI fit'], ['safety', 'Safety'], ['price', 'Price']];

function Picker({ value, onPick }) {
  const { data } = useApi('/products');
  return (
    <select className="input" value={value || ''} onChange={(e) => onPick(e.target.value)}>
      <option value="" disabled>Choose a product…</option>
      {(data || []).map((p) => <option key={p.id} value={p.id}>{p.brand} — {p.name}</option>)}
    </select>
  );
}

export default function Compare() {
  const [params, setParams] = useSearchParams();
  const pick = (k) => (v) => { const p = Object.fromEntries(params); p[k] = v; setParams(p); };
  const a = params.get('a'); const b = params.get('b');
  const ready = a && b;
  const { data, loading, error, reload } = useApi(ready ? `/compare?a=${a}&b=${b}` : null, [a, b]);

  if (!ready) return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Compare two products</h1>
      <div className="grid gap-3 sm:grid-cols-2"><div><span className="label">Product A</span><Picker value={a} onPick={pick('a')} /></div><div><span className="label">Product B</span><Picker value={b} onPick={pick('b')} /></div></div>
      <p className="hint">Tip: tick “Compare” next to products in Explore.</p>
    </div>
  );
  if (loading && !data) return <PageSkeleton cards={2} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { a: A, b: B } = data;
  const cols = [A, B];
  const val = (p, fn) => fn(p) ?? '—';

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Side by side</h1>
      {data.conflictsIfLayered.length > 0
        ? <Notice tone="warn"><strong>If you layer these together:</strong> {data.conflictsIfLayered.map((c) => `${c.ingredients.join(' + ')} (${c.severity}) — ${c.advice}`).join(' ')}</Notice>
        : <Notice>No known ingredient conflicts if you use these in the same routine.</Notice>}
      <div className="overflow-x-auto rounded-2xl border border-sand-200 bg-white dark:border-ink-600 dark:bg-ink-800">
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="border-b border-sand-200 dark:border-ink-600"><th className="w-40 p-3 text-left font-medium text-stone-500" />{cols.map((p) => (
            <th key={p.id} className="p-3 text-left align-top"><Link to={`/product/${p.id}`} className="hover:text-glow-700"><span className="block text-xs font-normal text-stone-500">{p.brand} · {CATEGORY_LABEL[p.category]}</span>{p.name}</Link></th>))}</tr></thead>
          <tbody className="divide-y divide-sand-200 dark:divide-ink-600">
            <tr><td className="p-3 text-stone-500">Match Score</td>{cols.map((p) => <td key={p.id} className="p-3">{p.match ? <div className="flex items-center gap-2"><ScoreRing score={p.match.score} size={44} />{p.match.excluded && <span className="text-xs text-rose-600">filtered out: {p.match.exclusions[0]}</span>}</div> : 'Complete onboarding'}</td>)}</tr>
            {A.match && ROWS.map(([k, label]) => (
              <tr key={k}><td className="p-3 text-stone-500">{label}</td>{cols.map((p) => {
                const s = p.match.breakdown[k]; const other = (p === A ? B : A).match.breakdown[k];
                return <td key={p.id} className="p-3"><span className={`font-semibold tabular-nums ${s.score > other.score ? 'text-emerald-600' : ''}`}>{s.score}/{s.max}</span><span className="block text-xs text-stone-500">{[...(s.pros || []), ...(s.cons || [])].slice(0, 2).join(' · ')}</span></td>;
              })}</tr>))}
            <tr><td className="p-3 text-stone-500">Price</td>{cols.map((p) => <td key={p.id} className="p-3">{val(p, (x) => x.price && `${money(x.price.amount, x.price.currency)}${x.price.captured ? ` (${x.price.captured})` : ''}`)}</td>)}</tr>
            <tr><td className="p-3 text-stone-500">Key actives</td>{cols.map((p) => <td key={p.id} className="space-y-1 p-3">{p.keyActives.length ? p.keyActives.map((k) => <div key={k.id}>{k.name}{k.concentration ? ` ${k.concentration}%` : ''} <EvidenceBadge level={k.evidence} /></div>) : '—'}</td>)}</tr>
            <tr><td className="p-3 text-stone-500">Texture</td>{cols.map((p) => <td key={p.id} className="p-3 capitalize">{p.texture}</td>)}</tr>
            {(A.sun || B.sun) && <tr><td className="p-3 text-stone-500">Sun protection</td>{cols.map((p) => <td key={p.id} className="p-3">{p.sun ? `SPF ${p.sun.spf ?? '?'} · ${p.sun.broadSpectrum ? 'broad-spectrum' : 'UVB only'}${p.sun.waterResistant ? ' · water-resistant' : ''}` : '—'}</td>)}</tr>}
            <tr><td className="p-3 text-stone-500">Watch-outs</td>{cols.map((p) => <td key={p.id} className="p-3">{[p.flags.fragrance && 'fragrance', p.flags.essentialOil && 'essential oils', p.flags.dryingAlcoholHigh && 'high alcohol', p.flags.comedogenicMax >= 4 && 'high-comedogenic emollient', p.flags.harshSurfactant && 'SLS'].filter(Boolean).join(', ') || 'None detected'}</td>)}</tr>
            <tr><td className="p-3 text-stone-500">Ingredients</td>{cols.map((p) => <td key={p.id} className="p-3">{p.totalIngredients} listed</td>)}</tr>
          </tbody>
        </table>
      </div>
      <div className="card">
        <Disclosure title={`Ingredient overlap: ${data.shared.length} shared · ${data.onlyA.length} only in A · ${data.onlyB.length} only in B`}>
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div><h3 className="font-semibold">Shared</h3><p className="text-stone-600 dark:text-stone-400">{data.shared.join(', ') || '—'}</p></div>
            <div><h3 className="font-semibold">Only in {A.name}</h3><p className="text-stone-600 dark:text-stone-400">{data.onlyA.join(', ') || '—'}</p></div>
            <div><h3 className="font-semibold">Only in {B.name}</h3><p className="text-stone-600 dark:text-stone-400">{data.onlyB.join(', ') || '—'}</p></div>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}
