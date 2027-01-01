// The sky as you see it standing outside: horizon at the bottom, the real stars, Moon and planets for one place and moment.
// Positions come from the same makeSky() as the list, so a picture and a line of text cannot disagree.
import * as A from './vendor/astronomy.js';
import { darkness, DARKSITE } from './see.js';
import { along } from './station.js';
import { stand } from './comet.js';
import { figures, figureOf, skyColor } from './figures.js';

const NEAR = 24, WIDE = 150;                                    // how much of the sky fits across the view, in degrees, at the closest and the widest
const RAD = Math.PI / 180, TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const vec = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
export const hor = (az, alt) => [Math.cos(alt * RAD) * Math.cos(az * RAD), -Math.cos(alt * RAD) * Math.sin(az * RAD), Math.sin(alt * RAD)];   // x north, y west, z up
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const n = Math.hypot(...a); return a.map(x => x / n); };
export const turn = (m, v) => [0, 1, 2].map(j => m[0][j] * v[0] + m[1][j] * v[1] + m[2][j] * v[2]);
const PLANETS = { Mercury: ['#d8cfc4', 3.2], Venus: ['#fffbe8', 5.6], Mars: ['#ff9a68', 4.2], Jupiter: ['#ffeccb', 5], Saturn: ['#f1d79a', 4] };
const WINDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// colors by the Sun's height: overhead, and near the horizon
const SKY = [[-18, [5, 8, 20], [17, 26, 48]], [-12, [9, 16, 38], [32, 46, 82]], [-6, [22, 36, 78], [112, 92, 124]], [-1, [48, 74, 130], [214, 146, 108]], [6, [62, 112, 176], [168, 196, 216]], [20, [52, 112, 190], [150, 194, 228]]];
function skyColors(sun) {
  const s = clamp(sun, -18, 20); let i = 1; while (SKY[i][0] < s) i++;
  const t = (s - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]), mix = k => SKY[i - 1][k].map((x, n) => Math.round(x + (SKY[i][k][n] - x) * t)); return [mix(1), mix(2)];
}
export const horizonColor = sun => `rgb(${skyColors(sun)[1]})`;
const starColor = bv => bv < 0 ? '#c3d3ff' : bv < .3 ? '#e3eaff' : bv < .7 ? '#fffdf5' : bv < 1.1 ? '#ffeecb' : '#ffd2a1';

// Hills and a line of pines, the same every time: height in degrees at each half degree of compass
const LAND = Array.from({ length: 1441 }, (_, i) => {
  const a = i / 4 * RAD, hill = 1.7 + 1.1 * Math.sin(a * 3 + 1) + .7 * Math.sin(a * 7 + 2) + .3 * Math.sin(a * 17), woods = Math.sin(a * 5 + .6) + .5 * Math.sin(a * 11);
  const k = Math.floor(i / 6), rnd = Math.abs(Math.sin(k * 127.1) * 43758.5) % 1, tooth = 1 - Math.abs((i % 6) / 3 - 1);
  return Math.max(.5, hill + (woods > .1 ? tooth * (1.3 + 2.1 * rnd) * Math.min(1, woods) : 0));
});
LAND[1440] = LAND[0];

// ---- cloud: a field of soft shapes fixed to the sky, drifting with time. cover is the share of the sky it takes, thick how many magnitudes it dims
const HASH = Uint8Array.from({ length: 512 }, (_, i) => Math.abs(Math.sin((i % 256) * 127.1 + 3) * 43758.5) % 1 * 256), fade = t => t * t * (3 - 2 * t);
function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z), h = (a, b, c) => HASH[(HASH[(HASH[(X + a) & 255] + Y + b) & 255] + Z + c) & 255] / 255, m = (a, b, t) => a + (b - a) * t; return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w); }
// the clouds lie on a flat sheet overhead, so they crowd together toward the horizon as real ones do
function shape(v, drift, wispy) { const k = 1 / (v[2] + .22), x = v[0] * k * (wispy ? 2.6 : 1.7) + drift, y = v[1] * k * (wispy ? 1.1 : 1.7) + drift * .3; return .5 * noise(x, y, 1) + .27 * noise(x * 2.1, y * 2.1, 5) + .15 * noise(x * 4.3, y * 4.3, 9) + .08 * noise(x * 8.7, y * 8.7, 2); }
const LEVEL = [false, true].map(w => { const a = []; for (let i = 0; i < 4000; i++) { const z = (i + .5) / 4000, r = Math.sqrt(1 - z * z), t = i * 2.39996; a.push(shape([r * Math.cos(t), r * Math.sin(t), z], 0, w)); } return a.sort((p, q) => q - p); });
// as the eye sees it: every star and planet is a point, and its brightness sets both how large and how strong the point is
const point = (m, grow) => ({ r: clamp(1.9 - m * .3, .6, 2.8) * Math.sqrt(grow), a: clamp(10 ** (-.11 * (m - 2)), .3, 1) }), PALE = { Venus: '#fffdf4', Jupiter: '#fff6e4', Mars: '#ffd9bd', Saturn: '#fff0d2', Mercury: '#fff3e2' };
export class SkyView {
  constructor(canvas, onMove, onTap) {
    Object.assign(this, { c: canvas, g: canvas.getContext('2d'), onMove, onTap, show: {}, marks: [], picked: null, cover: null, az: 180, alt: 30, fov: 100, t: Date.now(), data: null, sky: null, pad: 110, low: 5 });
    new ResizeObserver(() => { this.size(); this.draw(); }).observe(canvas); this.size(); this.input();
  }
  size() { const r = this.c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.g.setTransform(d, 0, 0, d, 0, 0); }
  setStars(d) { this.data = { stars: d.stars.map(s => ({ v: vec(s[0], s[1]), m: s[2], c: starColor(s[3]), n: s[4] })), lines: d.lines.map(l => { const o = []; o.con = d.cons[l[0]][4]; for (let i = 1; i < l.length; i += 2) o.push(vec(l[i], l[i + 1])); return o; }), cons: d.cons.map(c => ({ v: vec(c[0], c[1]), n: c[2], r: c[3], id: c[4] })), rank: {} }; for (const c of this.data.cons) { const f = figureOf(c.id); this.data.rank[f] = Math.min(this.data.rank[f] ?? 9, c.r); } this.draw(); }
  get scale() { return Math.max(this.w, this.h) / 2 / (2 * Math.tan(this.fov * RAD / 4)); }                // pixels per radian at the middle
  level(fov = this.fov) { const s = Math.max(this.w, this.h) / 2 / (2 * Math.tan(fov * RAD / 4)); return clamp(2 * Math.atan((this.h / 2 - this.pad - 34) / s / 2) / RAD, 6, 60); }   // looking up just enough to keep the horizon at the bottom
  look(az, alt, fov = this.fov, fly = true) {
    cancelAnimationFrame(this.raf); fov = clamp(fov, NEAR, WIDE); alt = clamp(alt, this.low, 89); const a = { az: this.az, alt: this.alt, fov: this.fov }, d = ((az - a.az + 540) % 360 + 360) % 360 - 180;
    const put = k => { this.az = (a.az + d * k + 360) % 360; this.alt = a.alt + (alt - a.alt) * k; this.fov = a.fov + (fov - a.fov) * k; this.draw(); this.onMove?.(); };
    if (!fly || matchMedia('(prefers-reduced-motion: reduce)').matches) return put(1);
    const t0 = performance.now(), step = n => { const x = clamp((n - t0) / 900, 0, 1); put(x * x * (3 - 2 * x)); if (x < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  // the city lights to draw: none, or those of the place; and how strongly they tint the sky, 0 to 1
  city() { return this.show.site === 'dark' ? DARKSITE : this.sky.glow ?? DARKSITE; }
  haze() { return clamp(Math.log10(this.city()) / 1.6, 0, 1); }
  // the horizon does not climb up the screen while zooming out: the view tilts up instead, unless it was already looking down at the ground
  tilt(f, was, alt = this.alt) { return f > was.fov && was.alt > this.level(was.fov) - 1 ? Math.max(alt, this.level(f)) : alt; }
  zoom(k) { const f = clamp(this.fov * k, NEAR, WIDE), level = Math.abs(this.alt - this.level()) < 1; this.look(this.az, level ? this.level(f) : this.tilt(f, this), f); }

  basis() { const a = this.az * RAD, e = this.alt * RAD, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); return { f: [ce * ca, -ce * sa, se], r: [-sa, -ca, 0], u: [-se * ca, se * sa, ce], s: this.scale, x: this.w / 2, y: this.h / 2 }; }
  put(v, back = -.92) { const b = this.b, d = dot(b.f, v); if (d < back) return null; const k = 2 * b.s / (1 + d); return [b.x + k * dot(b.r, v), b.y - k * dot(b.u, v)]; }
  // 0 to 1: how far into cloud a direction is
  cloudAt(v) { const c = this.sheet; if (!c || v[2] < -.05) return 0; const w = c.wispy, f = (w < 1 ? (1 - w) * (shape(v, c.drift, false) - c.level[0]) : 0) + (w ? w * (shape(v, c.drift, true) - c.level[1]) : 0); return c.cover >= .97 ? .85 + .15 * clamp(f / .3, 0, 1) : clamp(f / c.soft + .5, 0, 1); }
  sheetPaint(sun, moon) {
    const c = this.sheet, k = 5, W = Math.ceil(this.w / k), H = Math.ceil(this.h / k), o = this.off ??= document.createElement('canvas'); o.width = W; o.height = H; const q = o.getContext('2d'), im = q.createImageData(W, H), b = this.b, full = 1 - 10 ** (-.4 * c.thick * .45), glow = this.haze(), day = clamp((sun + 8) / 14, 0, 1), lit = moon.alt > 0 ? moon.lit * Math.min(1, moon.alt / 25) : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x * k + k / 2 - b.x) / b.s, w = (b.y - y * k - k / 2) / b.s, n = Math.hypot(u, w) || 1e-9, a = 2 * Math.atan(n / 2), z = Math.sin(a) / n, ca = Math.cos(a), v = [b.f[0] * ca + z * (u * b.r[0] + w * b.u[0]), b.f[1] * ca + z * (u * b.r[1] + w * b.u[1]), b.f[2] * ca + z * w * b.u[2]]; const d = this.cloudAt(v); if (!d) continue;
      const near = lit * Math.max(0, v[0] * moon.v[0] + v[1] * moon.v[1] + v[2] * moon.v[2]) ** 60, i = (y * W + x) * 4, base = [26, 32, 46].map((p, j) => p + [46, 34, 14][j] * glow + [30, 34, 44][j] * lit * .45 + [150, 146, 128][j] * near * (c.thick < 3 ? .8 : .35) + ([196, 206, 218][j] - p) * day);
      im.data[i] = base[0]; im.data[i + 1] = base[1]; im.data[i + 2] = base[2]; im.data[i + 3] = 255 * Math.min(.97, full * d ** .8);
    }
    q.putImageData(im, 0, 0); this.g.imageSmoothingEnabled = true; this.g.imageSmoothingQuality = 'high'; this.g.drawImage(o, 0, 0, W * k, H * k);
  }
  // where a direction is on the screen, now or once the view has turned to where it is going
  where({ az, alt }, to = {}) { const was = [this.az, this.alt, this.fov, this.b]; Object.assign(this, to); this.b = this.basis(); const p = this.put(hor(az, alt)); [this.az, this.alt, this.fov, this.b] = was; return p; }
  // the direction under a point of the screen: compass bearing and height
  from(x, y) { const b = this.basis(), u = (x - b.x) / b.s, v = (b.y - y) / b.s, n = Math.hypot(u, v) || 1e-9, c = 2 * Math.atan(n / 2), k = Math.sin(c) / n, w = b.f.map((f, i) => f * Math.cos(c) + k * (u * b.r[i] + v * b.u[i])); return [(Math.atan2(-w[1], w[0]) / RAD + 360) % 360, Math.asin(clamp(w[2], -1, 1)) / RAD]; }
  inside(p, m = 0) { return p && p[0] > -m && p[1] > -m && p[0] < this.w + m && p[1] < this.h + m; }

  // where things stand now: { name: { v, alt, az, ... } }
  bodies() {
    const at = b => { const p = this.sky.at(b, this.t); return { ...p, v: hor(p.az, p.alt) }; };
    return Object.fromEntries(['Sun', 'Moon', ...Object.keys(PLANETS)].map(b => [b, at(b)]));
  }
  draw() { if (this.busy) return; this.busy = true; requestAnimationFrame(() => { this.busy = false; if (this.sky && this.w) this.paint(); }); }
  paint() {
    const { g, w, h } = this; this.b = this.basis(); this.labels = []; this.hits = []; this.segs = []; this.seat = {}; this.up = this.marks.filter(k => k.from <= this.t && this.t <= k.to);
    const B = this.bodies(), sun = B.Sun.alt, time = A.MakeTime(new Date(this.t)), rot = A.Rotation_EQJ_HOR(time, this.sky.obs).rot, lim = darkness(this.sky, this.t, this.city());
    // the sky itself: darker overhead, lighter toward the horizon, warm where the Sun is close to it
    const [top, low] = skyColors(sun), floor = this.put(hor(this.az, 0)), up = this.put(hor(this.az, Math.min(89.9, this.alt + 40))) ?? [0, 0], gr = g.createLinearGradient(0, floor[1], 0, Math.min(up[1], floor[1] - 80));
    gr.addColorStop(0, `rgb(${low})`); gr.addColorStop(.45, `rgb(${low.map((x, i) => Math.round(x * .35 + top[i] * .65))})`); gr.addColorStop(1, `rgb(${top})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (sun > -16 && sun < 8) { const p = this.put(hor(B.Sun.az, 0)); if (p) { const R = this.b.s * 1.1, a = .55 * (1 - Math.abs(sun + 3) / 13), s = g.createRadialGradient(...p, 0, ...p, R); s.addColorStop(0, `rgba(255,170,104,${clamp(a, 0, 1)})`); s.addColorStop(1, 'rgba(255,150,110,0)'); g.fillStyle = s; g.fillRect(0, 0, w, h); } }
    const town = .34 * this.haze(); if (town && sun < -4) { const q = g.createLinearGradient(0, floor[1], 0, floor[1] - this.b.s * 1.2); q.addColorStop(0, `rgba(214,170,120,${town})`); q.addColorStop(1, `rgba(120,110,120,${town * .35})`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    this.sheet = null; if (this.show.clouds && this.cover && this.cover.cover >= 3) { const c = this.cover.cover / 100, thick = this.cover.thick ?? 6, w = clamp((4 - thick) / 2.5, 0, 1); this.sheet = { cover: c, thick, wispy: w, drift: this.t / 36e5 % 200 * .9, soft: .09 + .07 * w, level: [0, 1].map(k => LEVEL[k][Math.min(3999, Math.floor(c * 4000))]) }; }
    this.tint(rot, lim); if (this.data) this.milkyWay(rot, lim); if (this.sheet) this.sheetPaint(sun, { ...B.Moon, lit: A.Illumination('Moon', time).phase_fraction }); if (this.data) this.stars(rot, lim);
    for (const k of this.up) if (k.pole) this.aurora(k); else if (k.radiant) this.radiant(k);
    for (const k of this.marks) if (k.path) this.pass(k); else if (k.body === 'Apophis') this.rock(k); else if (k.days) this.comet(k, B.Sun);
    this.wanderers(B, sun, time); this.pairs(); this.spot(); this.names(); this.land(sun); this.compass(); this.turned?.(this.az, WINDS[Math.round(this.az / 45) % 8]);
  }
  milkyWay(rot, lim) {
    const a = clamp((lim - 4.9) / 1.5, 0, 1); if (!a) return; const { g } = this; this.gal ??= Array.from({ length: 180 }, (_, i) => { const l = i * 2, b = 3 * Math.sin(i * 2.4), m = A.Rotation_GAL_EQJ().rot, near = Math.cos(l * RAD); return { v: turn(m, vec(l, b)), k: .5 + .5 * Math.max(0, near) + .12 * Math.sin(i * 1.7), r: 7 + 5 * Math.max(0, near) }; });
    for (const s of this.gal) { const v = turn(rot, s.v); if (v[2] < -.1) continue; const p = this.put(v), R = s.r * RAD * this.b.s; if (!this.inside(p, R)) continue; const q = g.createRadialGradient(...p, 0, ...p, R); q.addColorStop(0, `rgba(176,190,226,${.085 * a * s.k})`); q.addColorStop(1, 'rgba(176,190,226,0)'); g.fillStyle = q; g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R); }
  }
  sight(rot) { return { w: this.w, h: this.h, d: this.c.width / this.w, basis: this.b, turn: rot }; }
  // soft color behind the stars, for looks; it fades with them in twilight, moonlight and city lights
  tint(rot, lim) {
    const a = clamp((lim - 3.5) / 2.5, 0, 1), c = a && this.show.color && !this.show.real && skyColor(this.sight(rot), A.Rotation_EQJ_GAL().rot); if (!c) return;
    const { g } = this; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.imageSmoothingQuality = 'high'; g.drawImage(...c, 0, 0, this.w, this.h); g.restore();
  }
  stars(rot, lim) {
    const { g, data } = this, shape = clamp((lim - 1.5) / 3, 0, 1);
    const hot = this.picked?.con, art = shape > 0 && figures(this.sight(rot), { picked: hot, all: this.show.all, glow: this.show.glow, rank: data.rank, fov: this.fov, redraw: () => this.draw() });
    if (art) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = shape; g.drawImage(art, 0, 0, this.w, this.h); g.restore(); }
    if (shape > 0 && (this.show.lines || hot)) for (const on of [false, true]) {
      g.strokeStyle = on ? 'rgba(255,212,103,.75)' : `rgba(150,176,226,${.36 * shape})`; g.lineWidth = on ? 1.8 : 1; g.beginPath();
      for (const l of data.lines) { if ((l.con === hot) !== on || (!on && !this.show.lines)) continue; let last = null; for (const s of l) { const v = turn(rot, s), p = v[2] > -.05 ? this.put(v) : null; if (p && last && (this.inside(p, 200) || this.inside(last, 200))) { g.moveTo(...last); g.lineTo(...p); this.segs.push([last, p, l.con]); } last = p; } } g.stroke();
    }
    if (shape > 0) for (const c of data.cons) { const on = c.id === hot; if (!on && (!this.show.names || c.r > (this.fov < 60 ? 3 : this.w < 600 ? 1 : 2))) continue; const v = turn(rot, c.v), p = v[2] > .08 && this.put(v); if (this.inside(p)) { this.labels.push({ p, t: c.n, o: on ? 1.5 : 3, c: on ? '#ffd467' : `rgba(168,190,232,${.85 * shape})`, f: 'italic 14px Georgia, serif', mid: true }); this.hits.push({ p, r: 26, z: 3, con: c }); } }
    const grow = clamp(Math.sqrt(100 / this.fov), .85, 1.7);
    for (const s of data.stars) {
      let a = clamp((lim - s.m) / 1.1, 0, 1); if (!a) break; const v = turn(rot, s.v); if (v[2] < -.02) continue; const p = this.put(v); if (!this.inside(p, 5)) continue; const veil = this.sheet ? this.sheet.thick * this.cloudAt(v) : 0;
      if (veil) { a = clamp((lim - s.m - veil) / 1.1, 0, 1); if (!a) continue; }
      const eye = this.show.real && point(s.m, grow), r = eye ? eye.r : Math.max(.55, 3 - s.m * .46) * grow; g.globalAlpha = a * (eye ? eye.a : s.m > 4 ? .75 : 1); g.fillStyle = s.c; if (r < 1) g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); else { g.beginPath(); g.arc(...p, r, 0, TAU); g.fill(); }
      if (s.n && a > .4) this.hits.push({ p, r: 14, z: 2, star: s }); if (this.show.stars && s.n && s.m < (this.fov < 60 ? 2.1 : 1.3)) this.labels.push({ p, t: s.n, o: 2, c: `rgba(214,222,240,${.85 * a})`, dx: r + 5 });
    }
    g.globalAlpha = 1;
  }
  radiant(k) {                                                 // where a shower's meteors come from, with streaks pointing away from it
    const { g } = this, [ra, dec] = k.radiant, q = this.sky.fixed(ra, dec, this.t), R = hor(q.az, q.alt), e1 = unit([-R[1], R[0], 0]), e2 = [R[1] * e1[2] - R[2] * e1[1], R[2] * e1[0] - R[0] * e1[2], R[0] * e1[1] - R[1] * e1[0]];
    const at = (d, a) => R.map((x, i) => x * Math.cos(d * RAD) + (e1[i] * Math.cos(a) + e2[i] * Math.sin(a)) * Math.sin(d * RAD));
    for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + .3, d = 10 + (i * 37 % 23), p = this.put(at(d, a)), e = this.put(at(d + 6 + i % 4 * 2, a)); if (!p || !e) continue; const l = g.createLinearGradient(...p, ...e); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, `rgba(255,250,228,${this.show.real ? .4 : .95})`); g.strokeStyle = l; g.lineWidth = this.show.real ? 1 : 2; g.beginPath(); g.moveTo(...p); g.lineTo(...e); g.stroke(); }
    const p = this.put(R); if (q.alt > 0 && this.inside(p)) { if (this.show.events) this.ring(p, 13, k.label, k); this.hits.push({ p, r: 12 * RAD * this.b.s, z: 1.5, mark: k }); }
  }
  comet(k, sun) {                                              // a soft spot with its tail away from the Sun. How bright it will be is not known, so it is always drawn faint
    const s = stand(k, this.t), at = s && this.sky.fixed(s.ra, s.dec, this.t); if (!at || at.alt < 1 || sun.alt > -6) return; const { g } = this, v = hor(at.az, at.alt), p = this.put(v); if (!this.inside(p, 10)) return;
    const S = hor(sun.az, sun.alt), d = v[0] * S[0] + v[1] * S[1] + v[2] * S[2], away = unit(v.map((x, i) => x * d - S[i])), L = (k.kind === 'eyes' ? 6 : 2) * RAD, end = this.put(v.map((x, i) => x * Math.cos(L) + away[i] * Math.sin(L))), r = this.show.real ? 2 : 3;
    if (end) { const l = g.createLinearGradient(...p, ...end); l.addColorStop(0, `rgba(214,228,255,${this.show.real ? .25 : .5})`); l.addColorStop(1, 'rgba(214,228,255,0)'); g.strokeStyle = l; g.lineWidth = r * 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p); g.lineTo(...end); g.stroke(); g.lineCap = 'butt'; }
    const q = g.createRadialGradient(...p, 0, ...p, r * 3.5); q.addColorStop(0, `rgba(228,238,255,${this.show.real ? .5 : .9})`); q.addColorStop(1, 'rgba(228,238,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(...p, r * 3.5, 0, TAU); g.fill(); this.hits.push({ p, r: 20, z: 1, mark: k }); if (this.show.events) this.ring(p, 15, k.label, k);
  }
  rock(k) {                                                    // the asteroid: a point as bright as it is, and dots where it was in the last hour
    const at = m => this.sky.at('Apophis', m), now = at(this.t); if (now.alt < 1 || now.mag > 7 || this.sky.at('Sun', this.t).alt > -4) return; const { g } = this, p = this.put(hor(now.az, now.alt));
    if (this.show.events) { g.fillStyle = 'rgba(255,212,103,.85)'; for (let n = 1; n <= 12; n++) { const s = at(this.t - n * 3e5), q = s.alt > 1 && s.mag < 7 && this.put(hor(s.az, s.alt)); if (this.inside(q)) { g.beginPath(); g.arc(...q, 1.9, 0, TAU); g.fill(); } } }
    if (!this.inside(p, 10)) return; const e = point(now.mag, 1.4), r = e.r * (this.show.real ? 1 : 1.5); g.globalAlpha = this.show.real ? e.a : 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(...p, r, 0, TAU); g.fill(); g.globalAlpha = 1; this.hits.push({ p, r: 20, z: 1, mark: k }); if (this.show.events) this.ring(p, r + 8, k.label, k);
  }
  pass(k) {                                                    // the space station: its way across, shown from a little before to a little after, and the light itself while it is up
    if (this.t < k.from - 12e5 || this.t > k.to + 12e5) return; const { g } = this;
    if (this.show.events) { g.strokeStyle = 'rgba(255,212,103,.75)'; g.lineWidth = this.picked?.id === k.id ? 3 : 1.8; g.setLineDash([7, 6]); g.beginPath(); let last = null; for (const s of k.path) { const p = this.put(hor(s.az, s.alt)); if (p && last) { g.moveTo(...last); g.lineTo(...p); } last = p; } g.stroke(); g.setLineDash([]); }
    const on = this.t >= k.from && this.t <= k.to, s = along(k, this.t), p = this.put(hor(s.az, s.alt)); if (!this.inside(p, 10)) return; this.hits.push({ p, r: 22, z: 1, mark: k });
    if (on) { const r = this.show.real ? 2.6 : 4.5, q = g.createRadialGradient(...p, 0, ...p, r * 4); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(...p, r * 4, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(...p, r, 0, TAU); g.fill(); }
    if (this.show.events) this.labels.push({ p: [p[0], p[1] + 22], t: k.label, o: 0, c: '#ffd467', f: '600 15px system-ui, sans-serif', mid: true });
  }
  // an event's own mark: always the same yellow ring and name, so it cannot be taken for a star
  ring(p, r, text, k) { const { g } = this; g.strokeStyle = '#ffd467'; g.lineWidth = this.picked?.id === k?.id ? 3.5 : 2; g.beginPath(); g.arc(...p, r, 0, TAU); g.stroke(); if (text) this.labels.push({ p, t: text, o: 0, c: '#ffd467', f: '600 15px system-ui, sans-serif', dx: r + 7 }); }
  // two bodies close together: one outline around both, and each keeps its own name beside it. Farther apart on the screen, a ring for each
  pairs() {
    if (!this.show.events) return; const { g } = this; for (const k of this.up) {
      if (k.e?.type !== 'pair') continue; const [a, b] = k.bodies.map(n => this.seat[n]); if (!a || !b) continue; const d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), far = d > 150, r = Math.max(a.r, b.r) + 9; g.strokeStyle = '#ffd467'; g.lineWidth = this.picked?.id === k.id ? 3.5 : 2; g.beginPath();
      if (far) for (const s of [a, b]) { g.moveTo(s.p[0] + s.r + 8, s.p[1]); g.arc(...s.p, s.r + 8, 0, TAU); } else { const t = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]); g.arc(...a.p, r, t + TAU / 4, t + TAU * .75); g.arc(...b.p, r, t - TAU / 4, t + TAU / 4); g.closePath(); } g.stroke();
      k.bodies.forEach((n, i) => { const s = [a, b][i]; if (this.picked?.id === n) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(...s.p, s.r + 4, 0, TAU); g.stroke(); } const other = [a, b][1 - i], left = !far && s.p[0] < other.p[0]; this.labels.push({ p: s.p, t: n, o: 0, c: '#ffd467', f: '600 15px system-ui, sans-serif', dx: (far ? s.r + 8 : r) + 7, left }); });
    }
  }
  // where the picked star or point is
  spot() { const v = this.picked?.star && turn(A.Rotation_EQJ_HOR(A.MakeTime(new Date(this.t)), this.sky.obs).rot, this.picked.star.v), p = v && v[2] > 0 && this.put(v); if (this.inside(p)) { const { g } = this; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(...p, 11, 0, TAU); g.stroke(); this.labels.push({ p, t: this.picked.star.n, o: 1, c: '#fff', dx: 16 }); } }
  aurora(k) {                                                  // a glow along the horizon toward the pole, stronger and higher with the chance
    const { g } = this, mid = k.pole === 'south' ? 180 : 0, top = 10 + 45 * k.strength; g.save(); g.globalCompositeOperation = 'lighter';
    const high = a => top * (.62 + .2 * Math.sin(a * .13 + 2) + .14 * Math.sin(a * .41)), foot = a => 1.5 + 2.5 * Math.sin(a * .07 + 1) ** 2;
    for (let a = -76; a < 76; a += 1.5) {                       // narrow curtains side by side, each fading upward
      const p = [hor(mid + a, foot(a)), hor(mid + a + 1.55, foot(a + 1.5)), hor(mid + a + 1.55, high(a + 1.5)), hor(mid + a, high(a))].map(v => this.put(v)); if (p.some(x => !x) || !p.some(x => this.inside(x, 60))) continue;
      const o = (this.show.real ? .25 : .62) * k.strength * Math.cos(a / 76 * 1.57) * (.55 + .45 * Math.sin(a * .9 + 3 * Math.sin(a * .17))), l = g.createLinearGradient(...p[0], ...p[3]); l.addColorStop(0, `rgba(80,230,150,${o * .3})`); l.addColorStop(.12, `rgba(90,240,160,${o})`); l.addColorStop(.5, `rgba(70,190,150,${o * .4})`); l.addColorStop(1, 'rgba(150,90,210,0)'); g.fillStyle = l; g.beginPath(); p.forEach((x, n) => n ? g.lineTo(...x) : g.moveTo(...x)); g.fill();
    }
    g.restore(); const p = this.put(hor(mid, top * .4)); if (this.inside(p)) { if (this.show.events) this.labels.push({ p, t: k.label, o: 0, c: '#ffd467', f: '600 15px system-ui, sans-serif', dx: 0 }); this.hits.push({ p, r: 20 * RAD * this.b.s, z: 1.5, mark: k }); }
  }
  wanderers(B, sun, time) {
    const { g } = this, on = n => this.up.find(k => k.bodies?.includes(n)), mark = n => this.show.events && on(n), pair = n => mark(n)?.e?.type === 'pair', lead = k => k.bodies[k.bodies.length - 1], hit = (n, p, r) => { const k = on(n); this.hits.push({ p, r, z: 1, ...(k ? { mark: k, body: n } : { body: n }) }); }, dark = sun < -1, moonR = Math.asin(1737.4 / B.Moon.km), real = moonR * this.b.s, R = Math.max(real, this.show.real ? 3 : this.w < 600 ? 9 : 11), wide = R / real;
    for (const [n, [color, r]] of Object.entries(PLANETS)) {
      if (!this.show.bodies && !on(n)) continue;
      const p = B[n].alt > 0 && dark && this.put(B[n].v); if (!this.inside(p, 10)) continue; const seen = this.sheet ? clamp((5.2 - A.Illumination(n, time).mag - this.sheet.thick * this.cloudAt(B[n].v)) / 3, 0, 1) : 1; const grow = clamp(Math.sqrt(100 / this.fov), .9, 1.5), eye = this.show.real && point(A.Illumination(n, time).mag, grow), q = eye ? eye.r : r * grow, c = eye ? PALE[n] : color;
      const s = g.createRadialGradient(...p, 0, ...p, q * 3.2); s.addColorStop(0, c); s.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = (eye ? .2 : .4) * seen; g.fillStyle = s; g.beginPath(); g.arc(...p, q * 3.2, 0, TAU); g.fill(); g.globalAlpha = seen * (eye ? eye.a : 1); g.fillStyle = c; g.beginPath(); g.arc(...p, q, 0, TAU); g.fill(); g.globalAlpha = 1;
      hit(n, p, 22); this.seat[n] = { p, r: q }; if (pair(n)) continue; if (mark(n)) this.ring(p, q + 8, lead(on(n)) === n ? on(n).label : n, on(n)); else if (this.picked?.body === n) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(...p, q + 7, 0, TAU); g.stroke(); this.labels.push({ p, t: n, o: 1, c: '#fff', dx: q + 12 }); } else if (this.show.bodies) { if (seen < .4) { g.strokeStyle = `rgba(255,255,255,${.65 - seen})`; g.lineWidth = 1.3; g.setLineDash([3, 3]); g.beginPath(); g.arc(...p, q + 3, 0, TAU); g.stroke(); g.setLineDash([]); } this.labels.push({ p, t: n, o: 1, c: `rgba(255,255,255,${.6 + .4 * seen})`, dx: q + 8 }); }      // behind clouds: a faint ring where it is
    }
    let s = B.Sun.alt > -1 && this.put(B.Sun.v), m = B.Moon.alt > -1 && this.put(B.Moon.v);
    if (s) { if (Math.abs(s[0]) < 1e5) { const q = g.createRadialGradient(...s, R, ...s, R * 6); q.addColorStop(0, 'rgba(255,244,206,.75)'); q.addColorStop(1, 'rgba(255,244,206,0)'); g.fillStyle = q; g.beginPath(); g.arc(...s, R * 6, 0, TAU); g.fill(); g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(...s, R * .98, 0, TAU); g.fill(); }
      hit('Sun', s, R + 10); if (mark('Sun')) this.ring(s, R + 8, on('Sun').label, on('Sun')); }
    if (!m || (!this.show.bodies && !on('Moon'))) return;
    if (s && Math.hypot(m[0] - s[0], m[1] - s[1]) < real * 4) {  // an eclipse: discs are drawn larger than life, so their distance is too
      m = [s[0] + (m[0] - s[0]) * wide, s[1] + (m[1] - s[1]) * wide]; g.save(); g.beginPath(); g.arc(...s, R, 0, TAU); g.clip(); g.fillStyle = '#23304a'; g.beginPath(); g.arc(...m, R, 0, TAU); g.fill(); g.restore(); return;
    }
    if (!this.inside(m, R)) return;
    const lit = A.Illumination('Moon', time).phase_fraction, d = B.Sun.v.map((x, i) => x - B.Moon.v[i] * dot(B.Sun.v, B.Moon.v)), way = this.put(unit(B.Moon.v.map((x, i) => x + d[i] * .01))), ang = Math.atan2(way[1] - m[1], way[0] - m[0]), red = clamp((A.AngleFromSun('Moon', time) - 179.05) / .45, 0, 1);
    const dim = this.sheet ? clamp((9 - this.sheet.thick * this.cloudAt(B.Moon.v)) / 8, 0, 1) : 1, glow = g.createRadialGradient(...m, R, ...m, R * 5); glow.addColorStop(0, `rgba(226,232,250,${.28 * lit * (1 - red) * dim})`); glow.addColorStop(1, 'rgba(226,232,250,0)'); g.fillStyle = glow; g.beginPath(); g.arc(...m, R * 5, 0, TAU); g.fill();
    const veil = this.sheet ? this.sheet.thick * this.cloudAt(B.Moon.v) : 0; g.save(); g.globalAlpha = clamp((8.5 - veil) / 7, 0, 1); g.translate(...m); g.rotate(ang); g.fillStyle = dark ? '#39435a' : 'rgba(150,180,212,.35)'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    g.fillStyle = red ? `rgb(${[244, 240, 226].map((x, i) => Math.round(x + ([176, 78, 52][i] - x) * red))})` : '#f6f1e0'; g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, R * Math.abs(2 * lit - 1), R, 0, Math.PI / 2, Math.PI * 1.5, lit < .5); g.fill(); g.restore();
    hit('Moon', m, R + 10); this.seat.Moon = { p: m, r: R }; if (pair('Moon')) return; if (mark('Moon')) this.ring(m, R + 8, lead(on('Moon')) === 'Moon' ? on('Moon').label : 'Moon', on('Moon')); else if (this.show.bodies) this.labels.push({ p: m, t: 'Moon', o: 1, c: `rgba(255,255,255,${.45 + .55 * clamp((8.5 - veil) / 7, 0, 1)})`, dx: R + 6 });
  }
  names() {
    const { g } = this, used = []; this.words = []; g.textBaseline = 'middle';
    for (const l of this.labels.sort((a, b) => a.o - b.o)) {
      g.font = l.f ?? (l.o === 1 ? '600 14px system-ui, sans-serif' : '13px system-ui, sans-serif'); const w = g.measureText(l.t).width; let x = l.mid ? l.p[0] - w / 2 : l.left ? l.p[0] - l.dx - w : l.p[0] + l.dx; let y = l.p[1]; if (!l.mid && !l.left && x + w > this.w - 6) x = l.p[0] - l.dx - w;
      const b = [x - 4, y - 10, x + w + 4, y + 10], hits = u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1];
      if (used.some(hits)) { if (l.o) continue; while (used.some(hits)) { y += 6; b[1] += 6; b[3] += 6; } } used.push(b); this.words.push({ b, p: l.p }); g.fillStyle = l.c; if (l.o < 2) { g.shadowColor = 'rgba(4,8,20,.9)'; g.shadowBlur = 5; } g.fillText(l.t, x, y); g.shadowBlur = 0;
    }
  }
  land(sun) {                                                  // everything outside the horizon's outline is ground
    const { g, w, h } = this, day = clamp((sun + 10) / 20, 0, 1), behind = Math.round(((this.az + 180) % 360) * 4) % 1440; g.beginPath(); if (-this.alt < LAND[behind]) g.rect(-10, -10, w + 20, h + 20);   // looking down past the horizon, its outline closes around the ground and not the sky
    for (let i = 0; i <= 1440; i++) { const p = this.put(hor(i / 4, LAND[i]), -.99999) ?? [this.b.x, -1e6]; i ? g.lineTo(...p) : g.moveTo(...p); }
    g.closePath(); g.fillStyle = `rgb(${[5, 9, 14].map((x, i) => Math.round(x + [32, 48, 34][i] * day))})`; g.fill('evenodd');
  }
  // the directions along the horizon, but not where the list or the compass lies over them
  compass() { const { g } = this, q = this.g.canvas.getBoundingClientRect(), over = ['up', 'dialBox', 'lock'].map(k => document.getElementById(k)?.getBoundingClientRect()).filter(l => l?.height), under = (x, y) => over.some(l => x + q.left > l.left - 16 && x + q.left < l.right + 16 && y + q.top > l.top - 4 && y + q.top < l.bottom + 16); g.textAlign = 'center'; for (let i = 0; i < 8; i++) { const p = this.put(hor(i * 45, -2.4)); if (!this.inside(p, 20)) continue; const y = Math.min(p[1], this.h - this.pad - 14); if (under(p[0], y)) continue; g.font = `${i % 2 ? 400 : 700} ${i % 2 ? 14 : 17}px system-ui, sans-serif`; g.fillStyle = i % 2 ? '#a9b4c9' : '#ffd467'; g.fillText(WINDS[i], p[0], y); } g.textAlign = 'left'; }

  // what is at a point: the nearest thing, events before planets before stars before constellations; a name counts as the thing it names
  find(x, y, wide = 0) {
    const d = h => Math.hypot(h.p[0] - x, h.p[1] - y), word = (this.words ?? []).find(({ b }) => x > b[0] - wide / 2 && x < b[2] + wide / 2 && y > b[1] - wide / 2 && y < b[3] + wide / 2), named = word && this.hits.find(h => h.p === word.p);
    const under = (this.hits ?? []).filter(h => d(h) < h.r + wide).sort((p, q) => p.z - q.z || d(p) - d(q)); let hit = named && !(under[0]?.z < 2 && d(under[0]) < 12) ? named : under[0] ?? null;
    if (!hit || hit.con) {                                     // the lines of a constellation, and so every star in its figure, count as the constellation
      const off = ([[a, b], [c, e]]) => { const u = c - a, v = e - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(x - a - u * t, y - b - v * t); }, near = this.segs.map(s => [off(s), s[2]]).sort((p, q) => p[0] - q[0])[0];
      if (near && near[0] < 9 + wide) { const rot = A.Rotation_EQJ_HOR(A.MakeTime(new Date(this.t)), this.sky.obs).rot, away = c => { const p = this.put(turn(rot, c.v)); return p ? Math.hypot(p[0] - x, p[1] - y) : 1e9; }; hit = { con: this.data.cons.filter(c => c.id === near[1]).sort((p, q) => away(p) - away(q))[0] }; }
    }
    return hit;
  }
  tap(e) { const b = this.c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; this.onTap?.(this.find(x, y, e.pointerType === 'touch' ? 10 : 0), [x, y]);
  }
  input() {
    const c = this.c, on = new Map(); let gap = 0, down = null;
    c.addEventListener('pointerdown', e => { cancelAnimationFrame(this.raf); on.set(e.pointerId, [e.clientX, e.clientY]); down = on.size === 1 ? [e.clientX, e.clientY] : null; try { c.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } gap = 0; });
    c.addEventListener('pointermove', e => {
      if (!on.size && e.pointerType === 'mouse' && this.b) { const b = c.getBoundingClientRect(); c.style.cursor = this.find(e.clientX - b.left, e.clientY - b.top) ? 'pointer' : ''; }
      const p = on.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; on.set(e.pointerId, [e.clientX, e.clientY]);
      if (on.size === 2) { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { const was = { fov: this.fov, alt: this.alt }; this.fov = clamp(this.fov * gap / d, NEAR, WIDE); this.alt = this.tilt(this.fov, was); } gap = d; }
      else { this.az = (this.az - dx / this.scale / RAD / Math.max(.3, Math.cos(this.alt * RAD)) + 360) % 360; this.alt = clamp(this.alt + dy / this.scale / RAD, this.low, 89); }
      this.draw(); this.onMove?.();
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { on.delete(e.pointerId); gap = 0; if (n === 'pointerup' && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) this.tap(e); down = null; });
    c.addEventListener('wheel', e => {                         // zoom toward the pointer
      e.preventDefault(); cancelAnimationFrame(this.raf); const b = this.c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, d = e.deltaY * [1, 33, 400][e.deltaMode] * (e.ctrlKey ? 5 : 1), was = this.from(x, y);
      const before = { fov: this.fov, alt: this.alt }; this.fov = clamp(this.fov * Math.exp(clamp(d, -240, 240) * .0016), NEAR, WIDE); for (let i = 0; i < 3; i++) { const now = this.from(x, y); this.az = (this.az + ((was[0] - now[0] + 540) % 360) - 180 + 360) % 360; this.alt = clamp(this.alt + was[1] - now[1], this.low, 89); } this.alt = this.tilt(this.fov, before); this.draw(); this.onMove?.();
    }, { passive: false });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (k) this.look(this.az + k[0], this.alt + k[1], this.fov, false); else if (e.key === '+' || e.key === '=') this.zoom(.8); else if (e.key === '-') this.zoom(1.25); else return; e.preventDefault(); this.onMove?.(); });
  }
}
