// Works out what can be seen in the night sky from one place. No network and no page code: tools/test-events.mjs runs it in Node.
// Every event is one object, and every display reads that object, so the page cannot disagree with itself:
//   { id, type, title, time, alt, dir, verdict, why, about, gear, body, night }
// time is the best moment to look FROM THIS PLACE (not the worldwide moment), night is the local solar midnight of that night.
import * as A from './vendor/astronomy.js';

const { Body } = A;
const DAY = 86400000, MIN = 60000, RAD = Math.PI / 180;
export const VERDICTS = { go: 'Go see it', maybe: 'Worth a look', skip: 'Skip it', no: 'Not visible here' };

const PLANETS = [Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter, Body.Saturn];
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const direction = az => DIRS[Math.round(az / 45) % 8];
export const height = alt => alt < 12 ? 'very low' : alt < 25 ? 'low' : alt < 50 ? 'about halfway up' : alt < 75 ? 'high' : 'nearly overhead';

// Peak as the Sun's ecliptic longitude (J2000), radiant, hourly rate under a perfect sky (ZHR), population index r, and how fast the
// rate falls away from the peak (B, per degree). Values from the International Meteor Organization's shower list.
const SHOWERS = [
  { name: 'Quadrantid', sun: 283.15, ra: 230, dec: 49, zhr: 80, r: 2.1, B: 2.5 },
  { name: 'Lyrid', sun: 32.32, ra: 271, dec: 34, zhr: 18, r: 2.1, B: 0.22 },
  { name: 'Eta Aquariid', sun: 45.5, ra: 338, dec: -1, zhr: 50, r: 2.4, B: 0.08 },
  { name: 'Southern Delta Aquariid', sun: 128, ra: 340, dec: -16, zhr: 25, r: 2.5, B: 0.091 },
  { name: 'Perseid', sun: 140.0, ra: 48, dec: 58, zhr: 100, r: 2.2, B: 0.2 },
  { name: 'Orionid', sun: 208, ra: 95, dec: 16, zhr: 20, r: 2.5, B: 0.12 },
  { name: 'Leonid', sun: 235.27, ra: 152, dec: 22, zhr: 10, r: 2.5, B: 0.39 },
  { name: 'Geminid', sun: 262.2, ra: 112, dec: 33, zhr: 150, r: 2.6, B: 0.39 },
  { name: 'Ursid', sun: 270.7, ra: 217, dec: 76, zhr: 10, r: 3.0, B: 0.61 },
];
const MOON_NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Corn', 'Hunter\u2019s', 'Beaver', 'Cold'];
const SUPERMOON_KM = 361000;

const T = ms => A.MakeTime(new Date(ms));
const ms = t => t.date.getTime();
const wrap180 = d => ((d + 540) % 360) - 180;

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

const ev = (sky, o) => ({ gear: 'Just your eyes', ...o, id: `${o.key}-${new Date(o.time).toISOString().slice(0, 10)}`, night: sky.nightOf(o.time) });
const where = (sky, body, m) => { const p = sky.at(body, m); return { alt: p.alt, dir: direction(p.az) }; };

function moons(sky, a, b) {
  const full = [], out = [];
  // from a season earlier, so that a Blue Moon is counted over its whole season
  let q = A.SearchMoonPhase(180, T(a - 100 * DAY), 40);
  while (q && ms(q) < b + 100 * DAY) { full.push(ms(q)); q = A.SearchMoonPhase(180, T(ms(q) + 20 * DAY), 40); }
  const turns = [];
  for (let y = new Date(a).getUTCFullYear() - 1; y <= new Date(b).getUTCFullYear() + 1; y++) { const s = A.Seasons(y); turns.push(...[s.mar_equinox, s.jun_solstice, s.sep_equinox, s.dec_solstice].map(ms)); }
  const falls = turns.filter((_, i) => i % 4 === 2);
  const harvest = new Set(falls.map(f => full.reduce((p, c) => Math.abs(c - f) < Math.abs(p - f) ? c : p)));
  for (const f of full) {
    if (f < a || f > b) continue;
    const i = turns.findIndex(t => t > f), season = full.filter(x => x >= turns[i - 1] && x < turns[i]);
    const blue = season.length === 4 && season[2] === f, km = A.GeoVector(Body.Moon, T(f), true).Length() * A.KM_PER_AU, big = km < SUPERMOON_KM;
    // the evening nearest the full moment: the Moon a little after it rises
    const night = sky.nightOf(f), rises = [-1, 0, 1].map(n => A.SearchRiseSet(Body.Moon, sky.obs, +1, T(night + n * DAY - DAY / 2), 1)).filter(Boolean).map(r => ms(r) + 40 * MIN);
    const time = rises.length ? rises.reduce((p, c) => Math.abs(c - f) < Math.abs(p - f) ? c : p) : night;
    const month = new Date(time + sky.lon / 360 * DAY).getUTCMonth(), name = harvest.has(f) ? 'Harvest' : MOON_NAMES[month];
    const pct = Math.round((384400 / km - 1) * 100);
    out.push(ev(sky, {
      key: 'moon', type: 'moon', body: Body.Moon, time, ...where(sky, Body.Moon, time), rank: big || blue ? 45 : 20,
      title: blue ? `Blue Moon (${name} Moon)` : big ? `${name} supermoon` : `${name} Moon`, verdict: 'maybe',
      why: big ? `The Moon is near its closest, so it looks about ${pct}% wider than average. That is hard to notice by eye, but moonrise is worth catching.`
        : blue ? 'Rare on the calendar, ordinary to look at: it will not be blue.' : 'An ordinary full moon. It looks best just after it rises.',
      about: blue ? 'The third full moon in a season that has four.' : harvest.has(f) ? 'The full moon closest to the start of fall.' : big ? 'A full moon that happens while the Moon is close to Earth.' : 'The Moon is fully lit and up all night.',
    }));
  }
  return out;
}

function lunarEclipses(sky, a, b) {
  const out = []; let e = A.SearchLunarEclipse(T(a));
  while (ms(e.peak) < b) {
    const p = ms(e.peak), half = (e.kind === 'penumbral' ? e.sd_penum : e.sd_partial) * MIN;
    let best = null, seen = 0, n = 0;
    for (let m = p - half; m <= p + half; m += 5 * MIN) { n++; if (sky.at(Body.Moon, m).alt > 2) { seen++; if (best === null || Math.abs(m - p) < Math.abs(best - p)) best = m; } }
    const time = best ?? p, share = seen / n, kind = e.kind;
    const verdict = !seen ? 'no' : kind === 'penumbral' ? 'skip' : kind === 'total' && share > .4 ? 'go' : 'maybe';
    out.push(ev(sky, {
      key: 'lunar', type: 'eclipse', body: Body.Moon, time, ...where(sky, Body.Moon, time), verdict, rank: { go: 100, maybe: 70, skip: 10, no: 5 }[verdict],
      title: `${{ total: 'Total', partial: 'Partial', penumbral: 'Faint' }[kind]} lunar eclipse`,
      why: !seen ? 'The Moon is below your horizon while it happens.' : kind === 'penumbral' ? 'The Moon only dims slightly. Most people would not notice.'
        : share > .95 ? 'You can see all of it from here.' : `You can see about ${Math.round(share * 100)}% of it from here before the Moon sets or after it rises.`,
      about: kind === 'total' ? `The Moon turns dark red for about ${Math.round(e.sd_total * 2)} minutes.` : kind === 'partial' ? `Earth\u2019s shadow covers about ${Math.round(e.obscuration * 100)}% of the Moon.` : 'The Moon passes through the faint edge of Earth\u2019s shadow.',
    }));
    e = A.NextLunarEclipse(e.peak);
  }
  return out;
}

function solarEclipses(sky, a, b) {
  const out = []; let g = A.SearchGlobalSolarEclipse(T(a));
  while (ms(g.peak) < b) {
    const p = ms(g.peak), l = A.SearchLocalSolarEclipse(T(p - DAY), sky.obs);
    const here = Math.abs(ms(l.peak.time) - p) < DAY / 3 && (l.peak.altitude > 0 || l.partial_begin.altitude > 0 || l.partial_end.altitude > 0);
    // when the greatest moment is below the horizon, the best view is at the end that is above it
    const m = !here ? p : l.peak.altitude > 0 ? ms(l.peak.time) : l.partial_begin.altitude > 0 ? ms(l.partial_begin.time) + 5 * MIN : ms(l.partial_end.time) - 5 * MIN;
    const pct = here ? Math.min(l.kind === 'total' ? 100 : 99, Math.round(l.obscuration * 100)) : 0, full = here && l.kind === 'total' && l.peak.altitude > 0;
    const verdict = !here ? 'no' : full || pct >= 40 ? 'go' : pct >= 5 ? 'maybe' : 'skip';
    out.push(ev(sky, {
      key: 'solar', type: 'eclipse', body: Body.Sun, day: true, time: m, ...where(sky, Body.Sun, m), verdict, rank: { go: 110, maybe: 60, skip: 10, no: 6 }[verdict],
      title: `${{ total: 'Total', annular: 'Ring of fire', partial: 'Partial' }[g.kind]} solar eclipse`, gear: here ? 'Eclipse glasses' : 'A trip',
      why: !here ? 'It happens on another part of the Earth.' : full ? 'You are in the path: the Sun is completely covered.' : `The Moon covers up to ${pct}% of the Sun from here.`,
      about: g.kind === 'total' ? 'The Moon completely covers the Sun along a narrow path.' : g.kind === 'annular' ? 'The Moon leaves a bright ring of Sun showing along a narrow path.' : 'The Moon covers part of the Sun.',
      warn: here ? 'Never look at the Sun without certified eclipse glasses.' : null, at: g.latitude === undefined ? null : [g.latitude, g.longitude],
    }));
    g = A.NextGlobalSolarEclipse(g.peak);
  }
  return out;
}

function planetsAtBest(sky, a, b) {
  const out = [], facts = {
    [Body.Mars]: 'Look for a steady orange light. Mars only gets this good about every 26 months.',
    [Body.Jupiter]: 'Brighter than any star. Binoculars show up to four of its moons.',
    [Body.Saturn]: 'A steady yellowish light. A small telescope shows the rings.',
  };
  for (const body of [Body.Mars, Body.Jupiter, Body.Saturn]) {
    let t = A.SearchRelativeLongitude(body, 0, T(a));
    while (ms(t) < b) {
      const night = sky.nightOf(ms(t)); let time = night;
      for (let m = night - 5 * 60 * MIN; m <= night + 5 * 60 * MIN; m += 10 * MIN) if (sky.at(body, m).alt > sky.at(body, time).alt) time = m;
      const w = where(sky, body, time), verdict = w.alt > 20 ? 'go' : w.alt > 5 ? 'maybe' : 'no';
      out.push(ev(sky, { key: body, type: 'planet', body, time, ...w, verdict, rank: 75, title: `${body} at its best`, gear: body === Body.Mars ? 'Just your eyes' : body === Body.Jupiter ? 'Eyes, or binoculars for its moons' : 'Eyes, or a small telescope for the rings',
        why: w.alt <= 5 ? 'It never climbs high enough here.' : 'Closest and brightest of the year, and up all night. The weeks on either side are nearly as good.', about: facts[body] }));
      t = A.SearchRelativeLongitude(body, 0, T(ms(t) + 60 * DAY));
    }
  }
  for (const body of [Body.Mercury, Body.Venus]) {
    let s = A.SearchMaxElongation(body, T(a));
    while (ms(s.time) < b) {
      const eve = s.visibility === 'evening', night = sky.nightOf(ms(s.time)); let time = null;
      for (let k = 0; k <= 72; k++) { const m = eve ? night - DAY / 2 + k * 10 * MIN : night + DAY / 2 - k * 10 * MIN; if (sky.at(Body.Sun, m).alt < -6) { time = m; break; } }
      if (time) {
        const w = where(sky, body, time), venus = body === Body.Venus, verdict = venus ? (w.alt > 12 ? 'go' : 'maybe') : w.alt >= 9 ? 'maybe' : 'skip';
        out.push(ev(sky, { key: body, type: 'planet', body, time, ...w, verdict: w.alt < 2 ? 'no' : verdict, rank: venus ? 55 : 30, title: `${body} at its best ${eve ? 'after sunset' : 'before sunrise'}`,
          why: venus ? 'The brightest planet, and very easy to find. The weeks on either side are nearly as good.' : w.alt >= 9 ? `One of the better chances to catch Mercury, ${eve ? 'soon after sunset' : 'shortly before sunrise'}. You need a clear view to the horizon.` : 'Mercury stays too close to the horizon here to be worth the effort this time.',
          about: venus ? 'Brighter than anything in the night sky except the Moon.' : 'The hardest of the bright planets to see, because it never strays far from the Sun.' }));
      }
      s = A.SearchMaxElongation(body, T(ms(s.time) + 5 * DAY));
    }
  }
  return out;
}

// Two bright things close together, measured at the times they are really up in a dark enough sky here
function pairs(sky, a, b) {
  const out = [], list = [Body.Moon, ...PLANETS.slice(1)], best = new Map(), up = m => sky.at(Body.Sun, m).alt < -5;
  const look = (x, y, m) => { const p = sky.at(x, m), q = sky.at(y, m); return Math.min(p.alt, q.alt) > 5 ? sky.sep(x, y, m) : null; };
  for (let night = sky.nightOf(a) + DAY; night < b; night += DAY) {
    const dark = []; for (let h = -9; h <= 9; h += 1) if (up(night + h * 60 * MIN)) dark.push(night + h * 60 * MIN);
    // the first and last dark moments, when things near the Sun are highest
    if (dark.length) for (const [m0, s] of [[dark[0], -1], [dark[dark.length - 1], 1]]) for (let k = 5; k >= 1; k--) if (up(m0 + s * k * 10 * MIN)) { dark.push(m0 + s * k * 10 * MIN); break; }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const x = list[i], y = list[j], lim = x === Body.Moon ? 3.5 : 1.6;
      let d = 99, time = 0; for (const m of dark) { const s = look(x, y, m); if (s !== null && s < d) { d = s; time = m; } }
      const key = x + '+' + y, run = best.get(key);
      if (d < lim) {
        if (!run) best.set(key, { d, time, x, y, last: night }); else { run.last = night; if (d < run.d) Object.assign(run, { d, time }); }
      } else if (run) { out.push(run); best.delete(key); }
    }
  }
  out.push(...best.values());
  return out.map(({ d, time, x, y }) => {
    for (let m = time - 60 * MIN; m <= time + 60 * MIN; m += 10 * MIN) if (up(m)) { const s = look(x, y, m); if (s !== null && s < d) { d = s; time = m; } }
    const moon = x === Body.Moon, w = where(sky, y, time), widths = d / .52, near = widths < 1.3 ? 'about one full moon\u2019s width' : `about ${Math.round(widths)} full moon widths`;
    const verdict = w.alt < 8 ? 'maybe' : d < (moon ? 1 : .8) ? 'go' : 'maybe';
    return ev(sky, { key: `${x}-${y}`, type: 'planet', body: y, time, ...w, verdict, rank: moon ? (d < 1 ? 50 : 35) : (d < .8 ? 80 : 60), title: moon ? `The Moon next to ${y}` : `${x} next to ${y}`,
      why: d < .3 ? 'They almost touch.' : `They are ${near} apart.${w.alt < 8 ? ' They are close to the horizon, so you need a clear view.' : ''}`,
      about: moon ? `The bright light beside the Moon is ${y}.` : 'Two planets that look close, although they are millions of miles apart.' });
  });
}

function sunReaches(lon, m) {                                 // when the Sun next reaches a J2000 ecliptic longitude
  const l = x => { const v = A.GeoVector(Body.Sun, T(x), true); return Math.atan2(v.y * Math.cos(23.4392911 * RAD) + v.z * Math.sin(23.4392911 * RAD), v.x) / RAD; };
  let x = m + ((lon - l(m) + 720) % 360) / .98565 * DAY; for (let i = 0; i < 6; i++) x += wrap180(lon - l(x)) / .98565 * DAY; return x;
}
export function meteorRate(sky, s, peak, m) {                  // meteors an hour for one person at a dark site
  if (sky.at(Body.Sun, m).alt > -12) return 0;
  const alt = sky.fixed(s.ra, s.dec, m).alt; if (alt <= 0) return 0;
  return s.zhr * 10 ** (-s.B * Math.abs(m - peak) / DAY * .98565) * Math.sin(alt * RAD) * s.r ** (faintest(sky, m) - 6.5);
}
function meteors(sky, a, b) {
  const out = [];
  for (const s of SHOWERS) for (let peak = sunReaches(s.sun, a - 3 * DAY); peak < b; peak = sunReaches(s.sun, peak + 200 * DAY)) {
    let top = 0, time = sky.nightOf(peak); const c = time;
    for (let n = -2; n <= 2; n++) for (let k = -36; k <= 36; k++) { const m = c + n * DAY + k * 15 * MIN, r = meteorRate(sky, s, peak, m); if (r > top) { top = r; time = m; } }
    const near = top < 5 ? 'fewer than 5' : `about ${top < 20 ? Math.round(top) : Math.round(top / 5) * 5}`, moon = sky.at(Body.Moon, time), lit = Math.round(A.Illumination(Body.Moon, T(time)).phase_fraction * 100), bright = moon.alt > 0 && lit > 35;
    const h = sky.fixed(s.ra, s.dec, time), verdict = top >= 30 ? 'go' : top >= 10 ? 'maybe' : top > .5 ? 'skip' : 'no';
    out.push({ ...ev(sky, { key: s.name.toLowerCase().replace(/ /g, '-'), type: 'meteor', time, alt: h.alt, dir: direction(h.az), verdict, rank: Math.min(90, 15 + top), title: `${s.name} meteor shower`, rate: top,
      why: `Expect ${near} an hour from a dark spot. ${bright ? `The Moon is ${lit}% lit and up, which hides the faint ones.` : 'Moonlight is not a problem at the best time.'}`,
      about: 'Meteors can appear anywhere, so lie back and take in as much sky as you can.',
      gear: 'Eyes and 20 minutes in the dark' }), radiant: [s.ra, s.dec] });
  }
  return out;
}

export function eventsFor(lat, lon, from, to) {
  const sky = makeSky(lat, lon), a = +from, b = +to;
  return [moons, lunarEclipses, solarEclipses, planetsAtBest, pairs, meteors].flatMap(f => f(sky, a, b))
    .filter(e => e.time >= a - 3 * 60 * MIN && e.time < b).sort((x, y) => x.time - y.time);
}

// The night of an event for the strip: the Sun, the Moon and the thing itself every 15 minutes, from 9 hours before to 9 after local midnight
export function nightCurve(sky, e) {
  const mid = e.day ? e.time : e.night, out = [];
  for (let k = -36; k <= 36; k++) { const m = mid + k * 15 * MIN; out.push({ m, sun: sky.at(Body.Sun, m).alt, moon: sky.at(Body.Moon, m).alt, it: (e.radiant ? sky.fixed(...e.radiant, m) : sky.at(e.body, m)).alt }); }
  return out;
}

// Lowest Kp that brings the aurora low on the northern horizon here: NOAA's table of the magnetic latitude reached by each Kp, and about 5 degrees of reach
export function auroraKp(lat, lon) {
  const p = [80.8 * RAD, -72.7 * RAD], la = lat * RAD, mag = Math.asin(Math.sin(la) * Math.sin(p[0]) + Math.cos(la) * Math.cos(p[0]) * Math.cos(lon * RAD - p[1])) / RAD;
  return (66.5 - 5 - mag) / 2.05;
}
