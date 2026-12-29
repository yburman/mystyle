// Minimal ZIP writer (stored, no compression) for the full data export.
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files) {
  const parts = [], dir = []; let at = 0;
  const rec = (sig, list) => { const b = new DataView(new ArrayBuffer(4 + list.reduce((s, x) => s + x[0], 0))); b.setUint32(0, sig, true); let o = 4; for (const [n, v] of list) { n === 2 ? b.setUint16(o, v, true) : b.setUint32(o, v, true); o += n; } return new Uint8Array(b.buffer); };
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), data = f.data, c = crc(data), d = new Date(), t = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), y = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const core = [[2, 20], [2, 0x800], [2, 0], [2, t], [2, y], [4, c], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    const h = rec(0x04034b50, core); parts.push(h, name, data);
    dir.push(rec(0x02014b50, [[2, 20], ...core, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), name);
    at += h.length + name.length + data.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0);
  return new Blob([...parts, ...dir, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])], { type: 'application/zip' });
}
