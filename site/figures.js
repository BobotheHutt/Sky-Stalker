// The figures of the constellations, behind the stars of the Sky view: the one that is picked, or all of them. Each picture is laid on the curve of
// the sky by the graphics chip, on a canvas of its own that sky.js draws into the sky. A picture is loaded when it first comes into view.
// The pictures and where they belong are made by tools/figures.py.
const SIDE = 12, OF = { Pup: 'Car', Vel: 'Car', Ser: 'Oph' };        // the ship and the man with the snake were cut into several constellations
export const figureOf = id => OF[id] ?? id;
const VERTEX = `attribute vec2 at; uniform mat3 place, turn, view; uniform vec4 fit; varying vec2 uv; varying float d;
void main() { uv = at; vec3 v = view * (turn * normalize(place * vec3(at, 1.))); d = v.z; gl_Position = vec4(v.xy * fit.xy + fit.zw * (1. + d) / 2., 0., (1. + d) / 2.); }`;
const PIXEL = `precision mediump float; varying vec2 uv; varying float d; uniform sampler2D pic; uniform float level, glow;
void main() { if (d < -.5) discard; float v = texture2D(pic, uv).r; vec3 blue = vec3(pow(v, 2.6), pow(v, 1.5), v), ice = v * mix(vec3(.69, .84, 1.), vec3(1.), v); gl_FragColor = vec4(mix(ice, blue, glow) * level, 1.); }`;
let where, gl, box, at, asked = false, count = 0; const pics = new Map(), level = {}; let last = 0;

function start() {
  box = document.createElement('canvas'); gl = box.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return;
  box.addEventListener('webglcontextlost', () => { gl = undefined; pics.clear(); }, { once: true });
  const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PIXEL]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); gl.useProgram(p); at = Object.fromEntries(['place', 'turn', 'view', 'fit', 'level', 'glow'].map(k => [k, gl.getUniformLocation(p, k)]));
  const l = []; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) l.push((x + a) / SIDE, (y + b) / SIDE); count = l.length / 2;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.STATIC_DRAW); const n = gl.getAttribLocation(p, 'at'); gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
}
function pic(name, redraw) {
  let p = pics.get(name); if (p) return p.ready; pics.set(name, p = {}); const im = new Image(); im.onload = () => {
    if (!gl || pics.get(name) !== p) return; p.ready = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, p.ready); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); redraw(); };
  im.onerror = () => setTimeout(() => pics.get(name) === p && pics.delete(name), 2e4); im.src = `${FILES.figures}/${name}.webp`;
}
// draws the figures that are wanted: `picked` one, and if `all`, the rest behind it; gives the canvas, or nothing when there is nothing to show
export function figures({ w, h, d, basis: b, turn: rot, picked, all, glow, redraw }) {
  picked = picked && figureOf(picked); if (!picked && !all && !Object.keys(level).length) return;
  if (!where) { if (!asked) { asked = true; fetch(`${FILES.figures}/where.json`).then(r => r.json()).then(j => { where = Object.fromEntries(Object.entries(j).map(([k, m]) => [k, { m, points: points(m) }])); redraw(); }).catch(() => setTimeout(() => { asked = false; }, 2e4)); } return; }
  if (!gl) { if (box && gl === null) return; start(); if (!gl) return; }
  const look = glow ? 'glow' : 'glass'; for (const [k, p] of pics) if (!k.endsWith(look)) { if (p.ready) gl.deleteTexture(p.ready); pics.delete(k); }
  // each one comes and goes in about a third of a second
  const now = performance.now(), step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, Math.max(.02, (now - last) / 350)); last = now; const list = []; let moving = false;
  for (const [id, f] of Object.entries(where)) {
    const want = id === picked ? (glow ? .9 : .95) : all ? (glow ? .5 : .55) : 0; if (!want && !level[id]) continue;
    if (!inView(f.points, rot, b, w, h)) { delete level[id]; continue; }
    const p = pic(`${id}-${look}`, redraw); if (!p) { if (!want) delete level[id]; continue; }
    const was = level[id] ?? 0, v = was + Math.sign(want - was) * Math.min(Math.abs(want - was), step); if (v !== want) moving = true; if (v) { level[id] = v; list.push([f, p, v]); } else delete level[id];
  }
  if (moving) redraw(); if (!list.length) return;
  const W = Math.round(w * d), H = Math.round(h * d); if (box.width !== W || box.height !== H) { box.width = W; box.height = H; } gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniformMatrix3fv(at.turn, false, rot.flat()); gl.uniformMatrix3fv(at.view, false, [0, 1, 2].flatMap(i => [b.r[i], b.u[i], b.f[i]]));
  gl.uniform4f(at.fit, b.s * 2 / w, b.s * 2 / h, b.x * 2 / w - 1, 1 - b.y * 2 / h); gl.uniform1f(at.glow, +!!glow);
  for (const [f, p, v] of list) { gl.bindTexture(gl.TEXTURE_2D, p); gl.uniformMatrix3fv(at.place, false, f.m); gl.uniform1f(at.level, v); gl.drawArrays(gl.TRIANGLES, 0, count); }
  return box;
}
function points(m) { const l = []; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 8; x++) { const v = [0, 1, 2].map(i => m[i] * x / 8 + m[3 + i] * y / 8 + m[6 + i]), n = Math.hypot(...v); l.push(v.map(k => k / n)); } return l; }
function inView(l, m, b, w, h) {
  for (const p of l) { const v = [0, 1, 2].map(j => m[0][j] * p[0] + m[1][j] * p[1] + m[2][j] * p[2]), d = v[0] * b.f[0] + v[1] * b.f[1] + v[2] * b.f[2]; if (v[2] < -.03 || d < -.5) continue; const k = 2 * b.s / (1 + d), x = b.x + k * (v[0] * b.r[0] + v[1] * b.r[1] + v[2] * b.r[2]), y = b.y - k * (v[0] * b.u[0] + v[1] * b.u[1] + v[2] * b.u[2]); if (x > -80 && x < w + 80 && y > -80 && y < h + 80) return true; }
  return false;
}
