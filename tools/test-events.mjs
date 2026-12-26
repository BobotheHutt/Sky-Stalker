// Checks the calculations against well-known past events: node tools/test-events.mjs
import assert from 'node:assert/strict';
import * as A from '../site/vendor/astronomy.js';
import { vec, hor, turn } from '../site/sky.js';
import { eventsFor, auroraKp, makeSky, faintest } from '../site/events.js';
const get = (lat, lon, a, b, re) => eventsFor(lat, lon, new Date(a), new Date(b)).filter(e => re.test(e.title));
const near = (e, iso, min) => assert.ok(Math.abs(e.time - Date.parse(iso)) < min * 6e4, `${e.title}: ${new Date(e.time).toISOString()} is not ${iso}`);
let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); };

test('2024 eclipse: total in Dallas, partial in New York, not visible in Sydney', () => {
  const [d] = get(32.78, -96.8, '2024-04-01', '2024-04-20', /solar/); near(d, '2024-04-08T18:42:40Z', 2); assert.equal(d.verdict, 'go'); assert.match(d.why, /completely covered/);
  const [y] = get(40.71, -74.01, '2024-04-01', '2024-04-20', /solar/); assert.match(y.why, /(89|90|91)%/);
  assert.equal(get(-33.87, 151.2, '2024-04-01', '2024-04-20', /solar/)[0].verdict, 'no');
});
test('March 2025 total lunar eclipse', () => { const [e] = get(39, -98, '2025-03-01', '2025-03-30', /lunar/); near(e, '2025-03-14T06:59:00Z', 6); assert.equal(e.verdict, 'go'); });
test('December 2020: Jupiter and Saturn almost touch', () => { const [e] = get(39, -98, '2020-12-01', '2020-12-31', /Jupiter next to Saturn/); near(e, '2020-12-21T23:59:00Z', 26 * 60); assert.match(e.why, /almost touch/); });
test('Harvest Moon 2024 (Sep 17) and 2025 (Oct 6-7)', () => { near(get(39, -98, '2024-08-25', '2024-11-01', /Harvest/)[0], '2024-09-18T00:30:00Z', 26 * 60); near(get(39, -98, '2025-08-25', '2025-11-10', /Harvest/)[0], '2025-10-07T00:30:00Z', 26 * 60); });
test('Seasonal Blue Moon, August 19 2024, and no other that year', () => { const m = get(39, -98, '2024-01-01', '2024-12-31', /Blue/); assert.equal(m.length, 1); near(m[0], '2024-08-20T02:00:00Z', 26 * 60); });
test('Mars at its best, January 2025; Jupiter, December 2024', () => { near(get(39, -98, '2024-11-01', '2025-03-01', /Mars at its best/)[0], '2025-01-16T06:00:00Z', 26 * 60); near(get(39, -98, '2024-11-01', '2025-03-01', /Jupiter at its best/)[0], '2024-12-07T21:00:00Z', 26 * 60); });
test('Perseids fall on August 11-13; moonlight costs meteors (2025 bright Moon, 2026 new Moon)', () => {
  const [a] = get(39, -98, '2025-07-20', '2025-08-25', /Perseid/), [b] = get(39, -98, '2026-07-20', '2026-08-25', /Perseid/);
  for (const e of [a, b]) assert.ok([11, 12, 13].includes(new Date(e.time).getUTCDate())); assert.ok(b.rate > 2 * a.rate, `${a.rate} ${b.rate}`);
});
test('Faintest star: about 6.5 with no Moon, far worse under a high full Moon', () => { const s = makeSky(39, -98); assert.ok(faintest(s, Date.parse('2026-08-13T08:00Z')) > 6.3); assert.ok(faintest(s, Date.parse('2027-12-14T06:30Z')) < 4.7); });
test('Aurora: Fairbanks needs little, Chicago a strong storm, Miami out of reach', () => { assert.ok(auroraKp(64.8, -147.7) < 1); const c = auroraKp(41.9, -87.6); assert.ok(c > 4 && c < 7, c); assert.ok(auroraKp(25.8, -80.2) > 9); });
test('Alaska midsummer, the equator and the far south all give a list, with every event on or above the horizon', () => { for (const [la, lo] of [[71.3, -156.8], [0, 0], [-54, -68]]) for (const e of eventsFor(la, lo, new Date('2027-01-01'), new Date('2028-01-01'))) { assert.ok(Number.isFinite(e.time) && Number.isFinite(e.alt)); if (e.verdict === 'go') assert.ok(e.alt > 0, `${la} ${e.title} ${e.alt}`); } });
test('Ids are unique', () => { const ids = eventsFor(39, -98, new Date('2027-01-01'), new Date('2029-01-01')).map(e => e.id); assert.equal(new Set(ids).size, ids.length); });
test('A full moon is shown on the evening nearest to it (January 22 2027)', () => { const [e] = get(39, -98, '2027-01-10', '2027-01-30', /Wolf/); near(e, '2027-01-23T00:30:00Z', 60); });
test('The sky view and the list agree on where a star is, and north and east are the right way round', () => {
  const s = makeSky(39, -98), m = Date.parse('2027-01-10T04:00Z'), rot = A.Rotation_EQJ_HOR(A.MakeTime(new Date(m)), s.obs).rot;
  for (const [ra, dec] of [[101.29, -16.72], [279.23, 38.78], [37.95, 89.26], [88.79, 7.41]]) { const [x, y, z] = turn(rot, vec(ra, dec)), h = s.fixed(ra, dec, m), w = hor(h.az, h.alt); assert.ok(x * w[0] + y * w[1] + z * w[2] > Math.cos(.7 * Math.PI / 180), `${ra}`); }
  assert.ok(hor(0, 0)[0] > .99 && hor(90, 0)[1] < -.99);
});
console.log(n, 'passed');
