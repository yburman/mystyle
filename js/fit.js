// Fit intelligence. Pure calculations over reviews, measurements and reference clothes.
import { QUESTIONS, DIM_LABEL, MEASURES, TEMPLATES, ALPHA } from './schema.js';
import { listText, norm, fmtLen, plural } from './lib.js';
import { normSize, sizeRank, sameSize } from './model.js';

export const reviewsOf = (reviews, id) => reviews.filter(r => r.itemId === id).sort((a, b) => (a.at || 0) - (b.at || 0));
export const latest = (reviews, id) => reviewsOf(reviews, id).at(-1);

// 1 to 5. A star rating wins; otherwise the share of questions answered "just right".
export function score(r) {
  if (!r) return null;
  if (r.rating) return r.rating;
  const a = Object.values(r.answers || {}).filter(v => v != null);
  return a.length ? 1 + 4 * a.filter(v => v === 1).length / a.length : null;
}
export const fitsWell = r => !!r && (r.answers?.overall == null || r.answers.overall === 1) && (score(r) ?? 0) >= 4;

export function insights(items, reviews, groupOf, group) {
  const pool = items.filter(i => !group || groupOf(i) === group).map(i => ({ i, r: latest(reviews, i.id) })).filter(x => x.r && score(x.r) != null);
  const tally = key => {
    const m = new Map();
    for (const x of pool) { const k = key(x.i); if (!k) continue; const e = m.get(norm(k)) || { name: k, n: 0, sum: 0, good: 0, sizes: {} }; e.n++; e.sum += score(x.r); if (fitsWell(x.r)) { e.good++; const s = x.i.size || x.i.sizeNum; if (s) e.sizes[normSize(s)] = (e.sizes[normSize(s)] || 0) + 1; } m.set(norm(k), e); }
    return [...m.values()].map(e => ({ ...e, avg: e.sum / e.n, topSize: Object.entries(e.sizes).sort((a, b) => b[1] - a[1])[0]?.[0] || '' })).sort((a, b) => b.avg - a.avg || b.n - a.n);
  };
  const dims = {};
  for (const { i, r } of pool) for (const [k, v] of Object.entries(r.answers || {})) {
    if (k === 'overall' || v == null) continue;
    const q = QUESTIONS[groupOf(i)]?.find(q => q[0] === k); if (!q) continue;
    (dims[k] ||= { k, label: DIM_LABEL[k], n: 0, c: [0, 0, 0], words: q[2] }).c[v]++; dims[k].n++;
  }
  const ranked = [...pool].sort((a, b) => score(b.r) - score(a.r) || (b.r.at || 0) - (a.r.at || 0));
  const ids = new Set(items.filter(i => !group || groupOf(i) === group).map(i => i.id)), months = new Map();
  for (const r of reviews.filter(r => ids.has(r.itemId) && score(r) != null)) {
    const d = new Date(r.at), k = d.getFullYear() * 12 + d.getMonth();
    const e = months.get(k) || { k, date: new Date(d.getFullYear(), d.getMonth(), 1), n: 0, sum: 0, prefer: {} };
    e.n++; e.sum += score(r); if (r.prefer) e.prefer[r.prefer] = (e.prefer[r.prefer] || 0) + 1; months.set(k, e);
  }
  return {
    count: pool.length, brands: tally(i => i.brand), sizes: tally(i => normSize(i.size || i.sizeNum)), cuts: tally(i => i.fit),
    dims: Object.values(dims).sort((a, b) => b.c[1] / b.n - a.c[1] / a.n),
    best: ranked.filter(x => score(x.r) >= 4).slice(0, 6), worst: ranked.filter(x => score(x.r) < 3.5).reverse().slice(0, 6),
    trend: [...months.values()].sort((a, b) => a.k - b.k).map(e => ({ ...e, avg: e.sum / e.n })),
  };
}

// One or two plain sentences for the dashboard and the profile.
export function summary(ins) {
  if (!ins.count) return '';
  const s = [];
  const good = l => l.find(x => x.avg >= 4 && x.n > 1), b = good(ins.brands) || ins.brands.find(b => b.avg >= 4), c = good(ins.cuts);
  if (b) s.push(`${b.name} fits you best so far${b.topSize ? `, in size ${b.topSize}` : ''}${b.n > 1 ? ` across ${b.n} pieces` : ''}.`);
  if (c) s.push(`${c.name} is your most reliable cut.`);
  const bad = ins.dims.filter(d => d.n >= 2 && d.c[1] / d.n < 0.5).at(-1);
  if (bad) { const w = bad.c[0] >= bad.c[2] ? 0 : 2; s.push(`${bad.label} is the usual problem: often ${bad.words[w].toLowerCase()}.`); }
  if (!s.length) s.push(`${plural(ins.count, 'piece')} rated. Rate a few more and patterns will start to show.`);
  return s.join(' ');
}

const CIRC = new Set(['chest', 'waistWidth']);
// Some charts print the full circumference where a flat width is meant.
const align = (k, v, ref) => (CIRC.has(k) && v > ref * 1.6 ? v / 2 : v);
const WEIGHT = { shoulder: 1.3, chest: 1.3, waistCirc: 1.5, bicep: 1.2, inseam: 1 };

/* Size recommendation. Three kinds of evidence, strongest first:
   garment measurements against a reference, history with the same brand, sizes that fit in other brands. */
export function recommend({ product: p, group, items, reviews, measurements, groupOf, prefs = {}, unit = 'in' }) {
  const evid = [], problems = [], missing = [], compare = [];
  const same = items.filter(i => groupOf(i) === group);
  const near = same.filter(i => norm(i.category) === norm(p.category));
  const ok = i => i.reference || fitsWell(latest(reviews, i.id));
  const refs = [...near.filter(ok), ...same.filter(i => ok(i) && !near.includes(i))].sort((a, b) => !!b.reference - !!a.reference);
  const inCat = refs.filter(i => near.includes(i)), base = inCat.length ? inCat : refs;
  const mOf = i => { const m = measurements.find(m => m.id === i.id)?.values || {}; return Object.fromEntries(Object.entries(m).filter(([, x]) => x?.v > 0 && x.src !== 'ai')); };
  const rows = p.chart?.kind === 'garment' ? (p.chart.rows || []).filter(r => r.size) : [];
  const sizes = [...new Set([...(p.sizes || []), ...(p.chart?.rows || []).map(r => r.size)].filter(Boolean).map(normSize))].sort((a, b) => sizeRank(a) - sizeRank(b));
  const available = s => !sizes.length || sizes.some(x => sameSize(x, s));
  let pick = '', points = 0;

  // A. Tape against tape
  const measured = base.map(i => ({ i, m: mOf(i) })).filter(x => rows.some(r => TEMPLATES[group].some(k => r[k] > 0 && x.m[k])));
  let ref = null;
  if (measured.length) {
    const rank = x => (x.i.reference ? 100 : 0) + Math.max(...rows.map(r => TEMPLATES[group].filter(k => r[k] > 0 && x.m[k]).length));
    ref = measured.sort((a, b) => rank(b) - rank(a))[0];
    const scored = rows.map(r => {
      const d = TEMPLATES[group].filter(k => r[k] > 0 && ref.m[k]).map(k => ({ k, d: align(k, r[k], ref.m[k].v) - ref.m[k].v, w: WEIGHT[k] || 0.8, src: ref.m[k].src }));
      return { size: normSize(r.size), d, err: d.length ? d.reduce((s, x) => s + Math.abs(x.d) * x.w, 0) / d.reduce((s, x) => s + x.w, 0) : 99 };
    }).filter(s => s.d.length).sort((a, b) => b.d.length - a.d.length > 2 ? 1 : a.err - b.err);
    const best = scored[0];
    if (best) {
      pick = best.size;
      const verified = best.d.filter(x => x.src === 'verified').length;
      points = best.err > 1.75 ? 1 : (best.d.length >= 3 ? 3 : best.d.length === 2 ? 2 : 1) + (verified >= 3 && best.err <= 0.6 ? 1 : 0);
      evid.push(`Size ${best.size} is the closest match to your ${ref.i.name || ref.i.brand || 'reference'}, on ${plural(best.d.length, 'measurement')}, with an average difference of ${fmtLen(best.err, unit)}.`);
      for (const x of best.d) {
        const near0 = Math.abs(x.d) < 0.3, up = x.d > 0, isLen = /length|inseam|outseam|sleeve|insole/.test(x.k);
        compare.push({ label: MEASURES[x.k][0], delta: x.d, text: near0 ? 'About the same' : `${fmtLen(Math.abs(x.d), unit)} ${isLen ? (up ? 'longer' : 'shorter') : up ? 'wider' : 'narrower'}` });
        if (Math.abs(x.d) >= 0.75) problems.push(`${MEASURES[x.k][0]} is ${fmtLen(Math.abs(x.d), unit)} ${isLen ? (up ? 'longer' : 'shorter') : up ? 'wider' : 'narrower'} than your reference.`);
      }
      if (best.err > 1.75) problems.push('Even the closest size is some way off your reference, so no size looks like a clear match.');
    }
  }

  // B. Same brand
  const own = same.filter(i => p.brand && norm(i.brand) === norm(p.brand) && (i.size || i.sizeNum)).map(i => ({ i, r: latest(reviews, i.id), s: normSize(i.size || i.sizeNum) }));
  const goodOwn = own.filter(x => x.i.reference || fitsWell(x.r));
  const mode = l => { const c = {}; l.forEach(s => (c[s] = (c[s] || 0) + 1)); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]; };
  if (goodOwn.length) {
    const [s, n] = mode(goodOwn.map(x => x.s));
    evid.push(`${p.brand} in size ${s} already fits you well (${listText(goodOwn.filter(x => x.s === s).slice(0, 2).map(x => x.i.name || x.i.category))}).`);
    if (!pick) { if (available(s)) { pick = s; points = n >= 2 ? 3 : 2; } else problems.push(`Your usual ${p.brand} size, ${s}, isn’t offered.`); }
    else if (sameSize(pick, s)) points++;
    else { points--; problems.push(`The measurements point to ${pick}, but you usually wear ${s} in ${p.brand}.`); }
  } else {
    const off = own.find(x => x.r?.answers?.overall === 0 || x.r?.answers?.overall === 2);
    if (off) {
      const up = off.r.answers.overall === 0, u = normSize(off.s), li = ALPHA.indexOf(u);
      const list = sizes.length ? sizes : ALPHA, at = list.findIndex(x => sameSize(x, u)), next = list[at + (up ? 1 : -1)];
      evid.push(`Your ${p.brand} ${off.i.name || off.i.category} in ${u} is ${up ? 'too tight' : 'too loose'}.`);
      if (!pick && at >= 0 && next && (li >= 0 || sizes.length)) { pick = next; points = 1; evid.push(`That suggests going ${up ? 'up' : 'down'} one size.`); }
    }
  }

  // C. Sizes that fit in other brands
  const other = base.filter(i => (i.size || i.sizeNum) && norm(i.brand) !== norm(p.brand));
  if (other.length) {
    const [s, n] = mode(other.map(i => normSize(i.size || i.sizeNum)));
    evid.push(`Your best-fitting ${inCat.length ? p.category.toLowerCase() : 'similar pieces'} are mostly size ${s} (${n} of ${other.length}).`);
    if (!pick && available(s)) { pick = s; points = 1; }
    else if (!pick) problems.push(`Your usual size, ${s}, isn’t offered.`);
  }

  // Cut against standing preferences, for this group only
  const cut = norm(p.fit);
  const proven = inCat.some(i => norm(i.fit) === cut);   // a cut you already wear well needs no warning
  if (group === 'top' && cut && !proven) {
    if (/slim|skinny/.test(cut) && (prefs.waist === 'Regular' || prefs.chest === 'Regular')) problems.push('A slim cut narrows the chest and waist, where you prefer a regular fit.');
    if (/slim|skinny/.test(cut) && /wide/i.test(prefs.shoulders || '')) problems.push('Slim cuts often have narrower shoulders. You like room there.');
    if (/relax|oversize|loose|boxy/.test(cut) && /tight/i.test(prefs.arms || '')) problems.push('Relaxed cuts usually have fuller sleeves. You like them tight on the arms.');
    if (/regular|classic/.test(cut) && /tight/i.test(prefs.arms || '')) problems.push('Sleeves on a regular cut may be looser than you like.');
  }
  if (inCat.length && cut) { const c = inCat.find(i => i.reference && i.fit); if (c && norm(c.fit) !== cut) problems.push(`Your reference is a ${c.fit.toLowerCase()}, and this is a ${p.fit.toLowerCase()}.`); }

  if (!rows.length) missing.push(p.chart?.kind === 'body' ? 'The size chart lists body measurements, not garment measurements, so it can’t be compared with your clothes.' : 'No garment measurements were found for this product.');
  if (!base.length) missing.push('You have no reference or well-rated pieces of this kind yet. Mark one as best-fitting to improve this.');
  else if (rows.length && !ref) missing.push('Your reference pieces have no confirmed measurements yet. Measuring one makes this much more accurate.');
  if (!base.some(i => i.reference) && base.length) missing.push('None of these pieces is marked as a best-fitting reference.');
  if (!p.material) missing.push('Fabric is unknown, so stretch and shrinkage can’t be judged.');
  if (!sizes.length) missing.push('The available sizes are unknown.');

  points = Math.max(0, Math.min(4, points));
  const confidence = !pick ? 'none' : points >= 4 ? 'high' : points >= 2 ? 'medium' : 'low';
  return { size: pick, confidence, evidence: evid, compare, problems: [...new Set(problems)], missing, refId: ref?.i.id || base[0]?.id || '', refIds: base.slice(0, 4).map(i => i.id) };
}
