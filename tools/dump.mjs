// Print the front page's sections for a place, or for the world: node tools/dump.mjs [39 -98 [2026-12-26]]
import { readFileSync } from 'node:fs';
import { localizer } from '../site/events.js';
import { sections } from '../site/rank.js';
const [lat, lon, at] = process.argv.slice(2), now = at ? Date.parse(at) : Date.now(), world = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url)));
for (const [name, l] of Object.entries(sections(localizer(lat ? { lat: +lat, lon: +lon } : null, world).range(now, now + 420 * 864e5), now))) { console.log(name); for (const e of l) console.log(' ', new Date(e.time).toISOString().slice(0, 10), e.w.wow.toFixed(2), e.wow.toFixed(2), e.title.padEnd(34), e.note ?? ''); }
