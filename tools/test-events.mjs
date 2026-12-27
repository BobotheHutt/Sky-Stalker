// Checks the calculations against well-known past events: node tools/test-events.mjs
import { watch } from '../site/comet.js';
import assert from 'node:assert/strict';
import * as A from '../site/vendor/astronomy.js';
import { vec, hor, turn } from '../site/sky.js';
import { readFileSync } from 'node:fs';
import { faintest, darkness, DARK } from '../site/see.js';
import { seat, read as glowOf } from '../site/lights.js';
import { makeSky, localEvent, localizer, tonight, nightNow } from '../site/events.js';
import { record } from '../site/record.js';
import { idOf, yearOf, bare, say, story } from '../site/names.js';
import { Clouds, Usual, find, low, read } from '../site/clouds.js';
import { PAGES, routeOf } from '../site/pages.js';
import { viewOf, span, everything } from '../site/world.js';
import { passes, track, along } from '../site/station.js';
import { facts } from '../site/facts.js';
import { clip } from '../site/clips.js';
import { typeset, columns } from '../site/paper.js';
import { pictureOf } from '../site/photos.js';
import { sight, reach } from '../site/launch.js';
import { pull, sections, auroraKp, auroraAway, auroraView, stormView } from '../site/rank.js';
const DAY = 864e5, get = (lat, lon, a, b, re) => { const s = makeSky(lat, lon); return record(Date.parse(a), Date.parse(b)).map(e => localEvent(s, { ...e, w: { rate: 0 } })).filter(e => re.test(e.title)); };
const near = (e, iso, min) => assert.ok(Math.abs(e.time - Date.parse(iso)) < min * 6e4, `${e.title}: ${new Date(e.time).toISOString()} is not ${iso}`);
const eventsFor = (la, lo, a, b) => localizer({ lat: la, lon: lo }, world).range(a, b);
const world = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url)));
let n = 0; const test = async (name, f) => { await f(); n++; console.log('ok', name); };

await test('2024 eclipse: total in Dallas, about 90% in New York, not visible in Sydney', () => {
  const [d] = get(32.78, -96.8, '2024-04-01', '2024-04-20', /solar/); near(d, '2024-04-08T18:42:40Z', 2); assert.equal(d.seen, 'total'); assert.equal(d.wow, 1);
  const [y] = get(40.71, -74.01, '2024-04-01', '2024-04-20', /solar/); assert.ok(y.cover > .88 && y.cover < .92, y.cover); assert.ok(y.wow < d.wow / 2);
  assert.equal(get(-33.87, 151.2, '2024-04-01', '2024-04-20', /solar/)[0].here, false);
});
await test('March 2025 total lunar eclipse', () => { const [e] = get(39, -98, '2025-03-01', '2025-03-30', /lunar/); near(e, '2025-03-14T06:59:00Z', 6); assert.ok(e.here && e.share > .97); });
await test('December 2020: Jupiter and Saturn almost touch', () => { const [e] = get(39, -98, '2020-12-01', '2020-12-31', /Jupiter next to Saturn/); near(e, '2020-12-21T23:59:00Z', 26 * 60); assert.ok(e.apart < .15, e.apart); });
await test('Seasonal Blue Moon, August 19 2024, and no other that year', () => { const m = get(39, -98, '2024-01-01', '2024-12-31', /Blue/); assert.equal(m.length, 1); near(m[0], '2024-08-20T02:00:00Z', 26 * 60); });
await test('Mars at its best, January 2025; Jupiter, December 2024', () => { near(get(39, -98, '2024-11-01', '2025-03-01', /Mars at its best/)[0], '2025-01-16T06:00:00Z', 26 * 60); near(get(39, -98, '2024-11-01', '2025-03-01', /Jupiter at its best/)[0], '2024-12-07T21:00:00Z', 26 * 60); });
await test('Perseids fall on August 11-13; moonlight costs meteors (2025 bright Moon, 2026 new Moon)', () => {
  const [a] = get(39, -98, '2025-07-20', '2025-08-25', /Perseid/), [b] = get(39, -98, '2026-07-20', '2026-08-25', /Perseid/);
  for (const e of [a, b]) assert.ok([11, 12, 13].includes(new Date(e.time).getUTCDate())); assert.ok(b.rate > 2 * a.rate, `${a.rate} ${b.rate}`);
});
await test('What the eye can see: as an independent program says, and as planets were recorded in twilight', () => {
  const s = makeSky(39, -98); assert.ok(darkness(s, Date.parse('2026-08-13T08:00Z')) > 6 && Math.abs(DARK - darkness(s, Date.parse('2026-08-13T08:00Z'))) < .05); assert.ok(darkness(s, Date.parse('2027-01-22T07:00Z')) < 4.5);
  // sight.json: 60 spots of the sky at random, mostly in twilight, by the Swiss Ephemeris (vis_limit_mag, asked 2026-12-27): place, time, planet, faintest magnitude there
  const off = JSON.parse(readFileSync(new URL('./sight.json', import.meta.url))).map(([la, lo, t, b, lim]) => { const k = makeSky(la, lo); return faintest(k, t * 1000, k.at(b, t * 1000)) - lim; }); assert.ok(Math.sqrt(off.reduce((q, x) => q + x * x, 0) / off.length) < .8 && Math.max(...off.map(Math.abs)) < 1.8);
  // the least distance above the Sun at which a planet shows at some moment: Babylonian records say 6.1 to 8.6 degrees for Venus and about 15 for Mars (de Jong 2012 and 2019)
  const m = Date.parse('2027-01-08T07:00Z'), least = mag => { for (let g = 3; g < 30; g += .25) for (let h = 1; h < g; h += .25) if (faintest({ at: b => b === 'Sun' ? { alt: h - g, az: 90 } : { alt: -30, az: 0 } }, m, { alt: h, az: 90 }) >= mag) return g; };
  assert.ok(least(-4) >= 6.1 && least(-4) <= 8.6, `Venus ${least(-4)}`); assert.ok(Math.abs(least(1.4) - 15) < 2, `Mars ${least(1.4)}`);
});
await test('City lights: read from the file at the right spot, and told next to a dark sky', () => {
  const at = seat(34.05, -118.24), v = new Uint8Array(289).fill(150); assert.ok(at.from % 289 === 0 && at.x >= 0 && at.x < 16 && at.y >= 0 && at.y < 16); assert.ok(Math.abs(glowOf(at, v) - 10 ** (150 / 80)) < 1e-9); assert.equal(seat(-80, 0), null); assert.equal(seat(10, 180).from >= 0, true);
  const e = world.events.find(x => x.id === 'perseids-2027-08-13'), la = localEvent(makeSky(34.05, -118.24, 74), e), dark = localEvent(makeSky(34.05, -118.24, 1), e), none = localEvent(makeSky(34.05, -118.24), e);
  assert.match(la.note, /^You could see about 1\d meteors an hour with the city lights, or about \d5 under a dark sky|about \d0 under a dark sky/); assert.ok(la.rate < dark.rate / 3 && Math.abs(la.dark - dark.rate) < 8 && la.wow < dark.wow); assert.doesNotMatch(dark.note, /city|dark sky/); assert.match(none.note, /under a dark sky$/);
  const j = world.events.find(x => x.id === 'jupiter-2027-02-11'); assert.equal(localEvent(makeSky(34.05, -118.24, 74), j).how, 'easy');
});
await test('Close pairs and planets low in twilight: told as they are', () => {
  const at = (lat, lon, id) => localEvent(makeSky(lat, lon), world.events.find(e => e.id === id)), vm = at(40.7, -74, 'venus-mars-2027-11-25');
  assert.equal(vm.how, 'binoculars'); assert.match(vm.note, /binoculars.*Mars.*twilight/); assert.ok(vm.wow < world.events.find(e => e.id === 'venus-mars-2027-11-25').w.wow * .6);
  const me = at(40.7, -74, 'mercury-2027-02-03'); assert.ok(me.here && me.how !== 'binoculars', me.how); assert.equal(at(34, -118, 'jupiter-2027-02-11').how, 'easy');
});
await test('Aurora: how far it reaches agrees with NOAA\u2019s storm scale, and the south works like the north', () => {
  assert.ok(auroraKp(64.8, -147.7) < 1); assert.ok(auroraKp(42.7, -73.8) > 6 && auroraKp(42.7, -73.8) < 7.6, 'New York: seen from there at 6'); assert.ok(auroraKp(39.8, -89.6) > 7 && auroraKp(39.8, -89.6) < 8.7, 'Illinois: 7'); assert.ok(auroraKp(33.5, -86.8) > 8 && auroraKp(33.5, -86.8) < 10, 'Alabama: 8'); assert.ok(auroraKp(51.5, -.1) > 6);
  const h = auroraKp(-42.88, 147.3); assert.ok(h > 6 && h < 9, h); assert.equal(auroraAway(9, 64.8, -147.7), 0); const km = auroraAway(5, 46.2, -119.1); assert.ok(Math.abs(auroraKp(46.2 + km / 111, -119.1) - 5) < .4, km);
});
await test('Meteor shower peaks agree with the International Meteor Organization\u2019s 2027 calendar', () => {
  // the calendar's time and solar longitude for the Eta Aquariids differ from each other by 6 hours; the shower's peak lasts days
  const all = record(Date.parse('2027-01-01'), Date.parse('2028-01-01')).filter(e => e.type === 'meteor');
  for (const [name, iso] of Object.entries({ Quadrantid: '01-04T03:25', Lyrid: '04-23T01:40', 'Eta Aquariid': '05-06T09:00', Perseid: '08-13T09:00', Leonid: '11-18T06:00', Geminid: '12-14T20:00', Ursid: '12-23T04:00' })) { const e = all.find(e => e.name === name); assert.ok(Math.abs(e.peak - Date.parse(`2027-${iso}Z`)) < (name === 'Eta Aquariid' ? 420 : 45) * 6e4, `${name} ${new Date(e.peak).toISOString()}`); }
});
await test('The published record: unique ids, years to spare, and every place gets a sound list', () => {
  assert.equal(new Set(world.events.map(e => e.id)).size, world.events.length); assert.ok(world.to > Date.now() + 5 * 365 * DAY, 'add years with tools/build-events.mjs');
  const a = Date.parse('2027-01-01'); for (const [la, lo] of [[71.3, -156.8], [0, 0], [-54, -68], [35.7, 139.7], [-89, 0], [51.5, 179.9]]) {
    const s = makeSky(la, lo), list = eventsFor(la, lo, a, a + 420 * DAY); assert.ok(list.length > 60); assert.ok(tonight(s, a).up);
    for (const e of list) { assert.ok([e.time, e.type === 'season' ? 0 : e.alt, e.wow, e.w.wow, e.w.gap].every(Number.isFinite), `${la} ${e.title}`); assert.ok(e.wow >= 0 && e.wow <= 1); if (e.wow > .05) assert.ok(e.alt > 0, `${la} ${e.title} ${e.alt}`); assert.ok(e.here || e.wow === 0, e.title); }
  }
});
await test('The record in the file is the one the code makes', () => { const a = Date.parse('2027-01-01'), b = Date.parse('2027-07-01'), strip = e => { const { near, w, ...x } = e; return JSON.stringify(x); }; assert.deepEqual(world.events.filter(e => e.peak >= a && e.peak < b).map(strip), record(a, b).map(strip)); });
await test('Order: clouds and distance in time lower an event, and what is rare counts for more', () => { assert.ok(pull(.5, 5, 1, .1) < pull(.5, 5, 1, .9)); assert.ok(pull(.5, 100, 1) < pull(.5, 5, 1)); assert.ok(pull(.5, 5, 9) > pull(.5, 5, 0)); });
await test('Every eclipse path lies inside the shadow', () => { for (const e of world.events.filter(e => e.path)) for (const i of [.2, .5, .8]) { const p = e.path[Math.floor(e.path.length * i)], l = A.SearchLocalSolarEclipse(new Date(e.peak - DAY / 2), new A.Observer(p[0], p[1], 0)); assert.notEqual(l.kind, 'partial', `${e.id} ${p}`); } });
await test('The front page: the same greatest events everywhere, a section only for a place, each kind of event once', () => {
  const a = Date.parse('2026-12-27'), page = place => sections(localizer(place, world).range(a, a + 420 * DAY), a), all = page(null), la = page({ lat: 34.05, lon: -118.24 }), ids = l => l.map(e => e.id);
  assert.equal(all.big[0].id, 'solar-eclipse-2027-02-06'); assert.deepEqual(ids(all.big), ids(la.big)); assert.deepEqual(ids(all.big), ids(page({ lat: -33.9, lon: 151.2 }).big)); assert.equal(all.mine.length, 0); assert.ok(la.mine.length > 4 && la.mine.every(e => e.here && e.time < a + 120 * DAY));
  for (const s of [all, la]) { const t = [...s.big, ...s.mine], every = [...t, ...s.rest(s.mine)].map(e => e.id); assert.equal(new Set(t.map(e => e.title)).size, t.length); assert.equal(new Set(every).size, every.length); assert.ok(s.rest(s.mine).length > 45); }
  // laid out at any width: every story once, no picture twice, and hardly anything blank. How high a story is goes by the letters in it
  for (const width of [340, 720, 1232, 1763, 2400]) for (const place of [null, { lat: 34.05, lon: -118.24 }, { lat: 69.6, lon: 19 }]) {
    const s = page(place), used = new Set(s.big.map(pictureOf)), top = [...used].filter(Boolean).length, list = s.rest([]), cols = columns(width), one = (width - 40 * (cols - 1)) / cols, high = e => 45 + 24 * Math.ceil(clip(e, false, e.again).length * 7.6 / (one - 72)), foot = (e, n) => 100 + 27 * Math.ceil(clip(e).length * 8.5 / (one * n));
    const t = typeset({ list, used, width, gap: 40, high, foot, pictureOf }), told = [], pics = []; let blank = 0, area = 0;
    for (let b; (b = t.next());) { told.push(...[b.lead, ...b.parts.flat()].filter(Boolean)); if (b.lead) pics.push(pictureOf(b.lead)); if (cols === 1 || !t.left()) continue; const h = b.parts.map(l => l.reduce((q, e) => q + high(e), 0) + 41 * (l.length - 1)), full = Math.max(...h); blank = Math.max(blank, ...b.pad); area++; if (b.lead) assert.ok(Math.abs(b.picture + foot(b.lead, b.span) - full) <= 1); }
    assert.deepEqual(new Set(told.map(e => e.id)), new Set(list.map(e => e.id))); assert.equal(told.length, list.length); assert.equal(new Set(pics).size, pics.length); assert.ok(pics.length + top > 9, `${width} ${pics.length}`); assert.ok(blank <= 45, `${width}: ${blank} px blank between two stories`);
  }
});
await test('One set of words for an event, whatever the place, and none of them about a place', () => {
  const a = Date.parse('2027-01-01'), of = p => new Map(localizer(p, world).range(a, a + 400 * DAY).map(e => [e.id, [e.title, e.what, e.why, e.gear, e.warn].join('|')])), none = of(null);
  for (const p of [{ lat: 34, lon: -118 }, { lat: 51.5, lon: 0 }, { lat: -34, lon: 151 }]) for (const [id, w] of of(p)) if (none.has(id) && !/solstice|equinox/.test(id)) assert.equal(w, none.get(id), id);      // the seasons are the exception: opposite in the south
  for (const e of world.events) assert.ok(!/\bhere\b|miles away|undefined|NaN/.test(`${say(e)} ${story(e)}`), `${e.id} ${story(e)}`);
  for (const l of localizer(null, world).look(['solar-eclipse-2027-08-02'])) assert.equal(l.seen, 'total');
});
await test('The countries of a path are right where the Sun is low: February 2027 ends in Nigeria', () => { const e = world.events.find(e => e.id === 'solar-eclipse-2027-02-06'); assert.deepEqual(e.w.lands.slice(-3), ['Togo', 'Benin', 'Nigeria']); });
await test('How far a visitor would go: a path is found by its nearest edge, and not when it is farther or already here', () => {
  const a = Date.parse('2027-07-20'), near = (la, lo, km) => new Map(localizer({ lat: la, lon: lo }, world).nearby(a, a + 60 * DAY, a + 60 * DAY, km)).get('solar-eclipse-2027-08-02'), cairo = near(30.04, 31.24, 1000), R = Math.PI / 180, drawn = Math.min(...viewOf(world.events.find(e => e.id === 'solar-eclipse-2027-08-02')).band.ring.map(([lo, l]) => 6371 * Math.acos(Math.sin(30.04 * R) * Math.sin(l * R) + Math.cos(30.04 * R) * Math.cos(l * R) * Math.cos((lo - 31.24) * R)))); assert.ok(Math.abs(cairo.km - drawn) < 25 && /south/.test(cairo.dir), `${JSON.stringify(cairo)} ${drawn}`); assert.equal(near(30.04, 31.24, 150), undefined); assert.equal(near(25.69, 32.64, 1000), undefined);
  const page = localizer({ lat: 34.05, lon: -118.24 }, world).page('solar-eclipse-2027-08-02'); assert.ok(page.path.km > 6000 && page.path.km < 9000); assert.equal(localizer(null, world).page('solar-eclipse-2027-08-02').path, null);
  for (const e of sections([{ ...localizer({ lat: 30.04, lon: 31.24 }, world).ids(['solar-eclipse-2027-08-02'])[0], reach: cairo }], a).mine) assert.equal(e.id, 'solar-eclipse-2027-08-02');
});
await test('Aurora: a storm counts more the nearer it reaches and the stronger it is', () => { assert.ok(auroraView(8, 6) > auroraView(6, 6)); assert.ok(stormView(8) > stormView(6) && stormView(3) === 0); });
await test('An event page: the steps of an eclipse in order, and later ones of its kind', () => {
  const at = localizer({ lat: 25.69, lon: 32.64 }, world), p = at.page('solar-eclipse-2027-08-02'); assert.equal(p.stages.length, 5); assert.ok(p.stages.every((s, i) => s.up && (!i || s.m > p.stages[i - 1].m))); assert.ok(p.next.length && p.next.every(x => x.peak > p.e.peak));
  assert.equal(at.page('nothing'), null); assert.equal(localizer({ lat: 39, lon: -98 }, world).page('solar-eclipse-2027-08-02').stages.length, 0);
});
await test('An event keeps its address: every id is a year file\u2019s, and one whose date moved over New Year is still found', async () => {
  for (const e of world.events) assert.equal(Math.abs(yearOf(e.id) - new Date(e.peak).getUTCFullYear()) <= 1, true);
  const moved = { ...world.events.find(e => e.id.startsWith('quadrantids-2028')), id: 'quadrantids-2027-12-31', peak: Date.parse('2028-01-02T03:00Z') }, real = globalThis.fetch, files = { 2027: [moved], 2028: [] };
  globalThis.fetch = async u => ({ ok: true, json: async () => (files[u.match(/(\d{4})\.json/)[1]] ?? []).map(e => ({ ...e, peak: e.peak / 6e4 })) });
  try { const all = everything(null, { events: 'x', years: [2026, 2041] }); assert.deepEqual((await all.range(Date.parse('2028-01-01T12:00Z'), Date.parse('2028-02-01'))).map(e => e.id), [moved.id]); assert.equal((await all.page(moved.id)).e.peak, moved.peak); } finally { globalThis.fetch = real; }
});
await test('Every address leads to its view, and what is not ours is left to the browser', () => {
  for (const [k, [p]] of Object.entries(PAGES)) assert.deepEqual(routeOf(p), { view: k }); for (const e of world.events) assert.deepEqual(routeOf(`/event/${e.id}`), { view: 'event', id: e.id }); assert.equal(routeOf('/events/').view, 'list'); for (const p of ['/f/app.js', '/sitemap.xml', '/event/', '/nothing']) assert.equal(routeOf(p), null);
});
await test('Tonight is the night under way or the coming one, at every hour, also where the Sun does not rise or set', () => {
  for (const [la, lo, day, polar] of [[69.65, 18.96, '2026-12-26', 'dark'], [69.65, 18.96, '2027-06-20', 'light'], [59.9, 10.7, '2026-12-26'], [59.9, 10.7, '2027-06-20'], [41.9, -87.6, '2026-12-26'], [-33.9, 151.2, '2027-01-05'], [-.2, -78.5, '2027-03-20']]) for (let h = 0; h < 48; h += 1.5) {
    const s = makeSky(la, lo), now = Date.parse(day) + h * 36e5, t = tonight(s, now), mid = nightNow(s, now); assert.ok(mid > now - DAY / 2 && mid <= now + DAY * 1.01); assert.equal(t.mid, mid); if (s.at('Sun', now).alt < -18 && now < mid + 7 * 36e5) assert.ok(Math.abs(mid - now) <= DAY / 2 + 6e4);
    if (polar) { assert.equal(t.light, polar === 'light', `${day} ${h}`); assert.ok(!t.set || !t.rise); } else assert.ok(t.set && t.rise > now, `${la} ${h}`); if (polar === 'dark') assert.ok(t.up.length, `${h}`);
  }
});
await test('Clouds: a place finds its square, blends its four points, and thin cloud hides a meteor and not the Moon', () => {
  const g = { north: 90, west: 0, step: .5, side: 5, across: 144, down: 72, hours: [100, 101, 103] }; assert.deepEqual(find(g, 90, 0), { n: 0, y: 0, x: 0 }); const at = find(g, 39.1, -94.6); assert.equal(at.n, 20 * 144 + 106); assert.ok(Math.abs(at.y - 1.8) < 1e-9 && Math.abs(at.x - .8) < 1e-9);
  assert.equal(find({ ...g, north: 53, west: -130, step: .1, side: 10, across: 70, down: 31 }, 60, -100), null); assert.equal(find({ ...g, north: 53, west: -130, step: .1, side: 10, across: 70, down: 31 }, 40, 10), null);
  const value = (q, t, y, x) => q ? 10 * (t + 1) + x : 20 * t + 4 * y, b = new Uint8Array(2 * 3 * 36); for (let q = 0; q < 2; q++) for (let t = 0; t < 3; t++) for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) b[((q * 3 + t) * 6 + y) * 6 + x] = value(q, t, y, x) - (t ? value(q, t - 1, y, x) : 0);
  const [c, k] = read(g, { y: 1.8, x: .8 }, b.buffer); assert.ok(Math.abs(c[2] - 47.2) < 1e-4 && Math.abs(k[1] - 2.08) < 1e-4); b[0] = 255; assert.equal(read(g, { y: .5, x: .5 }, b.buffer), null);
  const s = new Clouds([0, 36e5], [40, 80], [1.8, 1.8]); assert.equal(s.at(18e5).cover, 60); assert.equal(s.at(-72e5), null); assert.ok(Math.abs(s.chance(36e5, 0) - .2) < 1e-9 && s.chance(36e5, 1) > .45); assert.ok(new Clouds([0, 36e5], [80, 80], [12, 12]).chance(0, 1) < .3); assert.ok(low(0) === .36 && low(20) === .9 && Math.abs(low(3.5) - .655) < 1e-9);
});
await test('Clouds: the satellite counts for its own hours, the forecast for the rest', () => {
  const H = 36e5, c = new Clouds([0, H, 2 * H, 3 * H], [10, 10, 10, 10], [2, 2, 2, 2], { soon: new Clouds([H, 2 * H], [70, 50], [2, 2]) }); assert.equal(c.at(0).cover, 10); assert.equal(c.at(1.5 * H).cover, 60); assert.equal(c.at(2.5 * H).cover, 10); assert.ok(c.chance(H, 0) < c.chance(0, 0));
});
await test('The usual odds: a value between months, times of day, depths and points', () => {
  const g = { side: 5 }, b = new Uint8Array(2 * 48 * 36); for (let k = 0; k < 2; k++) for (let m = 0; m < 12; m++) for (let t = 0; t < 4; t++) for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) b[(((k * 12 + m) * 4 + t) * 6 + y) * 6 + x] = 10 * k + 2 * (m % 11) + 4 * (t % 3) + y + 2 * x;
  const u = new Usual(g, { y: 1.5, x: 2 }, b.buffer), near = (d, h, z, v) => { const a = u.chance(Date.UTC(2027, 6, d, h), z) * 100; assert.ok(Math.abs(a - v) < 1e-9, `${a} for ${v}`); }; near(15, 0, 0, 17.5); near(15, 3, 0, 19.5); near(30, 0, 0, 18.5); near(15, 0, .5, 22.5); near(15, 0, 1, 27.5); near(15, 21, 0, 17.5);
});
await test('Places are found as typed on a plain keyboard', () => { for (const [a, b] of [['Troms\u00f8', 'tromso'], ['\u0141\u00f3d\u017a', 'lodz'], ['S\u00e3o Paulo', 'sao paulo'], ['Gie\u00dfen', 'giessen'], ['\u0130zmir', 'izmir'], ['St. Louis', 'st louis']]) assert.equal(bare(a), bare(b)); });
await test('Earth view: the shading and the path agree with the exact calculation', () => {
  const find = id => world.events.find(e => e.id === id);
  for (const id of ['quadrantids-2027-01-04', 'jupiter-2027-02-11', 'solar-eclipse-2027-08-02']) { const e = find(id), v = viewOf(e), sun = e.type === 'solar'; for (let k = 0; k < 24; k++) { const x = k * 7 % v.w, y = 3 + k * 11 % (v.h - 6), o = localEvent(makeSky(90 - y * 180 / (v.h - 1), -180 + x * 360 / v.w), e), want = sun ? o.cover : o.wow, got = v.grid[y * v.w + x]; assert.ok(Math.abs(want - got) < .035, `${id} ${want} ${got}`); } }
  const e = find('solar-eclipse-2027-08-02'), { line, left, right } = viewOf(e).band, n = line.length; for (let i = 8; i < n - 8; i += 25) for (const p of [left[i], right[i]]) { const c = line[i], kind = f => A.SearchLocalSolarEclipse(new Date(e.peak - DAY / 2), new A.Observer(c[1] + (p[1] - c[1]) * f, c[0] + (p[0] - c[0]) * f, 0)).kind; assert.equal(kind(.97), 'total'); assert.notEqual(kind(1.03), 'total'); }
  // the drawn path goes on to where the Sun sets: February 2027 reaches Lagos and not Abuja
  const { ring } = viewOf(find('solar-eclipse-2027-02-06')).band, within = (lat, lon) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [x, y] = ring[i], [u, w] = ring[j]; if (y > lat !== w > lat && lon < (u - x) * (lat - y) / (w - y) + x) odd = !odd; } return odd; }; assert.ok(within(6.13, 1.22) && within(6.37, 2.39) && within(6.45, 3.3) && !within(9.06, 7.5) && !within(0, 5));
  const [a, b] = span(e); assert.ok(Math.abs(a - Date.parse('2027-08-02T07:30Z')) < 5 * 6e4 && Math.abs(b - Date.parse('2027-08-02T12:44Z')) < 5 * 6e4);
});
await test('An eclipse at sunrise or sunset is given for a moment when the Sun is up', () => { const e = world.events.find(e => e.id === 'solar-eclipse-2027-08-02'); for (const [la, lo] of [[45, -30], [30, -25], [-5, 95], [10, 95], [50, -20]]) { const o = localEvent(makeSky(la, lo), e); if (o.here) assert.ok(o.alt > -.6 && o.cover > 0 && o.cover <= 1, `${la} ${lo} ${o.alt} ${o.cover}`); } });
await test('A full moon is shown on the evening nearest to it (January 22 2027)', () => { const [e] = get(39, -98, '2027-01-10', '2027-01-30', /moon/i).filter(e => e.type === 'moon'); near(e, '2027-01-23T00:30:00Z', 60); });
await test('Apophis stands where NASA says it does, as bright, from five cities; and shows itself to Europe, Africa and Asia but not to America', () => {
  // from JPL Horizons, asked for each city on 2026-12-27: time, compass bearing, height, magnitude
  const nasa = [["London", 51.5, -0.13, "2029-04-13T19:30Z", 134.617526, 15.503717, 3.21], ["London", 51.5, -0.13, "2029-04-13T21:30Z", 230.541048, 47.827084, 3.276], ["Cairo", 30.04, 31.24, "2029-04-13T18:00Z", 130.740773, 23.512766, 3.796], ["Cairo", 30.04, 31.24, "2029-04-13T20:00Z", 185.407867, 53.516236, 2.981], ["Johannesburg", -26.2, 28.05, "2029-04-13T16:00Z", 107.359539, 10.431242, 4.534], ["Johannesburg", -26.2, 28.05, "2029-04-13T18:00Z", 87.01693, 41.675754, 3.692], ["Johannesburg", -26.2, 28.05, "2029-04-13T20:00Z", 0.682989, 63.406166, 2.989], ["Los Angeles", 34.05, -118.24, "2029-04-13T11:30Z", 227.665763, 10.451326, 5.885], ["Delhi", 28.6, 77.2, "2029-04-13T15:30Z", 134.292363, 21.086961, 4.787], ["Delhi", 28.6, 77.2, "2029-04-13T17:30Z", 168.801687, 40.335694, 4.023], ["Delhi", 28.6, 77.2, "2029-04-13T19:30Z", 228.743034, 35.965204, 3.287]];
  for (const [n, lat, lon, t, az, alt, mag] of nasa) { const p = makeSky(lat, lon).at('Apophis', Date.parse(t)); assert.ok(Math.hypot((((p.az - az + 540) % 360) - 180) * Math.cos(alt * Math.PI / 180), p.alt - alt) < .15, `${n} ${t}`); assert.ok(Math.abs(p.mag - mag) < .3, `${n} ${t} ${p.mag} ${mag}`); }
  const e = world.events.find(x => x.type === 'asteroid'), at = (lat, lon) => localEvent(makeSky(lat, lon), e); assert.equal(e.id, 'asteroid-apophis-2029-04-13');
  for (const p of [[51.5, -.13], [30, 31.2], [-26.2, 28], [28.6, 77.2]]) { const o = at(...p); assert.ok(o.here && o.mag < 3.5 && o.sun < -6 && o.alt > 15); } for (const p of [[34.05, -118.24], [40.7, -74], [19.4, -99.1]]) assert.ok(!at(...p).here);
});
await test('Two comets people saw: NEOWISE and Tsuchinshan-ATLAS are told of where and when they were seen', () => {
  // past-comets.json is from JPL Horizons, asked 2026-12-27, in the form pipeline/comets.py writes
  const [neo, atlas] = JSON.parse(readFileSync(new URL('./past-comets.json', import.meta.url))), at = (lat, lon, c) => watch(makeSky(lat, lon), c, c.from), day = m => new Date(m).toISOString().slice(0, 10);
  for (const p of [[34.05, -118.24], [51.5, -.13]]) { const n = at(...p, neo), a = at(...p, atlas); assert.ok(n.here && n.kind === 'eyes' && /north/.test(n.dir) && day(n.time) >= '2020-07-05' && day(n.time) <= '2020-07-25', JSON.stringify([n.here, n.kind, n.dir, day(n.time)])); assert.ok(a.here && a.kind === 'eyes' && a.dir === 'west' && day(a.time) >= '2024-10-12' && day(a.time) <= '2024-10-22'); }
  assert.ok(at(34.05, -118.24, neo).wow > at(-33.9, 151.2, neo).wow, 'NEOWISE was a sight of the north');
});
await test('The seasons: at the right moment, and the opposite one south of the equator', () => {
  const l = world.events.filter(e => e.type === 'season'), at = (lat, lon, id) => localEvent(makeSky(lat, lon), l.find(e => e.id === id)), dec = 'december-solstice-2026-12-21', mar = 'march-equinox-2027-03-20'; assert.equal(l.length, 61);
  near({ time: l[0].peak }, '2026-12-21T20:50Z', 3);
  assert.equal(at(34.05, -118.24, dec).title, 'First day of winter'); assert.equal(at(-33.9, 151.2, dec).title, 'First day of summer'); assert.equal(at(-33.9, 151.2, mar).title, 'First day of fall');
  assert.match(at(34.05, -118.24, dec).note, /^9 hours and 5\d minutes of daylight/); assert.match(at(-33.9, 151.2, dec).note, /^14 hours and 2\d minutes/); assert.match(at(51.5, -.13, mar).note, /^12 hours and (9|10|11) minutes/);
  assert.match(at(69.65, 18.96, dec).note, /does not rise/); assert.match(at(69.65, 18.96, 'june-solstice-2027-06-21').note, /does not set/); assert.match(say(l[0]), /shortest.*north.*longest in the south/);
});
await test('Top stories: a clip for every event, the same wherever one is, and an order that moves with time', () => {
  const live = [{ type: 'aurora', why: 'Quiet.' }, { type: 'launch', why: 'A rocket lifts off.' }, { type: 'comet', why: 'It might.' }, { type: 'station' }]; for (const e of [...world.events, ...live]) for (const km of [false, true]) for (const again of [0, 1, 2]) { const c = clip(e, km, again); assert.ok(c.length > 40 && c.length < 260, `${e.id} ${c}`); assert.doesNotMatch(c, /undefined|NaN|\bhere\b|away from you/); if (e.type !== 'pair') assert.doesNotMatch(c, km ? /\bmiles?\b|football/ : /kilomet|\bmeters\b/, c); }
  const a = Date.parse('2027-01-01'), la = localizer({ lat: 34, lon: -118 }, world).range(a, a + 300 * DAY); for (const e of la) if (e.type !== 'season') assert.equal(clip(e), clip(world.events.find(x => x.id === e.id)));
  const lead = d => { const now = Date.parse(d); return sections(localizer(null, world).range(now, now + 420 * DAY), now).big[0].id; };
  assert.equal(lead('2026-12-27'), 'solar-eclipse-2027-02-06'); assert.equal(lead('2027-07-25'), 'solar-eclipse-2027-08-02'); assert.equal(lead('2027-08-05'), 'perseids-2027-08-13'); assert.equal(new Set(['2026-12-27', '2027-05-01', '2027-08-05', '2027-12-10', '2028-12-20', '2029-04-08'].map(lead)).size >= 4, true);
});
await test('Every event has facts of its own, in both kinds of measure, with where they are from', () => {
  const all = JSON.parse(readFileSync(new URL('../site/data/events.json', import.meta.url))).events, seen = new Set();
  for (const e of [...all, { type: 'aurora' }, { type: 'station' }, { type: 'launch' }]) for (const metric of [false, true]) { const f = facts(e, metric); assert.ok(f.list.length >= 2 && f.list.length <= 4, `${e.id ?? e.type}: ${f.list.length}`); assert.match(f.from, /^https:\/\/(science\.nasa|www\.nasa|tfmlearning\.faa)\.gov\//); for (const [t, x] of f.list) { assert.ok(t && x); assert.doesNotMatch(x, metric ? /\bmiles?\b|\bfeet\b|\binch|\u00b0F/ : /kilomet|\bmeters\b|centimet|\u00b0C/, x); } seen.add(f.from); }
  assert.ok(seen.size > 15);
});
await test('A rocket launch: likelier the nearer it is, seen farthest at dusk, and by day only from near by', () => {
  const pad = { lat: 34.632, lon: -120.611 }, dusk = Date.UTC(2026, 11, 30, 1, 20), noon = Date.UTC(2026, 11, 30, 20), night = Date.UTC(2026, 11, 30, 8), at = (lat, lon, t) => sight(makeSky(lat, lon), { ...pad, t });
  assert.ok(reach(-8) > reach(-20) && reach(-20) > reach(5)); const la = at(34.05, -118.24, dusk); assert.ok(la.dusk && la.p > .8 && la.here); assert.equal(la.dir, 'west'); assert.ok(Math.abs(la.km - 227) < 5, la.km); assert.ok(la.path.length > 5 && la.path.every((x, i, a) => !i || x.alt >= a[i - 1].alt) && la.alt < 40);
  assert.ok(!at(34.05, -118.24, noon).here); assert.ok(at(34.7, -120.4, noon).here, 'from the next town, also by day'); const n = at(34.05, -118.24, night).p; assert.ok(n > .3 && n < la.p); assert.ok(at(36.17, -115.14, dusk).p < la.p && at(36.17, -115.14, dusk).p > 0, 'Las Vegas'); assert.ok(!at(51.5, 0, dusk).here); assert.equal(at(51.5, 0, dusk).path, null);
});
await test('The space station: its path is kept closely, and a pass is only told of when it can be seen', () => {
  // a round orbit of its height and tilt, packed as pipeline/station.py does
  const r = 6795, w = Math.sqrt(398600.4418 / r ** 3), tilt = 51.6 * Math.PI / 180, step = 720, n = 1680, from = Date.UTC(2026, 5, 1), raw = Buffer.alloc(n * 12), spot = t => { const a = w * t; return [r * Math.cos(a), r * Math.sin(a) * Math.cos(tilt), r * Math.sin(a) * Math.sin(tilt)]; }, fast = t => { const a = w * t; return [-r * w * Math.sin(a), r * w * Math.cos(a) * Math.cos(tilt), r * w * Math.cos(a) * Math.sin(tilt)]; };
  for (let i = 0; i < n; i++) [...spot(i * step).map(v => v / .25), ...fast(i * step).map(v => v / .0003)].forEach((v, k) => raw.writeInt16LE(Math.round(v), i * 12 + k * 2));
  const d = { from, step: step * 1000, pos: .25, vel: .0003, state: raw.toString('base64') }, way = track(d); for (let t = 100; t < 80000; t += 333) assert.ok(Math.hypot(...way.at(from + t * 1000).map((v, k) => v - spot(t)[k])) < 1.5, `off at ${t} s`); assert.equal(way.at(from - 1), null); assert.equal(way.at(way.to + 1), null);
  const l = [[45, 0], [-35, 0], [45, 120], [-35, 120], [10, 60]].flatMap(([a, o]) => passes(makeSky(a, o), d, from)); assert.ok(l.length > 5, `${l.length} passes`);
  for (const p of l) { assert.ok(p.alt >= 20 && p.sun <= -6 && p.to - p.from >= 6e4 && p.to - p.from < 8 * 6e4); assert.ok(p.path.every(x => x.alt >= 10)); const m = along(p, p.time); assert.ok(Math.abs(m.alt - p.alt) < 2); }
  assert.equal(passes(makeSky(80, 0), d, from).length, 0, 'never from the far north');
});
await test('The sky view and the list agree on where a star is, and north and east are the right way round', () => {
  const s = makeSky(39, -98), m = Date.parse('2027-01-10T04:00Z'), rot = A.Rotation_EQJ_HOR(A.MakeTime(new Date(m)), s.obs).rot;
  for (const [ra, dec] of [[101.29, -16.72], [279.23, 38.78], [37.95, 89.26], [88.79, 7.41]]) { const [x, y, z] = turn(rot, vec(ra, dec)), h = s.fixed(ra, dec, m), w = hor(h.az, h.alt); assert.ok(x * w[0] + y * w[1] + z * w[2] > Math.cos(.7 * Math.PI / 180), `${ra}`); }
  assert.ok(hor(0, 0)[0] > .99 && hor(90, 0)[1] < -.99);
});
console.log(n, 'passed');
