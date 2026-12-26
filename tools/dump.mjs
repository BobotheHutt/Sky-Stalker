// Print the front page's order for a place: node tools/dump.mjs 39 -98 2026-12-26 country, with what each part of the score contributes
import { readFileSync } from 'node:fs';
import { localizer } from '../site/events.js';
import { order } from '../site/rank.js';
const [lat = 39, lon = -98, at, reach = 'country'] = process.argv.slice(2), now = at ? Date.parse(at) : Date.now(), world = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url)));
for (const { e, score, away, f } of order(localizer({ lat: +lat, lon: +lon }, world).range(now, now + 420 * 864e5), now, { reach })) console.log(score.toFixed(3), away ? `${Math.round(e.there.km)} km`.padEnd(9) : 'here     ', new Date(e.time).toISOString().slice(0, 10), e.title.padEnd(34), Object.entries(f).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '));
