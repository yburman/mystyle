// Private storage inside this browser, for the app at its own address.
// It offers the same small interface the app already uses, so an online backend can take its place.
const NAME = 'my-style';
const opened = new Promise((ok, no) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('records'); r.result.createObjectStore('photos'); };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error);
});
opened.catch(() => {});
const run = async (store, mode, job) => {
  const t = (await opened).transaction(store, mode), q = job(t.objectStore(store));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onabort = t.onerror = () => no({ code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable' }); });
};
// Notes for the online copy live beside the records: what was deleted here, and what was last seen online.
export const ONLINE = 'my-style-online';
const online = () => { try { return !!localStorage.getItem(ONLINE); } catch { return false; } };
const edits = new Set(); export const onEdit = f => { edits.add(f); };
const subs = new Set(), channel = globalThis.BroadcastChannel && new BroadcastChannel(NAME), tell = () => { subs.forEach(f => f()); };
channel?.addEventListener('message', tell);
const changed = () => { tell(); channel?.postMessage(1); };

const db = {
  doc: path => ({
    set: async value => { await run('records', 'readwrite', s => { s.delete('sync/gone/' + path); return s.put(JSON.parse(JSON.stringify(value)), path); }); changed(); edits.forEach(f => f()); },
    delete: async () => { await run('records', 'readwrite', s => { if (online()) s.put(Date.now(), 'sync/gone/' + path); return s.delete(path); }); changed(); edits.forEach(f => f()); },
  }),
  collection: c => ({
    onSnapshot(f, fail) {
      const range = IDBKeyRange.bound(c + '/', c + '/\uffff');
      const go = async () => {
        try {
          const t = (await opened).transaction('records'), s = t.objectStore('records'), keys = s.getAllKeys(range), values = s.getAll(range);
          t.oncomplete = () => f({ docs: keys.result.map((k, n) => ({ id: k.slice(c.length + 1), data: () => values.result[n] })), metadata: { fromCache: false } });
        } catch (e) { fail?.(e); }
      };
      subs.add(go); go(); return () => subs.delete(go);
    },
  }),
};
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const assets = {
  async upload(blob) { const key = id(); await run('photos', 'readwrite', s => s.put(blob, key)); return { id: key, sizeBytes: blob.size }; },
  async delete(key) { await run('photos', 'readwrite', s => s.delete(key)); return { deleted: true }; },
  async list() {
    const keys = await run('photos', 'readonly', s => s.getAllKeys()), room = await navigator.storage?.estimate?.().catch(() => null);
    return { assets: keys.map(k => ({ id: k })), usage: { files: keys.length, bytes: room?.usage || 0, maxBytes: room?.quota || 0, maxFiles: Infinity } };
  },
};
const downloads = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } };
export const read = async key => { const b = await run('photos', 'readonly', s => s.get(key)); if (!b) throw { code: 'missing' }; return b; };

// ---- for online.js -----------------------------------------------------------
export const recall = async (key, none) => (await run('records', 'readonly', s => s.get('sync/' + key))) ?? none;
export const remember = (key, value) => run('records', 'readwrite', s => s.put(value, 'sync/' + key));
export const forget = () => run('records', 'readwrite', s => s.delete(IDBKeyRange.bound('sync/', 'sync/\uffff')));
const under = async prefix => { const range = IDBKeyRange.bound(prefix, prefix + '\uffff'), t = (await opened).transaction('records'), s = t.objectStore('records'), k = s.getAllKeys(range), v = s.getAll(range); return new Promise((ok, no) => { t.oncomplete = () => ok(new Map(k.result.map((x, n) => [x.slice(prefix.length), v.result[n]]))); t.onerror = () => no(t.error); }); };
export const everything = root => under(root);
export const goneList = root => under('sync/gone/' + root);
export const settle = path => run('records', 'readwrite', s => s.delete('sync/gone/' + path));
export const has = async key => !!(await run('photos', 'readonly', s => s.getKey(key)));
export const keep = (key, blob) => run('photos', 'readwrite', s => s.put(blob, key));
export const lose = key => run('photos', 'readwrite', s => s.delete(key));
/** Take a change from another device (null means deleted), unless what is here is newer. */
export async function accept(path, value, when) {
  let took = false;
  await run('records', 'readwrite', s => {
    const now = s.get(path), gone = s.get('sync/gone/' + path);
    gone.onsuccess = () => { if ((now.result?.updated || 0) >= when || gone.result >= when) return; if (value) { s.put(value, path); took = true; } else if (now.result) { s.delete(path); took = true; } if (gone.result) s.delete('sync/gone/' + path); };
  });
  if (took) changed();
}

/** Start only where there is no other backend. Photos are handed to the page by the service worker, at _blob/<id>. */
export async function install() {
  if (globalThis.claude) return;
  globalThis.claude = { use: async n => (n === 'sample' ? (await import('./claude.js')).sample() : { db, assets, downloads }[n] ?? null), local: { read } };
  navigator.storage?.persist?.().catch(() => {});
  if (!navigator.serviceWorker) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    if (!navigator.serviceWorker.controller) await Promise.race([new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 3000))]);
    keepApp();
  } catch (e) { console.warn('Offline use is unavailable', e); }
}
// The files of the first visit load before the service worker is there, so keep those now.
async function keepApp() {
  if (!globalThis.caches || !navigator.onLine) return;
  try {
    const box = await caches.open('my-style-app'), own = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.includes('/_blob/'));
    for (const u of new Set([location.href.split('#')[0], ...own])) if (!(await box.match(u))) await box.add(u);
  } catch { /* tried again at the next visit */ }
}
