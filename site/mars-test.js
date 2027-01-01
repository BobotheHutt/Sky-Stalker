// The test page for the new kind of map (site/tiles.js): Mars, next to the map the site has now. Not linked from anywhere.
import { Tiles } from './tiles.js';
const $ = id => document.getElementById(id), RAD = Math.PI / 180, R = 3389500, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), base = new URLSearchParams(location.search).get('from') ?? 'https://data.skystalker.net/maps/mars-test/2';
const PLACES = { 'All of Mars': [-70, 5, 0], 'Olympus Mons': [-133.5, 18.6, 700], 'Valles Marineris': [-70, -11, 900], 'Jezero crater': [77.43, 18.43, 42], 'Gale crater': [137.4, -4.75, 40], 'Victoria crater': [-5.53, -2.05, 5] };      // east longitude, latitude, kilometers across the window
let since = performance.now(), sharp = false, newer = null, aim = 0, from = 0, fly = null; const c = $('mars'), whole = () => 2.5 * Math.max(1, c.clientWidth / c.clientHeight), start = [-70, 5];
const mars = new Tiles(c, base, { R, lon: start[0], lat: start[1], across: 4, onDraw: q => {
  $('dot').textContent = `${q.meters >= 1000 ? `${(q.meters / 1000).toFixed(1)} km` : `${Math.max(1, Math.round(q.meters))} m`}`; $('size').textContent = `${(q.bytes / 1e6).toFixed(1)} MB`; if (q.waiting && sharp) { sharp = false; since = performance.now(); } if (!q.waiting && !sharp && mars.index) { sharp = true; $('took').textContent = `${((performance.now() - since) / 1000).toFixed(2)} s`; } if (q.waiting) $('took').textContent = '\u2026'; globalThis.STATE = q;
} });
mars.across = whole(); aim = mars.across;
// as far in as there is something more to see: twice as large as the pictures have it at most
const limit = () => { const s = mars.set, j = mars.index, d = mars.deep; if (newer) { mars.index = newer; mars.set = ''; mars.deep = Math.max(...Object.keys(newer)); } const m = mars.sharpest(); mars.set = s; mars.index = j; mars.deep = d; return m / R * c.clientWidth * Math.min(2, devicePixelRatio || 1) / 2; };
let at = null, tick = 0; function step() {
  tick = 0; const d = mars.across; if (fly) { const k = clamp((performance.now() - fly.t) / fly.ms, 0, 1), [e, across] = k === 1 ? [1, fly.b[2]] : fly.path(k * k * (3 - 2 * k)); mars.lon = fly.a[0] + fly.d * e; mars.lat = fly.a[1] + (fly.b[1] - fly.a[1]) * e; mars.across = across; aim = mars.across; mars.heading = 1; if (k === 1) { fly = null; mars.goal = null; } else again(); mars.draw(); return; }
  if (Math.abs(aim / d - 1) < .002) { mars.across = aim; mars.heading = 0; mars.draw(); return; } const next = d * (aim / d) ** .22; if (at && next < 3) { const x = at[0] * (d - next), y = at[1] * (d - next); mars.lat = clamp(mars.lat + y / RAD, -89.9, 89.9); mars.lon += x / RAD / Math.max(.05, Math.cos(mars.lat * RAD)); } mars.across = next; mars.heading = aim < d ? 1 : -1; mars.draw(); again();
}
const again = () => { tick ||= requestAnimationFrame(step); }, zoom = (k, p = null) => { fly = null; mars.goal = null; at = p; aim = clamp(aim * k, Math.min(limit(), mars.across), whole() * 1.3); again(); };
const spot = ev => [(ev.clientX - c.clientWidth / 2) / c.clientWidth, (c.clientHeight / 2 - ev.clientY) / c.clientWidth];
c.addEventListener('wheel', ev => { ev.preventDefault(); zoom(Math.exp(clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -240, 240) * (ev.ctrlKey ? .01 : .0022)), spot(ev)); }, { passive: false });
const on = new Map(); let gap = 0; c.onpointerdown = ev => { on.set(ev.pointerId, [ev.clientX, ev.clientY]); gap = 0; fly = null; mars.goal = null; c.setPointerCapture(ev.pointerId); }; c.onpointerup = c.onpointercancel = ev => { on.delete(ev.pointerId); gap = 0; };
c.onpointermove = ev => { const w = on.get(ev.pointerId); if (!w) return; const x = ev.clientX - w[0], y = ev.clientY - w[1]; on.set(ev.pointerId, [ev.clientX, ev.clientY]); if (on.size === 2) { const [a, b] = [...on.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { mars.across = aim = clamp(mars.across * gap / g, Math.min(limit(), mars.across), whole() * 1.3); } gap = g; } const k = mars.across / c.clientWidth / RAD * (on.size === 2 ? .5 : 1); mars.lon -= x * k / Math.max(.05, Math.cos(mars.lat * RAD)); mars.lat = clamp(mars.lat + y * k, -89.9, 89.9); mars.draw(); };
$('in').onclick = () => zoom(.55); $('out').onclick = () => zoom(1 / .55);
// the smoothest way from one view to another: out, across and in again at an even pace (van Wijk and Nuij, 2003). far is in radii, as the widths are
function way(w0, w1, far) {
  const p = 1.4, p2 = p * p; if (far < 1e-6) { const S = Math.abs(Math.log(w1 / w0)) / p; return [S, e => [e, w0 * (w1 / w0) ** e]]; }
  const r = (w, sign) => Math.asinh(-(w1 * w1 - w0 * w0 + sign * p2 * p2 * far * far) / (2 * w * p2 * far)), r0 = r(w0, 1), r1 = r(w1, -1), S = (r1 - r0) / p;
  return [S, e => { const q = p * S * e + r0; return [w0 / p2 * (Math.cosh(r0) * Math.tanh(q) - Math.sinh(r0)) / far, w0 * Math.cosh(r0) / Math.cosh(q)]; }];
}
function go([lon, lat, km]) {
  const a = [mars.lon, mars.lat, mars.across], b = [lon, lat, km ? km * 1000 / R : whole()], d = ((lon - a[0] + 540) % 360 + 360) % 360 - 180; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { [mars.lon, mars.lat, mars.across] = b; aim = b[2]; mars.draw(); return; }
  const [S, path] = way(a[2], b[2], Math.hypot(d * Math.cos((lat + a[1]) / 2 * RAD), lat - a[1]) * RAD); mars.goal = { lon, lat, across: b[2] }; fly = { a, b, d, path, t: performance.now(), ms: clamp(S * 550, 600, 4200) }; again();
}
$('places').innerHTML = Object.keys(PLACES).map(k => `<button>${k}</button>`).join(''); [...$('places').children].forEach(x => { x.onclick = () => go(PLACES[x.textContent]); });
const all = n => new Set(Array.from({ length: n }, (_, i) => i)); $('which').onchange = ev => { newer ??= mars.index; since = performance.now(); sharp = false; ev.target.value === 'old' ? mars.use('old/', { 0: all(12), 1: all(48), 2: all(192) }) : mars.use('', newer); };
globalThis.MARS = mars;
