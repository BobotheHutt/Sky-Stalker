// A world drawn from pieces at many levels, made by tools/mars-tiles.py: the ball is cut in 12 faces, each in 4, and so on (HEALPix). What is in view is drawn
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
layout(location=0) in vec3 at; layout(location=1) in vec2 uv; uniform vec2 size; uniform vec4 part; out vec2 q; out float up; void main() { q = part.xy + uv * part.zw; up = at.z; gl_Position = vec4(at.xy / size, 0., 1.); }`, PIXEL = `#version 300 es
precision highp float; in vec2 q; in float up; uniform sampler2D pic; out vec4 color; void main() { color = vec4(texture(pic, q).rgb * (.63 + .4 * max(up, 0.)), 1.); }`;
const GRID = 16, EDGE = 1024;
export class Tiles {
  // canvas; base: where the pieces are; R: the radius in meters; lon, lat, and across: the radii the canvas is wide
  constructor(canvas, base, { R, lon = 0, lat = 0, across = 4, onDraw } = {}) {
    Object.assign(this, { canvas, base, R, lon, lat, across, onDraw, has: new Map(), nodes: new Map(), set: '', busy: 0, came: 0, bytes: 0, heading: 0 }); const g = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true }), p = g.createProgram();
    for (const [k, s] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, PIXEL]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.linkProgram(p); g.useProgram(p); this.u = { size: g.getUniformLocation(p, 'size'), part: g.getUniformLocation(p, 'part') };
    const uv = [], ix = []; for (let i = 0; i <= GRID; i++) for (let j = 0; j <= GRID; j++) uv.push(j / GRID, i / GRID); for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) { const a = i * (GRID + 1) + j; ix.push(a, a + 1, a + GRID + 1, a + 1, a + GRID + 2, a + GRID + 1); }
    this.place = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.place); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(uv), g.STATIC_DRAW); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), g.STATIC_DRAW); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    this.phone = matchMedia('(pointer: coarse)').matches; this.room = this.phone ? 30 : 110; this.ready = this.open(); new ResizeObserver(() => this.draw()).observe(canvas);
  }
  async open() {
    const index = fetch(`${this.base}/index.json`).then(r => r.json()); const im = await this.load(`${this.base}/start.avif`), g = this.gl; this.start = this.texture(im); im.close?.(); this.draw(); const j = await index; this.index = Object.fromEntries(Object.entries(j).map(([L, l]) => [L, unpack(l)])); this.deep = Math.max(...Object.keys(j)); this.draw();
  }
  async load(url, signal) { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(r.status); const b = await r.blob(); this.bytes += b.size; return createImageBitmap(b, { colorSpaceConversion: 'none' }); }
  texture(im) { const g = this.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); const a = this.soft ??= g.getExtension('EXT_texture_filter_anisotropic') ?? 0; if (a) g.texParameterf(g.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
  basis(lon = this.lon, lat = this.lat) { const a = lon * RAD, b = lat * RAD, T = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)], E = [-Math.sin(a), Math.cos(a), 0]; return { T, E, N: [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)] }; }
  // the corners of a piece and its points, as directions: kept, since they never change
  node(L, n) { const k = `${L}/${n}`; let o = this.nodes.get(k); if (o) return o; const f = Math.floor(n / 4 ** L), [x, y] = spread(n - f * 4 ** L), s = 2 ** -L, v = []; for (let i = 0; i <= GRID; i++) for (let j = 0; j <= GRID; j++) v.push(onBall(f, (x + i / GRID) * s, (y + j / GRID) * s)); o = { k, L, n, f, x, y, v, mid: v[(GRID + 1) * GRID / 2 + GRID / 2] }; o.far = Math.max(...[0, GRID, v.length - 1 - GRID, v.length - 1].map(i => Math.hypot(...v[i].map((q, j) => q - o.mid[j])))); if (this.nodes.size > 6000) this.nodes.clear(); this.nodes.set(k, o); return o; }
  // the pieces to show for a view half as wide as w and as high as h: split until a dot of the piece is no larger than one of the screen
  pick(b, w, h, dots, more = 0, wide = 1) {
    const out = [], go = o => { const x = dot(o.mid, b.E), y = dot(o.mid, b.N), z = dot(o.mid, b.T), r = o.far * 1.05; if (z < -r || Math.abs(x) > w * wide + r || Math.abs(y) > h * wide + r) return; const size = Math.sqrt(Math.PI / 3) / 2 ** o.L / EDGE * dots; if (size > 1.15 / 2 ** more && o.L < this.deep) { let any = false; for (let c = 0; c < 4; c++) if (this.index[o.L + 1]?.has(o.n * 4 + c)) any = true; if (any) { for (let c = 0; c < 4; c++) if (this.index[o.L + 1].has(o.n * 4 + c)) go(this.node(o.L + 1, o.n * 4 + c)); else if (!out.includes(o)) out.push(o); return; } } out.push(o); };
    for (let f = 0; f < 12; f++) go(this.node(0, f)); return out.sort((p, q) => Math.hypot(dot(p.mid, b.E), dot(p.mid, b.N)) - Math.hypot(dot(q.mid, b.E), dot(q.mid, b.N)));
  }
  draw() { if (this.due || this.over) return; this.due = requestAnimationFrame(() => { this.due = 0; this.paint(); }); }
  end() { this.over = true; cancelAnimationFrame(this.due); }
  paint() {
    const { canvas: c, gl: g } = this, d = Math.min(2, Math.max(1, devicePixelRatio || 1)), W = c.clientWidth, H = c.clientHeight; if (!W || !H || !this.start) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } const b = this.basis(), w = this.across / 2, h = w * H / W, dots = W * d / this.across; this.now = performance.now();
    g.viewport(0, 0, c.width, c.height); g.clearColor(.012, .024, .059, 1); g.clear(g.COLOR_BUFFER_BIT); g.uniform2f(this.u.size, w, h); g.enable(g.CULL_FACE); g.cullFace(g.BACK); g.frontFace(g.CW); const see = this.index ? this.pick(b, w, h, dots) : Array.from({ length: 12 }, (_, f) => this.node(0, f));
    // the pieces that are here, and what stands in for the others; a seam between levels shows what is under it
    const coarse = Math.sqrt(Math.PI / 3) / 512 * dots < 1.3, under = new Map(), over = [];      // coarse: the starting picture is sharp enough
     let waiting = 0; for (const o of see) { const t = this.has.get(this.set + o.k); if (o.L === 0 && coarse) { under.set(o, null); continue; } if (t?.tex) { t.seen = this.now; over.push([o, t.tex]); } else waiting++; if (!t?.tex || o.L) { let L = o.L - (t?.tex ? 1 : 0), n = t?.tex ? Math.floor(o.n / 4) : o.n; for (; L >= 0; L--, n = Math.floor(n / 4)) { const q = this.has.get(`${this.set}${L}/${n}`); if (q?.tex) { q.seen = this.now; under.set(o, [L, n, q.tex]); break; } } if (L < 0) under.set(o, null); } }
    const show = (o, tex, part) => { const a = new Float32Array(o.v.length * 3); for (let i = 0; i < o.v.length; i++) { const v = o.v[i]; a[i * 3] = dot(v, b.E); a[i * 3 + 1] = dot(v, b.N); a[i * 3 + 2] = dot(v, b.T); } g.bindBuffer(g.ARRAY_BUFFER, this.place); g.bufferData(g.ARRAY_BUFFER, a, g.STREAM_DRAW); g.bindTexture(g.TEXTURE_2D, tex); g.uniform4f(this.u.part, ...part); g.drawElements(g.TRIANGLES, GRID * GRID * 6, g.UNSIGNED_SHORT, 0); };
    // coarse to fine, by the level of the picture: a piece of which only some parts come finer lies under those parts
    const list = [...[...under].map(([o, q]) => [q ? q[0] : -1, o, q]), ...over.map(([o, t]) => [o.L, o, [o.L, o.n, t]])].sort((x, y) => x[0] - y[0] || x[1].L - y[1].L);
    for (const [, o, q] of list) if (q) { const k = 2 ** (o.L - q[0]), fx = o.x % k, fy = o.y % k; show(o, q[2], [fy / k, fx / k, 1 / k, 1 / k]); } else { const s = 2 ** -o.L, e = .5 / 512; show(o, this.start, [(o.f % 3 + e + o.y * s * (1 - 2 * e)) / 3, (Math.floor(o.f / 3) + e + o.x * s * (1 - 2 * e)) / 4, s / 3 * (1 - 2 * e), s / 4 * (1 - 2 * e)]); }
    if (this.index) this.ask(see.filter(o => o.L || !coarse), b, w, h, dots); const last = see.length ? Math.min(...see.filter((_, i) => i < 4).map(o => o.L)) : 0; this.onDraw?.({ waiting, pieces: see.length, level: Math.max(0, ...see.map(o => o.L)), low: last, meters: this.R / dots, came: this.came, bytes: this.bytes, asked: this.busy });
  }
  use(set, index) { this.set = set; this.index = index; this.deep = Math.max(...Object.keys(index)); this.draw(); }
  // the sharpest there is in view, as meters a dot: how far it makes sense to go in
  sharpest() { if (!this.index) return 1e4; const b = this.basis(), w = this.across / 2, h = w * this.canvas.clientHeight / this.canvas.clientWidth, l = this.pick(b, w * .6, h * .6, 1e12); return this.R * Math.sqrt(Math.PI / 3) / 2 ** Math.max(0, ...l.map(o => o.L)) / EDGE; }
  ask(see, b, w, h, dots) {
    const need = new Map(), add = (o, p) => { const k = this.set + o.k; if (!this.has.has(k) && !need.has(k)) need.set(k, [o, p]); const t = this.has.get(k); if (t) t.seen = Math.max(t.seen, this.now - p); };
    for (const o of see) { add(o, 0); if (o.L > 1) add(this.node(o.L - 1, Math.floor(o.n / 4)), see.some(q => this.has.get(this.set + q.k)?.tex) ? 3 : -1); }
    const view = `${this.lon},${this.lat},${this.across}`; this.first ??= view; this.stirred ||= view !== this.first;      // nothing ahead of time until the visitor does something
    if (this.goal) { const { lon, lat, across } = this.goal, k = across / this.across; for (const o of this.pick(this.basis(lon, lat), w * k, h * k, dots / k).slice(0, 16)) { for (let q = o; q.L > 1; q = this.node(q.L - 1, Math.floor(q.n / 4))) if (q === o || q.L % 2) add(q, 1); } }      // on the way to a place: that first
    if (this.stirred && ![...need.values()].some(x => x[1] <= 0)) { if (this.heading >= 0) for (const o of this.pick(b, w * .6, h * .6, dots, 1).slice(0, 8)) add(o, 5); for (const o of this.pick(b, w, h, dots, 0, 1.35).slice(0, 24)) add(o, 8); if (this.heading < 0) for (const o of see) if (o.L > 0) add(this.node(o.L - 1, Math.floor(o.n / 4)), 4); }
    for (const [k, t] of this.has) if (!t.tex && t.stop && !see.some(o => this.set + o.k === k) && t.seen < this.now - 400) { t.stop.abort(); this.has.delete(k); this.busy--; }      // no longer wanted
    for (const [k, [o, p]] of [...need].sort((x, y) => x[1][1] - y[1][1])) { if (this.busy >= (p <= 0 ? 12 : 4)) break; this.fetch(k, o, this.now - p); }
    if (this.has.size > this.room) for (const [k, t] of [...this.has].filter(x => x[1].tex && x[1].seen < this.now - 50).sort((x, y) => x[1].seen - y[1].seen).slice(0, this.has.size - this.room)) { this.gl.deleteTexture(t.tex); this.has.delete(k); }
  }
  async fetch(k, o, seen) {
    const t = { seen, stop: new AbortController() }; this.has.set(k, t); this.busy++;
    try { const im = await this.load(`${this.base}/${k}.avif`, t.stop.signal); if (this.has.get(k) !== t || this.over) return; t.tex = this.texture(im); im.close?.(); this.came++; this.busy--; }
    catch (e) { if (this.has.get(k) !== t) return; this.busy--; setTimeout(() => { if (this.has.get(k) === t) { this.has.delete(k); this.draw(); } }, 4000); } this.draw();
  }
}
