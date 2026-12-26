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
import { direction, clamp, ease, count, UP } from './rank.js';
import { title, what, nearness, isBig } from './names.js';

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
// site: how much brighter than a natural sky the place's own lights make it
export const SITES = { dark: 1, suburb: 8, city: 40 };
const moonMag = new Map();                                    // the Moon's brightness, asked for again and again at the same moments
export function faintest(sky, m, site = 1) {
  const moon = sky.at(Body.Moon, m), sun = sky.at(Body.Sun, m);
  let glow = site;                                              // 1 = a natural dark sky, 21.8 mag per square arcsecond
  if (moon.alt > 0) { let lit = moonMag.get(m); if (lit === undefined) { if (moonMag.size > 40000) moonMag.clear(); moonMag.set(m, lit = A.Illumination(Body.Moon, T(m)).mag); } glow += 32 * 10 ** (-0.4 * (lit + 12.7)) * Math.sin(moon.alt * RAD) ** 0.5; }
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

// How striking a thing is to the eye, 0 to 1, apart from when it happens, how rare it is and how far away. These are judgments.
export const WOW = { total: 1, annular: .6 };
const moonWow = e => .04 + .06 * ease(nearness(e), .045, .075) + (e.blue ? .015 : 0);
const closeness = (moon, d) => moon ? .22 * Math.exp(-d / 1.5) : .42 * Math.exp(-d / .7);

// the part of the Sun's face covered, from its and the Moon's apparent radius and their distance
export function covered(s, m, d) {
  if (d >= s + m) return 0; if (d <= Math.abs(s - m)) return m >= s ? 1 : (m / s) ** 2;
  const a = Math.acos(clamp((d * d + s * s - m * m) / (2 * d * s), -1, 1)), b = Math.acos(clamp((d * d + m * m - s * s) / (2 * d * m), -1, 1)); return (s * s * (a - Math.sin(2 * a) / 2) + m * m * (b - Math.sin(2 * b) / 2)) / (Math.PI * s * s);
}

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
      body: Body.Sun, day: true, time, here, cover, seen: kind, wow: kind === 'total' ? WOW.total : kind === 'annular' ? WOW.annular : .2 * cover + .3 * cover ** 6, gear: here ? 'Certified eclipse glasses' : 'A trip',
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
      why: !here ? 'The Moon is below the horizon here while it happens.' : share > .97 ? 'All of it can be seen from here.' : `About ${Math.max(1, Math.round(share * 100))}% of it happens while the Moon is up here.`,
    };
  },
  moon(sky, e) {
    const near = nearness(e), mid = sky.nightOf(e.peak); let time = mid, gap = 9 * DAY;
    // the evening nearest the full moment: the Moon a little after it rises
    for (const n of [-1, 0, 1]) { const q = A.SearchRiseSet(Body.Moon, sky.obs, +1, T(mid + n * DAY - DAY / 2), 1); if (q && Math.abs(ms(q) + 40 * MIN - e.peak) < gap) { time = ms(q) + 40 * MIN; gap = Math.abs(time - e.peak); } }
    const month = new Date(time + sky.lon / 360 * DAY).getUTCMonth(), here = sky.at(Body.Moon, time).alt > 0, wow = moonWow(e);
    return {
      body: Body.Moon, time, here, wow: here ? wow : 0, gear: 'Just your eyes',
      what: what(e, month),
      why: `${isBig(e) ? `It looks about ${Math.round(near * 100)}% wider than average. ` : ''}The Moon looks its largest and warmest shortly after it rises.`,
    };
  },
  planet(sky, e) {
    const b = e.body, inner = !!e.side, mid = sky.nightOf(e.peak); let time = null;
    if (!inner) { time = mid; for (let m = mid - 5 * 60 * MIN; m <= mid + 5 * 60 * MIN; m += 10 * MIN) if (sky.at(b, m).alt > sky.at(b, time).alt) time = m; }
    else for (let k = 0; k <= 72 && time === null; k++) { const m = e.side === 'evening' ? mid - DAY / 2 + k * 10 * MIN : mid + DAY / 2 - k * 10 * MIN; if (sky.at(Body.Sun, m).alt < -6) time = m; }
    const h = time === null ? -1 : sky.at(b, time).alt, most = { Mercury: .06, Venus: .15, Mars: clamp(.12 - .11 * (e.mag + 1.2), .1, .3), Jupiter: .14, Saturn: .13 }[b], t = time ?? mid;
    return {
      body: b, time: t, here: h > 0, wow: h > 0 ? most * ease(h, -4, 28) : 0,
      gear: { Jupiter: 'Your eyes. Binoculars show up to four of its moons', Saturn: 'Your eyes. A small telescope shows the rings' }[b] ?? 'Just your eyes',
      why: h <= 0 ? 'It does not clear the horizon here.' : { Mercury: 'It stays close to the horizon, so a clear view is needed.', Venus: 'It outshines every star and planet. The weeks on either side are nearly as good.', Mars: 'A steady orange light. Mars comes around like this only about every 26 months.', Jupiter: 'It is brighter than any star. The weeks on either side are nearly as good.', Saturn: 'A steady yellow light. The weeks on either side are nearly as good.' }[b],
      ...(sky.quick ? {} : looks(b, t)),
    };
  },
  pair(sky, e) {
    const moon = e.x === Body.Moon, span = moon ? 1 : 3, mid = sky.nightOf(e.peak); let d = 99, time = null;
    const look = m => { if (sky.at(Body.Sun, m).alt > -5) return; const p = sky.at(e.x, m), q = sky.at(e.y, m); if (Math.min(p.alt, q.alt) < 4) return; const s = sky.sep(e.x, e.y, m); if (s < d) { d = s; time = m; } };
    for (let n = -span; n <= span; n++) for (let k = -36; k <= 36; k++) look(mid + n * DAY + k * 15 * MIN);
    const faint = e.x === Body.Mercury || e.y === Body.Mercury ? .5 : 1, here = time !== null, w = d / .52;
    const t = time ?? e.peak, p = sky.at(e.x, t), q = sky.at(e.y, t);
    return {
      body: e.y, time: t, here, wow: here ? faint * closeness(moon, d) * ease(q.alt, -6, 18) : 0, gear: 'Just your eyes',
      why: !here ? 'They are not up in a dark sky here at their closest.' : d < .3 ? 'They almost touch.' : `They are about ${w < 1.5 ? 'one full moon' : `${Math.round(w)} full moons`} apart${q.alt < 10 ? ', close to the horizon' : ''}.`,
      apart: d, turn: bearing(p, q), ...(moon && { lit: A.Illumination(Body.Moon, T(t)).phase_fraction, limb: bearing(p, sky.at(Body.Sun, t)) }),
    };
  },
  meteor(sky, e) {
    const s = SHOWERS[e.name]; let top = 0, time = sky.nightOf(e.peak); const c = time;
    for (let n = -2; n <= 2; n++) for (let k = -36; k <= 36; k++) { const m = c + n * DAY + k * 15 * MIN, r = meteorRate(sky, s, e.peak, m); if (r > top) { top = r; time = m; } }
    const h = sky.fixed(s.ra, s.dec, time), moon = sky.at(Body.Moon, time), lit = Math.round(A.Illumination(Body.Moon, T(time)).phase_fraction * 100), n = `about ${count(top)}`, here = top > .5;
    return {
      time, here, rate: top, radiant: [s.ra, s.dec], alt: h.alt, az: h.az, wow: here ? .5 * (1 - Math.exp(-top / 55)) : 0, gear: 'Your eyes, and 20 minutes to get used to the dark',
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
  const o = { ...e, title: title(e), what: what(e), ...LOCAL[e.type](sky, e) }; if (o.alt === undefined) { const p = sky.at(o.body, o.time); o.alt = p.alt; o.az = p.az; }
  if (e.path && o.wow < WOW[e.kind]) o.there = edge(sky, e);
  return { ...o, dir: direction(o.az), sun: sky.at(Body.Sun, o.time).alt, night: sky.nightOf(o.time) };
}
// The record seen from one place. An event is worked out when it is asked for and kept: a period, some by id, or one with all its detail.
// Events can be added as their files come: whole ones (add), and later ones known only well enough to tell when something as good returns (later).
export function localizer(place, world) {
  const sky = makeSky(place.lat, place.lon), memo = new Map(), views = new Map(), byId = new Map(), kin = {}, like = e => e.type === 'meteor' ? e.name : e.type === 'planet' ? e.body : e.type === 'pair' ? e.x + e.y : e.type; let end = world?.to ?? 0;
  const put = (l, whole) => { for (const e of l) { if (whole) byId.set(e.id, e); const k = kin[like(e)] ??= []; if (!k.some(x => x.id === e.id)) k.push(e); } for (const k of Object.values(kin)) k.sort((a, b) => a.peak - b.peak); };
  if (world) put(world.events, true);
  const local = e => { let o = memo.get(e.id); if (!o) memo.set(e.id, o = localEvent(sky, e)); return o; }, seen = e => { let v = views.get(e.id); if (!v) { const o = LOCAL[e.type](sky, e); views.set(e.id, v = { wow: o.wow, time: o.time }); } return v; };
  const full = e => {                                          // with the wait until one as good returns, looked up only where it is worth telling
    const o = local(e); if (o.wow < .1 || o.gap !== undefined) return o; const n = kin[like(e)].find(x => x.peak > e.peak && ceiling(x) >= o.wow * .95 && seen(x).wow >= o.wow * .95);
    o.gap = ((n ? seen(n).time : end) - o.time) / YEAR; o.more = !n; return o;
  };
  return {
    add: l => put(l, true), later: (l, to) => { end = to; put(l, false); }, has: id => byId.has(id), every: () => [...byId.values()], kin: e => kin[like(e)], get: id => byId.get(id),
    tonight: now => tonight(sky, now), curve: e => nightCurve(sky, e),
    range: (from, to) => [...byId.values()].filter(e => e.peak > from - 3 * DAY && e.peak < to).map(full).filter(e => e.time > from - 3 * 60 * MIN).sort((p, q) => p.time - q.time),
    ids: ids => ids.map(id => byId.get(id)).filter(Boolean).map(full),
    page: id => { const e = byId.get(id); if (!e) return null; return { e: full(e), stages: stages(sky, e), next: kin[like(e)].filter(x => x.peak > e.peak && byId.has(x.id)).slice(0, 40).map(x => local(byId.get(x.id))).filter(x => x.here || x.there).slice(0, 5) }; },
  };
}
// the steps of an eclipse in order, each with whether the Sun or Moon is up here
function stages(sky, e) {
  const step = (body, name, m) => ({ name, m, up: sky.at(body, m).alt > 0 });
  if (e.type === 'lunar') { const [pen, part, tot] = e.half, k = e.kind; return [['Faint shading begins', -pen], part && ['Dark shadow touches the Moon', -part], tot && ['Red phase begins', -tot], ['Deepest point', 0], tot && ['Red phase ends', tot], part && ['Dark shadow leaves the Moon', part], ['Faint shading ends', pen]].filter(Boolean).map(([n, d]) => step(Body.Moon, n, e.peak + d * MIN)); }
  if (e.type !== 'solar') return []; const l = A.SearchLocalSolarEclipse(T(e.peak - DAY / 2), sky.obs); if (Math.abs(ms(l.peak.time) - e.peak) > DAY / 3) return [];
  const ring = l.kind === 'annular' ? 'Full ring' : 'Total cover'; const out = [['The Moon touches the Sun', l.partial_begin], l.total_begin && [`${ring} begins`, l.total_begin], ['Deepest point', l.peak], l.total_end && [`${ring} ends`, l.total_end], ['The Moon leaves the Sun', l.partial_end]].filter(Boolean).map(([n, x]) => step(Body.Sun, n, ms(x.time)));
  return out.some(x => x.up) ? out : [];
}
// the most an event could be from any place, from the record alone (the Moon shifts by up to a degree with the place)
export const ceiling = e => e.type === 'pair' ? closeness(e.x === Body.Moon, Math.max(0, e.sep - (e.x === Body.Moon ? 1 : 0))) : e.type === 'solar' ? WOW[e.kind] ?? .5 : e.type === 'lunar' ? (e.kind === 'total' ? .42 : e.kind === 'partial' ? .36 : .015) : e.type === 'moon' ? moonWow(e) : 1;

// Tonight from this place: the Sun, and what is up in the dark
// the middle of the night under way, or of the coming one when little or no dark is left in it: every view means this by tonight
export function nightNow(sky, now) { const mid = sky.nightOf(now), dark = h => sky.at(Body.Sun, now + h * 60 * MIN).alt < -9; return now <= mid || (now < mid + 8 * 60 * MIN && (dark(0) || dark(.4))) ? mid : mid + DAY; }
export function tonight(sky, now) {
  const start = nightNow(sky, now), next = (d, alt, from) => { const q = A.SearchAltitude(Body.Sun, sky.obs, d, T(from), 1, alt); return q && ms(q); };
  const set = A.SearchRiseSet(Body.Sun, sky.obs, -1, T(start - DAY / 2), 1), rise = A.SearchRiseSet(Body.Sun, sky.obs, +1, T(start), 1), up = [];
  for (const b of [Body.Moon, Body.Venus, Body.Jupiter, Body.Mars, Body.Saturn]) {
    let best = null; for (let m = UP.first(Math.max(start - 9 * 60 * MIN, now)); m <= start + 9 * 60 * MIN; m += UP.step) { if (sky.at(Body.Sun, m).alt > UP.sun) continue; const p = sky.at(b, m); if (p.alt >= UP.alt && (!best || p.alt > best.alt + .01)) best = { body: b, time: m, alt: p.alt, dir: direction(p.az), from: best?.from ?? m }; if (p.alt >= UP.alt && best) best.to = m; }
    if (best) up.push(best);
  }
  const dark = []; for (let m = now - now % (60 * MIN); m < now + 3 * DAY; m += 60 * MIN) if (sky.at(Body.Sun, m).alt < -10) dark.push(m);
  return { mid: start, light: sky.at(Body.Sun, start).alt > -.8, set: set && ms(set), rise: rise && ms(rise), black: next(-1, -18, start - DAY / 2), up: up.sort((a, b) => a.from - b.from), lit: A.Illumination(Body.Moon, T(start)).phase_fraction, dark };
}

// The night of an event for the strip: the Sun, the Moon and the thing itself every 15 minutes, from 9 hours before to 9 after local midnight
export function nightCurve(sky, e) {
  const mid = e.day ? e.time : e.night, out = [];
  for (let k = -36; k <= 36; k++) { const m = mid + k * 15 * MIN; out.push({ m, sun: sky.at(Body.Sun, m).alt, moon: sky.at(Body.Moon, m).alt, it: (e.radiant ? sky.fixed(...e.radiant, m) : sky.at(e.body, m)).alt }); }
  return out;
}
