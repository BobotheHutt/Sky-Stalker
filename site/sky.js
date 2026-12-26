// The sky as you see it standing outside: horizon at the bottom, the real stars, Moon and planets for one place and moment.
// Positions come from the same makeSky() as the list, so a picture and a line of text cannot disagree.
import * as A from './vendor/astronomy.js';
import { faintest } from './events.js';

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

export class SkyView {
  constructor(canvas, onMove) {
    Object.assign(this, { c: canvas, g: canvas.getContext('2d'), onMove, az: 180, alt: 30, fov: 100, t: Date.now(), target: null, data: null, sky: null, pad: 110 });
    new ResizeObserver(() => { this.size(); this.draw(); }).observe(canvas); this.size(); this.input();
  }
  size() { const r = this.c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.g.setTransform(d, 0, 0, d, 0, 0); }
  setStars(d) { this.data = { stars: d.stars.map(s => ({ v: vec(s[0], s[1]), m: s[2], c: starColor(s[3]), n: s[4] })), lines: d.lines.map(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push(vec(l[i], l[i + 1])); return o; }), cons: d.cons.map(c => ({ v: vec(c[0], c[1]), n: c[2], r: c[3] })) }; this.draw(); }
  get scale() { return Math.max(this.w, this.h) / 2 / (2 * Math.tan(this.fov * RAD / 4)); }                // pixels per radian at the middle
  level(fov = this.fov) { const s = Math.max(this.w, this.h) / 2 / (2 * Math.tan(fov * RAD / 4)); return clamp(2 * Math.atan((this.h / 2 - this.pad - 34) / s / 2) / RAD, 6, 60); }   // looking up just enough to keep the horizon at the bottom
  look(az, alt, fov = this.fov, fly = true) {
    cancelAnimationFrame(this.raf); fov = clamp(fov, 24, 120); alt = clamp(alt, 5, 89); const a = { az: this.az, alt: this.alt, fov: this.fov }, d = ((az - a.az + 540) % 360 + 360) % 360 - 180;
    const put = k => { this.az = (a.az + d * k + 360) % 360; this.alt = a.alt + (alt - a.alt) * k; this.fov = a.fov + (fov - a.fov) * k; this.draw(); this.onMove?.(); };
    if (!fly || matchMedia('(prefers-reduced-motion: reduce)').matches) return put(1);
    const t0 = performance.now(), step = n => { const x = clamp((n - t0) / 900, 0, 1); put(x * x * (3 - 2 * x)); if (x < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  zoom(k) { const f = clamp(this.fov * k, 24, 120); this.look(this.az, this.alt, f); }

  basis() { const a = this.az * RAD, e = this.alt * RAD, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); return { f: [ce * ca, -ce * sa, se], r: [-sa, -ca, 0], u: [-se * ca, se * sa, ce], s: this.scale, x: this.w / 2, y: this.h / 2 }; }
  put(v, back = -.92) { const b = this.b, d = dot(b.f, v); if (d < back) return null; const k = 2 * b.s / (1 + d); return [b.x + k * dot(b.r, v), b.y - k * dot(b.u, v)]; }
  inside(p, m = 0) { return p && p[0] > -m && p[1] > -m && p[0] < this.w + m && p[1] < this.h + m; }

  // where things stand now: { name: { v, alt, az, ... } }
  bodies() {
    const at = b => { const p = this.sky.at(b, this.t); return { ...p, v: hor(p.az, p.alt) }; };
    return Object.fromEntries(['Sun', 'Moon', ...Object.keys(PLANETS)].map(b => [b, at(b)]));
  }
  draw() { if (this.busy) return; this.busy = true; requestAnimationFrame(() => { this.busy = false; if (this.sky && this.w) this.paint(); }); }
  paint() {
    const { g, w, h } = this; this.b = this.basis(); this.labels = [];
    const B = this.bodies(), sun = B.Sun.alt, time = A.MakeTime(new Date(this.t)), rot = A.Rotation_EQJ_HOR(time, this.sky.obs).rot, lim = faintest(this.sky, this.t);
    // the sky itself: darker overhead, lighter toward the horizon, warm where the Sun is close to it
    const [top, low] = skyColors(sun), floor = this.put(hor(this.az, 0)), up = this.put(hor(this.az, Math.min(89.9, this.alt + 40))) ?? [0, 0], gr = g.createLinearGradient(0, floor[1], 0, Math.min(up[1], floor[1] - 80));
    gr.addColorStop(0, `rgb(${low})`); gr.addColorStop(.45, `rgb(${low.map((x, i) => Math.round(x * .35 + top[i] * .65))})`); gr.addColorStop(1, `rgb(${top})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (sun > -16 && sun < 8) { const p = this.put(hor(B.Sun.az, 0)); if (p) { const R = this.b.s * 1.1, a = .55 * (1 - Math.abs(sun + 3) / 13), s = g.createRadialGradient(...p, 0, ...p, R); s.addColorStop(0, `rgba(255,170,104,${clamp(a, 0, 1)})`); s.addColorStop(1, 'rgba(255,150,110,0)'); g.fillStyle = s; g.fillRect(0, 0, w, h); } }
    if (this.data) { this.milkyWay(rot, lim); this.stars(rot, lim); }
    if (this.target?.radiant) this.radiant();
    this.wanderers(B, sun, time); this.names(); this.land(sun); this.compass();
  }
  milkyWay(rot, lim) {
    const a = clamp((lim - 4.9) / 1.5, 0, 1); if (!a) return; const { g } = this; this.gal ??= Array.from({ length: 180 }, (_, i) => { const l = i * 2, b = 3 * Math.sin(i * 2.4), m = A.Rotation_GAL_EQJ().rot, near = Math.cos(l * RAD); return { v: turn(m, vec(l, b)), k: .5 + .5 * Math.max(0, near) + .12 * Math.sin(i * 1.7), r: 7 + 5 * Math.max(0, near) }; });
    for (const s of this.gal) { const v = turn(rot, s.v); if (v[2] < -.1) continue; const p = this.put(v), R = s.r * RAD * this.b.s; if (!this.inside(p, R)) continue; const q = g.createRadialGradient(...p, 0, ...p, R); q.addColorStop(0, `rgba(176,190,226,${.085 * a * s.k})`); q.addColorStop(1, 'rgba(176,190,226,0)'); g.fillStyle = q; g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R); }
  }
  stars(rot, lim) {
    const { g, data } = this, shape = clamp((lim - 1.5) / 3, 0, 1);
    if (shape > 0) {
      g.strokeStyle = `rgba(150,176,226,${.34 * shape})`; g.lineWidth = 1; g.beginPath();
      for (const l of data.lines) { let last = null; for (const s of l) { const v = turn(rot, s), p = v[2] > -.05 ? this.put(v) : null; if (p && last && (this.inside(p, 200) || this.inside(last, 200))) { g.moveTo(...last); g.lineTo(...p); } last = p; } } g.stroke();
      for (const c of data.cons) { if (c.r > (this.fov < 60 ? 3 : this.w < 600 ? 1 : 2)) continue; const v = turn(rot, c.v), p = v[2] > .08 && this.put(v); if (this.inside(p)) this.labels.push({ p, t: c.n, o: 3, c: `rgba(168,190,232,${.75 * shape})`, f: 'italic 13px Georgia, serif', mid: true }); }
    }
    const grow = clamp(Math.sqrt(100 / this.fov), .85, 1.7);
    for (const s of data.stars) {
      const a = clamp((lim - s.m) / 1.1, 0, 1); if (!a) break; const v = turn(rot, s.v); if (v[2] < -.02) continue; const p = this.put(v); if (!this.inside(p, 5)) continue;
      const r = Math.max(.55, 3 - s.m * .46) * grow; g.globalAlpha = a * (s.m > 4 ? .75 : 1); g.fillStyle = s.c; if (r < 1) g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); else { g.beginPath(); g.arc(...p, r, 0, TAU); g.fill(); }
      if (s.n && s.m < (this.fov < 60 ? 2.1 : 1.3)) this.labels.push({ p, t: s.n, o: 2, c: `rgba(214,222,240,${.85 * a})`, dx: r + 5 });
    }
    g.globalAlpha = 1;
  }
  radiant() {                                                  // where a shower's meteors come from, with streaks pointing away from it
    const { g } = this, [ra, dec] = this.target.radiant, q = this.sky.fixed(ra, dec, this.t), R = hor(q.az, q.alt), e1 = unit([-R[1], R[0], 0]), e2 = [R[1] * e1[2] - R[2] * e1[1], R[2] * e1[0] - R[0] * e1[2], R[0] * e1[1] - R[1] * e1[0]];
    const at = (d, a) => R.map((x, i) => x * Math.cos(d * RAD) + (e1[i] * Math.cos(a) + e2[i] * Math.sin(a)) * Math.sin(d * RAD));
    for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + .3, d = 10 + (i * 37 % 23), p = this.put(at(d, a)), e = this.put(at(d + 6 + i % 4 * 2, a)); if (!p || !e) continue; const l = g.createLinearGradient(...p, ...e); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(255,250,228,.95)'); g.strokeStyle = l; g.lineWidth = 2; g.beginPath(); g.moveTo(...p); g.lineTo(...e); g.stroke(); }
    const p = this.put(R); if (q.alt > 0 && this.inside(p)) this.ring(p, 13, 'Meteors stream from here');
  }
  ring(p, r, text) { const { g } = this; g.strokeStyle = '#f3d88f'; g.lineWidth = 2; g.beginPath(); g.arc(...p, r, 0, TAU); g.stroke(); if (text) this.labels.push({ p, t: text, o: 0, c: '#f3d88f', f: '600 15px system-ui, sans-serif', dx: r + 7 }); }
  wanderers(B, sun, time) {
    const { g } = this, T = this.target, dark = sun < -1, moonR = Math.asin(1737.4 / B.Moon.km), real = moonR * this.b.s, R = Math.max(real, this.w < 600 ? 9 : 11), wide = R / real;
    for (const [n, [c, r]] of Object.entries(PLANETS)) {
      const p = B[n].alt > 0 && dark && this.put(B[n].v); if (!this.inside(p, 10)) continue; const q = r * clamp(Math.sqrt(100 / this.fov), .9, 1.5);
      const s = g.createRadialGradient(...p, 0, ...p, q * 3.2); s.addColorStop(0, c); s.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = .4; g.fillStyle = s; g.beginPath(); g.arc(...p, q * 3.2, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.arc(...p, q, 0, TAU); g.fill();
      if (T && !T.radiant && T.title.includes(n)) this.ring(p, q + 8, n); else this.labels.push({ p, t: n, o: 1, c: '#fff', dx: q + 6 });
    }
    let s = B.Sun.alt > -1 && this.put(B.Sun.v), m = B.Moon.alt > -1 && this.put(B.Moon.v);
    if (s) { if (Math.abs(s[0]) < 1e5) { const q = g.createRadialGradient(...s, R, ...s, R * 6); q.addColorStop(0, 'rgba(255,244,206,.75)'); q.addColorStop(1, 'rgba(255,244,206,0)'); g.fillStyle = q; g.beginPath(); g.arc(...s, R * 6, 0, TAU); g.fill(); g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(...s, R * .98, 0, TAU); g.fill(); }
      if (T?.body === 'Sun') this.ring(s, R + 8, 'Sun'); }
    if (!m) return;
    if (s && Math.hypot(m[0] - s[0], m[1] - s[1]) < real * 4) {  // an eclipse: discs are drawn larger than life, so their distance is too
      m = [s[0] + (m[0] - s[0]) * wide, s[1] + (m[1] - s[1]) * wide]; g.save(); g.beginPath(); g.arc(...s, R, 0, TAU); g.clip(); g.fillStyle = '#23304a'; g.beginPath(); g.arc(...m, R, 0, TAU); g.fill(); g.restore(); return;
    }
    if (!this.inside(m, R)) return;
    const lit = A.Illumination('Moon', time).phase_fraction, d = B.Sun.v.map((x, i) => x - B.Moon.v[i] * dot(B.Sun.v, B.Moon.v)), way = this.put(unit(B.Moon.v.map((x, i) => x + d[i] * .01))), ang = Math.atan2(way[1] - m[1], way[0] - m[0]), red = clamp((A.AngleFromSun('Moon', time) - 179.05) / .45, 0, 1);
    const glow = g.createRadialGradient(...m, R, ...m, R * 5); glow.addColorStop(0, `rgba(226,232,250,${.28 * lit * (1 - red)})`); glow.addColorStop(1, 'rgba(226,232,250,0)'); g.fillStyle = glow; g.beginPath(); g.arc(...m, R * 5, 0, TAU); g.fill();
    g.save(); g.translate(...m); g.rotate(ang); g.fillStyle = dark ? '#39435a' : 'rgba(150,180,212,.35)'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    g.fillStyle = red ? `rgb(${[244, 240, 226].map((x, i) => Math.round(x + ([176, 78, 52][i] - x) * red))})` : '#f6f1e0'; g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, R * Math.abs(2 * lit - 1), R, 0, Math.PI / 2, Math.PI * 1.5, lit < .5); g.fill(); g.restore();
    if (T && !T.radiant && T.body !== 'Sun' && /Moon|lunar|moon/.test(T.title)) this.ring(m, R + 8, 'Moon'); else this.labels.push({ p: m, t: 'Moon', o: 1, c: '#fff', dx: R + 6 });
  }
  names() {
    const { g } = this, used = [], title = [this.w / 2 - 170, 0, this.w / 2 + 170, 66]; g.textBaseline = 'middle';
    for (const l of this.labels.sort((a, b) => a.o - b.o)) {
      g.font = l.f ?? (l.o === 1 ? '600 14px system-ui, sans-serif' : '13px system-ui, sans-serif'); const w = g.measureText(l.t).width; let x = l.mid ? l.p[0] - w / 2 : l.p[0] + l.dx; let y = l.p[1]; if (!l.mid && x + w > this.w - 6) x = l.p[0] - l.dx - w;
      const b = [x - 4, y - 10, x + w + 4, y + 10], hits = u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]; if (l.o > 1 && hits(title)) continue;
      if (used.some(hits)) { if (l.o) continue; while (used.some(hits)) { y += 6; b[1] += 6; b[3] += 6; } } used.push(b); g.fillStyle = l.c; if (l.o < 2) { g.shadowColor = 'rgba(4,8,20,.9)'; g.shadowBlur = 5; } g.fillText(l.t, x, y); g.shadowBlur = 0;
    }
  }
  land(sun) {                                                  // everything outside the horizon's outline is ground
    const { g, w, h } = this, day = clamp((sun + 10) / 20, 0, 1); g.beginPath(); g.rect(-10, -10, w + 20, h + 20);
    for (let i = 0; i <= 1440; i++) { const p = this.put(hor(i / 4, LAND[i]), -.99999) ?? [this.b.x, -1e6]; i ? g.lineTo(...p) : g.moveTo(...p); }
    g.closePath(); g.fillStyle = `rgb(${[5, 9, 14].map((x, i) => Math.round(x + [32, 48, 34][i] * day))})`; g.fill('evenodd');
  }
  compass() { const { g } = this; g.textAlign = 'center'; for (let i = 0; i < 8; i++) { const p = this.put(hor(i * 45, -2.4)); if (!this.inside(p, 20)) continue; g.font = `${i % 2 ? 400 : 700} ${i % 2 ? 14 : 17}px system-ui, sans-serif`; g.fillStyle = i % 2 ? '#a9b4c9' : '#f3d88f'; g.fillText(WINDS[i], p[0], Math.min(p[1], this.h - this.pad - 14)); } g.textAlign = 'left'; }

  input() {
    const c = this.c, on = new Map(); let gap = 0;
    c.addEventListener('pointerdown', e => { cancelAnimationFrame(this.raf); on.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } gap = 0; });
    c.addEventListener('pointermove', e => {
      const p = on.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; on.set(e.pointerId, [e.clientX, e.clientY]);
      if (on.size === 2) { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.fov = clamp(this.fov * gap / d, 24, 120); gap = d; }
      else { this.az = (this.az - dx / this.scale / RAD / Math.max(.3, Math.cos(this.alt * RAD)) + 360) % 360; this.alt = clamp(this.alt + dy / this.scale / RAD, 5, 89); }
      this.draw(); this.onMove?.();
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { on.delete(e.pointerId); gap = 0; });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (k) this.look(this.az + k[0], this.alt + k[1], this.fov, false); else if (e.key === '+' || e.key === '=') this.zoom(.8); else if (e.key === '-') this.zoom(1.25); else return; e.preventDefault(); this.onMove?.(); });
  }
}
