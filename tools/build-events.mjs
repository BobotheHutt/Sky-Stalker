// Writes site/data/events.json, the world's record of events (site/record.js). It only needs running again to add years or change record.js; then run build-world.mjs.
// npm i all-the-cities somewhere, then: node tools/build-events.mjs <that folder> [first year] [year after the last]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { record } from '../site/record.js';
import { CLOSEST } from '../site/apophis.js';
import { idOf } from '../site/names.js';
const cities = createRequire(resolve(process.argv[2]) + '/x.js')('all-the-cities').filter(c => c.population > 1e5), RAD = Math.PI / 180;
const from = Date.UTC(+(process.argv[3] ?? 2026), process.argv[3] ? 0 : 11, 1), to = Date.UTC(+(process.argv[4] ?? 2042), 0, 1), events = record(from, to);
// and what does not repeat: an asteroid that the eye can see, from site/apophis.js
if (CLOSEST >= from && CLOSEST < to) { const a = { type: 'asteroid', peak: CLOSEST, name: 'Apophis' }; events.push({ id: idOf(a), ...a }); events.sort((a, b) => a.peak - b.peak); }
const city = (la, lo, most) => {                               // the nearest city of 100,000, if there is one within reach
  let best = null, d = most; for (const c of cities) { const [lon, lat] = c.loc.coordinates; if (Math.abs(lat - la) * 111 > d) continue; const k = 6371 * Math.acos(Math.min(1, Math.sin(lat * RAD) * Math.sin(la * RAD) + Math.cos(lat * RAD) * Math.cos(la * RAD) * Math.cos((lon - lo) * RAD))); if (k < d) { d = k; best = c; } }
  return best && [best.name, best.country];
};
for (const e of events) if (e.path) { const c = city(e.lat, e.lon, 400); if (c) e.near = c; }
// an event that is already in the record keeps its id, and so its page's address, also when its date is corrected
const old = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url))).events, like = e => idOf({ ...e, peak: 0 }), kept = new Set();
for (const e of events) { const was = old.filter(o => like(o) === like(e) && !kept.has(o.id)).sort((a, b) => Math.abs(a.peak - e.peak) - Math.abs(b.peak - e.peak))[0]; if (was && Math.abs(was.peak - e.peak) < 9 * 864e5) { e.id = was.id; kept.add(was.id); } }
const twice = events.length - new Set(events.map(e => e.id)).size; if (twice) throw new Error(`${twice} ids are used twice`);
writeFileSync(new URL('../site/data/events.json', import.meta.url), JSON.stringify({ from, to, events }));
console.log(events.length, 'events', Object.entries(Object.groupBy(events, e => e.type)).map(([k, v]) => `${k} ${v.length}`).join(', '));
