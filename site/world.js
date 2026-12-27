// Events seen from the whole Earth: when each is under way somewhere, how good the view is from everywhere, and an eclipse's path.
// The view from a point is the same calculation as on every other page (LOCAL in events.js), on a faster sky good enough to shade a map.
import { apophis, magnitude } from './apophis.js';
import { passes } from './station.js';
import { sight } from './launch.js';
import { watch } from './comet.js';
import * as A from './vendor/astronomy.js';
import { localizer, localEvent, makeSky, covered, LOCAL, WOW } from './events.js';
import { shadow } from './record.js';
import { clamp } from './rank.js';
import { yearOf, words, plain } from './names.js';

const { Body } = A, DAY = 864e5, HOUR = 36e5, MIN = 6e4, RAD = Math.PI / 180, RE = 6378.137, FLAT = .99664719, RSUN = 695700, RMOON = 1737.4;
const T = m => A.MakeTime(new Date(m)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);

// where a body is from the middle of the Earth, in km, in directions fixed to the ground: x to 0 N 0 E, y to 90 E, z to the north pole
const kept = new Map();
export function fixed(body, m) {
  const k = body + m, hit = kept.get(k); if (hit) return hit; const t = T(m), rock = body === 'Apophis' && (apophis(m) ?? [1e9, 0, 0]).map(x => x / A.KM_PER_AU), v = A.RotateVector(A.Rotation_EQJ_EQD(t), rock ? new A.Vector(...rock, t) : A.GeoVector(body, t, true)), g = A.SiderealTime(t) * 15 * RAD, c = Math.cos(g) * A.KM_PER_AU, s = Math.sin(g) * A.KM_PER_AU, out = [v.x * c + v.y * s, v.y * c - v.x * s, v.z * A.KM_PER_AU];
  if (kept.size > 150000) kept.clear(); kept.set(k, out); return out;
}
const upAt = (lat, lon) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
function ground(lat, lon) { const n = upAt(lat, lon), N = RE / Math.sqrt(1 - (1 - FLAT * FLAT) * n[2] * n[2]); return [N * n[0], N * n[1], N * FLAT * FLAT * n[2]]; }

function quickSky(lat, lon) {
  const n = upAt(lat, lon), p = ground(lat, lon), e = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0], north = [-n[2] * Math.cos(lon * RAD), -n[2] * Math.sin(lon * RAD), Math.cos(lat * RAD)], off = -lon / 360 * DAY;
  const look = (v, km) => { const alt = Math.asin(clamp(dot(v, n) / km, -1, 1)) / RAD; return { alt: alt + (alt > -2 ? A.Refraction('normal', alt) : 0), az: (Math.atan2(dot(v, e), dot(v, north)) / RAD + 360) % 360, km }; };
  const at = (b, m) => { const v = sub(fixed(b, m), p), o = look(v, len(v)); if (b === 'Apophis') o.mag = apophis(m) ? magnitude(v, sub(fixed(Body.Sun, m), p)) : 99; return o; };
  return { quick: true, lat, lon, at, fixed: (ra, dec, m) => { const h = ra * RAD - A.SiderealTime(T(m)) * 15 * RAD, c = Math.cos(dec * RAD); return look([c * Math.cos(h), c * Math.sin(h), Math.sin(dec * RAD)], 1); },
    nightOf: m => Math.round((m - off) / DAY) * DAY + off, sep: (a, b, m) => { const u = sub(fixed(a, m), p), v = sub(fixed(b, m), p); return Math.acos(clamp(dot(u, v) / len(u) / len(v), -1, 1)) / RAD; } };
}

/* ---- solar eclipses ---- */
// n is straight up there; the air lifts the Sun by about half a degree, so it is in view until it is that far below the horizon
function faces(p, S, M, n) { const u = sub(S, p), v = sub(M, p), a = len(u), b = len(v), x = [u[0] / a - v[0] / b, u[1] / a - v[1] / b, u[2] / a - v[2] / b]; return { s: Math.asin(RSUN / a), m: Math.asin(RMOON / b), d: 2 * Math.asin(len(x) / 2), high: dot(u, n) / a + .0099, up: dot(u, n) / a > -.0099 }; }
function eclipse(e) {
  const step = 4 * MIN, t0 = Math.round(e.peak / MIN) * MIN, all = []; for (let k = -54; k <= 54; k++) all.push([fixed(Body.Sun, t0 + k * step), fixed(Body.Moon, t0 + k * step)]);
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  // from one place: the most of the Sun covered while it is up; how far inside the path the place is (above 0: total or annular there, also when only at
  // sunrise or sunset); and, whether the Sun is up or not, the most of it covered (deep) and how high it is then (high, above 0: up)
  return (lat, lon) => {
    const p = ground(lat, lon), n = upAt(lat, lon); let best = 0, low = 9, at = 0, was = null, inner = -1; for (let k = 0; k < all.length; k++) { const f = faces(p, ...all[k], n); if (was && was.up !== f.up && Math.min(was.d, f.d) < .012) { let a = k - 1, b = k; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (on(m).up === was.up) a = m; else b = m; } const q = on(f.up ? b : a); best = Math.max(best, covered(q.s, q.m, q.d)); inner = Math.max(inner, Math.abs(q.m - q.s) - q.d); } was = f; if (f.d < low) { low = f.d; at = k; } if (f.up) best = Math.max(best, covered(f.s, f.m, f.d)); }
    if (low > .016) return { cover: best, inside: -1, deep: 0, high: 0 };      // the two never come near each other there
    function on(x) { const k = clamp(Math.floor(x), 0, all.length - 2), f = x - k; return faces(p, mix(all[k][0], all[k + 1][0], f), mix(all[k][1], all[k + 1][1], f), n); }
    let a = Math.max(0, at - 2), b = Math.min(all.length - 1, at + 2); for (let i = 0; i < 26; i++) { const u = a + (b - a) * .382, v = a + (b - a) * .618; if (on(u).d < on(v).d) b = v; else a = u; }
    const f = on((a + b) / 2); if (f.up) best = Math.max(best, covered(f.s, f.m, f.d)); return { cover: best, inside: Math.max(inner, f.up ? Math.abs(f.m - f.s) - f.d : -1), deep: covered(f.s, f.m, f.d), high: f.high };
  };
}
// the path as a band: from each point of its center line, out to both sides until the eclipse there is only partial. The shadow races at the ends of its
// path, so the points are taken by distance and not by time; and past the end of the center line the band goes on, to where the Sun rises or sets
function band(e) {
  if (!e.path) return null; const see = eclipse(e), wrap = d => ((d + 540) % 360) - 180, go = (lat, lon, az, km) => { const d = km / 6371, a = lat * RAD, s = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(az)); return [s / RAD, lon + Math.atan2(Math.sin(az) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(s)) / RAD]; };
  const apart = (a, b) => 111 * Math.hypot(a[0] - b[0], wrap(a[1] - b[1]) * Math.cos(a[0] * RAD)), toward = (a, b) => Math.atan2(wrap(b[1] - a[1]) * Math.cos(a[0] * RAD), b[0] - a[0]), fine = shadow(e.peak, .05), line = [fine[0]]; for (const p of fine) if (apart(p, line.at(-1)) > 70) line.push(p); if (apart(line.at(-1), fine.at(-1)) > 5) line.push(fine.at(-1));
  for (let i = 1; i < line.length; i++) line[i] = [line[i][0], line[i - 1][1] + wrap(line[i][1] - line[i - 1][1])];
  // how far one can go from a point in a direction and still be inside
  const reach = ([lat, lon], az, step, most) => { let lo = 0; while (lo < most && see(...go(lat, lon, az, lo + step)).inside > 0) lo += step; let hi = lo + step; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (see(...go(lat, lon, az, m)).inside > 0) lo = m; else hi = m; } return go(lat, lon, az, lo); };
  const way = line.map((_, i) => toward(line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)])), sides = [-1, 1].map(k => line.map((p, i) => reach(p, way[i] + k * Math.PI / 2, 80, 600))), cap = (p, az) => Array.from({ length: 35 }, (_, k) => reach(p, az + (k - 17) * 5 * RAD, 30, 2400));
  const flip = l => l.map(([lat, lon]) => [lon, lat]), [left, right] = sides; return { line: flip(line), left: flip(left), right: flip(right), ring: flip([...left, ...cap(line.at(-1), way.at(-1)), ...[...right].reverse(), ...cap(line[0], way[0] + Math.PI), left[0]]) };
}

/* ---- when an event is under way anywhere ---- */
export function span(e) {
  if (e.type === 'solar') {                                    // while the Moon's outer shadow touches the Earth
    const touches = m => { const S = fixed(Body.Sun, m), M = fixed(Body.Moon, m), d = sub(M, S), n = len(d), u = d.map(x => x / n), k = -dot(M, u), near = len([0, 1, 2].map(i => M[i] + k * u[i])); return near < 6371 + RMOON + (RSUN + RMOON) * k / n; };
    let a = e.peak, b = e.peak; while (touches(a - 2 * MIN)) a -= 2 * MIN; while (touches(b + 2 * MIN)) b += 2 * MIN; return [a, b];
  }
  if (e.type === 'lunar') { const h = (e.half[1] || e.half[0]) * MIN; return [e.peak - h, e.peak + h]; }
  if (e.type === 'asteroid') return [e.peak - 9 * HOUR, e.peak + 2 * HOUR];     // while it is bright enough for the eye
  const h = { meteor: 12, planet: 12, pair: 6, moon: 6 }[e.type] * HOUR; return [e.peak - h, e.peak + h];
}

// Every question the page asks, answered for one place. The record is one file a year, fetched when a question reaches that year.
const got = new Map(), json = url => { if (!got.has(url)) got.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); }).catch(e => { got.delete(url); throw e; })); return got.get(url); };
const whole = e => ({ ...e, peak: e.peak * MIN });
export function everything(place, files) {
  const local = localizer(place), views = new Map(), have = new Set(), year = m => new Date(m).getUTCFullYear(), [first, last] = files.years;
  // an event is in the file of the year in its id. A corrected date can put it just past the year's end, so a few days more are looked at
  const years = async list => { await Promise.all([...new Set(list)].filter(y => y >= first && y <= last && !have.has(y)).map(async y => { const l = await json(`${files.events}/${y}.json`); if (!have.has(y)) { have.add(y); local.add(l.map(whole)); } })); };
  const between = (a, b) => years(Array.from({ length: Math.max(0, Math.min(year(b + 9 * DAY), last) - Math.max(first, year(a - 9 * DAY)) + 1) }, (_, i) => Math.max(first, year(a - 9 * DAY)) + i)), named = ids => years(ids.map(yearOf).filter(Boolean));
  return {
    station: (path, now) => place ? passes(makeSky(place.lat, place.lon, place.glow), path, now) : null,
    comets: (list, now) => { const sky = place && makeSky(place.lat, place.lon, place.glow); return list.map(c => watch(sky, c, now)); },
    launches: list => { const sky = place && makeSky(place.lat, place.lon, place.glow); return sky ? list.map(l => sight(sky, l)) : null; },
    tonight: local.tonight, curve: local.curve,
    range: async (from, to) => { await between(from - 3 * DAY, to); return local.range(from, to); },
    nearby: async (from, to, soon, km) => { await between(from, to); return local.nearby(from, to, soon, km); },
    ids: async ids => { await named(ids); return local.ids(ids); }, look: async ids => { await named(ids); return local.look(ids); },
    // one event with all its detail; the next ones of its kind come from as many years as it takes, three at most
    page: async id => { const y = yearOf(id); await years([y]); if (!local.has(id)) return null; const e = local.get(id); for (let n = 1; n <= 3 && local.kin(e).filter(x => x.peak > e.peak).length < 5; n++) await years([y + n]); return local.page(id); },
    // the ids of the events whose words hold every word asked for, of some kinds and in a period, soonest first
    find: async (from, to, kinds, asked) => { const south = place ? place.lat < 0 : undefined; await between(from, to); return local.every().filter(e => kinds.includes(e.type) && e.peak > from && e.peak < to && asked.every(w => plain(words({ ...e, south }, country)).includes(w))).sort((a, b) => a.peak - b.peak).map(e => e.id); },
    // the events under way somewhere in a period, each as seen from the visitor's place if there is one
    during: async (from, to) => { await between(from - DAY, to + DAY); return local.every().filter(e => e.type !== 'season' && e.peak > from - DAY && e.peak < to + DAY).map(e => ({ e, s: span(e) })).filter(x => x.s[1] > from && x.s[0] < to).map(({ e, s }) => ({ ...local.ids([e.id])[0], span: s })).sort((a, b) => a.span[0] - b.span[0]); },
    big: async after => { for (let y = year(after); y <= last; y++) { await years([y]); const e = local.every().filter(e => e.peak > after && (WOW[e.kind] && e.type === 'solar' || e.type === 'lunar' && e.kind === 'total')).sort((a, b) => a.peak - b.peak)[0]; if (e) return { id: e.id, peak: e.peak }; } return null; },
    view: async id => { await named([id]); if (!views.has(id)) views.set(id, local.has(id) ? viewOf(local.get(id)) : null); return views.get(id); },
    // one spot on the Earth: an event there, or the most striking of several
    spot: async (lat, lon, ids) => { await named(ids); return spotOf(lat, lon, ids.map(local.get).filter(Boolean)); },
  };
}
const regions = new Intl.DisplayNames('en', { type: 'region' }), country = c => { try { return regions.of(c); } catch { return c; } };

// the view of one event from everywhere, 0 to 1 (for a solar eclipse, the part of the Sun covered), rows from the north, and the best point
export function viewOf(e) {
  const sun = e.type === 'solar', w = sun ? 240 : 36, h = sun ? 121 : 37, grid = new Float32Array(w * h), deep = sun && new Float32Array(w * h), high = sun && new Float32Array(w * h), see = sun && eclipse(e); let best = [0, 0, -1];
  if (e.type !== 'moon' && e.type !== 'season') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const lat = clamp(90 - y * 180 / (h - 1), -89.5, 89.5), lon = -180 + x * 360 / w, q = sun && see(lat, lon), v = sun ? q.cover : LOCAL[e.type](quickSky(lat, lon), e).wow; grid[y * w + x] = v; if (sun) { deep[y * w + x] = q.deep; high[y * w + x] = q.high; } if (v > best[2] + 1e-6) best = [lat, lon, v]; }
  return { w, h, grid, deep, high, best, band: sun ? band(e) : null };
}
function spotOf(lat, lon, events) {
  const sky = makeSky(lat, lon), e = events.map(e => ({ ...localEvent(sky, e) })).sort((a, b) => b.wow - a.wow)[0]; if (!e) return null;
  if (e.type === 'solar' && (e.seen === 'total' || e.seen === 'annular')) { const l = A.SearchLocalSolarEclipse(T(e.peak - DAY / 2), sky.obs); e.lasts = Math.round((l.total_end.time.date - l.total_begin.time.date) / 1000); } return e;
}
