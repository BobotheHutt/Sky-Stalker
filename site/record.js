// The world's record of events: what happens and when, the same for everyone. tools/build-events.mjs writes it to data/events.json,
// and events.js works out from it what each event looks like from one place. No place, no wording and no opinion in here.
import * as A from './vendor/astronomy.js';

const { Body } = A, DAY = 864e5, RAD = Math.PI / 180, PLANETS = [Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter, Body.Saturn];
const T = m => A.MakeTime(new Date(m)), ms = t => t.date.getTime(), r = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n, minute = m => Math.round(m / 6e4) * 6e4;

// Peak as the Sun's ecliptic longitude (J2000), radiant, hourly rate under a perfect sky (ZHR), population index r, and how fast the
// rate falls away from the peak (B, per degree). All but B are from the International Meteor Organization's 2027 calendar, table 5.
export const SHOWERS = {
  Quadrantid: { sun: 283.15, ra: 230, dec: 49, zhr: 80, r: 2.1, B: 2.5 },
  Lyrid: { sun: 32.32, ra: 271, dec: 34, zhr: 18, r: 2.1, B: 0.22 },
  'Eta Aquariid': { sun: 45.5, ra: 338, dec: -1, zhr: 50, r: 2.4, B: 0.08 },
  'Southern Delta Aquariid': { sun: 128, ra: 340, dec: -16, zhr: 25, r: 2.5, B: 0.091 },
  Perseid: { sun: 140.0, ra: 48, dec: 58, zhr: 110, r: 2.2, B: 0.2 },
  Orionid: { sun: 208, ra: 95, dec: 16, zhr: 20, r: 2.5, B: 0.12 },
  Leonid: { sun: 235.27, ra: 152, dec: 22, zhr: 15, r: 2.5, B: 0.39 },
  Geminid: { sun: 262.2, ra: 112, dec: 33, zhr: 150, r: 2.6, B: 0.39 },
  Ursid: { sun: 270.7, ra: 217, dec: 76, zhr: 10, r: 2.8, B: 0.61 },
};
// where the middle of the Moon's shadow crosses the ground, every 4 minutes or as asked: the line through the Sun and the Moon, met with the Earth's surface
export function shadow(peak, step = 4) {
  const out = [], flat = 1 / .99664719, at = m => {
    const t = T(m), rot = A.Rotation_EQJ_EQD(t), v = b => { const p = A.RotateVector(rot, A.GeoVector(b, t, true)); return [p.x, p.y, p.z * flat].map(x => x * A.KM_PER_AU / 6378.137); }, s = v(Body.Sun), o = v(Body.Moon);
    let d = o.map((x, i) => x - s[i]); const n = Math.hypot(...d); d = d.map(x => x / n); const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], c = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1, q = b * b - c; if (q < 0) return null;
    const k = -b - Math.sqrt(q), g = o.map((x, i) => x + k * d[i]); return [r(Math.atan(g[2] * flat / Math.hypot(g[0], g[1])) / RAD), r(wrap180(Math.atan2(g[1], g[0]) / RAD - A.SiderealTime(t) * 15 + 720))];
  };
  for (let n = -240 / step; n <= 240 / step; n++) { const g = at(peak + n * step * 6e4); if (g) out.push(g); } return out;
}
const wrap180 = d => ((d + 540) % 360) - 180;
function sunReaches(lon, m) {                                 // when the Sun next reaches a J2000 ecliptic longitude
  const l = x => { const v = A.GeoVector(Body.Sun, T(x), true); return Math.atan2(v.y * Math.cos(23.4392911 * RAD) + v.z * Math.sin(23.4392911 * RAD), v.x) / RAD; };
  let x = m + ((lon - l(m) + 720) % 360) / .98565 * DAY; for (let i = 0; i < 6; i++) x += wrap180(lon - l(x)) / .98565 * DAY; return x;
}

export function record(a, b) {
  const out = [], add = (key, type, peak, o) => { peak = minute(peak); if (peak >= a && peak < b) out.push({ id: `${key}-${new Date(peak).toISOString().slice(0, 10)}`.toLowerCase().replace(/ /g, '-'), type, peak, ...o }); };

  for (let g = A.SearchGlobalSolarEclipse(T(a)); ms(g.peak) < b; g = A.NextGlobalSolarEclipse(g.peak)) {
    const o = { kind: g.kind };
    if (g.latitude !== undefined) {
      const l = A.SearchLocalSolarEclipse(T(ms(g.peak) - DAY / 2), new A.Observer(g.latitude, g.longitude, 0));
      Object.assign(o, { lat: r(g.latitude), lon: r(g.longitude), path: shadow(ms(g.peak)), secs: l.total_end ? Math.round((ms(l.total_end.time) - ms(l.total_begin.time)) / 1000) : 0 });
    }
    add('solar-eclipse', 'solar', ms(g.peak), o);
  }
  for (let e = A.SearchLunarEclipse(T(a)); ms(e.peak) < b; e = A.NextLunarEclipse(e.peak))
    add('lunar-eclipse', 'lunar', ms(e.peak), { kind: e.kind, cover: r(e.obscuration), half: [e.sd_penum, e.sd_partial, e.sd_total].map(x => r(x, 1)) });

  const full = []; for (let q = A.SearchMoonPhase(180, T(a - 100 * DAY), 40); ms(q) < b + 100 * DAY; q = A.SearchMoonPhase(180, T(ms(q) + 20 * DAY), 40)) full.push(ms(q));
  const turns = []; for (let y = new Date(a).getUTCFullYear() - 1; y <= new Date(b).getUTCFullYear() + 1; y++) { const s = A.Seasons(y); turns.push(...[s.mar_equinox, s.jun_solstice, s.sep_equinox, s.dec_solstice].map(ms)); }
  for (const f of full) {
    const i = turns.findIndex(t => t > f), season = full.filter(x => x >= turns[i - 1] && x < turns[i]);
    add('full-moon', 'moon', f, { km: Math.round(A.GeoVector(Body.Moon, T(f), true).Length() * A.KM_PER_AU), ...(season.length === 4 && season[2] === f && { blue: 1 }) });
  }

  const best = (body, peak, o) => add(body, 'planet', peak, { body, mag: r(A.Illumination(body, T(peak)).mag, 1), ...o });
  for (const body of PLANETS.slice(2)) for (let t = A.SearchRelativeLongitude(body, 0, T(a)); ms(t) < b; t = A.SearchRelativeLongitude(body, 0, T(ms(t) + 60 * DAY))) best(body, ms(t), {});
  for (const body of PLANETS.slice(0, 2)) for (let s = A.SearchMaxElongation(body, T(a)); ms(s.time) < b; s = A.SearchMaxElongation(body, T(ms(s.time) + 5 * DAY))) best(body, ms(s.time), { side: s.visibility });

  // two bright things close together, as seen from the middle of the Earth
  const list = [Body.Moon, ...PLANETS], H = 36e5 * 4, vec = m => Object.fromEntries([Body.Sun, ...list].map(x => [x, A.GeoVector(x, T(m), true)])), pairs = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) pairs.push({ x: list[i], y: list[j], d: [99, 99] });
  for (let m = a - 2 * H; m < b + H; m += H) {
    const v = vec(m);
    for (const p of pairs) {
      const d = A.AngleBetween(v[p.x], v[p.y]), [u, w] = p.d; p.d = [w, d];
      if (!(w < 6 && w <= u && w < d)) continue;
      let t = m - H, s = w; for (let k = H / 2; k > 6e4; k /= 2) for (const n of [t - k, t + k]) { const q = A.AngleBetween(A.GeoVector(p.x, T(n), true), A.GeoVector(p.y, T(n), true)); if (q < s) { s = q; t = n; } }
      const away = A.AngleBetween(A.GeoVector(p.y, T(t), true), A.GeoVector(Body.Sun, T(t), true));
      if (s < (p.x === Body.Moon ? 5 : 2) && away > 11) add(`${p.x}-${p.y}`, 'pair', t, { x: p.x, y: p.y, sep: r(s) });
    }
  }
  for (const [name, s] of Object.entries(SHOWERS)) for (let p = sunReaches(s.sun, a - DAY); p < b; p = sunReaches(s.sun, p + 200 * DAY)) add(`${name}s`, 'meteor', p, { name });
  return out.sort((p, q) => p.peak - q.peak);
}
