import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import Proof from './Proof.jsx';

const SRC = { profile: ['YOU', '#ffd23f'], 'check-ins': ['CHECK-INS', '#3ddc97'], season: ['SEASON', '#74b9ff'] };

/** Accuracy meter + the main ways this routine was personalised, each with "tap for proof". */
export default function Tuned({ personal, limit = 3, full = false }) {
  if (!personal) return null;
  const items = full ? personal.adjustments : personal.adjustments.slice(0, limit);
  return (
    <section className="card !p-4" aria-label="Tuned for you">
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow flex items-center gap-1.5"><Sparkles size={14} />Tuned for you</p>
        <span className="font-mono text-[11px] font-extrabold">{personal.accuracy}% accurate</span>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-[4px] border-2 border-line bg-surface"><div className="h-full bg-[#3ddc97]" style={{ width: `${personal.accuracy}%` }} /></div>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2.5">
          {items.map((a) => (
            <li key={a.title} className="text-sm">
              <span className="mr-1.5 rounded-[4px] border-2 border-[#111] px-1 font-mono text-[9px] font-extrabold text-[#111]" style={{ background: (SRC[a.source] || SRC.profile)[1] }}>{(SRC[a.source] || SRC.profile)[0]}</span>
              <strong>{a.title}.</strong> {a.text}<Proof ids={a.refs} label="Proof" />
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm">Answer a few more questions and log check-ins — your routine will adapt to your hormones, habits, tolerance and season.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {personal.accuracy < 100 && <Link to="/more" className="btn-accent btn-sm">Make it more accurate<ArrowRight size={14} /></Link>}
        {!full && personal.adjustments.length > limit && <Link to="/more#why" className="btn-ghost btn-sm">All {personal.adjustments.length} changes</Link>}
        <Link to="/progress" className="btn-ghost btn-sm">{personal.checkinsUsed ? `${personal.checkinsUsed} check-in${personal.checkinsUsed > 1 ? 's' : ''} used` : 'Log a check-in'}</Link>
      </div>
    </section>
  );
}
