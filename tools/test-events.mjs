// Checks the calculations against well-known past events: node tools/test-events.mjs
import assert from 'node:assert/strict';
import * as A from '../site/vendor/astronomy.js';
import { vec, hor, turn } from '../site/sky.js';
import { readFileSync } from 'node:fs';
import { makeSky, faintest, localEvent, localizer, tonight, nightNow, ceiling } from '../site/events.js';
import { record } from '../site/record.js';
import { idOf, yearOf, bare } from '../site/names.js';
import { Clouds, Usual, find, low, read } from '../site/clouds.js';
import { viewOf, span } from '../site/world.js';
import { rank, order, auroraKp, auroraView } from '../site/rank.js';
const DAY = 864e5, get = (lat, lon, a, b, re) => { const s = makeSky(lat, lon); return record(Date.parse(a), Date.parse(b)).map(e => localEvent(s, e)).filter(e => re.test(e.title)); };
const near = (e, iso, min) => assert.ok(Math.abs(e.time - Date.parse(iso)) < min * 6e4, `${e.title}: ${new Date(e.time).toISOString()} is not ${iso}`);
const eventsFor = (la, lo, a, b) => localizer({ lat: la, lon: lo }, world).range(a, b);
const world = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url)));
let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); };

test('2024 eclipse: total in Dallas, about 90% in New York, not visible in Sydney', () => {
  const [d] = get(32.78, -96.8, '2024-04-01', '2024-04-20', /solar/); near(d, '2024-04-08T18:42:40Z', 2); assert.equal(d.seen, 'total'); assert.equal(d.wow, 1);
  const [y] = get(40.71, -74.01, '2024-04-01', '2024-04-20', /solar/); assert.ok(y.cover > .88 && y.cover < .92, y.cover); assert.ok(y.wow < d.wow / 2);
  assert.equal(get(-33.87, 151.2, '2024-04-01', '2024-04-20', /solar/)[0].here, false);
});
test('March 2025 total lunar eclipse', () => { const [e] = get(39, -98, '2025-03-01', '2025-03-30', /lunar/); near(e, '2025-03-14T06:59:00Z', 6); assert.ok(e.here && e.share > .97); });
test('December 2020: Jupiter and Saturn almost touch', () => { const [e] = get(39, -98, '2020-12-01', '2020-12-31', /Jupiter next to Saturn/); near(e, '2020-12-21T23:59:00Z', 26 * 60); assert.ok(e.apart < .15, e.apart); });
test('Seasonal Blue Moon, August 19 2024, and no other that year', () => { const m = get(39, -98, '2024-01-01', '2024-12-31', /Blue/); assert.equal(m.length, 1); near(m[0], '2024-08-20T02:00:00Z', 26 * 60); });
test('Mars at its best, January 2025; Jupiter, December 2024', () => { near(get(39, -98, '2024-11-01', '2025-03-01', /Mars at its best/)[0], '2025-01-16T06:00:00Z', 26 * 60); near(get(39, -98, '2024-11-01', '2025-03-01', /Jupiter at its best/)[0], '2024-12-07T21:00:00Z', 26 * 60); });
test('Perseids fall on August 11-13; moonlight costs meteors (2025 bright Moon, 2026 new Moon)', () => {
  const [a] = get(39, -98, '2025-07-20', '2025-08-25', /Perseid/), [b] = get(39, -98, '2026-07-20', '2026-08-25', /Perseid/);
  for (const e of [a, b]) assert.ok([11, 12, 13].includes(new Date(e.time).getUTCDate())); assert.ok(b.rate > 2 * a.rate, `${a.rate} ${b.rate}`);
});
test('Faintest star: about 6.5 with no Moon, far worse under a high full Moon', () => { const s = makeSky(39, -98); assert.ok(faintest(s, Date.parse('2026-08-13T08:00Z')) > 6.3); assert.ok(faintest(s, Date.parse('2027-12-14T06:30Z')) < 4.7); });
test('Aurora: Fairbanks needs little, Chicago a strong storm, Miami out of reach, and the south works like the north', () => { assert.ok(auroraKp(64.8, -147.7) < 1); const c = auroraKp(41.9, -87.6); assert.ok(c > 4 && c < 7, c); assert.ok(auroraKp(25.8, -80.2) > 9); const h = auroraKp(-42.88, 147.33); assert.ok(h > 2 && h < 7, h); assert.ok(auroraKp(-33.87, 151.2) > h); });
test('Meteor shower peaks agree with the International Meteor Organization\u2019s 2027 calendar', () => {
  // the calendar's time and solar longitude for the Eta Aquariids differ from each other by 6 hours; the shower's peak lasts days
  const all = record(Date.parse('2027-01-01'), Date.parse('2028-01-01')).filter(e => e.type === 'meteor');
  for (const [name, iso] of Object.entries({ Quadrantid: '01-04T03:25', Lyrid: '04-23T01:40', 'Eta Aquariid': '05-06T09:00', Perseid: '08-13T09:00', Leonid: '11-18T06:00', Geminid: '12-14T20:00', Ursid: '12-23T04:00' })) { const e = all.find(e => e.name === name); assert.ok(Math.abs(e.peak - Date.parse(`2027-${iso}Z`)) < (name === 'Eta Aquariid' ? 420 : 45) * 6e4, `${name} ${new Date(e.peak).toISOString()}`); }
});
test('The published record: unique ids, years to spare, and every place gets a sound list', () => {
  assert.equal(new Set(world.events.map(e => e.id)).size, world.events.length); assert.ok(world.to > Date.now() + 5 * 365 * DAY, 'add years with tools/build-events.mjs');
  const a = Date.parse('2027-01-01'); for (const [la, lo] of [[71.3, -156.8], [0, 0], [-54, -68], [35.7, 139.7], [-89, 0], [51.5, 179.9]]) {
    const s = makeSky(la, lo), list = eventsFor(la, lo, a, a + 420 * DAY); assert.ok(list.length > 60); assert.ok(tonight(s, a).up);
    for (const e of list) { assert.ok([e.time, e.alt, e.wow, rank(e, a).score].every(Number.isFinite), `${la} ${e.title}`); assert.ok(e.wow >= 0 && e.wow <= 1); if (e.wow > .05) assert.ok(e.alt > 0, `${la} ${e.title} ${e.alt}`); assert.ok(e.here || e.wow === 0, e.title); }
  }
});
test('The record in the file is the one the code makes', () => { const a = Date.parse('2027-01-01'), b = Date.parse('2027-07-01'), strip = e => { const { near, ...x } = e; return JSON.stringify(x); }; assert.deepEqual(world.events.filter(e => e.peak >= a && e.peak < b).map(strip), record(a, b).map(strip)); });
test('Order: clouds and distance in time lower an event, and a total eclipse overhead beats everything', () => {
  const a = Date.parse('2027-07-20'), list = eventsFor(25.69, 32.64, a, a + 60 * DAY), top = list.reduce((p, e) => rank(e, a).score > rank(p, a).score ? e : p); assert.equal(top.id, 'solar-eclipse-2027-08-02'); assert.equal(top.seen, 'total');
  assert.ok(rank(top, a, { seen: .1 }).score < rank(top, a, { seen: .9 }).score); assert.ok(rank(top, a - 100 * DAY).score < rank(top, a).score);
});
test('Every eclipse path lies inside the shadow', () => { for (const e of world.events.filter(e => e.path)) for (const i of [.2, .5, .8]) { const p = e.path[Math.floor(e.path.length * i)], l = A.SearchLocalSolarEclipse(new Date(e.peak - DAY / 2), new A.Observer(p[0], p[1], 0)); assert.notEqual(l.kind, 'partial', `${e.id} ${p}`); } });
test('Order: distance, the willingness to travel and switches', () => {
  const a = Date.parse('2027-06-01'), at = (la, lo) => eventsFor(la, lo, a, a + 200 * DAY), ecl = (l, o) => order(l, a, o).find(x => x.e.id === 'solar-eclipse-2027-08-02'), madrid = at(40.4, -3.7), kc = at(39.1, -94.6);
  assert.ok(ecl(madrid).score > 2 * ecl(kc).score); assert.ok(ecl(madrid).away && madrid.find(e => e.path).there.km > 300 && madrid.find(e => e.path).there.km < 450);
  const by = ['home', 'near', 'country', 'world'].map(reach => ecl(kc, { reach }).score); assert.deepEqual(by, [...by].sort((x, y) => x - y)); assert.ok(by[3] > 2 * by[0]);
  assert.ok(ecl(kc, { off: new Set(['solar']) }).off); assert.equal(ecl(at(36.7, -4.4)).away, false);
});
test('Aurora: a storm counts more the nearer it reaches, and a quiet night is not news far away', () => { assert.ok(auroraView(8, 6).wow > auroraView(6, 6).wow); assert.ok(auroraView(2, 7).there.wow < .01); assert.ok(auroraView(6.5, 7).there.wow > .1); });
test('An event page: the steps of an eclipse in order, and later ones of its kind', () => {
  const at = localizer({ lat: 25.69, lon: 32.64 }, world), p = at.page('solar-eclipse-2027-08-02'); assert.equal(p.stages.length, 5); assert.ok(p.stages.every((s, i) => s.up && (!i || s.m > p.stages[i - 1].m))); assert.ok(p.next.length && p.next.every(x => x.peak > p.e.peak));
  assert.equal(at.page('nothing'), null); assert.equal(localizer({ lat: 39, lon: -98 }, world).page('solar-eclipse-2027-08-02').stages.length, 0);
});
test('An event cut into files comes back whole: its id follows from what it is, and later ones alone tell the same wait', () => {
  for (const e of world.events) { const { id, ...x } = e; assert.equal(idOf(x), id); assert.equal(yearOf(id), new Date(e.peak).getUTCFullYear()); }
  const a = Date.parse('2027-01-01'), b = a + 420 * DAY, whole = localizer({ lat: 51.5, lon: -.1 }, world), cut = localizer({ lat: 51.5, lon: -.1 }); cut.later(world.events.filter(e => ceiling(e) >= .095).map(({ path, near, ...e }) => e), world.to); cut.add(world.events.filter(e => e.peak > a - 10 * DAY && e.peak < b));
  assert.deepEqual(cut.range(a, b).map(e => [e.id, e.gap, e.more, e.there?.km]), whole.range(a, b).map(e => [e.id, e.gap, e.more, e.there?.km]));
});
test('Tonight is the night under way or the coming one, at every hour, also where the Sun does not rise or set', () => {
  for (const [la, lo, day, polar] of [[69.65, 18.96, '2026-12-26', 'dark'], [69.65, 18.96, '2027-06-20', 'light'], [59.9, 10.7, '2026-12-26'], [59.9, 10.7, '2027-06-20'], [41.9, -87.6, '2026-12-26'], [-33.9, 151.2, '2027-01-05'], [-.2, -78.5, '2027-03-20']]) for (let h = 0; h < 48; h += 1.5) {
    const s = makeSky(la, lo), now = Date.parse(day) + h * 36e5, t = tonight(s, now), mid = nightNow(s, now); assert.ok(mid > now - DAY / 2 && mid <= now + DAY * 1.01); assert.equal(t.mid, mid); if (s.at('Sun', now).alt < -18 && now < mid + 7 * 36e5) assert.ok(Math.abs(mid - now) <= DAY / 2 + 6e4);
    if (polar) { assert.equal(t.light, polar === 'light', `${day} ${h}`); assert.ok(!t.set || !t.rise); } else assert.ok(t.set && t.rise > now, `${la} ${h}`); if (polar === 'dark') assert.ok(t.up.length, `${h}`);
  }
});
test('Clouds: a place finds its square, blends its four points, and thin cloud hides a meteor and not the Moon', () => {
  const g = { north: 90, west: 0, step: .5, side: 5, across: 144, down: 72, hours: [100, 101, 103] }; assert.deepEqual(find(g, 90, 0), { n: 0, y: 0, x: 0 }); const at = find(g, 39.1, -94.6); assert.equal(at.n, 20 * 144 + 106); assert.ok(Math.abs(at.y - 1.8) < 1e-9 && Math.abs(at.x - .8) < 1e-9);
  assert.equal(find({ ...g, north: 53, west: -130, step: .1, side: 10, across: 70, down: 31 }, 60, -100), null); assert.equal(find({ ...g, north: 53, west: -130, step: .1, side: 10, across: 70, down: 31 }, 40, 10), null);
  const value = (q, t, y, x) => q ? 10 * (t + 1) + x : 20 * t + 4 * y, b = new Uint8Array(2 * 3 * 36); for (let q = 0; q < 2; q++) for (let t = 0; t < 3; t++) for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) b[((q * 3 + t) * 6 + y) * 6 + x] = value(q, t, y, x) - (t ? value(q, t - 1, y, x) : 0);
  const [c, k] = read(g, { y: 1.8, x: .8 }, b.buffer); assert.ok(Math.abs(c[2] - 47.2) < 1e-4 && Math.abs(k[1] - 2.08) < 1e-4); b[0] = 255; assert.equal(read(g, { y: .5, x: .5 }, b.buffer), null);
  const s = new Clouds([0, 36e5], [40, 80], [1.8, 1.8]); assert.equal(s.at(18e5).cover, 60); assert.equal(s.at(-72e5), null); assert.ok(Math.abs(s.chance(36e5, 0) - .2) < 1e-9 && s.chance(36e5, 1) > .45); assert.ok(new Clouds([0, 36e5], [80, 80], [12, 12]).chance(0, 1) < .3); assert.ok(low(0) === .36 && low(20) === .9 && Math.abs(low(3.5) - .655) < 1e-9);
});
test('Clouds: the satellite counts for its own hours, the forecast for the rest', () => {
  const H = 36e5, c = new Clouds([0, H, 2 * H, 3 * H], [10, 10, 10, 10], [2, 2, 2, 2], { soon: new Clouds([H, 2 * H], [70, 50], [2, 2]) }); assert.equal(c.at(0).cover, 10); assert.equal(c.at(1.5 * H).cover, 60); assert.equal(c.at(2.5 * H).cover, 10); assert.ok(c.chance(H, 0) < c.chance(0, 0));
});
test('The usual odds: a value between months, times of day, depths and points', () => {
  const g = { side: 5 }, b = new Uint8Array(2 * 48 * 36); for (let k = 0; k < 2; k++) for (let m = 0; m < 12; m++) for (let t = 0; t < 4; t++) for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) b[(((k * 12 + m) * 4 + t) * 6 + y) * 6 + x] = 10 * k + 2 * (m % 11) + 4 * (t % 3) + y + 2 * x;
  const u = new Usual(g, { y: 1.5, x: 2 }, b.buffer), near = (d, h, z, v) => { const a = u.chance(Date.UTC(2027, 6, d, h), z) * 100; assert.ok(Math.abs(a - v) < 1e-9, `${a} for ${v}`); }; near(15, 0, 0, 17.5); near(15, 3, 0, 19.5); near(30, 0, 0, 18.5); near(15, 0, .5, 22.5); near(15, 0, 1, 27.5); near(15, 21, 0, 17.5);
  const far = { time: 1e12 + 200 * 864e5, wow: .5, there: { wow: .5, km: 1 } }; assert.ok(rank(far, 1e12, { seen: .3, usual: .3 }).score < rank(far, 1e12, {}).score);
});
test('Places are found as typed on a plain keyboard', () => { for (const [a, b] of [['Troms\u00f8', 'tromso'], ['\u0141\u00f3d\u017a', 'lodz'], ['S\u00e3o Paulo', 'sao paulo'], ['Gie\u00dfen', 'giessen'], ['\u0130zmir', 'izmir'], ['St. Louis', 'st louis']]) assert.equal(bare(a), bare(b)); });
test('Earth view: the shading and the path agree with the exact calculation', () => {
  const find = id => world.events.find(e => e.id === id);
  for (const id of ['quadrantids-2027-01-04', 'jupiter-2027-02-11', 'solar-eclipse-2027-08-02']) { const e = find(id), v = viewOf(e), sun = e.type === 'solar'; for (let k = 0; k < 24; k++) { const x = k * 7 % v.w, y = 3 + k * 11 % (v.h - 6), o = localEvent(makeSky(90 - y * 180 / (v.h - 1), -180 + x * 360 / v.w), e), want = sun ? o.cover : o.wow, got = v.grid[y * v.w + x]; assert.ok(Math.abs(want - got) < .035, `${id} ${want} ${got}`); } }
  const e = find('solar-eclipse-2027-08-02'), { line, ring } = viewOf(e).band, n = line.length; for (let i = 8; i < n - 8; i += 25) for (const p of [ring[i], ring[2 * n - 1 - i]]) { const c = line[i], kind = f => A.SearchLocalSolarEclipse(new Date(e.peak - DAY / 2), new A.Observer(c[1] + (p[1] - c[1]) * f, c[0] + (p[0] - c[0]) * f, 0)).kind; assert.equal(kind(.97), 'total'); assert.notEqual(kind(1.03), 'total'); }
  const [a, b] = span(e); assert.ok(Math.abs(a - Date.parse('2027-08-02T07:30Z')) < 5 * 6e4 && Math.abs(b - Date.parse('2027-08-02T12:44Z')) < 5 * 6e4);
});
test('An eclipse at sunrise or sunset is given for a moment when the Sun is up', () => { const e = world.events.find(e => e.id === 'solar-eclipse-2027-08-02'); for (const [la, lo] of [[45, -30], [30, -25], [-5, 95], [10, 95], [50, -20]]) { const o = localEvent(makeSky(la, lo), e); if (o.here) assert.ok(o.alt > -.6 && o.cover > 0 && o.cover <= 1, `${la} ${lo} ${o.alt} ${o.cover}`); } });
test('A full moon is shown on the evening nearest to it (January 22 2027)', () => { const [e] = get(39, -98, '2027-01-10', '2027-01-30', /moon/i).filter(e => e.type === 'moon'); near(e, '2027-01-23T00:30:00Z', 60); });
test('The sky view and the list agree on where a star is, and north and east are the right way round', () => {
  const s = makeSky(39, -98), m = Date.parse('2027-01-10T04:00Z'), rot = A.Rotation_EQJ_HOR(A.MakeTime(new Date(m)), s.obs).rot;
  for (const [ra, dec] of [[101.29, -16.72], [279.23, 38.78], [37.95, 89.26], [88.79, 7.41]]) { const [x, y, z] = turn(rot, vec(ra, dec)), h = s.fixed(ra, dec, m), w = hor(h.az, h.alt); assert.ok(x * w[0] + y * w[1] + z * w[2] > Math.cos(.7 * Math.PI / 180), `${ra}`); }
  assert.ok(hor(0, 0)[0] > .99 && hor(90, 0)[1] < -.99);
});
console.log(n, 'passed');
