// Small shared helpers. No app state lives here.
export * from '../vendor/preact-htm.js';

export const uid = () => {
  const a = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(a, b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4);
};
export const clone = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
export const cx = (...a) => a.filter(Boolean).join(' ');
export const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const norm = s => String(s ?? '').toLowerCase().trim();
export const arr = v => (Array.isArray(v) ? v : v ? [v] : []);
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
export const listText = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// Dates: always the local calendar day.
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const fmtDay = (s, o = { month: 'short', day: 'numeric', year: 'numeric' }) => (s ? (typeof s === 'number' ? new Date(s) : parseDay(s)).toLocaleDateString(undefined, o) : '');
export const daysAgo = s => Math.round((parseDay(today()) - parseDay(s)) / 864e5);
export const agoText = s => { const n = daysAgo(s); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 30 ? `${n} days ago` : fmtDay(s); };

export const money = (v, cur = 'USD') => {
  const n = Number(v);
  if (v === '' || v == null || !isFinite(n)) return '';
  try { return n.toLocaleString(undefined, { style: 'currency', currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }); } catch { return String(n); }
};

// Lengths are stored in inches and shown in the unit chosen in Settings.
export const toUnit = (inch, unit) => (unit === 'cm' ? inch * 2.54 : inch);
export const fromUnit = (v, unit) => (unit === 'cm' ? v / 2.54 : v);
export const fmtLen = (inch, unit) => {
  if (inch == null || !isFinite(inch)) return '';
  const v = Math.round(toUnit(inch, unit) * 10) / 10;
  return unit === 'cm' ? `${v} cm` : `${v}″`;
};
export const safeUrl = u => (/^https?:\/\/[^\s]+$/i.test(String(u || '').trim()) ? String(u).trim() : '');
export const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
