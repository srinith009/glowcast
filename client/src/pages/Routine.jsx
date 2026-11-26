import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sunrise, Moon, Download, Save, Sparkles, Loader2, ShieldAlert, Ban, Salad, Trash2, Filter, FlaskConical, Check } from 'lucide-react';
import { usePlan } from '../lib/plan.js';
import { useProfile } from '../lib/profile.jsx';
import { api, fileUrl, useApi } from '../lib/api.js';
import { PageSkeleton, ErrorState, Notice, EvidenceBadge, Disclosure, FileLink } from '../components/ui.jsx';
import Proof from '../components/Proof.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { priceLabel } from '../lib/format.js';

const NIGHT_STYLE = { retinoid: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200', exfoliant: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200', recovery: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200', targeted: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200' };

function Tiers({ tiers }) {
  const items = [['budget', 'Budget'], ['mid', 'Mid-range'], ['premium', 'Premium']];
  if (!items.some(([k]) => tiers[k])) return <p className="hint">No price data for this step's products yet — open a product to add a price.</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {items.map(([k, label]) => (
        <div key={k} className="rounded-xl border border-dashed border-sand-200 p-2.5 text-sm dark:border-ink-600">
          <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</div>
          {tiers[k] ? <Link to={`/product/${tiers[k].id}`} className="font-medium hover:text-glow-700">{tiers[k].brand} {tiers[k].name}</Link> : <span className="text-stone-400">No priced option</span>}
          {tiers[k] && <div className="text-xs text-stone-500">{priceLabel(tiers[k].price)} · Match {tiers[k].score}</div>}
        </div>
      ))}
    </div>
  );
}

function Step({ s, i, ai }) {
  return (
    <div className="card">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-glow-100 font-semibold text-glow-800 dark:bg-glow-900/40 dark:text-glow-100">{i + 1}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{s.title}{s.optional && <span className="hint font-normal"> · optional</span>}</h3>
          <p className="text-sm text-stone-600 dark:text-stone-400">{s.instructions}</p>
          {s.why && <p className="mt-1 text-sm text-glow-800 dark:text-glow-200">{s.why}</p>}
        </div>
      </div>
      {!s.rotation && (
        <div className="mt-3 space-y-2">
          {s.products.length === 0 && <Notice tone="warn">No product in the database fits this step for your profile{s.excludedCount ? ` (${s.excludedCount} filtered out for safety/preferences)` : ''}. Any gentle, fragrance-free option will do — or search more products in Explore.</Notice>}
          {s.products.map((p, k) => <ProductCard key={p.id} p={p} rank={k + 1} aiWhy={ai?.[p.id]} />)}
          {s.products.length > 0 && <Disclosure title="Budget · mid-range · premium options"><Tiers tiers={s.tiers} /></Disclosure>}
          {s.excludedCount > 0 && <p className="hint flex items-center gap-1"><Filter size={12} />{s.excludedCount} product(s) filtered out for your safety or preferences (see below).</p>}
        </div>
      )}
    </div>
  );
}

export default function Routine() {
  const { data: plan, loading, error, reload } = usePlan();
  const { meta } = useProfile();
  const [tab, setTab] = useState('am');
  const [ai, setAi] = useState(null);
  const [aiState, setAiState] = useState({ loading: false, error: null });
  const [saveName, setSaveName] = useState('');
  const [saved, setSaved] = useState(null);
  const routines = useApi('/routines');

  if (loading && !plan) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={reload} title="Could not build your routine" />;

  const explain = async () => {
    setAiState({ loading: true, error: null });
    try { const r = await api('/plan/explain', { method: 'POST' }); setAi(r.explanations); setAiState({ loading: false, error: null }); } catch (e) { setAiState({ loading: false, error: e }); }
  };
  const save = async () => {
    try { const r = await api('/routines', { method: 'POST', body: { name: saveName } }); setSaved(r.name); setSaveName(''); routines.reload(); } catch (e) { setSaved(`Error: ${e.message}`); }
  };
  const rot = plan.pm.rotation;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">Your routine</h1>
          <p className="text-sm text-stone-500">Ranked by a transparent Match Score · {plan.profileSummary.skinType} skin{plan.profileSummary.safetyFiltersApplied ? ' · safety filters applied' : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          {meta?.claude && <button className="btn-ghost btn-sm" onClick={explain} disabled={aiState.loading}>{aiState.loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}Explain with AI</button>}
          <FileLink className="btn-primary btn-sm" path="/plan/pdf"><Download size={14} />Export PDF</FileLink>
        </div>
      </div>
      {aiState.error && <Notice tone="warn">{aiState.error.message}</Notice>}
      {ai && <Notice icon={Sparkles}>Explanations rewritten by Claude from the deterministic score breakdown. Scores themselves are not changed by AI.</Notice>}

      <Notice tone="warn" icon={FlaskConical}><strong>Patch test first.</strong> {plan.patchTest}</Notice>

      <div className="flex gap-2 no-print" role="tablist">
        <button role="tab" aria-selected={tab === 'am'} className={tab === 'am' ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab('am')}><Sunrise size={16} />Morning</button>
        <button role="tab" aria-selected={tab === 'pm'} className={tab === 'pm' ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab('pm')}><Moon size={16} />Evening</button>
      </div>

      {tab === 'am' && <div className="space-y-3">{plan.am.map((s, i) => <Step key={s.key} s={s} i={i} ai={ai} />)}
        <Notice>Sunscreen: first application {plan.sunscreen.first}{plan.sunscreen.reapply.length ? `, reapply ${plan.sunscreen.reapply.join(', ')}` : ''}. {plan.sunscreen.note}</Notice></div>}

      {tab === 'pm' && (
        <div className="space-y-3">
          {plan.pm.base.map((s, i) => <Step key={s.key} s={s} i={i} ai={ai} />)}
          <div className="card">
            <h3 className="font-semibold">Weekly active rotation</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400">{rot.retinoidNights} retinoid night(s), {rot.exfoliantNights} exfoliation night(s); the rest are recovery nights. The Week view adjusts this to the forecast.</p>
            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {rot.template.map((d) => <div key={d.weekday} className={`rounded-lg px-1 py-2 text-center text-xs font-medium ${NIGHT_STYLE[d.night]}`}><div className="font-bold">{d.weekday}</div><div className="capitalize">{d.night}</div></div>)}
            </div>
            {rot.notes.map((n) => <div key={n} className="hint mt-2">• {n}<Proof ids={rot.noteRefs?.[n]} label="Proof" /></div>)}
          </div>
          {Object.entries(plan.pm.nights).map(([k, s]) => (
            <div key={k} className="card">
              <span className={`chip ${NIGHT_STYLE[k]}`}>{s.title}</span>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{s.instructions}</p>
              <div className="mt-3 space-y-2">
                {s.products.length === 0 && <Notice tone="warn">No suitable product in the database for this night type yet.</Notice>}
                {s.products.map((p, j) => <ProductCard key={p.id} p={p} rank={j + 1} aiWhy={ai?.[p.id]} />)}
                {s.products.length > 0 && <Disclosure title="Budget · mid-range · premium options"><Tiers tiers={s.tiers} /></Disclosure>}
              </div>
            </div>
          ))}
        </div>
      )}

      <section className="card">
        <h2 className="h-section flex items-center gap-2"><ShieldAlert size={18} className="text-amber-500" />Ingredient conflicts</h2>
        {plan.conflicts.length === 0
          ? <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400"><Check size={16} />No conflicts among your top picks — actives are separated by the rotation.</p>
          : <ul className="mt-2 space-y-2">{plan.conflicts.map((c) => <li key={c.key + c.when} className="text-sm"><span className={`chip mr-1 ${c.severity === 'high' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{c.severity}</span><strong>{c.ingredients.join(' + ')}</strong> ({c.when}): {c.advice} <EvidenceBadge level={c.evidence} /></li>)}</ul>}
        <p className="hint mt-2">Retinoids and acids are never scheduled on the same night. Use <Link className="underline" to="/compare">Compare</Link> to check any two products before layering them.</p>
      </section>

      <section className="card">
        <h2 className="h-section flex items-center gap-2"><Ban size={18} className="text-rose-500" />Ingredients to avoid</h2>
        {plan.avoid.length === 0 ? <p className="mt-1 text-sm text-stone-500">Nothing specific for your profile beyond general patch-testing.</p> : (
          <ul className="mt-2 divide-y divide-sand-200 dark:divide-ink-600">{plan.avoid.map((a) => (
            <li key={a.ingredient} className="py-2 text-sm"><div className="flex flex-wrap items-center gap-2"><strong>{a.ingredient}</strong><span className={`chip ${a.severity === 'avoid' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'}`}>{a.severity}</span>{a.evidence !== 'n/a' && <EvidenceBadge level={a.evidence} />}</div><p className="text-stone-600 dark:text-stone-400">{a.reason}</p></li>
          ))}</ul>)}
      </section>

      <section className="card">
        <h2 className="h-section flex items-center gap-2"><Salad size={18} className="text-emerald-500" />Diet & lifestyle</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">{plan.tips.map((t) => (
          <div key={t.title} className="rounded-xl bg-sand-50 p-3 dark:bg-ink-700/50"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t.area}</span><EvidenceBadge level={t.evidence} /></div><h3 className="mt-1 font-medium">{t.title}</h3><div className="text-sm text-stone-600 dark:text-stone-400">{t.text}<Proof ids={t.refs} /></div></div>
        ))}</div>
      </section>

      {plan.filteredOut.length > 0 && (
        <section className="card">
          <Disclosure title={`${plan.filteredOut.length} products filtered out for you — see why`}>
            <ul className="space-y-1.5">{plan.filteredOut.map((f) => <li key={f.id} className="text-sm"><Link to={`/product/${f.id}`} className="font-medium hover:text-glow-700">{f.brand} {f.name}</Link><span className="text-stone-500"> — {f.reasons.join('; ')}</span></li>)}</ul>
          </Disclosure>
        </section>
      )}

      <section className="card no-print">
        <h2 className="h-section">Save this routine</h2>
        <p className="hint">Saves a snapshot (products, scores, weather) so you can compare later or re-download the PDF.</p>
        <div className="mt-2 flex gap-2"><input className="input" placeholder="Name, e.g. Monsoon routine" value={saveName} onChange={(e) => setSaveName(e.target.value)} /><button className="btn-primary" onClick={save}><Save size={16} />Save</button></div>
        {saved && <p className="mt-2 text-sm text-emerald-700">Saved: {saved}</p>}
        {routines.data?.length > 0 && (
          <ul className="mt-3 divide-y divide-sand-200 dark:divide-ink-600">{routines.data.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span><strong>{r.name}</strong> <span className="text-stone-500">· {new Date(r.created_at).toLocaleDateString()}</span></span>
              <span className="flex gap-1"><FileLink className="btn-ghost btn-sm" path={`/plan/pdf?routineId=${r.id}`}><Download size={13} />PDF</FileLink><button className="btn-ghost btn-sm" aria-label="Delete routine" onClick={async () => { await api(`/routines/${r.id}`, { method: 'DELETE' }); routines.reload(); }}><Trash2 size={13} /></button></span>
            </li>))}</ul>
        )}
      </section>
      <p className="hint">{plan.disclaimer}</p>
    </div>
  );
}
