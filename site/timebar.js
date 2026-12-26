// What Sky view and Earth view share for time: the date under the title, with a calendar, and the bar of hours with Play
import { $, HOUR, DAY, zone, fmt, esc } from './core.js';
import { PLAY, PAUSE } from './icons.js';

/* ---- the date ---- */
export const dateBox = (unit, more = '') => `<div class="day"><span><button id="prev" aria-label="${unit} before">\u2039</button><button id="when" title="Pick a date" aria-haspopup="dialog" aria-expanded="false" aria-controls="cal"></button><button id="next" aria-label="${unit} after">\u203a</button></span>${more}<div id="cal" role="dialog" aria-label="Pick a date" hidden></div></div>`;
// a date as a number of days, so that days can be counted without hours or time zones
export const dayNo = m => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone(), year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(m).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day) / DAY; };
const [FIRST, LAST] = FILES.years.map(Number), YEARS = Array.from({ length: LAST - FIRST + 1 }, (_, i) => FIRST + i), say = (m, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(m), MONTHS = [...Array(12)].map((_, i) => say(Date.UTC(2026, i, 1), { month: 'long' }));
// now: () => [first day shown, how many days are shown]; go: day => what to do with the day picked
export function dates(now, go) {
  const cal = $('cal'); let y, m;
  const shut = focus => { if (cal.hidden) return; cal.hidden = true; $('when').setAttribute('aria-expanded', false); if (focus) $('when').focus(); };
  const paint = () => {
    const [on, n] = now(), today = dayNo(Date.now()), first = Date.UTC(y, m, 1) / DAY, lead = new Date(first * DAY).getUTCDay(), count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    cal.innerHTML = `<div class="top"><button data-m="-1" aria-label="Month before" ${y === YEARS[0] && !m ? 'disabled' : ''}>\u2039</button><select id="calM" aria-label="Month">${MONTHS.map((t, i) => `<option value="${i}" ${i === m ? 'selected' : ''}>${t}</option>`).join('')}</select><select id="calY" aria-label="Year">${YEARS.map(t => `<option ${t === y ? 'selected' : ''}>${t}</option>`).join('')}</select><button data-m="1" aria-label="Month after" ${y === YEARS.at(-1) && m === 11 ? 'disabled' : ''}>\u203a</button></div>
<div class="grid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<i aria-hidden="true">${d}</i>`).join('')}${[...Array(count)].map((_, i) => { const d = first + i; return `<button data-d="${d}" ${i ? '' : `style="grid-column:${lead + 1}"`} class="${d >= on && d < on + n ? 'on' : ''}" ${d === today ? 'aria-current="date"' : ''} aria-label="${esc(say(d * DAY, { weekday: 'long', month: 'long', day: 'numeric' }))}">${i + 1}</button>`; }).join('')}</div>`;
  };
  $('when').onclick = () => { if (!cal.hidden) return shut(); const d = new Date(now()[0] * DAY); y = Math.min(YEARS.at(-1), Math.max(YEARS[0], d.getUTCFullYear())); m = d.getUTCMonth(); paint(); cal.hidden = false; $('when').setAttribute('aria-expanded', true); };
  cal.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.m) { const d = new Date(Date.UTC(y, m + +b.dataset.m, 1)); y = d.getUTCFullYear(); m = d.getUTCMonth(); const which = b.dataset.m; paint(); cal.querySelector(`[data-m="${which}"]`).focus(); } else { shut(true); go(+b.dataset.d); } };
  cal.onchange = ev => { const id = ev.target.id; y = +$('calY').value; m = +$('calM').value; paint(); $(id).focus(); };
  cal.parentNode.onkeydown = ev => { if (cal.hidden) return; if (ev.key === 'Escape') { ev.stopPropagation(); return shut(true); } const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key], d = +ev.target.dataset.d; if (!step || !d) return; ev.preventDefault(); const to = new Date((d + step) * DAY); if (!YEARS.includes(to.getUTCFullYear())) return; if (to.getUTCMonth() !== m) { y = to.getUTCFullYear(); m = to.getUTCMonth(); paint(); } cal.querySelector(`[data-d="${d + step}"]`).focus(); };
  $('skyBox').addEventListener('pointerdown', ev => { if (!ev.target.closest('.day')) shut(); }, true);
}

/* ---- the bar ---- */
export const timeBar = label => `<div class="bar"><button id="play" aria-label="Play" title="Play">${PLAY}</button><button id="now">Now</button><div class="track"><output id="clock" for="time"></output><input type="range" id="time" aria-label="${label}"><div id="ticks" aria-hidden="true"></div><div id="cloudbar" hidden><i></i><span>Clouds</span></div></div><button id="speed"></button></div>`;
export const playing = on => { const b = $('play'); if (!b) return; b.innerHTML = on ? PAUSE : PLAY; b.title = on ? 'Pause' : 'Play'; b.setAttribute('aria-label', b.title); };
export function speeds(list, get, set) { const b = $('speed'), show = () => { b.textContent = `${get()}x`; b.setAttribute('aria-label', `Speed ${get()}x`); b.title = 'Speed'; }; show(); b.onclick = () => { set(list[(list.indexOf(get()) + 1) % list.length]); show(); }; }
// the time, riding above the knob; the knob's middle runs from 12px inside one end to 12px inside the other
const spot = p => `calc(12px + ${p} * (100% - 24px))`;
export function clockAt(t, text) { const i = $('time'), o = $('clock'); i.value = t; i.setAttribute('aria-valuetext', text); if (o.textContent !== text) o.textContent = text; const p = Math.min(1, Math.max(0, (t - i.min) / (i.max - i.min || 1))), half = o.offsetWidth / 2; o.style.left = `clamp(${half}px, ${spot(p)}, calc(100% - ${half}px))`; }
// hours or days under the bar, as many as there is room for
let last = null;
export function ticks(from = last?.[0], to = last?.[1]) {
  const box = $('ticks'); if (!box || from === undefined) return; last = [from, to]; const room = Math.max(2, Math.floor((box.clientWidth || 600) / 78)), length = to - from, step = [1, 2, 3, 6, 12, 24, 48, 72, 168, 336].map(h => h * HOUR).find(s => length / s <= room) ?? 720 * HOUR;
  const parts = m => { const [h, n] = new Intl.DateTimeFormat('en-US', { timeZone: zone(), hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).format(m).split(':'); return +h * HOUR + n * 6e4; }, out = [], big = step >= DAY; let m = Math.ceil(from / 6e4) * 6e4; m -= parts(m) % Math.min(step, DAY);
  for (; m <= to; m += step) { const off = parts(m) % Math.min(step, DAY), at = off > DAY / 2 ? m + DAY - off : off && big ? m - off : m; const p = (at - from) / length; if (p < .015 || p > .985) continue; out.push(`<span style="left:${spot(p)}">${big ? step > DAY ? fmt(at, { month: 'short', day: 'numeric' }) : `${fmt(at, { weekday: 'short' })} ${fmt(at, { day: 'numeric' })}` : fmt(at, { hour: 'numeric' })}</span>`); }
  box.innerHTML = out.join('');
}
addEventListener('resize', () => ticks());
