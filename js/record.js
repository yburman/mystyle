// The editable garment record, shared by "add" and "edit".
import { html, arr, cx } from './lib.js';
import { SECTIONS, GROUPS } from './schema.js';
import { Field, Text } from './ui.js';
import { groupOf, catOf } from './model.js';

export const visible = (f, item) => !f.groups || f.groups.includes(groupOf(item));
export const setField = (item, k, v) => { const src = { ...item.src }; delete src[k]; const n = { ...item, [k]: v, src }; if (k === 'category') delete n.wornAs; return n; };
const filled = (s, i) => s.fields.filter(f => visible(f, i) && arr(i[f.k]).length).length;

export function RecordForm({ value, onChange, pre = 'f' }) {
  const flexible = ['Athletic clothing', 'Other'].includes(value.category);
  return html`<div class="record">${SECTIONS.map((s, n) => html`<details open=${n < 2 || s.id === 'sizing'} key=${s.id}><summary><h3>${s.title}</h3><small>${filled(s, value)} of ${s.fields.filter(f => visible(f, value)).length} filled in</small></summary>
    <div class="fields">${s.fields.filter(f => visible(f, value)).map(f => html`<${Field} key=${f.k} f=${f} id=${pre + '-' + f.k} value=${value[f.k]} src=${value.src?.[f.k]} onChange=${v => onChange(setField(value, f.k, v))} />`)}
    ${s.id === 'details' && flexible && html`<${Text} id=${pre + '-worn'} label="Worn as" value=${GROUPS[value.wornAs || catOf(value).group]} opts=${Object.values(GROUPS)} onChange=${v => onChange({ ...value, wornAs: Object.keys(GROUPS).find(k => GROUPS[k] === v) || undefined })} hint="Sets the fit questions and outfit slot." />`}
    ${s.id === 'personal' && html`<div class="field wide switches">${[['favorite', 'Favorite'], ['reference', 'Best-fitting reference'], ['owned', 'I still own this']].map(([k, l]) => html`<label class="check"><input type="checkbox" id=${pre + '-' + k} checked=${k === 'owned' ? value.owned !== false : !!value[k]} onChange=${e => onChange({ ...value, [k]: e.target.checked })} /><span>${l}</span></label>`)}</div>`}
    </div></details>`)}</div>`;
}
export const cleanRecord = r => { const o = { ...r }; for (const f of SECTIONS.flatMap(s => s.fields)) { if (typeof o[f.k] === 'string') o[f.k] = o[f.k].trim(); if (!arr(o[f.k]).length) delete o[f.k]; } if (o.src) for (const k of Object.keys(o.src)) if (o[k] == null) delete o.src[k]; return o; };
