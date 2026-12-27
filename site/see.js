// What the eye can see: one answer for the whole site. How bright the sky is around a thing (night, moonlight, twilight), how much of its light the air
// takes, and from those the faintest thing that can be seen there. After Bradley Schaefer's program VISLIMIT, Sky & Telescope, May 1998, for visual light.
// Tested against an independent program and against recorded sightings of planets in twilight (tools/test-events.mjs)
import { Body, Illumination, MakeTime } from './vendor/astronomy.js';
import { clamp, ease } from './rank.js';

const RAD = Math.PI / 180, ten = Math.pow.bind(null, 10);
// the air of Schaefer's own example, clear and 1,000 meters up: magnitudes lost straight up to gas, to dust and to ozone. 0.23 in all; clear air at sea
// level takes about 0.3
const UP = 1000, GAS = (.1066 + .031 * .94 * .4 * Math.E) * Math.exp(-UP / 8200), DUST = .1 * Math.exp(-UP / 1500) * (1 - .32 / Math.log(.4)) ** 1.33, OZONE = .031, K = GAS + DUST + OZONE;
const mass = c => 1 / (c + .025 * Math.exp(-11 * c));
export function dimmed(alt) { const c = Math.sin(clamp(alt, 0, 90) * RAD), s2 = 1 - c * c; return GAS / (c + .0286 * Math.exp(-10.5 * c)) + DUST / (c + .0123 * Math.exp(-24.5 * c)) + OZONE / Math.sqrt(1 - s2 / (1 + 20 / 6378) ** 2); }
const apart = (a, b) => Math.acos(clamp(Math.sin(a.alt * RAD) * Math.sin(b.alt * RAD) + Math.cos(a.alt * RAD) * Math.cos(b.alt * RAD) * Math.cos((a.az - b.az) * RAD), -1, 1)) / RAD;
// light scattered by the air at an angle from the Moon or the Sun
const scatter = d => 6.2e7 / Math.max(d, .5) ** 2 + ten(6.15 - d / 40) + ten(5.36) * (1.06 + Math.cos(d * RAD) ** 2);
// the Moon's phase as Schaefer counts it: 0 full, 180 new. The same everywhere, so kept
const phases = new Map(); const phase = m => { let p = phases.get(m); if (p === undefined) { if (phases.size > 40000) phases.clear(); phases.set(m, p = Illumination(Body.Moon, MakeTime(new Date(m))).phase_angle); } return p; };
// the faintest magnitude (as it is above the air) that the eye can see at a spot of the sky: p, with its height and direction.
// site: how much brighter than a natural sky the city lights make it there; the place's own (lights.js) when it is known, else a dark sky
export const DARKSITE = 1, siteOf = sky => sky.glow ?? DARKSITE;
export function faintest(sky, m, p, site = siteOf(sky)) {
  const sun = sky.at(Body.Sun, m), moon = sky.at(Body.Moon, m), c = Math.sin(clamp(p.alt, 0, 90) * RAD), lost = 1 - ten(-.4 * K * mass(c));
  let sb = site * 1e-13 * (.4 + .6 / Math.sqrt(1 - .96 * (1 - c * c))) * (1 - lost);
  if (sun.alt > -20) {
    const d = apart(p, sun), dusk = ten(-.4 * (-26.74 + 11.05 + 32.5 - sun.alt - (90 - p.alt) / (360 * K))) * (100 / Math.max(d, 1)) * lost, thru = ten(-.4 * K * (sun.alt > 0 ? mass(Math.sin(sun.alt * RAD)) : 40)), day = ten(-.4 * (-26.74 + 11.05 + 43.27)) * lost * (scatter(d) * thru + 44e4 * (1 - thru)); sb += Math.min(dusk, day);
  }
  if (moon.alt > 0) { const a = phase(m), thru = ten(-.4 * K * mass(Math.sin(moon.alt * RAD))); sb += ten(-.4 * (-12.73 + .026 * a + 4e-9 * a ** 4 + 11.05 + 43.27)) * lost * (scatter(apart(p, moon)) * thru + 44e4 * (1 - thru)); }
  const n = sb / 1.11e-15, [c1, c2] = n > 1500 ? [ten(-8.35), ten(-5.9)] : [ten(-9.8), ten(-1.9)];
  return -16.57 - 2.5 * Math.log10(c1 * (1 + Math.sqrt(c2 * n)) ** 2) - dimmed(p.alt);
}

/* ---- how well a thing can be seen ---- */
export const ZENITH = { alt: 90, az: 0 }, DARK = -16.57 - 2.5 * Math.log10(ten(-9.8) * (1 + Math.sqrt(ten(-1.9) * 1e-13 * (1 - (1 - ten(-.4 * K))) / 1.11e-15)) ** 2) - dimmed(90);      // DARK: the faintest star straight up on a night without a Moon
// the faintest star in the darkest part of the sky, which says how dark the night is
export const darkness = (sky, m, site) => faintest(sky, m, ZENITH, site);
// a planet's brightness hardly changes within a day
const lights = new Map(); export function bright(body, m) { const d = Math.floor(m / 864e5), k = body + d; let v = lights.get(k); if (v === undefined) { if (lights.size > 20000) lights.clear(); lights.set(k, v = Illumination(body, MakeTime(new Date((d + .5) * 864e5))).mag); } return v; }
// how many magnitudes brighter it is than what can just be seen there: 0 is the very edge, for someone who knows where to look. The Moon always shows
export const spare = (sky, body, m, p = sky.at(body, m), site) => body === Body.Moon ? 9 : faintest(sky, m, p, site) - (p.mag ?? bright(body, m));
// EYE: enough for anyone to find it by eye. GLASS: binoculars still show it, which gain about 3 magnitudes in a sky that is not dark. LOW: lower than this in degrees nothing counts as in view
export const EYE = .5, GLASS = -2.5, LOW = 3;
export const howSeen = s => s >= 1.5 ? 'easy' : s >= EYE ? 'look' : s >= GLASS ? 'binoculars' : '', enough = how => how === 'binoculars' ? GLASS : EYE;
// how good that is, 0 to 1, without a step anywhere
export const well = s => ease(s, GLASS, 2.5);
