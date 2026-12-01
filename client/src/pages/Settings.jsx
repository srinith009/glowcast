import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pencil, Download, Trash2, Loader2, ChevronRight, ListChecks, CalendarDays, FileText, Sparkles, BookOpen } from 'lucide-react';
import { api } from '../lib/api.js';
import { useProfile } from '../lib/profile.jsx';
import { Notice, FileLink, Disclosure } from '../components/ui.jsx';
import { CONCERN_LABEL } from '../lib/format.js';
import { AreaPicker } from './Onboarding.jsx';
import { currencyFor } from '../../../server/src/services/markets.js';
import DemoConditions from '../demo/DemoConditions.jsx';

function Row({ to, icon: Icon, children }) {
  return <Link to={to} className="flex items-center gap-3 px-4 py-3.5 font-bold hover:bg-surface-2"><Icon size={18} className="text-muted" /><span className="flex-1">{children}</span><ChevronRight size={16} className="text-muted" /></Link>;
}

export default function Settings() {
  const { profile, setProfile, save } = useProfile();
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  const [areaMsg, setAreaMsg] = useState(null);

  const wipe = async () => {
    setBusy(true);
    try {
      await api('/profile', { method: 'DELETE' });
      try { Object.keys(localStorage).filter((k) => k.startsWith('glowcast-') && k !== 'glowcast-theme').forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
      setProfile(null); nav('/welcome');
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  const setArea = async (loc) => {
    const { id, createdAt, updatedAt, ...rest } = profile; // eslint-disable-line no-unused-vars
    const currency = currencyFor(loc);
    const changed = currency !== rest.prefs?.currency;
    await save({ ...rest, location: loc, prefs: { ...rest.prefs, currency, budgetMax: changed ? null : rest.prefs?.budgetMax ?? null } });
    setAreaMsg(`Area changed to ${loc.name.split(',')[0]}.${changed ? ` Prices now show in ${currency}${rest.prefs?.budgetMax ? '; set your budget again under Edit answers' : ''}.` : ''}`);
  };

  if (!profile) return <Notice>No profile yet. <Link className="underline" to="/welcome">Start here</Link>.</Notice>;
  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="card !p-5">
        <p className="eyebrow">Your skin</p>
        <p className="mt-1 font-display text-2xl font-extrabold capitalize">{profile.skin.type}</p>
        <p className="text-sm text-muted">{profile.skin.concerns.map((c) => CONCERN_LABEL[c]).join(' · ') || 'No concerns selected'}</p>
        <Link to="/edit-profile" className="btn-ghost btn-sm mt-3"><Pencil size={14} />Edit answers</Link>
      </div>

      <div className="card overflow-hidden !p-0 divide-y divide-line">
        <Row to="/more" icon={Sparkles}>Make it more accurate</Row>
        <Row to="/report" icon={FileText}>Skin report (PDF)</Row>
        <Row to="/routine" icon={ListChecks}>Full routine, ingredients to avoid & tips</Row>
        <Row to="/week" icon={CalendarDays}>Week plan</Row>
        <Row to="/research" icon={BookOpen}>The research behind GlowCast</Row>
      </div>

      <section id="area" className="card space-y-3 !p-5">
        <p className="eyebrow">Your area</p>
        <p className="font-bold">{profile.location?.name || 'Not set'}</p>
        <AreaPicker value={null} onChange={setArea} />
        {areaMsg && <p className="text-sm font-semibold text-[#16a34a]">{areaMsg}</p>}
      </section>

      <section className="card !p-5"><Disclosure title="Test with different weather"><DemoConditions onChange={() => {}} /></Disclosure></section>

      <section className="card space-y-3 !p-5">
        <Disclosure title="Privacy">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Your answers, routines, check-ins and photos stay <strong className="text-ink">in this browser only</strong>. There are no accounts and no cookies.</li>
            <li>We count visits with Vercel Web Analytics: anonymous page views only (page, country, device type). No cookies, nothing from your answers.</li>
            <li>Health answers are stored as simple flags and used only to filter out unsafe ingredients.</li>
            <li>Only your area's rounded coordinates go to Open-Meteo to fetch weather and air quality.</li>
            <li>Store buttons are plain searches on stores in your country (for example Blinkit and Amazon in India, Boots in the UK, Target in the US). No affiliate links or paid rankings.</li>
          </ul>
        </Disclosure>
        <FileLink path="/profile/export" className="btn-ghost w-full"><Download size={16} />Download my data</FileLink>
        <Disclosure title="Delete everything">
          <p className="text-sm text-muted">Removes your answers, routines, check-ins and photos from this browser.</p>
          <div className="mt-2 flex gap-2">
            <input id="confirm-delete" className="input" placeholder='Type "delete"' value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Type delete to confirm" />
            <button className="btn bg-[#dc2626] text-white" disabled={confirm.trim().toLowerCase() !== 'delete' || busy} onClick={wipe}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}Delete</button>
          </div>
        </Disclosure>
        {msg && <Notice>{msg}</Notice>}
      </section>
    </div>
  );
}
