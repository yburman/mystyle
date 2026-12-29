import { html, useState, arr, today, fmtDay, plural, cx } from '../lib.js';
import { useStore, all, put, remove, byId, uploadPhoto, dropPhotos, me, saveMe } from '../store.js';
import { APPEARANCE } from '../schema.js';
import { Head, Sec, Seg, Text, Files, Icon, Img, Modal, Stars, Busy, Note, Lightbox, act, useDraft } from '../ui.js';

const TABS = [['haircut', 'Hair'], ['beard', 'Beard'], ['skincare', 'Skincare'], ['fragrance', 'Fragrance'], ['prefs', 'Preferences'], ['note', 'Notes']];
const when = (a, b) => String(b.date).localeCompare(String(a.date)) || (b.created || 0) - (a.created || 0);
export function Appearance() {
  useStore();
  const [t, setT] = useState('haircut'), [ed, setEd] = useState(null), [light, setLight] = useState(null), spec = APPEARANCE[t], list = all('appearance').filter(a => a.type === t).sort(when);
  const shots = list.flatMap(a => arr(a.photos).map(p => ({ ...p, date: a.date, title: a.title }))).reverse(), dated = t === 'haircut' || t === 'beard';
  const gap = dated && list.length > 1 ? Math.round((new Date(list[0].date) - new Date(list.at(-1).date)) / 864e5 / (list.length - 1)) : 0;
  return html`<${Head} title="My Appearance" sub="Kept apart from your wardrobe. Nothing here is sent to Claude or shown on the dashboard.">${spec && html`<button class="btn" onClick=${() => setEd({ type: t, date: today(), photos: [] })}><${Icon} n="plus" />Add ${spec.one}</button>`}<//>
  <${Seg} label="Section" value=${t} opts=${TABS} onChange=${setT} />
  ${t === 'prefs' ? html`<${Prefs} />` : html`
  ${dated && shots.length > 1 && html`<${Sec} title="Before and after"><${Compare} key=${t} shots=${shots} /><//>`}
  <${Sec} title=${spec.title} sub=${gap > 0 ? `About every ${plural(gap, 'day')} on average.` : ''}>${!list.length ? html`<p class="muted">${{ haircut: 'Log each cut with a photo and what you asked for, so the good ones are easy to repeat.', beard: 'Track growth and trims, with guard lengths and photos.', skincare: 'List what you use, when, and how well it works.', fragrance: 'Keep a shelf of scents and when you like to wear them.', note: 'Anything else worth remembering about how you look.' }[t]}</p>`
    : html`<div class=${dated ? 'timeline' : 'shelf'}>${list.map(a => html`<article key=${a.id}>${dated && html`<time>${fmtDay(a.date)}</time>`}${arr(a.photos).length > 0 && html`<div class="row shots">${a.photos.map((p, n) => html`<button aria-label="View photo" onClick=${() => setLight({ photos: a.photos, at: n })}><${Img} id=${p.thumb} /></button>`)}</div>`}<div class="body"><h3>${a.title || spec.one[0].toUpperCase() + spec.one.slice(1)}</h3>${a.rating ? html`<${Stars} value=${a.rating} />` : null}${spec.status && a.status && html`<span class="tag">${a.status}</span>`}<dl>${spec.fields.slice(1).filter(([k]) => a[k]).map(([k, l]) => html`<div><dt>${l}</dt><dd>${a[k]}</dd></div>`)}</dl>${a.notes && html`<p>${a.notes}</p>`}<button class="link" onClick=${() => setEd(a)}>Edit</button></div></article>`)}</div>`}<//>`}
  ${ed && html`<${Entry} key=${ed.id || 'new'} a=${ed} onClose=${() => setEd(null)} />`}${light && html`<${Lightbox} ...${light} onClose=${() => setLight(null)} />`}`;
}
function Entry({ a, onClose }) {
  const spec = APPEARANCE[a.type], [v, set, done] = useDraft('look-' + (a.id || a.type), a), [busy, setBusy] = useState(''), [ask, setAsk] = useState(false), up = p => set(x => ({ ...x, ...p }));
  const add = async fs => { for (const f of fs) { setBusy('Storing photo…'); try { const p = await uploadPhoto(f, 'extra'); set(x => ({ ...x, photos: [...arr(x.photos), p] })); } catch (e) { await act(Promise.reject(e)); } } setBusy(''); };
  const save = async () => { setBusy('Saving…'); const gone = arr(a.photos).filter(p => !arr(v.photos).some(x => x.id === p.id)); if (await act(put('appearance', v), 'Saved.')) { dropPhotos(gone); done(); onClose(); } else setBusy(''); };
  return html`<${Modal} title=${(a.id ? 'Edit ' : 'Add ') + spec.one} onClose=${onClose} foot=${html`${a.id && html`<button class="btn ghost red" onClick=${async () => { if (!ask) return setAsk(true); if (await act(remove('appearance', a.id), 'Deleted.')) { dropPhotos(a.photos); done(); onClose(); } }}>${ask ? 'Tap again to delete' : 'Delete'}</button>`}<button class="btn" disabled=${!!busy} onClick=${save}>${busy || 'Save'}</button>`}>
    <div class="fields">${spec.fields.map(([k, l, o]) => html`<${Text} key=${k} id=${'ap-' + k} label=${l} opts=${o} wide=${k === 'title'} value=${v[k]} onChange=${x => up({ [k]: x })} />`)}<${Text} id="ap-date" label=${spec.status ? 'Since' : 'Date'} type="date" value=${v.date} onChange=${x => up({ date: x || today() })} />${spec.status && html`<${Text} id="ap-st" label="Status" opts=${['Using', 'Finished', 'Want to try', 'Stopped']} value=${v.status} onChange=${x => up({ status: x })} />`}<${Text} id="ap-notes" label="Notes" area wide value=${v.notes} onChange=${x => up({ notes: x })} /></div>
    ${spec.rate && html`<div class="field"><span class="lab">How happy were you with it?</span><${Stars} value=${v.rating} onChange=${n => up({ rating: n })} /></div>`}
    <div class="shots row">${arr(v.photos).map(p => html`<button aria-label="Remove photo" title="Remove" onClick=${() => up({ photos: v.photos.filter(x => x.id !== p.id) })}><${Img} id=${p.thumb} /><${Icon} n="x" /></button>`)}<${Files} class="btn ghost" multiple disabled=${!!busy} onPick=${add}><${Icon} n="camera" />Add photos<//></div><//>`;
}
function Compare({ shots }) {
  const [a, setA] = useState(0), [b, setB] = useState(shots.length - 1), [x, setX] = useState(50), A = shots[Math.min(a, shots.length - 1)], B = shots[Math.min(b, shots.length - 1)];
  const sel = (v, set, l, id) => html`<div class="field"><label for=${id}>${l}</label><div class="sel"><select id=${id} value=${v} onChange=${e => set(+e.target.value)}>${shots.map((s, n) => html`<option value=${n}>${fmtDay(s.date)}${s.title ? `, ${s.title}` : ''}</option>`)}</select></div></div>`;
  return html`<div class="compare"><div class="ba" style=${{ '--x': x + '%' }}><${Img} id=${B.id} alt="After" eager /><div class="before"><${Img} id=${A.id} alt="Before" eager /></div><i></i><span>Before</span><span class="r">After</span><input type="range" min="0" max="100" value=${x} aria-label="Slide between before and after" onInput=${e => setX(+e.target.value)} /></div><div>${sel(a, setA, 'Before', 'cmp-a')}${sel(b, setB, 'After', 'cmp-b')}<p class="muted">Drag across the photo to compare.</p></div></div>`;
}
function Prefs() {
  const g = me().grooming || {}, [v, set, done] = useDraft('groom', g), f = (k, l, ph) => html`<${Text} id=${'g-' + k} label=${l} ph=${ph} area value=${v[k]} onChange=${x => set(p => ({ ...p, [k]: x }))} />`;
  return html`<${Sec} title="Grooming preferences"><div class="fields">${f('hair', 'Hair', 'e.g. low taper, two fingers on top')}${f('beard', 'Beard', 'e.g. 5 mm, natural neckline')}${f('skin', 'Skin', 'e.g. sensitive, fragrance-free only')}${f('routine', 'Routine and frequency', 'e.g. haircut every four weeks')}</div><button class="btn" onClick=${async () => { if (await act(saveMe({ grooming: v }), 'Saved.')) done(); }}>Save preferences</button><//>`;
}
