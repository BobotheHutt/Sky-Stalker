// Print the list for a place: node tools/dump.mjs 39 -98 2026-12-26 2027-12-31
import { eventsFor } from '../site/events.js';
const [lat = 39, lon = -98, a = new Date().toISOString(), b] = process.argv.slice(2), t = performance.now(), from = new Date(a), to = b ? new Date(b) : new Date(+from + 370 * 864e5);
for (const e of eventsFor(+lat, +lon, from, to)) console.log(new Date(e.time).toISOString().slice(0, 16), e.verdict.padEnd(5), String(Math.round(e.alt)).padStart(3), e.dir.padEnd(9), e.title, '|', e.why);
console.log(Math.round(performance.now() - t), 'ms');
