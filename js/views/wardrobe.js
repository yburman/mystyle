import { html, useState, useMemo, plural, cx, fmtDay } from '../lib.js';
import { useStore, patch } from '../store.js';
import { catalogued, categories, search, uniq, sizeOf, sizeRank, titleOf, drafts, SHELVES } from '../model.js';
import { SEASONS } from '../schema.js';
import { Card, Head, Empty, Icon, ItemPhoto, act, session, go, Color, Modal } from '../ui.js';

const SORT = { recent: 'Recently added', oldest: 'Oldest first', brand: 'Brand', category: 'Category', favorite: 'Favorites first', name: 'Name', worn: 'Most worn', price: 'Price' };
export function Wardrobe() {
  useStore();
  const [f, setF] = useState(session.wardrobe), [n, setN] = useState(60), [sheet, setSheet] = useState(false);
  const set = p => { const x = { ...f, ...p }; session.wardrobe = x; setF(x); setN(60); };
  const everything = catalogued(), pool = everything.filter(i => (f.shelf === 'archive' ? i.archived || i.owned === false : !i.archived && i.owned !== false));
  const list = search(pool, f), counts = {}; pool.forEach(i => (counts[i.category] = (counts[i.category] || 0) + 1));
  const waiting = drafts().length, active = ['brand', 'fit', 'size', 'season', 'color'].filter(k => f[k]).length + !!f.fav + !!f.ref + !!f.group;
  const sel = (k, l, o) => html`<div class="field"><label for=${'w-' + k}>${l}</label><div class="sel"><select id=${'w-' + k} value=${f[k] || ''} onChange=${e => set({ [k]: e.target.value })}><option value="">Any</option>${o.map(x => html`<option value=${x}>${x}</option>`)}</select></div></div>`;
  const filters = html`${sel('brand', 'Brand', uniq(pool, i => i.brand))}${sel('size', 'Size', uniq(pool, sizeOf).sort((a, b) => sizeRank(a) - sizeRank(b)))}${sel('fit', 'Fit', uniq(pool, i => i.fit))}${sel('season', 'Season', SEASONS)}${sel('color', 'Color', uniq(pool, i => [i.color, ...(i.colors2 || [])]))}
    <div class="field"><label for="w-shelf">Show</label><div class="sel"><select id="w-shelf" value=${f.shelf || ''} onChange=${e => set({ shelf: e.target.value })}><option value="">Clothes I own</option><option value="archive">Archive and past items</option></select></div></div>`;
  const clear = () => set({ q: '', brand: '', fit: '', size: '', season: '', color: '', category: '', group: '', fav: false, ref: false });
  return html`<${Head} title="My Wardrobe" sub=${everything.length ? `${plural(pool.length, 'piece')}${f.shelf ? ' in the archive' : ''}` : ''}><a class="btn ghost" href="#catalog"><${Icon} n="grid" />Browse catalog</a><a class="btn" href="#add"><${Icon} n="plus" />Add clothes</a><//>
  ${waiting > 0 && html`<a class="banner" href="#add"><span><b>${plural(waiting, 'garment')}</b> waiting for your review</span><${Icon} n="next" /></a>`}
  ${!everything.length ? html`<${Empty} shape="shirt" title="Start with one photo" text="Photograph a garment front-on in good light. Add the label too, and brand and size can be read for you."><a class="btn" href="#add">Add your first piece</a><a class="btn ghost" href="#catalog">Pick from the catalog</a><//>` : html`
  <nav class="cats scroll" aria-label="Categories"><button aria-pressed=${!f.category} onClick=${() => set({ category: '' })}>All <i>${pool.length}</i></button>${categories().filter(c => counts[c.name]).map(c => html`<button aria-pressed=${f.category === c.name} onClick=${() => set({ category: c.name })}>${c.name} <i>${counts[c.name]}</i></button>`)}</nav>
  <div class="tools"><div class="find"><${Icon} n="search" /><input id="w-q" type="search" aria-label="Search" placeholder="Brand, color, size, style…" value=${f.q} onInput=${e => set({ q: e.target.value })} /></div>
    <button class=${cx('btn ghost onlysmall', active && 'has')} onClick=${() => setSheet(true)}><${Icon} n="filter" />Filters${active ? ` (${active})` : ''}</button>
    <div class="sel sort"><select aria-label="Sort by" value=${f.sort} onChange=${e => set({ sort: e.target.value })}>${Object.entries(SORT).map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select></div>
    <div class="toggle" role="group" aria-label="Layout">${[['grid', 'Image grid'], ['list', 'Compact list']].map(([v, l]) => html`<button aria-label=${l} title=${l} aria-pressed=${f.view === v} onClick=${() => set({ view: v })}><${Icon} n=${v} /></button>`)}</div></div>
  <div class="filters notsmall">${filters}</div>
  <div class="quick"><button class="pill" aria-pressed=${!!f.fav} onClick=${() => set({ fav: !f.fav })}><${Icon} n="heart" />Favorites</button><button class="pill" aria-pressed=${!!f.ref} onClick=${() => set({ ref: !f.ref })}><${Icon} n="ruler" />Best-fitting</button>${f.group && html`<button class="pill" aria-pressed="true" onClick=${() => set({ group: '' })}>${SHELVES[f.group]}<${Icon} n="x" /></button>`}${(active || f.q || f.category) && html`<button class="link" onClick=${clear}>Clear all</button><span class="muted">${plural(list.length, 'result')}</span>`}</div>
  ${!list.length ? html`<${Empty} title=${f.shelf ? 'Nothing here' : 'No matches'} text=${f.shelf && !pool.length ? 'Items you archive or no longer own are kept here.' : 'Try fewer filters or a different word.'}><button class="btn ghost" onClick=${clear}>Clear filters</button><//>` : f.view === 'grid'
    ? html`<div class="grid">${list.slice(0, n).map((i, x) => html`<${Card} key=${i.id} item=${i} eager=${x < 6} onFav=${() => act(patch('items', i.id, { favorite: !i.favorite }))} />`)}</div>`
    : html`<div class="list">${list.slice(0, n).map(i => html`<a class="li" key=${i.id} href=${'#item-' + i.id}><div class="pic"><${ItemPhoto} item=${i} /></div><div class="t"><b>${titleOf(i)}</b><small>${i.brand || 'Brand not set'}</small></div><span class="c">${i.category}</span><span class="c"><${Color} c=${i.color} />${i.color || ''}</span><span class="s">${sizeOf(i) || '–'}</span><span class="c">${i.fit || ''}</span><span class="c">${fmtDay(i.created)}</span>${i.favorite ? html`<${Icon} n="heart" fill />` : html`<i></i>`}</a>`)}</div>`}
  ${list.length > n && html`<div class="center"><button class="btn ghost" onClick=${() => setN(n + 60)}>Show more</button></div>`}
  ${sheet && html`<${Modal} title="Filters" onClose=${() => setSheet(false)} foot=${html`<button class="btn ghost" onClick=${clear}>Clear</button><button class="btn" onClick=${() => setSheet(false)}>Show ${plural(list.length, 'piece')}</button>`}><div class="fields">${filters}</div><//>`}`}`;
}
