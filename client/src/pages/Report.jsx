import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { usePlan } from '../lib/plan.js';
import { useProfile } from '../lib/profile.jsx';
import { PageSkeleton, ErrorState, aqiInfo } from '../components/ui.jsx';
import { CONCERN_LABEL, dayName, priceLabel } from '../lib/format.js';
import { saveFile } from '../demo/localApi.js';
import { ProductArt } from '../components/Pack.jsx';

// The report is drawn with inline hex colours only, so the PDF capture renders it exactly as seen.
const C = { ink: '#111111', muted: '#55524b', line: '#111111', soft: '#fffbf0', accent: '#ff4d2e', sky: '#2f6bff', white: '#ffffff', sun: '#ffd23f', mint: '#3ddc97', blue: '#74b9ff', lilac: '#c4a1ff', orange: '#ff9f43', red: '#ff4d4d' };
const IDX = { Calm: '#3ddc97', Mild: '#ffd23f', High: '#ff9f43', Severe: '#ff4d4d' };
const NIGHT = { retinoid: ['Retinoid', '#c4a1ff'], exfoliant: ['Exfoliate', '#ff9f43'], recovery: ['Hydrate', '#74b9ff'], targeted: ['Treat', '#3ddc97'] };
const WHO = [['pm25', 'PM2.5', 15, 'µg/m³ · WHO 24 h guideline 15'], ['pm10', 'PM10', 45, 'µg/m³ · WHO 24 h guideline 45'], ['ozone', 'Ozone', 100, 'µg/m³ · WHO 8 h guideline 100'], ['no2', 'NO₂', 25, 'µg/m³ · WHO 24 h guideline 25']];
const DISPLAY = '"Archivo Black", "Archivo", sans-serif';
const MONO = '"JetBrains Mono", monospace';

function Meter({ score, level }) {
  const segs = ['Calm', 'Mild', 'High', 'Severe'];
  return (
    <div style={{ flex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        <span style={{ fontFamily: DISPLAY, fontSize: 64, lineHeight: 0.85 }}>{score}</span>
        <span style={{ fontFamily: DISPLAY, fontSize: 18, padding: '3px 8px', border: `2.5px solid ${C.ink}`, borderRadius: 6, background: IDX[level], marginBottom: 2 }}>{level.toUpperCase()}</span>
      </div>
      <div style={{ position: 'relative', marginTop: 14 }}>
        <div style={{ display: 'flex', height: 14, border: `2.5px solid ${C.ink}`, borderRadius: 4, overflow: 'hidden' }}>
          {segs.map((l, i) => <div key={l} style={{ flex: 1, background: IDX[l], borderRight: i < 3 ? `2px solid ${C.ink}` : 'none' }} />)}
        </div>
        <div style={{ position: 'absolute', top: -7, left: `calc(${score}% - 3px)`, width: 6, height: 28, background: C.ink, border: '1px solid #fff', borderRadius: 2 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 9, fontWeight: 700, marginTop: 4 }}>{segs.map((l) => <span key={l}>{l.toUpperCase()}</span>)}</div>
      </div>
    </div>
  );
}
const Label = ({ children }) => <div style={{ fontFamily: MONO, fontSize: 10, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: 10 }}>{children}</div>;
// hard offset shadow drawn as a real element so the PDF capture keeps it
const Box = ({ children, style }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(4px, 4px)', background: C.ink, borderRadius: 8 }} />
    <div style={{ position: 'relative', border: `2.5px solid ${C.ink}`, borderRadius: 8, padding: 14, background: C.white, height: '100%', boxSizing: 'border-box', ...style }}>{children}</div>
  </div>
);
function Bar({ value, max, color }) {
  return <div style={{ height: 10, background: C.white, border: `2px solid ${C.ink}`, borderRadius: 3, overflow: 'hidden' }}><div style={{ width: `${Math.min(100, (value / max) * 100)}%`, height: '100%', background: color }} /></div>;
}
function Thumb({ p }) {
  return p ? <ProductArt p={p} tiny className="h-11 w-11 shrink-0" /> : <div style={{ width: 44, height: 44, border: `2.5px dashed ${C.ink}`, borderRadius: 8, flexShrink: 0 }} />;
}

export function ReportCard({ plan, profile, innerRef }) {
  const env = plan.environment; const air = env?.air; const cur = env?.current; const idx = plan.skinIndex; const day = plan.weekly[0]?.weather;
  const aq = aqiInfo(air?.aqi);
  const tonight = plan.weekly[0]?.night; const nightStep = plan.pm.nights[tonight];
  const pm = plan.pm.base.map((s) => (s.rotation ? nightStep : s)).filter(Boolean);
  const when = new Date();
  const parts = idx ? [['UV', idx.parts.uv], ['Air pollution', idx.parts.air], ['Dry air', idx.parts.dryness], ['Heat', idx.parts.heat], ['Wind', idx.parts.wind]] : [];
  return (
    <div ref={innerRef} style={{ width: 794, minHeight: 1123, background: C.soft, color: C.ink, fontFamily: '"Archivo", sans-serif', padding: 30, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ display: 'inline-block', fontFamily: DISPLAY, fontSize: 13, background: C.sun, border: `2.5px solid ${C.ink}`, borderRadius: 5, padding: '2px 8px' }}>GLOWCAST</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 44, lineHeight: 1, marginTop: 8 }}>SKIN REPORT</div>
          <div style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, marginTop: 6 }}>{profile.location?.name} · {when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, {when.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: C.muted }}>
          <div style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 5, border: `2.5px solid ${C.ink}`, background: env?.simulated ? C.lilac : env?.live ? C.mint : C.white, color: C.ink, fontFamily: MONO, fontWeight: 800, fontSize: 11 }}>{env?.simulated ? 'Simulated weather' : env?.live ? 'Live data' : 'Saved reading'}</div>
          <div style={{ marginTop: 6 }}>{plan.profileSummary.skinType} skin · {plan.profileSummary.concerns.map((c) => CONCERN_LABEL[c]).join(', ') || 'no concerns set'}</div>
        </div>
      </div>

      {/* Index + AQI */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 14 }}>
        <Box>
          <Label>Skin weather index</Label>
          {idx && <Meter score={idx.score} level={idx.level} />}
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginTop: 14 }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
              {parts.map(([k, v]) => (
                <div key={k}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, marginBottom: 3 }}><span>{k}</span><span style={{ color: C.muted }}>{v === 0 ? 'none' : v < 34 ? 'low' : v < 67 ? 'medium' : 'high'}</span></div><Bar value={v} max={100} color={v >= 67 ? C.red : v >= 34 ? C.orange : C.mint} /></div>
              ))}
            </div>
          </div>
          <div style={{ fontSize: 13, marginTop: 10, fontWeight: 700 }}>{plan.todayAlert.headline}.</div>
        </Box>
        <Box>
          <Label>Air quality</Label>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: DISPLAY, fontSize: 60, lineHeight: 0.9 }}>{air?.aqi ?? '–'}</span>
            <span style={{ fontSize: 12, fontWeight: 800 }}>US AQI<br /><span style={{ display: 'inline-block', marginTop: 3, padding: '1px 6px', border: `2px solid ${C.ink}`, borderRadius: 4, background: aq.color }}>{air ? aq.label.toUpperCase() : 'N/A'}</span></span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {WHO.map(([k, name, g, note]) => {
              const v = air?.[k]; const x = v != null ? v / g : null;
              return (
                <div key={k}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, marginBottom: 3 }}><span>{name} <span style={{ color: C.muted, fontWeight: 500 }}>{v != null ? Math.round(v) : '–'}</span></span><span style={{ fontFamily: MONO }}>{x != null ? `${x.toFixed(1)}× guideline` : ''}</span></div>
                  <Bar value={v ?? 0} max={g * 3} color={x > 2 ? C.red : x > 1 ? C.orange : C.mint} />
                </div>
              );
            })}
            <div style={{ fontSize: 10, color: C.muted }}>Bars run to 3× the WHO guideline.</div>
          </div>
        </Box>
      </div>

      {/* Weather strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
        {[['UV today', day?.uvMax ?? '–', 'max index'], ['Humidity', cur ? `${cur.humidity}%` : '–', `dew point ${cur?.dewPoint ?? '–'}°C`], ['Temperature', day?.tempMin != null ? `${Math.round(day.tempMin)}–${Math.round(day.tempMax)}°` : '–', 'min – max'], ['Wind', cur ? `${Math.round(cur.wind)}` : '–', 'km/h'], ['Sunscreen', plan.sunscreen.first, plan.sunscreen.reapply.length ? `again ${plan.sunscreen.reapply.join(', ')}` : 'once is enough']].map(([k, v, s]) => (
          <Box key={k} style={{ padding: 10, background: { 'UV today': C.sun, Humidity: C.blue, Temperature: C.white, Wind: C.white, Sunscreen: C.orange }[k] }}><div style={{ fontFamily: MONO, fontSize: 9, fontWeight: 800, textTransform: 'uppercase' }}>{k}</div><div style={{ fontFamily: DISPLAY, fontSize: 22, marginTop: 3 }}>{v}</div><div style={{ fontSize: 9.5, fontWeight: 600 }}>{s}</div></Box>
        ))}
      </div>

      {/* Meaning + actions */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 14 }}>
        <Box>
          <Label>What today means for your skin</Label>
          {(plan.impacts.length ? plan.impacts.slice(0, 3) : [{ factor: 'Conditions', impact: 'No significant weather or pollution stress today.', evidence: 'n/a' }]).map((i) => (
            <div key={i.factor} style={{ marginBottom: 8, fontSize: 12, lineHeight: 1.45 }}><b>{i.factor}{i.value ? ` (${i.value})` : ''}.</b> {i.impact} {i.evidence !== 'n/a' && <span style={{ color: C.muted }}>[{i.evidence} evidence]</span>}</div>
          ))}
        </Box>
        <Box style={{ background: C.sun }}>
          <Label>Do this today</Label>
          {plan.todayAlert.actions.slice(0, 5).map((x, i) => <div key={x} style={{ display: 'flex', gap: 8, fontSize: 12.5, fontWeight: 600, marginBottom: 7, lineHeight: 1.35 }}><b style={{ fontFamily: MONO }}>{String(i + 1).padStart(2, '0')}</b><span>{x}</span></div>)}
        </Box>
      </div>

      {/* Routine */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {[['Morning routine', plan.am], [`Tonight · ${plan.weekly[0]?.nightTitle || 'routine'}`, pm]].map(([title, list]) => (
          <Box key={title}>
            <Label>{title}</Label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {list.map((s, i) => { const p = s.products?.[0]; return (
                <div key={s.key + i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <Thumb p={p} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontFamily: MONO, fontSize: 9.5, fontWeight: 800, textTransform: 'uppercase' }}>{String(i + 1).padStart(2, '0')} / {s.title.replace(' (always)', '')}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.25 }}>{p ? `${p.brand} ${p.name}` : 'Any gentle, fragrance-free option'}</div>
                    {p && <div style={{ fontSize: 10.5, color: C.muted }}>{priceLabel(p.price)} · match {p.score}/100</div>}
                  </div>
                </div>); })}
            </div>
          </Box>
        ))}
      </div>

      {/* Week */}
      <Box>
        <Label>7-day outlook</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
          {plan.weekly.map((d) => { const a = aqiInfo(d.weather.aqiMax); const [n, nc] = NIGHT[d.night]; return (
            <div key={d.date} style={{ textAlign: 'center', fontSize: 11, padding: '8px 4px', borderRadius: 6, border: `2px solid ${C.ink}`, background: C.soft }}>
              <div style={{ fontWeight: 800 }}>{dayName(d.date).split(',')[0]}</div>
              <div style={{ color: C.muted, marginTop: 2 }}>{d.weather.tempMin != null ? `${Math.round(d.weather.tempMin)}–${Math.round(d.weather.tempMax)}°` : ''}</div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>UV {Math.round(d.weather.uvMax ?? 0)}</div>
              <div style={{ marginTop: 4, display: 'inline-block', padding: '0 6px', borderRadius: 4, border: `2px solid ${C.ink}`, background: d.weather.aqiMax != null ? a.color : C.white, fontFamily: MONO, fontWeight: 800 }}>{d.weather.aqiMax ?? 'n/a'}</div>
              <div style={{ marginTop: 5, fontWeight: 800, fontSize: 10, padding: '1px 0', borderRadius: 4, border: `2px solid ${C.ink}`, background: nc }}>{n.toUpperCase()}</div>
            </div>); })}
        </div>
      </Box>

      {/* Footer */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, fontSize: 10, lineHeight: 1.45, marginTop: 'auto', borderTop: `2.5px solid ${C.ink}`, paddingTop: 10 }}>
        <div><b style={{ color: C.ink }}>Avoid:</b> {plan.avoid.slice(0, 4).map((a) => a.ingredient).join('; ') || 'nothing specific beyond patch testing.'}</div>
        <div>Not medical advice. See a dermatologist for persistent or severe problems. Patch test new products for 2–3 days. Data: Open-Meteo (weather, CAMS air quality); products, prices and key ingredients from each brand's website. Skin weather index combines UV, air pollution, dry air, heat and wind; one severe factor is enough to make a day High.</div>
      </div>
    </div>
  );
}

function loadScript(src) {
  return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load the PDF tools. Check your connection.')); document.head.appendChild(s); });
}

export default function Report() {
  const { data: plan, loading, error, reload } = usePlan();
  const { profile } = useProfile();
  const ref = useRef(null); const wrap = useRef(null);
  const [scale, setScale] = useState(1);
  const [h, setH] = useState(1123);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  useEffect(() => {
    const fit = () => { if (wrap.current) setScale(Math.min(1, wrap.current.clientWidth / 794)); if (ref.current) setH(ref.current.offsetHeight); };
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [plan]);

  const download = async () => {
    setBusy(true); setMsg(null);
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js');
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      const h2c = window.html2canvas; const { jsPDF } = window.jspdf;
      await document.fonts?.ready;
      const canvas = await h2c(ref.current, { scale: 2, backgroundColor: '#fffbf0', useCORS: true, logging: false, onclone: (doc) => { const w = doc.querySelector('[data-report-scale]'); if (w) w.style.transform = 'none'; } });
      const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
      const PW = pdf.internal.pageSize.getWidth(); const PH = pdf.internal.pageSize.getHeight();
      let W = PW; let Hh = (canvas.height * W) / canvas.width;
      if (Hh > PH) { W = (PW * PH) / Hh; Hh = PH; } // keep it on one page
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (PW - W) / 2, 0, W, Hh);
      const area = (profile.location?.name || 'area').split(',')[0].replace(/[^\w]+/g, '-');
      await saveFile(`GlowCast-Skin-Report-${area}-${new Date().toISOString().slice(0, 10)}.pdf`, pdf.output('blob'));
      setMsg('Your report is ready.');
    } catch (e) { setMsg(e.message || 'Could not create the PDF.'); }
    setBusy(false);
  };

  if (loading && !plan) return <PageSkeleton cards={1} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link to="/" className="btn-ghost btn-sm"><ArrowLeft size={16} />Today</Link>
        <button className="btn-accent" onClick={download} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}Download PDF</button>
      </div>
      {msg && <p className="text-sm font-semibold">{msg}</p>}
      <div ref={wrap} className="nb w-full overflow-hidden rounded-[8px]" style={{ height: h * scale }}>
        <div data-report-scale style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: 794 }}><ReportCard plan={plan} profile={profile} innerRef={ref} /></div>
      </div>
    </div>
  );
}
