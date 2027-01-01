// The close-up of a world, in Sky view and in Planets and moons: each as it is at the chosen time, with its tilt, its sunlight, its rings and its moons, drawn
// by the graphics chip from a map of it. Four sizes, from what the eye sees to a view from close by, and for some of them other kinds of light: a map
// made that way. Zoomed in, sharper pieces of the map are loaded for what is in view. Loaded only when asked for. The pictures are made by
// tools/planets.py and tools/planet-tiles.py, the turning of the moons and Ceres worked out from JPL Horizons by tools/moon-spin.py.
import * as A from './vendor/astronomy.js';
const RAD = Math.PI / 180, AU = 149597870.7, LIGHT = 299.792458, EARTH = 6378, SUN = 695700, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), list = v => [v.x, v.y, v.z];
const NASA = 'NASA/JPL', WHOLE = { whole: true };
// r: kilometers to the equator; flat: how much shorter it is from pole to pole. cols: how many pieces the sharp map is wide, half as many high; zoom: how far
// in it goes
// of: the planet a moon goes around. spin: where its north pole points and how it turns, in degrees: right ascension, declination, the turn at noon on January 1, 2000, and per day
const ICY = (map, cols, of, r, spin, flat = 0) => ({ r, flat, of, spin, lights: { Normal: { map, small: true, cols, zoom: 8, say: `One of ${of}\u2019s moons. Its colors are stronger than the eye would see.`, by: `${NASA}-Caltech/Space Science Institute/Lunar and Planetary Institute` } } }), USGS = `${NASA}/USGS`, GREY = 'Its color was added from a photo.';
const BODIES = {
  Moon: { r: 1737.4, flat: 0, lights: { Normal: { map: 'moon', small: true, relief: 'moon-relief', cols: 16, zoom: 10, by: 'NASA Scientific Visualization Studio, LRO' } } },
  Mercury: { r: 2440.5, flat: 0, lights: { Normal: { map: 'mercury', small: true, cols: 16, zoom: 10, by: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington' }, 'Hidden colors': { map: 'mercury-color', small: true, cols: 10, zoom: 7, ...WHOLE, say: 'Its colors pushed far past what the eye can see, to tell one kind of rock from another.', by: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington' } } },
  Venus: { r: 6051.8, flat: 0, lights: { Normal: { color: [.94, .91, .875], by: '' }, Clouds: { map: 'venus-clouds', ...WHOLE, say: 'In ultraviolet, which brings out its clouds. Put together from pictures taken over five days in 2016, with the colors added.', by: 'Made from Akatsuki pictures by ISAS/JAXA, CC BY 4.0' }, Radar: { map: 'venus-radar', small: true, cols: 8, zoom: 6, ...WHOLE, say: 'The ground under the clouds, mapped by radar.', by: `${NASA}, Magellan` } } },
  Mars: { r: 3396.2, flat: .00589, lights: { Normal: { map: 'mars', small: true, cols: 16, zoom: 10, by: `${NASA}/USGS, Viking` }, 'Terrain height': { map: 'mars-height', small: true, cols: 12, zoom: 8, ...WHOLE, say: 'White and red are the highest ground, blue and purple the lowest.', by: `${NASA}/GSFC` } } },
  Jupiter: { r: 71492, flat: .06487, lights: { Normal: { map: 'jupiter', small: true, by: `${NASA}/Space Science Institute, Cassini` }, Infrared: { map: 'jupiter-infrared', small: true, ...WHOLE, say: 'In infrared light, just past what the eye can see. The colors are added to show its clouds better.', by: `${NASA}/Space Science Institute, Cassini. Map: Liming Li and others` }, Ultraviolet: { map: 'jupiter-uv', ...WHOLE, say: 'In ultraviolet, which shows a layer high above the clouds.', by: `${NASA}/Southwest Research Institute` } } },
  Saturn: { r: 60268, flat: .09796, ring: [74794 / 60268, 137035 / 60268], lights: { Normal: { map: 'saturn', by: `Solar System Scope, CC BY 4.0. Poles: Nestaeric, CC BY 4.0. Rings: ${NASA}/Space Science Institute` }, Infrared: { map: 'saturn-infrared', small: true, ...WHOLE, say: 'In infrared light, at the very edge of what the eye can see. The colors are added to show its clouds better.', by: `${NASA}/Space Science Institute, Cassini. Map: Liming Li and others` } } },
  Earth: { r: 6378.1, flat: .00335, lights: { Normal: { map: 'earth', small: true, cols: 8, zoom: 6, by: 'NASA Scientific Visualization Studio' } } },
  Ceres: { r: 482.1, flat: .075, spin: [291.012, 67.13, 171.444, 952.1532641], lights: { Normal: { map: 'ceres', small: true, cols: 6, zoom: 6, say: 'The largest object between Mars and Jupiter. The map is black and white.', by: `${NASA}-Caltech/UCLA/MPS/DLR/IDA, by way of USGS` } } },
  Io: { r: 1821.6, flat: 0, of: 'Jupiter', spin: [267.813, 64.486, 200.769, 203.4889535], lights: { Normal: { map: 'io', small: true, cols: 10, zoom: 7, say: 'One of Jupiter\u2019s moons. The dark spots are volcanoes.', by: USGS } } },
  Europa: { r: 1560.8, flat: 0, of: 'Jupiter', spin: [268.304, 64.718, 35.843, 101.3747281], lights: { Normal: { map: 'europa', small: true, cols: 10, zoom: 7, say: `One of Jupiter\u2019s moons, covered in ice. ${GREY}`, by: USGS } } },
  Ganymede: { r: 2631.2, flat: 0, of: 'Jupiter', spin: [267.688, 64.383, 44.577, 50.3176071], lights: { Normal: { map: 'ganymede', small: true, cols: 10, zoom: 7, say: 'One of Jupiter\u2019s moons, and the largest moon of all.', by: USGS } } },
  Callisto: { r: 2410.3, flat: 0, of: 'Jupiter', spin: [267.986, 64.769, 260.194, 21.5710712], lights: { Normal: { map: 'callisto', small: true, cols: 10, zoom: 7, say: `One of Jupiter\u2019s moons. ${GREY}`, by: USGS } } },
  Titan: { r: 2574.7, flat: 0, of: 'Saturn', spin: [39.938, 83.489, 186.08, 22.5769811], lights: { Normal: { color: [.76, .6, .3], say: 'Saturn\u2019s largest moon. Thick haze hides the ground.', by: '' }, Infrared: { map: 'titan', small: true, zoom: 4, ...WHOLE, say: 'In infrared light, which gets through the haze to the ground.', by: `${NASA}-Caltech/Space Science Institute, by way of USGS` } } },
  Rhea: ICY('rhea', 10, 'Saturn', 763.5, [41.215, 83.295, 234.59, 79.690031]), Iapetus: ICY('iapetus', 10, 'Saturn', 745.7, [319.143, 74.749, 354.418, 4.5378393], .045), Dione: ICY('dione', 10, 'Saturn', 561.4, [41.977, 83.471, 356.221, 131.5349433]),
  Tethys: ICY('tethys', 10, 'Saturn', 531, [44.034, 83.18, 11.2, 190.6975995]), Enceladus: ICY('enceladus', 10, 'Saturn', 252.1, [45.237, 83.01, 1.369, 262.7319468], .02), Mimas: ICY('mimas', 6, 'Saturn', 198.2, [51.204, 81.98, 208.198, 382.0011784], .05),
  Uranus: { r: 25559, flat: .0229, lights: { Normal: { color: [.64, .775, .79], say: 'It is this plain. A haze hides nearly everything below.', by: 'Color from a photo by Voyager 2, NASA/JPL-Caltech' } } },
  Neptune: { r: 24764, flat: .0171, lights: { Normal: { map: 'neptune', say: 'This pale blue is close to its real color. Its clouds come and go, so they won\u2019t match this map.', by: 'Map: Solar System Scope, CC BY 4.0' }, 'Strong blue': { map: 'neptune-strong', say: 'The deep blue it is known for. The pictures from 1989 were colored this strongly to bring out its clouds.', by: 'Solar System Scope, CC BY 4.0' } } },
  Triton: { r: 1352.6, flat: 0, of: 'Neptune', spin: [305.891, 21.012, 293.506, -61.2573154], lights: { Normal: { map: 'triton', small: true, cols: 10, zoom: 6, say: 'Neptune\u2019s largest moon. Only part of it has been seen up close. The rest is left plain.', by: USGS } } },
  Pluto: { r: 1188.3, flat: 0, lights: { Normal: { map: 'pluto', small: true, cols: 12, zoom: 8, say: 'The bottom has never been seen up close, so it is left plain.', by: 'NASA/Johns Hopkins APL/Southwest Research Institute, by way of USGS' } } },
  Charon: { r: 606, flat: 0, of: 'Pluto', spin: [132.931, -6.149, 122.589, 56.3625258], lights: { Normal: { map: 'charon', small: true, cols: 10, zoom: 6, say: 'Pluto\u2019s largest moon, in black and white. The bottom has never been seen up close, so it is left plain.', by: 'NASA/Johns Hopkins APL/Southwest Research Institute, by way of USGS' } } },
};
const MOONS = [['Io', 1821.6, [1, .9, .62]], ['Europa', 1560.8, [.95, .91, .84]], ['Ganymede', 2631.2, [.8, .76, .7]], ['Callisto', 2410.3, [.64, .6, .56]]], SIZES = ['By eye', 'Binoculars', 'Telescope', 'Up close'];
// Ceres around the Sun, from its orbit in 2030 by JPL Horizons: kilometers, in the J2000 frame
function ceres(time) { const e = .07941098, a = 413838916, [i, node, peri] = [10.58389, 80.17404, 72.29476].map(x => x * RAD), M = (194.3600757 + .2142126923 * (time.ut - 10957.5)) * RAD; let E = M; for (let k = 0; k < 8; k++) E = M + e * Math.sin(E); const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), c = Math.cos(peri), s = Math.sin(peri), u = x * c - y * s, v = x * s + y * c, p = [u * Math.cos(node) - v * Math.cos(i) * Math.sin(node), u * Math.sin(node) + v * Math.cos(i) * Math.cos(node), v * Math.sin(i)], t = 23.4392911 * RAD; return [p[0], p[1] * Math.cos(t) - p[2] * Math.sin(t), p[1] * Math.sin(t) + p[2] * Math.cos(t)]; }
export const canShow = name => name in BODIES && 'WebGL2RenderingContext' in globalThis;
export const bodyOf = s => Object.keys(BODIES).find(k => k.toLowerCase() === s?.toLowerCase());

const VERTEX = `#version 300 es
in vec2 at; out vec2 p; uniform vec2 size; uniform float lift; void main() { p = at * size - vec2(0., lift); gl_Position = vec4(at, 0., 1.); }`;
const PIXEL = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp usampler2D; in vec2 p; out vec4 color; uniform vec3 R, U, T, X, Y, N, S, tint, mp[4], mc[4], earth, axis; uniform vec2 rr, shade; uniform float flat_, px, whole, dim, ms[4]; uniform int kind, rings, relief, eclipse, cols; uniform sampler2D pic, ring, bump; uniform usampler2D where; uniform sampler2DArray bits;
const float PI = 3.14159265; vec3 sq(vec3 v) { return v + N * dot(v, N) * (1. / (1. - flat_) - 1.); }                            // the ball the flattened planet would be
vec2 hit(vec3 o, vec3 d) { vec3 a = sq(o), b = sq(d); float B = dot(a, b), K = dot(b, b), D = B * B - K * (dot(a, a) - 1.); return vec2(D < 0. ? -1e9 : (-B + sqrt(D)) / K, D); }
vec4 ringAt(vec3 q) { float x = (length(q) - rr.x) / (rr.y - rr.x); vec4 c = texture(ring, vec2(clamp(x, 0., 1.), .5)); float w = fwidth(x) + 1e-5; return c * vec4(1., 1., 1., smoothstep(-w, w, x) * (1. - smoothstep(1. - w, 1. + w, x))); }
// a map at a place on the ball, with no seam where it begins; from the sharp pieces that are there (part 1 of them is the relief)
vec4 mapAt(sampler2D m, vec3 n, int part) {
  float lon = atan(dot(n, Y), dot(n, X)) / (2. * PI), a = fract(lon + .5), b = fract(lon) + .5; bool left = fwidth(a) <= fwidth(b) + 1e-6; vec2 q = vec2(left ? a : b, .5 - asin(clamp(dot(n, N), -1., 1.)) / PI), dx = vec2(left ? dFdx(a) : dFdx(b), dFdx(q.y)), dy = vec2(left ? dFdy(a) : dFdy(b), dFdy(q.y)); vec4 c = textureGrad(m, q, dx, dy); if (cols == 0) return c;
  vec2 g = vec2(cols, cols / 2), k = vec2(fract(q.x), min(q.y, .99999)) * g; uint l = texelFetch(where, ivec2(k) + ivec2(0, part * cols / 2), 0).r; return l == 255u ? c : textureGrad(bits, vec3((fract(k) * 1008. + 8.) / 1024., l), dx * g * .984375, dy * g * .984375);
}
void main() {
  vec3 col = vec3(0.); vec3 o = p.x * R + p.y * U;
  vec3 a0 = sq(o), b0 = sq(T); float t0 = -dot(a0, b0) / dot(b0, b0), away = length(a0 + b0 * t0), edge = 1. - smoothstep(1. - px, 1. + px * .6, away), zp = -1e9; vec2 h = hit(o, T);
  float t = h.y > 0. ? h.x : t0; vec3 v = o + t * T, n = normalize(sq(sq(v))), c = kind == 1 ? tint : mapAt(pic, n, 0).rgb;
  if (relief == 1) { vec2 b = mapAt(bump, n, 1).xy * 2. - 1.; float up = sqrt(max(.04, 1. - dot(b, b))); vec3 e = normalize(cross(N, n) + 1e-6), m = cross(n, e); n = normalize(n * up + e * b.x + m * b.y); }
  if (edge > 0.) { zp = t; float mu0 = max(0., dot(n, S)), mu = max(0., dot(n, T)), l = pow(mu0, relief == 1 ? .6 : .85) * (relief == 1 ? 1. : .55 + .45 * sqrt(mu)) * 1.16;
    if (rings == 1) { float k = -dot(v, N) / dot(S, N); if (k > 0.) l *= 1. - .8 * ringAt(v + k * S).a; }
    vec3 lit = vec3(l);
    if (eclipse == 1) { vec3 q = earth + v; float along = dot(q, axis), off = length(q - along * axis), in_ = smoothstep(shade.y, shade.x, off); lit *= mix(vec3(1.), vec3(0.), in_ * in_); lit += in_ * in_ * in_ * vec3(.62, .2, .09) * mix(.6, 1.3, clamp(off / shade.x, 0., 1.)) * mu; }
    lit = mix(lit + dim, vec3(.62 + .38 * mu), whole); col = c * lit * edge; }
  if (rings == 1) { float k = -dot(o, N) / dot(T, N); vec3 q = o + k * T; vec4 g = ringAt(q); vec2 s = hit(q, S); float dark = s.x > 0. && s.y > 0. ? mix(.07, 1., whole) : 1., front = k > zp ? 1. : 1. - edge; bool same = dot(S, N) * dot(T, N) > 0.; col = mix(col, g.rgb * dark * (same ? 1.05 : mix(.25, 1., whole)), g.a * front); }
  for (int i = 0; i < 4; i++) if (ms[i] > 0. && !(mp[i].z < 0. && away < 1.)) { float q = length(p - mp[i].xy), e = 1. - smoothstep(ms[i] - px, ms[i] + px, q); col = mix(col, mc[i], e) + mc[i] * .3 * exp(-q * q / (ms[i] * ms[i] * 7.)) * (1. - e) * step(1., away); }
  color = vec4(col, 1.);
}`;

export class Closeup {
  // box: where to put it; t: the time; back: what its button does, and its words. In Sky view: the sky of the place and its stars, and a choice of sizes. In
  // Planets and moons: below, the others of its family
  constructor(box, name, { t, back, words, sky = null, stars = null, below = '' }) {
    Object.assign(this, { name, sky, stars, t, body: BODIES[name], light: 'Normal', size: 'Up close', pics: new Map(), yaw: 0, pitch: 0, zoom: 1 }); const d = this.el = document.createElement('div'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; d.id = 'near'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', `${name}, up close`);
    const group = (n, title, all, on) => `<fieldset><legend>${title}</legend>${all.map(k => `<label><input type="radio" name="${n}" value="${k}"${k === on ? ' checked' : ''}><span>${k}</span></label>`).join('')}</fieldset>`, lights = Object.keys(this.body.lights);
    d.innerHTML = `<canvas id="ball"></canvas><canvas id="dots" role="img"></canvas><div class="nearsay"><button class="btn main" id="nearBack">\u2190 ${words}</button><h2>${name === 'Moon' ? 'The Moon' : name}</h2><p role="status"></p><button id="face" hidden>Turn it back</button></div><div class="nearzoom"><button aria-label="Zoom in" id="nearer">+</button><button aria-label="Zoom out" id="farther">\u2212</button></div><div class="nearset">${lights.length > 1 ? group('nearLight', 'Kind of light', lights, 'Normal') : ''}${sky ? group('nearSize', 'Size', SIZES, 'Up close') : below}</div><small></small>`;
    box.append(d); this.ball = d.querySelector('#ball'); this.dots = d.querySelector('#dots'); d.querySelector('#nearBack').onclick = back; if (document.activeElement?.closest?.('#card, .worlds, .family')) d.querySelector('#nearBack').focus({ preventScroll: true }); d.querySelector('#face').onclick = () => this.spin(0, 0, true);
    d.onchange = ev => { if (ev.target.name === 'nearLight') this.light = ev.target.value; else { this.size = ev.target.value; this.yaw = this.pitch = 0; this.zoom = 1; this.fly(700); } this.zoom = Math.min(this.zoom, this.most()); this.words(); this.draw(); };
    this.calm = calm; d.querySelector('#nearer').onclick = () => this.closer(1.7, 300); d.querySelector('#farther').onclick = () => this.closer(1 / 1.7, 300); this.turned(); this.start(); new ResizeObserver(() => this.draw()).observe(d); this.half = calm ? null : 12 * RAD; this.words(); this.fly(1100); setTimeout(() => this.draw(), 50);
  }
  end() { cancelAnimationFrame(this.raf); this.over = true; this.el.parentElement?.classList.remove('deep'); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.el.remove(); }
  at(t) { this.t = t; this.words(); this.draw(); }
  // where everything is at this time: directions in the J2000 frame, lengths in the planet's own half width
  scene() {
    const { name, body, t } = this, time = A.MakeTime(new Date(t)), obs = this.sky?.obs, main = body.of ?? name, geo = list(A.GeoVector('Sun', time, true)).map(x => x * AU);
    let seen = name === 'Earth' ? null : name === 'Ceres' ? ceres(time).map((x, i) => x + geo[i]) : (obs ? list(A.Equator(main, time, obs, false, true).vec) : list(A.GeoVector(main, time, true))).map(x => x * AU), sun;
    if (seen) { const then = A.MakeTime(new Date(t - Math.hypot(...seen) / LIGHT)); sun = (name === 'Ceres' ? ceres(then) : list(A.HelioVector(main, then))).map(x => -x); } else { const k = 35 * RAD; sun = geo; seen = [geo[0] * Math.cos(k) - geo[1] * Math.sin(k), geo[0] * Math.sin(k) + geo[1] * Math.cos(k), 0].map(x => -x); }      // the Earth, from a little to one side of the Sun
    const km = name === 'Earth' ? 4e5 : Math.hypot(...seen), then = A.MakeTime(new Date(name === 'Earth' ? t : t - km / LIGHT)), ax = body.spin ? null : A.RotationAxis(name, then), N = unit(ax ? list(ax.north) : (([ra, de]) => [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)])(body.spin.map(x => x * RAD))), node = unit(cross([0, 0, 1], N)), w = (ax ? ax.spin : (body.spin[2] + body.spin[3] * then.ut) % 360) * RAD, M = cross(N, node), X = node.map((q, i) => q * Math.cos(w) + M[i] * Math.sin(w));
    const T0 = unit(seen.map(x => -x)), top = name === 'Moon' && obs ? list(A.RotateVector(A.Rotation_HOR_EQJ(time, obs), new A.Vector(0, 0, 1, time))) : [0, 0, 1], U0 = unit(top.map((x, i) => x - T0[i] * dot(top, T0))), R0 = cross(U0, T0), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), T1 = T0.map((x, i) => x * cy + R0[i] * sy), R = R0.map((x, i) => x * cy - T0[i] * sy), T = T1.map((x, i) => x * cp + U0[i] * sp), U = U0.map((x, i) => x * cp - T1[i] * sp), S = unit(sun);      // north is up, but the Moon hangs as it does over the place, as in Sky view; until it is turned by hand
    const moons = name !== 'Jupiter' ? [] : (J => MOONS.map(([n, r, c]) => { const m = J[n.toLowerCase()], q = [m.x, m.y, m.z].map(x => x * AU / body.r), k = dot(q, S); return { n, r: r / body.r, c, at: [dot(q, R), dot(q, U), dot(q, T)], dark: k < 0 && Math.hypot(...q.map((x, i) => x - S[i] * k)) < 1 }; }))(A.JupiterMoons(then));
    const o = { km, N, X, Y: cross(N, X), S, R, U, T, moons, lit: (1 + dot(S, T0)) / 2, mag: this.sky ? A.Illumination(name, time).mag : 0, tip: Math.asin(dot(N, T0)) / RAD, to: T0.map(x => -x), north: U0, east: R0 };
    if (name === 'Moon') { const g = list(A.GeoVector('Moon', time, true)).map(x => x * AU), s = list(A.GeoVector('Sun', time, true)).map(x => x * AU), d = Math.hypot(...s), axis = unit(s.map(x => -x)), along = dot(g, axis), air = EARTH * 1.015; o.eclipse = along > 0 && Math.hypot(...g.map((x, i) => x - axis[i] * along)) < 11500 && { earth: g.map(x => x / body.r), axis, shade: [air - along * (SUN - EARTH) / d, air + along * (SUN + EARTH) / d].map(x => x / body.r) }; }
    return o;
  }
  // half the width of the view for a size, as an angle
  wanted(size = this.size) {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, r = this.body.r / (this.km ??= this.scene().km), ring = this.body.ring ? 2.34 : 1.14, room = Math.max(150, h - this.low() - this.high() - 24), fit = Math.max(ring * r, 1.16 * r * w / room);
    return size === 'By eye' ? 20 * RAD : size === 'Binoculars' ? 3 * RAD : size === 'Telescope' ? Math.max(.17 * RAD, fit * 1.35) : fit / this.zoom;
  }
  // what is taken at the top, where the words need the whole width, and at the bottom
  high() { return this.el.clientWidth < 700 ? this.el.querySelector('.nearsay').offsetHeight + 14 : 40; }
  low() { const bar = this.el.parentElement?.querySelector('.skybar')?.offsetHeight ?? 6; this.el.style.setProperty('--bar', `${bar + 8}px`); return bar + (this.el.querySelector('.nearset').offsetHeight || 46) + 14; }
  most() { return this.body.lights[this.light].zoom ?? 3; }
  // closer by so many times, or farther; from the other sizes the first step is to Up close
  closer(k, ms = 0) {
    if (this.size !== 'Up close') { if (k > 1) { this.size = 'Up close'; this.el.querySelector('[value="Up close"]').checked = true; this.zoom = 1; this.hold = performance.now() + 900; this.words(); this.fly(700); } return; } if (performance.now() < this.hold) return;
    this.zoom = clamp(this.zoom * k, 1, this.most()); this.words(); if (ms) this.fly(ms); else { cancelAnimationFrame(this.raf); this.half = null; this.draw(); }
  }
  fly(ms) {
    if (this.calm) ms = 0; cancelAnimationFrame(this.raf); const a = this.half ?? this.shown, t0 = performance.now(), step = n => { const k = ms && a ? clamp((n - t0) / ms, 0, 1) : 1, e = k * k * (3 - 2 * k), b = this.wanted(); this.half = k < 1 ? a * (b / a) ** e : null; this.paint(); if (k < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  draw() { if (this.busy || this.over) return; this.busy = true; requestAnimationFrame(() => { this.busy = false; this.paint(); }); }
  spin(yaw, pitch) { this.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); this.pitch = clamp(pitch, -1.5, 1.5); this.words(); this.draw(); }
  turned() {
    const c = this.dots, on = new Map(); let gap = 0; const dots = () => this.el.clientWidth / 2 / (this.shown * this.km / this.body.r);      // the planet's half width on the screen
    c.onpointerdown = ev => { on.set(ev.pointerId, [ev.clientX, ev.clientY]); gap = 0; c.setPointerCapture(ev.pointerId); };
    c.onpointermove = ev => {
      const was = on.get(ev.pointerId); if (!was) return; const now = [ev.clientX, ev.clientY], x = now[0] - was[0], y = now[1] - was[1]; on.set(ev.pointerId, now);
      if (on.size === 2) { const [a, b] = [...on.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.closer(g / gap); gap = g; } else if (this.size === 'Up close') this.spin(this.yaw - x / dots(), this.pitch + y / dots());
    };
    c.onpointerup = c.onpointercancel = ev => { on.delete(ev.pointerId); gap = 0; }; c.addEventListener('wheel', ev => { ev.preventDefault(); this.closer(Math.exp(-clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -240, 240) * (ev.ctrlKey ? .01 : .0018))); }, { passive: false });
  }
  // turned by hand, its night side is lit too, so that nothing is missing; zoomed in, only once it has been turned a long way, to keep the real sunlight on what faces us
  litUp() { return clamp((Math.hypot(this.yaw, this.pitch) - clamp(this.zoom - 1, 0, 1)) / .5, 0, 1); }
  words() {
    const { name, size, light } = this, l = this.body.lights[light], s = this.scene(), lit = `${Math.round(s.lit * 100)}% lit`, moon = name === 'Moon', shadow = s.eclipse && Math.hypot(...s.eclipse.earth.map((x, i) => x - s.eclipse.axis[i] * dot(s.eclipse.earth, s.eclipse.axis))) < s.eclipse.shade[0] + 1;
    const plain = { Moon: shadow ? 'It is in the shadow of the Earth.' : `${lit}. This is the side that faces us.`, Mercury: `${lit}.`, Venus: `${lit}. Thick clouds hide the ground.`, Mars: 'This is the side facing us at this time.', Jupiter: 'Its clouds keep moving, so they won\u2019t match this map exactly.', Earth: 'Turned and lit as it is now. The clouds are from another day.', Saturn: Math.abs(s.tip) < 3 ? 'Its rings are nearly edge-on at this time.' : 'Its rings are tipped like this at this time.' }[name];
    const far = { 'By eye': moon ? 'This is how large it looks without any help.' : 'Without any help, it is a point of light.', Binoculars: moon ? 'This is how large it looks in binoculars.' : name === 'Jupiter' ? 'In binoculars it is still tiny, with its moons as dots beside it.' : 'In binoculars it is still tiny.', Telescope: 'About the size it has in a small telescope.' }[size];
    const away = this.yaw || this.pitch, text = [far ?? (l.say ? '' : this.litUp() ? 'The dark side is lit up here so you can see it.' : plain), l.say].filter(Boolean).join(' '); const p = this.el.querySelector('p'); if (p.textContent !== text) p.textContent = text; this.el.querySelector('#face').hidden = !away; this.el.querySelector('small').textContent = l.by; this.el.parentElement?.classList.toggle('deep', this.zoom > 1); this.el.querySelector('#nearer').disabled = size === 'Up close' && this.zoom >= this.most(); this.el.querySelector('#farther').disabled = size !== 'Up close' || this.zoom <= 1; this.dots.setAttribute('aria-label', `${moon ? 'The Moon' : name}. ${text}`); this.dots.style.cursor = size === 'Up close' ? 'grab' : '';
  }
  start() {
    const g = this.gl = this.ball.getContext('webgl2', { antialias: false, alpha: false }); if (!g) return; const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, PIXEL]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
    g.bindAttribLocation(p, 0, 'at'); g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.place = new Map(); this.u = k => { if (!this.place.has(k)) this.place.set(k, g.getUniformLocation(p, k)); return this.place.get(k); };
    ['pic', 'ring', 'bump', 'where', 'bits'].forEach((k, i) => g.uniform1i(this.u(k), i)); g.activeTexture(g.TEXTURE0);
  }
  pic(name, small) {
    const g = this.gl, file = small && Math.max(this.el.clientWidth, this.el.clientHeight) * (devicePixelRatio || 1) < 1900 ? `${name}-small` : name; let p = this.pics.get(name); if (p) return p; this.pics.set(name, p = {}); const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (this.over) return; const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); const e = g.getExtension('EXT_texture_filter_anisotropic'); if (e && !name.includes('ring')) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); p.ready = t; this.draw(); };
    im.onerror = () => { this.pics.delete(name); const s = this.el.querySelector('p'); s.textContent = 'The picture could not be loaded.'; }; im.src = `${FILES.planets}/${file}.webp`; return p;
  }
  // the sharp pieces of the map for what is in view, nearest to the middle first: kept in one stack, with a small map that says which piece is where in it
  pieces(s, l, half, tall, lift, ball) {
    if (!l.cols || this.size !== 'Up close' || ball * 2 < 1100) return false; const g = this.gl, parts = l.relief ? 2 : 1, room = this.el.clientWidth < 700 ? 20 : 36, rows = l.cols / 2;
    if (!this.stack) { const wrap = k => { g.texParameteri(k, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(k, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }; this.stack = { all: g.createTexture(), map: g.createTexture(), has: new Map(), free: Array.from({ length: room }, (_, i) => i) }; g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D_ARRAY, this.stack.all); g.texStorage3D(g.TEXTURE_2D_ARRAY, 8, g.RGBA8, 1024, 1024, room); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); wrap(g.TEXTURE_2D_ARRAY); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.stack.map); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST); wrap(g.TEXTURE_2D); g.activeTexture(g.TEXTURE0); }
    const { has, free, map } = this.stack, want = new Map(); for (let i = -12; i <= 12; i++) for (let j = -8; j <= 8; j++) { const x = i / 12 * half, y = j / 8 * tall - lift, q = x * x + y * y; if (q > .98) continue; const z = Math.sqrt(1 - q), v = s.T.map((t, k) => x * s.R[k] + y * s.U[k] + z * t), c = Math.floor((Math.atan2(dot(v, s.Y), dot(v, s.X)) / (2 * Math.PI) + .5) * l.cols) % l.cols, n = Math.floor((.5 - Math.asin(clamp(dot(v, s.N), -1, 1)) / Math.PI) * rows - 1e-9), id = `${n}-${c}`; want.set(id, Math.min(want.get(id) ?? 9, q)); }
    const now = [...want].sort((a, b) => a[1] - b[1]).slice(0, Math.floor(room / parts)).flatMap(([id]) => [l.map, l.relief].slice(0, parts).map(n => `${n}.${id}`)), use = new Set(now);
    if (this.half === null) for (const id of now) { if (has.has(id)) continue; if (!free.length) { const old = [...has].find(([k]) => !use.has(k)); if (!old) break; has.delete(old[0]); free.push(old[1].at); } const p = { at: free.pop() }; has.set(id, p); this.piece(id, p); }
    if (this.fresh) { this.fresh = false; g.activeTexture(g.TEXTURE4); g.generateMipmap(g.TEXTURE_2D_ARRAY); } const where = new Uint8Array(l.cols * rows * 2).fill(255);
    for (const [id, p] of has) { const [n, k] = id.split('.'), part = n === l.map ? 0 : n === l.relief ? 1 : -1; if (!p.ready || part < 0) continue; const [y, x] = k.split('-').map(Number); where[(y + part * rows) * l.cols + x] = p.at; }
    g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, map); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8UI, l.cols, rows * 2, 0, g.RED_INTEGER, g.UNSIGNED_BYTE, where); g.activeTexture(g.TEXTURE0); return true;
  }
  async piece(id, p) {
    const { has } = this.stack, mine = () => !this.over && has.get(id) === p; try { const a = await fetch(`${FILES.planets}/${id}.webp`); if (!a.ok) throw 0; const b = await createImageBitmap(await a.blob()); if (!mine()) return; const g = this.gl; g.activeTexture(g.TEXTURE4); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, p.at, 1024, 1024, 1, g.RGBA, g.UNSIGNED_BYTE, b); g.activeTexture(g.TEXTURE0); b.close(); p.ready = this.fresh = true; this.draw(); }
    catch { if (mine()) setTimeout(() => { if (mine()) { has.delete(id); this.stack.free.push(p.at); this.draw(); } }, 15000); }      // another try later
  }
  paint() {
    const { gl: g, u, body } = this, w = this.el.clientWidth, h = this.el.clientHeight; if (this.over || !w || !h) return; const s = this.scene(), l = body.lights[this.light], d = Math.min(2, Math.max(1.5, devicePixelRatio || 1)); this.km = s.km;
    this.shown = this.half ?? this.wanted(); const half = this.shown * s.km / body.r, tall = half * h / w, px = half * 2 / (w * d), lift = tall * (this.low() - this.high()) / h, ball = w / 2 / half;      // in the planet's own half widths; ball: how many dots on the screen it is
    for (const c of [this.ball, this.dots]) if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    if (g) {
      g.viewport(0, 0, this.ball.width, this.ball.height); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); const main = l.color ? { ready: true } : this.pic(l.map, l.small), ring = body.ring && this.pic('saturn-ring'), bump = l.relief && this.pic(l.relief, l.small);
      if (main.ready && (!ring || ring.ready) && ball > .8) {
        [[0, main], [1, ring], [2, bump]].forEach(([n, t]) => { if (t?.ready?.constructor?.name !== 'WebGLTexture') return; g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t.ready); }); g.activeTexture(g.TEXTURE0);
        for (const k of ['N', 'X', 'Y', 'S', 'R', 'U', 'T']) g.uniform3fv(u(k), s[k]); g.uniform2f(u('size'), half, tall); g.uniform1f(u('lift'), lift); g.uniform1f(u('px'), px); g.uniform1f(u('flat_'), body.flat); g.uniform1i(u('kind'), l.color ? 1 : 0); g.uniform3fv(u('tint'), l.color ?? [1, 1, 1]); g.uniform1f(u('whole'), l.whole ? 1 : this.litUp() * .62); g.uniform1f(u('dim'), this.name === 'Moon' ? .035 : .012); g.uniform1i(u('cols'), this.pieces(s, l, half, tall, lift, ball * d) ? l.cols : 0);
        g.uniform1i(u('rings'), ring ? 1 : 0); g.uniform2fv(u('rr'), body.ring ?? [0, 1]); g.uniform1i(u('relief'), bump?.ready ? 1 : 0); g.uniform1i(u('eclipse'), s.eclipse ? 1 : 0); if (s.eclipse) { g.uniform3fv(u('earth'), s.eclipse.earth); g.uniform3fv(u('axis'), s.eclipse.axis); g.uniform2fv(u('shade'), s.eclipse.shade); }
        const m = s.moons.map(x => x.dark ? 0 : Math.max(x.r, px * 2.6 * d / 1.5)); while (m.length < 4) m.push(0); g.uniform1fv(u('ms'), m); g.uniform3fv(u('mp'), [...s.moons.flatMap(x => x.at), ...Array(12).fill(0)].slice(0, 12)); g.uniform3fv(u('mc'), [...s.moons.flatMap(x => x.c), ...Array(12).fill(0)].slice(0, 12)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      }
    }
    // the stars around it, its own light where it is only a point, and the names of its moons
    const c = this.dots.getContext('2d'), mid = [w / 2, h / 2 - lift / tall * h / 2], deg = half * body.r / s.km; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); const glow = (x, y, r, a, k = '255,246,225') => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${k},${a})`); q.addColorStop(1, `rgba(${k},0)`); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (deg > .5 * RAD) for (const q of this.stars ?? []) { const k = dot(q.v, s.to); if (k < .8) continue; const x = mid[0] + dot(q.v, s.east) / k / deg * w / 2, y = mid[1] - dot(q.v, s.north) / k / deg * w / 2; if (x < 0 || y < 0 || x > w || y > h || Math.hypot(x - mid[0], y - mid[1]) < ball) continue; c.fillStyle = q.c; c.globalAlpha = clamp(1.1 - q.m * .13, .3, 1); c.beginPath(); c.arc(x, y, clamp(2.3 - q.m * .3, .6, 2.6), 0, 7); c.fill(); } c.globalAlpha = 1;
    if (ball < 9 && this.name !== 'Moon') { const k = clamp(1 - (ball - 4) / 5, 0, 1), r = clamp(3.4 - s.mag * .5, 2, 6); glow(...mid, r * 3.4, .5 * k); c.globalAlpha = k; c.fillStyle = { Mars: '#ffc9a2', Jupiter: '#fff3dc', Saturn: '#ffeecb' }[this.name] ?? '#fffdf4'; c.beginPath(); c.arc(...mid, Math.max(r * .8, ball), 0, 7); c.fill(); c.globalAlpha = 1; }
    if (ball < 60 && deg < 4 * RAD) { c.font = '600 14px system-ui, sans-serif'; c.textAlign = 'center'; for (const m of s.moons) { const x = mid[0] + m.at[0] * ball, y = mid[1] - m.at[1] * ball; if (m.dark || m.at[2] < 0 && Math.hypot(m.at[0], m.at[1]) < 1) continue; if (ball < .8 || deg > RAD) { c.fillStyle = '#fff3dc'; c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); } else if (ball > 12) { c.fillStyle = '#cdd8ee'; c.fillText(m.n, x, y + Math.max(m.r * ball, 4) + 18); } } }
  }
}
