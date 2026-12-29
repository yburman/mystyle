// Derived views of the wardrobe: grouping, sizes, search and filters.
import { arr, norm } from './lib.js';
import { CATEGORIES, ALPHA, GROUP_SHAPE, COLORS } from './schema.js';
import { all, settings } from './store.js';

export const categories = () => [...CATEGORIES, ...settings().categories.map(c => ({ ...c, shape: GROUP_SHAPE[c.group], custom: true }))];
export const catOf = it => categories().find(c => c.name === it?.category) || { name: it?.category || 'Uncategorized', group: 'accessory', shape: 'tee' };
export const groupOf = it => it?.wornAs || catOf(it).group;
export const shapeOf = it => (it?.wornAs ? GROUP_SHAPE[it.wornAs] : catOf(it).shape);

export const owned = () => all('items').filter(i => !i.draft && !i.archived && i.owned !== false);
export const drafts = () => all('items').filter(i => i.draft).sort((a, b) => (a.created || 0) - (b.created || 0));
export const catalogued = () => all('items').filter(i => !i.draft);

export const titleOf = it => it?.name || [it?.brand, it?.model].filter(Boolean).join(' ') || [it?.color, it?.subcategory || catOf(it).name].filter(Boolean).join(' ') || 'Untitled item';
export const cover = it => it?.photos?.find(p => p.kind === 'front') || it?.photos?.find(p => p.kind !== 'label' && p.kind !== 'tape') || it?.photos?.[0];
export const sizeOf = it => it?.size || it?.sizeNum || '';
export const swatch = c => COLORS[c] || COLORS[Object.keys(COLORS).find(k => norm(c).includes(norm(k)))] || '#b9ab95';

const SYN = { '2XL': 'XXL', '3XL': 'XXXL', SMALL: 'S', MEDIUM: 'M', LARGE: 'L', 'X-SMALL': 'XS', 'X-LARGE': 'XL', 'EXTRA SMALL': 'XS', 'EXTRA LARGE': 'XL', 'XX-LARGE': 'XXL', '2XS': 'XXS' };
export const normSize = s => { const u = String(s || '').trim().toUpperCase(); return SYN[u] || u; };
export const sizeRank = s => { const u = normSize(s), i = ALPHA.indexOf(u); if (i >= 0) return i; const n = parseFloat(u); return isFinite(n) ? 100 + n : 9999; };
export const sameSize = (a, b) => !!a && normSize(a) === normSize(b);

export const uniq = (list, get) => [...new Set(list.flatMap(i => arr(get(i))).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));

// The six shelves counted on the dashboard.
export const SHELVES = { shirts: 'Shirts', knits: 'Knitwear and other tops', bottom: 'Pants and shorts', outer: 'Jackets and coats', shoes: 'Shoes', accessory: 'Accessories' };
export const shelfOf = i => (groupOf(i) !== 'top' ? groupOf(i) : /shirt/i.test(i.category || '') ? 'shirts' : 'knits');

export function search(items, f) {
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  const has = (v, want) => !want || arr(v).some(x => norm(x) === norm(want));
  const out = items.filter(i => {
    const hay = norm([i.name, i.brand, i.model, i.sku, i.category, i.subcategory, i.color, ...arr(i.colors2), i.size, i.sizeNum, ...arr(i.style), i.fit, i.material, i.pattern, ...arr(i.occasions)].join(' '));
    return words.every(w => hay.includes(w)) && has(i.category, f.category) && has(i.brand, f.brand) && has(i.fit, f.fit) && has(sizeOf(i), f.size)
      && has(i.season, f.season) && (has(i.color, f.color) || has(i.colors2, f.color)) && (!f.group || shelfOf(i) === f.group) && (!f.fav || i.favorite) && (!f.ref || i.reference);
  });
  const t = (a, b) => titleOf(a).localeCompare(titleOf(b)), s = (g) => (a, b) => (g(a) ? 0 : 1) - (g(b) ? 0 : 1) || String(g(a) || '').localeCompare(String(g(b) || '')) || t(a, b);
  const by = { recent: (a, b) => (b.created || 0) - (a.created || 0), oldest: (a, b) => (a.created || 0) - (b.created || 0), brand: s(i => i.brand), category: s(i => i.category),
    favorite: (a, b) => !!b.favorite - !!a.favorite || (b.created || 0) - (a.created || 0), name: t, price: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0),
    worn: (a, b) => (b.wears?.length || 0) - (a.wears?.length || 0) };
  return out.sort(by[f.sort] || by.recent);
}
