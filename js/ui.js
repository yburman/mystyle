// Shared interface pieces.
import { html, useState, useEffect, useRef, useMemo, cx, clone, arr } from './lib.js';
import { blobUrl, say, all } from './store.js';
import { cover, shapeOf, swatch, titleOf, categories, uniq, groupOf } from './model.js';
import { COLORS } from './schema.js';

// ---- session: survives a new version of the page loading underneath -------
export const session = { drafts: {}, wardrobe: { q: '', sort: 'recent', view: 'grid' } };
export function useDraft(key, init) {
  const [v, set] = useState(() => session.drafts[key] ?? clone(typeof init === 'function' ? init() : init));
  const put = x => set(p => { const n = typeof x === 'function' ? x(p) : x; session.drafts[key] = n; return n; });
  return [v, put, () => { delete session.drafts[key]; }];
}
export const go = h => { location.hash = h; };

// ---- toasts and actions ----------------------------------------------------
let toasts = [], tset = () => {};
export function toast(text, action) { const t = { id: Math.random(), text, action }; toasts = [...toasts.filter(x => x.action).slice(-1), t]; tset(toasts); setTimeout(() => { toasts = toasts.filter(x => x !== t); tset(toasts); }, action ? 8000 : 4200); }
export function Toasts() {
  const [l, s] = useState([]); useEffect(() => { tset = s; }, []);
  return html`<div class="toasts" role="status">${l.map(t => html`<div class="toast" key=${t.id}>${t.text}${t.action && html`<button onClick=${() => { t.action.run(); toasts = toasts.filter(x => x !== t); tset(toasts); }}>${t.action.label}</button>`}</div>`)}</div>`;
}
// Run a write; report a failure in plain words. Resolves true or false.
export const act = (p, ok) => Promise.resolve(p).then(() => { if (ok) toast(ok); return true; }, e => { console.warn('save failed', e?.code); toast(e?.message && ['undecodable', 'no_assets'].includes(e.code) ? e.message : say(e?.code)); return false; });

// ---- icons -------------------------------------------------------------------
const I = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', hanger: 'M12 9V8a2.2 2.2 0 1 0-2.2-2.2M12 9l9 6.6c.9.7.4 2.4-.8 2.4H3.800c-1.2 0-1.7-1.7-.8-2.400z', ruler: 'M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2',
  outfit: 'M8 4 4 6v5h3v9h10v-9h3V6l-4-2c-1 2-7 2-8 0z', bag: 'M5 8h14l1 12H4zM9 8V7a3 3 0 0 1 6 0v1', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', face: 'M12 3a8 9 0 1 0 0 18 8 9 0 0 0 0-18zM9 10v.5M15 10v.5M9 15c2 1.5 4 1.5 6 0',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', plus: 'M12 5v14M5 12h14', heart: 'M12 20C5 15 3.5 11.5 3.5 8.800A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8.5 1.800C20.5 11.5 19 15 12 20z', star: 'm12 4 2.5 5.2 5.5.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.5-.8z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list: 'M4 6h16M4 12h16M4 18h16', x: 'M6 6l12 12M18 6 6 18', back: 'M14 5l-7 7 7 7', next: 'M10 5l7 7-7 7',
  camera: 'M4 8h4l1.5-2.500h5L16 8h4v11H4zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', spark: 'M12 3c.8 5 3 8 8 9-5 1-7.2 4-8 9-.8-5-3-8-8-9 5-1 7.2-4 8-9z', edit: 'M4 20l1-4L16 5l3 3L8 19z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', archive: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  swap: 'M5 9h13l-3-4M19 15H6l3 4', check: 'M5 12.5 10 17 19 7', filter: 'M4 6h16M7 12h10M10 18h4', more: 'M5 12h.01M12 12h.01M19 12h.01', link: 'M9 15l6-6M8 11l-2 2a3.5 3.5 0 0 0 5 5l2-2M16 13l2-2a3.5 3.5 0 0 0-5-5l-2 2', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2',
};
export const Icon = ({ n, fill }) => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill=${fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width=${n === 'more' ? 3 : 1.5} stroke-linecap="round" stroke-linejoin="round"><path d=${I[n]} /></svg>`;

// ---- garment drawings, tinted with the item's own color -----------------------
const SHORT = 'M70 26C82 40 118 40 130 26L168 44 192 92 162 108 153 90V212Q100 219 47 212V90L38 108 8 92 32 44Z';
const LONG = 'M72 24C84 36 116 36 128 24L160 38Q173 46 177 74L192 190 165 195 152 106V212Q100 219 48 212V106L35 195 8 190 23 74Q27 46 40 38Z';
const COAT = 'M72 14C84 24 116 24 128 14L160 28Q173 36 177 64L192 176 165 181 154 98 160 230Q100 236 40 230L46 98 35 181 8 176 23 64Q27 36 40 28Z';
const SHAPES = {
  tee: [SHORT, 'M66 28C80 47 120 47 134 28'], polo: [SHORT, 'M70 26 84 52 100 40 116 52 130 26M100 40V78M100 52h.1M100 64h.1'],
  shirt: [LONG, 'M72 24 84 50 100 36 116 50 128 24M100 36V215M116 78h22v24h-22zM17 172l27-4M156 168l27 4'],
  sweater: [LONG, 'M68 26C82 46 118 46 132 26M48 200Q100 208 152 200M10 178l27-4M163 174l27 4'],
  hoodie: [LONG, 'M70 26C58 50 78 66 100 68 122 66 142 50 130 26M92 67v28M108 67v28M66 150h68l10 38H56zM48 202Q100 209 152 202'],
  zip: [LONG, 'M72 24C80 48 120 48 128 24M100 42V215M62 150l-6 34M138 150l6 34M48 202Q100 209 152 202'],
  jacket: [LONG, 'M72 24 82 52 100 40 118 52 128 24M100 40V215M60 92h26v22H60zM114 92h26v22h-26zM48 198Q100 206 152 198'],
  blazer: [LONG, 'M72 24 66 62 80 70 100 128 120 70 134 62 128 24M100 128V216M58 156h28M114 156h28M112 92h18M100 142h.1M100 162h.1'],
  coat: [COAT, 'M72 14 64 54 80 62 100 112 120 62 136 54 128 14M100 112V233M56 150l24 6M144 150l-24 6M90 126h.1M90 156h.1M90 186h.1'],
  trousers: ['M56 16H144L158 224H112L100 82 88 224H42Z', 'M55 32H145M100 32V82M66 32C66 48 60 54 52 56M134 32C134 48 140 54 148 56'],
  shorts: ['M52 50H148L166 160H108L100 118 92 160H34Z', 'M50 67H150M100 67V118M62 67C62 82 56 88 47 90M138 67C138 82 144 88 153 90'],
  shoe: ['M20 104C38 114 62 112 74 98L122 134C142 146 178 144 184 162 186 172 184 178 178 178H22C14 178 14 132 20 104Z', 'M16 164H184M84 108l-12 12M98 118l-12 12M112 128l-12 12M150 144c-6 6-8 12-8 20'],
  belt: ['M100 48A66 66 0 1 0 100.1 48ZM100 70A44 44 0 1 1 99.9 70Z', 'M86 40h28v38H86zM100 48v22M100 59h10'],
};
const dark = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 105; };
export function Garment({ shape = 'tee', color = '#d6c3a0', ghost }) {
  const [body, lines] = SHAPES[shape] || SHAPES.tee, ink = ghost ? '#a8977d' : dark(color) ? 'rgba(255,250,238,.42)' : 'rgba(60,45,30,.42)';
  const id = useMemo(() => 'g' + Math.random().toString(36).slice(2), []);
  return html`<svg class="garment" viewBox="0 0 200 240" aria-hidden="true">
    <path d=${body} fill=${ghost ? 'none' : color} fill-rule="evenodd" stroke=${ghost ? '#b7a78e' : 'rgba(60,45,30,.28)'} stroke-width=${ghost ? 1.5 : 1.2} stroke-dasharray=${ghost ? '5 5' : null} stroke-linejoin="round" />
    ${!ghost && html`<defs><clipPath id=${id}><path d=${body} clip-rule="evenodd" /></clipPath></defs><path clip-path=${`url(#${id})`} d="M128 0H200V240H112C140 170 142 80 128 0Z" fill="#2e2a26" opacity=".09" />`}
    <path d=${lines} fill="none" stroke=${ink} stroke-width=${shape === 'polo' || shape === 'blazer' || shape === 'coat' ? 1.9 : 1.5} stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

// ---- photos ------------------------------------------------------------------
export function Img({ id, alt = '', fallback, eager, big }) {
  const [bad, setBad] = useState(false); useEffect(() => setBad(false), [id]);
  if (!id || bad) return fallback || html`<div class="noimg">Photo unavailable</div>`;
  return html`<img src=${blobUrl(id, big)} referrerpolicy="no-referrer" class=${id.startsWith('cat:') ? 'shop' : null} alt=${alt} loading=${eager ? 'eager' : 'lazy'} decoding="async" onError=${() => setBad(true)} />`;
}
export function ItemPhoto({ item, full, eager }) {
  const c = cover(item), draw = html`<div class="drawn"><${Garment} shape=${shapeOf(item)} color=${swatch(item?.color)} /></div>`;
  return c ? html`<${Img} id=${full ? c.id : c.thumb || c.id} alt=${titleOf(item)} fallback=${draw} eager=${eager} big=${full} />` : draw;
}
export function Files({ onPick, multiple, children, class: k = 'btn', disabled }) {
  const ref = useRef();
  return html`<button type="button" class=${k} disabled=${disabled} onClick=${() => ref.current.click()}>${children}</button><input ref=${ref} type="file" accept="image/*" multiple=${multiple} hidden aria-hidden="true" tabindex="-1" onChange=${e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onPick(f); }} />`;
}
export function Drop({ onPick, children, class: k }) {
  const [on, set] = useState(false);
  return html`<div class=${cx('drop', k, on && 'over')} onDragOver=${e => { e.preventDefault(); set(true); }} onDragLeave=${() => set(false)} onDrop=${e => { e.preventDefault(); set(false); const f = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); f.length ? onPick(f) : toast('Drop image files here.'); }}>${children}</div>`;
}

// ---- layout pieces -------------------------------------------------------------
export const Head = ({ title, sub, children }) => html`<header class="head"><div><h1>${title}</h1>${sub && html`<p>${sub}</p>`}</div><div class="acts">${children}</div></header>`;
export const Sec = ({ title, sub, more, children, class: k }) => html`<section class=${cx('sec', k)}><div class="sechead"><h2>${title}</h2>${more}</div>${sub && html`<p class="sub">${sub}</p>`}${children}</section>`;
export const Empty = ({ shape = 'tee', title, text, children }) => html`<div class="empty"><${Garment} shape=${shape} ghost /><div><h3>${title}</h3><p>${text}</p><div class="row">${children}</div></div></div>`;
export const Note = ({ children, tone }) => html`<p class=${cx('note', tone)}>${children}</p>`;
export const Busy = ({ children, onStop }) => html`<div class="busy" role="status"><span class="spin"></span><span>${children}</span>${onStop && html`<button class="link" onClick=${onStop}>Stop</button>`}</div>`;

export function Modal({ title, onClose, children, wide, foot }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); document.documentElement.classList.add('locked'); return () => { if (document.querySelectorAll('dialog[open]').length < 2) document.documentElement.classList.remove('locked'); }; }, []);
  return html`<dialog ref=${ref} class=${wide ? 'wide' : ''} aria-label=${title} onCancel=${e => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }} onClick=${e => { if (e.target === ref.current) onClose(); }}><div class="mbox"><div class="mhead"><h2>${title}</h2><button class="icon" aria-label="Close" onClick=${onClose}><${Icon} n="x" /></button></div><div class="mbody">${children}</div>${foot && html`<div class="mfoot">${foot}</div>`}</div></dialog>`;
}
export function Confirm({ title, text, yes, onYes, onClose }) {
  const [b, set] = useState(false);
  return html`<${Modal} title=${title} onClose=${onClose} foot=${html`<button class="btn ghost" onClick=${onClose}>Cancel</button><button class="btn danger" disabled=${b} onClick=${async () => { set(true); await onYes(); onClose(); }}>${b ? 'Working…' : yes}</button>`}><p>${text}</p><//>`;
}
export function Lightbox({ photos, at = 0, onClose }) {
  const [i, set] = useState(at), n = photos.length;
  useEffect(() => { const k = e => { if (e.key === 'ArrowRight') set(i => (i + 1) % n); if (e.key === 'ArrowLeft') set(i => (i + n - 1) % n); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<${Modal} wide title=${`Photo ${i + 1} of ${n}`} onClose=${onClose}><div class="light"><${Img} id=${photos[i].id} eager alt="" />${n > 1 && html`<button class="icon prev" aria-label="Previous photo" onClick=${() => set((i + n - 1) % n)}><${Icon} n="back" /></button><button class="icon nxt" aria-label="Next photo" onClick=${() => set((i + 1) % n)}><${Icon} n="next" /></button>`}</div><//>`;
}

// ---- inputs ----------------------------------------------------------------------
export const Seg = ({ value, opts, onChange, label, clear }) => html`<div class="seg" role="group" aria-label=${label}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return html`<button type="button" aria-pressed=${value === v} onClick=${() => onChange(clear && value === v ? null : v)}>${l}</button>`; })}</div>`;
export const Stars = ({ value = 0, onChange, label = 'Rating' }) => html`<div class=${cx('stars', !onChange && 'ro')} role="group" aria-label=${`${label}: ${value || 'not rated'}`}>${[1, 2, 3, 4, 5].map(n => onChange
  ? html`<button type="button" aria-label=${`${n} of 5`} aria-pressed=${n === value} onClick=${() => onChange(n === value ? 0 : n)}><${Icon} n="star" fill=${n <= value} /></button>` : html`<span><${Icon} n="star" fill=${n <= Math.round(value)} /></span>`)}</div>`;
export const Chips = ({ value, opts, onChange, label }) => { const v = arr(value); return html`<div class="chips" role="group" aria-label=${label}>${opts.map(o => html`<button type="button" aria-pressed=${v.includes(o)} onClick=${() => onChange(v.includes(o) ? v.filter(x => x !== o) : [...v, o])}>${o}</button>`)}</div>`; };
export const Color = ({ c }) => (c ? html`<i class="dot" style=${{ background: swatch(c) }}></i>` : null);

export const SRC = { ai: 'AI estimate', label: 'Read from label', web: 'From the web', catalog: 'From catalog' };
export function Field({ f, value, onChange, src, id, item }) {
  const list = f.from === 'brands' ? uniq([...all('brands').map(b => ({ v: b.name })), ...all('items').map(i => ({ v: i.brand }))], i => i.v) : f.from === 'retailers' ? uniq(all('items'), i => i.retailer) : f.opts;
  const p = { id, name: f.k, value: value ?? '', placeholder: f.ph || '' }, on = e => onChange(e.target.value);
  let el;
  if (f.type === 'area') el = html`<textarea ...${p} rows="3" onInput=${on}></textarea>`;
  else if (f.type === 'select' || f.type === 'category' || f.type === 'color') {
    const o = f.type === 'category' ? categories().map(c => c.name) : f.type === 'color' ? Object.keys(COLORS) : f.opts;
    el = html`<div class="sel">${f.type === 'color' && html`<${Color} c=${value} />`}<select id=${id} name=${f.k} value=${value ?? ''} onChange=${on}><option value="">Not set</option>${value && !o.includes(value) && html`<option value=${value}>${value}</option>`}${o.map(x => html`<option value=${x}>${x}</option>`)}</select></div>`;
  } else if (f.type === 'multi' && f.opts.length > 12) el = html`<div>${arr(value).length > 0 && html`<div class="chips">${arr(value).map(o => html`<button type="button" aria-pressed="true" aria-label=${`Remove ${o}`} onClick=${() => onChange(arr(value).filter(x => x !== o))}><${Color} c=${o} />${o}<${Icon} n="x" /></button>`)}</div>`}<div class="sel addsel"><select id=${id} aria-label=${`Add to ${f.label.toLowerCase()}`} value="" onChange=${e => { const x = e.target.value; e.target.value = ''; if (x) onChange([...arr(value), x]); }}><option value="">Add a color</option>${f.opts.filter(o => !arr(value).includes(o)).map(o => html`<option value=${o}>${o}</option>`)}</select></div></div>`;
  else if (f.type === 'multi') el = html`<${Chips} label=${f.label} value=${value} opts=${f.opts} onChange=${onChange} />`;
  else if (f.type === 'combo') el = html`<input ...${p} list=${id + '-l'} autocomplete="off" onInput=${on} /><datalist id=${id + '-l'}>${arr(list).map(x => html`<option value=${x} />`)}</datalist>`;
  else el = html`<input ...${p} type=${f.type === 'number' ? 'text' : f.type} inputmode=${f.type === 'number' ? 'decimal' : null} onInput=${f.type === 'number' ? e => onChange(e.target.value.replace(/[^\d.]/g, '')) : on} />`;
  return html`<div class=${cx('field', (f.wide || f.type === 'multi') && 'wide', src && 'guess')}><label for=${f.type === 'multi' ? null : id}>${f.label}${src && html`<em class=${src}>${SRC[src]}</em>`}</label>${el}</div>`;
}
export const Text = ({ label, value, onChange, id, type = 'text', wide, ph, area, opts, hint }) => html`<div class=${cx('field', wide && 'wide')}><label for=${id}>${label}</label>${opts ? html`<div class="sel"><select id=${id} value=${value ?? ''} onChange=${e => onChange(e.target.value)}><option value="">Not set</option>${opts.map(o => html`<option value=${o}>${o}</option>`)}</select></div>`
  : area ? html`<textarea id=${id} rows="3" placeholder=${ph || ''} value=${value ?? ''} onInput=${e => onChange(e.target.value)}></textarea>` : html`<input id=${id} type=${type} placeholder=${ph || ''} value=${value ?? ''} onInput=${e => onChange(e.target.value)} />`}${hint && html`<small>${hint}</small>`}</div>`;

// ---- cards -------------------------------------------------------------------------
export const Card = ({ item, onFav, eager }) => html`<article class="card"><a href=${'#item-' + item.id} aria-label=${titleOf(item)}><div class="pic"><${ItemPhoto} item=${item} eager=${eager} />${item.reference && html`<span class="tag">Best fit</span>`}${item.archived && html`<span class="tag">Archived</span>`}</div><div class="cap"><b>${item.brand || 'Brand not set'}</b><span>${titleOf(item)}</span><small>${[item.size || item.sizeNum, item.color].filter(Boolean).join(' · ') || item.category || 'Details to add'}</small></div></a>${onFav && html`<button class=${cx('fav', item.favorite && 'on')} aria-label=${item.favorite ? 'Remove from favorites' : 'Add to favorites'} aria-pressed=${!!item.favorite} onClick=${onFav}><${Icon} n="heart" fill=${item.favorite} /></button>`}</article>`;
// A flat lay: garments placed the way they are worn.
export function Board({ items, onPick, small }) {
  const s = { outer: [], top: [], bottom: [], shoes: [], accessory: [] }; items.forEach(i => s[groupOf(i)].push(i));
  const main = [...s.outer, ...s.top], cell = (i, k) => (onPick ? html`<button type="button" class=${k} aria-label=${`Replace ${titleOf(i)}`} onClick=${() => onPick(i)}><${ItemPhoto} item=${i} full=${!small} /><span class="swap"><${Icon} n="swap" /></span></button>` : html`<div class=${k}><${ItemPhoto} item=${i} /></div>`);
  const cols = [main.map(i => cell(i, 'pc top')), [...s.bottom.map(i => cell(i, 'pc bot'))], [...s.shoes.map(i => cell(i, 'pc sm')), ...s.accessory.map(i => cell(i, 'pc sm'))]].filter(c => c.length);
  return html`<div class=${cx('board', small && 'small')}>${cols.length ? cols.map(c => html`<div class="bcol">${c}</div>`) : html`<div class="noimg">No pieces yet</div>`}</div>`;
}
export function ItemPicker({ title, items, onPick, onClose, selected = [], none }) {
  const [q, set] = useState(''); const l = items.filter(i => (titleOf(i) + ' ' + i.brand + ' ' + i.category + ' ' + i.color).toLowerCase().includes(q.toLowerCase()));
  return html`<${Modal} wide title=${title} onClose=${onClose}><input id="pick-q" type="search" aria-label="Search your wardrobe" placeholder="Search your wardrobe" value=${q} onInput=${e => set(e.target.value)} />${none && html`<button class="btn ghost" style="margin-top:12px" onClick=${none.run}>${none.label}</button>`}<div class="pickgrid">${l.map(i => html`<button type="button" class=${cx('pick', selected.includes(i.id) && 'on')} onClick=${() => onPick(i)}><div class="pic"><${ItemPhoto} item=${i} /></div><span>${titleOf(i)}</span></button>`)}</div>${!l.length && html`<${Note}>${items.length ? 'Nothing matches that search.' : 'You don’t have a piece of this kind yet.'}<//>`}<//>`;
}
