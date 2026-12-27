// Comets from a place: the nights each can be looked for, and the best one. Which comets, and where they stand, comes from NASA (pipeline/comets.py). Its
// magnitudes run too faint for the great ones, so they only sort comets into two kinds, and no page shows them: EYES might be seen by eye, the rest need binoculars
import { Body } from './vendor/astronomy.js';
import { direction, ease } from './rank.js';
import { faintest, darkness, DARK, DARKSITE, LOW } from './see.js';

const DAY = 864e5, MIN = 6e4, EYES = 7.6;
export const kindOf = c => c.best <= EYES ? 'eyes' : 'binoculars';
// where it stands among the stars at a moment, and its magnitude by NASA's law; null outside its days
export function stand(c, m) { const u = (m - (c.from0 ?? c.from)) / DAY, i = Math.min(c.days.length - 2, Math.floor(u)); if (u < 0 || u > c.days.length - 1) return null; const x = u - i, a = c.days[i], b = c.days[i + 1], turn = ((b[0] - a[0] + 54000) % 36000) - 18000; return { ra: ((a[0] + turn * x + 36000) % 36000) / 100, dec: (a[1] + (b[1] - a[1]) * x) / 100, mag: (a[2] + (b[2] - a[2]) * x) / 100 }; }
const base = c => ({ id: c.id, name: c.name, kind: kindOf(c), peak: c.top });
// for one place: the best moment, weighing its brightness against low air and twilight; how much of its best is lost there (lost, in magnitudes); and from which night to which it is up in the dark and within a magnitude and a half of its best
export function watch(sky, c, now) {
  const nights = []; if (!sky) return { ...base(c), here: null, time: c.top };
  for (let d = 0; d < c.days.length; d++) {
    const mid = sky.nightOf(c.from + d * DAY); if (mid < now - DAY / 2) continue; let top = null;
    for (let k = -30; k <= 30; k++) { const m = mid + k * 20 * MIN, s = stand(c, m); const sun = s ? sky.at(Body.Sun, m).alt : 0; if (sun > -5) continue; const p = sky.fixed(s.ra, s.dec, m); if (p.alt < LOW) continue; const eff = s.mag + DARK - faintest(sky, m, p, DARKSITE); if (!top || eff < top.eff) top = { m, eff, sun, alt: p.alt, az: p.az, ra: s.ra, dec: s.dec }; }
    if (top) nights.push(top);
  }
  if (!nights.length) return { ...base(c), here: false, time: c.top }; const best = nights.reduce((a, b) => b.eff < a.eff ? b : a), good = nights.filter(n => n.eff < best.eff + 1.5), lost = best.eff - c.best, here = lost < 4.5, city = darkness(sky, best.m, DARKSITE) - darkness(sky, best.m), kind = kindOf(c) === 'eyes' && lost + city < 2.5 ? 'eyes' : 'binoculars';      // where it is dimmer, or in city lights, binoculars
  return { ...base(c), kind, here, time: best.m, alt: best.alt, az: best.az, dir: direction(best.az), sun: best.sun, night: sky.nightOf(best.m), first: good[0].m, last: good.at(-1).m, wow: here ? (kindOf(c) === 'eyes' ? .22 + .3 * ease(7.6 - c.best, 0, 5) : .1) * (1 - ease(lost, 1, 5)) : 0, from: c.from, days: c.days };
}
