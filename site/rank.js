// The parts the page needs before the astronomy code has loaded: words for directions, the order of the front page and the aurora's reach.
const DAY = 864e5, RAD = Math.PI / 180;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const direction = az => DIRS[Math.round(az / 45) % 8];
export const height = alt => alt < 12 ? 'very low' : alt < 25 ? 'low' : alt < 50 ? 'about halfway up' : alt < 75 ? 'high' : 'nearly overhead';
// "up" means this many degrees above the horizon with the Sun this far below it, at times on whole five minutes: every list of what is up uses these
export const UP = { alt: 8, sun: -6, step: 3e5, first: m => Math.ceil(m / 3e5) * 3e5 };
// how a meteor count is said, everywhere the same
export const count = n => n < 1.5 ? 'one meteor' : `${n < 20 ? Math.round(n) : Math.round(n / 5) * 5} meteors`;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---- the order of the front page ----
   Every event gets a score from the same five questions, each a degree from 0 to 1 (or a little over, for rarity):
     view      how striking it is, from here or from the best place within reach
     travel    how much of that is left after the trip there: the farther, the less, by how far the visitor is willing to go
     time      how much it matters today. A great, rare or distant event is news long before it happens; a small one only that week
     rarity    the wait until one as good returns to this place
     clouds    the chance of seeing it through them, from the forecast or what is usual here in that month (there: the usual of here)
   score = view x travel x time x rarity x clouds. Staying home and going there are scored apart, and the better one counts.
   What the visitor switched off scores nothing. Of several alike, the later ones count for less, so one kind cannot fill the page. */
export const REACH = { home: 60, near: 300, country: 1500, world: 8000 };                               // km at which about half the interest is left
export function rank(e, now, { seen = null, usual = null, reach = 'country' } = {}) {
  const days = Math.max(0, e.time - now) / DAY, gap = e.gap ?? (e.there ? 5 : 0);
  const part = (view, km, clouds) => {
    const travel = km ? .06 + .94 / (1 + (km / REACH[reach]) ** 2) : 1, lead = 5 + 55 * view ** 1.5 * Math.sqrt(1 + gap) + (km ? 60 * km / (km + 2000) : 0);
    const f = { view, travel, time: lead / (lead + days), rarity: 1 + .2 * Math.log2(1 + gap), clouds }; return { score: f.view * f.travel * f.time * f.rarity * f.clouds, f };
  };
  const sky = p => p === null ? 1 : .2 + .8 * p, home = part(e.wow, 0, sky(seen)), there = e.there ? part(e.there.wow, e.there.km, sky(usual)) : { score: 0 }, away = there.score > home.score;
  return { ...(away ? there : home), away };
}
export function order(events, now, { off = new Set(), chanceOf = () => null, usualOf = () => null, reach } = {}) {
  const seen = {}, like = e => e.type === 'pair' && e.x === 'Moon' ? 'moonpair' : e.type;
  return events.map(e => ({ e, ...rank(e, now, { seen: chanceOf(e), usual: usualOf(e), reach }), off: off.has(e.type) })).sort((a, b) => b.score - a.score)
    .map(x => { if (x.off) return x; const k = like(x.e), n = seen[k] = (seen[k] ?? 0) + 1; return { ...x, score: x.score / (1 + .35 * (n - 1)) }; }).sort((a, b) => b.score - a.score);
}

// Lowest Kp that brings the aurora low on the horizon toward the nearer pole: the magnetic latitude reached by each Kp, and about 5 degrees of reach
export function auroraKp(lat, lon) {
  const p = [80.8 * RAD, -72.7 * RAD], la = lat * RAD, mag = Math.asin(Math.sin(la) * Math.sin(p[0]) + Math.cos(la) * Math.cos(p[0]) * Math.cos(lon * RAD - p[1])) / RAD;
  return (66.5 - 5 - Math.abs(mag)) / 2.05;
}
// how likely the aurora is at a place, as a degree: half where the forecast Kp just meets the Kp needed
export const auroraChance = (kp, need) => 1 / (1 + Math.exp((need - kp) / .6));
export const chanceWord = p => p < .03 ? 'Very unlikely' : p < .2 ? 'Unlikely' : p < .5 ? 'Possible' : 'Likely';
// the aurora as an event: how striking it would be here (low on the horizon, then overhead in a storm that reaches farther), and how far toward the pole it is likely
export function auroraView(kp, need) {
  const view = n => .25 * auroraChance(kp, n) + .65 * auroraChance(kp, n + 2.4), km = (need - kp + .6) * 2.05 * 111;
  return { wow: view(need), ...(km > 100 && { there: { wow: view(kp - .6) * ease(kp, 3, 7), km } }) };      // a quiet night's aurora near the poles is not news elsewhere
}
