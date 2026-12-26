// The full-screen sky. app.js loads this file, sky.js and the stars only when someone opens it.
import { SkyView, horizonColor } from './sky.js';
import { height, direction } from './events.js';

const DAY = 864e5, MIN = 6e4, STEP = 5 * MIN, HALF = 9 * 60 * MIN;
let root, view, stars, ctx, mid, target, playing = 0, back;
const $ = n => root.querySelector(`[data-n="${n}"]`);

function build() {
  root = document.createElement('div'); root.id = 'sky'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'The sky from where you are');
  root.innerHTML = `<canvas data-n="canvas" tabindex="0" role="img"></canvas>
<div class="skytop"><button data-n="close">Back</button><div class="skysay"><b data-n="title"></b><span data-n="sub" role="status"></span></div><div class="skyzoom"><button data-n="in" aria-label="Zoom in">+</button><button data-n="out" aria-label="Zoom out">\u2212</button></div></div>
<div class="skybar"><div class="skyrow"><button data-n="prev" aria-label="Night before">\u2039</button><b data-n="when"></b><button data-n="next" aria-label="Night after">\u203a</button><button data-n="play">Play the night</button><button data-n="tonight">Tonight</button></div>
<input type="range" data-n="time" min="${-HALF}" max="${HALF}" step="${STEP}" aria-label="Time of night"></div>`;
  document.body.append(root); view = new SkyView($('canvas'), say);
  $('close').onclick = () => history.state?.sky ? history.back() : close(); $('in').onclick = () => view.zoom(.75); $('out').onclick = () => view.zoom(1.33);
  $('time').oninput = () => { stop(); at(mid + +$('time').value); }; $('play').onclick = () => playing ? stop() : play();
  $('prev').onclick = () => night(-1); $('next').onclick = () => night(1); $('tonight').onclick = tonight;
  root.addEventListener('keydown', e => { if (e.key === 'Escape') $('close').click(); if (e.key === 'Tab') { const f = [...root.querySelectorAll('canvas,button,input')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } });
}
function say() {
  $('title').textContent = target ? target.title : 'The sky from here';
  $('sub').textContent = target && Math.abs(view.t - target.time) < STEP ? `Look ${target.dir}, ${height(target.alt)}` : `Facing ${direction(view.az)}`;
  $('when').textContent = `${ctx.fmt(view.t, { weekday: 'short', month: 'short', day: 'numeric' })}, ${ctx.clock(view.t)}`;
  $('canvas').setAttribute('aria-label', `The sky facing ${direction(view.az)}, ${$('when').textContent}. Drag, or use the arrow keys, to look around.`);
}
function at(t) { view.t = t; $('time').value = t - mid; $('time').setAttribute('aria-valuetext', ctx.clock(t)); view.draw(); say(); }
function setMid(m) { mid = m; const stops = []; for (let i = 0; i <= 24; i++) stops.push(horizonColor(ctx.sky.at('Sun', mid - HALF + i / 24 * 2 * HALF).alt)); $('time').style.setProperty('--night', `linear-gradient(90deg,${stops})`); }
function night(n) { stop(); const keep = view.t - mid; target = view.target = null; setMid(mid + n * DAY); at(mid + keep); }
function play() { if (view.t > mid + HALF - 2 * STEP) at(mid - HALF); $('play').textContent = 'Stop'; let last = performance.now(); const go = n => { const t = view.t + Math.min(100, n - last) / 1000 * 60 * MIN; last = n; if (t >= mid + HALF) return stop(); at(t); playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }
function stop() { cancelAnimationFrame(playing); playing = 0; $('play').textContent = 'Play the night'; }
// now if it is dark, or the first dark moment of the coming night
function tonight() {
  stop(); target = view.target = null; const now = Date.now(), dark = m => ctx.sky.at('Sun', m).alt < -12; let t = now; if (ctx.sky.at('Sun', now).alt > -6) { t = null; for (let m = now; m < now + DAY; m += STEP) if (dark(m)) { t = m; break; } t ??= ctx.sky.nightOf(now + DAY / 4); }
  setMid(ctx.sky.nightOf(t)); at(t); const m = ctx.sky.at('Moon', t); view.look(m.alt > 8 ? m.az : 180, view.level(100), 100);
}
function event(e) {
  stop(); target = view.target = e; setMid(e.day ? e.time : e.night); at(e.time); const fov = e.type === 'meteor' ? 105 : e.day || /next to/.test(e.title) ? 45 : 90, p = e.radiant ? ctx.sky.fixed(...e.radiant, e.time) : ctx.sky.at(e.body, e.time), az = p.az;
  view.look(az, Math.max(view.level(fov), p.alt - view.h / 2 / (Math.max(view.w, view.h) / 2 / (2 * Math.tan(fov * Math.PI / 720))) * 57.3 * .45), fov);
}
function close() { stop(); root.hidden = true; document.documentElement.classList.remove('skyopen'); back?.focus(); }
addEventListener('popstate', () => { if (root && !root.hidden) close(); });

export async function open(c, e) {
  ctx = c; back = document.activeElement; if (!root) build(); root.hidden = false; document.documentElement.classList.add('skyopen'); if (!history.state?.sky) history.pushState({ sky: 1 }, ''); view.sky = c.sky; view.size(); view.pad = root.querySelector('.skybar').offsetHeight;
  e ? event(e) : tonight(); $('canvas').focus({ preventScroll: true });
  if (!stars) { try { const r = await fetch('data/stars.json'); if (!r.ok) throw 0; stars = await r.json(); view.setStars(stars); } catch { $('sub').textContent = 'The stars could not be loaded.'; } }
}
