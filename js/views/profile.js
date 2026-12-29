import { html, useState, plural, arr, fmtDay } from '../lib.js';
import { useStore, all, me, saveMe } from '../store.js';
import { owned, groupOf, titleOf, sizeOf } from '../model.js';
import { PREFS, GROUPS, QUESTIONS } from '../schema.js';
import { insights, summary, latest } from '../fit.js';
import { Head, Sec, Seg, Text, Card, Note, Empty, ItemPhoto, act, useDraft, Stars } from '../ui.js';
import { Rate } from './item.js';

export function Profile() {
  useStore();
  const p = me(), items = owned(), revs = all('reviews'), [g, setG] = useState('top'), [rate, setRate] = useState(null), [body, setBody, done] = useDraft('body', () => ({ height: p.height, weight: p.weight, notes: p.notes }));
  const ins = insights(items, revs, groupOf, g), everything = insights(items, revs, groupOf), refs = items.filter(i => i.reference), todo = items.filter(i => !latest(revs, i.id) && groupOf(i) !== 'accessory');
  const setPref = (k, v) => { const cur = me(), before = cur.prefs[g]?.[k] || null, prefs = { ...cur.prefs, [g]: { ...cur.prefs[g], [k]: v } }; act(saveMe({ prefs, history: [...arr(cur.history).slice(-200), { at: Date.now(), g, k, from: before, to: v }] })); };
  const prefs = p.prefs[g] || {};
  const says = [prefs.arms === 'Tight and fitted' && 'fitted arms', /Wide/.test(prefs.shoulders || '') && 'broad shoulders', prefs.chest === 'Regular' && prefs.waist === 'Regular' && 'a regular fit everywhere else'].filter(Boolean);
  return html`<${Head} title="My Fit Profile" sub="Built from clothes you already own. No body measurements needed." />
  <div class="statement">${everything.count ? html`<p>${summary(everything)}</p><small>Based on ${plural(everything.count, 'rated piece')} and ${plural(refs.length, 'reference')}.</small>` : html`<p>Rate the fit of a few favorites and this page starts to describe what works on you.</p>`}</div>
  <${Sec} title="How I like things to fit" sub="Each kind of clothing keeps its own preferences. Nothing carries over from shirts to trousers.">
    <${Seg} label="Clothing kind" value=${g} opts=${['top', 'bottom', 'outer'].map(k => [k, k === 'top' ? 'Shirts and tops' : GROUPS[k]])} onChange=${setG} />
    <div class="quiz">${PREFS[g].map(([k, l, o]) => html`<div key=${g + k}><span>${l}</span><${Seg} label=${l} clear value=${prefs[k] ?? null} opts=${prefs[k] && !o.includes(prefs[k]) ? [prefs[k], ...o] : o} onChange=${v => setPref(k, v)} /></div>`)}</div>
    ${g === 'top' && says.length > 1 && html`<p class="muted">Overall: ${says.join(', ')}.</p>`}<//>
  <${Sec} title=${`What works in ${g === 'top' ? 'tops' : GROUPS[g].toLowerCase()}`}>${ins.count ? html`<div class="three">${[['Brands', ins.brands], ['Sizes', ins.sizes], ['Cuts', ins.cuts]].map(([t, l]) => html`<div><h3>${t}</h3>${l.length ? html`<ul class="rank">${l.slice(0, 5).map(b => html`<li><span>${b.name}${t === 'Brands' && b.topSize ? html` <small>best in ${b.topSize}</small>` : ''}</span><${Stars} value=${b.avg} /><small>${plural(b.n, 'piece')}</small></li>`)}</ul>` : html`<p class="muted">Add ${t.toLowerCase()} to your records.</p>`}</div>`)}</div>` : html`<${Note}>Nothing rated here yet.<//>`}<//>
  <${Sec} title="Best-fitting references" sub="New clothes are compared with these first.">${refs.length ? html`<div class="grid five">${refs.map(i => html`<${Card} key=${i.id} item=${i} />`)}</div>` : html`<${Empty} shape="shirt" title="No references yet" text="Open the piece that fits you best and choose “Mark as best fit”. Its brand, size, cut and measurements become your yardstick."><a class="btn ghost" href="#wardrobe">Find one in my wardrobe</a><//>`}<//>
  ${todo.length > 0 && html`<${Sec} title="Still to rate" sub=${`${plural(todo.length, 'piece')} without fit feedback.`}><div class="strip scroll">${todo.slice(0, 14).map(i => html`<button class="mini-card" key=${i.id} onClick=${() => setRate(i)}><div class="pic"><${ItemPhoto} item=${i} /></div><span>${titleOf(i)}</span><small>${sizeOf(i) || 'Size not set'}</small></button>`)}</div><//>`}
  <${Sec} title="About me" sub="Optional. The app never needs chest, waist or inseam figures from you."><div class="fields"><${Text} id="b-h" label="Height" ph="e.g. 5′10″ or 178 cm" value=${body.height} onChange=${v => setBody(b => ({ ...b, height: v }))} /><${Text} id="b-w" label="Weight" ph="e.g. 165 lb or 75 kg" value=${body.weight} onChange=${v => setBody(b => ({ ...b, weight: v }))} /><${Text} id="b-n" label="Anything else about how clothes fit me" area wide value=${body.notes} onChange=${v => setBody(b => ({ ...b, notes: v }))} /></div><button class="btn" onClick=${async () => { if (await act(saveMe(body), 'Saved.')) done(); }}>Save</button><//>
  ${rate && html`<${Rate} it=${rate} onClose=${() => setRate(null)} />`}`;
}
