import { html, render, useState, useEffect, useErrorBoundary, cx } from './lib.js';
import { connect, state, useStore } from './store.js';
import { install } from './local.js';
import * as online from './online.js';
import { drafts } from './model.js';
import { Icon, Toasts, session, Modal, Busy, Empty } from './ui.js';
import { Dashboard } from './views/dashboard.js';
import { Wardrobe } from './views/wardrobe.js';
import { Item, Edit } from './views/item.js';
import { Add } from './views/add.js';
import { Profile } from './views/profile.js';
import { Outfits, Outfit } from './views/outfits.js';
import { Shopping } from './views/shopping.js';
import { History } from './views/history.js';
import { Appearance } from './views/appearance.js';
import { Catalog } from './views/catalog.js';
import { Settings } from './views/settings.js';
import { Accept, useOnline } from './views/online.js';

const NAV = [['home', 'Dashboard', 'home'], ['wardrobe', 'My Wardrobe', 'hanger'], ['catalog', 'Catalog', 'search'], ['fit-profile', 'My Fit Profile', 'ruler'], ['outfits', 'Outfit Studio', 'outfit'], ['shopping', 'Shopping Assistant', 'bag'], ['fit-history', 'Fit History', 'chart'], ['appearance', 'My Appearance', 'face'], ['preferences', 'Settings', 'gear']];
const TOP = [['wardrobe', 'Wardrobe'], ['catalog', 'Catalog'], ['outfits', 'Outfits'], ['shopping', 'Shopping'], ['fit-profile', 'Fit profile'], ['fit-history', 'Fit history'], ['appearance', 'Appearance']];
const VIEWS = { home: Dashboard, wardrobe: Wardrobe, add: Add, catalog: Catalog, 'fit-profile': Profile, outfits: Outfits, shopping: Shopping, 'fit-history': History, appearance: Appearance, preferences: Settings };
const parse = () => { const h = location.hash.slice(1), m = h.match(/^(item|edit|outfit)-(.+)$/); return m ? { v: m[1], id: m[2] } : { v: VIEWS[h] ? h : 'home' }; };
const PARENT = { item: 'wardrobe', edit: 'wardrobe', add: 'wardrobe', outfit: 'outfits' };

// A connecting link holds a key, so it leaves the address bar at once.
const takeInvite = () => { const h = location.hash; if (!globalThis.claude?.local || !h.startsWith('#wardrobe=')) return ''; history.replaceState(null, '', location.pathname + location.search + '#preferences'); return h; };
let invited = '';

function View({ r }) {
  const [err, reset] = useErrorBoundary(e => console.error(e));
  if (err) return html`<${Empty} title="Something went wrong on this page" text="Your saved records are safe."><button class="btn" onClick=${reset}>Try again</button><a class="btn ghost" href="#home" onClick=${reset}>Dashboard</a><//>`;
  if (r.v === 'item') return html`<${Item} id=${r.id} />`; if (r.v === 'edit') return html`<${Edit} id=${r.id} />`; if (r.v === 'outfit') return html`<${Outfit} id=${r.id} />`;
  const V = VIEWS[r.v]; return html`<${V} />`;
}
function App() {
  useStore();
  const net = useOnline(), [ask, setAsk] = useState(invited), [r, set] = useState(parse), [more, setMore] = useState(false), at = PARENT[r.v] || r.v, wait = state.phase === 'ready' ? drafts().length : 0;
  useEffect(() => { const f = () => { const i = takeInvite(); if (i) setAsk(i); set(parse()); setMore(false); scrollTo(0, 0); }; addEventListener('hashchange', f); set(parse()); return () => removeEventListener('hashchange', f); }, []);
  const link = ([h, l, i]) => html`<a href=${'#' + h} aria-current=${at === h ? 'page' : null}><${Icon} n=${i} /><span>${l}</span></a>`;
  return html`<a class="skip" href="#main" onClick=${e => { e.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
  <header class=${cx('bar', r.v === 'home' && 'onhero')}><a class="mark" href="#home" aria-current=${at === 'home' ? 'page' : null}>My Style</a><nav aria-label="Main">${TOP.map(([h, l]) => html`<a key=${h} href=${'#' + h} aria-current=${at === h ? 'page' : null}>${l}</a>`)}</nav><a class="icon" href="#preferences" aria-label=${net.state === 'trouble' ? 'Settings. Your online wardrobe needs attention' : 'Settings'} aria-current=${at === 'preferences' ? 'page' : null}>${net.state === 'trouble' && html`<i class="dot"></i>`}<${Icon} n="gear" /></a><a class="btn" href="#add"><${Icon} n="plus" />Add clothes${wait ? html` <i class="count">${wait}</i>` : ''}</a></header>
  <main id="main" tabindex="-1" class=${r.v === 'home' ? 'home' : null}>${state.phase === 'ready' ? html`<${View} r=${r} key=${r.v + (r.id || '')} />` : state.phase === 'offline' ? html`<${Empty} title="Your wardrobe can’t be opened" text=${state.error} />` : html`<div class="loading"><${Busy}>${state.phase === 'slow' ? 'Still opening your wardrobe. The connection is slow, and nothing has been lost.' : 'Opening your wardrobe…'}<//></div>`}</main>
  <nav class="tabs" aria-label="Main">${[['home', 'Home', 'home'], ['wardrobe', 'Wardrobe', 'hanger']].map(link)}<a class="add" href="#add" aria-label="Add clothes"><${Icon} n="plus" /></a>${link(['outfits', 'Outfits', 'outfit'])}<button aria-expanded=${more} aria-current=${['catalog', 'fit-profile', 'shopping', 'fit-history', 'appearance', 'preferences'].includes(at) ? 'page' : null} onClick=${() => setMore(true)}><${Icon} n="more" /><span>More</span></button></nav>
  ${more && html`<${Modal} title="More" onClose=${() => setMore(false)}><nav class="morenav">${NAV.filter(n => !['home', 'wardrobe', 'outfits'].includes(n[0])).map(link)}</nav><//>`}${ask && html`<${Accept} text=${ask} onClose=${() => setAsk('')} />`}<${Toasts} />`;
}
const start = saved => {
  if (saved?.drafts) { session.drafts = saved.drafts; Object.assign(session.wardrobe, saved.wardrobe); session.cat = saved.cat; session.shop = saved.shop && { ...saved.shop, files: [] }; session.outfits = saved.outfits; }
  const box = document.getElementById('app'); box.textContent = ''; render(html`<${App} />`, box); connect();
};
await install();
invited = takeInvite();
if (globalThis.claude?.local) online.start();
const hot = globalThis.claude?.hot;
hot?.snapshot?.(() => JSON.parse(JSON.stringify({ ...session, shop: session.shop && { ...session.shop, files: [] } })));
hot?.ready ? hot.ready(start) : start(hot?.data);
