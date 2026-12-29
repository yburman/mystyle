// A stand-in for the parts of GitHub's API that js/online.js uses, with the same refusals.
import crypto from 'node:crypto';
const git = (kind, b) => crypto.createHash('sha1').update(`${kind} ${b.length}\0`).update(b).digest('hex');
export function github({ repo = 'someone/my-style-wardrobe', key = 'github_pat_' + 'x'.repeat(40) } = {}) {
  const hub = { repo, key, private: true, blobs: new Map(), trees: new Map(), commits: new Map(), head: null, log: [], down: false, limit: 0, race: null };
  const blob = b => { const s = git('blob', b); hub.blobs.set(s, b); return s; }, commit = (tree, parents) => { const s = git('commit', Buffer.from(tree + parents + Math.random())); hub.commits.set(s, { tree, parents }); return s; };
  const treeOf = files => { const s = git('tree', Buffer.from(JSON.stringify([...files].sort()))); hub.trees.set(s, files); return s; };
  hub.files = () => (hub.head ? hub.trees.get(hub.commits.get(hub.head).tree) : new Map());
  hub.text = p => hub.blobs.get(hub.files().get(p))?.toString();
  hub.handle = async route => {
    const q = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (hub.down) return route.abort();
    const p = new URL(q.url()).pathname, m = q.method(), say = (status, body, more) => { hub.log.push(`${m} ${p} ${status}`); return route.fulfill({ status, headers: { ...cors, ...more }, contentType: 'application/json', body: Buffer.isBuffer(body) ? body : JSON.stringify(body) }); };
    if (q.headers().authorization !== 'Bearer ' + key) return say(401, {}); if (hub.limit) { hub.limit--; return say(403, { message: 'secondary rate limit' }, { 'retry-after': '1' }); }
    if (p === '/user') return say(200, { login: repo.split('/')[0] }); const base = '/repos/' + repo; if (p === base) return say(200, { private: hub.private, full_name: repo, default_branch: 'main' }); if (!p.startsWith(base)) return say(404, {});
    const rest = p.slice(base.length), body = q.postData() ? JSON.parse(q.postData()) : null, last = rest.split('/').pop();
    if (rest === '/branches/main') return hub.head ? say(200, { commit: { sha: hub.head, commit: { tree: { sha: hub.commits.get(hub.head).tree } } } }) : say(404, {});
    if (rest === '/contents/README.md' && m === 'PUT') { hub.head = commit(treeOf(new Map([['README.md', blob(Buffer.from(body.content, 'base64'))]])), []); return say(201, {}); }
    if (m === 'GET' && rest.startsWith('/git/trees/')) return hub.trees.has(last) ? say(200, { tree: [...hub.trees.get(last)].map(([path, sha]) => ({ path, sha })), truncated: false }) : say(404, {});
    if (m === 'GET' && rest.startsWith('/git/blobs/')) return hub.blobs.has(last) ? say(200, hub.blobs.get(last)) : say(404, {});
    if (!hub.head) return say(409, { message: 'Git Repository is empty.' });
    if (rest === '/git/blobs') return say(201, { sha: blob(Buffer.from(body.content, 'base64')) });
    if (rest === '/git/trees') { if (!hub.trees.has(body.base_tree)) return say(404, {}); const f = new Map(hub.trees.get(body.base_tree)), seen = new Set(); for (const e of body.tree) { if (seen.has(e.path) || (e.sha === null && !f.has(e.path)) || (e.sha && !hub.blobs.has(e.sha))) return say(422, { message: e.path }); seen.add(e.path); if (e.sha === null) f.delete(e.path); else f.set(e.path, e.sha || blob(Buffer.from(e.content))); } return say(201, { sha: treeOf(f) }); }
    if (rest === '/git/commits') return say(201, { sha: commit(body.tree, body.parents) });
    if (rest === '/git/refs/heads/main' && m === 'PATCH') { if (hub.race) { const r = hub.race; hub.race = null; r(hub, f => { hub.head = commit(treeOf(f), [hub.head]); }, blob); } if (!hub.commits.get(body.sha).parents.includes(hub.head)) return say(422, { message: 'Update is not a fast forward' }); hub.head = body.sha; return say(200, {}); }
    return say(404, {});
  };
  return hub;
}
