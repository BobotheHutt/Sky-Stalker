// What each event in the world's record (record.js) looks like from one place. No network and no page code: tools/test-events.mjs runs it in Node.
// Every event becomes one object, and every display reads that object, so the page cannot disagree with itself. Besides the record it holds:
//   time   the best moment to look FROM THIS PLACE (not the worldwide moment), with alt, az and dir at that moment
//   here   whether it is above the horizon here at all
//   wow    how striking it is from here, 0 to 1
//   there  for something better seen elsewhere: how striking it is there, how far that is in km, and which way
//   gap    years until one at least as good comes to this place (more: true when the record ends first)
//   title, what (one line), why (what you get here), gear, and the numbers the pictures are drawn from
import * as A from './vendor/astronomy.js';
import { SHOWERS } from './record.js';
import { direction, clamp, ease } from './rank.js';

const { Body } = A;
const DAY = 86400000, MIN = 60000, RAD = Math.PI / 180, YEAR = 365.25 * DAY;

const T = ms => A.MakeTime(new Date(ms));
const ms = t => t.date.getTime();

export function makeSky(lat, lon) {
  const obs = new A.Observer(lat, lon, 0);
  const memo = new Map();
  const spot = (body, t) => {                               // where a body stands, with refraction
    const k = body + t.getTime(), hit = memo.get(k); if (hit) return hit;
    const at = A.MakeTime(t), q = A.Equator(body, at, obs, true, true), h = A.Horizon(at, obs, q.ra, q.dec, 'normal');
    const v = { alt: h.altitude, az: h.azimuth, vec: q.vec, km: q.dist * A.KM_PER_AU };
    if (memo.size > 60000) memo.clear();
    memo.set(k, v); return v;
  };
  const at = (body, m) => spot(body, new Date(m));
  const fixed = (ra, dec, m) => { const h = A.Horizon(T(m), obs, ra / 15, dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; };
  // local solar midnight nearest a moment, so a "night" means the same thing everywhere, also where the Sun does not set
  const nightOf = m => { const off = -lon / 360 * DAY; return Math.round((m - off) / DAY) * DAY + off; };
  const sep = (a, b, m) => A.AngleBetween(at(a, m).vec, at(b, m).vec);
  return { obs, at, fixed, nightOf, sep, lat, lon };
}

// Faintest star visible overhead at a dark site, from the Moon's height and phase (sky brightness, then the usual limiting-magnitude formula)
export function faintest(sky, m) {
  const moon = sky.at(Body.Moon, m), sun = sky.at(Body.Sun, m);
  let glow = 1;                                              // 1 = a natural dark sky, 21.8 mag per square arcsecond
  if (moon.alt > 0) { const lit = A.Illumination(Body.Moon, T(m)).mag; glow += 32 * 10 ** (-0.4 * (lit + 12.7)) * Math.sin(moon.alt * RAD) ** 0.5; }
  if (sun.alt > -18) glow += 10 ** ((sun.alt + 18) / 3.2) - 1;
  const sb = 21.8 - 2.5 * Math.log10(glow);
  return 7.93 - 5 * Math.log10(10 ** (4.316 - sb / 5) + 1);
}

export function meteorRate(sky, s, peak, m) {                  // meteors an hour for one person at a dark site
  if (sky.at(Body.Sun, m).alt > -12) return 0;
  const alt = sky.fixed(s.ra, s.dec, m).alt; if (alt <= 0) return 0;
  return s.zhr * 10 ** (-s.B * Math.abs(m - peak) / DAY * .98565) * Math.sin(alt * RAD) * s.r ** (faintest(sky, m) - 6.5);
}
// Compass bearing in the sky from one body to another, in degrees clockwise from straight up
function bearing(p, q) { const d = (q.az - p.az) * RAD, a = p.alt * RAD, b = q.alt * RAD; return Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD; }
const the = b => b === Body.Moon ? 'the Moon' : b, cap = s => s[0].toUpperCase() + s.slice(1);
const NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Corn', 'Hunter\u2019s', 'Beaver', 'Cold'];
const MEAN_KM = 384400;

// How striking a thing is to the eye, 0 to 1, apart from when it happens, how rare it is and how far away. These are judgments.
export const WOW = { total: 1, annular: .6 };
const closeness = (moon, d) => moon ? .22 * Math.exp(-d / 1.5) : .42 * Math.exp(-d / .7);

const LOCAL = {
  solar(sky, e) {
    const p = e.peak, l = A.SearchLocalSolarEclipse(T(p - DAY / 2), sky.obs), near = Math.abs(ms(l.peak.time) - p) < DAY / 3;
    const here = near && (l.peak.altitude > 0 || l.partial_begin.altitude > 0 || l.partial_end.altitude > 0);
    // when the greatest moment is below the horizon, the best view is at the end that is above it
    const time = !here ? p : l.peak.altitude > 0 ? ms(l.peak.time) : l.partial_begin.altitude > 0 ? ms(l.partial_begin.time) + 5 * MIN : ms(l.partial_end.time) - 5 * MIN;
    const cover = !here ? 0 : l.peak.altitude > 0 ? l.obscuration : l.obscuration / 4, kind = here && l.peak.altitude > 0 ? l.kind : here ? 'partial' : null;
    const  pct = Math.min(99, Math.round(cover * 100));
    const s = sky.at(Body.Sun, time), m = sky.at(Body.Moon, time);
    return {
      body: Body.Sun, day: true, time, here, cover, seen: kind, wow: kind === 'total' ? WOW.total : kind === 'annular' ? WOW.annular : .2 * cover + .3 * cover ** 6, gear: here ? 'Certified eclipse glasses' : 'A trip',
      title: `${{ total: 'Total', annular: 'Annular' }[e.kind] ?? 'Partial'} solar eclipse`,
      what: e.kind === 'total' ? 'The Moon covers the Sun completely along a narrow path across the Earth.' : e.kind === 'annular' ? 'The Moon leaves a bright ring of Sun showing along a narrow path across the Earth.' : 'The Moon covers part of the Sun.',
      why: !here ? 'It cannot be seen from here.' : kind === 'total' ? 'You are inside the path. The sky goes dark and the Sun\u2019s corona comes into view.' : kind === 'annular' ? 'You are inside the path, where a full ring of Sun shows around the Moon.' : `The Moon covers up to ${pct < 1 ? 'less than 1' : pct}% of the Sun from here.${e.kind === 'total' ? ' It is total only inside the path.' : ''}`,
      warn: here ? 'Never look at the Sun without certified eclipse glasses. The only exception is totality itself, inside the path.' : null,
      sizes: here && { sun: Math.asin(695700 / s.km) / RAD, moon: Math.asin(1737.4 / m.km) / RAD, d: sky.sep(Body.Sun, Body.Moon, time), turn: bearing(s, m) },
    };
  },
  lunar(sky, e) {
    const [pen, part, tot] = e.half, half = (part || pen) * MIN, p = e.peak; let time = null, up = 0, n = 0;
    for (let m = p - half; m <= p + half; m += 5 * MIN) { n++; const h = sky.at(Body.Moon, m).alt; if (h <= 0) continue; up++; if (time === null || Math.abs(m - p) < Math.abs(time - p)) time = m; }
    const share = up / n, here = up > 0, off = Math.abs((time ?? p) - p) / MIN, k = e.kind, deep = k === 'total' ? (off <= tot ? 1 : clamp((part - off) / (part - tot), 0, 1)) : e.cover * clamp(1 - off / (part || 1), 0, 1);
    return {
      body: Body.Moon, time: time ?? p, here, share, deep, wow: !here ? 0 : k === 'total' ? .42 * ease(share, 0, .7) * (.35 + .65 * deep) : share * (k === 'partial' ? .04 + .32 * e.cover : .015), gear: 'Just your eyes',
      title: `${{ total: 'Total', partial: 'Partial', penumbral: 'Penumbral' }[k]} lunar eclipse`,
      what: k === 'total' ? `The Moon passes through Earth\u2019s shadow and stays red for ${Math.round(tot * 2)} minutes.` : k === 'partial' ? `Earth\u2019s shadow covers up to ${Math.max(1, Math.round(e.cover * 100))}% of the Moon.` : 'The Moon crosses the faint outer edge of Earth\u2019s shadow and dims slightly.',
      why: !here ? 'The Moon is below the horizon here while it happens.' : share > .97 ? 'All of it can be seen from here.' : `About ${Math.max(1, Math.round(share * 100))}% of it happens while the Moon is up here.`,
    };
  },
  moon(sky, e) {
    const near = MEAN_KM / e.km - 1, big = ease(near, .045, .075), mid = sky.nightOf(e.peak); let time = mid, gap = 9 * DAY;
    // the evening nearest the full moment: the Moon a little after it rises
    for (const n of [-1, 0, 1]) { const q = A.SearchRiseSet(Body.Moon, sky.obs, +1, T(mid + n * DAY - DAY / 2), 1); if (q && Math.abs(ms(q) + 40 * MIN - e.peak) < gap) { time = ms(q) + 40 * MIN; gap = Math.abs(time - e.peak); } }
    const month = new Date(time + sky.lon / 360 * DAY).getUTCMonth(), here = sky.at(Body.Moon, time).alt > 0, wow = .04 + .06 * big + (e.blue ? .015 : 0);
    return {
      body: Body.Moon, time, here, wow: here ? wow : 0, gear: 'Just your eyes', title: e.blue ? 'Blue Moon' : big > .5 ? 'Supermoon' : 'Full Moon',
      what: e.blue ? 'The third full moon of a season that has four. It is a matter of the calendar, not of color.' : big > .5 ? 'A full moon that falls while the Moon is near its closest to Earth.' : `The full moon of ${new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month, 1)))}, called the ${NAMES[month]} Moon in North American tradition.`,
      why: `${big > .5 ? `It looks about ${Math.round(near * 100)}% wider than average. ` : ''}The Moon looks its largest and warmest shortly after it rises.`,
    };
  },
  planet(sky, e) {
    const b = e.body, inner = !!e.side, mid = sky.nightOf(e.peak); let time = null;
    if (!inner) { time = mid; for (let m = mid - 5 * 60 * MIN; m <= mid + 5 * 60 * MIN; m += 10 * MIN) if (sky.at(b, m).alt > sky.at(b, time).alt) time = m; }
    else for (let k = 0; k <= 72 && time === null; k++) { const m = e.side === 'evening' ? mid - DAY / 2 + k * 10 * MIN : mid + DAY / 2 - k * 10 * MIN; if (sky.at(Body.Sun, m).alt < -6) time = m; }
    const h = time === null ? -1 : sky.at(b, time).alt, most = { Mercury: .06, Venus: .15, Mars: clamp(.12 - .11 * (e.mag + 1.2), .1, .3), Jupiter: .14, Saturn: .13 }[b], t = time ?? mid;
    const side = e.side === 'evening' ? 'after sunset' : 'before sunrise';
    return {
      body: b, time: t, here: h > 0, wow: h > 0 ? most * ease(h, -4, 28) : 0, title: `${b} at its best${inner ? ` ${side}` : ''}`,
      gear: { Jupiter: 'Your eyes. Binoculars show up to four of its moons', Saturn: 'Your eyes. A small telescope shows the rings' }[b] ?? 'Just your eyes',
      what: inner ? `${b} is at its farthest from the Sun in the sky, so it stays up longest ${side}.` : `Earth passes between ${b} and the Sun, so ${b} is close, bright and up all night.`,
      why: h <= 0 ? 'It does not clear the horizon here.' : { Mercury: 'It stays close to the horizon, so a clear view is needed.', Venus: 'It outshines every star and planet. The weeks on either side are nearly as good.', Mars: 'A steady orange light. Mars comes around like this only about every 26 months.', Jupiter: 'It is brighter than any star. The weeks on either side are nearly as good.', Saturn: 'A steady yellow light. The weeks on either side are nearly as good.' }[b],
      ...looks(b, t),
    };
  },
  pair(sky, e) {
    const moon = e.x === Body.Moon, span = moon ? 1 : 3, mid = sky.nightOf(e.peak); let d = 99, time = null;
    const look = m => { if (sky.at(Body.Sun, m).alt > -5) return; const p = sky.at(e.x, m), q = sky.at(e.y, m); if (Math.min(p.alt, q.alt) < 4) return; const s = sky.sep(e.x, e.y, m); if (s < d) { d = s; time = m; } };
    for (let n = -span; n <= span; n++) for (let k = -36; k <= 36; k++) look(mid + n * DAY + k * 15 * MIN);
    const faint = e.x === Body.Mercury || e.y === Body.Mercury ? .5 : 1, here = time !== null, w = d / .52;
    const t = time ?? e.peak, p = sky.at(e.x, t), q = sky.at(e.y, t);
    return {
      body: e.y, time: t, here, wow: here ? faint * closeness(moon, d) * ease(q.alt, -6, 18) : 0, gear: 'Just your eyes', title: `${cap(the(e.x))} next to ${e.y}`,
      what: moon ? `The bright light near the Moon is ${e.y}.` : 'Two planets line up as seen from Earth, although they are millions of miles apart.',
      why: !here ? 'They are not up in a dark sky here at their closest.' : d < .3 ? 'They almost touch.' : `They are about ${w < 1.5 ? 'one full moon' : `${Math.round(w)} full moons`} apart${q.alt < 10 ? ', close to the horizon' : ''}.`,
      apart: d, turn: bearing(p, q), ...(moon && { lit: A.Illumination(Body.Moon, T(t)).phase_fraction, limb: bearing(p, sky.at(Body.Sun, t)) }),
    };
  },
  meteor(sky, e) {
    const s = SHOWERS[e.name]; let top = 0, time = sky.nightOf(e.peak); const c = time;
    for (let n = -2; n <= 2; n++) for (let k = -36; k <= 36; k++) { const m = c + n * DAY + k * 15 * MIN, r = meteorRate(sky, s, e.peak, m); if (r > top) { top = r; time = m; } }
    const h = sky.fixed(s.ra, s.dec, time), moon = sky.at(Body.Moon, time), lit = Math.round(A.Illumination(Body.Moon, T(time)).phase_fraction * 100), n = top < 1.5 ? 'about one meteor' : `about ${top < 20 ? Math.round(top) : Math.round(top / 5) * 5} meteors`, here = top > .5;
    return {
      time, here, rate: top, radiant: [s.ra, s.dec], alt: h.alt, az: h.az, wow: here ? .5 * (1 - Math.exp(-top / 55)) : 0, gear: 'Your eyes, and 20 minutes to get used to the dark',
      title: `${e.name} meteor shower`, what: 'Meteors can appear anywhere in the sky, and trace back to one point.',
      why: here ? `At its best, ${n} an hour from a dark place. ${moon.alt > 0 && lit > 25 ? `The Moon is up and ${lit}% lit, which hides the faint ones.` : 'The Moon does not interfere.'}` : 'The point the meteors come from does not rise in a dark sky here.',
    };
  },
};
// what a small telescope shows: the lit part, Saturn's rings and Jupiter's four large moons, all at the moment itself
function looks(b, m) {
  const i = A.Illumination(b, T(m)), o = { lit: i.phase_fraction }; if (b === Body.Saturn) o.ring = i.ring_tilt;
  if (b === Body.Jupiter) {
    const g = A.GeoVector(b, T(m), true), n = Math.hypot(g.x, g.y, g.z), f = [g.x / n, g.y / n, g.z / n], j = A.JupiterMoons(T(m - n * 499004.8)), k = Math.hypot(f[0], f[1]), east = [-f[1] / k, f[0] / k, 0];
    o.moons = [j.io, j.europa, j.ganymede, j.callisto].map(v => Math.round((v.x * east[0] + v.y * east[1]) * A.KM_PER_AU / 71492 * 10) / 10);
  }
  return { tele: o };
}

// the nearest place inside an eclipse's path: from the nearest point of its center line, back toward here until the path's edge
function edge(sky, e) {
  const a = sky.lat * RAD, turn = lon => ((lon - sky.lon + 540) % 360) - 180, far = ([lat, lon]) => 6371 * Math.acos(clamp(Math.sin(a) * Math.sin(lat * RAD) + Math.cos(a) * Math.cos(lat * RAD) * Math.cos(turn(lon) * RAD), -1, 1));
  const p = e.path.reduce((q, x) => far(x) < far(q) ? x : q), at = k => [p[0] + (sky.lat - p[0]) * k, p[1] - turn(p[1]) * k], inside = ([lat, lon]) => { const l = A.SearchLocalSolarEclipse(T(e.peak - DAY / 2), new A.Observer(lat, lon, 0)); return l.kind !== 'partial' && l.peak.altitude > 0; };
  let k = 0; const most = Math.min(1, 1500 / Math.max(1, far(p))); for (let n = most / 2; n * far(p) > 5; n /= 2) if (inside(at(k + n))) k += n;
  const q = at(k), b = q[0] * RAD, d = turn(q[1]) * RAD, az = Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD;
  return { wow: WOW[e.kind], km: far(q), dir: direction((az + 360) % 360) };
}
export function localEvent(sky, e) {
  const o = { ...e, ...LOCAL[e.type](sky, e) }; if (o.alt === undefined) { const p = sky.at(o.body, o.time); o.alt = p.alt; o.az = p.az; }
  if (e.path && o.wow < WOW[e.kind]) o.there = edge(sky, e);
  return { ...o, dir: direction(o.az), sun: sky.at(Body.Sun, o.time).alt, night: sky.nightOf(o.time) };
}
// the events of a period from this place, with the wait until one as good returns, looked up only where it is worth telling
export function eventsFor(sky, world, from, to) {
  const like = e => e.type === 'meteor' ? e.name : e.type === 'planet' ? e.body : e.type === 'pair' ? e.x + e.y : e.type, memo = new Map(), kin = {};
  const local = e => memo.get(e.id) ?? memo.set(e.id, localEvent(sky, e)).get(e.id); for (const e of world.events) (kin[like(e)] ??= []).push(e);
  const list = world.events.filter(e => e.peak > from - 3 * DAY && e.peak < to).map(local).filter(e => e.time > from - 3 * 60 * MIN);
  for (const e of list) {
    if (e.wow < .1) continue; const good = x => ceiling(x) >= e.wow * .95 && local(x).wow >= e.wow * .95, n = kin[like(e)].find(x => x.peak > e.peak && good(x));
    e.gap = ((n ? local(n).time : world.to) - e.time) / YEAR; e.more = !n;
  }
  return list.sort((p, q) => p.time - q.time);
}
// the most an event could be from any place, from the record alone (the Moon shifts by up to a degree with the place)
const ceiling = e => e.type === 'pair' ? closeness(e.x === Body.Moon, Math.max(0, e.sep - (e.x === Body.Moon ? 1 : 0))) : e.type === 'solar' ? WOW[e.kind] ?? .5 : e.type === 'lunar' ? (e.kind === 'total' ? .42 : e.kind === 'partial' ? .36 : .015) : 1;

// Tonight from this place: the Sun, and what is up in the dark
export function tonight(sky, now) {
  const start = sky.at(Body.Sun, now).alt < -1 ? sky.nightOf(now) : [0, 1].map(n => sky.nightOf(now) + n * DAY).find(m => m > now), next = (d, alt, from) => { const q = A.SearchAltitude(Body.Sun, sky.obs, d, T(from), 1, alt); return q && ms(q); };
  const set = A.SearchRiseSet(Body.Sun, sky.obs, -1, T(start - DAY / 2), 1), rise = A.SearchRiseSet(Body.Sun, sky.obs, +1, T(start), 1), up = [];
  for (const b of [Body.Moon, Body.Venus, Body.Jupiter, Body.Mars, Body.Saturn]) {
    let best = null; for (let m = Math.max(start - 9 * 60 * MIN, now); m <= start + 9 * 60 * MIN; m += 10 * MIN) { if (sky.at(Body.Sun, m).alt > -6) continue; const p = sky.at(b, m); if (p.alt > 10 && (!best || p.alt > best.alt + .01)) best = { body: b, time: m, alt: p.alt, dir: direction(p.az), from: best?.from ?? m }; if (p.alt > 10 && best) best.to = m; }
    if (best) up.push(best);
  }
  const dark = []; for (let m = now - now % (60 * MIN); m < now + 3 * DAY; m += 60 * MIN) if (sky.at(Body.Sun, m).alt < -10) dark.push(m);
  return { mid: start, set: set && ms(set), rise: rise && ms(rise), black: next(-1, -18, start - DAY / 2), up: up.sort((a, b) => a.from - b.from), lit: A.Illumination(Body.Moon, T(start)).phase_fraction, dark };
}

// The night of an event for the strip: the Sun, the Moon and the thing itself every 15 minutes, from 9 hours before to 9 after local midnight
export function nightCurve(sky, e) {
  const mid = e.day ? e.time : e.night, out = [];
  for (let k = -36; k <= 36; k++) { const m = mid + k * 15 * MIN; out.push({ m, sun: sky.at(Body.Sun, m).alt, moon: sky.at(Body.Moon, m).alt, it: (e.radiant ? sky.fixed(...e.radiant, m) : sky.at(e.body, m)).alt }); }
  return out;
}
