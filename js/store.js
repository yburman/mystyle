// Data layer. Everything the app reads or writes goes through here, so another
// backend (Supabase, for example) only has to replace `connect` and the blob calls.
import { photoUrl } from './catalog.js';
import { useState, useEffect, clone, uid } from './lib.js';

export const COLLECTIONS = ['profile', 'brands', 'items', 'measurements', 'reviews', 'outfits', 'outfitReviews', 'wishlist', 'appearance'];
const root = 'mystyle/v1/';               // mystyle/v1/<collection>/<id>

export const state = { phase: 'loading', error: '', data: Object.fromEntries(COLLECTIONS.map(c => [c, []])), canUpload: false };
const subs = new Set();
let db = null, assets = null, queued = false;
const emit = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; subs.forEach(f => f()); }); } };

export function useStore() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); subs.add(f); f(); return () => subs.delete(f); }, []);
  return state.data;
}
export const all = c => state.data[c];
export const byId = (c, id) => state.data[c].find(d => d.id === id);

const use = (name, ms) => Promise.race([
  Promise.resolve(globalThis.claude?.use?.(name) ?? null).catch(() => null),
  new Promise(r => setTimeout(() => r(null), ms)),
]);

export async function connect() {
  db = await use('db', 25000);
  if (!db) { state.phase = 'offline'; state.error = 'Private storage did not open. Reload this page, and check that your browser isn’t in private mode.'; return emit(); }
  use('assets', 60000).then(a => { assets = a; state.canUpload = !!a; emit(); });
  const waiting = new Set(COLLECTIONS);
  const slow = setTimeout(() => { if (waiting.size && state.phase === 'loading') { state.phase = 'slow'; emit(); } }, 10000);
  for (const c of COLLECTIONS) {
    db.collection(root + c).onSnapshot(snap => {
      state.data[c] = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      if (!snap.metadata.fromCache) waiting.delete(c);
      if (!waiting.size) { clearTimeout(slow); state.phase = 'ready'; state.error = ''; }
      emit();
    }, e => { clearTimeout(slow); state.phase = 'offline'; state.error = 'The connection to your private storage closed (' + (e?.code || 'unknown') + '). Reload to continue.'; emit(); });
  }
}

export const say = code => ({
  quota_exceeded: 'Your storage is full. Delete some photos or items, then try again.',
  quota_or_state: 'Photo storage is full or closed. Delete some photos, then try again.',
  resource_exhausted: 'Too many changes at once. Wait a moment, then try again.',
  too_large: 'That file is too large.', unsupported_type: 'That file type can’t be stored.',
  rate_limited: 'Too many requests. Wait a minute, then try again.',
  revoked: 'This page lost access to your data. Reload to continue.',
}[code] || 'That didn’t save. Check your connection and try again.');

// One write at a time per document; a transient failure is retried once.
const chains = new Map();
function write(path, run) {
  if (!db || state.phase !== 'ready') return Promise.reject({ code: 'not_ready', message: 'not ready' });
  const go = async () => {
    try { return await run(db.doc(path)); }
    catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); return run(db.doc(path)); }
  };
  const p = (chains.get(path) || Promise.resolve()).catch(() => {}).then(go);
  chains.set(path, p);
  return p;
}
const strip = o => { const { id, ...rest } = clone(o); return rest; };

// Replace a whole record. New records get an id and a creation time.
export async function put(c, rec) {
  const id = rec.id || uid(), now = Date.now();
  await write(root + c + '/' + id, d => d.set({ created: now, ...strip(rec), updated: now }));
  return id;
}
// Change some top-level fields of a record that exists.
export const patch = (c, id, part) => {
  const cur = byId(c, id);
  if (!cur) return Promise.reject({ code: 'missing' });
  return write(root + c + '/' + id, d => d.set({ ...strip(byId(c, id) || cur), ...clone(part), updated: Date.now() }));
};
export const remove = (c, id) => write(root + c + '/' + id, d => d.delete());

// ---- photos -------------------------------------------------------------
// A photo picked from the catalog is remembered by its shop address ("cat:…"); all others are stored privately.
export const blobUrl = (id, big) => (String(id).startsWith('cat:') ? photoUrl(id.slice(4), big) : /^[\w-]+$/.test(id || '') ? (globalThis.claude?.local ? '_blob/' : '/_blob/') + id : '');
export async function readBlob(id) { if (globalThis.claude?.local && !id.startsWith('cat:')) return globalThis.claude.local.read(id); const r = await fetch(blobUrl(id, true)); if (!r.ok) throw { code: 'missing' }; return r.blob(); }

async function draw(file, side, q) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw { code: 'undecodable', message: `“${file.name || 'That photo'}” can’t be opened by this browser. Use a JPEG, PNG or WebP copy.` }; }
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d'); g.fillStyle = '#f7f1e4'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no({ code: 'undecodable', message: 'That photo couldn’t be prepared.' })), 'image/jpeg', q));
}
// Re-encoding removes location and camera metadata before anything is stored.
export async function uploadPhoto(file, kind = 'front') {
  if (!assets) throw { code: 'no_assets', message: 'Photo storage isn’t available right now. Reload and try again.' };
  const [full, small] = await Promise.all([draw(file, 1600, 0.86), draw(file, 560, 0.82)]);
  const a = await assets.upload(full), t = full.size < 60000 ? a : await assets.upload(small);   // a small photo is its own thumbnail
  return { id: a.id, thumb: t.id, kind, at: Date.now() };
}
export async function dropPhotos(photos = []) {
  if (!assets) return;
  for (const p of photos) for (const id of new Set([p.id, p.thumb])) if (id && !id.startsWith('cat:')) await assets.delete(id).catch(() => {});
}
export const usage = async () => (assets ? (await assets.list()).usage : null);

// ---- cascades -----------------------------------------------------------
export async function deleteItem(id) {
  const it = byId('items', id);
  for (const r of all('reviews').filter(r => r.itemId === id)) await remove('reviews', r.id);
  const m = byId('measurements', id);
  if (m) { await dropPhotos(m.photos); await remove('measurements', id); }
  for (const o of all('outfits').filter(o => o.items?.includes(id))) await patch('outfits', o.id, { items: o.items.filter(x => x !== id) });
  await remove('items', id);
  await dropPhotos(it?.photos);
}
export async function wipe(onStep) {
  for (const c of COLLECTIONS) for (const d of [...all(c)]) { onStep?.(c); await remove(c, d.id); }
  if (assets) { const { assets: list } = await assets.list(); for (const a of list) { onStep?.('photos'); await assets.delete(a.id).catch(() => {}); } }
}

// ---- profile singletons ---------------------------------------------------
export const settings = () => ({ unit: 'in', currency: 'USD', city: '', categories: [], ...byId('profile', 'settings') });
export const saveSettings = p => put('profile', { ...settings(), ...p, id: 'settings' });
export const me = () => ({ prefs: {}, history: [], height: '', weight: '', notes: '', ...byId('profile', 'me') });
export const saveMe = p => put('profile', { ...me(), ...p, id: 'me' });

export async function upsertBrand(name) {
  const n = String(name || '').trim(); if (!n) return;
  const { slug } = await import('./lib.js'); const id = slug(n) || uid();
  if (!byId('brands', id)) await put('brands', { id, name: n });
}
