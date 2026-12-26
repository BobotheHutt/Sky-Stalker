// Print the front page's order for a place: node tools/dump.mjs 39 -98 2026-12-26
import { readFileSync } from 'node:fs';
import { makeSky, eventsFor } from '../site/events.js';
import { rank } from '../site/rank.js';
const [lat = 39, lon = -98, at] = process.argv.slice(2), now = at ? Date.parse(at) : Date.now(), world = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url)));
for (const { e, score, away } of eventsFor(makeSky(+lat, +lon), world, now, now + 420 * 864e5).map(e => ({ e, ...rank(e, now) })).sort((a, b) => b.score - a.score)) console.log(score.toFixed(3), away ? 'away' : '    ', new Date(e.time).toISOString().slice(0, 16), e.wow.toFixed(2), e.title, '|', e.why);
