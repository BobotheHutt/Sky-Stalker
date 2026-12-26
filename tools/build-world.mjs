// Adds to every event in site/data/events.json what is the same for everyone (w): how striking it is where it is best (wow), where that is (at),
// years until one as good comes (gap), the meteors an hour there (rate), and the countries an eclipse's path crosses, in its order (lands).
// Run after build-events.mjs, or when the judgments in events.js change. Borders: Natural Earth 1:50m (public domain).
//   npm i world-atlas topojson-client d3-geo somewhere, then: node tools/build-world.mjs <that folder>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { viewOf } from '../site/world.js';
import { localEvent, makeSky, moonWow } from '../site/events.js';
import { SearchLocalSolarEclipse, MakeTime, Observer } from '../site/vendor/astronomy.js';
import { shadow, SHOWERS } from '../site/record.js';

const file = new URL('../site/data/events.json', import.meta.url), J = JSON.parse(readFileSync(file)), CORES = 4, DAY = 864e5;
const WHOLE = { 'W. Sahara': 'Western Sahara', 'Dem. Rep. Congo': 'the Democratic Republic of the Congo', 'Congo': 'the Republic of the Congo', 'Central African Rep.': 'the Central African Republic', 'S. Sudan': 'South Sudan', 'Eq. Guinea': 'Equatorial Guinea', 'Dominican Rep.': 'the Dominican Republic', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Solomon Is.': 'the Solomon Islands', 'United States of America': 'the United States', 'United Kingdom': 'the United Kingdom', 'Philippines': 'the Philippines', 'Netherlands': 'the Netherlands', 'Bahamas': 'the Bahamas', 'Gambia': 'the Gambia', 'Maldives': 'the Maldives', 'Marshall Is.': 'the Marshall Islands', 'Cook Is.': 'the Cook Islands', 'Fr. Polynesia': 'French Polynesia', 'Faeroe Is.': 'the Faroe Islands', 'Czechia': 'Czechia', 'eSwatini': 'Eswatini', 'S\u00e3o Tom\u00e9 and Principe': 'S\u00e3o Tom\u00e9 and Pr\u00edncipe', 'Falkland Is.': 'the Falkland Islands', 'United Arab Emirates': 'the United Arab Emirates', 'Turks and Caicos Is.': 'the Turks and Caicos Islands', 'Cayman Is.': 'the Cayman Islands', 'Pitcairn Is.': 'the Pitcairn Islands', 'N. Mariana Is.': 'the Northern Mariana Islands' };

if (!isMainThread) {
  const need = createRequire(resolve(process.argv[2]) + '/x.js'), { feature } = need('topojson-client'), { geoContains, geoBounds } = await import(need.resolve('d3-geo')), t = need('world-atlas/countries-50m.json');
  const lands = feature(t, t.objects.countries).features.map(f => ({ f, n: f.properties.name, b: geoBounds(f) })), over = ([lon, lat]) => lands.filter(({ b: [[w, s], [e, n]] }) => lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e)).find(({ f }) => geoContains(f, [lon, lat]))?.n;
  const name = (n, lon) => n === 'France' && lon < -40 ? 'French Guiana' : n === 'Somaliland' ? 'Somalia' : n === 'N. Cyprus' ? 'Cyprus' : WHOLE[n] ?? n;
  const out = []; for (let i = workerData; i < J.events.length; i += CORES) {
    const w = {}, e = { ...J.events[i], w }; let v = null; if (e.type === 'moon') { w.wow = moonWow(e); w.at = [0, 0]; } else {
      v = viewOf(e); w.at = e.path ? [e.lat, e.lon] : v.best.slice(0, 2); const l = localEvent(makeSky(...w.at), e); w.wow = l.wow; if (l.rate) w.rate = Math.round(Math.min(l.rate, SHOWERS[e.name].zhr)); }
    if (v?.band) {                                             // the middle of the path, both edges, and between them, close enough together for a small country
      const wrap = x => ((x + 540) % 360) - 180, seen = new Set(), fine = shadow(e.peak, .02);
      // the shadow races at the ends of its path, near sunrise and sunset: there every quarter of a degree around is tried by itself, the nearest to the known path first
      const ends = (c, from) => { const l = []; for (let y = -7; y <= 7; y += .25) for (let x = -7; x <= 7; x += .25) { const lat = c[0] + y, lon = wrap(c[1] + x / Math.cos(c[0] * Math.PI / 180)); if (Math.abs(lat) < 89) l.push([lat, lon, Math.hypot(lat - from[1], wrap(lon - from[0]) * Math.cos(lat * Math.PI / 180))]); } return l.map(([lat, lon, d]) => ({ n: over([lon, lat]), lat, lon, d })).filter(q => q.n).filter(q => { const k = SearchLocalSolarEclipse(MakeTime(new Date(e.peak - DAY / 2)), new Observer(q.lat, q.lon, 0)); return k.total_begin && Math.abs(k.peak.time.date - e.peak) < DAY / 3 && Math.max(k.total_begin.altitude, k.total_end.altitude) > 0; }).sort((a, b) => a.d - b.d).map(q => name(q.n, q.lon)); };
      const m = v.band.line.length, r = v.band.ring, rows = v.band.line.map((c, k) => [r[k], c, r[2 * m - 1 - k]]);
      const first = ends(fine[0], v.band.line[0]), late = ends(fine.at(-1), v.band.line.at(-1)); for (const n of [...new Set(first)].reverse()) seen.add(n);
      for (let k = 0; k < m; k++) for (let s = 0; s < 6; s++) for (let q = 0; q <= 8; q++) { const at = z => { const a = rows[z][q < 4 ? 0 : 1], b = rows[z][q < 4 ? 1 : 2], f = (q % 4) / 4; return q === 8 ? rows[z][2] : [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }, a = at(k), b = at(Math.min(m - 1, k + 1)), lon = wrap(a[0] + (b[0] - a[0]) * s / 6), n = over([lon, a[1] + (b[1] - a[1]) * s / 6]); if (n) seen.add(name(n, lon)); }
      for (const n of late) seen.add(n);
      w.lands = [...seen];
    }
    w.wow = Math.round(w.wow * 1e4) / 1e4; w.at = w.at.map(x => Math.round(x * 100) / 100); out.push([e.id, w]);
  }
  parentPort.postMessage(out);
} else {
  const got = new Map((await Promise.all(Array.from({ length: CORES }, (_, i) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: i, argv: process.argv.slice(2) }).on('message', ok).on('error', no))))).flat());
  const like = e => e.type === 'meteor' ? e.name : e.type === 'planet' ? e.body : e.type === 'pair' ? e.x + e.y : e.type; for (const e of J.events) e.w = got.get(e.id);
  for (const e of J.events) { const n = J.events.find(x => x.peak > e.peak && like(x) === like(e) && x.w.wow >= e.w.wow * .95); e.w.gap = Math.round(((n?.peak ?? J.to) - e.peak) / DAY / 36.525) / 10; }
  writeFileSync(file, JSON.stringify(J)); const odd = new Set(J.events.flatMap(e => e.w.lands ?? []).filter(n => /\./.test(n))); console.log(J.events.length, 'events', odd.size ? `names to spell out: ${[...odd]}` : '');
}
