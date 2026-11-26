import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, Lock } from 'lucide-react';
import { useProfile } from '../lib/profile.jsx';
import { usePlan } from '../lib/plan.js';
import { MultiChips, Notice } from '../components/ui.jsx';
import Proof from '../components/Proof.jsx';
import Tuned from '../components/Tuned.jsx';

const BLANK = { ageGroup: '', cycle: '', cycleFlares: '', pcos: '', menopause: '', acneZones: [], stress: '', acHours: null, hardWater: '', helmetMask: '', swim: '', reactions: { retinoid: '', acids: '', vitamin_c: '', bpo: '' }, stingFreq: '', fitzpatrick: '', darkMarks: '' };
const TONES = [
  ['1', '#f6e0d2', 'Always burns, never tans'], ['2', '#ecc7a9', 'Burns easily, tans a little'], ['3', '#d6a47c', 'Sometimes burns, tans gradually'],
  ['4', '#b07a50', 'Rarely burns, tans well'], ['5', '#7d5131', 'Very rarely burns, tans easily'], ['6', '#4a2e1c', 'Never burns'],
];
const AC = [[0, 'None'], [2, '1–3 h'], [5, '4–6 h'], [8, '7–9 h'], [10, '10 h +']];

/** Single-choice chips; tapping the selected one clears it (every question is optional). */
function Pick({ value, onChange, options, name }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(value === v ? (typeof v === 'number' ? null : '') : v)}
          className={`rounded-[8px] border-[2.5px] border-line px-3 py-2 text-sm font-extrabold transition ${value === v ? 'bg-sun text-[#111] shadow-[3px_3px_0_var(--shadow)] -translate-x-0.5 -translate-y-0.5' : 'bg-surface hover:bg-surface-2'}`}>{label}</button>
      ))}
    </div>
  );
}
const Q = ({ label, hint, children }) => <div><p className="label !mb-1">{label}</p>{hint && <p className="hint mb-2">{hint}</p>}{children}</div>;
function Section({ n, title, why, refs, children }) {
  return (
    <section className="card space-y-4 !p-5">
      <div>
        <p className="eyebrow">{n} · Optional</p>
        <h2 className="text-2xl">{title}</h2>
        <div className="mt-1 text-sm text-muted">{why}<Proof ids={refs} label="Why it matters" /></div>
      </div>
      {children}
    </section>
  );
}

export default function MoreAccurate() {
  const { profile, save } = useProfile();
  const { data: plan } = usePlan();
  const nav = useNavigate();
  const [d, setD] = useState(() => ({ ...BLANK, ...(profile?.deep || {}), reactions: { ...BLANK.reactions, ...(profile?.deep?.reactions || {}) } }));
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [err, setErr] = useState(null);
  useEffect(() => { if (window.location.hash === '#why') document.getElementById('why')?.scrollIntoView(); }, [plan]);
  if (!profile) return <Notice>No profile yet. <Link className="underline" to="/welcome">Start here</Link>.</Notice>;
  const set = (k) => (v) => { setD((x) => ({ ...x, [k]: v })); setDone(false); };
  const setR = (k) => (v) => { setD((x) => ({ ...x, reactions: { ...x.reactions, [k]: v } })); setDone(false); };
  const acne = profile.skin.concerns.includes('acne');
  const periods = ['regular', 'irregular'].includes(d.cycle);
  const older = ['35_44', '45_54', '55p'].includes(d.ageGroup);

  const submit = async () => {
    setBusy(true); setErr(null);
    try { const { id, createdAt, updatedAt, ...rest } = profile; await save({ ...rest, deep: d }); setDone(true); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { setErr(e.message); } // eslint-disable-line no-unused-vars
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm font-bold"><ArrowLeft size={14} />Back</button>
      <div>
        <h1 className="text-4xl">Make it more accurate</h1>
        <p className="mt-1 text-sm">Every question is optional. Each answer changes how products are ranked and how often strong actives are used, and every change links to the research behind it.</p>
        <p className="mt-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-muted"><Lock size={12} />Stays on this device · used only to rank and filter products</p>
      </div>
      {done && <Notice tone="ok"><strong>Saved.</strong> Your routine has been updated — see the changes below and on Today.</Notice>}

      <Section n="1" title="Age & hormones" why="Hormones change where and when acne appears, and how dry skin gets." refs={['stoll2001', 'dreno2013', 'teede2023', 'thornton2013']}>
        <Q label="Age group"><Pick name="Age group" value={d.ageGroup} onChange={set('ageGroup')} options={[['u18', 'Under 18'], ['18_24', '18–24'], ['25_34', '25–34'], ['35_44', '35–44'], ['45_54', '45–54'], ['55p', '55+']]} /></Q>
        <Q label="Periods"><Pick name="Periods" value={d.cycle} onChange={set('cycle')} options={[['regular', 'Regular'], ['irregular', 'Irregular'], ['none', 'Not now'], ['na', "Doesn't apply to me"]]} /></Q>
        {periods && <Q label="Do you break out before your period?"><Pick name="Cycle flares" value={d.cycleFlares} onChange={set('cycleFlares')} options={[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]} /></Q>}
        {d.cycle !== 'na' && <Q label="Diagnosed with PCOS?"><Pick name="PCOS" value={d.pcos} onChange={set('pcos')} options={[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]} /></Q>}
        {older && d.cycle !== 'na' && <Q label="Menopause"><Pick name="Menopause" value={d.menopause} onChange={set('menopause')} options={[['no', 'Not yet'], ['peri', 'Perimenopause'], ['post', 'Postmenopause']]} /></Q>}
        {acne && <Q label="Where do you break out?"><MultiChips values={d.acneZones} onChange={set('acneZones')} options={[['forehead', 'Forehead'], ['cheeks', 'Cheeks'], ['nose', 'Nose'], ['jawline', 'Jawline & chin'], ['chest_back', 'Chest / back']]} /></Q>}
      </Section>

      <Section n="2" title="Daily life" why="Stress, dry indoor air, hard water and friction all affect your skin barrier and breakouts." refs={['garg2001', 'engebretsen2016', 'danby2018', 'mills1975']}>
        <Q label="Stress lately"><Pick name="Stress" value={d.stress} onChange={set('stress')} options={[['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]} /></Q>
        <Q label="Hours a day in air-conditioning"><Pick name="AC hours" value={d.acHours} onChange={set('acHours')} options={AC} /></Q>
        <Q label="Hard water at home?" hint="White scale on taps, buckets or the kettle is a sign."><Pick name="Hard water" value={d.hardWater} onChange={set('hardWater')} options={[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]} /></Q>
        <Q label="Helmet or face mask"><Pick name="Helmet or mask" value={d.helmetMask} onChange={set('helmetMask')} options={[['daily', 'Daily'], ['sometimes', 'Sometimes'], ['never', 'Never']]} /></Q>
        <Q label="Swim regularly?"><Pick name="Swim" value={d.swim} onChange={set('swim')} options={[['yes', 'Yes'], ['no', 'No']]} /></Q>
        <p className="hint">Sleep, commute, exercise and diet are in <Link to="/edit-profile" className="underline">your main answers</Link>.</p>
      </Section>

      <Section n="3" title="Skin tolerance" why="How your skin reacted before is the best guide to how strong to go." refs={['mukherjee2006', 'dhaliwal2019', 'kornhauser2010']}>
        {[['retinoid', 'Retinoids (retinol, retinal, adapalene)'], ['acids', 'Exfoliating acids (AHA / BHA)'], ['vitamin_c', 'Vitamin C serums'], ['bpo', 'Benzoyl peroxide']].map(([k, label]) => (
          <Q key={k} label={label}><Pick name={label} value={d.reactions[k]} onChange={setR(k)} options={[['never', 'Never tried'], ['fine', 'Fine'], ['mild', 'Stung a little'], ['bad', 'Bad reaction']]} /></Q>
        ))}
        <Q label="How often do new products sting or redden your skin?"><Pick name="Sting frequency" value={d.stingFreq} onChange={set('stingFreq')} options={[['rarely', 'Rarely'], ['sometimes', 'Sometimes'], ['often', 'Often']]} /></Q>
      </Section>

      <Section n="4" title="Season & skin tone" why="Deeper skin tones mark more easily after pimples and react more to visible light; seasons change oiliness and dryness." refs={['fitzpatrick1988', 'davis2010', 'mahmoud2010', 'jiang2022']}>
        <Q label="Season" hint="Worked out from today's date and your area — nothing to answer."><p className="font-bold">{plan?.personal?.season?.label || '…'}<span className="hint ml-2">{plan?.personal?.season?.source}</span></p></Q>
        <Q label="Skin tone & how it reacts to sun" hint="Pick the closest. This is the Fitzpatrick scale dermatologists use.">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Skin tone">
            {TONES.map(([v, color, label]) => (
              <button key={v} type="button" role="radio" aria-checked={d.fitzpatrick === v} onClick={() => set('fitzpatrick')(d.fitzpatrick === v ? '' : v)}
                className={`rounded-[8px] border-[2.5px] border-line p-2 text-left transition ${d.fitzpatrick === v ? 'bg-sun text-[#111] shadow-[3px_3px_0_var(--shadow)] -translate-x-0.5 -translate-y-0.5' : 'bg-surface'}`}>
                <span className="block h-8 rounded-[5px] border-2 border-[#111]" style={{ background: color }} />
                <span className="mt-1 block font-mono text-[10px] font-extrabold">TYPE {['I', 'II', 'III', 'IV', 'V', 'VI'][v - 1]}</span>
                <span className="block text-[11px] leading-tight">{label}</span>
              </button>
            ))}
          </div>
        </Q>
        <Q label="Do pimples or bites leave dark marks that last weeks?"><Pick name="Dark marks" value={d.darkMarks} onChange={set('darkMarks')} options={[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]} /></Q>
      </Section>

      {err && <Notice tone="warn">{err}</Notice>}
      <button className="btn-primary w-full" onClick={submit} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}Save & update my routine</button>

      <div id="why"><Tuned personal={plan?.personal} full /></div>
    </div>
  );
}
