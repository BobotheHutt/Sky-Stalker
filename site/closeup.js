// The close-up of a world, in Sky view and in Planets and moons: each as it is at the chosen time, with its tilt, its sunlight, its rings and its moons, drawn
// by the graphics chip from a map of it. Four sizes, from what the eye sees to a view from close by, and for some of them other kinds of light: a map
// made that way. Zoomed in, sharper pieces of the map are loaded for what is in view. Loaded only when asked for. The pictures are made by
// tools/planets.py and tools/planet-tiles.py, the turning of the moons and Ceres worked out from JPL Horizons by tools/moon-spin.py.
import * as A from './vendor/astronomy.js';
import { DATA, far } from './core.js';
import { FACTS } from './world-facts.js';
import { Tiles } from './tiles.js';
const RAD = Math.PI / 180, AU = 149597870.7, LIGHT = 299.792458, EARTH = 6378, SUN = 695700, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), list = v => [v.x, v.y, v.z];
const NASA = 'NASA/JPL';
// r: kilometers to the equator; flat: how much shorter it is from pole to pole. cols: how many pieces the sharp map is wide, half as many high; zoom: how far
// in it goes. tiles: a map at many levels instead (tiles.js), which goes in as far as there is more to see. always: lit all over, whatever the Sun does. live: a map of the Sun of today,
// made twice a day by pipeline/sun.py; glow: the light around it
// places: what one can fly to: east longitude, latitude, and how many kilometers wide the view is there, if the map is sharp enough; true: its name goes on the left, since another is on the right. The landing sites are from LROC (Coordinates of Human Features, 2016)
// of: the planet a moon goes around. spin: where its north pole points and how it turns, in degrees: right ascension, declination, the turn at noon on January 1, 2000, and per day
// how it is seen, in a few words, and what its colors mean: the colors from one end to the other, and a word for each end
const LOW = ['#461e82', '#2c3cc8', '#2896e1', '#32c88c', '#6ed23c', '#f0e146', '#f09632', '#cd4b32', '#be8c82', '#fafafa'], HEIGHT = { colors: LOW, ends: ['Lowest', 'Highest'] }, SHADES = { colors: ['#000', '#fff'], ends: ['Darker', 'Brighter'] }, glows = (...c) => ({ colors: ['#000', ...c], ends: ['Fainter', 'Brighter'] });
const LASER = 'Laser altimetry.', STEREO = 'Stereo photogrammetry.', GRAY = ' Gray: no data.', VISIBLE = 'Spacecraft image mosaic.', PLAIN = ' Areas never imaged are left blank.';
const ICY = (map, cols, of, r, spin, flat = 0, more = {}) => ({ r, flat, of, spin, lights: { Normal: { map, small: true, cols, zoom: 8, say: 'Cassini image mosaic, near-ultraviolet to near-infrared. Enhanced color.', by: `${NASA}-Caltech/Space Science Institute/Lunar and Planetary Institute` }, ...more } }), USGS = `${NASA}/USGS`, GREY = 'Grayscale mosaic, colorized from a photo.';
const BODIES = {
  Sun: { r: 695700, flat: 0, lights: {
    Normal: { live: 'normal', glow: [1, .74, .36], zoom: 5, say: 'Photosphere with sunspots, continuum at 617 nm. False color.' }, Chromosphere: { live: 'red', glow: [.9, .16, .04], zoom: 5, say: 'Extreme ultraviolet, 304 \u00c5. False color.', scale: glows('#960000', '#ff7828', '#ffe6b4') },
    'Corona (171 \u00c5)': { live: 'gold', glow: [.85, .62, .1], zoom: 5, say: 'Extreme ultraviolet, showing coronal loops. False color.', scale: glows('#825a00', '#ffc840', '#fff8dc') }, 'Corona (193 \u00c5)': { live: 'bronze', glow: [.75, .5, .3], zoom: 5, say: 'Extreme ultraviolet. The dark areas are coronal holes. False color.', scale: glows('#784014', '#dca064', '#fff5e6') },
    Magnetogram: { live: 'magnetic', zoom: 5, say: 'Magnetic field along the line of sight.', scale: { colors: ['#000', '#808080', '#fff'], ends: ['South polarity', 'North polarity'] } } } },
  Moon: { r: 1737.4, flat: 0, places: { Tycho: [-11.36, -43.31, 200], Copernicus: [-20.1, 9.65, 200], 'Mare Orientale': [-94, -19.5, 1000], 'Apollo 11': [23.47314, .67416, .42], 'Apollo 12': [-23.4219, -3.0128, .42, true], 'Apollo 14': [-17.47194, -3.64589, .42], 'Apollo 15': [3.6333, 26.13239, .42, true], 'Apollo 16': [15.5011, -8.9734, .42], 'Apollo 17': [30.7723, 20.1911, .42] }, lights: { Normal: { tiles: 'maps/moon/1', mark: '', say: 'Measured color. Relief from laser altimetry, exaggerated from afar.', by: 'NASA/GSFC/Intuitive Machines, NASA/USGS, NASA Scientific Visualization Studio' }, 'Terrain height': { map: 'moon-height', small: true, cols: 12, zoom: 8, say: LASER, scale: HEIGHT, by: 'NASA Scientific Visualization Studio, LRO' }, Gravity: { map: 'moon-gravity', small: true, zoom: 4, say: 'Gravity anomalies, from the GRAIL spacecraft.', scale: { colors: ['#1e2878', '#2878aa', '#50b414', '#f0e600', '#ff0000'], ends: ['Weaker', 'Stronger'] }, by: 'NASA Scientific Visualization Studio, GRAIL' } } },
  Mercury: { r: 2440.5, flat: 0, lights: { Normal: { map: 'mercury', small: true, cols: 16, zoom: 10, by: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington' }, 'Enhanced color': { map: 'mercury-color', small: true, cols: 10, zoom: 7, say: 'Shows differences in the composition of the rock.', by: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington' }, 'Terrain height': { map: 'mercury-height', small: true, cols: 12, zoom: 8, say: STEREO, scale: HEIGHT, by: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington/USGS' } } },
  Venus: { r: 6051.8, flat: 0, lights: { Normal: { color: [.94, .91, .875], say: 'The cloud tops are nearly featureless.', by: '' }, Clouds: { map: 'venus-clouds', say: 'Cloud tops in ultraviolet, 365 nm. Mosaic of images from May 13 to 18, 2016. False color.', scale: { colors: ['#966846', '#c49870', '#e0c4a4', '#f0e4d2', '#faf8f4'], ends: ['Darker', 'Brighter'] }, by: 'Made from Akatsuki pictures by ISAS/JAXA, CC BY 4.0' }, Radar: { map: 'venus-radar', small: true, cols: 8, zoom: 6, say: 'Synthetic aperture radar, through the clouds.', scale: { colors: ['#2a1204', '#a45510', '#ffdc96'], ends: ['Smooth', 'Rough'] }, by: `${NASA}, Magellan` }, 'Terrain height': { map: 'venus-height', small: true, cols: 6, zoom: 5, say: `Radar altimetry.${GRAY}`, scale: HEIGHT, by: 'NASA/JPL/USGS, Magellan' } } },
  Mars: { r: 3396.2, flat: .00589, places: { 'Olympus Mons': [-133.5, 18.6, 700], 'Valles Marineris': [-70, -11, 900], 'Jezero crater': [77.65, 18.42, 90], 'Gale crater': [137.8, -5.35, 260], 'Victoria crater': [-5.5, -2.05, 5] }, lights: { Normal: { tiles: 'maps/mars-test/3', mark: '?2', say: 'Measured color. Relief from laser altimetry, exaggerated.', by: 'NASA/JPL/MSSS/The Murray Lab, by way of CDS (<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>). Heights: MOLA, NASA/USGS. Color: McCord and Westphal 1971 (<a href="https://doi.org/10.5281/zenodo.17470005">CC BY 4.0</a>)' }, 'Terrain height': { map: 'mars-height', small: true, cols: 12, zoom: 8, say: LASER, scale: HEIGHT, by: `${NASA}/GSFC` } } },
  Jupiter: { r: 71492, flat: .06487, lights: { Normal: { say: 'Cassini image mosaic, December 2000. The clouds are not current.', map: 'jupiter', small: true, by: `${NASA}/Space Science Institute, Cassini` }, Infrared: { map: 'jupiter-infrared', small: true, say: 'Near-infrared, 889 nm methane band. False color.', scale: { colors: ['#28060e', '#781612', '#c44618', '#f6a03c', '#ffeebe'], ends: ['Darker', 'Brighter'] }, by: `${NASA}/Space Science Institute, Cassini. Map: Liming Li and others` }, Ultraviolet: { map: 'jupiter-uv', say: 'Stratosphere in ultraviolet.', scale: SHADES, by: `${NASA}/Southwest Research Institute` } } },
  Saturn: { r: 60268, flat: .09796, ring: [74794 / 60268, 137035 / 60268], lights: { Normal: { map: 'saturn', by: `Solar System Scope, CC BY 4.0. Poles: Nestaeric, CC BY 4.0. Rings: ${NASA}/Space Science Institute` }, Infrared: { map: 'saturn-infrared', small: true, say: 'Near-infrared, 727 nm methane band. False color.', scale: { colors: ['#1c1842', '#284e82', '#46969e', '#c4c48a', '#ffe8be'], ends: ['Darker', 'Brighter'] }, by: `${NASA}/Space Science Institute, Cassini. Map: Liming Li and others` } } },
  Earth: { r: 6378.1, flat: .00335, lights: { Normal: { say: 'Satellite image mosaic. The clouds are not current.', map: 'earth', small: true, cols: 8, zoom: 6, by: 'NASA Scientific Visualization Studio' }, 'City lights': { map: 'earth-night', small: true, cols: 6, zoom: 5, always: true, say: 'Night lights, 2016 composite.', by: 'NASA Earth Observatory' } } },
  Ceres: { r: 482.1, flat: .075, spin: [291.012, 67.13, 171.444, 952.1532641], lights: { Normal: { map: 'ceres', small: true, cols: 6, zoom: 6, say: 'Spacecraft image mosaic, grayscale.', by: `${NASA}-Caltech/UCLA/MPS/DLR/IDA, by way of USGS` }, 'Terrain height': { map: 'ceres-height', small: true, cols: 8, zoom: 6, say: STEREO, scale: HEIGHT, by: 'NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, by way of USGS' } } },
  Io: { r: 1821.6, flat: 0, of: 'Jupiter', spin: [267.813, 64.486, 200.769, 203.4889535], lights: { Normal: { map: 'io', small: true, cols: 10, zoom: 7, say: VISIBLE, by: USGS } } },
  Europa: { r: 1560.8, flat: 0, of: 'Jupiter', spin: [268.304, 64.718, 35.843, 101.3747281], lights: { Normal: { map: 'europa', small: true, cols: 10, zoom: 7, say: GREY, by: USGS } } },
  Ganymede: { r: 2631.2, flat: 0, of: 'Jupiter', spin: [267.688, 64.383, 44.577, 50.3176071], lights: { Normal: { map: 'ganymede', small: true, cols: 10, zoom: 7, say: VISIBLE, by: USGS } } },
  Callisto: { r: 2410.3, flat: 0, of: 'Jupiter', spin: [267.986, 64.769, 260.194, 21.5710712], lights: { Normal: { map: 'callisto', small: true, cols: 10, zoom: 7, say: GREY, by: USGS } } },
  Titan: { r: 2574.7, flat: 0, of: 'Saturn', spin: [39.938, 83.489, 186.08, 22.5769811], lights: { Normal: { color: [.76, .6, .3], say: 'Haze hides the surface.', by: '' }, Infrared: { map: 'titan', small: true, zoom: 4, say: 'Surface in near-infrared, 938 nm, through the haze.', scale: SHADES, by: `${NASA}-Caltech/Space Science Institute, by way of USGS` } } },
  Rhea: ICY('rhea', 10, 'Saturn', 763.5, [41.215, 83.295, 234.59, 79.690031]), Iapetus: ICY('iapetus', 10, 'Saturn', 745.7, [319.143, 74.749, 354.418, 4.5378393], .045), Dione: ICY('dione', 10, 'Saturn', 561.4, [41.977, 83.471, 356.221, 131.5349433]),
  Tethys: ICY('tethys', 10, 'Saturn', 531, [44.034, 83.18, 11.2, 190.6975995]), Enceladus: ICY('enceladus', 10, 'Saturn', 252.1, [45.237, 83.01, 1.369, 262.7319468], .02, { Infrared: { map: 'enceladus-infrared', small: true, cols: 8, zoom: 6, say: 'Near-infrared, 1.65 to 3.1 \u03bcm. False color.', scale: { colors: ['#28c8c8', '#64a0a0', '#ff1e1e'], ends: ['Older ice', 'Fresh crystalline ice'] }, by: 'NASA/JPL-Caltech/University of Arizona/LPG/CNRS/University of Nantes/Space Science Institute' } }), Mimas: ICY('mimas', 6, 'Saturn', 198.2, [51.204, 81.98, 208.198, 382.0011784], .05),
  Uranus: { r: 25559, flat: .0229, lights: { Normal: { color: [.64, .775, .79], say: 'Nearly featureless.', by: 'Color from a photo by Voyager 2, NASA/JPL-Caltech' } } },
  Neptune: { r: 24764, flat: .0171, lights: { Normal: { map: 'neptune', say: 'Close to true color. The clouds are not current.', by: 'Map: Solar System Scope, CC BY 4.0' }, 'Enhanced color': { map: 'neptune-strong', say: 'As the Voyager 2 images of 1989 were published.', by: 'Solar System Scope, CC BY 4.0' } } },
  Triton: { r: 1352.6, flat: 0, of: 'Neptune', spin: [305.891, 21.012, 293.506, -61.2573154], lights: { Normal: { map: 'triton', small: true, cols: 10, zoom: 6, say: `${VISIBLE}${PLAIN}`, by: USGS } } },
  Pluto: { r: 1188.3, flat: 0, lights: { Normal: { map: 'pluto', small: true, cols: 12, zoom: 8, say: `${VISIBLE}${PLAIN}`, by: 'NASA/Johns Hopkins APL/Southwest Research Institute, by way of USGS' }, 'Terrain height': { map: 'pluto-height', small: true, cols: 10, zoom: 7, say: `${STEREO}${GRAY}`, scale: HEIGHT, by: 'NASA/Johns Hopkins APL/Southwest Research Institute/USGS' } } },
  Charon: { r: 606, flat: 0, of: 'Pluto', spin: [132.931, -6.149, 122.589, 56.3625258], lights: { Normal: { map: 'charon', small: true, cols: 10, zoom: 6, say: `Spacecraft image mosaic, grayscale.${PLAIN}`, by: 'NASA/Johns Hopkins APL/Southwest Research Institute, by way of USGS' }, 'Terrain height': { map: 'charon-height', small: true, cols: 8, zoom: 6, say: `${STEREO}${GRAY}`, scale: HEIGHT, by: 'NASA/Johns Hopkins APL/Southwest Research Institute/USGS' } } },
};
const MOONS = [['Io', 1821.6, [1, .9, .62]], ['Europa', 1560.8, [.95, .91, .84]], ['Ganymede', 2631.2, [.8, .76, .7]], ['Callisto', 2410.3, [.64, .6, .56]]];
// Ceres around the Sun, from its orbit in 2030 by JPL Horizons: kilometers, in the J2000 frame
function ceres(time) { const e = .07941098, a = 413838916, [i, node, peri] = [10.58389, 80.17404, 72.29476].map(x => x * RAD), M = (194.3600757 + .2142126923 * (time.ut - 10957.5)) * RAD; let E = M; for (let k = 0; k < 8; k++) E = M + e * Math.sin(E); const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), c = Math.cos(peri), s = Math.sin(peri), u = x * c - y * s, v = x * s + y * c, p = [u * Math.cos(node) - v * Math.cos(i) * Math.sin(node), u * Math.sin(node) + v * Math.cos(i) * Math.cos(node), v * Math.sin(i)], t = 23.4392911 * RAD; return [p[0], p[1] * Math.cos(t) - p[2] * Math.sin(t), p[1] * Math.sin(t) + p[2] * Math.cos(t)]; }
export const canShow = name => name in BODIES && 'WebGL2RenderingContext' in globalThis;
export const bodyOf = s => Object.keys(BODIES).find(k => k.toLowerCase() === s?.toLowerCase());

const VERTEX = `#version 300 es
in vec2 at; out vec2 p; uniform vec2 size; uniform float lift; void main() { p = at * size - vec2(0., lift); gl_Position = vec4(at, 0., 1.); }`;
const PIXEL = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp usampler2D; in vec2 p; out vec4 color; uniform vec3 R, U, T, X, Y, N, S, tint, mp[4], mc[4], earth, axis; uniform vec2 rr, shade; uniform float flat_, px, whole, dim, ms[4]; uniform vec3 glow; uniform int kind, rings, relief, eclipse, cols; uniform sampler2D pic, ring, bump; uniform usampler2D where; uniform sampler2DArray bits;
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
  vec3 ball = n; if (relief == 1) { vec2 b = mapAt(bump, n, 1).xy * 2. - 1.; float up = sqrt(max(.04, 1. - dot(b, b))); vec3 e = normalize(cross(N, n) + 1e-6), m = cross(n, e); n = normalize(n * up + e * b.x + m * b.y); }
  if (edge > 0.) { zp = t; float mu0 = max(0., dot(n, S)), mu = max(0., dot(ball, T)), l = pow(mu0, relief == 1 ? .6 : .85) * (relief == 1 ? 1. : .55 + .45 * sqrt(mu)) * 1.16;
    if (rings == 1) { float k = -dot(v, N) / dot(S, N); if (k > 0.) l *= 1. - .8 * ringAt(v + k * S).a; }
    vec3 lit = vec3(l), side = normalize(T + .8 * (U - R)); float even = .63 + .4 * mu; if (relief == 1) even *= clamp(1. + 1.1 * (dot(n, side) - dot(ball, side)), .35, 1.5);      // lit all over: the light comes from us, a little from the upper left where there is relief
    if (eclipse == 1) { vec3 q = earth + v; float along = dot(q, axis), off = length(q - along * axis), in_ = smoothstep(shade.y, shade.x, off); lit *= mix(vec3(1.), vec3(0.), in_ * in_); lit += in_ * in_ * in_ * vec3(.62, .2, .09) * mix(.6, 1.3, clamp(off / shade.x, 0., 1.)) * mu; }
    lit = mix(lit + dim, vec3(even), whole); col = c * lit * edge; }
  if (glow.r > 0.) col += glow * (1. - edge) * (.5 * exp(-(away - 1.) * 16.) + .22 * exp(-(away - 1.) * 4.5));
  if (rings == 1) { float k = -dot(o, N) / dot(T, N); vec3 q = o + k * T; vec4 g = ringAt(q); vec2 s = hit(q, S); float dark = s.x > 0. && s.y > 0. ? mix(.07, 1., whole) : 1., front = k > zp ? 1. : 1. - edge; bool same = dot(S, N) * dot(T, N) > 0.; col = mix(col, g.rgb * dark * (same ? 1.05 : mix(.25, 1., whole)), g.a * front); }
  for (int i = 0; i < 4; i++) if (ms[i] > 0. && !(mp[i].z < 0. && away < 1.)) { float q = length(p - mp[i].xy), e = 1. - smoothstep(ms[i] - px, ms[i] + px, q); col = mix(col, mc[i], e) + mc[i] * .3 * exp(-q * q / (ms[i] * ms[i] * 7.)) * (1. - e) * step(1., away); }
  color = vec4(col, 1.);
}`;

// a world as it is at a time: where it stands, how it is turned and lit, and the drawing of it
class Ball {
  constructor(name, t, dark) { Object.assign(this, { name, t, dark, body: BODIES[name], light: 'Normal', pics: new Map(), yaw: 0, pitch: 0, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }); }
  begin(box, el) { box.append(el); this.el = el; this.ball = el.querySelector('.ball'); this.dots = el.querySelector('.dots'); this.start(); new ResizeObserver(() => this.draw()).observe(el); }
  end() { cancelAnimationFrame(this.raf); this.over = true; this.tiles?.end(); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.el.remove(); }
  words() {}
  mark() {}
  // what is taken at the top and at the bottom, in dots
  high() { return 0; }
  low() { return 0; }
  // where everything is at this time: directions in the J2000 frame, lengths in the planet's own half width
  scene() {
    const { name, body, t } = this, time = A.MakeTime(new Date(t)), obs = this.sky?.obs, main = body.of ?? name, geo = list(A.GeoVector('Sun', time, true)).map(x => x * AU);
    let seen = name === 'Earth' ? null : name === 'Sun' ? geo : name === 'Ceres' ? ceres(time).map((x, i) => x + geo[i]) : (obs ? list(A.Equator(main, time, obs, false, true).vec) : list(A.GeoVector(main, time, true))).map(x => x * AU), sun;
    if (seen) { const then = A.MakeTime(new Date(t - Math.hypot(...seen) / LIGHT)); sun = name === 'Sun' ? geo.map(x => -x) : (name === 'Ceres' ? ceres(then) : list(A.HelioVector(main, then))).map(x => -x); } else { const k = 35 * RAD; sun = geo; seen = [geo[0] * Math.cos(k) - geo[1] * Math.sin(k), geo[0] * Math.sin(k) + geo[1] * Math.cos(k), 0].map(x => -x); }      // the Earth, from a little to one side of the Sun
    const km = name === 'Earth' ? 4e5 : Math.hypot(...seen), then = A.MakeTime(new Date(name === 'Earth' ? t : t - km / LIGHT)), ax = body.spin ? null : A.RotationAxis(name, then), N = unit(ax ? list(ax.north) : (([ra, de]) => [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)])(body.spin.map(x => x * RAD))), node = unit(cross([0, 0, 1], N)), w = (ax ? ax.spin : (body.spin[2] + body.spin[3] * then.ut) % 360) * RAD, M = cross(N, node), X = node.map((q, i) => q * Math.cos(w) + M[i] * Math.sin(w));
    const T0 = unit(seen.map(x => -x)), top = name === 'Moon' && obs ? list(A.RotateVector(A.Rotation_HOR_EQJ(time, obs), new A.Vector(0, 0, 1, time))) : [0, 0, 1], U0 = unit(top.map((x, i) => x - T0[i] * dot(top, T0))), R0 = cross(U0, T0), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), T1 = T0.map((x, i) => x * cy + R0[i] * sy), R = R0.map((x, i) => x * cy - T0[i] * sy), T = T1.map((x, i) => x * cp + U0[i] * sp), U = U0.map((x, i) => x * cp - T1[i] * sp), S = unit(sun);      // north is up, but the Moon hangs as it does over the place, as in Sky view; until it is turned by hand
    const moons = name !== 'Jupiter' ? [] : (J => MOONS.map(([n, r, c]) => { const m = J[n.toLowerCase()], q = [m.x, m.y, m.z].map(x => x * AU / body.r), k = dot(q, S); return { n, r: r / body.r, c, at: [dot(q, R), dot(q, U), dot(q, T)], dark: k < 0 && Math.hypot(...q.map((x, i) => x - S[i] * k)) < 1 }; }))(A.JupiterMoons(then));
    const o = { km, N, X, Y: cross(N, X), S, R, U, T, moons, lit: (1 + dot(S, T0)) / 2, mag: this.sky ? A.Illumination(name, time).mag : 0, tip: Math.asin(dot(N, T0)) / RAD, to: T0.map(x => -x), north: U0, east: R0 };
    if (name === 'Moon') { const g = list(A.GeoVector('Moon', time, true)).map(x => x * AU), s = list(A.GeoVector('Sun', time, true)).map(x => x * AU), d = Math.hypot(...s), axis = unit(s.map(x => -x)), along = dot(g, axis), air = EARTH * 1.015; o.eclipse = along > 0 && Math.hypot(...g.map((x, i) => x - axis[i] * along)) < 11500 && { earth: g.map(x => x / body.r), axis, shade: [air - along * (SUN - EARTH) / d, air + along * (SUN + EARTH) / d].map(x => x / body.r) }; }
    return o;
  }
  // half the width of the view that holds all of it, as an angle
  whole() { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, r = this.body.r / (this.km ??= this.scene().km), ring = this.body.ring ? 2.34 : 1.14, room = Math.max(150, h - this.low() - this.high() - 24); return Math.max(ring * r, 1.16 * r * w / room); }
  fly(ms) {
    if (this.calm) ms = 0; cancelAnimationFrame(this.raf); const a = this.half ?? this.shown, t0 = performance.now(), step = n => { const k = ms && a ? clamp((n - t0) / ms, 0, 1) : 1, e = k * k * (3 - 2 * k), b = this.wanted(); this.half = k < 1 ? a * (b / a) ** e : null; this.paint(); if (k < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  draw() { if (this.busy || this.over) return; this.busy = true; requestAnimationFrame(() => { this.busy = false; this.paint(); }); }
  start() {
    const g = this.gl = this.ball.getContext('webgl2', { antialias: false, alpha: false }); if (!g) return; const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, PIXEL]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
    g.bindAttribLocation(p, 0, 'at'); g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.place = new Map(); this.u = k => { if (!this.place.has(k)) this.place.set(k, g.getUniformLocation(p, k)); return this.place.get(k); };
    ['pic', 'ring', 'bump', 'where', 'bits'].forEach((k, i) => g.uniform1i(this.u(k), i)); g.activeTexture(g.TEXTURE0);
  }
  pic(name, small, from = FILES.planets) {
    const g = this.gl, file = small && Math.max(this.el.clientWidth, this.el.clientHeight) * (devicePixelRatio || 1) < 1900 ? `${name}-small` : name; let p = this.pics.get(name); if (p) return p; this.pics.set(name, p = {}); const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (this.over) return; const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); const e = g.getExtension('EXT_texture_filter_anisotropic'); if (e && !name.includes('ring')) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); p.ready = t; if (this.lost === name) { this.lost = null; this.words(); } this.draw(); };
    im.onerror = () => { this.pics.delete(name); this.lost = name; if (!this.over) this.words(); }; im.crossOrigin = 'anonymous'; im.src = `${from}/${file}.webp`; return p;
  }
  // the world drawn by tiles.js, on a canvas of its own under the others, where its light has such a map
  ground(s, l, half, lift, ball) {
    const on = !!l.tiles && ball > .8; if (on && !this.tiles) { const c = document.createElement('canvas'); this.el.prepend(c); this.tiles = new Tiles(c, `${DATA}/${l.tiles}`, { flat: this.body.flat, mark: l.mark, onDraw: () => { if (this.lost === l.tiles) { this.lost = null; this.words(); } }, lost: () => { this.lost = l.tiles; this.words(); } }); }
    if (!this.tiles) return; this.tiles.canvas.hidden = !on; if (!on) return; const at = v => [dot(v, s.X), dot(v, s.Y), dot(v, s.N)], us = v => [dot(v, s.R), dot(v, s.U), dot(v, s.T)]; this.tiles.show({ E: at(s.R), N: at(s.U), T: at(s.T), S: at(s.S), half, lift, whole: !this.dark, dim: this.name === 'Moon' ? .035 : .012, eclipse: s.eclipse && { earth: us(s.eclipse.earth), axis: us(s.eclipse.axis), shade: s.eclipse.shade }, moved: this.zoom > 1 || !!(this.yaw || this.pitch), goal: this.goal && { E: at(this.goal.R), N: at(this.goal.U), T: at(this.goal.T), half: this.goal.half, lift: lift * this.goal.half / half } });
  }
  // the sharp pieces of the map for what is in view, nearest to the middle first: kept in one stack, with a small map that says which piece is where in it
  pieces(s, l, half, tall, lift, ball) {
    if (!l.cols || ball * 2 < 1100) return false; const g = this.gl, parts = l.relief ? 2 : 1, room = this.el.clientWidth < 700 ? 20 : 36, rows = l.cols / 2;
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
      g.viewport(0, 0, this.ball.width, this.ball.height); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); const main = l.color ? { ready: true } : l.tiles ? {} : !l.live ? this.pic(l.map, l.small) : this.maps?.[l.live] ? this.pic(this.maps[l.live].file, true, `${DATA}/live/sun`) : {}, ring = body.ring && this.pic('saturn-ring'), bump = l.relief && this.pic(l.relief, l.small);
      if (main.ready && (!ring || ring.ready) && ball > .8) {
        [[0, main], [1, ring], [2, bump]].forEach(([n, t]) => { if (t?.ready?.constructor?.name !== 'WebGLTexture') return; g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t.ready); }); g.activeTexture(g.TEXTURE0);
        for (const k of ['N', 'X', 'Y', 'S', 'R', 'U', 'T']) g.uniform3fv(u(k), s[k]); g.uniform2f(u('size'), half, tall); g.uniform1f(u('lift'), lift); g.uniform1f(u('px'), px); g.uniform1f(u('flat_'), body.flat); g.uniform1i(u('kind'), l.color ? 1 : 0); g.uniform3fv(u('tint'), l.color ?? [1, 1, 1]); g.uniform1f(u('whole'), this.dark && !l.always ? 0 : 1); g.uniform3fv(u('glow'), l.glow ?? [0, 0, 0]); g.uniform1f(u('dim'), this.name === 'Moon' ? .035 : .012); g.uniform1i(u('cols'), this.pieces(s, l, half, tall, lift, ball * d) ? l.cols : 0);
        g.uniform1i(u('rings'), ring ? 1 : 0); g.uniform2fv(u('rr'), body.ring ?? [0, 1]); g.uniform1i(u('relief'), bump?.ready ? 1 : 0); g.uniform1i(u('eclipse'), s.eclipse ? 1 : 0); if (s.eclipse) { g.uniform3fv(u('earth'), s.eclipse.earth); g.uniform3fv(u('axis'), s.eclipse.axis); g.uniform2fv(u('shade'), s.eclipse.shade); }
        const m = s.moons.map(x => x.dark ? 0 : Math.max(x.r, px * 2.6 * d / 1.5)); while (m.length < 4) m.push(0); g.uniform1fv(u('ms'), m); g.uniform3fv(u('mp'), [...s.moons.flatMap(x => x.at), ...Array(12).fill(0)].slice(0, 12)); g.uniform3fv(u('mc'), [...s.moons.flatMap(x => x.c), ...Array(12).fill(0)].slice(0, 12)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      }
    }
    this.ground(s, l, half, lift, ball); this.mark(s, ball);
    // the stars around it, its own light where it is only a point, and the names of its moons
    const c = this.dots.getContext('2d'), mid = [w / 2, h / 2 - lift / tall * h / 2], deg = half * body.r / s.km; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); const glow = (x, y, r, a, k = '255,246,225') => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${k},${a})`); q.addColorStop(1, `rgba(${k},0)`); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (deg > .5 * RAD) for (const q of this.stars ?? []) { const k = dot(q.v, s.to); if (k < .8) continue; const x = mid[0] + dot(q.v, s.east) / k / deg * w / 2, y = mid[1] - dot(q.v, s.north) / k / deg * w / 2; if (x < 0 || y < 0 || x > w || y > h || Math.hypot(x - mid[0], y - mid[1]) < ball) continue; c.fillStyle = q.c; c.globalAlpha = clamp(1.1 - q.m * .13, .3, 1); c.beginPath(); c.arc(x, y, clamp(2.3 - q.m * .3, .6, 2.6), 0, 7); c.fill(); } c.globalAlpha = 1;
    if (ball < 9 && this.name !== 'Moon') { const k = clamp(1 - (ball - 4) / 5, 0, 1), r = clamp(3.4 - s.mag * .5, 2, 6); glow(...mid, r * 3.4, .5 * k); c.globalAlpha = k; c.fillStyle = { Mars: '#ffc9a2', Jupiter: '#fff3dc', Saturn: '#ffeecb' }[this.name] ?? '#fffdf4'; c.beginPath(); c.arc(...mid, Math.max(r * .8, ball), 0, 7); c.fill(); c.globalAlpha = 1; }
    if (ball < 60 && deg < 4 * RAD) { c.font = '600 14px system-ui, sans-serif'; c.textAlign = 'center'; for (const m of s.moons) { const x = mid[0] + m.at[0] * ball, y = mid[1] - m.at[1] * ball; if (m.dark || m.at[2] < 0 && Math.hypot(m.at[0], m.at[1]) < 1) continue; if (ball < .8 || deg > RAD) { c.fillStyle = '#fff3dc'; c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); } else if (ball > 24) { c.fillStyle = '#cdd8ee'; c.fillText(m.n, x, y + Math.max(m.r * ball, 4) + 18); } } }
  }
}
// how it looks from the ground, small, in the box of Sky view: by eye and through glass, turned as it hangs over the place
export class Glass extends Ball {
  constructor(box, name, { t, sky, stars, size }) { super(name, t, true); Object.assign(this, { sky, stars, size }); const d = document.createElement('div'); d.className = 'glass'; d.innerHTML = '<canvas class="ball"></canvas><canvas class="dots" role="img"></canvas>'; this.begin(box, d); this.dots.setAttribute('aria-label', `${name}, as it looks: ${size}`); this.draw(); }
  show(size) { this.size = size; this.fly(700); }
  at(t) { this.t = t; this.draw(); }
  high() { return -12; }
  low() { return -12; }
  wanted() { return this.size === 'By eye' ? 20 * RAD : this.size === 'Binoculars' ? 3 * RAD : Math.max(.065 * RAD, this.whole() * 1.35); }
  say() { const moon = this.name === 'Moon'; return { 'By eye': moon ? 'This is how large it looks without any help.' : 'Without any help, it is a point of light.', Binoculars: moon ? 'This is how large it looks in binoculars.' : this.name === 'Jupiter' ? 'In binoculars it is still tiny, with its moons as dots beside it.' : 'In binoculars it is still tiny.', Telescope: 'About the size it has in a small telescope.' }[this.size]; }
}
// the smoothest way from one view to another: out, across and in again at an even pace (van Wijk and Nuij, 2003). w0, w1: how wide the views are, far: from one to the other, all in the same measure
function way(w0, w1, far) {
  const p = 1.4, p2 = p * p; if (far < 1e-6) return [Math.abs(Math.log(w1 / w0)) / p, e => [e, w0 * (w1 / w0) ** e]];
  const r = (w, sign) => Math.asinh(-(w1 * w1 - w0 * w0 + sign * p2 * p2 * far * far) / (2 * w * p2 * far)), r0 = r(w0, 1), r1 = r(w1, -1), S = (r1 - r0) / p;
  return [S, e => { const q = p * S * e + r0; return [w0 / p2 * (Math.cosh(r0) * Math.tanh(q) - Math.sinh(r0)) / far, w0 * Math.cosh(r0) / Math.cosh(q)]; }];
}
// the page of a world, the same from wherever one comes (site/planet.js)
export class Closeup extends Ball {
  constructor(box, name, { t, back, words, below = '', dark = false }) {
    super(name, t, dark); this.zoom = 1; const d = document.createElement('div'); d.id = 'near'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', `${name}, up close`);
    const group = (n, title, all, on) => `<fieldset><legend>${title}</legend>${all.map(k => `<label><input type="radio" name="${n}" value="${k}"${k === on ? ' checked' : ''}><span>${k}</span></label>`).join('')}</fieldset>`, lights = Object.keys(this.body.lights), places = Object.keys(this.body.places ?? {});
    d.innerHTML = `<canvas class="ball"></canvas><canvas class="dots" role="img"></canvas>${places.length ? `<div class="pins" aria-hidden="true">${places.map(k => `<button tabindex="-1" data-place="${k}"${this.body.places[k][3] ? ' class="left"' : ''}><i></i><span>${k}</span></button>`).join('')}</div>` : ''}<div class="nearsay"><button class="btn main" id="nearBack">\u2190 ${words}</button><h2>${['Moon', 'Sun'].includes(name) ? `The ${name}` : name}</h2><b class="kind">${FACTS[name].kind}</b>${this.facts()}<a class="more" href="https://science.nasa.gov/${FACTS[name].page}/" target="_blank" rel="noopener">${['Moon', 'Sun'].includes(name) ? `The ${name}` : name} at NASA \u2197</a><p class="state" role="status"></p><button id="face" hidden>Recenter</button></div><div class="nearzoom"><button aria-label="Zoom in" id="nearer">+</button><button aria-label="Zoom out" id="farther">\u2212</button></div><div class="nearset"><div class="nearhow" role="status"></div>${lights.length > 1 ? group('nearLight', 'Kind of light', lights, 'Normal') : ''}${this.body.lights.Normal.live ? '' : `<label class="dark"><input type="checkbox" role="switch" id="darkSide"${dark ? ' checked' : ''}><span>Dark side</span></label>`}${below}</div>${places.length ? `<div class="places" role="group" aria-label="Places"><b>Places</b>${places.map(k => `<button data-place="${k}">${k}</button>`).join('')}</div>` : ''}`;
    this.begin(box, d); d.querySelector('#nearBack').onclick = back; if (document.activeElement?.closest?.('#card, .worlds, .family')) d.querySelector('#nearBack').focus({ preventScroll: true }); d.querySelector('#face').onclick = () => this.go();
    d.addEventListener('click', ev => { const k = ev.target.closest('[data-place]')?.dataset.place; if (k) this.go(k); else if (ev.target.closest('.nearhow') && !ev.target.closest('a')) { d.querySelector('.nearhow').classList.toggle('open'); this.words(); this.draw(); } });
    d.onchange = ev => { if (ev.target.id === 'darkSide') this.dark = ev.target.checked; else this.light = ev.target.value; this.zoom = Math.min(this.zoom, this.most()); this.words(); this.draw(); };
    if (this.body.lights.Normal.live) this.today();
    d.querySelector('#nearer').onclick = () => this.closer(1.7, 300); d.querySelector('#farther').onclick = () => this.closer(1 / 1.7, 300); this.turned(); this.half = this.calm ? null : 12 * RAD; this.words(); this.fly(1100); setTimeout(() => this.draw(), 50);
  }
  // how wide it is, and how long it takes: a moon goes around its planet in the time it turns once
  facts() { const { name, body } = this, f = FACTS[name], d = 360 / Math.abs(body.spin?.[3] ?? 13.17636), of = name === 'Moon' ? 'Earth' : body.of, rows = [['Diameter', far(2 * body.r)], ...(of ? [['Orbital period', d < 2 ? `${Math.round(d * 24)} hours` : `${Math.round(d * 10) / 10} days`]] : [['Rotation', f.turn], ...(f.year ? [['Orbital period', f.year]] : [])])]; return `<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`; }
  // the maps of the Sun of today
  async today() { try { const q = await fetch(`${DATA}/live/sun.json`, { signal: AbortSignal.timeout(15000) }); if (!q.ok) throw 0; this.maps = await q.json(); } catch { this.maps = null; } if (!this.over) { this.words(); this.draw(); } }
  end() { this.el.parentElement?.classList.remove('deep'); super.end(); }
  wanted() { return this.whole() / this.zoom; }
  // to a place, or without one back to all of the world, as it faces us
  go(name) {
    const { body } = this, l = body.lights[this.light], s = this.scene(), r = this.km / body.r, whole = this.whole() * r, now = (this.half ?? this.wanted()) * r, a = [this.yaw, this.pitch]; let yaw = 0, pitch = 0, half = whole; this.stay();
    if (name) { const v = this.toward(name, s); pitch = Math.asin(dot(v, s.north)); yaw = Math.atan2(dot(v, s.east), -dot(v, s.to)); half = Math.max(body.places[name][2] / body.r / 2, l.tiles ? 0 : whole / (l.zoom ?? 3)); }
    const turn = Math.atan2(Math.sin(yaw - a[0]), Math.cos(yaw - a[0])), [S, path] = way(2 * now, 2 * half, Math.hypot(turn * Math.cos((pitch + a[1]) / 2), pitch - a[1])), ms = this.calm ? 0 : clamp(S * 550, 600, 4200), t0 = performance.now(), end = () => { this.goal = null; this.there = name; this.yaw = yaw; this.pitch = pitch; this.zoom = whole / half; this.words(); this.paint(); };
    this.half = null; if (!ms) return end(); [this.yaw, this.pitch] = [yaw, pitch]; const { R, U, T } = this.scene(); [this.yaw, this.pitch] = a; this.goal = { R, U, T, half }; this.there = name; this.words();
    const step = n => { const k = clamp((n - t0) / ms, 0, 1); if (k === 1) return end(); const [e, across] = path(k * k * (3 - 2 * k)); this.yaw = a[0] + turn * e; this.pitch = a[1] + (pitch - a[1]) * e; this.zoom = whole * 2 / across; this.paint(); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  // the visitor takes over: no longer on the way, nor at a place
  stay() { cancelAnimationFrame(this.raf); this.goal = this.there = null; }
  toward(name, s) { const [lon, lat] = this.body.places[name].slice(0, 2).map(x => x * RAD), c = Math.cos(lat); return unit([0, 1, 2].map(i => c * Math.cos(lon) * s.X[i] + c * Math.sin(lon) * s.Y[i] + Math.sin(lat) * (1 - this.body.flat) * s.N[i])); }
  // the names of the places on the world itself, on the side toward us, until one goes in; and the list where there is room for it
  mark(s, ball) {
    this.el.parentElement.classList.toggle('deep', this.zoom > 1.02);
    const pins = this.el.querySelector('.pins'); if (!pins) return; const list = this.el.querySelector('.places'), set = this.el.querySelector('.nearset'), narrow = this.el.clientWidth <= 860, home = narrow ? set : this.el; if (list.parentElement !== home) { home.prepend(list); if (!narrow) this.el.append(list); this.draw(); }
    const shown = narrow ? 0 : clamp((4.5 - this.zoom) / 2.5, 0, 1); pins.hidden = !shown; if (!shown) return; const x = this.el.clientWidth / 2, y = this.el.clientHeight / 2 - (this.low() - this.high()) / 2;
    for (const e of pins.children) { const v = this.toward(e.dataset.place, s), z = clamp((dot(v, s.T) - .12) / .15, 0, 1) * shown; e.style.opacity = z; e.style.visibility = z ? '' : 'hidden'; e.style.transform = `translate(${x + dot(v, s.R) * ball}px, ${y - dot(v, s.U) * ball}px)`; }
  }
  // what is taken at the top, where the words need the whole width, and at the bottom
  high() { return this.el.clientWidth < 700 ? this.el.querySelector('.nearsay').offsetHeight + 14 : 40; }
  low() { return (this.el.querySelector('.nearset').offsetHeight || 46) + 20; }
  // how far in: with tiles to where a dot of the map is two on the screen, and never less than one is now
  most() { const l = this.body.lights[this.light]; if (!l.tiles) return l.zoom ?? 3; const k = this.tiles?.sharpest() ?? 1, d = this.el.clientWidth * Math.min(2, Math.max(1, devicePixelRatio || 1)); return Math.max(4, k < 1 ? this.whole() * this.km / this.body.r * 4 / d / k : 4); }
  // at: a point on the screen, right and up of the middle of the world in dots, that stays where it is
  closer(k, ms = 0, at = null) {
    this.stay(); const was = this.zoom; this.zoom = clamp(was * k, 1, Math.max(was, this.most())); const r = at ? this.wanted() * this.km / this.body.r / (this.el.clientWidth / 2) : 0; if (at && Math.hypot(...at) * r < .9 && this.zoom !== was) { const less = r * (this.zoom / was - 1); this.spin(this.yaw + at[0] * less / Math.max(.05, Math.cos(this.pitch)), this.pitch + at[1] * less); }
    this.words(); if (ms) this.fly(ms); else { cancelAnimationFrame(this.raf); this.half = null; this.draw(); }
  }
  spin(yaw, pitch) { this.stay(); this.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); this.pitch = clamp(pitch, -1.5, 1.5); this.words(); this.draw(); }
  turned() {
    const c = this.dots, on = new Map(); let gap = 0; const dots = () => this.el.clientWidth / 2 / (this.shown * this.km / this.body.r);      // the planet's half width on the screen
    c.onpointerdown = ev => { on.set(ev.pointerId, [ev.clientX, ev.clientY]); gap = 0; if (this.goal) { this.stay(); this.words(); } c.setPointerCapture(ev.pointerId); };
    c.onpointermove = ev => {
      const was = on.get(ev.pointerId); if (!was) return; const now = [ev.clientX, ev.clientY], x = now[0] - was[0], y = now[1] - was[1]; on.set(ev.pointerId, now);
      if (on.size === 2) { const [a, b] = [...on.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.closer(g / gap); gap = g; } else this.spin(this.yaw - x / dots() / Math.max(.05, Math.cos(this.pitch)), this.pitch + y / dots());
    };
    c.onpointerup = c.onpointercancel = ev => { on.delete(ev.pointerId); gap = 0; }; this.el.addEventListener('wheel', ev => { if (!ev.target.closest('.dots, .pins')) return; ev.preventDefault(); this.closer(Math.exp(-clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -240, 240) * (ev.ctrlKey ? .01 : .0018)), 0, this.from(ev)); }, { passive: false });
  }
  // where a pointer is, right and up of the middle of the world, in dots
  from(ev) { const q = this.el.getBoundingClientRect(); return [ev.clientX - q.left - q.width / 2, q.top + q.height / 2 - (this.low() - this.high()) / 2 - ev.clientY]; }
  words() {
    const { name, light } = this, l = this.body.lights[light], s = this.scene(), moon = name === 'Moon', shadow = s.eclipse && Math.hypot(...s.eclipse.earth.map((x, i) => x - s.eclipse.axis[i] * dot(s.eclipse.earth, s.eclipse.axis))) < s.eclipse.shade[0] + 1;
    const state = this.dark && shadow ? 'It is in the shadow of the Earth.' : '';
    const put = (q, html) => { const e = this.el.querySelector(q); if (e.innerHTML !== html) e.innerHTML = html; }, by = l.by ?? 'Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams', now = !l.live ? '' : this.maps === null ? ' The images could not be loaded.' : this.maps?.[l.live] ? ` 27-day mosaic, newest image ${new Date(this.maps[l.live].t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.` : '', c = l.scale;
    put('.state', state); this.el.querySelector('.state').hidden = !state; this.el.querySelector('#face').hidden = !(this.yaw || this.pitch); this.dots.setAttribute('aria-label', `${moon ? 'The Moon' : name}. ${light}.`); this.dots.style.cursor = 'grab';
    for (const e of this.el.querySelectorAll('.places button')) e.setAttribute('aria-pressed', e.dataset.place === this.there);
    put('.nearhow', `<button class="fold" aria-label="Sources" aria-expanded="${this.el.querySelector('.nearhow').classList.contains('open')}"></button><div><b>${light === 'Normal' ? 'Visible light' : light}</b><p>${l.say ?? VISIBLE}${now}${this.lost && [l.map, l.tiles, this.maps?.[l.live]?.file].includes(this.lost) ? ' The picture could not be loaded.' : ''}</p></div>${c ? `<div class="scale"><i style="background:linear-gradient(90deg,${c.colors.join()})"></i><span>${c.ends[0]}</span><span>${c.ends[1]}</span></div>` : ''}${by ? `<small>${by}</small>` : ''}`);
    const k = this.el.querySelector('#darkSide'); if (k) k.disabled = !!l.always; this.el.querySelector('#nearer').disabled = this.zoom >= this.most(); this.el.querySelector('#farther').disabled = this.zoom <= 1;
  }
}
