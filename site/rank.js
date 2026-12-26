// The parts the page needs before the astronomy code has loaded: words for directions, the order of the front page and the aurora's reach.
const DAY = 864e5, RAD = Math.PI / 180;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const direction = az => DIRS[Math.round(az / 45) % 8];
export const height = alt => alt < 12 ? 'very low' : alt < 25 ? 'low' : alt < 50 ? 'about halfway up' : alt < 75 ? 'high' : 'nearly overhead';
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---- the order of the front page: how striking it is here, how rare that is, how soon, and the clouds once a forecast exists ---- */
export function rank(e, now, cloud = null) {
  const days = Math.max(0, e.time - now) / DAY, soon = (w, gap) => { const reach = 6 + 120 * w * w * Math.sqrt(1 + gap); return reach / (reach + days); }, gap = e.gap ?? 0;
  const home = e.wow * (1 + .22 * Math.log2(1 + gap)) * soon(e.wow, gap) * (cloud === null ? 1 : 1 - .75 * ease(cloud, 20, 100));
  const away = .4 * Math.max(0, e.most - e.wow) * (e.type === 'solar' ? 1 : .15) * soon(e.most, 5);    // worth traveling for: eclipses depend on where you stand far more than anything else
  return { score: Math.max(home, away), away: away > home };
}

// Lowest Kp that brings the aurora low on the horizon toward the nearer pole: the magnetic latitude reached by each Kp, and about 5 degrees of reach
export function auroraKp(lat, lon) {
  const p = [80.8 * RAD, -72.7 * RAD], la = lat * RAD, mag = Math.asin(Math.sin(la) * Math.sin(p[0]) + Math.cos(la) * Math.cos(p[0]) * Math.cos(lon * RAD - p[1])) / RAD;
  return (66.5 - 5 - Math.abs(mag)) / 2.05;
}
