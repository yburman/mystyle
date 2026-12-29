// Stand-in for the Claude page runtime, used only by the tests.
(() => {
  const KEY = 'mockdb', load = () => JSON.parse(localStorage.getItem(KEY) || '{}'), subs = new Set(); let data = load();
  const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
  const save = () => { localStorage.setItem(KEY, JSON.stringify(data)); subs.forEach(f => f()); };
  const snap = c => { const docs = Object.keys(data).filter(p => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/')).sort().map(p => { const b = freeze(JSON.parse(JSON.stringify(data[p]))); return { id: p.slice(c.length + 1), exists: true, data: () => b }; }); return { docs, size: docs.length, metadata: { fromCache: false } }; };
  const seg = (p, even) => { if ((p.split('/').length % 2 === 0) !== even) throw new TypeError('bad path ' + p); if (!/^[\w\-./~:@+]+$/.test(p)) throw new TypeError('bad chars ' + p); };
  const wait = () => new Promise(r => setTimeout(r, 15));
  const db = { doc(p) { seg(p, true); return { async set(d) { await wait(); if (window.__failWrites) throw { code: 'quota_exceeded' }; const s = JSON.stringify(d); if (s.length > 262144) throw { code: 'invalid_argument' }; data[p] = JSON.parse(s); save(); }, async delete() { await wait(); delete data[p]; save(); } }; },
    collection(c) { seg(c, false); return { onSnapshot(f) { const g = () => f(snap(c)); subs.add(g); setTimeout(g, 30); return () => subs.delete(g); } }; } };
  const b64 = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); });
  const assets = { async upload(b) { const id = Array.from({ length: 32 }, () => (Math.random() * 16 | 0).toString(16)).join(''); await window.__put(id, await b64(b)); return { id, url: '/_blob/' + id, sizeBytes: b.size, contentType: b.type }; }, async delete(id) { return { deleted: await window.__del(id) }; }, async list() { return { assets: (await window.__list()).map(id => ({ id })), usage: await window.__usage() }; } };
  const sample = async () => ({ text: '' }); sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 5, mediaTypes: ['image/jpeg'] }, webSearch: { maxSearches: 3 } });
  sample.json = async (p, o = {}) => { window.__calls = [...(window.__calls || []), { p, images: [].concat(o.images || []).length, web: !!o.webSearch }]; await new Promise((r, j) => { const t = setTimeout(r, 250); o.signal?.addEventListener('abort', () => { clearTimeout(t); j({ code: 'cancelled' }); }); }); const a = window.__answer?.(p, o); if (a?.reject) throw a.reject; return a; };
  const downloads = { async save(f) { window.__saved = { name: f.filename, size: f.data.size, bytes: Array.from(new Uint8Array(await f.data.arrayBuffer())) }; } };
  if (!window.__noClaude) window.claude = { use: async n => ({ db, assets, sample, downloads }[n] ?? null) };
})();
