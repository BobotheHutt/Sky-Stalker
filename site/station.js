// The space station: its path from NASA's file (pipeline/station.py), and when it can be seen from a place
import * as A from './vendor/astronomy.js';
import { UP, clamp, direction, ease } from './rank.js';

const MU = 398600.4418, R = 6378.137, J2 = 1.08263e-3, SEC = 1000;
// the pull of the Earth there, with its bulge, in km/s2
function pull([x, y, z]) { const r2 = x * x + y * y + z * z, r = Math.sqrt(r2), g = -MU / (r2 * r), b = 1.5 * J2 * R * R / r2, q = 5 * z * z / r2; return [g * x * (1 + b * (1 - q)), g * y * (1 + b * (1 - q)), g * z * (1 + b * (3 - q))]; }
// where it is at a moment, in km from the middle of the Earth, along the directions of the year 2000; null outside the file
export function track(d) {
  const raw = atob(d.state), v = new DataView(new ArrayBuffer(raw.length)); for (let i = 0; i < raw.length; i++) v.setUint8(i, raw.charCodeAt(i)); const n = raw.length / 12, rows = Array.from({ length: n }, (_, i) => { const s = [0, 1, 2, 3, 4, 5].map(k => v.getInt16(i * 12 + k * 2, true) * (k < 3 ? d.pos : d.vel)), p = s.slice(0, 3); return [p, s.slice(3), pull(p)]; }), h = d.step / SEC;
  const at = t => {                                            // a curve that meets position, speed and pull at both ends
    const u = (t - d.from) / d.step, i = Math.min(n - 2, Math.floor(u)); if (u < 0 || u > n - 1) return null; const x = u - i, x2 = x * x, x3 = x2 * x, x4 = x3 * x, x5 = x4 * x, [p, a, f] = rows[i], [q, b, g] = rows[i + 1];
    return [0, 1, 2].map(k => p[k] * (1 - 10 * x3 + 15 * x4 - 6 * x5) + q[k] * (10 * x3 - 15 * x4 + 6 * x5) + h * (a[k] * (x - 6 * x3 + 8 * x4 - 3 * x5) + b[k] * (-4 * x3 + 7 * x4 - 3 * x5)) + h * h * (f[k] * (x2 - 3 * x3 + 3 * x4 - x5) + g[k] * (x3 - 2 * x4 + x5)) / 2);
  };
  return { at, from: d.from, to: d.from + (n - 1) * d.step };
}
// Every time it can be seen from a place: 10 degrees up or more, lit by the Sun, in a dark enough sky, and at some point 20 degrees up or more
const LOW = 10, HIGH = 20, FINE = 5 * SEC, COARSE = 30 * SEC;
export function passes(sky, d, now) {
  const way = track(d), K = A.KM_PER_AU, out = []; let run = null;
  const look = t => { const p = way.at(t); if (!p) return null; const T = A.MakeTime(new Date(t)), o = A.ObserverVector(T, sky.obs, false), h = A.HorizonFromVector(A.RotateVector(A.Rotation_EQJ_HOR(T, sky.obs), new A.Vector(p[0] / K - o.x, p[1] / K - o.y, p[2] / K - o.z, T)), null); return { m: t, alt: h.lat, az: h.lon, p, T }; };
  // in sunlight: on the day side, or beside the shadow that the Earth throws behind it
  const lit = ({ p, T }) => { const s = A.GeoVector(A.Body.Sun, T, false), l = Math.hypot(s.x, s.y, s.z), along = (p[0] * s.x + p[1] * s.y + p[2] * s.z) / l; return along > 0 || Math.sqrt(p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - along * along) > R; };
  const close = () => {
    if (!run) return; const top = run.reduce((a, b) => b.alt > a.alt ? b : a), a = run[0], z = run.at(-1); if (top.alt >= HIGH && z.m - a.m >= 60 * SEC) out.push({ time: top.m, from: a.m, to: z.m, alt: top.alt, az: top.az, sun: sky.at(A.Body.Sun, top.m).alt, start: direction(a.az), end: direction(z.az), fades: z.alt > LOW + 3, night: sky.nightOf(top.m), wow: .08 + .17 * ease(top.alt, HIGH, 75), path: run.map(({ m, alt, az }) => ({ m, alt, az })) }); run = null;
  };
  for (let t = Math.max(way.from, now - 10 * 60 * SEC), step = COARSE; t < way.to; t += step) {
    const s = look(t); if (s.alt < LOW - 6) { close(); step = COARSE; continue; } if (step === COARSE) { step = FINE; t -= COARSE; continue; }
    if (s.alt >= LOW && sky.at(A.Body.Sun, t).alt <= UP.sun && lit(s)) (run ??= []).push(s); else close();
  }
  close(); return out;
}
// where it is on a pass at a moment, or at the pass's nearer end
export function along({ path }, t) { const i = path.findIndex(p => p.m >= t); if (i < 1) return path[i < 0 ? path.length - 1 : 0]; const a = path[i - 1], b = path[i], x = clamp((t - a.m) / (b.m - a.m), 0, 1), turn = ((b.az - a.az + 540) % 360) - 180; return { m: t, alt: a.alt + (b.alt - a.alt) * x, az: (a.az + turn * x + 360) % 360 }; }
