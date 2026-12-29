// The clothing catalog. Names and numbers come from small text files; every photo is shown from the shop's own address.
import { norm } from './lib.js';
import { COLORS } from './schema.js';

export const GROUPED = [
  ['Tops', ['T-shirts', 'Polo shirts', 'Button-down shirts', 'Dress shirts', 'Active tops']],
  ['Knitwear and hoodies', ['Sweaters', 'Sweatshirts', 'Hoodies', 'Zip-ups']],
  ['Pants and shorts', ['Jeans', 'Chinos', 'Dress pants', 'Casual pants', 'Track pants', 'Shorts', 'Swimwear']],
  ['Jackets and tailoring', ['Jackets', 'Coats', 'Blazers', 'Suits', 'Waistcoats']],
  ['Shoes', ['Sneakers', 'Sports shoes', 'Casual shoes', 'Dress shoes', 'Boots', 'Sandals', 'Slippers']],
  ['Accessories', ['Hats', 'Belts', 'Ties', 'Watches', 'Sunglasses', 'Scarves', 'Gloves', 'Bags', 'Wallets', 'Cufflinks']],
  ['Socks and sleepwear', ['Socks', 'Underwear', 'Sleepwear']],
];
// Kind in the catalog -> category, subcategory and how it is worn in the wardrobe.
export const SHELF = {
  Sweatshirts: ['Sweaters', 'Sweatshirt'], Waistcoats: ['Other', 'Waistcoat', 'top'], Suits: ['Blazers', 'Suit'], 'Casual pants': ['Chinos', 'Casual pants'], 'Track pants': ['Athletic clothing', 'Track pants', 'bottom'], Swimwear: ['Shorts', 'Swim shorts'], 'Active tops': ['Athletic clothing', 'Training top', 'top'],
  Socks: ['Accessories', 'Socks'], Underwear: ['Other', 'Underwear'], Sleepwear: ['Other', 'Sleepwear'],
};
for (const [g, l] of GROUPED) for (const s of l) SHELF[s] ||= g === 'Shoes' ? ['Shoes', s] : g === 'Accessories' ? ['Accessories', { Watches: 'Watch', Scarves: 'Scarf', Sunglasses: 'Sunglasses', Gloves: 'Gloves', Cufflinks: 'Cufflinks' }[s] || s.replace(/s$/, '')] : [s];
const DRAWN = { 'T-shirts': 'tee', 'Polo shirts': 'polo', 'Button-down shirts': 'shirt', 'Dress shirts': 'shirt', 'Active tops': 'tee', Sweaters: 'sweater', Sweatshirts: 'sweater', Hoodies: 'hoodie', 'Zip-ups': 'zip', Shorts: 'shorts', Swimwear: 'shorts', Underwear: 'shorts', Jackets: 'jacket', Coats: 'coat', Blazers: 'blazer', Suits: 'blazer', Waistcoats: 'jacket', Belts: 'belt' };
const shapeFor = (s, category) => DRAWN[s] || (category === 'Shoes' ? 'shoe' : GROUPED[2][1].includes(s) ? 'trousers' : undefined);

let index; const files = new Map();
const get = async (path, kind) => { let r; try { r = await fetch('lists/' + path); } catch { /* said below */ } if (!r?.ok) throw { code: 'catalog', message: 'The catalog didn’t load. Check your connection and try again.' }; return r[kind](); };
/** What there is: { total, shelves: Map(name -> count), brands: [{ i, name, count, file, shelves }] }. */
export function loadIndex() {
  return (index ||= get('index.json', 'json').then(d => ({ total: d.total, shelves: new Map(d.shelves), colors: d.colors, names: d.shelves.map(s => s[0]), brands: d.brands.map(([name, count, s, file], i) => ({ i, name, count, file, key: norm(name).normalize('NFKD').replace(/[^a-z0-9& ]/g, ''), shelves: s.filter((_, n) => n % 2 === 0).map(n => d.shelves[n][0]) })) }), e => { index = null; throw e; }));
}
const piece = (d, [name, b, c, photo, code, sh], shelf) => {
  shelf ||= d.names[sh]; const [category, subcategory, wornAs] = SHELF[shelf], brand = d.brands[b].name, color = d.colors[c - 1] || '';
  return { key: 'c' + (photo === 'x' ? `x${b}-${name}-${c}` : photo), shelf, brand, name, category, subcategory, wornAs, color, photo: photo === 'x' ? '' : photo, code, shape: shapeFor(shelf, category), season: [], style: [], from: 'catalog', hay: norm(`${brand} ${name} ${color} ${shelf}`).replace(/['’]/g, '') };
};
const rows = (path, make) => { if (!files.has(path)) files.set(path, get(path, 'text').then(t => t.split('\n').filter(Boolean).map(l => make(l.split('\t'))), e => { files.delete(path); throw e; })); return files.get(path); };
export const loadShelf = async shelf => { const d = await loadIndex(); return rows(shelf.toLowerCase().replaceAll(' ', '-') + '.txt', r => piece(d, r, shelf)); };
export const loadBrand = async b => { const d = await loadIndex(); return (await rows(`brand/${b.file}.txt`, r => piece(d, r))).filter(p => p.brand === b.name); };

// ---- photos ---------------------------------------------------------------
// The first letter says whose address it is. `big` asks for a larger copy where the shop offers one.
export function photoUrl(code, big) {
  const v = code.slice(1);
  switch (code[0]) {
    case 'a': return `https://m.media-amazon.com/images/I/${v}._AC_${big ? 'SL1000_' : ''}.jpg`;
    case 'f': return `https://cdn-images.farfetch-contents.com/${v.slice(0, 8).match(/../g).join('/')}/${v}_${big ? 1000 : 480}.jpg`;
    case 'n': return `https://static.nike.com/a/images/c_limit,w_${big ? 1000 : 480},f_auto/t_default/${v}`;
    case 'g': return `https://www.gap.com/webcontent/${v}`;
    case 'z': return `https://static.zara.net/photos/${v}`;
    case 'c': return `https://www.charlestyrwhitt.com/dw/image/v2/AAWJ_PRD/on/demandware.static/-/Sites-ctshirts-master/default/${v}?sw=${big ? 860 : 430}&sh=${big ? 1080 : 538}&sm=fit`;
    default: return '';
  }
}

// ---- search -----------------------------------------------------------------
const plain = s => norm(s).normalize('NFKD').replace(/[’'.®™]/g, '').replace(/[^a-z0-9& -]/g, '').replace(/\s+/g, ' ').trim();
const NICK = { 'ralph lauren': 'polo ralph lauren', rl: 'polo ralph lauren', polo: '', ck: 'calvin klein', 'north face': 'the north face', tnf: 'the north face', armani: 'emporio armani', 'hugo boss': 'boss', hm: 'h&m', 'h and m': 'h&m', tommy: 'tommy hilfiger', br: 'banana republic', 'doc martens': 'dr martens', nb: 'new balance' };
/** Split “levis 501 jeans” into the brand Levi's and the words “501 jeans”. */
export function readQuery(d, q) {
  const words = plain(q).split(' ').filter(Boolean); d.byName ||= new Map(d.brands.map(b => [plain(b.name), b]).reverse());
  for (let n = Math.min(4, words.length); n; n--) for (let at = 0; at + n <= words.length; at++) {
    const said = words.slice(at, at + n).join(' '), b = d.byName.get(NICK[said] ?? said) || (NICK[said] === undefined && said.length > 3 && !said.endsWith('s') && d.byName.get(said + 's'));
    if (b && b.count >= (at ? 100 : n > 1 ? 8 : 25) && !COMMON.has(said)) return { brand: b, rest: [...words.slice(0, at), ...words.slice(at + n)].join(' ') };
  }
  return { rest: words.join(' ') };
}
const COMMON = new Set(['jeans', 'shirt', 'slim', 'classic', 'jacket', 'black', 'blue', 'white', 'cotton', 'wool', 'the', 'life', 'original', 'premium', 'basic', 'basics', 'vintage', 'sport', 'golf', 'oxford', 'winter', 'summer', 'leather']);
const SAME = { gray: 'grey', tee: 't-shirt', tees: 't-shirt', tshirt: 't-shirt', tshirts: 't-shirt', trainers: 'sneaker', jumper: 'sweater', trousers: 'pant', cap: 'hat' };
export function find(list, { q, shelf, brand, color }) {
  const words = plain(q || '').split(' ').filter(Boolean).map(w => SAME[w] || w).map(w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  return list.filter(p => (!shelf || p.shelf === shelf) && (!brand || p.brand === brand) && (!color || p.color === color) && words.every(w => p.hay.includes(w)));
}

// Plain pieces with no brand or photo, drawn in the chosen color.
export const BASICS = [
  ['Crew-neck T-shirt', 'T-shirts', 'tee'], ['V-neck T-shirt', 'T-shirts', 'tee'], ['Long-sleeve T-shirt', 'T-shirts', 'sweater'], ['Henley', 'T-shirts', 'sweater'], ['Polo shirt', 'Polo shirts', 'polo'], ['Oxford shirt', 'Button-down shirts', 'shirt'], ['Linen shirt', 'Button-down shirts', 'shirt'], ['Flannel shirt', 'Button-down shirts', 'shirt'], ['Dress shirt', 'Dress shirts', 'shirt'],
  ['Crew-neck sweater', 'Sweaters', 'sweater'], ['V-neck sweater', 'Sweaters', 'sweater'], ['Sweatshirt', 'Sweaters', 'sweater'], ['Hoodie', 'Hoodies', 'hoodie'], ['Zip-up hoodie', 'Zip-ups', 'zip'], ['Quarter-zip', 'Zip-ups', 'zip'],
  ['Jeans', 'Jeans', 'trousers'], ['Chinos', 'Chinos', 'trousers'], ['Dress pants', 'Dress pants', 'trousers'], ['Sweatpants', 'Athletic clothing', 'trousers', 'bottom'], ['Shorts', 'Shorts', 'shorts'],
  ['Blazer', 'Blazers', 'blazer'], ['Bomber jacket', 'Jackets', 'jacket'], ['Denim jacket', 'Jackets', 'jacket'], ['Overcoat', 'Coats', 'coat'], ['Raincoat', 'Coats', 'coat'], ['Sneakers', 'Shoes', 'shoe'], ['Loafers', 'Shoes', 'shoe'], ['Dress shoes', 'Shoes', 'shoe'], ['Boots', 'Shoes', 'shoe'], ['Belt', 'Accessories', 'belt'],
].map(([name, category, shape, wornAs]) => ({ name, category, shape, wornAs }));
const FORMAL = new Set(['Dress shirt', 'Dress pants', 'Dress shoes']), SPORT = new Set(['Sweatpants']);
export const basic = (b, color) => ({ key: `b-${b.name}-${color}`, name: `${color} ${/^(V|T)-/.test(b.name) ? b.name : b.name[0].toLowerCase() + b.name.slice(1)}`, category: b.category, subcategory: b.name, wornAs: b.wornAs, color, shape: b.shape, pattern: 'Solid', style: FORMAL.has(b.name) ? ['Formal'] : SPORT.has(b.name) ? ['Athletic'] : [], season: [], from: 'basic' });
export const BASIC_COLORS = ['White', 'Black', 'Navy', 'Grey', 'Charcoal', 'Light grey', 'Ivory', 'Beige', 'Khaki', 'Tan', 'Camel', 'Brown', 'Olive', 'Green', 'Light blue', 'Blue', 'Denim', 'Burgundy', 'Red', 'Pink', 'Orange', 'Yellow', 'Teal', 'Purple'].filter(c => COLORS[c]);
