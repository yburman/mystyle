// Two devices sharing one online wardrobe, against a stand-in GitHub and a stand-in Claude. Run: node test/online.mjs [screenshot folder]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { github } from './github.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2] || '/tmp/shots'; fs.mkdirSync(out, { recursive: true });
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(10) || 'index.html'); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(k => srv.listen(0, k)); const url = `http://localhost:${srv.address().port}/my-style/`;
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const png = fs.readFileSync(path.join(root, 'icon-512.png')), browser = await chromium.launch(), hub = github(), claude = { calls: [], key: 'sk-ant-api03-' + 'k'.repeat(40) };
const sse = blocks => { const e = [['message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }]]; blocks.forEach((text, i) => e.push(['content_block_start', { index: i, content_block: { type: 'text', text: '' } }], ['content_block_delta', { index: i, delta: { type: 'text_delta', text } }], ['content_block_stop', { index: i }])); e.push(['message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 9 } }], ['message_stop', {}]); return e.map(([t, d]) => `event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`).join(''); };
async function device(name, viewport, isMobile) {
  const ctx = await browser.newContext({ viewport, isMobile, hasTouch: isMobile, permissions: ['clipboard-read', 'clipboard-write'] }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(12000);
  await ctx.route(/^https:\/\/(?!fonts)/, r => r.fulfill({ contentType: 'image/png', body: png })); await ctx.route('https://api.github.com/**', hub.handle);
  await ctx.route('https://api.anthropic.com/**', r => { const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); if ((q.headers()['x-api-key'] || q.headers().authorization?.slice(7)) !== claude.key) return r.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: '{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}' }); if (q.url().includes('/models/')) return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"id":"claude-opus-5-6","type":"model"}' }); claude.calls.push({ body: JSON.parse(q.postData()), headers: q.headers() }); return r.fulfill({ headers: cors, contentType: 'text/event-stream', body: sse(['Here it is: ', claude.answer]) }); });
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/ERR_|status of/.test(m.text()) && errors.push(m.text())); await page.goto(url); await page.waitForSelector('.stage');
  const d = { name, page, ctx, errors, tap: (t, exact) => page.getByRole('button', { name: t, exact }).first().click(), go: h => page.evaluate(h => { location.hash = h; }, h), shot: s => page.waitForTimeout(400).then(() => page.screenshot({ path: `${out}/${name}-${s}.png` })) };
  d.sync = async () => { await page.evaluate(() => import('./js/online.js').then(o => o.sync())); return page.evaluate(() => import('./js/online.js').then(o => ({ ...o.status }))); };
  d.store = (f, ...a) => page.evaluate(async ([f, a]) => { const s = await import('./js/store.js'); return s[f](...a); }, [f, a]); d.items = () => page.evaluate(() => import('./js/store.js').then(s => s.all('items'))); d.photos = () => page.evaluate(() => new Promise(r => { const q = indexedDB.open('my-style'); q.onsuccess = () => { const k = q.result.transaction('photos').objectStore('photos').count(); k.onsuccess = () => r(k.result); }; }));
  return d;
}
const records = () => [...hub.files().keys()].filter(f => f.startsWith('wardrobe/items/')), photos = () => [...hub.files().keys()].filter(f => f.startsWith('photos/'));
try {
  const a = await device('o1', { width: 1360, height: 900 }, false), b = await device('o2', { width: 390, height: 844 }, true);
  // Setting it up
  await a.store('put', 'items', { id: 'shirt', brand: 'Levi’s', name: 'Été 501 ✓', category: 'Jeans', color: 'Navy', owned: true, photos: [{ id: 'cat:aX', thumb: 'cat:aX' }] });
  await a.go('preferences'); await a.tap('Set it up'); await a.shot('setup'); await a.page.fill('#gh-key', 'nonsense'); await a.tap('Connect', true); ok(/github_pat_/.test(await a.page.locator('[role=alert]').textContent()), 'a wrong key is explained');
  await a.page.fill('#gh-key', 'github_pat_' + 'y'.repeat(40)); await a.tap('Connect', true); await a.page.getByText('didn’t accept that key').waitFor(); ok(true, 'a refused key is explained');
  hub.private = false; await a.page.fill('#gh-key', hub.key); await a.tap('Connect', true); await a.page.getByText('is public').waitFor(); ok(!hub.head && !hub.log.some(l => /PUT|POST/.test(l)), 'a public repository is refused, and nothing is sent');
  hub.private = true; await a.tap('Connect', true); await a.page.getByText('Saved online').waitFor(); ok(records().length === 1 && /Été 501 ✓/.test(hub.text('wardrobe/items/shirt.json')), 'the first piece is online'); ok(photos().length === 0, 'shop photos are not uploaded'); await a.shot('connected');
  // A photo and its record
  await a.go('add'); await a.page.setInputFiles('input[type=file]', { name: 's.png', mimeType: 'image/png', buffer: png }); await a.page.waitForTimeout(1200); await a.sync(); ok(records().length === 2 && photos().length >= 1, `the photographed piece is online (${photos().length} photos)`);
  const quiet = hub.log.length; await a.sync(); await a.sync(); ok(!hub.log.slice(quiet).some(l => /POST|PATCH|PUT|blobs/.test(l)), 'nothing is sent when nothing changed');
  // Second device, by link
  await a.go('preferences'); await a.tap('Connect another device'); await a.page.waitForSelector('.qr'); await a.shot('code'); await a.tap('Copy the link'); const link = await a.page.evaluate(() => navigator.clipboard.readText()); await a.page.keyboard.press('Escape');
  await b.store('put', 'items', { id: 'phoneonly', brand: 'Nike', name: 'Tee', category: 'T-shirts', owned: true, photos: [] });
  await b.page.goto(link); await b.page.getByText('Connect this device?').waitFor(); ok(!b.page.url().includes('wardrobe='), 'the key leaves the address bar'); await b.shot('accept'); await b.tap('Connect', true); await b.page.getByText('Saved online').waitFor();
  ok((await b.items()).length === 3 && await b.photos() === photos().length, 'the second device has everything, photos too'); ok(records().length === 3, 'what was only on the phone is added');
  await a.sync(); ok((await a.items()).length === 3, 'and reaches the first device'); await b.shot('settings');
  const pid = photos()[0].slice(7, -4); ok(await b.page.evaluate(id => fetch('_blob/' + id).then(async r => r.ok && !!(await createImageBitmap(await r.blob()))), pid), 'the photo opens on the second device');
  // Changes both ways, the latest wins
  await a.store('patch', 'items', 'shirt', { size: 'M' }); await b.page.waitForTimeout(20); await b.store('patch', 'items', 'shirt', { size: 'L' }); await b.sync(); await a.sync(); await b.sync(); ok((await a.items()).find(i => i.id === 'shirt').size === 'L' && (await b.items()).find(i => i.id === 'shirt').size === 'L', 'the latest change wins');
  // Deleting
  const own = (await a.items()).find(i => i.photos[0] && !i.photos[0].id.startsWith('cat:')); await b.store('deleteItem', own.id); await b.sync(); await a.sync(); ok((await a.items()).length === 2 && photos().length === 0 && await a.photos() === 0, 'a deleted piece and its photos go everywhere'); ok(/removed/.test(hub.text(`wardrobe/items/${own.id}.json`)), 'with a note for other devices'); await a.sync(); await b.sync(); ok((await b.items()).length === 2, 'and stay gone');
  await a.store('put', 'items', { id: own.id, name: 'Back again', category: 'Jeans', owned: true, photos: [] }); await a.sync(); await b.sync(); ok((await b.items()).length === 3, 'a deleted piece can be added again');
  // Another device saves at the same moment
  hub.race = (h, move, blob) => { const f = new Map(h.files()); f.set('wardrobe/items/other.json', blob(Buffer.from(JSON.stringify({ name: 'Raced', category: 'Jeans', owned: true, photos: [], updated: Date.now() })))); move(f); };
  await a.store('patch', 'items', 'shirt', { size: 'S' }); const s = await a.sync(); ok(s.state === 'saved' && (await a.items()).some(i => i.id === 'other') && /"S"/.test(hub.text('wardrobe/items/shirt.json')), 'two devices saving at once lose nothing');
  // No connection, a pause, a repository made public, an expired key
  hub.down = true; await a.store('patch', 'items', 'shirt', { size: 'XL' }); ok((await a.sync()).state === 'trouble', 'no connection is said'); await a.page.waitForSelector('.bar .dot'); hub.down = false; ok((await a.sync()).state === 'saved' && /"XL"/.test(hub.text('wardrobe/items/shirt.json')), 'and made up for later');
  hub.limit = 1; ok(/pause/.test((await a.sync()).text), 'a pause is said'); await a.sync();
  hub.private = false; await a.store('patch', 'items', 'shirt', { size: 'XXL' }); ok(/is public/.test((await a.sync()).text) && !/XXL/.test(hub.text('wardrobe/items/shirt.json')), 'nothing is sent once the repository is public'); hub.private = true; await a.sync();
  const k = hub.key; // many at once
  await a.page.evaluate(async () => { const s = await import('./js/store.js'); for (let i = 0; i < 60; i++) await s.put('items', { id: 'many' + i, name: 'n' + i, category: 'Jeans', owned: true, photos: [] }); }); await a.sync(); await b.sync(); ok((await b.items()).length === 64, `sixty at once (${(await b.items()).length})`);
  // Claude
  claude.answer = JSON.stringify([{ name: 'Weekend', items: ['shirt', 'phoneonly'], why: 'Easy.' }]);
  await a.go('home'); await a.go('preferences'); await a.page.fill('#ai-key', 'sk-ant-' + 'z'.repeat(40)); await a.tap('Turn on Claude'); await a.page.getByText('didn’t accept your Claude key').waitFor(); await a.page.fill('#ai-key', claude.key); await a.tap('Turn on Claude'); await a.page.getByText('Claude is on for this device').waitFor().catch(async e => { throw new Error(await a.page.locator('[role=alert]').allTextContents() + ' ' + a.errors.join('|')); }); await a.shot('claude');
  const got = await a.page.evaluate(async () => { const { ai } = await import('./js/ai.js'), x = await ai(), img = await fetch('icon-180.png').then(r => r.blob()); return { web: x.web, json: await x.json('hello', { images: [img], webSearch: true }) }; }); const call = claude.calls.at(-1).body; ok(got.web && got.json[0].name === 'Weekend', 'Claude answers'); ok(call.model === 'claude-opus-5-6' && call.messages[0].content[0].source.media_type === 'image/jpeg' && call.tools[0].name === 'web_search' && call.fallbacks === 'default', 'the request is as documented');
  await a.sync(); ok(![...hub.blobs.values()].some(v => v.includes(claude.key) || v.includes(k)), 'no key is ever stored online');
  // Disconnect, and delete everything
  await b.go('home'); await b.go('preferences'); await b.tap('Disconnect', true); await b.page.locator('dialog').getByRole('button', { name: 'Disconnect', exact: true }).click(); await b.page.getByText('Set it up').waitFor(); ok((await b.items()).length === 64, 'disconnecting keeps the wardrobe');
  await a.store('wipe'); await a.sync(); ok(records().every(r => /removed/.test(hub.text(r))), 'deleting everything empties the online copy');
  for (const d of [a, b]) ok(!d.errors.length, `${d.name}: no errors: ${d.errors.join(' | ').slice(0, 400)}`);
} catch (e) { bad++; console.log('FAIL', e.message.slice(0, 700), e.stack.match(/online\.mjs:\d+:\d+/)?.[0]); }
await browser.close(); srv.close(); console.log(`${n - bad}/${n} checks passed`); process.exit(bad ? 1 : 0);
