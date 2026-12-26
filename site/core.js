// What every view shares: the settings, the place, words for times and distances, the worker that knows the place, clouds, the
// aurora, and the parts of the page around the view. app.js picks the view.
import { KINDS } from './names.js';
import * as rules from './rank.js';

export const $ = id => document.getElementById(id), DAY = 864e5, HOUR = 36e5, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), cap = s => s[0].toUpperCase() + s.slice(1);

/* ---- everything a visitor has chosen, in one record: kept in this browser, and able to move into an account as it is ---- */
const KEY = 'skystalker', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export const settings = { place: null, off: [], reach: 'country', follow: [], ...read() };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage off */ } };
export function change(o) { Object.assign(settings, o); store(); view?.draw(); }
export const follows = id => settings.follow.includes(id);
const TRAVEL = { home: 'Stay near home', near: 'A few hours\u2019 drive', country: 'Across the country', world: 'Anywhere in the world' };

export let place = null, world = null, night = null, clouds = null, storm = null; let view = null, run = 0;

/* ---- words for times, in the place's own time zone and the visitor's own 12 or 24 hour clock ---- */
const h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
export const fmt = (m, o) => new Intl.DateTimeFormat('en-US', { timeZone: place.tz, ...(o.hour && (h12 ? { hour12: true } : { hourCycle: 'h23' })), ...o }).format(m);
export const clock = m => fmt(m, { hour: 'numeric', minute: '2-digit' });
const dayNo = m => { const [y, mo, d] = new Intl.DateTimeFormat('en-CA', { timeZone: place.tz }).format(m).split('-').map(Number); return Date.UTC(y, mo - 1, d) / DAY; };
export const inDays = m => { const n = dayNo(m) - dayNo(Date.now()); if (n < 0) return n === -1 ? 'Yesterday' : n > -60 ? `${-n} days ago` : `${Math.round(-n / 30.44)} months ago`; return n < 1 ? 'Today' : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : n < 730 ? `In ${Math.round(n / 30.44)} months` : `In ${Math.round(n / 365.25)} years`; };
export const date = (m, long) => fmt(m, { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', ...(Math.abs(m - Date.now()) > 300 * DAY && { year: 'numeric' }) });
export const country = c => { try { return new Intl.DisplayNames('en', { type: 'region' }).of(c); } catch { return c; } };
export const when = (e, long) => `${date(e.time, long)}, ${clock(e.time)}`;
export const cloudAt = m => clouds?.find(c => m >= c.a && m < c.b)?.v ?? null;
export const cloudText = c => `${Math.round(c)}% cloud cover forecast`;
export const years = e => { if (!(e.gap >= 1.5) || e.wow < .1) return ''; const n = Math.round(e.gap); return e.more ? `Nothing as good of this kind comes here for at least ${n} years.` : `The next one as good from here is in ${n} years.`; };
const region = e => e.near ? `near ${esc(e.near[0])}, ${country(e.near[1])}` : 'far from any large city';
export const path = e => e.type !== 'solar' || e.kind === 'partial' ? '' : `The path\u2019s midpoint is ${region(e)}${e.kind === 'total' && e.secs > 60 ? `, where the Sun stays covered for about ${Math.floor(e.secs / 60)} minutes` : ''}.`;

// distances in miles where people use them, rounded to what the reckoning is good for
export const far = km => { const mi = ['US', 'GB', 'LR'].includes(place.country), x = mi ? km / 1.609 : km, n = 10 ** Math.max(1, Math.floor(Math.log10(x)) - 1); return `${(Math.max(1, Math.round(x / n)) * n).toLocaleString('en-US')} ${mi ? 'miles' : 'km'}`; };
export const trip = e => !e.there ? '' : e.type === 'aurora' ? `The forecast makes it likely about ${far(e.there.km)} ${e.dir} of here.` : `The path comes within about ${far(e.there.km)} of ${esc(place.name)}, to the ${e.there.dir}.`;
export const link = (e, text = e.title) => `<a href="/event/${e.id}">${text}</a>`;
export const lower = s => s.replace(/^(In|Today|Tomorrow|Yesterday)/, w => w.toLowerCase());
export function row(x) {
  const { e, away } = x, c = cloudAt(e.time), y = m => fmt(m, { year: 'numeric' });
  return `<li><p class="date"><b>${fmt(e.time, { day: 'numeric' })}</b>${fmt(e.time, { month: 'short' })}${y(e.time) === y(Date.now()) || (e.time > Date.now() && e.time - Date.now() < 300 * DAY) ? '' : ` ${y(e.time)}`}</p><div><h3>${link(e)}</h3><p>${away ? trip(e) : e.why}</p><p class="meta">${follows(e.id) ? 'Following. ' : ''}${away ? '' : `${fmt(e.time, { weekday: 'long' })}, ${clock(e.time)}`}${c === null || away ? '' : `. ${cloudText(c)}`}</p></div></li>`;
}

function drawTonight() {
  if (!night) return; const { set, rise, black, up, lit, mid } = night, c = cloudAt(Math.max(Date.now(), mid - 2 * HOUR)), parts = [];
  const span = u => { const first = u.from - Math.max(set ?? 0, Date.now()) < 1.3 * HOUR, last = rise && rise - u.to < 1.5 * HOUR; return first && last ? 'until dawn' : first ? `until ${clock(u.to)}` : last ? `from ${clock(u.from)}` : `${clock(u.from)} to ${clock(u.to)}`; };
  parts.push(['Night', set && rise ? `${clock(set)} to ${clock(rise)}${black && black > set ? `, fully dark by ${clock(black)}` : ''}` : up.length ? 'The Sun does not rise' : 'The Sun does not set']);
  if (up.length) parts.push(['In the sky', up.map(u => `${u.body}${u.body === 'Moon' ? ` (${Math.round(lit * 100)}% lit)` : ''} ${span(u)}`).join(', ')]);
  parts.push(['Clouds', c !== null ? cloudText(c) : place.country !== 'US' ? 'No forecast for this location yet' : clouds === null ? 'Loading' : 'The forecast could not be loaded']);
  if (storm) parts.push(['Aurora', storm.text]);
  $('tonight').innerHTML = `<h2>${set && Date.now() < set - 6 * HOUR ? 'Coming night' : 'Tonight'}</h2><dl>${parts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
}


export function calendar(e) {
  const z = m => new Date(m).toISOString().replace(/[-:]|\.\d+/g, ''), t = s => s.replace(/[,;\\]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SkyStalker//EN', 'BEGIN:VEVENT', `UID:${e.id}@skystalker.net`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.time)}`, `DTEND:${z(e.time + HOUR)}`, `SUMMARY:${t(e.title)}`, `DESCRIPTION:${t(`${e.why}${e.here ? ` Look ${e.dir}, ${rules.height(e.alt)}.` : ''} ${e.warn ?? ''}`)}`, `URL:https://skystalker.net/event/${e.id}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${e.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// the sky view, its code and the stars load when it is opened, never with the page
export async function look(b, e) {
  const was = b.innerHTML; b.disabled = true; b.textContent = 'Opening\u2026';
  try { const [m, x] = await Promise.all([import('./look.js'), import('./events.js')]); await m.open({ sky: x.makeSky(place.lat, place.lon), fmt, clock }, e); b.innerHTML = was; } catch { b.textContent = 'Could not open. Try again'; } b.disabled = false;
}

/* ---- questions about the place go to the worker, or to the same code on the page where workers are not allowed ---- */
let worker, calls = 0, page = null; const waiting = new Map();
const here = async (q, args) => { page ??= (await import('./events.js')).localizer(place, world); return page[q](...args); };
function begin() {
  page = null; for (const w of waiting.values()) w.done(new Promise(() => {})); waiting.clear();
  if (worker === undefined) try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waiting.get(data.id)?.done(data.out); waiting.delete(data.id); }; worker.onerror = () => { worker = null; for (const w of waiting.values()) w.done(here(w.q, w.args)); waiting.clear(); }; } catch { worker = null; }
  worker?.postMessage({ set: { place: { lat: place.lat, lon: place.lon }, world } });
}
export const ask = (q, ...args) => worker ? new Promise(done => { const id = ++calls; waiting.set(id, { done, q, args }); worker.postMessage({ id, ask: q, args }); }) : here(q, args);

async function load() {
  const me = ++run; night = clouds = storm = null; $('tonight').innerHTML = ''; view.wait(); around();
  try {
    world ??= await (async () => { const r = await fetch('/data/events.json'); if (!r.ok) throw new Error(r.status); return r.json(); })(); begin();
    const [t] = await Promise.all([ask('tonight', Date.now()), view.load(() => me === run)]); if (me !== run) return; night = t; view.draw(); drawTonight(); weather(me); aurora(me);
  } catch { if (me === run) $('view').innerHTML = '<p class="empty">The events could not be loaded. Reload the page to try again.</p>'; }
}
function around() {
  $('placeName').textContent = place.guess ? `${place.name} (change)` : place.name;
  $('tzNote').textContent = `Everything here is worked out for ${place.name}${place.guess ? ', chosen from your time zone' : ''}. Times are ${fmt(Date.now(), { timeZoneName: 'long' }).split(', ').pop().replace(/^GMT.*/, 'local')}.`;
}

/* ---- clouds: the National Weather Service, for places it covers ---- */
async function weather(me) {
  if (place.country !== 'US') return; let got = [];
  try {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return (await r.json()).properties; };
    const g = await get((await get(`https://api.weather.gov/points/${+place.lat.toFixed(4)},${+place.lon.toFixed(4)}`)).forecastGridData);
    got = g.skyCover.values.map(({ validTime, value }) => { const [t, d] = validTime.split('/'), [, D, H] = d.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/), a = Date.parse(t); return { a, b: a + (+(D || 0) * 24 + +(H || 0)) * HOUR, v: value }; });
  } catch { /* the page works without clouds and says so */ }
  if (me !== run) return; clouds = got; view.draw(); drawTonight();
}
/* ---- aurora: NOAA's Kp forecast against the Kp this place needs, as a degree and not a cutoff ---- */
async function aurora(me) {
  const need = rules.auroraKp(place.lat, place.lon), pole = place.lat < 0 ? 'south' : 'north';
  try {
    const r = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json'); if (!r.ok) throw new Error(r.status);
    const dark = new Set(night.dark), next = (await r.json()).map(x => ({ t: Date.parse(x.time_tag + 'Z'), kp: +x.kp })).filter(x => x.t > Date.now() - 3 * HOUR); if (me !== run) return; if (!next.length) throw new Error('empty');
    const hrs = next.flatMap(x => [0, 1, 2].map(h => ({ t: x.t + h * HOUR, kp: x.kp })).filter(h => dark.has(h.t))), top = hrs.reduce((p, c) => c.kp > p.kp ? c : p, { kp: -1 });
    if (top.kp < 0) storm = { text: 'No dark sky in the forecast period' };
    else {
      const p = rules.auroraChance(top.kp, need), word = p < .03 ? 'Very unlikely here' : p < .2 ? 'Unlikely here' : p < .5 ? 'Possible here' : 'Likely here', seen = rules.auroraView(top.kp, need);
      storm = { text: `${word} in the next three days` };
      storm.news = p >= .03 || seen.there?.wow > .02;
      storm.event = { id: 'aurora', type: 'aurora', time: top.t, here: p >= .03, alt: Math.min(85, 10 + Math.max(0, top.kp - need) * 32), dir: pole, sun: -18, ...seen, gear: `Your eyes and a clear view to the ${pole}`, title: `Aurora: ${word.replace(' here', p < .2 ? ' here' : '').toLowerCase()}`, what: 'Storms from the Sun make the aurora reach farther from the poles.', why: `The storm forecast peaks at Kp ${Math.round(top.kp * 10) / 10} on a scale of 0 to 9${need < 9.5 ? `, and about ${Math.max(0, Math.round(need))} brings it to the ${pole}ern horizon here` : ''}.` };
    }
  } catch { if (me === run) storm = { text: 'The forecast could not be loaded' }; }
  if (me === run) { view.draw(); drawTonight(); }
}

/* ---- the settings box ---- */
export function openSettings() {
  $('reach').innerHTML = Object.entries(TRAVEL).map(([k, t]) => `<label><input type="radio" name="reach" value="${k}" ${k === settings.reach ? 'checked' : ''}>${t}</label>`).join('');
  $('kinds').innerHTML = Object.entries(KINDS).map(([k, t]) => `<label><input type="checkbox" value="${k}" ${settings.off.includes(k) ? '' : 'checked'}>${t}</label>`).join(''); $('kindDlg').showModal();
}
$('kinds').onchange = () => change({ off: [...$('kinds').querySelectorAll('input:not(:checked)')].map(i => i.value) });
$('reach').onchange = ev => change({ reach: ev.target.value });

/* ---- the place: a city anywhere, a US ZIP code, or where the visitor is ---- */
let cities; const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function places() {
  if (cities) return cities; const r = await fetch('/data/places.txt'); if (!r.ok) throw new Error(r.status); const [z, ...l] = (await r.text()).split('\n'), zones = z.split('|');
  return cities = l.map(s => { const [name, country, state, lat, lon, tz] = s.split('|'); return { name, country, state, lat: +lat, lon: +lon, tz: zones[tz], key: plain(name) }; });
}
const nearest = async (lat, lon) => { const k = Math.cos(lat * Math.PI / 180), far = c => (c.lat - lat) ** 2 + (((c.lon - lon + 540) % 360 - 180) * k) ** 2; return (await places()).reduce((p, c) => far(c) < far(p) ? c : p); };
const setPlace = p => { place = p; settings.place = p; store(); $('placeDlg').close(); load(); };
const full = c => `${c.name}, ${c.state ? `${c.state}, ` : ''}${country(c.country)}`;
let hits = [], typed = 0;
async function search() {
  const me = ++typed, q = plain($('find').value.trim()), say = t => { $('placeMsg').textContent = t; }; hits = []; $('found').innerHTML = ''; say(''); if (q.length < 2) return;
  try {
    if (/^\d+$/.test(q)) {
      if (q.length !== 5) return; const r = await fetch('/data/us-zip.txt'); if (!r.ok) throw new Error(r.status); const hit = ('\n' + await r.text()).match(new RegExp(`\\n${q} (\\S+) (\\S+)`));
      if (hit) { const c = await nearest(+hit[1], +hit[2]); hits = [{ lat: +hit[1], lon: +hit[2], tz: c.tz, country: 'US', name: `ZIP ${q}`, label: `ZIP ${q}, near ${c.name}` }]; }
    } else { const [n, ...w] = q.split(/\s*,\s*/), l = (await places()).filter(c => c.key.startsWith(n) && w.every(x => plain(full(c)).includes(x))); hits = l.sort((a, b) => (b.key === n) - (a.key === n)).slice(0, 7).map(c => ({ lat: c.lat, lon: c.lon, tz: c.tz, country: c.country, name: c.name, label: full(c) })); }
    if (me !== typed) return; $('found').innerHTML = hits.map((h, i) => `<button type="button" data-hit="${i}">${esc(h.label)}</button>`).join(''); if (!hits.length) say('No match. Try the nearest larger city.');
  } catch { if (me === typed) say('The list of places could not be loaded. Try again.'); }
}
const pick = i => { if (hits[i]) { const { label, ...p } = hits[i]; setPlace(p); } };
$('find').oninput = search; $('placeForm').onsubmit = ev => { ev.preventDefault(); pick(0); }; $('found').onclick = ev => { const b = ev.target.closest('[data-hit]'); if (b) pick(+b.dataset.hit); };
$('placeBtn').onclick = () => { $('find').value = ''; search(); $('placeDlg').showModal(); };
$('geo').onclick = () => {
  $('placeMsg').textContent = 'Finding you\u2026';
  navigator.geolocation.getCurrentPosition(async p => { const lat = +p.coords.latitude.toFixed(2), lon = +p.coords.longitude.toFixed(2); try { const c = await nearest(lat, lon); setPlace({ lat, lon, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, country: c.country, name: `Near ${c.name}` }); } catch { $('placeMsg').textContent = 'The list of places could not be loaded. Try again.'; } }, () => { $('placeMsg').textContent = 'Your location is not available. Search for a city instead.'; }, { timeout: 15000 });
};
// before a visitor says where they are: the largest city of their time zone
async function guess() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; let z = {}; try { z = await (await fetch('/data/zones.json')).json(); } catch { /* fall through to London */ }
  const same = t => new Intl.DateTimeFormat('en-US', { timeZone: t }).resolvedOptions().timeZone, k = z[tz] ? tz : Object.keys(z).find(t => { try { return same(t) === same(tz); } catch { return false; } }), [name, c, lat, lon] = z[k] ?? ['London', 'GB', 51.51, -.13];
  return { name, country: c, lat, lon, tz: z[k] ? tz : 'Europe/London', guess: true };
}


$('skyBtn').onclick = () => look($('skyBtn'));
document.addEventListener('click', ev => {
  const d = ev.target.closest?.('dialog'); if (ev.target.closest?.('[data-close]') || (ev.target === d && d.open)) d.close();
  const f = ev.target.closest?.('[data-follow]')?.dataset.follow; if (f) change({ follow: follows(f) ? settings.follow.filter(x => x !== f) : [...settings.follow, f] });
});
export async function start(v) { view = v; place = settings.place?.tz ? settings.place : await guess(); load(); }
