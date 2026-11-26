import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink } from 'lucide-react';
import { REFS } from '../../../server/data/research.js';

const TYPE_COLOR = { guideline: '#3ddc97', 'meta-analysis': '#3ddc97', 'systematic review': '#74b9ff', 'randomized trial': '#74b9ff', 'clinical trial': '#ffd23f', review: '#ffd23f', study: '#ffffff' };

export function RefCard({ r }) {
  return (
    <li className="rounded-[8px] border-2 border-line bg-surface p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-[4px] border-2 border-[#111] px-1 font-mono text-[9px] font-extrabold uppercase text-[#111]" style={{ background: TYPE_COLOR[r.type] || '#fff' }}>{r.type}</span>
        <span className="font-mono text-[10px] font-bold text-muted">{r.authors} · {r.journal} · {r.year}</span>
      </div>
      <p className="mt-1 text-[13px] font-semibold leading-snug">{r.finding}</p>
      <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-start gap-1 text-[11px] text-muted underline">
        <span className="line-clamp-2">{r.title}</span><ExternalLink size={11} className="mt-0.5 shrink-0" />
      </a>
    </li>
  );
}

/** "Tap for proof": a small chip that expands into the studies behind a claim. */
export default function Proof({ ids = [], label, className = '' }) {
  const [open, setOpen] = useState(false);
  const refs = [...new Set(ids)].map((id) => REFS[id] && { id, ...REFS[id] }).filter(Boolean);
  if (!refs.length) return null;
  return (
    <span className={`inline ${className}`}>
      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }} aria-expanded={open}
        className="ml-1 inline-flex items-center gap-1 rounded-[5px] border-2 border-line bg-[#c4a1ff] px-1.5 py-[1px] align-middle font-mono text-[9px] font-extrabold uppercase text-[#111]">
        <BookOpen size={10} />{label || `${refs.length} ${refs.length > 1 ? 'studies' : 'study'}`}
      </button>
      {open && (
        <ul className="mt-2 block space-y-2" onClick={(e) => e.stopPropagation()}>
          {refs.map((r) => <RefCard key={r.id} r={r} />)}
          <li><Link to="/research" className="font-mono text-[10px] font-bold uppercase underline">All sources →</Link></li>
        </ul>
      )}
    </span>
  );
}
