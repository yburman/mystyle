// Claude for the app at its own address. Off until the person adds a Claude key of their own in Settings.
// The key is kept in this browser only: it is never in this code, never in the online wardrobe, and goes to nobody but Anthropic.
const KEY = 'my-style-claude', MODEL = 'claude-opus-5-6';
export const key = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const dropKey = () => localStorage.removeItem(KEY);
const open = async apiKey => { const { Anthropic } = await import('../vendor/anthropic.js'); return { Anthropic, client: new Anthropic({ apiKey, dangerouslyAllowBrowser: true }) }; };
const explain = (Anthropic, e) => {
  if (e instanceof Anthropic.APIUserAbortError) return { code: 'cancelled' };
  if (e instanceof Anthropic.AuthenticationError) return { say: 'Anthropic didn’t accept your Claude key. Check it in Settings.' };
  if (e instanceof Anthropic.PermissionDeniedError) return { say: 'Your Claude key isn’t allowed to do this. Check it in Settings.' };
  if (e instanceof Anthropic.RateLimitError) return { code: 'rate_limited' };
  if (e instanceof Anthropic.APIConnectionError) return { say: 'Claude can’t be reached. Check your connection and try again.' };
  if (e instanceof Anthropic.APIError && e.type === 'billing_error') return { say: 'Your Claude account is out of credit. Add some at platform.claude.com.' };
  if (e instanceof Anthropic.APIError && e.status === 400) return { say: `Claude couldn’t take that request. ${e.error?.error?.message || ''}`.trim() };
  return e;
};
/** Check a key without spending anything, then keep it. */
export async function saveKey(text) {
  const value = text.trim(); if (!/^sk-ant-[\w-]{20,}$/.test(value)) throw { say: 'That doesn’t look like a Claude key. It starts with sk-ant-.' };
  const { Anthropic, client } = await open(value);
  try { await client.models.retrieve(MODEL); } catch (e) { throw explain(Anthropic, e); }
  localStorage.setItem(KEY, value);
}
async function picture(blob) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => { throw { code: 'image_rejected' }; }), k = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.86).split(',')[1] } };
}
export function parse(text) {
  const from = text.search(/[[{]/), to = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'));
  try { return JSON.parse(text.slice(from, to + 1)); } catch { throw { code: 'invalid_json' }; }
}
async function json(prompt, { images, webSearch, signal } = {}) {
  const { Anthropic, client } = await open(key()), pics = await Promise.all([images || []].flat().map(picture));
  const messages = [{ role: 'user', content: [...pics, { type: 'text', text: prompt }] }];
  let text = '';
  try {
    for (let turn = 0; turn < 5; turn++) {
      const m = await client.beta.messages.stream({
        model: MODEL, max_tokens: 32000, output_config: { effort: 'medium' }, messages,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',     // a refused request is answered by another Claude model where one can
        ...(webSearch && { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 6 }] }),
      }, { signal }).finalMessage();
      if (m.stop_reason === 'refusal') throw { code: 'refused' };
      if (m.stop_reason === 'max_tokens') throw { code: 'invalid_json' };
      const last = m.content.findLastIndex(b => /tool/.test(b.type)); if (last >= 0) text = '';
      text += m.content.slice(last + 1).filter(b => b.type === 'text').map(b => b.text).join('');
      if (m.stop_reason !== 'pause_turn') return parse(text);
      messages.push({ role: 'assistant', content: m.content });
    }
  } catch (e) { throw explain(Anthropic, e); }
  throw { code: 'invalid_json' };
}
export const sample = () => (key() ? { json, limits: async () => ({ images: { maxCount: 8 }, webSearch: true }) } : null);
