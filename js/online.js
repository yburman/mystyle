// Keeps the wardrobe in a private GitHub repository that belongs to the person using the app, so every device they connect has it.
// There is no server of ours in between: the browser talks to GitHub directly, with a key that opens that one repository.
//   wardrobe/<collection>/<id>.json   one record, or { removed: time } once it was deleted, so other devices delete it too
//   photos/<id>.jpg                   the photos those records use
// The latest change to a record wins. Everything one sync sends goes in as whole commits, so a photo never arrives without its record.
import * as here from './local.js';

export const REPO = 'my-style-wardrobe';
const KEY = here.ONLINE, ROOT = 'mystyle/v1/', RECORD = /^wardrobe\/(\w+\/[\w-]+)\.json$/, PHOTO = /^photos\/([\w-]+)\.jpg$/, BATCH = 25;
export class Trouble extends Error { constructor(text, more) { super(text); Object.assign(this, more); } }

/** { repo: "owner/name", token }, or null while this device keeps its wardrobe to itself. */
export const place = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

async function ask({ token }, path, { method = 'GET', body, raw } = {}) {
  let r;
  try {
    r = await fetch('https://api.github.com/' + path, { method, cache: 'no-store', body: body && JSON.stringify(body), headers: { Authorization: 'Bearer ' + token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } });
  } catch { throw new Trouble('GitHub can’t be reached. Your changes are safe on this device and will be saved online later.', { again: 60 }); }
  if (r.status === 401) throw new Trouble('The GitHub key no longer works. It may have expired. Make a new one and connect again.', { key: true });
  if (r.status === 429 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after') || /rate limit/i.test(await r.clone().text())))) throw new Trouble('GitHub asked for a short pause. Saving online continues by itself.', { again: Math.max(60, Number(r.headers.get('retry-after')) || 0) });
  return r;
}
/** Make sure the repository is there and private. Checked at every sync, because a wardrobe must never be sent anywhere public. */
async function inspect(where) {
  const r = await ask(where, 'repos/' + where.repo);
  if (!r.ok) throw new Trouble(`The key can’t open a repository named ${where.repo.split('/')[1]}. Check that step 1 is done, and that you chose that repository in step 2.`);
  const repo = await r.json();
  if (repo.private !== true) throw new Trouble(`${repo.full_name} is public, so anyone could see your wardrobe. Nothing was sent. Make it private in its GitHub settings, then try again.`);
  return repo;
}
/** Connect with a key. `repo` is known when the connection comes from another device. */
export async function connect(token, repo) {
  if (!/^[\w-]{20,300}$/.test(token)) throw new Trouble('That doesn’t look like a GitHub key. It starts with github_pat_.');
  if (!repo) {
    const r = await ask({ token }, 'user').catch(e => { throw e.key ? new Trouble('GitHub didn’t accept that key. Copy it again.') : e; });
    if (!r.ok) throw new Trouble('GitHub didn’t accept that key. Copy it again.');
    repo = `${(await r.json()).login}/${REPO}`;
  }
  await inspect({ repo, token });
  if (place()?.repo !== repo) await disconnect();
  localStorage.setItem(KEY, JSON.stringify({ repo, token }));
  sync();
}
export async function disconnect() { localStorage.removeItem(KEY); clearTimeout(timer); await here.forget(); set('off', ''); }

/** What a connecting device needs, for the part of an address after #. */
export const invitation = () => location.href.split('#')[0] + '#wardrobe=' + btoa(JSON.stringify(place())).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export function readInvitation(text) {
  try {
    const { repo, token } = JSON.parse(atob(/wardrobe=([\w-]+)/.exec(text)[1].replaceAll('-', '+').replaceAll('_', '/')));
    if (/^[\w.-]+\/[\w.-]+$/.test(repo) && typeof token === 'string') return { repo, token };
  } catch { /* said below */ }
  throw new Trouble('That connecting link is incomplete. Copy it again on the other device.');
}

// ---- how it is doing ----------------------------------------------------------
export const status = { state: 'off', text: '' };
const watchers = new Set();
export const watch = f => { watchers.add(f); return () => watchers.delete(f); };
function set(state, text) { Object.assign(status, { state, text }); watchers.forEach(f => f()); }

// ---- the sync itself ------------------------------------------------------------
let running = null, again = false, timer = 0;
export function sync() {
  if (!place()) return Promise.resolve();
  if (running) { again = true; return running; }
  clearTimeout(timer);
  return (running = (async () => {
    try {
      set('busy', 'Checking your online wardrobe…');
      let tries = 0;
      do { again = false; if (!(await (navigator.locks ? navigator.locks.request('my-style-sync', once) : once()))) { if (++tries > 4) throw new Trouble('Another device is saving at the same time. This will be tried again.', { again: 60 }); again = true; } } while (again && place());
      if (place()) set('saved', 'Saved online. Every device you connect has this wardrobe.');
    } catch (e) {
      if (!(e instanceof Trouble)) console.warn('sync', e);
      if (place()) { set('trouble', e instanceof Trouble ? e.message : 'Something went wrong while saving online. It will be tried again.'); if (!e.key) timer = setTimeout(sync, (e.again || 300) * 1000); }
    } finally { running = null; }
  })());
}
const soon = () => { if (!place()) return; clearTimeout(timer); timer = setTimeout(sync, 2500); };
export function start() {
  here.onEdit(soon); addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  addEventListener('beforeunload', e => { if (sending) e.preventDefault(); });
  return sync();
}
let sending = false;

/** Do a few at a time. Stops at the first failure. */
async function each(list, size, job) { let n = 0; await Promise.all(Array.from({ length: Math.min(size, list.length) }, async () => { while (n < list.length) { const i = n++; try { await job(list[i], i); } catch (e) { n = Infinity; throw e; } } })); }
/** The ids of the stored photos a record uses. */
export function photosOf(value, out = new Set()) {
  if (value && typeof value === 'object') {
    if (Array.isArray(value.photos)) for (const p of value.photos) for (const id of [p?.thumb, p?.id]) if (/^[\w-]+$/.test(id || '')) out.add(id);
    for (const v of Object.values(value)) photosOf(v, out);
  }
  return out;
}
const letters = async blob => { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
/** The name Git gives to this content, so a file we sent is recognised when we see it again. */
async function gitName(text) { const b = new TextEncoder().encode(text), all = new Uint8Array(await new Blob([`blob ${b.length}\0`, b]).arrayBuffer()); return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', all)), x => x.toString(16).padStart(2, '0')).join(''); }

/** Bring this device and the online copy together. Resolves to false when another device got there first and it has to start over. */
async function once() {
  const where = place(), at = 'repos/' + where.repo, need = async (r, text) => { if (!r.ok) throw new Trouble(text); return r.json(); };
  const branch = (await inspect(where)).default_branch || 'main', seen = await here.recall('seen', {});
  const head = async () => {
    const r = await ask(where, `${at}/branches/${encodeURIComponent(branch)}`);
    if (r.status === 404 || r.status === 409) return null;
    const b = await need(r, 'GitHub had a problem. Saving online will be tried again.');
    return { commit: b.commit.sha, tree: b.commit.commit.tree.sha };
  };
  let top = await head(), files = [];
  if (top) { const t = await need(await ask(where, `${at}/git/trees/${top.tree}?recursive=1`), 'GitHub had a problem. Saving online will be tried again.'); if (t.truncated) throw new Trouble('Your online wardrobe has more files than GitHub lists at once. This device wasn’t changed.'); files = t.tree; }
  const online = new Map(), pictures = new Map();
  for (const f of files) { const r = RECORD.exec(f.path), p = PHOTO.exec(f.path); if (r) online.set(r[1], f.sha); else if (p) pictures.set(p[1], f.sha); }

  // 1. What other devices changed.
  const fetchPhoto = async id => { if (!pictures.has(id) || await here.has(id)) return; const r = await ask(where, `${at}/git/blobs/${pictures.get(id)}`, { raw: true }); if (!r.ok) throw new Trouble('A photo could not be loaded from GitHub. It will be tried again.'); await here.keep(id, new Blob([await r.arrayBuffer()], { type: 'image/jpeg' })); };
  let unknown = 0, done = 0;
  const fresh = [...online].filter(([id, sha]) => seen[id]?.sha !== sha);
  await each(fresh, 6, async ([id, sha]) => {
    const r = await ask(where, `${at}/git/blobs/${sha}`, { raw: true });
    if (!r.ok) throw new Trouble('A record could not be loaded from GitHub. It will be tried again.');
    const value = await r.json().catch(() => null);
    if (!value || typeof value !== 'object' || Array.isArray(value)) { unknown++; return; }
    if (value.removed) await here.accept(ROOT + id, null, value.removed);
    else { for (const p of photosOf(value)) await fetchPhoto(p); await here.accept(ROOT + id, value, value.updated || 1); }
    seen[id] = { sha, updated: value.removed || value.updated || 1 };
    if (fresh.length > 8) set('busy', `Loading your wardrobe, ${++done} of ${fresh.length}…`);
    if (done % 40 === 0) await here.remember('seen', seen);
  });
  await here.remember('seen', seen);

  // 2. What changed here.
  const mine = await here.everything(ROOT), gone = await here.goneList(ROOT), used = new Set();
  for (const v of mine.values()) photosOf(v, used);
  for (const id of used) await fetchPhoto(id);      // a photo that an earlier, interrupted sync missed
  const send = [];
  for (const [id, value] of mine) {
    let due = !(seen[id]?.updated >= (value.updated || 1));
    if (!due) for (const p of photosOf(value)) if (!pictures.has(p) && await here.has(p)) due = true;
    if (due) send.push({ id, value, updated: value.updated || 1 });
  }
  for (const [id, when] of gone) { if (mine.has(id)) continue; if (online.has(id) && !(seen[id]?.updated >= when)) send.push({ id, value: { removed: when }, updated: when }); else await here.settle(ROOT + id); }
  const spare = unknown ? [] : [...pictures.keys()].filter(p => !used.has(p));

  if (send.length || spare.length) {
    if (!top) { await need(await ask(where, `${at}/contents/README.md`, { method: 'PUT', body: { message: 'Start', content: btoa('My Style keeps your wardrobe here. Leave this repository private, and make changes in the app.\n') } }), 'GitHub refused to save. Check that the key allows Contents: Read and write.'); top = await head(); }
    if (!top) throw new Trouble('GitHub is still preparing the storage space. This will be tried again.', { again: 60 });
    sending = true;
    try {
      for (let i = 0; i < Math.max(send.length, 1); i += BATCH) {
        const part = send.slice(i, i + BATCH), tree = [], ids = [...new Set(part.flatMap(x => [...photosOf(x.value)]))].filter(p => !pictures.has(p));
        set('busy', send.length > BATCH ? `Saving online, ${i} of ${send.length}. Keep this page open.` : 'Saving online…');
        await each(ids, 2, async p => {
          const blob = await here.read(p).catch(() => null); if (!blob) return;
          const { sha } = await need(await ask(where, `${at}/git/blobs`, { method: 'POST', body: { content: await letters(blob), encoding: 'base64' } }), 'GitHub refused to save a photo. Check that the key allows Contents: Read and write.');
          tree.push({ path: `photos/${p}.jpg`, mode: '100644', type: 'blob', sha }); pictures.set(p, sha);
        });
        const names = [];
        for (const x of part) { const content = JSON.stringify(x.value, null, 1); names.push(await gitName(content)); tree.push({ path: `wardrobe/${x.id}.json`, mode: '100644', type: 'blob', content }); }
        if (!i) for (const p of spare) { tree.push({ path: `photos/${p}.jpg`, mode: '100644', type: 'blob', sha: null }); pictures.delete(p); }
        const no = 'GitHub refused to save. Check that the key allows Contents: Read and write.';
        const t = await need(await ask(where, `${at}/git/trees`, { method: 'POST', body: { base_tree: top.tree, tree } }), no);
        const c = await need(await ask(where, `${at}/git/commits`, { method: 'POST', body: { message: 'Update the wardrobe', tree: t.sha, parents: [top.commit] } }), no);
        const r = await ask(where, `${at}/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: c.sha } });
        if (r.status === 409 || r.status === 422) return false;
        await need(r, no); top = { commit: c.sha, tree: t.sha };
        part.forEach((x, n) => { seen[x.id] = { sha: names[n], updated: x.updated }; });
        await here.remember('seen', seen);
        for (const x of part) if (x.value.removed) await here.settle(ROOT + x.id);
      }
    } finally { sending = false; }
  }
  // 3. Photos that another device deleted.
  const before = await here.recall('photos', []);
  for (const p of before) if (!pictures.has(p) && !used.has(p)) await here.lose(p);
  await here.remember('photos', [...pictures.keys()]);
  return true;
}
