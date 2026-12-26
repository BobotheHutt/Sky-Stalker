// Makes site/data/places.txt (cities of 15,000 people or more, largest first) and site/data/zones.json (the largest city of each time zone).
// npm i all-the-cities tz-lookup somewhere, then: node tools/build-places.mjs <that folder>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const need = createRequire(resolve(process.argv[2]) + '/x.js'), cities = need('all-the-cities'), tz = need('tz-lookup');
const out = n => new URL(`../site/data/${n}`, import.meta.url), r = x => Math.round(x * 100) / 100;
const list = cities.filter(c => c.population >= 15000 && c.featureCode !== 'PPLX').sort((a, b) => b.population - a.population);
const zones = [], first = {}, lines = list.map(c => {
  const [lon, lat] = c.loc.coordinates, z = tz(lat, lon); let i = zones.indexOf(z); if (i < 0) i = zones.push(z) - 1;
  first[z] ??= [c.name, c.country, r(lat), r(lon)];
  return [c.name, c.country, ['US', 'CA', 'AU'].includes(c.country) && /^[A-Z]+$/.test(c.adminCode) ? c.adminCode : '', r(lat), r(lon), i].join('|');
});
writeFileSync(out('places.txt'), zones.join('|') + '\n' + lines.join('\n'));
writeFileSync(out('zones.json'), JSON.stringify(first));
console.log(lines.length, 'places', zones.length, 'zones');
