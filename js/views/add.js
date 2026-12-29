// Add clothes: photos go straight to private storage as drafts, so a batch started
// on a phone can be scanned and reviewed later on any device.
import { html, useState, useRef, useEffect, plural, cx, clone } from '../lib.js';
import { useStore, state, put, patch, byId, uploadPhoto, readBlob, deleteItem, dropPhotos, upsertBrand } from '../store.js';
import { drafts, titleOf, catOf } from '../model.js';
import { PHOTO_KINDS } from '../schema.js';
import { ai, scanGarment, aiSay } from '../ai.js';
import { RecordForm, cleanRecord } from '../record.js';
import { Icon, Img, Head, Files, Drop, Seg, Busy, Note, Empty, act, toast, useDraft, go, ItemPhoto, Confirm, session } from '../ui.js';

const scanning = new Map();                 // draft id -> AbortController, kept across navigation
export function Add() {
  useStore();
  const [mode, setMode] = useState(session.addMode || 'each'), [up, setUp] = useState(null), [cur, setCur] = useState(null), [, tick] = useState(0), [err, setErr] = useState(''), [hasAi, setHasAi] = useState(null), [ask, setAsk] = useState(null);
  const alive = useRef(true), re = () => alive.current && tick(n => n + 1);
  useEffect(() => { alive.current = true; ai().then(a => alive.current && setHasAi(!!a?.images)); return () => { alive.current = false; }; }, []);
  const list = drafts(), open = list.find(d => d.id === cur) || (cur === null ? null : list[0]);
  const pick = async files => {
    const groups = mode === 'each' ? files.map(f => [f]) : [files]; let n = 0; const bad = []; setErr('');
    for (const g of groups) {
      const photos = [];
      for (const [x, f] of g.entries()) { setUp({ n: ++n, of: files.length }); try { photos.push(await uploadPhoto(f, x ? (x === 1 ? 'back' : x === 2 ? 'label' : 'extra') : 'front')); } catch (e) { bad.push(e?.code === 'undecodable' ? e.message : 'A photo didn’t upload.'); if (['no_assets', 'quota_or_state'].includes(e?.code)) { await act(Promise.reject(e)); setUp(null); return; } } }
      if (photos.length && !(await act(put('items', { draft: true, photos, owned: true, src: {} })))) await dropPhotos(photos);
    }
    setUp(null); if (bad.length) setErr([...new Set(bad)].join(' ')); toast(`${plural(n - bad.length, 'photo')} added.`);
  };
  const scan = async id => {
    const d = byId('items', id); if (!d || scanning.has(id)) return;
    const c = new AbortController(); scanning.set(id, c); re();
    try {
      const blobs = await Promise.all(d.photos.map(p => readBlob(p.id))), r = await scanGarment(blobs, c.signal), now = byId('items', id);
      if (!now) return;
      const mine = Object.keys(r.values).filter(k => now[k] == null || now[k] === '' || now.src?.[k]);   // never overwrite what was typed
      const add = Object.fromEntries(mine.map(k => [k, r.values[k]]));
      await patch('items', id, { ...add, src: { ...now.src, ...Object.fromEntries(mine.map(k => [k, r.src[k]])) }, scan: { at: Date.now(), questions: r.questions, sure: r.sure, empty: !mine.length }, photos: now.photos.map((p, n) => ({ ...p, kind: r.kinds[n] || p.kind })) });
      delete session.drafts['add-' + id];
      return true;
    } catch (e) { if (e?.code !== 'cancelled') setErr(aiSay(e)); return false; } finally { scanning.delete(id); re(); }
  };
  const scanAll = async () => { setErr(''); for (const d of drafts().filter(d => !d.scan)) { if (!(await scan(d.id))) break; if (!alive.current) break; } };
  const merge = async (a, b) => { if (await act(patch('items', a.id, { photos: [...a.photos, ...b.photos.map(p => (p.kind === 'front' ? { ...p, kind: 'extra' } : p))], scan: null }))) { const { remove } = await import('../store.js'); await act(remove('items', b.id), 'Combined into one garment.'); } };
  if (open) return html`<${Review} key=${open.id + (open.scan?.at || '')} d=${open} left=${list.length} busy=${scanning.has(open.id)} hasAi=${hasAi} err=${err} onScan=${() => { setErr(''); scan(open.id); }} onStop=${() => scanning.get(open.id)?.abort()} onBack=${() => setCur(null)} onNext=${() => { const n = list[list.findIndex(x => x.id === open.id) + 1] || list.find(x => x.id !== open.id); setErr(''); setCur(n ? n.id : null); return n; }} />`;
  const unscanned = list.filter(d => !d.scan).length;
  return html`<${Head} title="Add clothes" sub="Photos first. Details can be filled in for you, and you check them before anything joins your wardrobe." />
    <a class="banner cat" href="#catalog"><span><b>No photos to hand?</b> Pick your clothes from a catalog of brands and basics, many at a time.</span><${Icon} n="next" /></a><div class="modes"><${Seg} label="How the photos are grouped" value=${mode} opts=${[['each', 'Each photo is a different garment'], ['one', 'All photos show one garment']]} onChange=${m => { session.addMode = m; setMode(m); }} /></div>
    <${Drop} onPick=${pick} class="big">${up ? html`<${Busy}>Storing photo ${up.n} of ${up.of} privately…<//>` : html`<${Icon} n="camera" /><h2>${mode === 'each' ? 'Add a stack of clothes' : 'Add one garment'}</h2><p>${mode === 'each' ? 'Choose as many photos as you like, one per garment.' : 'Front, back and the brand label work best.'}</p><${Files} multiple disabled=${!state.canUpload} onPick=${pick}>Choose photos<//>${!state.canUpload && html`<small>Opening photo storage…</small>`}<button class="link" onClick=${async () => { const x = {}; if (await act(put('items', { draft: true, photos: [], owned: true, src: {} }).then(i => (x.id = i)))) setCur(x.id); }}>Add without a photo</button>`}<//>
    ${err && html`<${Note} tone="warn">${err}<//>`}
    ${list.length > 0 && html`<section class="sec"><div class="sechead"><h2>${plural(list.length, 'garment')} to review</h2><div class="row">${hasAi && unscanned > 0 && html`<button class="btn ghost" disabled=${scanning.size > 0} onClick=${scanAll}><${Icon} n="spark" />${scanning.size ? 'Identifying…' : `Identify ${unscanned === 1 ? 'it' : `all ${unscanned}`}`}</button>`}<button class="btn" onClick=${() => setCur(list[0].id)}>Start reviewing</button></div></div>
      ${hasAi === false && html`<${Note}>Photo identification isn’t available in this view. You can still fill in each record by hand.<//>`}
      <div class="grid drafts">${list.map((d, n) => html`<article class="card" key=${d.id}><button class="cardbtn" onClick=${() => setCur(d.id)}><div class="pic"><${ItemPhoto} item=${d} />${scanning.has(d.id) && html`<span class="tag"><span class="spin"></span>Identifying</span>`}${d.photos?.length > 1 && html`<span class="tag r">${d.photos.length} photos</span>`}</div><div class="cap"><b>${d.scan ? 'Ready to check' : 'New'}</b><span>${d.name || d.category || 'Not identified yet'}</span></div></button><div class="row mini">${n > 0 && html`<button class="link" onClick=${() => merge(list[n - 1], d)}>Same garment as previous</button>`}<button class="link red" onClick=${() => setAsk(d)}>Remove</button></div></article>`)}</div></section>`}
    ${ask && html`<${Confirm} title="Remove this draft?" text="Its photos will be deleted." yes="Remove" onClose=${() => setAsk(null)} onYes=${() => act(deleteItem(ask.id))} />`}`;
}

function Review({ d, left, busy, hasAi, err, onScan, onStop, onBack, onNext }) {
  const [v, set, done] = useDraft('add-' + d.id, d), [b, setB] = useState(''), [warn, setWarn] = useState('');
  const save = async next => {
    if (!v.category) { setWarn('Choose a category so this piece goes on the right shelf.'); document.getElementById('f-category')?.focus(); return; }
    setB('Saving…'); const cur = byId('items', d.id) || d, { draft, scan, ...rest } = cleanRecord(v);
    const ok = await act(put('items', { ...rest, photos: cur.photos, id: d.id, created: Date.now() }), 'Added to your wardrobe.'); if (ok && v.brand) await act(upsertBrand(v.brand)); setB('');
    if (ok) { done(); scrollTo(0, 0); if (next === 'item' || !onNext()) go('item-' + d.id); }
  };
  const more = async files => { const add = []; for (const f of files) { setB('Storing photo…'); try { add.push(await uploadPhoto(f, 'extra')); } catch (e) { await act(Promise.reject(e)); } } setB(''); if (add.length) act(patch('items', d.id, { photos: [...(byId('items', d.id)?.photos || []), ...add] })); };
  const guesses = Object.values(v.src || {}).filter(s => s === 'ai').length, blankBrand = d.scan && !v.brand;
  return html`<div class="crumb"><button class="link" onClick=${onBack}><${Icon} n="back" />All ${plural(left, 'garment')} to review</button></div><${Head} title="Check the details" sub="Correct anything that’s wrong. Blank fields can wait." />
    <div class="editwrap"><aside><div class="pic"><${ItemPhoto} item=${{ ...v, photos: d.photos }} full eager /></div>${d.photos?.length > 1 && html`<div class="thumbs">${d.photos.map(p => html`<span><${Img} id=${p.thumb || p.id} /><small>${PHOTO_KINDS[p.kind]}</small></span>`)}</div>`}<${Files} class="btn ghost" multiple disabled=${!!b} onPick=${more}><${Icon} n="camera" />Add back or label photo<//>
      ${busy ? html`<${Busy} onStop=${onStop}>Looking at your photos…<//>` : hasAi && d.photos?.length > 0 && html`<button class="btn ghost" onClick=${onScan}><${Icon} n="spark" />${d.scan ? 'Identify again' : 'Identify from photos'}</button>`}</aside>
    <div>${err && html`<${Note} tone="warn">${err}<//>`}${d.scan && !busy && html`<${Note} tone="ai">${d.scan.empty ? 'Nothing could be identified with confidence. Please fill in what you know.' : guesses ? `${plural(guesses, 'field')} marked “AI estimate” came from the photos. Editing a field makes it yours.` : 'Details were read from your photos.'}${blankBrand && html`<br /><b>The brand wasn’t legible. What is it?</b>`}${d.scan.questions?.map(q => html`<br />${q}`)}<//>`}
      ${warn && html`<${Note} tone="warn">${warn}<//>`}<${RecordForm} value=${v} onChange=${x => { setWarn(''); set(x); }} />
      <div class="savebar"><button class="btn ghost" disabled=${!!b} onClick=${() => save('item')}>Save and rate the fit</button><button class="btn" disabled=${!!b || busy} onClick=${() => save()}>${b || (left > 1 ? 'Save and next' : 'Save to wardrobe')}</button></div></div></div>`;
}
