// The close-up of the Moon and the planets in Sky view: each as it is at the chosen time, with its tilt, its sunlight, its rings and its moons, drawn
// by the graphics chip from a map of it. Four sizes, from what the eye sees to a view from close by, and for some of them other kinds of light: a map
// made that way, or a real photo. Loaded only when asked for. The pictures are made by tools/planets.py.
import * as A from './vendor/astronomy.js';
const RAD = Math.PI / 180, AU = 149597870.7, LIGHT = 299.792458, EARTH = 6378, SUN = 695700, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), list = v => [v.x, v.y, v.z];
const NASA = 'NASA/JPL', WHOLE = { whole: true };
// r: kilometers to the equator; flat: how much shorter it is from pole to pole. A light with a `photo` is a flat picture, `half` its half width counted in the planet's own
const BODIES = {
  Moon: { r: 1737.4, flat: 0, lights: { Normal: { map: 'moon', small: true, relief: 'moon-relief', by: 'NASA Scientific Visualization Studio, LRO. Relief: LOLA, by MoonClaw' } } },
  Mercury: { r: 2440.5, flat: 0, lights: { Normal: { map: 'mercury', by: 'Shady Tex and Solar System Scope, CC BY 4.0' }, 'Hidden colors': { map: 'mercury-color', small: true, ...WHOLE, say: 'Its colors pushed far past what the eye can see, to tell one kind of rock from another.', by: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington' } } },
  Venus: { r: 6051.8, flat: 0, lights: { Normal: { color: [.94, .91, .875], by: '' }, Clouds: { photo: 'venus-clouds', half: 1.05, say: 'A real photo from 1974, with the contrast turned up to bring out its clouds.', by: `${NASA}-Caltech, Mariner 10` }, Radar: { map: 'venus-radar', small: true, ...WHOLE, say: 'The ground under the clouds, mapped by radar.', by: `${NASA}, Magellan` } } },
  Mars: { r: 3396.2, flat: .00589, lights: { Normal: { map: 'mars', by: `${NASA}/USGS, Viking` }, 'Ground height': { map: 'mars-height', ...WHOLE, say: 'White and red are the highest ground, blue and purple the lowest.', by: `${NASA}/GSFC` } } },
  Jupiter: { r: 71492, flat: .06487, lights: { Normal: { map: 'jupiter', small: true, by: `${NASA}/Space Science Institute, Cassini` }, Infrared: { photo: 'jupiter-infrared', half: 1.1, say: 'A real infrared photo from 2009. The bright streak near the bottom is what was left after something crashed into it.', by: 'NASA/IRTF/JPL-Caltech/University of Oxford' }, Ultraviolet: { map: 'jupiter-uv', ...WHOLE, say: 'In ultraviolet, which shows a layer high above the clouds.', by: `${NASA}/Southwest Research Institute` } } },
  Saturn: { r: 60268, flat: .09796, ring: [74794 / 60268, 137035 / 60268], lights: { Normal: { map: 'saturn', by: `Solar System Scope, CC BY 4.0. Poles: Nestaeric, CC BY 4.0. Rings: ${NASA}/Space Science Institute` }, Infrared: { photo: 'saturn-infrared', half: 2.34, say: 'A real Hubble photo in infrared, from 1998. The colors are not real. They make its layers of cloud stand out.', by: `${NASA}/STScI` } } },
};
const MOONS = [['Io', 1821.6, [1, .9, .62]], ['Europa', 1560.8, [.95, .91, .84]], ['Ganymede', 2631.2, [.8, .76, .7]], ['Callisto', 2410.3, [.64, .6, .56]]], SIZES = ['By eye', 'Binoculars', 'Telescope', 'Up close'];
export const canShow = name => name in BODIES && 'WebGL2RenderingContext' in globalThis;
export const bodyOf = s => Object.keys(BODIES).find(k => k.toLowerCase() === s?.toLowerCase());

const VERTEX = `#version 300 es
in vec2 at; out vec2 p; uniform vec2 size; uniform float lift; void main() { p = at * size - vec2(0., lift); gl_Position = vec4(at, 0., 1.); }`;
const PIXEL = `#version 300 es
precision highp float; in vec2 p; out vec4 color; uniform vec3 R, U, T, X, Y, N, S, tint, mp[4], mc[4], earth, axis; uniform vec2 rr, shade; uniform float flat_, px, whole, dim, ms[4], half_, tall; uniform int kind, rings, relief, eclipse; uniform sampler2D pic, ring, bump;
const float PI = 3.14159265; vec3 sq(vec3 v) { return v + N * dot(v, N) * (1. / (1. - flat_) - 1.); }                            // the ball the flattened planet would be
vec2 hit(vec3 o, vec3 d) { vec3 a = sq(o), b = sq(d); float B = dot(a, b), K = dot(b, b), D = B * B - K * (dot(a, a) - 1.); return vec2(D < 0. ? -1e9 : (-B + sqrt(D)) / K, D); }
vec4 ringAt(vec3 q) { float x = (length(q) - rr.x) / (rr.y - rr.x); vec4 c = texture(ring, vec2(clamp(x, 0., 1.), .5)); float w = fwidth(x) + 1e-5; return c * vec4(1., 1., 1., smoothstep(-w, w, x) * (1. - smoothstep(1. - w, 1. + w, x))); }
vec4 mapAt(sampler2D m, vec3 n) { float lon = atan(dot(n, Y), dot(n, X)) / (2. * PI), a = fract(lon + .5), b = fract(lon) + .5, u = fwidth(a) <= fwidth(b) + 1e-6 ? a : b; return texture(m, vec2(u, .5 - asin(clamp(dot(n, N), -1., 1.)) / PI)); }      // no seam where the map begins
void main() {
  vec3 col = vec3(0.); vec3 o = p.x * R + p.y * U;
  if (kind == 1) { vec2 q = vec2(p.x / half_, -p.y / (half_ * tall)) * .5 + .5; vec4 c = texture(pic, q); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) col = c.rgb * c.a; color = vec4(col, 1.); return; }
  vec3 a0 = sq(o), b0 = sq(T); float t0 = -dot(a0, b0) / dot(b0, b0), away = length(a0 + b0 * t0), edge = 1. - smoothstep(1. - px, 1. + px * .6, away), zp = -1e9; vec2 h = hit(o, T);
  float t = h.y > 0. ? h.x : t0; vec3 v = o + t * T, n = normalize(sq(sq(v))), c = kind == 2 ? tint : mapAt(pic, n).rgb;
  if (relief == 1) { vec3 b = mapAt(bump, n).xyz * 2. - 1., e = normalize(cross(N, n) + 1e-6), m = cross(n, e); n = normalize(n * max(b.z, .2) + (e * b.x + m * b.y) * .8); }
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
  // box: where to put it; sky: the sky of the place; stars: those of Sky view; back: what its button does
  constructor(box, name, sky, stars, t, back) {
    Object.assign(this, { name, sky, stars, t, body: BODIES[name], light: 'Normal', size: 'Up close', pics: new Map(), yaw: 0, pitch: 0 }); const d = this.el = document.createElement('div'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; d.id = 'near'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', `${name}, up close`);
    const group = (n, title, all, on) => `<fieldset><legend>${title}</legend>${all.map(k => `<label><input type="radio" name="${n}" value="${k}"${k === on ? ' checked' : ''}><span>${k}</span></label>`).join('')}</fieldset>`, lights = Object.keys(this.body.lights);
    d.innerHTML = `<canvas id="ball"></canvas><canvas id="dots" role="img"></canvas><div class="nearsay"><button class="btn main" id="nearBack">\u2190 Back to the sky</button><h2>${name === 'Moon' ? 'The Moon' : name}</h2><p role="status"></p><button id="face" hidden>Turn it back</button></div><div class="nearset">${lights.length > 1 ? group('nearLight', 'Kind of light', lights, 'Normal') : ''}${group('nearSize', 'Size', SIZES, 'Up close')}</div><small></small>`;
    box.append(d); this.ball = d.querySelector('#ball'); this.dots = d.querySelector('#dots'); d.querySelector('#nearBack').onclick = back; if (document.activeElement?.closest?.('#card')) d.querySelector('#nearBack').focus({ preventScroll: true }); d.querySelector('#face').onclick = () => this.spin(0, 0, true);
    d.onchange = ev => { if (ev.target.name === 'nearLight') this.light = ev.target.value; else { this.size = ev.target.value; this.yaw = this.pitch = 0; this.fly(calm ? 0 : 700); } this.words(); this.draw(); };
    this.turned(); this.start(); new ResizeObserver(() => this.draw()).observe(d); this.half = calm ? null : 12 * RAD; this.words(); this.fly(calm ? 0 : 1100); this.fallback = setTimeout(() => this.draw(), 50);
  }
  end() { cancelAnimationFrame(this.raf); this.over = true; this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.el.remove(); }
  at(t) { this.t = t; this.words(); this.draw(); }
  // where everything is at this time: directions in the J2000 frame, lengths in the planet's own half width
  scene() {
    const { name, body, t } = this, time = A.MakeTime(new Date(t)), obs = this.sky.obs, seen = list(A.Equator(name, time, obs, false, true).vec), km = Math.hypot(...seen) * AU, then = A.MakeTime(new Date(t - km / LIGHT)), sun = list(A.HelioVector(name, then)).map(x => -x), ax = A.RotationAxis(name, then), N = unit(list(ax.north)), node = unit(cross([0, 0, 1], N)), w = ax.spin * RAD, M = cross(N, node), X = node.map((q, i) => q * Math.cos(w) + M[i] * Math.sin(w));
    const T0 = unit(seen.map(x => -x)), top = name === 'Moon' ? list(A.RotateVector(A.Rotation_HOR_EQJ(time, obs), new A.Vector(0, 0, 1, time))) : [0, 0, 1], U0 = unit(top.map((x, i) => x - T0[i] * dot(top, T0))), R0 = cross(U0, T0), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), T1 = T0.map((x, i) => x * cy + R0[i] * sy), R = R0.map((x, i) => x * cy - T0[i] * sy), T = T1.map((x, i) => x * cp + U0[i] * sp), U = U0.map((x, i) => x * cp - T1[i] * sp), S = unit(sun);      // north is up, but the Moon hangs as it does over the place, as in Sky view; until it is turned by hand
    const moons = name !== 'Jupiter' ? [] : (J => MOONS.map(([n, r, c]) => { const m = J[n.toLowerCase()], q = [m.x, m.y, m.z].map(x => x * AU / body.r), k = dot(q, S); return { n, r: r / body.r, c, at: [dot(q, R), dot(q, U), dot(q, T)], dark: k < 0 && Math.hypot(...q.map((x, i) => x - S[i] * k)) < 1 }; }))(A.JupiterMoons(then));
    const o = { km, N, X, Y: cross(N, X), S, R, U, T, moons, lit: A.Illumination(name, time).phase_fraction, mag: A.Illumination(name, time).mag, tip: Math.asin(dot(N, T0)) / RAD, to: T0.map(x => -x), north: U0, east: R0 };
    if (name === 'Moon') { const g = list(A.GeoVector('Moon', time, true)).map(x => x * AU), s = list(A.GeoVector('Sun', time, true)).map(x => x * AU), d = Math.hypot(...s), axis = unit(s.map(x => -x)), along = dot(g, axis), air = EARTH * 1.015; o.eclipse = along > 0 && Math.hypot(...g.map((x, i) => x - axis[i] * along)) < 11500 && { earth: g.map(x => x / body.r), axis, shade: [air - along * (SUN - EARTH) / d, air + along * (SUN + EARTH) / d].map(x => x / body.r) }; }
    return o;
  }
  // half the width of the view for a size, as an angle
  wanted(size = this.size) {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, r = this.body.r / (this.km ??= this.scene().km), ring = this.body.ring ? 2.34 : 1.14, room = Math.max(150, h - this.low() - this.high() - 24), fit = Math.max(ring * r, 1.16 * r * w / room);
    return size === 'By eye' ? 20 * RAD : size === 'Binoculars' ? 3 * RAD : size === 'Telescope' ? Math.max(.17 * RAD, fit * 1.35) : fit;
  }
  // what is taken at the top, where the words need the whole width, and at the bottom
  high() { return this.el.clientWidth < 700 ? this.el.querySelector('.nearsay').offsetHeight + 14 : 40; }
  low() { const bar = this.el.parentElement?.querySelector('.skybar')?.offsetHeight ?? 90; this.el.style.setProperty('--bar', `${bar + 8}px`); return bar + (this.el.querySelector('.nearset').offsetHeight || 46) + 14; }
  fly(ms) {
    cancelAnimationFrame(this.raf); const a = this.half, t0 = performance.now(), step = n => { const k = ms && a ? clamp((n - t0) / ms, 0, 1) : 1, e = k * k * (3 - 2 * k), b = this.wanted(); this.half = k < 1 ? a * (b / a) ** e : null; this.paint(); if (k < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  draw() { if (this.busy || this.over) return; this.busy = true; requestAnimationFrame(() => { this.busy = false; this.paint(); }); }
  spin(yaw, pitch) { this.yaw = yaw; this.pitch = clamp(pitch, -1.5, 1.5); this.words(); this.draw(); }
  turned() {
    let from = null; const c = this.dots; c.onpointerdown = ev => { if (this.size !== 'Up close' || this.body.lights[this.light].photo) return; from = [ev.clientX, ev.clientY, this.yaw, this.pitch]; c.setPointerCapture(ev.pointerId); };
    c.onpointermove = ev => { if (from) this.spin(from[2] - (ev.clientX - from[0]) * .008, from[3] + (ev.clientY - from[1]) * .008); }; c.onpointerup = c.onpointercancel = () => { from = null; };
  }
  words() {
    const { name, size, light } = this, l = this.body.lights[light], s = this.scene(), lit = `${Math.round(s.lit * 100)}% lit`, moon = name === 'Moon', shadow = s.eclipse && Math.hypot(...s.eclipse.earth.map((x, i) => x - s.eclipse.axis[i] * dot(s.eclipse.earth, s.eclipse.axis))) < s.eclipse.shade[0] + 1;
    const plain = { Moon: shadow ? 'It is in the shadow of the Earth.' : `${lit}. This is the side that faces us.`, Mercury: `${lit}.`, Venus: `${lit}. Thick clouds hide the ground.`, Mars: 'This is the side facing us at this time.', Jupiter: 'Its clouds keep moving, so they won\u2019t match this map exactly.', Saturn: Math.abs(s.tip) < 3 ? 'Its rings are nearly edge-on at this time.' : 'Its rings are tipped like this at this time.' }[name];
    const far = { 'By eye': moon ? 'This is how large it looks without any help.' : 'Without any help, it is a point of light.', Binoculars: moon ? 'This is how large it looks in binoculars.' : name === 'Jupiter' ? 'In binoculars it is still tiny, with its moons as dots beside it.' : 'In binoculars it is still tiny.', Telescope: 'About the size it has in a small telescope.' }[size];
    const away = this.yaw || this.pitch, text = [far ?? (away && !l.whole ? 'The dark side is lit up here so you can see it.' : l.say || away ? '' : plain), l.say].filter(Boolean).join(' '); const p = this.el.querySelector('p'); if (p.textContent !== text) p.textContent = text; this.el.querySelector('#face').hidden = !away; this.el.querySelector('small').textContent = l.by; this.dots.setAttribute('aria-label', `${moon ? 'The Moon' : name}. ${text}`); this.dots.style.cursor = size === 'Up close' && !l.photo ? 'grab' : '';
  }
  start() {
    const g = this.gl = this.ball.getContext('webgl2', { antialias: false, alpha: false }); if (!g) return; const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, PIXEL]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
    g.bindAttribLocation(p, 0, 'at'); g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.place = new Map(); this.u = k => { if (!this.place.has(k)) this.place.set(k, g.getUniformLocation(p, k)); return this.place.get(k); };
    ['pic', 'ring', 'bump'].forEach((k, i) => g.uniform1i(this.u(k), i)); g.activeTexture(g.TEXTURE0);
  }
  pic(name, small) {
    const g = this.gl, file = small && Math.max(this.el.clientWidth, this.el.clientHeight) * (devicePixelRatio || 1) < 1900 ? `${name}-small` : name; let p = this.pics.get(name); if (p) return p; this.pics.set(name, p = {}); const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (this.over) return; const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); const e = g.getExtension('EXT_texture_filter_anisotropic'); if (e && !name.includes('ring')) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); p.tall = im.height / im.width; p.ready = t; this.draw(); };
    im.onerror = () => { this.pics.delete(name); const s = this.el.querySelector('p'); s.textContent = 'The picture could not be loaded.'; }; im.src = `${FILES.planets}/${file}.webp`; return p;
  }
  paint() {
    const { gl: g, u, body } = this, w = this.el.clientWidth, h = this.el.clientHeight; if (this.over || !w || !h) return; const s = this.scene(), l = body.lights[this.light], d = Math.min(2, Math.max(1.5, devicePixelRatio || 1)); this.km = s.km;
    const half = (this.half ?? this.wanted()) * s.km / body.r, tall = half * h / w, px = half * 2 / (w * d), lift = tall * (this.low() - this.high()) / h, ball = w / 2 / half;      // in the planet's own half widths; ball: how many dots on the screen it is
    for (const c of [this.ball, this.dots]) if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    if (g) {
      g.viewport(0, 0, this.ball.width, this.ball.height); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); const main = l.color ? { ready: true } : this.pic(l.photo ?? l.map, l.small), ring = body.ring && !l.photo && this.pic('saturn-ring'), bump = l.relief && this.pic(l.relief);
      if (main.ready && (!ring || ring.ready) && ball > .8) {
        [[0, main], [1, ring], [2, bump]].forEach(([n, t]) => { if (t?.ready?.constructor?.name !== 'WebGLTexture') return; g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t.ready); }); g.activeTexture(g.TEXTURE0);
        for (const k of ['N', 'X', 'Y', 'S', 'R', 'U', 'T']) g.uniform3fv(u(k), s[k]); g.uniform2f(u('size'), half, tall); g.uniform1f(u('lift'), lift); g.uniform1f(u('px'), px); g.uniform1f(u('flat_'), body.flat); g.uniform1i(u('kind'), l.photo ? 1 : l.color ? 2 : 0); g.uniform3fv(u('tint'), l.color ?? [1, 1, 1]); g.uniform1f(u('whole'), l.whole ? 1 : clamp(Math.hypot(this.yaw, this.pitch) / .5, 0, 1) * .62); g.uniform1f(u('dim'), this.name === 'Moon' ? .035 : .012);      // turned by hand, its night side is lit too
        g.uniform1i(u('rings'), ring ? 1 : 0); g.uniform2fv(u('rr'), body.ring ?? [0, 1]); g.uniform1i(u('relief'), bump?.ready ? 1 : 0); g.uniform1f(u('half_'), l.half ?? 1); g.uniform1f(u('tall'), main.tall ?? 1); g.uniform1i(u('eclipse'), s.eclipse ? 1 : 0); if (s.eclipse) { g.uniform3fv(u('earth'), s.eclipse.earth); g.uniform3fv(u('axis'), s.eclipse.axis); g.uniform2fv(u('shade'), s.eclipse.shade); }
        const m = s.moons.map(x => x.dark || l.photo ? 0 : Math.max(x.r, px * 2.6 * d / 1.5)); while (m.length < 4) m.push(0); g.uniform1fv(u('ms'), m); g.uniform3fv(u('mp'), [...s.moons.flatMap(x => x.at), ...Array(12).fill(0)].slice(0, 12)); g.uniform3fv(u('mc'), [...s.moons.flatMap(x => x.c), ...Array(12).fill(0)].slice(0, 12)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      }
    }
    // the stars around it, its own light where it is only a point, and the names of its moons
    const c = this.dots.getContext('2d'), mid = [w / 2, h / 2 - lift / tall * h / 2], deg = half * body.r / s.km; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); const glow = (x, y, r, a, k = '255,246,225') => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${k},${a})`); q.addColorStop(1, `rgba(${k},0)`); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (deg > .5 * RAD) for (const q of this.stars ?? []) { const k = dot(q.v, s.to); if (k < .8) continue; const x = mid[0] + dot(q.v, s.east) / k / deg * w / 2, y = mid[1] - dot(q.v, s.north) / k / deg * w / 2; if (x < 0 || y < 0 || x > w || y > h || Math.hypot(x - mid[0], y - mid[1]) < ball) continue; c.fillStyle = q.c; c.globalAlpha = clamp(1.1 - q.m * .13, .3, 1); c.beginPath(); c.arc(x, y, clamp(2.3 - q.m * .3, .6, 2.6), 0, 7); c.fill(); } c.globalAlpha = 1;
    if (ball < 9 && this.name !== 'Moon') { const k = clamp(1 - (ball - 4) / 5, 0, 1), r = clamp(3.4 - s.mag * .5, 2, 6); glow(...mid, r * 3.4, .5 * k); c.globalAlpha = k; c.fillStyle = { Mars: '#ffc9a2', Jupiter: '#fff3dc', Saturn: '#ffeecb' }[this.name] ?? '#fffdf4'; c.beginPath(); c.arc(...mid, Math.max(r * .8, ball), 0, 7); c.fill(); c.globalAlpha = 1; }
    if (!l.photo && ball < 60 && deg < 4 * RAD) { c.font = '600 14px system-ui, sans-serif'; c.textAlign = 'center'; for (const m of s.moons) { const x = mid[0] + m.at[0] * ball, y = mid[1] - m.at[1] * ball; if (m.dark || m.at[2] < 0 && Math.hypot(m.at[0], m.at[1]) < 1) continue; if (ball < .8 || deg > RAD) { c.fillStyle = '#fff3dc'; c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); } else if (ball > 12) { c.fillStyle = '#cdd8ee'; c.fillText(m.n, x, y + Math.max(m.r * ball, 4) + 18); } } }
  }
}
