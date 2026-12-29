import { html, useState, useRef, useEffect, money, fmtLen, cx, arr, safeUrl, hostOf, fmtDay } from '../lib.js';
import { useStore, all, put, patch, remove, byId, settings, me, uploadPhoto, dropPhotos } from '../store.js';
import { owned, groupOf, categories, titleOf, sizeOf, catOf } from '../model.js';
import { WISH_STATUS, MEASURES, TEMPLATES, FITS } from '../schema.js';
import { recommend } from '../fit.js';
import { ai, readProduct, aiSay } from '../ai.js';
import { Head, Sec, Text, Files, Drop, Busy, Note, Icon, Img, ItemPhoto, Modal, Confirm, Garment, Color, act, toast, session, go } from '../ui.js';

const blank = { brand: '', name: '', price: '', currency: 'USD', category: '', color: '', material: '', fit: '', sizes: [], chart: { kind: 'none', rows: [] }, basis: {}, sources: [], limits: '', url: '' };
const FROM = { screenshot: 'From screenshot', pasted: 'From pasted text', search: 'From web search', link: 'From the link' };
const urls = new Map(); const preview = f => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f); };

export function Shopping() {
  useStore();
  const st = (session.shop ||= { url: '', text: '', files: [], p: null, savedAs: null }), [, tick] = useState(0), alive = useRef(true), ctl = useRef(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [can, setCan] = useState(undefined), [open, setOpen] = useState(null), [chart, setChart] = useState(false);
  st.files ||= [];
  const set = p => { Object.assign(st, p); alive.current && tick(n => n + 1); };
  useEffect(() => { alive.current = true; ai().then(a => alive.current && setCan(a)); return () => { alive.current = false; ctl.current?.abort(); }; }, []);
  const s = settings(), p = st.p, group = p?.category ? catOf(p).group : '';
  const rec = p && group && group !== 'accessory' ? recommend({ product: p, group, items: owned(), reviews: all('reviews'), measurements: all('measurements'), groupOf, prefs: me().prefs[group], unit: s.unit }) : null;
  const check = async () => {
    if (st.url && !safeUrl(st.url)) return setErr('That link doesn’t look complete. It should start with https://');
    setErr(''); setBusy(true); ctl.current = new AbortController();
    try { const r = await readProduct({ url: safeUrl(st.url), text: st.text, blobs: st.files, signal: ctl.current.signal }); set({ p: r, savedAs: null }); if (!r.found) setErr('This product couldn’t be confirmed. A screenshot of the page and its size chart works best.'); }
    catch (e) { if (e?.code !== 'cancelled') setErr(aiSay(e)); }
    alive.current && setBusy(false);
  };
  const edit = (k, v) => { const basis = { ...p.basis }; delete basis[k]; set({ p: { ...p, [k]: v, basis } }); };
  const field = (k, l, x = {}) => html`<div><${Text} id=${'p-' + k} label=${l} value=${p[k]} onChange=${v => edit(k, v)} ...${x} />${p.basis?.[k] && p[k] && html`<em class="from">${FROM[p.basis[k]] || ''}</em>`}</div>`;
  const wish = async () => {
    let photos = []; try { if (st.files[0]) photos = [await uploadPhoto(st.files[0], 'front')]; } catch (e) { await act(Promise.reject(e)); }
    let id; if (await act(put('wishlist', { url: safeUrl(p.url || st.url), brand: p.brand, name: p.name, price: p.price, currency: p.currency, category: p.category, color: p.color, material: p.material, fit: p.fit, size: rec?.size || '', confidence: rec?.confidence || '', chart: p.chart, sizes: p.sizes, status: 'Considering', notes: '', photos }).then(x => (id = x)), 'Saved to your wishlist.')) set({ savedAs: id }); else dropPhotos(photos);
  };
  const wl = all('wishlist').sort((a, b) => (b.created || 0) - (a.created || 0));
  return html`<${Head} title="Shopping Assistant" sub="Check something before you buy it, against the clothes that already fit you." />
  <div class="shop"><div class="ask"><${Text} id="s-url" label="Product link" type="url" ph="https://" value=${st.url} onChange=${v => set({ url: v })} />
    <${Drop} onPick=${f => set({ files: [...st.files, ...f].slice(0, 6) })} class="slim">${st.files.length ? html`<div class="shots">${st.files.map((f, n) => html`<button aria-label="Remove screenshot" title="Remove" onClick=${() => set({ files: st.files.filter((_, x) => x !== n) })}><img src=${preview(f)} alt="Screenshot" /><${Icon} n="x" /></button>`)}</div>` : html`<p><b>Screenshots</b> of the product and its size chart give the most reliable result.</p>`}<${Files} class="btn ghost" multiple onPick=${f => set({ files: [...st.files, ...f].slice(0, 6) })}><${Icon} n="camera" />${st.files.length ? 'Add another' : 'Add screenshots'}<//><//>
    <details class="paste"><summary>Or paste the product details</summary><${Text} id="s-txt" label="Text or size chart copied from the page" area value=${st.text} onChange=${v => set({ text: v })} /></details>
    <div class="row"><button class="btn" disabled=${busy || !can || !(st.url || st.text || st.files.length)} onClick=${check}><${Icon} n="spark" />Check the fit</button><button class="btn ghost" disabled=${busy} onClick=${() => set({ p: { ...blank, url: st.url }, savedAs: null })}>Enter it myself</button>${p && html`<button class="link" onClick=${() => { set({ url: '', text: '', files: [], p: null, savedAs: null }); setErr(''); }}>Start over</button>`}</div>
    <p class="fine">${can === null ? 'Claude isn’t available in this view, so enter the product by hand.' : 'Shops can’t be opened directly from here. With a link alone, public search results are used, and anything not found is listed as missing.'}</p>
    ${busy && html`<${Busy} onStop=${() => ctl.current?.abort()}>Looking for the product and its size chart. This can take a minute…<//>`}${err && html`<${Note} tone="warn">${err}<//>`}</div>
  ${p && html`<div class="verdict">${rec ? html`<div class=${cx('big', rec.confidence)}><span>${rec.size ? 'Recommended size' : 'No recommendation yet'}</span><strong>${rec.size || '?'}</strong><em>${{ high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence', none: 'Not enough information' }[rec.confidence]}</em></div>
      <div class="why">${rec.evidence.length ? rec.evidence.map(e => html`<p>${e}</p>`) : html`<p>There’s nothing to compare this with yet, so any size would be a guess.</p>`}</div>
      ${rec.compare.length > 0 && html`<h3>Against your reference</h3><div class="cmp">${rec.compare.map(c => html`<div><span>${c.label}</span><div class="axis" aria-hidden="true"><i style=${{ left: Math.max(3, Math.min(97, 50 + c.delta * 16)) + '%' }}></i></div><b>${c.text}</b></div>`)}</div>`}
      ${rec.problems.length > 0 && html`<h3>Possible fit problems</h3><ul>${rec.problems.map(x => html`<li>${x}</li>`)}</ul>`}${rec.missing.length > 0 && html`<h3>What’s missing</h3><ul class="muted">${rec.missing.map(x => html`<li>${x}</li>`)}</ul>`}
      ${rec.refIds.length > 0 && html`<h3>Compared with</h3><div class="strip scroll">${rec.refIds.map(i => byId('items', i)).filter(Boolean).map(i => html`<a class="mini-card" href=${'#item-' + i.id}><div class="pic"><${ItemPhoto} item=${i} /></div><span>${titleOf(i)}</span><small>${[i.brand, sizeOf(i)].filter(Boolean).join(' · ')}</small></a>`)}</div>`}`
      : html`<p>${group === 'accessory' ? 'Accessories aren’t sized against your clothes. You can still save this to your wishlist.' : 'Choose a category below to compare this with your clothes.'}</p>`}
      <div class="row"><button class="btn" disabled=${!!st.savedAs} onClick=${wish}>${st.savedAs ? 'On your wishlist' : 'Save to wishlist'}</button></div></div>`}</div>
  ${p && html`<${Sec} title="Product details" sub="Correct anything that’s wrong and the recommendation updates." more=${html`<button class="link" onClick=${() => setChart(true)}>${p.chart.rows.length ? 'Edit size chart' : 'Add garment measurements'}</button>`}><div class="fields">${field('brand', 'Brand')}${field('name', 'Product')}${field('category', 'Category', { opts: categories().map(c => c.name) })}${field('fit', 'Fit or cut')}${field('price', `Price (${p.currency})`)}${field('material', 'Material')}<${Text} id="p-sizes" label="Available sizes" ph="S, M, L" value=${p.sizes.join(', ')} onChange=${v => edit('sizes', v.split(',').map(x => x.trim()).filter((x, i, a) => x || i === a.length - 1))} /></div>
    ${p.chart.rows.length > 0 && html`<${ChartTable} c=${p.chart} unit=${s.unit} />`}${p.limits && html`<${Note}>${p.limits}<//>`}${p.sources.length > 0 && html`<p class="fine">Sources: ${p.sources.filter(safeUrl).map((u, n) => html`${n ? ', ' : ''}<a href=${safeUrl(u)} target="_blank" rel="noreferrer noopener">${hostOf(u)}</a>`)}</p>`}<//>`}
  <${Sec} title="Wishlist">${wl.length ? html`<div class="wish">${wl.map(w => html`<button key=${w.id} onClick=${() => setOpen(w.id)}><div class="pic">${w.photos?.[0] ? html`<${Img} id=${w.photos[0].thumb} />` : html`<div class="drawn"><${Garment} shape=${catOf(w).shape} color="#d9cbb0" /></div>`}</div><div><b>${w.brand || hostOf(w.url) || 'Brand not set'}</b><span>${w.name || w.category || 'Product'}</span><small>${[money(w.price, w.currency), w.size && `size ${w.size}`].filter(Boolean).join(' · ')}</small></div><span class="tag">${w.status}</span></button>`)}</div>` : html`<p class="muted">Products you check can be saved here with the size to buy.</p>`}<//>
  ${open && byId('wishlist', open) && html`<${Wish} w=${byId('wishlist', open)} onClose=${() => setOpen(null)} />`}
  ${chart && html`<${ChartEdit} p=${p} group=${group || 'top'} unit=${s.unit} onClose=${() => setChart(false)} onSave=${c => { set({ p: { ...p, chart: c } }); setChart(false); }} />`}`;
}
function ChartTable({ c, unit }) {
  const ks = Object.keys(MEASURES).filter(k => c.rows.some(r => r[k]));
  return html`<h3 class="mini">${c.kind === 'garment' ? 'Garment measurements' : 'Body size chart'}</h3>${ks.length ? html`<div class="scroll"><table><thead><tr><th>Size</th>${ks.map(k => html`<th class="n">${MEASURES[k][0]}</th>`)}</tr></thead><tbody>${c.rows.map(r => html`<tr><td>${r.size}</td>${ks.map(k => html`<td class="n">${r[k] ? fmtLen(r[k], unit) : '–'}</td>`)}</tr>`)}</tbody></table></div>` : null}`;
}
function ChartEdit({ p, group, unit, onClose, onSave }) {
  const k = unit === 'cm' ? 2.54 : 1, ks = TEMPLATES[group], start = p.chart.kind === 'garment' ? p.chart.rows : (p.sizes.length ? p.sizes : ['S', 'M', 'L']).map(size => ({ size }));
  const [rows, set] = useState(start.map(r => ({ size: r.size, ...Object.fromEntries(ks.filter(x => r[x]).map(x => [x, String(Math.round(r[x] * k * 10) / 10)])) }))), up = (n, f, v) => set(rows.map((r, i) => (i === n ? { ...r, [f]: v } : r)));
  return html`<${Modal} wide title="Garment measurements" onClose=${onClose} foot=${html`<button class="btn ghost" onClick=${() => set([...rows, { size: '' }])}>Add a size</button><button class="btn" onClick=${() => { const out = rows.filter(r => r.size.trim()).map(r => ({ size: r.size.trim(), ...Object.fromEntries(ks.map(x => [x, parseFloat(r[x]) / k]).filter(([, v]) => v > 0)) })); onSave({ kind: out.some(r => Object.keys(r).length > 1) ? 'garment' : 'none', rows: out }); }}>Use these</button>`}><p class="sub">Copy the measurements of the garment itself, in ${unit === 'cm' ? 'centimeters' : 'inches'}. Leave blanks where the shop gives none.</p><div class="scroll"><table class="edit"><thead><tr><th>Size</th>${ks.map(x => html`<th>${MEASURES[x][0]}</th>`)}</tr></thead><tbody>${rows.map((r, n) => html`<tr key=${n}><td><input aria-label="Size" value=${r.size} onInput=${e => up(n, 'size', e.target.value)} /></td>${ks.map(x => html`<td><input aria-label=${`${MEASURES[x][0]}, size ${r.size}`} inputmode="decimal" value=${r[x] || ''} onInput=${e => up(n, x, e.target.value.replace(/[^\d.]/g, ''))} /></td>`)}</tr>`)}</tbody></table></div><//>`;
}
function Wish({ w, onClose }) {
  const [v, set] = useState(w), [ask, setAsk] = useState(false), f = (k, l, x) => html`<${Text} id=${'wi-' + k} label=${l} value=${v[k]} onChange=${n => set({ ...v, [k]: n })} ...${x} />`;
  const own = async () => { let id; const { status, notes, sizes, chart, confidence, currency, ...r } = v; if (await act(put('items', { ...r, name: r.name || '', model: r.name || '', id: undefined, created: Date.now(), price: String(v.price || ''), comments: notes || '', owned: true, condition: 'New', photos: arr(w.photos), src: {}, wishId: w.id }).then(x => (id = x)))) { await act(patch('wishlist', w.id, { status: 'Purchased', photos: [], itemId: id }), 'Added to your wardrobe.'); onClose(); go('edit-' + id); } };
  return html`<${Modal} title=${w.name || 'Wishlist item'} onClose=${onClose} foot=${html`<button class="btn ghost red" onClick=${async () => { if (!ask) return setAsk(true); if (await act(remove('wishlist', w.id), 'Removed.')) dropPhotos(w.photos); onClose(); }}>${ask ? 'Tap again to remove' : 'Remove'}</button><button class="btn" onClick=${async () => { if (await act(patch('wishlist', w.id, { ...v }), 'Saved.')) onClose(); }}>Save</button>`}><div class="fields">${f('brand', 'Brand')}${f('name', 'Product')}${f('url', 'Link', { type: 'url', wide: true })}${f('price', `Price (${w.currency || 'USD'})`)}${f('size', 'Preferred size')}${f('status', 'Status', { opts: WISH_STATUS })}${f('category', 'Category', { opts: categories().map(c => c.name) })}${f('notes', 'Notes', { area: true, wide: true })}</div><div class="row">${safeUrl(w.url) && html`<a class="btn ghost" href=${safeUrl(w.url)} target="_blank" rel="noreferrer noopener"><${Icon} n="link" />Open ${hostOf(w.url)}</a>`}${!w.itemId && html`<button class="btn ghost" onClick=${own}><${Icon} n="hanger" />I bought it</button>`}</div><//>`;
}
