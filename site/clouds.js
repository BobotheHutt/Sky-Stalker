// The cloud forecast for one place: how much of the sky is covered and how thick the cloud is, hour by hour, and from both the chance that a
// thing is seen. One small slice of the file that pipeline/clouds.py makes four times a day; every display reads the same object.
import { clamp } from './rank.js';

const HOUR = 36e5;
// how many magnitudes of cloud a thing shines through (a judgment): thin cloud takes the meteors and leaves the Moon
const THROUGH = { solar: 10, lunar: 8, moon: 8, meteor: 1.5, aurora: 2, star: 2, Moon: 8, Sun: 10, Venus: 8, Jupiter: 6.5, Mars: 5, Saturn: 4.5, Mercury: 4 };
export const through = e => e.type === 'planet' ? THROUGH[e.body] : e.type === 'pair' ? Math.min(THROUGH[e.x], THROUGH[e.y]) : THROUGH[e.type] ?? THROUGH[e.body] ?? THROUGH.star;

// the forecast at a place from its slice: hours (ms), cover (percent), thick (magnitudes)
export class Clouds {
  constructor(hours, cover, thick, about) { Object.assign(this, { hours, cover, thick }, about); }
  at(m) { const h = this.hours, n = h.length; if (!n || m < h[0] - HOUR || m > h[n - 1] + HOUR) return null; let i = 0; while (i < n - 2 && h[i + 1] < m) i++; const f = clamp((m - h[i]) / (h[i + 1] - h[i]), 0, 1), mix = a => a ? a[i] + (a[i + 1] - a[i]) * f : null; return { cover: mix(this.cover), thick: mix(this.thick) }; }
  // the chance of seeing a thing at a moment: it is in the open part of the sky, or behind cloud that it shines through
  chance(m, magnitudes) { const c = this.at(m); if (!c) return null; const s = c.cover / 100, t = c.thick ?? 6; return clamp(1 - s + s / (1 + Math.exp((t - magnitudes) * 1.6)), .02, .98); }
}
// where a place is in one of the two grids: the number of its square, and its position in it
export function find(g, lat, lon) { const y = (g.north - lat) / g.step, x = ((lon - g.west) % 360 + 360) % 360 / g.step, a = Math.floor(y / g.side), b = Math.floor(x / g.side); return y < 0 || a >= g.down || b >= g.across ? null : { n: a * g.across + b, y: y - a * g.side, x: x - b * g.side }; }
// the bytes of a square, blended between the four points around the place; null where the grid has no forecast
export function read(g, at, bytes) {
  const s = g.side + 1, T = g.hours.length, v = new Uint8Array(bytes); if (v.length !== 2 * T * s * s) throw new Error('not a cloud slice'); const j = Math.min(Math.floor(at.y), g.side - 1), i = Math.min(Math.floor(at.x), g.side - 1), a = at.y - j, b = at.x - i, out = [new Float32Array(T), new Float32Array(T)];
  for (let q = 0; q < 2; q++) for (const [p, r, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { let sum = 0; for (let t = 0; t < T; t++) { sum = sum + v[((q * T + t) * s + j + p) * s + i + r] & 255; if (!q && sum === 255) return null; out[q][t] += w * (q ? sum / 10 : sum); } }
  return out;
}
export async function load(place, base, json) {
  const all = await json(`${base}/live/clouds.json`);
  for (const key of ['us', 'world']) {
    const g = all[key], at = find(g, place.lat, place.lon); if (!at) continue; const from = g.at + at.n * g.size, r = await fetch(`${base}/live/clouds/${all.file}`, { headers: { range: `bytes=${from}-${from + g.size - 1}` }, signal: AbortSignal.timeout(12000) });
    if (r.status !== 206) { r.body?.cancel(); throw new Error(`clouds: ${r.status}`); } const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); if (!n) continue;
    const got = read(g, at, await new Response(new Blob([new Uint8Array(b, 4, n)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); if (got) return new Clouds(g.hours.map(h => h * HOUR), ...got, { run: g.run });
  }
  throw new Error('no clouds for this place');
}

/* ---- words ---- */
const amount = c => c < 12 ? 'Clear' : c < 35 ? 'Mostly clear' : c < 65 ? 'About half covered' : c < 88 ? 'Mostly covered' : 'Overcast', kind = t => t === null ? '' : t < 2.5 ? 'thin ' : t < 6 ? '' : 'thick ';
export const sayClouds = c => `${amount(c.cover)} (${Math.round(c.cover / 5) * 5}% ${c.cover < 12 ? '' : kind(c.thick)}cloud)`;
export const percent = p => `${clamp(Math.round(p * 20) * 5, 5, 95)}%`;          // never none, never certain
