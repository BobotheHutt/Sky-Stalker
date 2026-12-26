// Writes site/data/events.json, the world's record of events (site/record.js). It only needs running again to add years or change record.js.
// npm i all-the-cities somewhere, then: node tools/build-events.mjs <that folder> [first year] [year after the last]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { record } from '../site/record.js';
const cities = createRequire(resolve(process.argv[2]) + '/x.js')('all-the-cities').filter(c => c.population > 1e5), RAD = Math.PI / 180;
const from = Date.UTC(+(process.argv[3] ?? 2026), process.argv[3] ? 0 : 11, 1), to = Date.UTC(+(process.argv[4] ?? 2042), 0, 1), events = record(from, to);
const city = (la, lo, most) => {                               // the nearest city of 100,000, if there is one within reach
  let best = null, d = most; for (const c of cities) { const [lon, lat] = c.loc.coordinates; if (Math.abs(lat - la) * 111 > d) continue; const k = 6371 * Math.acos(Math.min(1, Math.sin(lat * RAD) * Math.sin(la * RAD) + Math.cos(lat * RAD) * Math.cos(la * RAD) * Math.cos((lon - lo) * RAD))); if (k < d) { d = k; best = c; } }
  return best && [best.name, best.country];
};
for (const e of events) if (e.path) { const c = city(e.lat, e.lon, 400); if (c) e.near = c; }
writeFileSync(new URL('../site/data/events.json', import.meta.url), JSON.stringify({ from, to, events }));
console.log(events.length, 'events', Object.entries(Object.groupBy(events, e => e.type)).map(([k, v]) => `${k} ${v.length}`).join(', '));
