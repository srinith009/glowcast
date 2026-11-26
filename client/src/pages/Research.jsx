import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { REFS } from '../../../server/data/research.js';
import { RefCard } from '../components/Proof.jsx';

const PLURAL = { guideline: 'guidelines', 'meta-analysis': 'meta-analyses', 'systematic review': 'systematic reviews', 'randomized trial': 'randomized trials', 'clinical trial': 'clinical trials', review: 'reviews', study: 'other studies' };
const ORDER = ['guideline', 'meta-analysis', 'systematic review', 'randomized trial', 'clinical trial', 'review', 'study'];

/** Every study and guideline GlowCast relies on, with plain-language findings and PubMed links. */
export default function Research() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const all = useMemo(() => Object.entries(REFS).map(([id, r]) => ({ id, ...r })).sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || b.year - a.year), []);
  const shown = all.filter((r) => !q || `${r.title} ${r.finding} ${r.journal} ${r.authors}`.toLowerCase().includes(q.toLowerCase()));
  const counts = ORDER.map((t) => [t, all.filter((r) => r.type === t).length]).filter(([, n]) => n);
  return (
    <div className="mx-auto max-w-md space-y-4">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm font-bold"><ArrowLeft size={14} />Back</button>
      <div>
        <h1 className="text-4xl">The research</h1>
        <p className="mt-1 text-sm">GlowCast's rules and ingredient ratings come from these {all.length} sources: dermatology guidelines, randomised trials, meta-analyses and reviews. Each was checked on PubMed; the one-line finding is our plain-language summary.</p>
        <p className="mt-2 font-mono text-[11px] font-bold uppercase text-muted">{counts.map(([t, n]) => `${n} ${n > 1 ? PLURAL[t] : t}`).join(' · ')}</p>
      </div>
      <label className="flex items-center gap-2 rounded-[8px] border-[2.5px] border-line bg-surface px-3 py-2"><Search size={16} /><input className="w-full bg-transparent outline-none" placeholder="Search: acne, melasma, sleep, retinol…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <ul className="space-y-2">{shown.map((r) => <RefCard key={r.id} r={r} />)}</ul>
      <p className="hint">Research informs, but does not replace, a dermatologist. Not medical advice.</p>
    </div>
  );
}
