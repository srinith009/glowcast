/**
 * Learning from the user's own check-ins (last 28 days).
 *
 * Deterministic and explainable: every adjustment carries the check-in date that caused it, and research
 * references where they exist. Nothing is sent anywhere — check-ins stay on the device.
 *
 * Reactions a check-in can report: stinging, redness, peeling, rash (irritation), dryness, breakouts, itchy_bumps.
 * `suspects` are the source_ids of products the user thinks caused it (picked from their routine).
 */
const IRRITATION = ['stinging', 'redness', 'peeling', 'rash'];
const STRONG = ['retinoid', 'aha', 'bha', 'bpo', 'vitamin_c', 'azelaic'];
const CLASS_LABEL = { retinoid: 'retinoid', aha: 'AHA exfoliant', bha: 'BHA (salicylic acid)', bpo: 'benzoyl peroxide', vitamin_c: 'vitamin C', azelaic: 'azelaic acid' };
const fmt = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function learnFromCheckins(checkins = [], products = [], todayIso = new Date().toISOString().slice(0, 10)) {
  const out = { blocked: new Map(), classPenalty: new Map(), irritationDate: null, dry: false, oily: false, breakoutsUp: false, notes: [], count: 0 };
  const cutoff = new Date(`${todayIso}T00:00:00Z`).getTime() - 28 * 864e5;
  const recent = checkins.filter((c) => c.date && new Date(`${c.date}T00:00:00Z`).getTime() >= cutoff).sort((a, b) => a.date.localeCompare(b.date));
  out.count = recent.length;
  if (!recent.length) return out;
  const bySource = new Map(products.map((p) => [p.source_id, p]));

  for (const c of recent) {
    const rx = c.reactions || [];
    const sus = (c.suspects || []).map((s) => bySource.get(s)).filter(Boolean);
    const irritated = rx.filter((r) => IRRITATION.includes(r));
    if (irritated.length) {
      out.irritationDate = c.date;
      for (const p of sus) {
        const classes = (p.analysis?.classes || []).filter((x) => STRONG.includes(x));
        out.blocked.set(p.id, { date: c.date, reason: `You reported ${irritated.join(', ')} after using it (check-in ${fmt(c.date)})` });
        classes.forEach((k) => out.classPenalty.set(k, c.date));
      }
    }
    if (rx.includes('breakouts')) {
      for (const p of sus) {
        const classes = p.analysis?.classes || [];
        if (classes.includes('retinoid') || classes.includes('aha') || classes.includes('bha')) {
          // Possible retinoid/acid adjustment: keep, but say what the evidence does and does not show
          out.notes.push({ key: `flare-${p.id}`, date: c.date, title: `Breakouts while starting ${p.brand} ${p.name}`,
            text: 'Some people report a short "purging" phase when starting retinoids or acids, but the evidence for it is limited. Keep going only if breakouts are in your usual spots and settle within about 6 weeks; stop if they are painful, in new areas or getting worse.', refs: ['yentzer2009', 'mukherjee2006'] });
        } else {
          out.blocked.set(p.id, { date: c.date, reason: `You linked new breakouts to it (check-in ${fmt(c.date)})` });
        }
      }
    }
  }
  const last14 = recent.filter((c) => new Date(`${c.date}T00:00:00Z`).getTime() >= new Date(`${todayIso}T00:00:00Z`).getTime() - 14 * 864e5);
  out.dry = last14.filter((c) => (c.reactions || []).includes('dryness') || (c.dryness ?? 0) >= 4).length >= 2;
  out.oily = last14.filter((c) => (c.oiliness ?? 0) >= 4).length >= 2;
  const bo = recent.filter((c) => c.breakouts != null);
  if (bo.length >= 4) { const h = Math.floor(bo.length / 2); const avg = (a) => a.reduce((s, c) => s + c.breakouts, 0) / a.length; out.breakoutsUp = avg(bo.slice(h)) > avg(bo.slice(0, h)) + 1; }

  // Plain-language summary of what changed
  if (out.blocked.size) out.notes.push({ key: 'blocked', date: recent.at(-1).date, title: `${out.blocked.size} product${out.blocked.size > 1 ? 's' : ''} paused for you`, text: [...out.blocked.entries()].map(([id, b]) => `${products.find((p) => p.id === id)?.name || 'A product'}: ${b.reason}.`).join(' ') + (out.blocked.size > 1 ? ' They are' : ' It is') + ' left out of your routine for 4 weeks from that check-in.', refs: [] });
  if (out.classPenalty.size) out.notes.push({ key: 'classes', date: [...out.classPenalty.values()].sort().at(-1), title: 'Gentler actives for now', text: `After the reaction you reported, ${[...out.classPenalty.keys()].map((k) => CLASS_LABEL[k] || k).join(', ')} products score lower and your strong-active nights are reduced. Irritation is common when starting actives; going slower usually helps.`, refs: ['mukherjee2006'] });
  else if (out.irritationDate && !out.blocked.size) out.notes.push({ key: 'irritation', date: out.irritationDate, title: 'Fewer strong-active nights', text: `You reported irritation on ${fmt(out.irritationDate)}. Your routine has one less retinoid/exfoliation night for 4 weeks. Next time, pick the product you suspect in the check-in so only that one is paused.`, refs: ['mukherjee2006'] });
  if (out.dry) out.notes.push({ key: 'dry', date: last14.at(-1).date, title: 'Your skin has felt dry', text: 'Several recent check-ins report dryness, so richer moisturisers and barrier ingredients (ceramides, panthenol, urea) score higher.', refs: ['chamlin2002', 'proksch2017'] });
  if (out.breakoutsUp) out.notes.push({ key: 'breakouts', date: bo.at(-1).date, title: 'Breakouts are trending up', text: 'Your breakout counts went up over the last weeks. Your routine leans more on acne actives with strong evidence; if it keeps rising or is painful, see a dermatologist.', refs: ['reynolds2024'] });
  const bumps = recent.filter((c) => (c.reactions || []).includes('itchy_bumps'));
  if (bumps.length) out.notes.push({ key: 'bumps', date: bumps.at(-1).date, title: 'Small itchy bumps', text: 'Itchy, same-size small bumps (often forehead, chest or back) can be fungal folliculitis rather than acne, especially in hot, humid weather. Acne products do not treat it — a dermatologist can confirm and prescribe an antifungal.', refs: ['rubenstein2014'] });
  const rated = recent.filter((c) => c.overall != null);
  if (rated.length >= 4) {
    const h = Math.floor(rated.length / 2); const avg = (a) => a.reduce((s, c) => s + c.overall, 0) / a.length;
    if (avg(rated.slice(h)) >= avg(rated.slice(0, h)) + 0.5 && !out.blocked.size && !out.irritationDate) out.notes.push({ key: 'improving', date: rated.at(-1).date, title: 'Your skin is improving', text: 'Your recent check-ins rate your skin higher than before, so your routine is kept steady. Most routines need 6–12 weeks to judge fully.', refs: [] });
  }
  return out;
}
