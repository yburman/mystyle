import { html, useState, useRef, useEffect, plural, arr, cx, today, agoText, fmtDay } from '../lib.js';
import { useStore, all, byId, put, patch, remove, settings, me } from '../store.js';
import { owned, groupOf, titleOf } from '../model.js';
import { OCCASIONS, GROUPS, GROUP_ONE } from '../schema.js';
import { latest, score } from '../fit.js';
import { ai, suggestOutfits, weatherFor, aiSay } from '../ai.js';
import { quickOutfits } from '../match.js';
import { Head, Sec, Board, Empty, Icon, ItemPicker, Chips, Stars, Text, Busy, Note, Confirm, ItemPhoto, act, toast, useDraft, session, go, Seg } from '../ui.js';

const WEATHER = ['Hot', 'Warm', 'Mild', 'Cool', 'Cold', 'Rainy'];
export const rated = () => { const r = all('reviews'); return owned().map(i => ({ ...i, _score: score(latest(r, i.id)) })); };
export const outfitRating = id => all('outfitReviews').filter(r => r.outfitId === id && r.rating).sort((a, b) => a.at - b.at).at(-1)?.rating || 0;
const last = o => [...arr(o.wears)].sort().at(-1);
const live = o => arr(o.items).map(id => byId('items', id)).filter(Boolean);

export function Outfits() {
  useStore();
  const st = (session.outfits ||= { occasion: 'Everyday', weather: '', text: '', request: '', ideas: [], show: 'all' }), [, tick] = useState(0), set = p => { Object.assign(st, p); alive.current && tick(n => n + 1); };
  const alive = useRef(true), ctl = useRef(), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [can, setCan] = useState(null), [swap, setSwap] = useState(null);
  useEffect(() => { alive.current = true; ai().then(a => alive.current && setCan(a)); return () => { alive.current = false; ctl.current?.abort(); }; }, []);
  const items = rated(), saved = all('outfits').sort((a, b) => (b.created || 0) - (a.created || 0)), enough = items.filter(i => ['top', 'bottom', 'outer'].includes(groupOf(i))).length >= 2;
  const tried = () => [...st.ideas.map(o => o.items), ...saved.map(o => o.items)].slice(-25);
  const quick = () => { const l = quickOutfits(items, st.occasion, st.weather, tried()); set({ ideas: l.length ? l : st.ideas }); setErr(l.length ? '' : 'No new combination was found. Add a few more tops or bottoms.'); };
  const ask = async () => {
    setErr(''); setBusy('Styling from your wardrobe…'); ctl.current = new AbortController();
    try {
      const loved = saved.filter(o => o.favorite || outfitRating(o.id) >= 4).slice(0, 8).map(o => live(o).map(titleOf)), p = me().prefs;
      const l = await suggestOutfits({ items, occasion: st.occasion, weather: st.text || st.weather, request: st.request, prefs: p, loved, avoid: tried(), signal: ctl.current.signal });
      if (l.length) set({ ideas: l }); else setErr(`Claude didn’t find a combination that suits ${st.occasion.toLowerCase()} in what you own.`);
    } catch (e) { if (e?.code !== 'cancelled') setErr(aiSay(e)); }
    alive.current && setBusy('');
  };
  const weather = async () => { const { city } = settings(); if (!city) return toast('Add your city in Settings first.', { label: 'Settings', run: () => go('preferences') }); setBusy(`Checking the weather in ${city}…`); setErr(''); ctl.current = new AbortController(); try { const w = await weatherFor(city, ctl.current.signal); set({ weather: w.feel, text: w.text }); } catch (e) { if (e?.code !== 'cancelled') setErr(aiSay(e)); } alive.current && setBusy(''); };
  const save = async (o, n) => { let id; if (await act(put('outfits', { name: o.name, items: o.items, why: o.why, by: o.by, occasion: st.occasion, weather: st.weather, wears: [] }).then(x => (id = x)))) { set({ ideas: st.ideas.map((x, i) => (i === n ? { ...x, saved: id } : x)) }); toast('Outfit saved.', { label: 'Open', run: () => go('outfit-' + id) }); } };
  const shown = saved.filter(o => st.show === 'all' || (st.show === 'fav' ? o.favorite : st.show === 'worn' ? last(o) : o.occasion === st.show)); if (st.show === 'worn') shown.sort((a, b) => last(b).localeCompare(last(a)));
  return html`<${Head} title="Outfit Studio" sub="Every combination uses only clothes you own."><a class="btn ghost" href="#outfit-new"><${Icon} n="plus" />Build my own</a><//>
  ${!enough ? html`<${Empty} shape="blazer" title="A few more pieces first" text="Once your wardrobe has at least a top and a bottom, you can build outfits or ask for ideas."><a class="btn" href="#add">Add clothes</a><//>` : html`
  <div class="brief"><div><span class="lab">Where are you going?</span><div class="chips">${OCCASIONS.map(o => html`<button aria-pressed=${st.occasion === o} onClick=${() => set({ occasion: o })}>${o}</button>`)}</div></div>
    <div><span class="lab">Weather</span><div class="chips">${WEATHER.map(o => html`<button aria-pressed=${st.weather === o} onClick=${() => set({ weather: st.weather === o ? '' : o, text: '' })}>${o}</button>`)}${can?.web && html`<button class="plain" disabled=${!!busy} onClick=${weather}><${Icon} n="sun" />Check today’s weather</button>`}</div>${st.text && html`<p class="muted">${st.text}</p>`}</div>
    ${can && html`<${Text} id="o-req" label="Anything specific?" ph="e.g. build it around my navy blazer" value=${st.request} onChange=${v => set({ request: v })} />`}
    <div class="row">${can && html`<button class="btn" disabled=${!!busy} onClick=${ask}><${Icon} n="spark" />${st.ideas.length ? 'More ideas' : 'Suggest outfits'}</button>`}<button class=${can ? 'btn ghost' : 'btn'} disabled=${!!busy} onClick=${quick}><${Icon} n="swap" />Quick match</button></div></div>
  ${busy && html`<${Busy} onStop=${() => ctl.current?.abort()}>${busy}<//>`}${err && html`<${Note} tone="warn">${err}<//>`}
  ${st.ideas.length > 0 && html`<${Sec} title=${`Ideas for ${st.occasion.toLowerCase()}`} sub="Tap any piece to swap it."><div class="looks">${st.ideas.map((o, n) => html`<article class="look" key=${n + o.name}><${Board} items=${live(o)} onPick=${i => setSwap({ n, i })} /><div class="cap"><h3>${o.name}</h3><p>${o.why}</p><small>${o.by === 'Claude' ? 'Suggested by Claude' : 'Matched by color, style and rating'}</small><button class="btn ghost" disabled=${!!o.saved} onClick=${() => save(o, n)}>${o.saved ? 'Saved' : 'Save outfit'}</button></div></article>`)}</div><//>`}`}
  ${saved.length > 0 && html`<${Sec} title="Saved outfits"><div class="chips">${[['all', 'All'], ['fav', 'Favorites'], ['worn', 'Recently worn'], ...OCCASIONS.filter(o => saved.some(s => s.occasion === o)).map(o => [o, o])].map(([k, l]) => html`<button aria-pressed=${st.show === k} onClick=${() => set({ show: k })}>${l}</button>`)}</div>${shown.length ? html`<div class="looks saved">${shown.map(o => html`<${OutfitCard} key=${o.id} o=${o} />`)}</div>` : html`<p class="muted">None yet.</p>`}<//>`}
  ${swap && html`<${ItemPicker} title=${`Replace ${titleOf(swap.i)}`} items=${items.filter(i => groupOf(i) === groupOf(swap.i) && !st.ideas[swap.n].items.includes(i.id))} onClose=${() => setSwap(null)} onPick=${i => { set({ ideas: st.ideas.map((o, n) => (n === swap.n ? { ...o, saved: null, items: o.items.map(x => (x === swap.i.id ? i.id : x)) } : o)) }); setSwap(null); }} />`}`;
}
export const OutfitCard = ({ o }) => html`<a class="look" href=${'#outfit-' + o.id}><${Board} small items=${live(o)} /><div class="cap"><h3>${o.name}</h3><small>${[o.occasion, last(o) && `worn ${agoText(last(o))}`].filter(Boolean).join(' · ')}</small>${outfitRating(o.id) ? html`<${Stars} value=${outfitRating(o.id)} />` : null}</div>${o.favorite && html`<span class="heart"><${Icon} n="heart" fill /></span>`}</a>`;

export function Outfit({ id }) {
  useStore();
  const o = id === 'new' ? null : byId('outfits', id);
  if (id !== 'new' && !o) return html`<${Empty} shape="blazer" title="This outfit is gone" text="It may have been deleted on another device."><a class="btn" href="#outfits">Outfit Studio</a><//>`;
  return html`<${Editor} key=${id} o=${o} />`;
}
function Editor({ o }) {
  const [v, set, done] = useDraft('outfit-' + (o?.id || 'new'), o || { name: '', items: [], occasion: '', notes: '' }), [pick, setPick] = useState(null), [del, setDel] = useState(false), [note, setNote] = useState(''), [stars, setStars] = useState(0);
  const up = p => set(x => ({ ...x, ...p })), items = owned(), chosen = arr(v.items).map(i => byId('items', i)).filter(Boolean), dirty = !o || ['name', 'occasion', 'notes'].some(k => (v[k] || '') !== (o[k] || '')) || v.items.join() !== o.items.join();
  const save = async () => { let nid; const cur = o && byId('outfits', o.id); if (await act(put('outfits', { wears: [], by: 'Me', ...cur, name: v.name.trim() || chosen.slice(0, 2).map(titleOf).join(' and '), items: v.items, occasion: v.occasion, notes: v.notes }).then(x => (nid = x)), 'Outfit saved.')) { done(); go('outfit-' + nid); } };
  const revs = o ? all('outfitReviews').filter(r => r.outfitId === o.id).sort((a, b) => b.at - a.at) : [], worn = arr(o?.wears).includes(today());
  const wear = async () => { if (await act(patch('outfits', o.id, { wears: [...arr(o.wears), today()] }), 'Logged for today, with each piece.')) for (const i of arr(o.items).map(i => byId('items', i)).filter(i => i && !arr(i.wears).includes(today()))) await act(patch('items', i.id, { wears: [...arr(i.wears), today()] })); };
  return html`<div class="crumb"><a href="#outfits"><${Icon} n="back" />Outfit Studio</a></div><${Head} title=${o ? o.name : 'Build an outfit'} sub=${o?.why || (o ? '' : 'Choose pieces for each slot.')}>${o && html`<button class="btn ghost" aria-pressed=${!!o.favorite} onClick=${() => act(patch('outfits', o.id, { favorite: !o.favorite }))}><${Icon} n="heart" fill=${o.favorite} />${o.favorite ? 'Favorite' : 'Add to favorites'}</button><button class="btn" disabled=${worn} onClick=${wear}>${worn ? 'Worn today' : 'Wore it today'}</button>`}<//>
  <div class="studio"><div><${Board} items=${chosen} onPick=${i => setPick({ g: groupOf(i), old: i })} /></div><div>
    <div class="slots">${Object.keys(GROUPS).map(g => { const here = chosen.filter(i => groupOf(i) === g); return html`<div key=${g}><span class="lab">${GROUP_ONE[g]}</span>${here.map(i => html`<div class="slot"><div class="pic"><${ItemPhoto} item=${i} /></div><span>${titleOf(i)}</span><button class="icon" aria-label=${`Replace ${titleOf(i)}`} onClick=${() => setPick({ g, old: i })}><${Icon} n="swap" /></button><button class="icon" aria-label=${`Remove ${titleOf(i)}`} onClick=${() => up({ items: v.items.filter(x => x !== i.id) })}><${Icon} n="x" /></button></div>`)}${(!here.length || ['top', 'accessory', 'outer'].includes(g)) && html`<button class="link" onClick=${() => setPick({ g })}><${Icon} n="plus" />${here.length ? 'Add another' : `Choose ${g === 'shoes' ? 'shoes' : g === 'accessory' || g === 'outer' ? (g === 'outer' ? 'a layer' : 'an accessory') : 'a ' + GROUP_ONE[g].toLowerCase()}`}</button>`}</div>`; })}</div>
    <div class="fields"><${Text} id="of-n" label="Name" ph="e.g. Friday dinner" value=${v.name} onChange=${x => up({ name: x })} /><${Text} id="of-o" label="Occasion" opts=${OCCASIONS} value=${v.occasion} onChange=${x => up({ occasion: x })} /><${Text} id="of-t" label="Notes" area wide value=${v.notes} onChange=${x => up({ notes: x })} /></div>
    <div class="row"><button class="btn" disabled=${!dirty || !v.items.length} onClick=${save}>${o ? 'Save changes' : 'Save outfit'}</button>${o && html`<button class="btn ghost red" onClick=${() => setDel(true)}>Delete</button>`}</div></div></div>
  ${o && html`<${Sec} title="How did it wear?"><div class="ratebox"><${Stars} value=${stars} onChange=${setStars} /><input id="or-n" aria-label="Note" placeholder="A note for next time" value=${note} onInput=${e => setNote(e.target.value)} /><button class="btn ghost" disabled=${!stars && !note.trim()} onClick=${async () => { if (await act(put('outfitReviews', { outfitId: o.id, at: Date.now(), rating: stars || null, note: note.trim() }), 'Rating saved.')) { setStars(0); setNote(''); } }}>Save rating</button></div>${revs.length > 0 && html`<ul class="log">${revs.map(r => html`<li key=${r.id}><time>${fmtDay(r.at)}</time>${r.rating ? html`<${Stars} value=${r.rating} />` : null}<span>${r.note}</span></li>`)}</ul>`}${arr(o.wears).length > 0 && html`<p class="muted">Worn ${plural(o.wears.length, 'time')}, last ${agoText(last(o))}.</p>`}<//>`}
  ${pick && html`<${ItemPicker} title=${pick.old ? `Replace ${titleOf(pick.old)}` : GROUPS[pick.g]} selected=${v.items} items=${items.filter(i => groupOf(i) === pick.g)} onClose=${() => setPick(null)} onPick=${i => { const l = v.items.filter(x => x !== i.id || x === pick.old?.id); up({ items: pick.old ? l.map(x => (x === pick.old.id ? i.id : x)) : [...l, i.id] }); setPick(null); }} />`}
  ${del && html`<${Confirm} title="Delete this outfit?" text="The clothes stay in your wardrobe. The outfit and its ratings are removed." yes="Delete" onClose=${() => setDel(false)} onYes=${async () => { for (const r of revs) await act(remove('outfitReviews', r.id)); if (await act(remove('outfits', o.id), 'Outfit deleted.')) go('outfits'); }} />`}`;
}
