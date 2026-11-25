import PDFDocument from 'pdfkit';

const C = { ink: '#1f2937', muted: '#6b7280', accent: '#d9467a', line: '#e5e7eb', warn: '#b45309' };

/** Render a routine plan as a clean, printable PDF (streams to `out`). */
export function renderPlanPdf(plan, out, Doc = PDFDocument) {
  const doc = new Doc({ size: 'A4', margin: 48, info: { Title: 'GlowCast routine', Author: 'GlowCast' } });
  if (out) doc.pipe(out);
  const W = doc.page.width - 96;
  // pdfkit's built-in fonts are WinAnsi: replace characters they cannot draw
  const t = (s) => String(s ?? '').replace(/[–—]/g, '-').replace(/[≤]/g, '<=').replace(/[≥]/g, '>=').replace(/[·•]/g, '-').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/µ/g, 'u').replace(/₃/g, '3').replace(/₂/g, '2').replace(/→/g, '->').replace(/[^\x00-\xFF]/g, '');

  const h1 = (s) => { doc.moveDown(0.6).fillColor(C.accent).font('Helvetica-Bold').fontSize(15).text(t(s)); doc.moveDown(0.2); };
  const h2 = (s) => { doc.moveDown(0.4).fillColor(C.ink).font('Helvetica-Bold').fontSize(11.5).text(t(s)); };
  const p = (s, o = {}) => doc.fillColor(o.color || C.ink).font(o.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(o.size || 9.5).text(t(s), { width: W, ...o });
  const rule = () => { doc.moveDown(0.3); doc.strokeColor(C.line).moveTo(48, doc.y).lineTo(48 + W, doc.y).stroke(); doc.moveDown(0.3); };

  doc.fillColor(C.accent).font('Helvetica-Bold').fontSize(22).text('GlowCast');
  p(`Personalised routine - generated ${new Date(plan.generatedAt).toLocaleString('en-GB')}${plan.location?.name ? ` - ${plan.location.name}` : ''}`, { color: C.muted });
  p(`Skin type: ${plan.profileSummary.skinType}  |  Concerns: ${plan.profileSummary.concerns.join(', ') || 'none selected'}`, { color: C.muted });
  rule();
  doc.rect(48, doc.y, W, 0.1).fill('#fff');
  p(plan.disclaimer, { color: C.warn, size: 8.5 });

  h1("Today's skin alert");
  p(plan.todayAlert.headline, { bold: true });
  p(plan.todayAlert.summary, { color: C.muted });
  plan.todayAlert.actions.forEach((a) => p(`- ${a}`));

  const steps = (list) => list.forEach((s, i) => {
    h2(`${i + 1}. ${s.title}${s.optional ? ' (optional)' : ''}`);
    p(s.instructions, { color: C.muted });
    if (s.rotation) { plan.pm.rotation.template.forEach((d) => p(`   ${d.weekday}: ${d.night}`)); return; }
    (s.products || []).forEach((pr, k) => {
      const price = pr.price ? `${(v => v >= 100 ? Math.round(v) : v)(pr.price.local ?? pr.price.amount)} ${pr.price.local != null ? pr.price.localCurrency : pr.price.currency}${pr.price.captured ? ` (snapshot ${pr.price.captured})` : ''}` : 'price n/a';
      p(`${k + 1}) ${pr.brand} ${pr.name} - Match ${pr.score}/100 - ${price}`, { bold: k === 0, size: 9 });
      const actives = pr.keyActives.map((a) => `${a.name}${a.concentration ? ` ${a.concentration}%` : ''} [${a.evidence}]`).join(', ');
      if (actives) p(`   Key actives: ${actives}`, { color: C.muted, size: 8.5 });
      p(`   Why: ${pr.why}`, { size: 8.5 });
    });
    if (!s.products?.length) p('No product in the database fits this step for your profile - any gentle, fragrance-free option will do.', { color: C.muted });
  });

  h1('Morning routine'); steps(plan.am);
  if (plan.sunscreen) p(`Sunscreen: first application ${plan.sunscreen.first}${plan.sunscreen.reapply.length ? `; reapply at ${plan.sunscreen.reapply.join(', ')}` : ''}. ${plan.sunscreen.note}`, { bold: true });
  h1('Evening routine'); steps(plan.pm.base);
  Object.values(plan.pm.nights).forEach((n) => { h2(n.title); p(n.instructions, { color: C.muted }); (n.products || []).slice(0, 3).forEach((pr, k) => p(`${k + 1}) ${pr.brand} ${pr.name} - Match ${pr.score}/100`, { size: 9 })); });
  plan.pm.rotation.notes.forEach((n) => p(`Note: ${n}`, { color: C.muted, size: 8.5 }));

  if (plan.conflicts.length) { h1('Ingredient conflicts to watch'); plan.conflicts.forEach((c) => p(`- [${c.severity}] ${c.ingredients.join(' + ')} (${c.when}): ${c.advice}`)); }

  h1('This week'); plan.weekly.forEach((d) => {
    p(`${d.weekday} ${d.date}: ${d.nightTitle} | ${d.weather.tempMin ?? '-'}-${d.weather.tempMax ?? '-'}C, RH ${d.weather.humidity ?? '-'}%, UV ${d.weather.uvMax ?? '-'}, AQI ${d.weather.aqiMax ?? '-'}`, { bold: true, size: 9 });
    [...d.changes, ...d.amNotes, ...d.pmNotes].forEach((x) => p(`   - ${x}`, { size: 8.5, color: C.muted }));
  });

  h1('Ingredients to avoid'); plan.avoid.forEach((a) => p(`- ${a.ingredient} (${a.severity}): ${a.reason}`));
  h1('Diet & lifestyle'); plan.tips.forEach((tip) => p(`- ${tip.title} [evidence: ${tip.evidence}]: ${tip.text}`));
  h1('Patch testing'); p(plan.patchTest);
  rule();
  p('Prices are snapshots from the listed sources and may have changed. Product data: Open Beauty Facts (ODbL) and brand/retailer pages. Weather & air quality: Open-Meteo. No sponsored placements influence these rankings.', { color: C.muted, size: 8 });
  doc.end();
  return doc;
}
