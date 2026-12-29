import { html, useState, useRef, arr, cx, fmtDay, fmtLen, money, plural, today, agoText, safeUrl, hostOf, fromUnit, toUnit } from '../lib.js';
import { useStore, byId, all, put, patch, remove, uploadPhoto, dropPhotos, deleteItem, settings, upsertBrand } from '../store.js';
import { titleOf, groupOf, sizeOf, catOf } from '../model.js';
import { SECTIONS, QUESTIONS, PREFER, MEASURES, TEMPLATES, MSRC, PHOTO_KINDS } from '../schema.js';
import { reviewsOf, latest, score, fitsWell } from '../fit.js';
import { readTape, aiSay } from '../ai.js';
import { RecordForm, cleanRecord, visible } from '../record.js';
import { Icon, Img, ItemPhoto, Head, Sec, Empty, Modal, Confirm, Lightbox, Files, Seg, Stars, Color, SRC, Note, Busy, Text, act, toast, useDraft, go } from '../ui.js';

const Missing = () => html`<${Empty} title="This piece isn’t in your wardrobe" text="It may have been deleted on another device."><a class="btn" href="#wardrobe">Back to wardrobe</a><//>`;

export function Item({ id }) {
  useStore();
  const it = byId('items', id), [dlg, setDlg] = useState(null), [busy, setBusy] = useState('');
  if (!it) return html`<${Missing} />`;
  const s = settings(), revs = reviewsOf(all('reviews'), id), last = revs.at(-1), photos = it.photos || [], g = groupOf(it), m = byId('measurements', id);
  const upd = (p, ok) => act(patch('items', id, p), ok), close = () => setDlg(null);
  const addPhotos = async files => {
    const have = new Set(photos.map(p => p.kind)), added = [];
    try { for (const [n, f] of files.entries()) { setBusy(`Adding photo ${n + 1} of ${files.length}…`); const kind = ['front', 'back', 'label'].find(k => !have.has(k)) || 'extra'; have.add(kind); added.push(await uploadPhoto(f, kind)); } }
    catch (e) { await act(Promise.reject(e)); }
    if (added.length && !(await act(patch('items', id, { photos: [...(byId('items', id)?.photos || []), ...added] })))) await dropPhotos(added);
    setBusy('');
  };
  const wore = arr(it.wears), woreToday = wore.includes(today()), used = all('outfits').filter(o => o.items?.includes(id));
  const facts = [['Category', [it.category, it.subcategory].filter(Boolean).join(', '), it.src?.category], ['Size', [it.size, it.sizeNum, it.sizeSystem].filter(Boolean).join(' · '), it.src?.size || it.src?.sizeNum], ['Fit', it.fit, it.src?.fit], ['Color', it.color && html`<${Color} c=${it.color} />${[it.color, ...arr(it.colors2)].join(', ')}`, it.src?.color], ['Material', it.material, it.src?.material], ['Condition', it.condition]].filter(f => f[1]);
  return html`<div class="crumb"><a href="#wardrobe"><${Icon} n="back" />My Wardrobe</a></div>
  <div class="itemtop"><div class="gallery"><button class="hero" aria-label="View photo larger" disabled=${!photos.length} onClick=${() => setDlg({ k: 'light', at: 0 })}><${ItemPhoto} item=${it} full eager /></button>
    <div class="thumbs">${photos.map((p, n) => html`<button key=${p.id} onClick=${() => setDlg({ k: 'photo', p })} aria-label=${`Manage ${PHOTO_KINDS[p.kind] || 'photo'}`}><${Img} id=${p.thumb || p.id} fallback=${html`<i></i>`} /><small>${PHOTO_KINDS[p.kind] || 'Photo'}</small></button>`)}<${Files} class="addph" multiple disabled=${!!busy} onPick=${addPhotos}><${Icon} n="camera" /><small>Add photo</small><//></div>${busy && html`<${Busy}>${busy}<//>`}</div>
  <div class="about"><p class="brand">${it.brand || 'Brand not set'}</p><h1>${titleOf(it)}</h1>${it.model && it.model !== titleOf(it) && html`<p class="muted">${it.model}</p>`}
    <div class="badges">${it.reference && html`<span class="tag olive">Best-fitting reference</span>`}${it.archived && html`<span class="tag">Archived</span>`}${it.owned === false && html`<span class="tag">No longer owned</span>`}</div>
    <div class="row main"><a class="btn" href=${'#edit-' + id}><${Icon} n="edit" />Edit record</a><button class="btn ghost" aria-pressed=${!!it.favorite} onClick=${() => upd({ favorite: !it.favorite })}><${Icon} n="heart" fill=${it.favorite} />${it.favorite ? 'Favorite' : 'Add to favorites'}</button><button class="btn ghost" aria-pressed=${!!it.reference} onClick=${() => upd({ reference: !it.reference }, it.reference ? 'No longer a reference.' : 'Saved as a best-fitting reference.')}><${Icon} n="ruler" />${it.reference ? 'Reference piece' : 'Mark as best fit'}</button></div>
    <dl class="facts">${facts.map(([l, v, src]) => html`<div><dt>${l}</dt><dd>${v}${src && html`<em class=${src}>${SRC[src]}</em>`}</dd></div>`)}</dl>
    ${Object.values(it.src || {}).includes('ai') && html`<div class="estimate"><p>Some details are estimates from your photos.</p><button class="link" onClick=${() => upd({ src: Object.fromEntries(Object.entries(it.src).filter(([, v]) => v !== 'ai')) }, 'Details confirmed.')}>They’re all correct</button></div>`}
    <div class="fitline"><div><b>${last ? (fitsWell(last) ? 'Fits you well' : last.answers?.overall === 0 ? 'Too tight overall' : last.answers?.overall === 2 ? 'Too loose overall' : 'Mixed fit') : 'Fit not rated yet'}</b><small>${last ? `Rated ${fmtDay(last.at)}` : 'A minute of questions teaches the app your size.'}</small></div>${last?.rating ? html`<${Stars} value=${last.rating} />` : null}<button class="btn ghost" onClick=${() => setDlg({ k: 'rate' })}>${last ? 'Rate again' : 'Rate the fit'}</button></div>
    ${!it.draft && it.owned !== false && html`<div class="fitline"><div><b>${wore.length ? `Worn ${plural(wore.length, 'time')}` : 'Not worn yet'}</b><small>${wore.length ? `Last worn ${agoText([...wore].sort().at(-1))}` : 'Log it each time to see what earns its place.'}</small></div><button class="btn ghost" disabled=${woreToday} onClick=${() => upd({ wears: [...wore, today()] }, 'Logged for today.')}>${woreToday ? 'Worn today' : 'Wore it today'}</button></div>`}
    ${it.comments && html`<blockquote>${it.comments}</blockquote>`}
  </div></div>
  <${Sec} title="Fit" more=${html`<button class="link" onClick=${() => setDlg({ k: 'rate' })}>Answer the questions</button>`}>${last ? html`<${Answers} r=${last} g=${g} />${revs.length > 1 && html`<h3 class="mini">Earlier ratings</h3>`}${revs.slice(0, -1).reverse().map(r => html`<details class="old"><summary>${fmtDay(r.at)}${r.rating ? html`<${Stars} value=${r.rating} />` : null}</summary><${Answers} r=${r} g=${g} /></details>`)}` : html`<${Note}>No fit feedback yet. Each rating is kept, so you can see how a piece changes with washing or as you do.<//>`}<//>
  <${Sec} title="Measurements" sub="Optional. One measured reference piece makes shopping comparisons far more accurate." more=${html`<button class="link" onClick=${() => setDlg({ k: 'measure' })}>${m ? 'Update' : 'Measure this piece'}</button>`}><${Measures} it=${it} m=${m} unit=${s.unit} /><//>
  <${Sec} title="Full record"><div class="full">${SECTIONS.map(sec => { const fs = sec.fields.filter(f => visible(f, it) && arr(it[f.k]).length); return fs.length ? html`<div><h3>${sec.title}</h3><dl>${fs.map(f => html`<div><dt>${f.label}</dt><dd>${show(f, it[f.k], s)}${it.src?.[f.k] && html`<em class=${it.src[f.k]}>${SRC[it.src[f.k]]}</em>`}</dd></div>`)}</dl></div>` : null; })}</div><//>
  ${used.length > 0 && html`<${Sec} title="In these outfits"><div class="row">${used.map(o => html`<a class="pill" href=${'#outfit-' + o.id}>${o.name}</a>`)}</div><//>`}
  <div class="danger-zone row"><button class="btn ghost" onClick=${async () => { const was = !!it.archived; if (await upd({ archived: !was })) toast(was ? 'Back in your wardrobe.' : 'Archived.', { label: 'Undo', run: () => upd({ archived: was }) }); }}><${Icon} n="archive" />${it.archived ? 'Restore from archive' : 'Archive'}</button><button class="btn ghost red" onClick=${() => setDlg({ k: 'del' })}><${Icon} n="trash" />Delete</button></div>
  ${dlg?.k === 'light' && html`<${Lightbox} photos=${photos} onClose=${close} />`}
  ${dlg?.k === 'photo' && html`<${PhotoDialog} it=${it} p=${dlg.p} onClose=${close} />`}
  ${dlg?.k === 'rate' && html`<${Rate} it=${it} last=${last} onClose=${close} />`}
  ${dlg?.k === 'measure' && html`<${Measure} it=${it} onClose=${close} />`}
  ${dlg?.k === 'del' && html`<${Confirm} title="Delete this piece?" text=${`“${titleOf(it)}”, its photos, fit ratings and measurements will be removed for good. Archive it instead to keep the history.`} yes="Delete for good" onClose=${close} onYes=${async () => { if (await act(deleteItem(id), 'Deleted.')) go('wardrobe'); }} />`}`;
}
const show = (f, v, s) => f.k === 'url' ? (safeUrl(v) ? html`<a href=${safeUrl(v)} target="_blank" rel="noreferrer noopener">${hostOf(v) || v}</a>` : v) : f.type === 'date' ? fmtDay(v) : f.type === 'number' ? money(v, s.currency) : arr(v).join(', ');

export const Answers = ({ r, g }) => html`<div class="answers">${QUESTIONS[g].filter(q => r.answers?.[q[0]] != null).map(([k, l, w]) => html`<div><span>${l}</span><div class="scale" data-v=${r.answers[k]} role="img" aria-label=${w[r.answers[k]]}><i></i><i></i><i></i></div><b>${w[r.answers[k]]}</b></div>`)}${r.prefer && html`<div><span>I’d prefer this</span><b>${r.prefer}</b></div>`}</div>${r.comment && html`<blockquote>${r.comment}</blockquote>`}`;

export function Rate({ it, last, onClose }) {
  const g = groupOf(it), [v, set, done] = useDraft('rate-' + it.id, { answers: { ...last?.answers }, rating: last?.rating || 0, prefer: last?.prefer || null, comment: '' }), [b, setB] = useState(false);
  const any = v.rating || Object.values(v.answers).some(x => x != null);
  const save = async () => { setB(true); const ok = await act(put('reviews', { itemId: it.id, at: Date.now(), group: g, size: sizeOf(it), brand: it.brand || '', cut: it.fit || '', ...v }), 'Fit saved.'); setB(false); if (ok) { done(); onClose(); } };
  return html`<${Modal} title="How does it fit?" onClose=${onClose} foot=${html`<button class="btn" disabled=${!any || b} onClick=${save}>${b ? 'Saving…' : 'Save fit'}</button>`}><p class="sub">${titleOf(it)}${sizeOf(it) ? `, size ${sizeOf(it)}` : ''}${last ? '. Change what’s different; your earlier rating is kept too.' : ''}</p>
    <div class="quiz">${QUESTIONS[g].map(([k, l, w]) => html`<div key=${k}><span>${l}</span><${Seg} label=${l} clear value=${v.answers[k] ?? null} opts=${w.map((x, n) => [n, x])} onChange=${n => set(p => ({ ...p, answers: { ...p.answers, [k]: n } }))} /></div>`)}
    <div><span>I’d prefer this kind of piece</span><${Seg} label="Preferred fit" clear value=${v.prefer} opts=${PREFER} onChange=${x => set(p => ({ ...p, prefer: x }))} /></div>
    <div><span>Overall rating</span><${Stars} value=${v.rating} onChange=${n => set(p => ({ ...p, rating: n }))} /></div></div>
    <${Text} id="rate-c" area label="Anything else about the fit" value=${v.comment} onChange=${x => set(p => ({ ...p, comment: x }))} /><//>`;
}

function PhotoDialog({ it, p, onClose }) {
  const [ask, setAsk] = useState(false), now = () => byId('items', it.id)?.photos || [];
  return html`<${Modal} title="Photo" onClose=${onClose} foot=${html`<button class="btn ghost red" onClick=${async () => { if (!ask) return setAsk(true); if (await act(patch('items', it.id, { photos: now().filter(x => x.id !== p.id) }), 'Photo removed.')) dropPhotos([p]); onClose(); }}><${Icon} n="trash" />${ask ? 'Tap again to delete' : 'Delete photo'}</button><button class="btn" onClick=${async () => { const l = now(); if (await act(patch('items', it.id, { photos: [{ ...p, kind: 'front' }, ...l.filter(x => x.id !== p.id).map(x => (x.kind === 'front' ? { ...x, kind: 'extra' } : x))] }), 'Cover photo set.')) onClose(); }}>Use as cover</button>`}><div class="light"><${Img} id=${p.id} eager /></div><p class="mini">This photo shows the</p><${Seg} label="Photo type" value=${p.kind} opts=${['front', 'back', 'label', 'extra'].map(k => [k, PHOTO_KINDS[k]])} onChange=${async k => { if (await act(patch('items', it.id, { photos: now().map(x => (x.id === p.id ? { ...x, kind: k } : x)) }))) onClose(); }} /><//>`;
}

function Measures({ it, m, unit }) {
  const keys = [...new Set([...TEMPLATES[groupOf(it)], ...Object.keys(m?.values || {})])];
  return html`<div class="measures">${keys.map(k => { const x = m?.values?.[k]; return html`<div class=${cx(!x && 'none')}><span>${MEASURES[k][0]}</span><b>${x ? fmtLen(x.v, unit) : 'Not measured'}</b>${x && html`<em class=${x.src}>${MSRC[x.src]}</em>`}</div>`; })}</div>`;
}
function Measure({ it, onClose }) {
  const { unit } = settings(), tpl = TEMPLATES[groupOf(it)], doc = byId('measurements', it.id);
  const [k, setK] = useState(tpl.find(x => !doc?.values?.[x]) || tpl[0]), [val, setVal] = useState(''), [busy, setBusy] = useState(false), [read, setRead] = useState(null), [err, setErr] = useState(''), [taped, setTaped] = useState(true);
  const ctl = useRef(), reset = n => { setK(n); setVal(''); setRead(null); setErr(''); };
  const save = async src => {
    const inch = fromUnit(parseFloat(val), unit); if (!(inch > 0 && inch < 120)) return setErr('Enter a length first.');
    const cur = byId('measurements', it.id) || {}, x = { v: Math.round(inch * 100) / 100, src, at: Date.now() };
    if (await act(put('measurements', { ...cur, id: it.id, itemId: it.id, values: { ...cur.values, [k]: x }, log: [...arr(cur.log).slice(-60), { k, ...x }] }), `${MEASURES[k][0]} saved.`)) { const next = tpl.find(t => t !== k && !byId('measurements', it.id)?.values?.[t]); next ? reset(next) : onClose(); }
  };
  const scan = async ([f]) => {
    setBusy(true); setErr(''); setRead(null); ctl.current = new AbortController();
    try { const r = await readTape(f, k, ctl.current.signal); if (r.ok) { setVal(String(Math.round(toUnit(r.inches, unit) * 10) / 10)); setRead(r); } else setErr(r.note + ' Try again closer, with both ends of the tape in view, or type the number.'); }
    catch (e) { if (e?.code !== 'cancelled') setErr(aiSay(e)); }
    setBusy(false);
  };
  return html`<${Modal} title="Measure this piece" onClose=${onClose}><div class="chips" role="group" aria-label="Measurement">${tpl.map(t => html`<button aria-pressed=${t === k} onClick=${() => reset(t)}>${MEASURES[t][0]}${byId('measurements', it.id)?.values?.[t] ? ' ✓' : ''}</button>`)}</div>
    <div class="guide"><h3>${MEASURES[k][0]}</h3><p>${MEASURES[k][1]}</p><ol><li>Lay the garment flat and smooth it without stretching.</li><li>Put the tape along the line, starting at zero.</li><li>To use a photo, stand directly above so both ends and the numbers are clear.</li></ol><${Files} class="btn ghost" disabled=${busy} onPick=${scan}><${Icon} n="camera" />Read the tape from a photo<//>${busy && html`<${Busy} onStop=${() => ctl.current.abort()}>Reading the tape…<//>`}</div>
    ${read && html`<${Note} tone="ai"><b>AI estimate.</b> ${read.note} Check it against the tape before you confirm.<//>`}${err && html`<${Note} tone="warn">${err}<//>`}
    <div class="field"><label for="m-v">${MEASURES[k][0]} in ${unit === 'cm' ? 'centimeters' : 'inches'}</label><input id="m-v" inputmode="decimal" value=${val} onInput=${e => setVal(e.target.value.replace(/[^\d.]/g, ''))} /></div>
    ${read ? html`<div class="row"><button class="btn" onClick=${() => save('verified')}>It matches the tape</button><button class="btn ghost" onClick=${() => save('ai')}>Keep as an estimate</button></div>`
      : html`<label class="check"><input type="checkbox" id="m-tape" checked=${taped} onChange=${e => setTaped(e.target.checked)} /><span>I measured this with a tape</span></label><div class="row"><button class="btn" disabled=${!val} onClick=${() => save(taped ? 'verified' : 'user')}>Save measurement</button></div>`}
    ${byId('measurements', it.id)?.values?.[k] && html`<button class="link" onClick=${() => { const c = byId('measurements', it.id), v = { ...c.values }; delete v[k]; act(put('measurements', { ...c, values: v }), 'Removed.'); }}>Remove the saved ${MEASURES[k][0].toLowerCase()}</button>`}<//>`;
}

export function Edit({ id }) {
  useStore();
  const it = byId('items', id); if (!it) return html`<${Missing} />`;
  return html`<${EditForm} it=${it} key=${id} />`;
}
function EditForm({ it }) {
  const [v, set, done] = useDraft('edit-' + it.id, it), [b, setB] = useState(false);
  const save = async () => { setB(true); const cur = byId('items', it.id) || it, ok = await act(put('items', { ...cleanRecord(v), photos: cur.photos, wears: cur.wears, archived: cur.archived, id: it.id }), 'Record saved.'); if (ok && v.brand) await act(upsertBrand(v.brand)); setB(false); if (ok) { done(); go('item-' + it.id); } };
  const cancel = () => { done(); go('item-' + it.id); };
  return html`<${Head} title="Edit record" sub=${titleOf(it)} /><div class="editwrap"><aside><div class="pic"><${ItemPhoto} item=${it} /></div></aside><div><${RecordForm} value=${v} onChange=${set} /><div class="savebar"><button class="btn ghost" onClick=${cancel}>Cancel</button><button class="btn" disabled=${b} onClick=${save}>${b ? 'Saving…' : 'Save record'}</button></div></div></div>`;
}
