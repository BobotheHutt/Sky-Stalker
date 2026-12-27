// Rocket launches from a place: how far off, which way, and how likely one is to be seen. The list comes from Launch Library (worker/index.js)
import { Body } from './vendor/astronomy.js';
import { clamp, direction, ease } from './rank.js';

const RAD = Math.PI / 180, MIN = 6e4, EARTH = 6371;
// How far a climbing rocket has been seen, in km, by the height of the Sun where one stands. These are judgments from reports: from Florida's coast it is
// commonly seen 150 miles off at night, and hundreds of miles off near sunrise and sunset, when the sky is dark and the rocket is up in sunlight. By day, near by
const REACH = [[-20, 400], [-15, 500], [-12, 1000], [-5, 1000], [-2, 300], [2, 100]];
export function reach(sun) { const s = clamp(sun, -20, 2); let i = 1; while (REACH[i][0] < s) i++; const [a, b] = [REACH[i - 1], REACH[i]]; return a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]); }
// the height above the horizon of something so high over the ground so far away, both in km, on a round Earth
const above = (high, km) => Math.atan2(high - km * km / (2 * EARTH), km) / RAD;
// how high it is so many seconds after liftoff, near enough: about 100 km after three minutes. It also moves off along its course, which is not known here
const height = s => 100 * (s / 180) ** 2;
export function sight(sky, l) {
  const a = sky.lat * RAD, b = l.lat * RAD, d = (l.lon - sky.lon) * RAD, km = Math.max(1, EARTH * Math.acos(clamp(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d), -1, 1))), az = (Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD + 360) % 360;
  const top = l.t + 2.5 * MIN, sun = sky.at(Body.Sun, top).alt, far = reach(sun), p = (1 - ease(km, far * .35, far)) * ease(above(100, km), 0, 8), dusk = sun < -3 && sun > -14;
  const path = []; for (let s = 20; s <= 180; s += 5) { const alt = above(height(s), km); if (alt > .5) path.push({ m: l.t + s * 1000, alt: Math.min(80, alt), az }); }
  return { ...l, km, az, dir: direction(az), sun, dusk, p, here: p >= .12, alt: path.at(-1)?.alt ?? 0, top, night: sky.nightOf(top), wow: (dusk ? .32 : .25) * p, path: path.length > 1 ? path : null };
}
