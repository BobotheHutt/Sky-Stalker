// Writes site/data/events.json, the world's record of events (site/record.js). It only needs running again to add years or change record.js.
// npm i all-the-cities somewhere, then: node tools/build-events.mjs <that folder> [first year] [year after the last]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { record } from '../site/record.js';
const cities = createRequire(resolve(process.argv[2]) + '/x.js')('all-the-cities').filter(c => c.population > 1e5), RAD = Math.PI / 180;
const from = Date.UTC(+(process.argv[3] ?? 2026), process.argv[3] ? 0 : 11, 1), to = Date.UTC(+(process.argv[4] ?? 2042), 0, 1), events = record(from, to);
for (const e of events) if (e.lat !== undefined) {            // the nearest city of 100,000 to the point of greatest eclipse, if there is one within 400 km
  const far = c => { const [lon, lat] = c.loc.coordinates; return 6371 * Math.acos(Math.min(1, Math.sin(lat * RAD) * Math.sin(e.lat * RAD) + Math.cos(lat * RAD) * Math.cos(e.lat * RAD) * Math.cos((lon - e.lon) * RAD))); };
  const c = cities.reduce((p, x) => far(x) < far(p) ? x : p); if (far(c) < 400) e.near = [c.name, c.country];
}
writeFileSync(new URL('../site/data/events.json', import.meta.url), JSON.stringify({ from, to, events }));
console.log(events.length, 'events', Object.entries(Object.groupBy(events, e => e.type)).map(([k, v]) => `${k} ${v.length}`).join(', '));
