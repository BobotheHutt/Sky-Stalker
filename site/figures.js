// What the graphics chip draws for the Sky view, on a canvas of its own that sky.js then draws into the sky: the soft color behind the stars, and the
// figures of the constellations, the one that is picked or all of them, each laid on the curve of the sky. A picture is loaded when it first comes into view.
// The pictures and where they belong are made by tools/engravings.
const SIDE = 12, OF = { Pup: 'Car', Vel: 'Car', Ser: 'Oph' };        // the ship and the man with the snake were cut into several constellations
export const figureOf = id => OF[id] ?? id;
const TRACED = 'Ant Cae Cir For Hor Men Mic Nor Oct Pic Pyx Ret Scl Tel TrA'.split(' ');
// whose work the figure is, to be shown with it
export const creditOf = id => id === 'Mic' ? 'Traced from J. E. Bode, 1801. Scan: Chermundy, CC BY-SA 4.0' : TRACED.includes(figureOf(id)) ? 'Traced from J. E. Bode, 1801' : figureOf(id) === 'Car' ? 'Engraving: J. Hevelius, 1690. Scan: Polona' : 'Engraving: J. Hevelius, 1690. E. Slawik/NOIRLab/NSF/AURA/M. Zamani/J. Hevelius/NASA Universe of Learning/USNO/STScI';
const VERTEX = `attribute vec2 at; uniform mat3 place, turn, view; uniform vec4 fit; varying vec2 uv; varying float d;
void main() { uv = at; vec3 v = view * (turn * normalize(place * vec3(at, 1.))); d = v.z; gl_Position = vec4(v.xy * fit.xy + fit.zw * (1. + d) / 2., 0., (1. + d) / 2.); }`;
const PIXEL = `precision mediump float; varying vec2 uv; varying float d; uniform sampler2D pic; uniform float level, glow;
void main() { if (d < -.5) discard; float v = texture2D(pic, uv).r; vec3 blue = vec3(pow(v, 2.6), pow(v, 1.5), v), ice = v * mix(vec3(.69, .84, 1.), vec3(1.), v); gl_FragColor = vec4(mix(ice, blue, glow) * level, 1.); }`;
// the soft color of the sky: strongest along the Milky Way, where it is, with cloud shapes that are only for looks
const COLOR = `precision highp float; varying vec2 uv; varying float d; uniform mat3 turn, view, galaxy; uniform vec4 fit;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y), mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + 1.), f.x), f.y), f.z); }
float cloud(vec3 p) { return .5 * noise(p) + .26 * noise(p * 2.1 + 5.) + .14 * noise(p * 4.3 + 9.) + .1 * noise(p * 8.9 + 3.); }
void main() {
  vec2 q = (uv * 2. - 1. - fit.zw) / fit.xy * 2.; float n = dot(q, q) / 4.; vec3 v = galaxy * ((vec3(q, 1. - n) / (1. + n) * view) * turn);
  float lat = degrees(asin(clamp(v.z, -1., 1.))), near = .5 + .5 * v.x, wide = lat / (9. + 9. * near), thin = lat / 7., f = cloud(v * 4. + 20.), haze = clamp(cloud(v * 3. + 50.) * 2.4 - .85, 0., 1.);
  float dust = clamp((cloud(v * vec3(7., 7., 9.) + 80.) - .5) * 5., 0., 1.) * exp(-thin * thin), band = exp(-wide * wide) * (.45 + .55 * near) * clamp(f * 2.2 - .45, 0., 1.2) * (1. - .75 * dust);
  gl_FragColor = vec4((haze * vec3(20. + 26. * f, 26., 62.) + band * vec3(78. + 60. * near, 84., 140.) + hash(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., 1.);
}`;
const WHOLE = `attribute vec2 at; varying vec2 uv; varying float d; void main() { uv = at; d = 1.; gl_Position = vec4(at * 2. - 1., 0., 1.); }`, SOFT = 3;    // the color is drawn at a third of the size
const FAINTER = { 1: 1, 2: .72, 3: .5 };                             // with all of them shown, the lesser constellations stay further back
let where, gl, box, shape, color, brighter, asked = false, count = 0; const pics = new Map(), level = {}; let last = 0;

function program(vertex, pixel, names) {
  const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, pixel]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.bindAttribLocation(p, 0, 'at'); gl.linkProgram(p); return { p, ...Object.fromEntries(names.map(k => [k, gl.getUniformLocation(p, k)])) };
}
function ready() {
  if (gl || box && gl === null) return gl;
  box = document.createElement('canvas'); gl = box.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return gl;
  box.addEventListener('webglcontextlost', () => { gl = undefined; pics.clear(); }, { once: true });
  shape = program(VERTEX, PIXEL, ['place', 'turn', 'view', 'fit', 'level', 'glow']); color = program(WHOLE, COLOR, ['turn', 'view', 'fit', 'galaxy']);
  const l = []; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) l.push((x + a) / SIDE, (y + b) / SIDE); count = l.length / 2;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); brighter = gl.getExtension('EXT_blend_minmax'); return gl;
}
// the canvas made ready for one drawing, `part` of the full size, seen the way the sky is seen
function aim(to, { w, h, d, basis: b, turn }, part = 1) {
  const W = Math.round(w * d), H = Math.round(h * d); if (box.width !== W || box.height !== H) { box.width = W; box.height = H; }
  const size = [Math.round(W / part), Math.round(H / part)]; gl.viewport(0, 0, ...size); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(to.p);
  gl.uniformMatrix3fv(to.turn, false, turn.flat()); gl.uniformMatrix3fv(to.view, false, [0, 1, 2].flatMap(i => [b.r[i], b.u[i], b.f[i]])); gl.uniform4f(to.fit, b.s * 2 / w, b.s * 2 / h, b.x * 2 / w - 1, 1 - b.y * 2 / h); return size;
}
// the color of the sky: the canvas, and the part of it to use
export function skyColor(sight, galaxy) {
  if (!ready()) return; const [W, H] = aim(color, sight, SOFT * sight.d); gl.uniformMatrix3fv(color.galaxy, false, galaxy.flat()); gl.drawArrays(gl.TRIANGLES, 0, count); return [box, 0, box.height - H, W, H];
}
function pic(name, redraw) {
  let p = pics.get(name); if (p) return p.ready; pics.set(name, p = {}); const im = new Image(); im.onload = () => {
    if (!gl || pics.get(name) !== p) return; p.ready = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, p.ready); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); redraw(); };
  im.onerror = () => setTimeout(() => pics.get(name) === p && pics.delete(name), 2e4); im.src = `${FILES.figures}/${name}.webp`;
}
// draws the figures that are wanted: `picked` one, and if `all`, the rest behind it; gives the canvas, or nothing when there is nothing to show
export function figures(sight, { picked, all, glow, rank, fov, redraw }) {
  const near = Math.min(1, Math.max(0, Math.log(100 / fov) / Math.log(100 / 24)));      // 0 at the view it starts with and wider, 1 at the closest: the larger the figures get, the fainter
  const { w, h, basis: b, turn: rot } = sight;
  picked = picked && figureOf(picked); if (!picked && !all && !Object.keys(level).length) return;
  if (!where) { if (!asked) { asked = true; fetch(`${FILES.figures}/where.json`).then(r => r.json()).then(j => { where = Object.fromEntries(Object.entries(j).map(([k, m]) => [k, { m, points: points(m) }])); redraw(); }).catch(() => setTimeout(() => { asked = false; }, 2e4)); } return; }
  if (!ready()) return;
  const look = glow ? 'glow' : 'glass'; for (const [k, p] of pics) if (!k.endsWith(look)) { if (p.ready) gl.deleteTexture(p.ready); pics.delete(k); }
  // each one comes and goes in about a third of a second
  const now = performance.now(), step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, Math.max(.02, (now - last) / 350)); last = now; const list = []; let moving = false;
  for (const [id, f] of Object.entries(where)) {
    const want = id.replace(/\d/, '') === picked ? (glow ? .9 : .95) * (1 - .65 * near) : all ? (glow ? .3 : .26) * (FAINTER[rank[id.replace(/\d/, '')]] ?? .5) * (1 - .7 * near) : 0; if (!want && !level[id]) continue;
    if (!inView(f.points, rot, b, w, h)) { delete level[id]; continue; }
    const p = pic(`${id}-${look}`, redraw); if (!p) { if (!want) delete level[id]; continue; }
    const was = level[id] ?? 0, v = was + Math.sign(want - was) * Math.min(Math.abs(want - was), step); if (v !== want) moving = true; if (v) { level[id] = v; list.push([f, p, v]); } else delete level[id];
  }
  if (moving) redraw(); if (!list.length) return;
  aim(shape, sight); gl.uniform1f(shape.glow, +!!glow);
  if (brighter) gl.blendEquation(brighter.MAX_EXT);      // where two figures cross, the brighter one shows; they do not add up
  for (const [f, p, v] of list) { gl.bindTexture(gl.TEXTURE_2D, p); gl.uniformMatrix3fv(shape.place, false, f.m); gl.uniform1f(shape.level, v); gl.drawArrays(gl.TRIANGLES, 0, count); }
  gl.blendEquation(gl.FUNC_ADD); return box;
}
function points(m) { const l = []; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 8; x++) { const v = [0, 1, 2].map(i => m[i] * x / 8 + m[3 + i] * y / 8 + m[6 + i]), n = Math.hypot(...v); l.push(v.map(k => k / n)); } return l; }
function inView(l, m, b, w, h) {
  for (const p of l) { const v = [0, 1, 2].map(j => m[0][j] * p[0] + m[1][j] * p[1] + m[2][j] * p[2]), d = v[0] * b.f[0] + v[1] * b.f[1] + v[2] * b.f[2]; if (v[2] < -.03 || d < -.5) continue; const k = 2 * b.s / (1 + d), x = b.x + k * (v[0] * b.r[0] + v[1] * b.r[1] + v[2] * b.r[2]), y = b.y - k * (v[0] * b.u[0] + v[1] * b.u[1] + v[2] * b.u[2]); if (x > -80 && x < w + 80 && y > -80 && y < h + 80) return true; }
  return false;
}
