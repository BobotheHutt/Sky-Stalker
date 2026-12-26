// Makes site/data/stars.json from the d3-celestial data package (npm i d3-celestial somewhere, then: node tools/build-stars.mjs <its data folder>)
import { readFileSync, writeFileSync } from 'node:fs';
const dir = process.argv[2] + '/', f = n => JSON.parse(readFileSync(dir + n)), r = x => Math.round(((x % 360) + 360) % 360 * 100) / 100, d = x => Math.round(x * 100) / 100;
const names = f('starnames.json'), stars = f('stars.6.json').features.map(s => {
  const [ra, dec] = s.geometry.coordinates, m = s.properties.mag, n = m < 2.1 && names[s.id]?.name; return [r(ra), d(dec), m, d(+s.properties.bv || 0.4), ...(n ? [n] : [])];
}).filter(s => s[2] < 6.01).sort((a, b) => a[2] - b[2]);
const figures = f('constellations.json').features, lines = f('constellations.lines.json').features.flatMap(c => c.geometry.coordinates.map(l => [figures.findIndex(x => x.id === c.id), ...l.flatMap(([a, b]) => [r(a), d(b)])]));      // each line starts with the number of its constellation
const cons = figures.map(c => [r(c.geometry.coordinates[0]), d(c.geometry.coordinates[1]), c.properties.name, +c.properties.rank, c.id]);
writeFileSync(new URL('../site/data/stars.json', import.meta.url), JSON.stringify({ stars, lines, cons }));
console.log(stars.length, 'stars', stars.filter(s => s[4]).map(s => s[4]).join(', '), lines.length, cons.length);
