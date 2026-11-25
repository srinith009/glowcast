import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Loader2, Download, Sparkles, FlaskConical, GitCompare, X } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { useProfile } from '../lib/profile.jsx';
import { Skeleton, ErrorState, Notice, EvidenceBadge, SourceLink, Disclosure } from '../components/ui.jsx';
import { ProductTile } from '../components/Shop.jsx';
import { MatchPanel, IngredientTable } from '../components/Analysis.jsx';
import { CATEGORY_LABEL, priceLabel } from '../lib/format.js';

const CATS = Object.entries(CATEGORY_LABEL);

function IngredientPanel({ id, onClose }) {
  const { data, loading, error } = useApi(`/ingredients/${id}`, [id]);
  return (
    <div className="card border-glow-200 dark:border-glow-900">
      <div className="flex items-start justify-between"><h2 className="text-lg font-semibold">{data?.name || '…'}</h2><button onClick={onClose} aria-label="Close" className="btn-ghost btn-sm !p-1.5"><X size={14} /></button></div>
      {loading && <Skeleton className="mt-2 h-24" />}
      {error && <ErrorState error={error} />}
      {data && (
        <div className="mt-1 space-y-2 text-sm">
          <div className="flex flex-wrap gap-2"><EvidenceBadge level={data.evidence.level} />{data.functions.map((f) => <span key={f} className="chip bg-sand-100 dark:bg-ink-700">{f}</span>)}</div>
          <p>{data.what}</p>
          <p className="text-stone-600 dark:text-stone-400"><strong>Evidence:</strong> {data.evidence.basis}</p>
          <p><strong>Suits:</strong> {data.suits.join(', ')}</p>
          {(data.avoidIf.length > 0 || data.cautionIf.length > 0) && <p><strong>Avoid / caution:</strong> {[...data.avoidIf, ...data.cautionIf].join(', ').replaceAll('_', ' ')}</p>}
          <p className="text-stone-600 dark:text-stone-400">Irritation potential {['none', 'low', 'medium', 'high'][data.irritancy]} · comedogenic rating {data.comedogenic ?? 'not rated'} · pregnancy: {data.pregnancy.replace('_', ' ')}{data.pregnancyNote ? ` — ${data.pregnancyNote}` : ''}</p>
          <p className="hint">INCI names matched: {data.inciNames.join(', ')}</p>
          {data.products.length > 0 && <div><strong>In the database:</strong> <span className="text-stone-600 dark:text-stone-400">{data.products.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link className="hover:text-glow-700 underline-offset-2 hover:underline" to={`/product/${p.id}`}>{p.brand} {p.name}</Link></span>)}</span></div>}
        </div>
      )}
    </div>
  );
}

function AiResearch({ name }) {
  const [state, setState] = useState({ loading: false, data: null, error: null });
  const run = async () => { setState({ loading: true }); try { setState({ data: await api('/ingredients/research', { method: 'POST', body: { name } }) }); } catch (e) { setState({ error: e }); } };
  if (!state.data) return (
    <div className="card">
      <p className="text-sm">“{name}” is not in GlowCast's curated ingredient knowledge base.</p>
      <button className="btn-ghost btn-sm mt-2" onClick={run} disabled={state.loading}>{state.loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}Research it with AI + web search</button>
      {state.error && <p className="mt-2 text-sm text-amber-700">{state.error.message}</p>}
    </div>
  );
  const d = state.data;
  return (
    <div className="card border-violet-200 dark:border-violet-900">
      <p className="chip bg-violet-100 text-violet-800"><Sparkles size={11} />{d.label}</p>
      <h3 className="mt-2 text-lg font-semibold">{d.inciName || name}</h3>
      <div className="mt-1 flex flex-wrap gap-2"><EvidenceBadge level={d.evidenceLevel} />{(d.functions || []).map((f) => <span key={f} className="chip bg-sand-100 dark:bg-ink-700">{f}</span>)}</div>
      <p className="mt-2 text-sm">{d.whatItDoes}</p>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400"><strong>Evidence:</strong> {d.evidenceSummary}</p>
      {d.goodFor?.length > 0 && <p className="text-sm"><strong>Good for:</strong> {d.goodFor.join(', ')}</p>}
      {d.avoidIf?.length > 0 && <p className="text-sm"><strong>Avoid if:</strong> {d.avoidIf.join(', ')}</p>}
      <p className="text-sm text-stone-600 dark:text-stone-400">Irritancy {d.irritancy} · comedogenic {d.comedogenicRating ?? 'not rated'} · pregnancy: {d.pregnancy}</p>
      <div className="mt-2 flex flex-col gap-1">{(d.sources || []).map((u) => <SourceLink key={u} href={u}>{u.replace(/^https?:\/\//, '').slice(0, 70)}</SourceLink>)}</div>
      <p className="hint mt-2">{d.generatedBy} · {new Date(d.generatedAt).toLocaleDateString()}</p>
    </div>
  );
}

function ImportRow({ r, onImported }) {
  const [cat, setCat] = useState(r.suggestedCategory || '');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(null);
  const go = async () => { setBusy(true); setErr(null); try { const d = await api('/products/import', { method: 'POST', body: { code: r.code, category: cat } }); onImported(d.id); } catch (e) { setErr(e.message); } setBusy(false); };
  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><div className="text-sm font-medium"><span className="text-stone-500">{r.brand}</span> {r.name}</div><div className="flex gap-3"><SourceLink href={r.sourceUrl}>Open Beauty Facts</SourceLink>{!r.hasIngredients && <span className="text-xs text-amber-700">no ingredient list</span>}</div></div>
        <div className="flex gap-2">
          <select className="input !w-auto !py-1.5 text-xs" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">Category…</option>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <button className="btn-ghost btn-sm" onClick={go} disabled={!cat || busy || !r.hasIngredients}>{busy ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}Analyse</button>
        </div>
      </div>
      {err && <p className="mt-1 text-xs text-rose-700">{err}</p>}
    </li>
  );
}

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { profile } = useProfile();
  const [q, setQ] = useState(params.get('q') || '');
  const [res, setRes] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(null);
  const [ingredient, setIngredient] = useState(params.get('ingredient'));
  const [cat, setCat] = useState('sunscreen');
  const [compare, setCompare] = useState([]);
  const [inci, setInci] = useState(''); const [inciCat, setInciCat] = useState('serum'); const [analysis, setAnalysis] = useState(null); const [aErr, setAErr] = useState(null); const [aBusy, setABusy] = useState(false);
  const list = useApi(`/products?category=${cat}`, [cat, profile?.updatedAt]);

  const search = async (term = q) => {
    if (term.trim().length < 2) return;
    setBusy(true); setErr(null); setParams({ q: term });
    try { setRes(await api(`/search?q=${encodeURIComponent(term)}`)); } catch (e) { setErr(e); }
    setBusy(false);
  };
  useEffect(() => { if (params.get('q')) search(params.get('q')); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setIngredient(params.get('ingredient')); }, [params]);
  const toggleCompare = (id) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c.slice(-1), id]));
  const analyse = async () => { setABusy(true); setAErr(null); try { setAnalysis(await api('/analyze', { method: 'POST', body: { inci, category: inciCat } })); } catch (e) { setAErr(e); } setABusy(false); };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-extrabold">Shop by step</h1>
      <form onSubmit={(e) => { e.preventDefault(); search(); }} className="flex gap-2">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input className="input !pl-9" placeholder="Search a product or ingredient" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        <button className="btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Search'}</button>
      </form>

      {compare.length > 0 && (
        <div className="sticky top-16 z-20 flex items-center justify-between gap-2 rounded-xl bg-ink-800 px-4 py-2.5 text-sm text-white shadow-lg">
          <span><GitCompare size={14} className="mr-1 inline" />{compare.length}/2 to compare</span>
          <span className="flex gap-2"><button className="rounded-lg bg-white/10 px-2 py-1 text-xs" onClick={() => setCompare([])}>Clear</button><button className="rounded-lg bg-glow-500 px-3 py-1 text-xs font-semibold disabled:opacity-50" disabled={compare.length < 2} onClick={() => nav(`/compare?a=${compare[0]}&b=${compare[1]}`)}>Compare</button></span>
        </div>
      )}

      {ingredient && <IngredientPanel id={ingredient} onClose={() => { setIngredient(null); setParams(q ? { q } : {}); }} />}
      {err && <ErrorState error={err} onRetry={() => search()} />}
      {busy && !res && <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3"><Skeleton className="h-56" /><Skeleton className="h-56" /><Skeleton className="h-56" /></div>}

      {res && (
        <section className="space-y-3">
          {res.ingredients.length > 0 && (
            <div className="flex flex-wrap gap-2">{res.ingredients.map((i) => (
              <button key={i.id} onClick={() => setParams({ q, ingredient: i.id })} className="chip border-[1.5px] border-line bg-surface px-3 py-1.5 text-sm">Ingredient: {i.name}</button>
            ))}</div>
          )}
          {res.products.length > 0
            ? <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">{res.products.map((p) => <ProductTile key={p.id} p={p} selected={compare.includes(p.id)} onToggleCompare={() => toggleCompare(p.id)} />)}</div>
            : <p className="text-sm text-stone-500">No products in GlowCast match “{q}”.</p>}
          {res.ingredients.length === 0 && res.products.length === 0 && <AiResearch name={q} />}
          {res.obf.length > 0 && (
            <div className="card"><Disclosure title={`${res.obf.length} more on Open Beauty Facts`}>
              <ul className="divide-y divide-sand-200 dark:divide-ink-600">{res.obf.map((r) => <ImportRow key={r.code} r={r} onImported={(id) => nav(`/product/${id}`)} />)}</ul>
            </Disclosure></div>
          )}
          {res.obfError && <p className="hint">{res.obfError}</p>}
        </section>
      )}

      {!res && (
        <section className="space-y-3">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">{CATS.map(([k, l]) => <button key={k} className={`shrink-0 rounded-full border-[1.5px] px-3.5 py-1.5 text-sm font-bold ${cat === k ? 'border-ink bg-ink text-surface' : 'border-line bg-surface'}`} onClick={() => setCat(k)}>{l}</button>)}</div>
          {list.loading && <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3"><Skeleton className="h-56" /><Skeleton className="h-56" /><Skeleton className="h-56" /></div>}
          {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
          {list.data && <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">{list.data.map((p) => <ProductTile key={p.id} p={p} selected={compare.includes(p.id)} onToggleCompare={() => toggleCompare(p.id)} />)}</div>}
        </section>
      )}

      <section className="card">
        <Disclosure title="Check any ingredient list">
          <p className="hint">Paste the ingredients from a label for an instant check against your profile.</p>
          <textarea className="input mt-2 min-h-24" value={inci} onChange={(e) => setInci(e.target.value)} placeholder="Aqua, Glycerin, Niacinamide, …" />
          <div className="mt-2 flex flex-wrap gap-2">
            <select className="input !w-auto" value={inciCat} onChange={(e) => setInciCat(e.target.value)} aria-label="Product type">{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <button className="btn-primary" onClick={analyse} disabled={aBusy || inci.trim().length < 5}>{aBusy ? <Loader2 size={16} className="animate-spin" /> : <FlaskConical size={16} />}Check</button>
          </div>
          {aErr && <div className="mt-3"><ErrorState error={aErr} /></div>}
          {analysis && <div className="mt-4 space-y-4"><MatchPanel match={analysis.match} /><IngredientTable d={analysis} /></div>}
        </Disclosure>
      </section>
    </div>
  );
}
