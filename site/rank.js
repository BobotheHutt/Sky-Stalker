// The parts the page needs before the astronomy code has loaded: words for directions, the order of the front page and the aurora's reach.
const DAY = 864e5, RAD = Math.PI / 180;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const direction = az => DIRS[Math.round(az / 45) % 8];
// "up" means this many degrees above the horizon with the Sun this far below it, at times on whole five minutes: every list of what is up uses these
export const UP = { alt: 8, sun: -6, step: 3e5, first: m => Math.ceil(m / 3e5) * 3e5 };
// how a meteor count is said, everywhere the same
export const count = n => n < 1.5 ? 'one meteor' : `${n < 20 ? Math.round(n) : Math.round(n / 5) * 5} meteors`;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---- the front page ----
   big     the greatest events ahead, for the whole world: how striking where it is best, and less the longer it is off, as news is. The more
           striking, the longer ahead it is news: half as much at 45 days for what has a wow of .7, at 25 for .3.
           The space station is never one of them, since a flyover is only news at one place
   mine    what else can be seen from the place in the next four months: how striking from here, how soon, and the chance through the clouds.
           What can only be seen some way off (reach) is in it as far as the visitor would go. The page takes as many as fill its columns (told)
   rest    every other event but those, for the whole world: how striking, how soon, how rare. When a kind of event comes again it counts for less than half as
           much as the time before (again: how many times it is on the page already)
   Without a place there is no mine. */
export const greatness = (e, now) => e.w.wow / (1 + Math.max(0, e.peak - now) / DAY / (10 + 50 * e.w.wow));
export function pull(wow, days, gap, seen = null) { const lead = 5 + 55 * wow ** 1.5 * Math.sqrt(1 + gap); return wow * lead / (lead + Math.max(0, days)) * (1 + .2 * Math.log2(1 + gap)) * (seen === null ? 1 : .2 + .8 * seen); }
export function sections(events, now, { chanceOf = () => null } = {}) {
  const once = l => { const had = new Set(); return l.filter(e => !had.has(e.title) && had.add(e.title)); }, best = (l, f) => l.map(e => [f(e), e]).sort((a, b) => b[0] - a[0]).map(x => x[1]), days = e => (e.time - now) / DAY, byTime = (a, b) => a.time - b.time;
  const big = once(best(events.filter(e => e.type !== 'station'), e => greatness(e, now))).slice(0, 5), top = new Set(big.map(e => e.title));
  const near = best(once(events.filter(e => !top.has(e.title) && (e.reach || e.here && e.wow > .03 && days(e) < 120)).sort(byTime)), e => pull(e.reach ? e.w.wow : e.wow, days(e), e.w.gap, e.here ? chanceOf(e) : null));
  return { big, mine: near.slice(0, 10), rest: told => {
    const used = new Set([...big, ...told].map(e => e.id)), seen = new Map([...big, ...told].map(e => [e.title, 1])), l = events.filter(e => !used.has(e.id) && e.w.wow > .03).sort(byTime).map(e => { const again = seen.get(e.title) ?? 0; seen.set(e.title, again + 1); return { ...e, again }; });
    return best(l, e => pull(e.w.wow, days(e), e.w.gap) * .4 ** e.again);
  } };
}

// The Kp at which the aurora is as likely as not at a place, by its magnetic latitude (from the pole of a simple magnet, so a few degrees off in places).
// Near the poles: when the band of the aurora comes overhead. Farther off, where it is seen low toward the pole: NOAA's storm scale gives the lowest
// magnetic latitudes it has been seen from as 55 degrees at Kp 6, 50 at 7, 45 at 8 and 40 at 9; such a sighting is taken as one chance in five
const EDGE = .83, magnetic = (lat, lon) => { const p = [80.8 * RAD, -72.7 * RAD], la = lat * RAD; return Math.abs(Math.asin(Math.sin(la) * Math.sin(p[0]) + Math.cos(la) * Math.cos(p[0]) * Math.cos(lon * RAD - p[1])) / RAD); };
export const auroraKp = (lat, lon) => { const m = magnetic(lat, lon); return Math.min((66.5 - m) / 2.05, 6 + (55 - m) / 5 + EDGE); };
// how far toward the pole it becomes as likely as not, in km
export const auroraAway = (kp, lat, lon) => Math.max(0, Math.min(66.5 - 2.05 * kp, 55 - 5 * (kp - 6 - EDGE)) - magnetic(lat, lon)) * 111;
// how likely the aurora is at a place, as a degree: half where the forecast Kp just meets the Kp needed
export const auroraChance = (kp, need) => 1 / (1 + Math.exp((need - kp) / .6));
export const chanceWord = p => p < .03 ? 'Very unlikely' : p < .2 ? 'Unlikely' : p < .5 ? 'Possible' : 'Likely';
// how striking the aurora is at a place, low on the horizon and then overhead in a storm that reaches farther; and for the world, by the strength of the storm
export const auroraView = (kp, need) => .25 * auroraChance(kp, need) + .65 * auroraChance(kp, need + 2.4);
export const stormView = kp => .65 * ease(kp, 4, 9);
