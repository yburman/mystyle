// Settings for the app at its own address: keeping the wardrobe online, and turning Claude on.
import { html, useState, useEffect } from '../lib.js';
import { Sec, Text, Modal, Note, Busy, toast } from '../ui.js';
import { REPO, Trouble, connect, disconnect, invitation, place, readInvitation, status, sync, watch } from '../online.js';
import { key, saveKey, dropKey } from '../claude.js';

const NEW_REPO = `https://github.com/new?name=${REPO}&visibility=private`;
const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('My Style')}&description=${encodeURIComponent('Saves my wardrobe from the My Style app')}&contents=write`;
const out = (href, text) => html`<a class="link" href=${href} target="_blank" rel="noopener">${text}</a>`;
const why = e => { if (e instanceof Trouble) return e.message; if (e?.say) return e.say; console.error(e); return 'Something went wrong. Try again.'; };
export function useOnline() { const [, tick] = useState(0); useEffect(() => { const f = () => tick(n => n + 1); f(); return watch(f); }, []); return { ...status, place: place() }; }

function Code({ text }) {
  const [d, set] = useState(null);
  useEffect(() => { import('../../vendor/qrcode.js').then(({ default: qr }) => { const q = qr(0, 'L'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; set({ p, n }); }, () => {}); }, [text]);
  return d && html`<svg class="qr" role="img" aria-label="Connecting code" viewBox=${`-4 -4 ${d.n + 8} ${d.n + 8}`}><path fill="#fff" d=${`M-4-4h${d.n + 8}v${d.n + 8}h-${d.n + 8}z`} /><path fill="#1d1a16" shape-rendering="crispEdges" d=${d.p} /></svg>`;
}
export function KeepOnline() {
  const now = useOnline(), [open, setOpen] = useState('');
  return html`<${Sec} title=${now.place ? 'Online wardrobe' : 'Keep my wardrobe online'} sub=${now.place ? '' : 'Have the same wardrobe on your phone and computer, and a copy if a device is lost. It goes into a private storage space on your own GitHub account. It is free, and nobody else can see it.'}>
    ${now.place ? html`<p class=${'sync ' + now.state} role="status">${now.state === 'busy' ? html`<${Busy}>${now.text}<//>` : now.text}</p><p class="muted">Kept in ${out('https://github.com/' + now.place.repo, now.place.repo)}, a private repository. GitHub’s history also keeps things you delete here. To erase that too, delete the repository.</p>
      <div class="row"><button class="btn" onClick=${() => setOpen('device')}>Connect another device</button><button class="btn ghost" disabled=${now.state === 'busy'} onClick=${() => sync()}>Sync now</button><button class="btn ghost" onClick=${() => setOpen('leave')}>Disconnect</button></div>`
      : html`<div class="row"><button class="btn" onClick=${() => setOpen('setup')}>Set it up</button><button class="btn ghost" onClick=${() => setOpen('bring')}>I already did this on another device</button></div>`}<//>
    ${open === 'setup' && html`<${SetUp} onClose=${() => setOpen('')} />`}${open === 'bring' && html`<${Bring} onClose=${() => setOpen('')} />`}
    ${open === 'device' && now.place && html`<${Modal} title="Connect another device" onClose=${() => setOpen('')} foot=${html`<button class="btn" onClick=${() => navigator.clipboard.writeText(invitation()).then(() => toast('Copied. Open it on the other device.'), () => toast('This browser didn’t allow copying.'))}>Copy the link</button>`}><p>Point the other device’s camera at this code and open what it finds. You do this once per device.</p><${Code} text=${invitation()} /><p class="muted">On an iPhone, the app on your Home Screen keeps its own storage. Copy the link, open My Style from the Home Screen, go to Settings, choose “I already did this on another device” and paste it.</p><p class="muted">The code and the link are the key to your wardrobe, so don’t share them.</p><//>`}
    ${open === 'leave' && html`<${Modal} title="Disconnect this device?" onClose=${() => setOpen('')} foot=${html`<button class="btn" onClick=${async () => { await disconnect(); setOpen(''); toast('Disconnected.'); }}>Disconnect</button>`}><p>Your wardrobe stays on this device and online. Changes made here are no longer sent to your other devices.</p><//>`}`;
}
function Connecting({ title, id, label, ph, onClose, job, children }) {
  const [v, set] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await job(v.trim()); toast('Connected.'); onClose(); } catch (x) { setErr(why(x)); setBusy(false); } };
  return html`<${Modal} title=${title} onClose=${onClose}>${children}<form class="connect" onSubmit=${go}>${label && html`<div class="field wide"><label for=${id}>${label}</label><input id=${id} type="password" autocomplete="off" spellcheck="false" placeholder=${ph} value=${v} onInput=${e => set(e.target.value)} /></div>`}${err && html`<p class="note bad" role="alert">${err}</p>`}<button class="btn" disabled=${busy || (label && !v.trim())}>${busy ? 'Connecting…' : 'Connect'}</button></form><//>`;
}
const SetUp = ({ onClose }) => html`<${Connecting} title="Keep my wardrobe online" id="gh-key" label="3. Paste the key here" ph="github_pat_…" onClose=${onClose} job=${v => connect(v)}><ol class="how"><li>${out(NEW_REPO, 'Create the storage space')}. Check that it says Private, then press Create repository.</li><li>${out(NEW_KEY, 'Create a key for it')}. Set Expiration as late as you can. Under Repository access, choose Only select repositories, then <b>${REPO}</b>. Press Generate token and copy it.</li></ol><//>`;
const Bring = ({ onClose }) => html`<${Connecting} title="Connect this device" id="gh-link" label="Paste the link here" ph="https://…#wardrobe=…" onClose=${onClose} job=${v => { const w = readInvitation(v); return connect(w.token, w.repo); }}><p>On the device that has your wardrobe, open My Style, go to Settings and choose Connect another device. Copy the link it shows.</p><//>`;
/** A connecting link was opened on this device. It asks first, because clothes on this device will be added to that wardrobe. */
export function Accept({ text, onClose }) {
  let where = null, bad = ''; try { where = readInvitation(text); } catch (e) { bad = e.message; }
  return where ? html`<${Connecting} title="Connect this device?" onClose=${onClose} job=${() => connect(where.token, where.repo)}><p>It will show the wardrobe in <b>${where.repo}</b>, and what you add here will be saved there. Only continue if that is your own wardrobe.</p><//>` : html`<${Modal} title="Not connected" onClose=${onClose}><p>${bad}</p><//>`;
}

export function ClaudeKey() {
  const [on, setOn] = useState(!!key()), [v, set] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await saveKey(v); set(''); setOn(true); toast('Claude is on.'); } catch (x) { setErr(why(x)); } setBusy(false); };
  return html`<${Sec} title="Claude" sub=${on ? '' : 'Optional. Claude can fill in the details of a photographed garment, suggest outfits, read a measuring tape and check a product before you buy. The rest of the app works without it.'}>
    ${on ? html`<p>Claude is on for this device.</p><p class="muted">Your key is kept in this browser and sent only to Anthropic. Photos and wardrobe details go to Claude only when you ask for something, and Anthropic keeps those requests for up to 30 days. Each request is charged to your Claude account. ${out('https://platform.claude.com/usage', 'See what you’ve spent')}</p><button class="btn ghost" onClick=${() => { dropKey(); setOn(false); toast('Claude is off, and the key was removed from this device.'); }}>Turn off and remove the key</button>`
      : html`<p class="muted">It needs a paid Claude key of your own, which is separate from a Claude subscription. ${out('https://platform.claude.com/settings/keys', 'Create a key')}, and set a monthly spending limit there. The key stays in this browser, so add it on each device where you want it. Only do this on a device that is yours.</p><form class="connect" onSubmit=${go}><div class="field wide"><label for="ai-key">Claude key</label><input id="ai-key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value=${v} onInput=${e => set(e.target.value)} /></div>${err && html`<p class="note bad" role="alert">${err}</p>`}<button class="btn" disabled=${busy || !v.trim()}>${busy ? 'Checking the key…' : 'Turn on Claude'}</button></form>`}<//>`;
}
