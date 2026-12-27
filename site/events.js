// What each event in the world's record (record.js) looks like from one place. No network and no page code: tools/test-events.mjs runs it in Node.
// Every event becomes one object, and every display reads that object, so the page cannot disagree with itself. Besides the record it holds:
//   time   the best moment to look FROM THIS PLACE (not the worldwide moment, which is peak), with alt, az and dir at that moment
//   here   whether it can be seen here at all; null when no place is set, and then time is the peak
//   wow    how striking it is from here, 0 to 1 (e.w.wow is the same where it is best)
//   note   what is particular to this place, if anything: how much of the Sun is covered here, how many meteors
// The words (title, what, why, gear) come from names.js and are the same for everyone.
import { apophis, magnitude } from './apophis.js';
import * as A from './vendor/astronomy.js';
import { SHOWERS } from './record.js';
import { direction, clamp, ease, count, UP } from './rank.js';
import { title, what, say, gear, warn, nearness } from './names.js';
import { darkness, spare, howSeen, enough, well, DARK, DARKSITE, EYE, GLASS, LOW } from './see.js';

const { Body } = A;
const DAY = 86400000, MIN = 60000, RAD = Math.PI / 180;

const T = ms => A.MakeTime(new Date(ms));
const ms = t => t.date.getTime();

// glow: how much brighter the city lights make the sky there, when it is known (lights.js)
export function makeSky(lat, lon, glow) {
  const obs = new A.Observer(lat, lon, 0);
  const memo = new Map();
  const spot = (body, t) => {                               // where a body stands, with refraction
    const k = body + t.getTime(), hit = memo.get(k); if (hit) return hit;
    if (body === 'Apophis') { const v = rock(t); memo.set(k, v); return v; }
    const at = A.MakeTime(t), q = A.Equator(body, at, obs, true, true), h = A.Horizon(at, obs, q.ra, q.dec, 'normal');
    const v = { alt: h.altitude, az: h.azimuth, vec: q.vec, km: q.dist * A.KM_PER_AU };
    if (memo.size > 60000) memo.clear();
    memo.set(k, v); return v;
  };
  // the asteroid is so close that it stands elsewhere among the stars from every place, so it is worked out from the place itself
  const rock = t => {
    const a = apophis(t.getTime()); if (!a) return { alt: -90, az: 0, vec: new A.Vector(1, 0, 0, A.MakeTime(t)), km: 1e9, mag: 99 }; const at = A.MakeTime(t), o = A.ObserverVector(at, obs, false), K = A.KM_PER_AU, v = new A.Vector(a[0] / K - o.x, a[1] / K - o.y, a[2] / K - o.z, at), s = A.GeoVector(Body.Sun, at, false), h = A.HorizonFromVector(A.RotateVector(A.Rotation_EQJ_HOR(at, obs), v), 'normal'), km = v.Length() * K;
    return { alt: h.lat, az: h.lon, vec: v, km, mag: magnitude([v.x * K, v.y * K, v.z * K], [(s.x - o.x) * K, (s.y - o.y) * K, (s.z - o.z) * K]) };
  };
  const at = (body, m) => spot(body, new Date(m));
  const fixed = (ra, dec, m) => { const h = A.Horizon(T(m), obs, ra / 15, dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; };
  // local solar midnight nearest a moment, so a "night" means the same thing everywhere, also where the Sun does not set
  const nightOf = m => { const off = -lon / 360 * DAY; return Math.round((m - off) / DAY) * DAY + off; };
  const sep = (a, b, m) => A.AngleBetween(at(a, m).vec, at(b, m).vec);
  return { obs, at, fixed, nightOf, sep, lat, lon, glow };
}

export function meteorRate(sky, s, peak, m, site) {            // meteors an hour for one person, with the city lights of the place, or of the site given
  if (sky.at(Body.Sun, m).alt > -8) return 0;
  const alt = sky.fixed(s.ra, s.dec, m).alt; if (alt <= 0) return 0;
  return s.zhr * 10 ** (-s.B * Math.abs(m - peak) / DAY * .98565) * Math.sin(alt * RAD) * s.r ** (darkness(sky, m, site) - DARK);
}
// Compass bearing in the sky from one body to another, in degrees clockwise from straight up
function bearing(p, q) { const d = (q.az - p.az) * RAD, a = p.alt * RAD, b = q.alt * RAD; return Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD; }

// How striking a thing is to the eye, 0 to 1, apart from when it happens, how rare it is and how far away. These are judgments.
export const WOW = { total: 1, annular: .6 };
export const moonWow = e => .04 + .06 * ease(nearness(e), .045, .075) + (e.blue ? .015 : 0);
const closeness = (moon, d) => moon ? .22 * Math.exp(-d / 1.5) : .42 * Math.exp(-d / .7);

// the part of the Sun's face covered, from its and the Moon's apparent radius and their distance
export function covered(s, m, d) {
  if (d >= s + m) return 0; if (d <= Math.abs(s - m)) return m >= s ? 1 : (m / s) ** 2;
  const a = Math.acos(clamp((d * d + s * s - m * m) / (2 * d * s), -1, 1)), b = Math.acos(clamp((d * d + m * m - s * s) / (2 * d * m), -1, 1)); return (s * s * (a - Math.sin(2 * a) / 2) + m * m * (b - Math.sin(2 * b) / 2)) / (Math.PI * s * s);
}

// the same for a place with its city lights and for a dark sky, when the two differ enough to matter
export function both(rate, dark, known) {
  const far = dark < 1.5 ? 'one or two' : dark < 11 ? 'a few' : `about ${count(dark).replace(/ meteors?/, '')}`;
  return !known ? `${few(dark)} under a dark sky` : dark < rate * 1.3 || few(dark) === few(rate) ? few(rate) : `${few(rate)} with the city lights, or ${far} under a dark sky`;
}
// how much a thing's height adds: low down there are houses and trees in the way
const high = alt => ease(alt, -4, 24);
// what makes it hard to see, for someone who is going to try
function careful(sky, how, body, m) {
  if (how === 'easy' || !how) return ''; const p = sky.at(body, m), dusk = sky.at(Body.Sun, m).alt > -14, why = howSeen(spare(sky, body, m, p, DARKSITE)) === 'easy' ? 'faint in the city lights' : dusk ? p.alt < 12 ? 'low in the twilight' : 'faint in the twilight' : p.alt < 12 ? 'low in the sky' : 'faint next to the bright Moon';
  return how === 'look' ? `Look carefully. ${body} is ${why}` : `Bring binoculars. ${body} is ${why}`;
}
// how many meteors, as one would say it
export const few = n => n < 1.5 ? 'You might see one or two in an hour' : n < 11 ? 'You would only see a few an hour' : `You could see about ${count(n)} an hour`;
export const LOCAL = {
  solar(sky, e) {
    const p = e.peak, l = A.SearchLocalSolarEclipse(T(p - DAY / 2), sky.obs), near = Math.abs(ms(l.peak.time) - p) < DAY / 3;
    const here = near && (l.peak.altitude > 0 || l.partial_begin.altitude > 0 || l.partial_end.altitude > 0);
    // when the greatest moment is below the horizon, the best view is the deepest one while the Sun is up, near sunrise or sunset
    let time = p, cover = 0; if (here && l.peak.altitude > 0) { time = ms(l.peak.time); cover = l.obscuration; } else if (here) for (let m = ms(l.partial_begin.time); m <= ms(l.partial_end.time); m += MIN) { const s = sky.at(Body.Sun, m), o = sky.at(Body.Moon, m); if (s.alt < 0) continue; const c = covered(Math.asin(695700 / s.km), Math.asin(1737.4 / o.km), sky.sep(Body.Sun, Body.Moon, m) * RAD); if (c > cover) { cover = c; time = m; } }
    const kind = here && l.peak.altitude > 0 ? l.kind : here ? 'partial' : null;
    const  pct = Math.min(99, Math.round(cover * 100));
    const s = sky.at(Body.Sun, time), m = sky.at(Body.Moon, time);
    return {
      body: Body.Sun, day: true, time, here, cover, seen: kind, wow: kind === 'total' ? WOW.total : kind === 'annular' ? WOW.annular : .2 * cover + .3 * cover ** 6,
      note: !here ? '' : kind === 'total' ? 'The Sun will be completely covered' : kind === 'annular' ? 'You will see the full ring' : pct < 3 ? 'Only a sliver of the Sun will be covered' : `${pct}% of the Sun will be covered`,
      sizes: here && { sun: Math.asin(695700 / s.km) / RAD, moon: Math.asin(1737.4 / m.km) / RAD, d: sky.sep(Body.Sun, Body.Moon, time), turn: bearing(s, m) },
    };
  },
  lunar(sky, e) {
    const [pen, part, tot] = e.half, half = (part || pen) * MIN, p = e.peak; let time = null, up = 0, n = 0;
    for (let m = p - half; m <= p + half; m += 5 * MIN) { n++; const h = sky.at(Body.Moon, m).alt; if (h <= 0) continue; up++; if (time === null || Math.abs(m - p) < Math.abs(time - p)) time = m; }
    const share = up / n, here = up > 0, off = Math.abs((time ?? p) - p) / MIN, k = e.kind, deep = k === 'total' ? (off <= tot ? 1 : clamp((part - off) / (part - tot), 0, 1)) : e.cover * clamp(1 - off / (part || 1), 0, 1);
    return {
      body: Body.Moon, time: time ?? p, here, share, deep, wow: !here ? 0 : k === 'total' ? .42 * ease(share, 0, .7) * (.35 + .65 * deep) : share * (k === 'partial' ? .04 + .32 * e.cover : .015),
      note: !here ? '' : share > .97 ? 'You can see all of it' : share > .5 ? 'You can see most of it' : 'You can see part of it',
    };
  },
  moon(sky, e) {
    const mid = sky.nightOf(e.peak); let time = mid, gap = 9 * DAY;
    // the evening nearest the full moment: the Moon a little after it rises
    for (const n of [-1, 0, 1]) { const q = A.SearchRiseSet(Body.Moon, sky.obs, +1, T(mid + n * DAY - DAY / 2), 1); if (q && Math.abs(ms(q) + 40 * MIN - e.peak) < gap) { time = ms(q) + 40 * MIN; gap = Math.abs(time - e.peak); } }
    const here = sky.at(Body.Moon, time).alt > 0; return { body: Body.Moon, time, here, wow: here ? moonWow(e) : 0 };
  },
  planet(sky, e) {
    const b = e.body, inner = !!e.side, mid = sky.nightOf(e.peak); let time = null;
    if (!inner) { time = mid; for (let m = mid - 5 * 60 * MIN; m <= mid + 5 * 60 * MIN; m += 10 * MIN) if (sky.at(b, m).alt > sky.at(b, time).alt) time = m; }
    else { let top = 0; for (let k = 0; k <= 72; k++) { const m = e.side === 'evening' ? mid - DAY / 2 + k * 10 * MIN : mid + DAY / 2 - k * 10 * MIN, p = sky.at(b, m); if (p.alt < LOW || sky.at(Body.Sun, m).alt > -1) continue; const v = well(spare(sky, b, m, p)) * high(p.alt); if (v > top) { top = v; time = m; } } }
    const h = time === null ? -1 : sky.at(b, time).alt, s = h < LOW ? -9 : spare(sky, b, time), how = howSeen(s), here = !!how, most = { Mercury: .06, Venus: .15, Mars: clamp(.12 - .11 * (e.mag + 1.2), .1, .3), Jupiter: .14, Saturn: .13 }[b], t = time ?? mid;
    return {
      body: b, time: t, here, how, wow: here ? most * well(s) * high(h) : 0, note: here ? careful(sky, how, b, t) : '',
      ...(sky.quick ? {} : looks(b, t)),
    };
  },
  pair(sky, e) {
    const moon = e.x === Body.Moon, span = moon ? 1 : 3, mid = sky.nightOf(e.peak); let d = 99, time = null, top = 0, least = -9, dim = e.y;
    // the best moment is not when they are closest but when they make the best sight: how close, how well the fainter one shows, and how high they are
    const look = m => {
      if (sky.at(Body.Sun, m).alt > -2) return; const p = sky.at(e.x, m), q = sky.at(e.y, m), low = Math.min(p.alt, q.alt); if (low < LOW) return; const a = spare(sky, e.x, m, p), b = spare(sky, e.y, m, q), s = Math.min(a, b); if (s < GLASS) return;
      const g = sky.sep(e.x, e.y, m), v = closeness(moon, g) * well(s) * high(low); if (v > top) { top = v; d = g; time = m; least = s; dim = a < b ? e.x : e.y; }
    };
    for (let n = -span; n <= span; n++) for (let k = -36; k <= 36; k++) look(mid + n * DAY + k * 15 * MIN);
    const here = time !== null, how = here ? howSeen(least) : '';
    const t = time ?? e.peak, p = sky.at(e.x, t), q = sky.at(e.y, t);
    return {
      body: e.y, time: t, here, how, wow: top, note: here ? careful(sky, how, dim, t) : '',
      apart: here ? d : sky.sep(e.x, e.y, t), turn: bearing(p, q), ...(moon && { lit: A.Illumination(Body.Moon, T(t)).phase_fraction, limb: bearing(p, sky.at(Body.Sun, t)) }),
    };
  },
  meteor(sky, e) {
    const s = SHOWERS[e.name]; let top = 0, time = sky.nightOf(e.peak); const c = time;
    for (let n = -2; n <= 2; n++) for (let k = -36; k <= 36; k++) { const m = c + n * DAY + k * 15 * MIN, r = meteorRate(sky, s, e.peak, m, DARKSITE); if (r > top) { top = r; time = m; } }      // the best time is that of a dark sky; both numbers are for it
    const h = sky.fixed(s.ra, s.dec, time), moon = sky.at(Body.Moon, time), lit = Math.round(A.Illumination(Body.Moon, T(time)).phase_fraction * 100), dark = top, rate = dark && meteorRate(sky, s, e.peak, time), here = dark > .5;
    return {
      time, here, rate, dark, radiant: [s.ra, s.dec], alt: h.alt, az: h.az, wow: here ? .5 * (1 - Math.exp(-rate / 55)) : 0,
      note: here ? `${both(rate, dark, sky.glow !== undefined)}${moon.alt > 0 && lit > 25 ? '. The bright Moon hides many' : ''}` : '',
    };
  },
};
Object.assign(LOCAL, {
  // there is nothing to see: only how long the day is there
  season(sky, e) {
    const noon = sky.nightOf(e.peak - DAY / 2) + DAY / 2, up = A.SearchRiseSet(Body.Sun, sky.obs, +1, T(noon - DAY / 2), 1), down = A.SearchRiseSet(Body.Sun, sky.obs, -1, T(noon), 1), polar = !up || !down || ms(up) > noon || ms(down) > noon + DAY / 2;
    if (polar) return { time: e.peak, here: true, wow: 0, note: sky.at(Body.Sun, noon).alt > 0 && sky.at(Body.Sun, noon + DAY / 2).alt > -.9 ? 'The Sun does not set that day' : sky.at(Body.Sun, noon).alt < 0 ? 'The Sun does not rise that day' : '' };
    const long = Math.round((ms(down) - ms(up)) / MIN), h = Math.floor(long / 60), m = long % 60; return { time: e.peak, here: true, wow: 0, rise: ms(up), set: ms(down), note: `${h} ${h === 1 ? 'hour' : 'hours'}${m ? ` and ${m} ${m === 1 ? 'minute' : 'minutes'}` : ''} of daylight` };
  },
  asteroid(sky, e) {
    let best = 0, time = null, a = null, z = null; for (let m = e.peak - 21 * 60 * MIN; m <= e.peak + 12 * 60 * MIN; m += 10 * MIN) { const p = sky.at('Apophis', m); if (p.alt < LOW || p.mag > 8 || sky.at(Body.Sun, m).alt > -2) continue; const f = spare(sky, 'Apophis', m, p, DARKSITE); if (f > 0) { a ??= m; z = m; } if (f > best) { best = f; time = m; } }
    const here = time !== null, t = time ?? e.peak; return { body: 'Apophis', time: t, here, wow: here ? .7 * ease(best, 0, 3) : 0, ...(here && { mag: Math.round(sky.at('Apophis', t).mag * 10) / 10, window: [a, z] }),
      note: !here ? '' : spare(sky, 'Apophis', t) > 1.5 ? 'You can see it move among the stars' : best > 1 ? 'You can see it if you are away from city lights' : 'Only just, and only from a very dark place' };
  },
});
// what a small telescope shows: the lit part, Saturn's rings and Jupiter's four large moons, all at the moment itself
function looks(b, m) {
  const i = A.Illumination(b, T(m)), o = { lit: i.phase_fraction }; if (b === Body.Saturn) o.ring = i.ring_tilt;
  if (b === Body.Jupiter) {
    const g = A.GeoVector(b, T(m), true), n = Math.hypot(g.x, g.y, g.z), f = [g.x / n, g.y / n, g.z / n], j = A.JupiterMoons(T(m - n * 499004.8)), k = Math.hypot(f[0], f[1]), east = [-f[1] / k, f[0] / k, 0];
    o.moons = [j.io, j.europa, j.ganymede, j.callisto].map(v => Math.round((v.x * east[0] + v.y * east[1]) * A.KM_PER_AU / 71492 * 10) / 10);
  }
  return { tele: o };
}

const words = e => ({ ...e, title: title(e), what: what(e), why: say(e), gear: gear(e), warn: warn(e) });
export function localEvent(sky, e) {
  if (e.type === 'season') return { ...words({ ...e, south: sky.lat < 0 }), ...LOCAL.season(sky, e), night: sky.nightOf(e.peak) };
  const o = { ...words(e), ...LOCAL[e.type](sky, e) }; if (o.alt === undefined) { const p = sky.at(o.body, o.time); o.alt = p.alt; o.az = p.az; }
  return { ...o, dir: direction(o.az), sun: sky.at(Body.Sun, o.time).alt, night: sky.nightOf(o.time) };
}
// The record as everyone sees it (place null) or from one place. An event is worked out when it is asked for and kept; events can be added as their files come.
export function localizer(place, world) {
  const sky = place && makeSky(place.lat, place.lon, place.glow), memo = new Map(), byId = new Map(), kin = {}, like = e => e.type === 'meteor' ? e.name : e.type === 'planet' ? e.body : e.type === 'pair' ? e.x + e.y : e.type;
  const add = l => { for (const e of l) if (!byId.has(e.id)) { byId.set(e.id, e); (kin[like(e)] ??= []).push(e); } for (const k of Object.values(kin)) k.sort((a, b) => a.peak - b.peak); }; if (world) add(world.events);
  const local = e => { let o = memo.get(e.id); if (!o) memo.set(e.id, o = sky ? localEvent(sky, e) : { ...words(e), time: e.peak, here: null, wow: e.w.wow }); return o; };
  return {
    add, has: id => byId.has(id), every: () => [...byId.values()], kin: e => kin[like(e)], get: id => byId.get(id),
    tonight: now => sky && tonight(sky, now), curve: e => nightCurve(sky, e),
    range: (from, to) => [...byId.values()].filter(e => e.peak > from - 3 * DAY && e.peak < to).map(local).filter(e => Math.max(e.time, e.peak) > from - 3 * 60 * MIN).sort((p, q) => p.time - q.time),
    ids: ids => ids.map(id => byId.get(id)).filter(Boolean).map(local),
    page: id => { const e = byId.get(id); return e ? { e: local(e), look: look(e), path: sky && edge(sky, e), stages: stages(sky, e), nights: sky && e.type === 'meteor' ? nights(sky, e) : null, next: kin[like(e)].filter(x => x.peak > e.peak).slice(0, 5).map(local) } : null; },
    // what cannot be seen here but can within a distance: an eclipse's path by its nearest edge, anything else by eight places that far away
    nearby: (from, to, soon, km) => {
      const l = [...byId.values()].filter(e => e.peak > from - DAY && e.peak < to), out = l.map(e => [e.id, edge(sky, e)]).filter(x => x[1] && x[1].km <= km), round = [0, 45, 90, 135, 180, 225, 270, 315].map(z => [direction(z), makeSky(...away(sky, z, km))]);
      for (const e of l) if (!e.path && e.peak < soon && e.w.wow > .03 && !local(e).here) { const hit = round.find(([, s]) => { const o = LOCAL[e.type](s, e); return o.here && o.wow > .03; }); if (hit) out.push([e.id, { km, dir: hit[0] }]); } return out;
    },
    look: ids => ids.map(id => byId.get(id)).filter(Boolean).map(look),
  };
}
// the event where it is best on Earth: the numbers its picture is drawn from, the same picture for everyone
const look = e => localEvent(makeSky(...e.w.at), e);
// the nearest place inside an eclipse's path, in km and as a direction: from the nearest point of its center line, back toward here until the path's edge.
// Null when this place is inside it
function edge(sky, e) {
  if (!e.path) return null; const turn = lon => ((lon - sky.lon + 540) % 360) - 180, far = p => apart(sky, p), inside = ([lat, lon]) => { const l = A.SearchLocalSolarEclipse(T(e.peak - DAY / 2), new A.Observer(lat, lon, 0)); return l.kind !== 'partial' && l.peak.altitude > 0; };
  if (inside([sky.lat, sky.lon])) return null; const p = e.path.reduce((q, x) => far(x) < far(q) ? x : q), at = k => [p[0] + (sky.lat - p[0]) * k, p[1] - turn(p[1]) * k];
  let k = 0; const most = Math.min(1, 1500 / Math.max(1, far(p))); for (let n = most / 2; n * far(p) > 5; n /= 2) if (inside(at(k + n))) k += n; const q = at(k); return { km: far(q), dir: toward(sky, q), path: true };
}
const apart = ({ lat, lon }, [a, b]) => 6371 * Math.acos(clamp(Math.sin(lat * RAD) * Math.sin(a * RAD) + Math.cos(lat * RAD) * Math.cos(a * RAD) * Math.cos((b - lon) * RAD), -1, 1));
const toward = ({ lat, lon }, [a, b]) => { const p = lat * RAD, q = a * RAD, d = (b - lon) * RAD; return direction((Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / RAD + 360) % 360); };
const away = ({ lat, lon }, az, km) => { const d = km / 6371, a = lat * RAD, z = az * RAD, s = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(z)); return [s / RAD, ((lon + Math.atan2(Math.sin(z) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(s)) / RAD + 540) % 360) - 180]; };
// the nights around a shower's peak: the most meteors in an hour on each, and when
function nights(sky, e) {
  const s = SHOWERS[e.name], best = sky.nightOf(local0(sky, e)); return [-2, -1, 0, 1, 2].map(n => { let dark = 0, time = best + n * DAY; for (let k = -36; k <= 36; k++) { const m = best + n * DAY + k * 15 * MIN, r = meteorRate(sky, s, e.peak, m, DARKSITE); if (r > dark) { dark = r; time = m; } } return { time, rate: dark && meteorRate(sky, s, e.peak, time), dark }; });
}
const local0 = (sky, e) => LOCAL.meteor(sky, e).time;
// the steps of an eclipse in order, each with whether the Sun or Moon is up here. Those of a solar eclipse differ from place to place
function stages(sky, e) {
  const step = (body, name, m) => ({ name, m, up: !sky || sky.at(body, m).alt > 0 });
  if (e.type === 'lunar') { const [pen, part, tot] = e.half, k = e.kind; return [['Faint shading begins', -pen], part && ['Dark shadow touches the Moon', -part], tot && ['Red phase begins', -tot], ['Darkest', 0], tot && ['Red phase ends', tot], part && ['Dark shadow leaves the Moon', part], ['Faint shading ends', pen]].filter(Boolean).map(([n, d]) => step(Body.Moon, n, e.peak + d * MIN)); }
  if (e.type !== 'solar' || !sky) return []; const l = A.SearchLocalSolarEclipse(T(e.peak - DAY / 2), sky.obs); if (Math.abs(ms(l.peak.time) - e.peak) > DAY / 3) return [];
  const ring = l.kind === 'annular' ? 'Full ring' : 'Total cover'; const out = [['The Moon touches the Sun', l.partial_begin], l.total_begin && [`${ring} begins`, l.total_begin], ['Most covered', l.peak], l.total_end && [`${ring} ends`, l.total_end], ['The Moon leaves the Sun', l.partial_end]].filter(Boolean).map(([n, x]) => step(Body.Sun, n, ms(x.time)));
  return out.some(x => x.up) ? out : [];
}
// whether something is dark enough around it to be found by eye: the lists of what is up tonight, here and in Sky view, go by this
export const shows = (sky, b, m, p = sky.at(b, m), need = EYE) => b === Body.Moon ? sky.at(Body.Sun, m).alt <= UP.sun : sky.at(Body.Sun, m).alt < -1 && spare(sky, b, m, p) >= need;
// Tonight from this place: the Sun, and what is up in the dark
// the middle of the night under way, or of the coming one when little or no dark is left in it: every view means this by tonight
export function nightNow(sky, now) { const mid = sky.nightOf(now), dark = h => sky.at(Body.Sun, now + h * 60 * MIN).alt < -9; return now <= mid || (now < mid + 8 * 60 * MIN && (dark(0) || dark(.4))) ? mid : mid + DAY; }
export function tonight(sky, now) {
  const start = nightNow(sky, now), next = (d, alt, from) => { const q = A.SearchAltitude(Body.Sun, sky.obs, d, T(from), 1, alt); return q && ms(q); };
  const set = A.SearchRiseSet(Body.Sun, sky.obs, -1, T(start - DAY / 2), 1), rise = A.SearchRiseSet(Body.Sun, sky.obs, +1, T(start), 1), up = [];
  for (const b of [Body.Moon, Body.Venus, Body.Jupiter, Body.Mars, Body.Saturn]) {
    let best = null; for (let m = UP.first(Math.max(start - 9 * 60 * MIN, now)); m <= start + 9 * 60 * MIN; m += UP.step) { const p = sky.at(b, m); if (!shows(sky, b, m, p)) continue; if (p.alt >= UP.alt && (!best || p.alt > best.alt + .01)) best = { body: b, time: m, alt: p.alt, dir: direction(p.az), from: best?.from ?? m }; if (p.alt >= UP.alt && best) best.to = m; }
    if (best) up.push(best);
  }
  const dark = []; for (let m = now - now % (60 * MIN); m < now + 3 * DAY; m += 60 * MIN) if (sky.at(Body.Sun, m).alt < -10) dark.push(m);
  return { mid: start, light: sky.at(Body.Sun, start).alt > -.8, set: set && ms(set), rise: rise && ms(rise), black: next(-1, -18, start - DAY / 2), up: up.sort((a, b) => a.from - b.from), lit: A.Illumination(Body.Moon, T(start)).phase_fraction, dark };
}

// The night of an event for the strip: the Sun, the Moon and the thing itself every 15 minutes, from 9 hours before to 9 after local midnight
export function nightCurve(sky, e) {
  const mid = e.day ? e.time : e.night, out = [];
  for (let k = -36; k <= 36; k++) { const m = mid + k * 15 * MIN; out.push({ m, sun: sky.at(Body.Sun, m).alt, moon: sky.at(Body.Moon, m).alt, it: (e.radiant ? sky.fixed(...e.radiant, m) : sky.at(e.body, m)).alt, ok: e.how ? (e.x ? [e.x, e.y] : [e.body]).every(b => shows(sky, b, m, undefined, enough(e.how))) : sky.at(Body.Sun, m).alt < -5 }); }
  return out;
}
