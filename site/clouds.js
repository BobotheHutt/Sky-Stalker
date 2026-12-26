// The cloud forecast for one place: how much of the sky is covered and how thick the cloud is, hour by hour, and from both the chance that a
// thing is seen. One small slice of the file that pipeline/clouds.py makes four times a day; every display reads the same object.
import { clamp } from './rank.js';

const HOUR = 36e5;
// How much of the high, thin cloud a thing shines through, 0 to 1 (a judgment). Low and middle cloud hides everything. Its share of all cloud, by the
// forecast thickness, is what airports reported at night (docs/BRAINSTORM.md); pipeline/usual.py has the same numbers
const THROUGH = { solar: 1, lunar: 1, moon: 1, meteor: 0, aurora: .1, star: .1, Moon: 1, Sun: 1, Venus: 1, Jupiter: .8, Mars: .55, Saturn: .45, Mercury: .4 };
const LOW = [[.7, .36], [1.25, .55], [2, .63], [5, .68], [9, .76], [12, .9]];
export const low = t => { if (t === null) return .68; const i = LOW.findIndex(p => t < p[0]); if (i < 1) return LOW.at(i)[1]; const [a, b] = [LOW[i - 1], LOW[i]]; return b[1] + (a[1] - b[1]) * (b[0] - t) / (b[0] - a[0]); };
export const through = e => e.type === 'planet' ? THROUGH[e.body] : e.type === 'pair' ? Math.min(THROUGH[e.x], THROUGH[e.y]) : THROUGH[e.type] ?? THROUGH[e.body] ?? THROUGH.star;

// the forecast at a place from its slice: hours (ms), cover (percent), thick (magnitudes)
export class Clouds {
  constructor(hours, cover, thick, about) { Object.assign(this, { hours, cover, thick }, about); }
  // for the hours that the newest satellite image reaches, its own; past them, the forecast
  at(m) { const s = this.soon; return s && m >= s.hours[0] && m <= s.hours.at(-1) ? s.at(m) : this.from(m); }
  from(m) { const h = this.hours, n = h.length; if (!n || m < h[0] - HOUR || m > h[n - 1] + HOUR) return null; let i = 0; while (i < n - 2 && h[i + 1] < m) i++; const f = clamp((m - h[i]) / (h[i + 1] - h[i]), 0, 1), mix = a => a ? a[i] + (a[i + 1] - a[i]) * f : null; return { cover: mix(this.cover), thick: mix(this.thick) }; }
  // the chance of seeing a thing at a moment: the part of the sky without cloud, and the high cloud that it shines through
  chance(m, share) { const c = this.at(m); return c && clamp(1 - c.cover / 100 * (1 - share * (1 - low(c.thick))), .02, .98); }
}
// where a place is in one of the two grids: the number of its square, and its position in it
export function find(g, lat, lon) { const y = (g.north - lat) / g.step, x = ((lon - g.west) % 360 + 360) % 360 / g.step, a = Math.floor(y / g.side), b = Math.floor(x / g.side); return y < 0 || a >= g.down || b >= g.across ? null : { n: a * g.across + b, y: y - a * g.side, x: x - b * g.side }; }
// the bytes of a square, blended between the four points around the place; null where the grid has no forecast
export function read(g, at, bytes) {
  const s = g.side + 1, T = g.hours.length, v = new Uint8Array(bytes); if (v.length !== 2 * T * s * s) throw new Error('not a cloud slice'); const j = Math.min(Math.floor(at.y), g.side - 1), i = Math.min(Math.floor(at.x), g.side - 1), a = at.y - j, b = at.x - i, out = [new Float32Array(T), new Float32Array(T)];
  for (let q = 0; q < 2; q++) for (const [p, r, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { let sum = 0; for (let t = 0; t < T; t++) { sum = sum + v[((q * T + t) * s + j + p) * s + i + r] & 255; if (!q && sum === 255) return null; out[q][t] += w * (q ? sum / 10 : sum); } }
  return out;
}
// one slot of a file, unpacked; null for an empty one
async function slot(url, g, at) {
  const from = g.at + at.n * g.size, r = await fetch(url, { headers: { range: `bytes=${from}-${from + g.size - 1}` }, signal: AbortSignal.timeout(12000) }); if (r.status !== 206) { r.body?.cancel(); throw new Error(`clouds: ${r.status}`); }
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); return n ? new Response(new Blob([new Uint8Array(b, 4, n)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : null;
}
// the coming hours outside the United States, with the clouds of the newest satellite image carried on (pipeline/satellite.py)
async function soon(place, base, json) {
  const all = await json(`${base}/live/now.json`), g = all.world, at = find(g, place.lat, place.lon); if (Date.now() - g.run > 6 * HOUR) return null;
  const b = await slot(`${base}/live/now/${all.file}`, g, at), got = b && read(g, at, b); return got && new Clouds(g.hours.map(h => h * HOUR), ...got, {});
}
export async function load(place, base, json) {
  const all = await json(`${base}/live/clouds.json`);
  for (const key of ['us', 'world']) {
    const g = all[key], at = find(g, place.lat, place.lon); if (!at) continue; const b = await slot(`${base}/live/clouds/${all.file}`, g, at), got = b && read(g, at, b); if (got) return new Clouds(g.hours.map(h => h * HOUR), ...got, { run: g.run, soon: key === 'world' ? await soon(place, base, json).catch(() => null) : null });
  }
  throw new Error('no clouds for this place');
}

/* ---- the usual odds, for what is further ahead than the forecast: the mean of the same chance over the years of an archive (pipeline/usual.py) ---- */
export class Usual {
  constructor(g, at, bytes) { this.v = new Uint8Array(bytes); this.g = g; this.at = at; if (this.v.length !== 2 * 48 * (g.side + 1) ** 2) throw new Error('not a slice of the usual odds'); }
  chance(m, share) {                                               // between the months' middles, the times of day (UTC), faint and bright, and the four points around the place
    const { g, at } = this, s = g.side + 1, d = new Date(m), mo = d.getUTCMonth() + (d.getUTCDate() - 15) / 30, h = (d.getUTCHours() + d.getUTCMinutes() / 60) / 6;
    const pair = (x, wrap, max) => { const i = Math.min(Math.floor(x), max ?? Infinity), f = x - i; return [[wrap ? (i + wrap) % wrap : i, 1 - f], [wrap ? (i + 1) % wrap : i + 1, f]]; }; let sum = 0;
    for (const [k, a] of [[0, 1 - share], [1, share]]) for (const [q, b] of pair(mo, 12)) for (const [t, c] of pair(h, 4)) for (const [y, e] of pair(at.y, 0, g.side - 1)) for (const [x, f] of pair(at.x, 0, g.side - 1)) sum += a * b * c * e * f * this.v[(((k * 12 + q) * 4 + t) * s + y) * s + x];
    return sum / 100;
  }
}
export async function loadUsual(place, base, json) { const g = await json(`${base}/live/usual.json`), at = find(g, place.lat, place.lon); return new Usual(g, at, await slot(`${base}/live/usual/${g.name}.bin`, g, at)); }

/* ---- words ---- */
const amount = c => c < 12 ? 'Clear' : c < 35 ? 'Mostly clear' : c < 65 ? 'About half covered' : c < 88 ? 'Mostly covered' : 'Overcast', kind = t => t === null ? '' : t < 2.5 ? 'thin ' : t < 6 ? '' : 'thick ';
export const sayClouds = c => `${amount(c.cover)} (${Math.round(c.cover / 5) * 5}% ${c.cover < 12 ? '' : kind(c.thick)}cloud)`;
export const percent = p => `${clamp(Math.round(p * 20) * 5, 5, 95)}%`;          // never none, never certain
