import { html, useState, useEffect, useRef, plural, cx, arr } from '../lib.js';
import { useStore, all, put, upsertBrand, settings, saveSettings } from '../store.js';
import { catOf, groupOf, swatch, uniq } from '../model.js';
import { GROUP_SHAPE, ALPHA } from '../schema.js';
import { loadIndex, loadShelf, loadBrand, readQuery, find, photoUrl, GROUPED, BASICS, BASIC_COLORS, basic } from '../catalog.js';
import { ai, findProducts, aiSay } from '../ai.js';
import { Head, Seg, Icon, Garment, Modal, Busy, Note, Empty, act, toast, session, go } from '../ui.js';

const shape = p => p.shape || catOf(p).shape || GROUP_SHAPE[groupOf(p)], num = n => n.toLocaleString();
const POPULAR = ['Polo Ralph Lauren', 'Nike', 'adidas', 'Zara', 'H&M', "Levi's", 'Lacoste', 'Tommy Hilfiger', 'Calvin Klein', 'Gap', 'Banana Republic', 'Old Navy', 'BOSS', 'New Balance', 'The North Face', 'Under Armour', 'Carhartt', 'Vans', 'Converse', 'Columbia', 'PUMA', 'Clarks'];
// Words that say which kinds to look through when no brand is named.
const KIND = [[/t-?shirt|\btees?\b|henley|tank/, ['T-shirts']], [/polo/, ['Polo shirts']], [/hoodie/, ['Hoodies']], [/sweatshirt|crewneck/, ['Sweatshirts']], [/sweater|jumper|cardigan|knit/, ['Sweaters']], [/zip/, ['Zip-ups', 'Jackets']], [/dress shirt/, ['Dress shirts']], [/shirt|flannel|oxford|linen/, ['Button-down shirts', 'Dress shirts']], [/jacket|bomber|puffer|vest|fleece/, ['Jackets']], [/coat|parka|trench/, ['Coats']], [/blazer/, ['Blazers']], [/suit/, ['Suits']], [/jean|denim/, ['Jeans']], [/chino|khaki/, ['Chinos', 'Casual pants']], [/jogger|sweatpant/, ['Track pants']], [/pant|trouser|cargo/, ['Casual pants', 'Dress pants', 'Chinos', 'Track pants']], [/short/, ['Shorts']], [/swim|trunk/, ['Swimwear']], [/sneaker|trainer/, ['Sneakers', 'Sports shoes']], [/running/, ['Sports shoes']], [/loafer|moccasin/, ['Casual shoes']], [/oxford|derby|brogue/, ['Dress shoes']], [/boot/, ['Boots']], [/shoe/, ['Sneakers', 'Casual shoes', 'Dress shoes', 'Sports shoes']], [/sandal|slide|flip/, ['Sandals']], [/slipper/, ['Slippers']], [/\bhat|\bcap|beanie/, ['Hats']], [/belt/, ['Belts']], [/\bties?\b|necktie/, ['Ties']], [/watch/, ['Watches']], [/sunglass/, ['Sunglasses']], [/scar[fv]/, ['Scarves']], [/glove/, ['Gloves']], [/sock/, ['Socks']], [/\bbag|backpack|tote/, ['Bags']], [/wallet/, ['Wallets']]];
const kindsIn = q => { let l = [], rest = q.toLowerCase(); for (const [r, s] of KIND) if (r.test(rest)) { l.push(...s); if (/shirt|oxford/.test(rest) && s[0] !== 'Button-down shirts' && s[0] !== 'Dress shoes') rest = rest.replace(r, ''); } return [...new Set(l)]; };

function Photo({ p }) {
  const [bad, setBad] = useState(false); useEffect(() => setBad(false), [p.key]);
  return html`<div class="pic studio-pic">${p.photo && !bad ? html`<img class=${p.photo[0] === 'a' ? null : 'fill'} src=${photoUrl(p.photo)} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onError=${() => setBad(true)} />` : html`<div class="drawn"><${Garment} shape=${shape(p)} color=${swatch(p.color)} /></div>`}</div>`;
}
const Tile = ({ p, on, have, onPick }) => html`<button type="button" class=${cx('tile', on && 'on')} aria-pressed=${on} onClick=${onPick}><${Photo} p=${p} />${have && html`<span class="tag">In wardrobe</span>`}<i class="tick"><${Icon} n=${on ? 'check' : 'plus'} /></i><div class="cap">${p.brand && html`<b>${p.brand}</b>`}<span>${p.name}</span><small>${p.price ? `${p.color || ''} ${p.price}`.trim() : p.color}</small></div></button>`;

function Brands({ d, onPick, onClose }) {
  const [q, setQ] = useState(''), [n, setN] = useState(120), key = q.toLowerCase().replace(/[’']/g, ''), l = d.brands.filter(b => b.name.toLowerCase().replace(/[’']/g, '').includes(key)).sort((a, b) => (key ? b.count - a.count : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })));
  return html`<${Modal} wide title="All brands" onClose=${onClose}><div class="find brandfind"><${Icon} n="search" /><input id="brand-q" type="search" aria-label="Search brands" placeholder=${`Search ${num(d.brands.length)} brands`} value=${q} onInput=${e => { setQ(e.target.value); setN(120); }} /></div>
    ${l.length ? html`<div class="brandlist">${l.slice(0, n).map(b => html`<button key=${b.i} onClick=${() => onPick(b)}><span>${b.name}</span><small>${num(b.count)}</small></button>`)}</div>` : html`<p class="muted">No brand by that name. Add the piece from Basics and type its brand when you set sizes.</p>`}
    ${l.length > n && html`<div class="center"><button class="btn ghost" onClick=${() => setN(n + 300)}>Show more brands</button></div>`}<//>`;
}

export function Catalog() {
  useStore();
  const st = (session.cat ||= { tab: 'photos', shelf: 'T-shirts', q: '', brand: '', color: '', type: 'Crew-neck T-shirt', sel: [], ask: '', found: [] }), alive = useRef(true), [, tick] = useState(0), [d, setD] = useState(null), [err, setErr] = useState(''), [n, setN] = useState(48), [adding, setAdding] = useState(false), [can, setCan] = useState(undefined), [busy, setBusy] = useState(false), ctl = useRef(), end = useRef(), [list, setList] = useState(null), [loading, setLoading] = useState(''), [brands, setBrands] = useState(false), turn = useRef(0);
  const set = p => { Object.assign(st, p); if (['shelf', 'q', 'brand', 'color', 'tab'].some(k => k in p)) setN(48); alive.current && tick(x => x + 1); };
  const load = () => { setErr(''); loadIndex().then(x => alive.current && setD(x), e => alive.current && setErr(e?.message || 'The catalog didn’t load. Try again.')); };
  useEffect(() => { alive.current = true; load(); ai().then(a => alive.current && setCan(!!a?.web)); return () => { alive.current = false; ctl.current?.abort(); }; }, []);
  const said = d && st.q.trim() ? readQuery(d, st.q) : { rest: '' }, brand = d?.brands.find(b => b.name === st.brand) || said.brand, words = st.brand && said.brand?.name !== st.brand ? st.q : said.rest, want = brand ? 'b' + brand.i : st.q.trim() ? 'q' + (kindsIn(words).join() || 'all') : st.shelf || 'T-shirts';
  // Load only what is being looked at: one brand, one kind, or the kinds that a search names.
  useEffect(() => {
    if (!d) return; const me = ++turn.current, now = () => alive.current && me === turn.current; setErr('');
    const run = async () => {
      setLoading('Opening the catalog…');
      try {
        if (brand) { const l = await loadBrand(brand); if (now()) setList({ want, l }); }
        else if (want[0] === 'q') { const kinds = kindsIn(words), names = kinds.length ? kinds : d.names; let l = []; for (let k = 0; k < names.length; k += 6) { l = l.concat(...(await Promise.all(names.slice(k, k + 6).map(loadShelf)))); if (!now()) return; setList({ want, l }); setLoading(k + 6 < names.length ? 'Looking through more kinds…' : ''); } }
        else { const l = await loadShelf(want); if (now()) setList({ want, l }); }
      } catch (e) { if (now()) setErr(e?.message || 'The catalog didn’t load. Try again.'); }
      if (now()) setLoading('');
    };
    const t = setTimeout(run, want[0] === 'q' ? 350 : 0); return () => clearTimeout(t);
  }, [d, want]);
  const ready = list?.want === want, base = ready ? find(list.l, { q: words, shelf: brand ? st.kind : '' }) : [], res = st.color ? base.filter(p => p.color === st.color) : base, kindsOf = ready && brand ? [...list.l.reduce((m, p) => m.set(p.shelf, (m.get(p.shelf) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).map(x => x[0]) : [];
  useEffect(() => { if (!end.current) return; const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) setN(k => k + 48); }, { rootMargin: '900px' }); io.observe(end.current); return () => io.disconnect(); }, [n, res.length > n]);
  const owned = new Set(all('items').map(i => i.pickKey).filter(Boolean)), picked = new Set(st.sel.map(p => p.key)), toggle = p => set({ sel: picked.has(p.key) ? st.sel.filter(x => x.key !== p.key) : [...st.sel, p] });
  const tiles = l => html`<div class="grid catgrid">${l.map(p => html`<${Tile} key=${p.key} p=${p} on=${picked.has(p.key)} have=${owned.has(p.key)} onPick=${() => toggle(p)} />`)}</div>`;
  const search = async () => { if (!st.ask.trim()) return; setErr(''); setBusy(true); ctl.current = new AbortController(); try { const l = await findProducts(st.ask, ctl.current.signal); set({ found: l }); if (!l.length) setErr('Nothing certain was found. Try the brand and product name, such as “Uniqlo oxford shirt”.'); } catch (e) { if (e?.code !== 'cancelled') setErr(aiSay(e)); } alive.current && setBusy(false); };
  const choose = b => { setBrands(false); set({ brand: b?.name || '', q: '', kind: '', color: '' }); }, clear = () => set({ q: '', brand: '', color: '', kind: '', shelf: st.shelf || 'T-shirts' });
  const B = BASICS.find(b => b.name === st.type) || BASICS[0], group = GROUPED.find(([, l]) => l.includes(st.shelf)) || GROUPED[0], mine = d ? all('brands').map(b => d.brands.find(x => x.name.toLowerCase() === (b.name || '').toLowerCase())).filter(Boolean) : [], shown = d ? [...new Set([...mine.slice(0, 6), ...POPULAR.map(x => d.brands.find(b => b.name === x)).filter(Boolean)])].slice(0, 22) : [], colors = uniq(base, p => p.color);
  return html`<${Head} title="Catalog" sub=${d ? `${num(d.total)} pieces from ${num(d.brands.length)} brands. Tap what you own, or the closest match, and set all the sizes at the end.` : 'Tap what you own, or the closest match, and set all the sizes at the end.'}><a class="btn ghost" href="#add"><${Icon} n="camera" />Use my photos</a><//>
  <${Seg} label="Catalog" value=${st.tab} opts=${[['photos', 'Brands'], ['basics', 'Basics'], ...(can ? [['web', 'Any product']] : [])]} onChange=${tab => { setErr(''); set({ tab }); }} />
  <div class=${cx('catbody', st.sel.length && 'hastray')}>
  ${st.tab === 'photos' && (!d ? err ? html`<${Note} tone="warn">${err} <button class="link" onClick=${load}>Try again</button><//>` : html`<${Busy}>Opening the catalog…<//>` : html`
    <div class="tools"><div class="find bigfind"><${Icon} n="search" /><input id="cat-q" type="search" aria-label="Search the catalog" placeholder="Brand, product or both, like Levi’s 501" value=${st.q} onInput=${e => set({ q: e.target.value, kind: '', ...(e.target.value ? {} : { color: '' }) })} /></div></div>
    ${brand ? html`<div class="brandhead"><div><button class="link" onClick=${clear}><${Icon} n="back" />All brands</button><h2>${brand.name}</h2></div><p class="muted">${plural(brand.count, 'piece').replace(/^\d+/, num(brand.count))}</p></div>
      <nav class="cats scroll" aria-label="Kind of clothing"><button aria-pressed=${!st.kind} onClick=${() => set({ kind: '', color: '' })}>Everything</button>${kindsOf.map(s => html`<button key=${s} aria-pressed=${st.kind === s} onClick=${() => set({ kind: s, color: '' })}>${s}</button>`)}</nav>`
    : html`<div class="brandrow scroll" role="group" aria-label="Popular brands"><button class="all" onClick=${() => setBrands(true)}>All ${num(d.brands.length)} brands</button>${shown.map(b => html`<button key=${b.i} onClick=${() => choose(b)}>${b.name}</button>`)}</div>
      ${!st.q.trim() && html`<nav class="groups scroll" aria-label="Section">${GROUPED.map(([g, l]) => html`<button key=${g} aria-pressed=${g === group[0]} onClick=${() => set({ shelf: l[0], color: '' })}>${g}</button>`)}</nav><nav class="cats scroll" aria-label="Kind of clothing">${group[1].map(s => html`<button key=${s} aria-pressed=${st.shelf === s} onClick=${() => set({ shelf: s, color: '' })}>${s} <i>${num(d.shelves.get(s))}</i></button>`)}</nav>`}`}
    ${err ? html`<${Note} tone="warn">${err}<//>` : !ready ? html`<${Busy}>${loading || 'Opening the catalog…'}<//>` : html`
    <div class="catcount"><span class="muted">${st.q.trim() || st.color || st.kind ? `${num(res.length)} ${res.length === 1 ? 'match' : 'matches'}` : ''}</span>${colors.length > 1 && html`<div class="sel"><select aria-label="Color" value=${st.color} onChange=${e => set({ color: e.target.value })}><option value="">Any color</option>${colors.map(x => html`<option value=${x}>${x}</option>`)}</select></div>`}${(st.q || st.color) && html`<button class="link" onClick=${clear}>Clear search</button>`}</div>
    ${res.length ? tiles(res.slice(0, n)) : loading ? null : html`<${Empty} title="No match in the catalog" text="Basics has every common piece in 24 colors. Pick one and type the brand when you set sizes."><button class="btn" onClick=${() => set({ tab: 'basics' })}>Open Basics</button>${can && html`<button class="btn ghost" onClick=${() => set({ tab: 'web', ask: st.q })}>Search the web</button>`}<button class="btn ghost" onClick=${clear}>Clear search</button><//>`}
    ${loading && html`<${Busy}>${loading}<//>`}${res.length > n && html`<div class="center" ref=${end}><button class="btn ghost" onClick=${() => setN(n + 48)}>Show more</button></div>`}`}`)}
  ${st.tab === 'basics' && html`<p class="sub">For pieces where the brand doesn’t matter, or that you’ll photograph later.</p><div class="chips basics" role="group" aria-label="Kind">${BASICS.map(b => html`<button key=${b.name} aria-pressed=${B.name === b.name} onClick=${() => set({ type: b.name })}>${b.name}</button>`)}</div>${tiles(BASIC_COLORS.map(c => basic(B, c)))}`}
  ${st.tab === 'web' && html`<form class="websearch" onSubmit=${e => { e.preventDefault(); search(); }}><div class="find"><${Icon} n="search" /><input id="cat-web" type="search" aria-label="Brand and product" placeholder="e.g. Ralph Lauren slim oxford shirt" value=${st.ask} onInput=${e => set({ ask: e.target.value })} /></div><button class="btn" disabled=${busy || !can || !st.ask.trim()}>Search</button></form>
    <p class="fine">${'Claude searches the web and fills in real product details. Shop photos can’t be copied from the web, so these are drawn in their color until you add a photo. Only the words you type are searched.'}</p>
    ${busy && html`<${Busy} onStop=${() => ctl.current?.abort()}>Searching for products. This can take a minute…<//>`}${err && html`<${Note} tone="warn">${err}<//>`}${st.found.length > 0 && tiles(st.found)}`}
  </div>
  ${st.sel.length > 0 && html`<div class="tray" role="region" aria-label="Selected pieces"><b>${st.sel.length} selected</b><button class="link" onClick=${() => set({ sel: [] })}>Clear</button><button class="btn" onClick=${() => setAdding(true)}>Set sizes and add</button></div>`}
  ${brands && html`<${Brands} d=${d} onPick=${choose} onClose=${() => setBrands(false)} />`}
  ${adding && html`<${AddPicked} picks=${st.sel} onRemove=${p => { toggle(p); if (st.sel.length === 0) setAdding(false); }} onDone=${done => { set({ sel: st.sel.filter(p => !done.has(p.key)) }); }} onClose=${() => setAdding(false)} />`}`;
}

const KINDS = [['top', 'Tops', 'e.g. M'], ['bottom', 'Pants', 'e.g. 32×30'], ['outer', 'Jackets', 'e.g. M'], ['shoes', 'Shoes', 'e.g. 10']];
function AddPicked({ picks, onRemove, onDone, onClose }) {
  const [usual, setUsual] = useState(() => ({ ...settings().usual })), [own, setOwn] = useState({}), [busy, setBusy] = useState('');
  const kinds = KINDS.filter(([g]) => picks.some(p => groupOf(p) === g)), size = p => own[p.key]?.size ?? usual[groupOf(p)] ?? '', brand = p => own[p.key]?.brand ?? p.brand ?? '', up = (p, x) => setOwn(o => ({ ...o, [p.key]: { ...o[p.key], ...x } }));
  const save = async () => {
    const done = new Set();
    for (const [n, p] of picks.entries()) {
      setBusy(`Adding ${n + 1} of ${picks.length}…`); let photos = [];
      if (p.photo) photos = [{ id: 'cat:' + p.photo, thumb: 'cat:' + p.photo, kind: 'front', at: Date.now() }];
      const b = brand(p).trim(), s = size(p).trim(), numeric = /\d/.test(s) && groupOf(p) === 'bottom', tag = p.from === 'web' ? 'web' : 'catalog', rec = { name: p.name, brand: b, category: p.category, subcategory: p.subcategory, wornAs: p.wornAs, color: p.color, season: p.season, style: p.style, pattern: p.pattern, material: p.material, fit: p.fit, url: p.url, model: p.from === 'web' ? p.name : undefined };
      for (const k of Object.keys(rec)) if (!arr(rec[k]).length) delete rec[k];
      const src = p.from === 'basic' ? {} : Object.fromEntries(Object.keys(rec).filter(k => k !== 'wornAs' && !(k === 'brand' && b !== p.brand)).map(k => [k, tag]));
      if (s) rec[numeric ? 'sizeNum' : 'size'] = s;
      if (!(await act(put('items', { ...rec, src, photos, owned: true, pickKey: p.key, stock: p.from === 'catalog' || undefined })))) break
      done.add(p.key); if (b) await act(upsertBrand(b));
    }
    if (kinds.some(([g]) => usual[g])) await act(saveSettings({ usual }));
    setBusy(''); const all = done.size === picks.length; onDone(done);
    if (done.size) toast(`${plural(done.size, 'piece')} added to your wardrobe.`, { label: 'View', run: () => go('wardrobe') });
    if (all) onClose();
  };
  return html`<${Modal} wide title="Sizes and brands" onClose=${() => !busy && onClose()} foot=${html`<button class="btn" disabled=${!!busy } onClick=${save}>${busy || `Add ${plural(picks.length, 'piece')} to my wardrobe`}</button>`}>
    ${kinds.length > 0 && html`<h3>My usual sizes</h3><div class="usual">${kinds.map(([g, l, ph]) => html`<div class="field" key=${g}><label for=${'us-' + g}>${l}</label><input id=${'us-' + g} list=${g === 'top' || g === 'outer' ? 'sizes-l' : null} placeholder=${ph} value=${usual[g] || ''} onInput=${e => setUsual(u => ({ ...u, [g]: e.target.value }))} /></div>`)}</div><p class="muted">Filled in for every piece below. Change any that differ, or leave them blank.</p>`}
    <datalist id="sizes-l">${ALPHA.map(a => html`<option value=${a} />`)}</datalist>
    <div class="picked">${picks.map(p => html`<div key=${p.key}><${Photo} p=${p} /><div class="nm"><b>${p.name}</b><small>${p.color}</small></div><input id=${'pb-' + p.key} aria-label=${`Brand of ${p.name}`} placeholder="Brand" value=${brand(p)} onInput=${e => up(p, { brand: e.target.value })} />${groupOf(p) !== 'accessory' ? html`<input class="sz" id=${'ps-' + p.key} aria-label=${`Size of ${p.name}`} placeholder="Size" value=${size(p)} onInput=${e => up(p, { size: e.target.value })} />` : html`<span class="sz"></span>`}<button class="icon" aria-label=${`Remove ${p.name}`} disabled=${!!busy} onClick=${() => onRemove(p)}><${Icon} n="x" /></button></div>`)}</div><//>`;
}
