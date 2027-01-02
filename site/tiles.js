// A world drawn from pieces at many levels, made by tools/mars-draw.py: the ball is cut in 12 faces, each in 4, and so on (HEALPix). What is in view is drawn
// with the level that matches the screen; until a piece is here, the one above it stands in, so nothing is ever blank, and it only gets sharper. Pieces come in
// the order they matter: what is in view from the middle outward, then what comes next where the view is heading: one level closer, and a little beyond the edges.
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ROW = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4], COL = [1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7];
// a place on a face, x and y from 0 to 1, as a direction: z is north, x is longitude 0
function onBall(f, x, y) {
  const j = ROW[f] - x - y; let n = 1, z; if (j < 1) { n = j; z = 1 - n * n / 3; } else if (j > 3) { n = 4 - j; z = n * n / 3 - 1; } else z = (2 - j) * 2 / 3;
  const p = COL[f] * n + x - y; const phi = n < 1e-12 ? 0 : p * Math.PI / 4 / n; const s = n < 1 ? n * Math.sqrt((2 - n * n / 3) / 3) : Math.sqrt(1 - z * z); return [s * Math.cos(phi), s * Math.sin(phi), z];
}
const spread = n => { let x = 0, y = 0; for (let b = 0; b < 13; b++) { const q = Math.floor(n / 4 ** b) % 4; x += (q & 1) * 2 ** b; y += (q >> 1) * 2 ** b; } return [x, y]; };
const unpack = l => { const s = new Set(); for (let i = 0, n = 0; i < l.length; i += 2) { n += l[i]; for (let k = 0; k < l[i + 1]; k++) s.add(n++); } return s; };
const VERTEX = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec2 uv; layout(location=2) in float high; uniform vec3 size; uniform vec4 part; out vec2 q; out float up, sun; out vec3 v; void main() { v = at; q = part.xy + uv * part.zw; up = at.z; sun = high; gl_Position = vec4((at.xy + vec2(0., size.z)) / size.xy, 0., 1.); }`, PIXEL = `#version 300 es
precision highp float; in vec2 q; in float up, sun; in vec3 v; uniform sampler2D pic; uniform float much, whole, dim; uniform vec3 earth, axis; uniform vec2 shade; out vec4 color;
void main() {
  float mu = max(up, 0.); vec3 day = vec3(pow(max(sun, 0.), .85) * (.55 + .45 * sqrt(mu)) * 1.16);
  if (shade.y != 0.) { vec3 k = earth + v; float along = dot(k, axis), off = length(k - along * axis), deep = smoothstep(shade.y, shade.x, off); day *= 1. - deep * deep; day += deep * deep * deep * vec3(.62, .2, .09) * mix(.6, 1.3, clamp(off / shade.x, 0., 1.)) * mu; }      // in the shadow of the Earth
  color = vec4(texture(pic, q).rgb * mix(day + dim, vec3(.63 + .4 * mu), whole), much);
}`;      // lit by the Sun, or all of it from where we are, as the other worlds are (closeup.js)
const GRID = 16, EDGE = 1024, MELT = 380;      // MELT: milliseconds in which a level takes over from another, since each is drawn in its own way
export class Tiles {
  // canvas; base: where the pieces are; mark: put after their names, another one when they were made again, since browsers keep them for a year; flat: how much shorter it is from pole to pole; onDraw: called when a piece has come, and lost when nothing could be loaded
  constructor(canvas, base, { flat = 0, mark = '', onDraw, lost } = {}) {
    Object.assign(this, { canvas, base, mark, flat, onDraw, lost, has: new Map(), nodes: new Map(), busy: 0 }); const g = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true }), p = g.createProgram();
    for (const [k, s] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, PIXEL]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.linkProgram(p); g.useProgram(p); this.u = { size: g.getUniformLocation(p, 'size'), part: g.getUniformLocation(p, 'part'), much: g.getUniformLocation(p, 'much'), ...Object.fromEntries(['whole', 'dim', 'earth', 'axis', 'shade'].map(k => [k, g.getUniformLocation(p, k)])) }; g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); this.since = new Map();
    const uv = [], ix = []; for (let i = 0; i <= GRID; i++) for (let j = 0; j <= GRID; j++) uv.push(j / GRID, i / GRID); for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) { const a = i * (GRID + 1) + j; ix.push(a, a + 1, a + GRID + 1, a + 1, a + GRID + 2, a + GRID + 1); }
    this.place = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.place); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 16, 0); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 1, g.FLOAT, false, 16, 12); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(uv), g.STATIC_DRAW); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), g.STATIC_DRAW); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    this.phone = matchMedia('(pointer: coarse)').matches; this.room = this.phone ? 30 : 110; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.open().catch(() => { if (!this.over) this.lost?.(); });
  }
  async open() {
    const index = fetch(`${this.base}/index.json`).then(r => r.json()); const im = await this.load(`${this.base}/start.avif${this.mark}`), g = this.gl; if (this.over) return; this.start = this.texture(im); im.close?.(); this.onDraw?.(); this.draw(); const j = await index; this.index = Object.fromEntries(Object.entries(j).map(([L, l]) => [L, unpack(l)])); this.deep = Math.max(...Object.keys(j)); this.draw();
  }
  async load(url, signal) { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }); }
  texture(im) { const g = this.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); const a = this.soft ??= g.getExtension('EXT_texture_filter_anisotropic') ?? 0; if (a) g.texParameterf(g.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
  // the corners of a piece and its points, as directions: kept, since they never change
  node(L, n) { const k = `${L}/${n}`; let o = this.nodes.get(k); if (o) return o; const f = Math.floor(n / 4 ** L), [x, y] = spread(n - f * 4 ** L), s = 2 ** -L, v = []; for (let i = 0; i <= GRID; i++) for (let j = 0; j <= GRID; j++) { const p = onBall(f, (x + i / GRID) * s, (y + j / GRID) * s); p[2] *= 1 - this.flat; v.push(p); } o = { k, L, n, f, x, y, v, mid: v[(GRID + 1) * GRID / 2 + GRID / 2] }; o.far = Math.max(...[0, GRID, v.length - 1 - GRID, v.length - 1].map(i => Math.hypot(...v[i].map((q, j) => q - o.mid[j])))); if (this.nodes.size > 6000) this.nodes.clear(); this.nodes.set(k, o); return o; }
  // the pieces to show for a view half as wide as w and as high as h: split until a dot of the piece is no larger than one of the screen
  pick(b, w, h, dots, more = 0, wide = 1, lift = 0) {
    const out = [], go = o => { const x = dot(o.mid, b.E), y = dot(o.mid, b.N), z = dot(o.mid, b.T), r = o.far * 1.05; if (z < -r || Math.abs(x) > w * wide + r || Math.abs(y + lift) > h * wide + r) return; const size = Math.sqrt(Math.PI / 3) / 2 ** o.L / EDGE * dots; if (size > 1.15 / 2 ** more && o.L < this.deep) { let any = false; for (let c = 0; c < 4; c++) if (this.index[o.L + 1]?.has(o.n * 4 + c)) any = true; if (any) { for (let c = 0; c < 4; c++) if (this.index[o.L + 1].has(o.n * 4 + c)) go(this.node(o.L + 1, o.n * 4 + c)); else if (!out.includes(o)) out.push(o); return; } } out.push(o); };
    for (let f = 0; f < 12; f++) go(this.node(0, f)); return out.sort((p, q) => Math.hypot(dot(p.mid, b.E), dot(p.mid, b.N)) - Math.hypot(dot(q.mid, b.E), dot(q.mid, b.N)));
  }
  draw() { if (this.due || this.over) return; this.due = requestAnimationFrame(() => { this.due = 0; this.paint(); }); }
  end() { this.over = true; cancelAnimationFrame(this.due); clearTimeout(this.later); for (const t of this.has.values()) t.stop?.abort(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  // view: E, N, T: right, up and toward us, and S: to the Sun, as directions on the world (z: its north pole, x: longitude 0); half: how many of its radii fit in half the width; lift: how far above the middle it is, in radii; whole: lit all over; dim: how much one sees of the dark side; eclipse: where the Earth is, as it is seen from us, the line of its shadow, and how wide that is, full and in part; moved: by the visitor; goal: the view it is on its way to, if any
  show(view) { this.view = view; cancelAnimationFrame(this.due); this.due = 0; this.paint(); }
  paint() {
    const { canvas: c, gl: g } = this, d = Math.min(2, Math.max(1, devicePixelRatio || 1)), W = c.clientWidth, H = c.clientHeight; if (!W || !H || !this.start || !this.view || this.over) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } const b = this.view, w = b.half, h = w * H / W, dots = W * d / w / 2; this.now = performance.now();
    g.viewport(0, 0, c.width, c.height); g.clearColor(.012, .024, .059, 1); g.clear(g.COLOR_BUFFER_BIT); g.uniform3f(this.u.size, w, h, b.lift); g.uniform1f(this.u.whole, b.whole ? 1 : 0); g.uniform1f(this.u.dim, b.dim); g.uniform2fv(this.u.shade, b.eclipse?.shade ?? [0, 0]); if (b.eclipse) { g.uniform3fv(this.u.earth, b.eclipse.earth); g.uniform3fv(this.u.axis, b.eclipse.axis); } g.enable(g.CULL_FACE); g.cullFace(g.BACK); g.frontFace(g.CW); const see = this.index ? this.pick(b, w, h, dots / (b.goal ? 2 : 1), 0, 1, b.lift) : Array.from({ length: 12 }, (_, f) => this.node(0, f));
    // what is drawn, from below: for every piece in view what stands in for it (the piece above it, and while it comes in the ones below it that were there before), then the piece
    // itself, melting in. A seam between levels shows what is under it
    const list = [], still = new Map(), coarse = Math.sqrt(Math.PI / 3) / 512 * dots < 1.3; let melting = false;      // coarse: the starting picture is sharp enough
    for (const o of see) {
      const k = o.k, t = o.L === 0 && coarse ? null : this.has.get(k); if (t?.tex) { const s = this.since.get(k) ?? this.now; still.set(k, s); t.seen = this.now; const a = this.calm ? 1 : clamp((this.now - s) / MELT, 0, 1); list.push([o.L, o, [o.L, o.n, t.tex], a]); if (a < 1) { melting = true; if (o.L < this.deep) for (let c = 0; c < 4; c++) { const q = this.has.get(`${o.L + 1}/${o.n * 4 + c}`); if (q?.tex) { q.seen = this.now; list.push([o.L - .5, this.node(o.L + 1, o.n * 4 + c), [o.L + 1, o.n * 4 + c, q.tex], 1]); } } } }
      let L = o.L - (t?.tex ? 1 : 0), n = t?.tex ? Math.floor(o.n / 4) : o.n, q = null; if (t !== null) for (; L >= 0; L--, n = Math.floor(n / 4)) { q = this.has.get(`${L}/${n}`); if (q?.tex) break; q = null; } if (q) q.seen = this.now; list.push([q ? L - .6 : -1, o, q && [L, n, q.tex], 1]);
    } this.since = still;
    const show = (o, tex, part, a) => { const p = new Float32Array(o.v.length * 4); for (let i = 0; i < o.v.length; i++) { const v = o.v[i]; p[i * 4] = dot(v, b.E); p[i * 4 + 1] = dot(v, b.N); p[i * 4 + 2] = dot(v, b.T); p[i * 4 + 3] = dot(v, b.S); } g.bindBuffer(g.ARRAY_BUFFER, this.place); g.bufferData(g.ARRAY_BUFFER, p, g.STREAM_DRAW); g.bindTexture(g.TEXTURE_2D, tex); g.uniform4f(this.u.part, ...part); g.uniform1f(this.u.much, a); a < 1 ? g.enable(g.BLEND) : g.disable(g.BLEND); g.drawElements(g.TRIANGLES, GRID * GRID * 6, g.UNSIGNED_SHORT, 0); };
    for (const [, o, q, a] of list.sort((x, y) => x[0] - y[0])) if (q) { const k = 2 ** (o.L - q[0]), fx = o.x % k, fy = o.y % k; show(o, q[2], [fy / k, fx / k, 1 / k, 1 / k], a); } else { const s = 2 ** -o.L, e = .5 / 512; show(o, this.start, [(o.f % 3 + e + o.y * s * (1 - 2 * e)) / 3, (Math.floor(o.f / 3) + e + o.x * s * (1 - 2 * e)) / 4, s / 3 * (1 - 2 * e), s / 4 * (1 - 2 * e)], 1); }
    if (melting) this.draw();
    if (this.index) this.ask(see.filter(o => o.L || !coarse), b, w, h, dots);
  }
  // the size of a dot of the sharpest there is in view, in radii: how far it makes sense to go in
  sharpest() { if (!this.index || !this.view) return 1; const b = this.view, w = b.half, h = w * this.canvas.clientHeight / this.canvas.clientWidth; return Math.sqrt(Math.PI / 3) / 2 ** Math.max(0, ...this.pick(b, w * .6, h * .6, 1e12, 0, 1, b.lift).map(o => o.L)) / EDGE; }
  ask(see, b, w, h, dots) {
    const need = new Map(), add = (o, p) => { const k = o.k; if (!this.has.has(k) && !need.has(k)) need.set(k, [o, p]); const t = this.has.get(k); if (t) t.seen = Math.max(t.seen, this.now - p); };
    // on the way to a place: what is there, sharp, and only coarse pieces of what one passes. Else what is in view, and under it a wider piece if nothing is there yet
    if (b.goal) { const q = b.goal, k = q.half / w; for (const o of this.pick(q, w * k, h * k, dots / k, 0, 1, q.lift).slice(0, 14)) { add(o, 1); if (o.L > 4) add(this.node(o.L - 2, Math.floor(o.n / 16)), 0); } }
    for (const o of see) { add(o, b.goal ? 2 : 0); if (o.L > 2 && !b.goal) { let any = false; for (let L = o.L, n = o.n; L > 0 && !any; L--, n = Math.floor(n / 4)) any = !!this.has.get(`${L}/${n}`)?.tex; if (!any) add(this.node(o.L - 2, Math.floor(o.n / 16)), -1); } }
    // once it rests: the next level in the middle, and a little beyond the edges
    this.stirred ||= b.moved; const view = `${b.T},${w}`; if (view !== this.was) { this.was = view; this.rest = this.now; clearTimeout(this.later); if (this.stirred) this.later = setTimeout(() => this.draw(), 750); }
    if (this.stirred && !b.goal && this.now - this.rest > 700 && ![...need.values()].some(x => x[1] <= 0)) { for (const o of this.pick(b, w * .3, h * .3, dots, 1, 1, b.lift).slice(0, 4)) add(o, 5); for (const o of this.pick(b, w, h, dots, 0, 1.12, b.lift).slice(0, 14)) add(o, 8); }
    for (const [k, t] of this.has) if (!t.tex && t.stop && !see.some(o => o.k === k) && t.seen < this.now - 400) { t.stop.abort(); this.has.delete(k); this.busy--; }      // no longer wanted
    for (const [k, [o, p]] of [...need].sort((x, y) => x[1][1] - y[1][1])) { if (this.busy >= (p <= 0 ? 12 : 4)) break; this.fetch(k, o, this.now - p); }
    if (this.has.size > this.room) for (const [k, t] of [...this.has].filter(x => x[1].tex && x[1].seen < this.now - 50).sort((x, y) => x[1].seen - y[1].seen).slice(0, this.has.size - this.room)) { this.gl.deleteTexture(t.tex); this.has.delete(k); }
  }
  async fetch(k, o, seen) {
    const t = { seen, stop: new AbortController() }; this.has.set(k, t); this.busy++;
    try { const im = await this.load(`${this.base}/${k}.avif${this.mark}`, t.stop.signal); if (this.has.get(k) !== t || this.over) return; t.tex = this.texture(im); im.close?.(); this.busy--; }
    catch (e) { if (this.has.get(k) !== t) return; this.busy--; setTimeout(() => { if (this.has.get(k) === t) { this.has.delete(k); this.draw(); } }, 4000); } this.draw();
  }
}
