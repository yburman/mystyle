// Outfit matching without AI: used when Claude is unavailable, and for quick shuffles.
import { arr } from './lib.js';
import { groupOf } from './model.js';

const NEUTRAL = new Set(['White', 'Ivory', 'Cream', 'Beige', 'Tan', 'Khaki', 'Camel', 'Brown', 'Navy', 'Light grey', 'Grey', 'Charcoal', 'Black', 'Denim']);
const WANT = { Everyday: ['Casual', 'Smart casual'], 'Going out': ['Smart casual', 'Streetwear', 'Casual'], Dates: ['Smart casual', 'Business'], Shabbat: ['Formal', 'Business', 'Smart casual'],
  'Formal events': ['Formal', 'Business'], Work: ['Business', 'Smart casual'], Travel: ['Casual', 'Lounge', 'Smart casual'], Vacations: ['Casual'], 'Athletic activities': ['Athletic'] };
const FEEL = { Hot: 'Summer', Warm: 'Summer', Mild: 'Spring', Cool: 'Autumn', Cold: 'Winter', Rainy: 'Autumn' };

export function suits(i, occasion, weather) {
  let s = (i.favorite ? 1 : 0) + (i.reference ? 1 : 0) + ((i._score || 3) - 3) * 0.6;
  if (arr(i.occasions).includes(occasion)) s += 3;
  const st = arr(i.style), w = WANT[occasion] || [];
  if (st.length) s += st.some(x => w.includes(x)) ? 2 - 0.5 * Math.min(...st.map(x => w.indexOf(x)).filter(x => x >= 0)) : -3;
  const sea = arr(i.season);
  if (weather && sea.length && !sea.includes('All-season')) s += sea.includes(FEEL[weather]) ? 1.5 : -2.5;
  if (weather === 'Hot' && groupOf(i) === 'bottom') s += /shorts/i.test(i.category) ? 1 : 0;
  if (weather === 'Cold' && /shorts/i.test(i.category)) s -= 6;
  return s;
}
export function harmony(a, b) {
  if (!a.color || !b.color) return 0;
  const na = NEUTRAL.has(a.color), nb = NEUTRAL.has(b.color), pat = x => x.pattern && x.pattern !== 'Solid' && x.pattern !== 'Textured';
  return (a.color === b.color ? (na ? -0.5 : -1.5) : na || nb ? 1.2 : -1) + (pat(a) && pat(b) ? -1.5 : 0);
}
export function quickOutfits(items, occasion, weather, avoid = [], rnd = Math.random) {
  const g = k => items.filter(i => groupOf(i) === k).map(i => ({ i, s: suits(i, occasion, weather) + rnd() * 1.2 })).sort((a, b) => b.s - a.s).slice(0, 8);
  const tops = g('top'), bottoms = g('bottom'), shoes = g('shoes'), outer = g('outer'), out = [];
  const layer = ['Cool', 'Cold', 'Rainy'].includes(weather) || occasion === 'Formal events';
  for (const t of tops) for (const b of bottoms) {
    const sh = shoes.map(x => ({ ...x, s: x.s + harmony(x.i, b.i) })).sort((a, b) => b.s - a.s)[0];
    const ou = (layer ? outer : []).map(x => ({ ...x, s: x.s + harmony(x.i, t.i) })).sort((a, b) => b.s - a.s)[0];
    const ids = [ou?.i.id, t.i.id, b.i.id, sh?.i.id].filter(Boolean);
    out.push({ s: t.s + b.s + harmony(t.i, b.i) * 1.5 + (sh?.s || 0), name: `${t.i.color || t.i.category} and ${(b.i.color || b.i.category || '').toLowerCase()}`, items: ids, t: t.i, b: b.i,
      why: `${t.i.color && b.i.color ? `${t.i.color} over ${b.i.color.toLowerCase()} keeps the palette easy` : 'Chosen from your best-rated pieces'}${arr(t.i.occasions).includes(occasion) ? `, and you marked the top for ${occasion.toLowerCase()}` : ''}.`, by: 'Quick match' });
  }
  const old = new Set(avoid.map(a => [...a].sort().join())), used = {}, pick = [];
  for (const o of out.sort((a, b) => b.s - a.s)) {
    if (old.has([...o.items].sort().join()) || (used[o.t.id] || 0) + (used[o.b.id] || 0) > 1) continue;
    used[o.t.id] = (used[o.t.id] || 0) + 1; used[o.b.id] = (used[o.b.id] || 0) + 1;
    const { s, t, b, ...rest } = o; pick.push(rest); if (pick.length === 4) break;
  }
  return pick;
}
