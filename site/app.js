// The page. The world's record of events (data/events.json) goes to a worker, which works out what each one looks like from the
// visitor's place; this file puts them in order and draws them. The sky view, the stars and the place list load only when asked for.
import { art, caption } from './art.js';

const $ = id => document.getElementById(id), DAY = 864e5, HOUR = 36e5, AHEAD = 420 * DAY;
const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ } };
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), cap = s => s[0].toUpperCase() + s.slice(1);
const TRAVEL = { home: 'Stay near home', near: 'A few hours\u2019 drive', country: 'Across the country', world: 'Anywhere in the world' };
const KINDS = { solar: 'Solar eclipses', lunar: 'Lunar eclipses', meteor: 'Meteor showers', planet: 'Planets at their best', pair: 'Close pairs', moon: 'Full moons', aurora: 'Aurora' };

let place = null, events = [], night = null, clouds = null, storm = null, off = new Set(stored('skystalker.off', [])), reach = stored('skystalker.reach', 'country'), run = 0, rules;

/* ---- words for times, in the place's own time zone and the visitor's own 12 or 24 hour clock ---- */
const h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
const fmt = (m, o) => new Intl.DateTimeFormat('en-US', { timeZone: place.tz, ...(o.hour && (h12 ? { hour12: true } : { hourCycle: 'h23' })), ...o }).format(m);
const clock = m => fmt(m, { hour: 'numeric', minute: '2-digit' });
const dayNo = m => { const [y, mo, d] = new Intl.DateTimeFormat('en-CA', { timeZone: place.tz }).format(m).split('-').map(Number); return Date.UTC(y, mo - 1, d) / DAY; };
const inDays = m => { const n = dayNo(m) - dayNo(Date.now()); return n < 1 ? 'Today' : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : `In ${Math.round(n / 30.44)} months`; };
const date = (m, long) => fmt(m, { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', ...(m - Date.now() > 300 * DAY && { year: 'numeric' }) });
const country = c => { try { return new Intl.DisplayNames('en', { type: 'region' }).of(c); } catch { return c; } };
const when = (e, long) => `${date(e.time, long)}, ${clock(e.time)}`;
const cloudAt = m => clouds?.find(c => m >= c.a && m < c.b)?.v ?? null;
const cloudText = c => `${Math.round(c)}% cloud cover forecast`;
const years = e => { if (!(e.gap >= 1.5) || e.wow < .1) return ''; const n = Math.round(e.gap); return e.more ? `Nothing as good of this kind comes here for at least ${n} years.` : `The next one as good from here is in ${n} years.`; };
const region = e => e.near ? `near ${esc(e.near[0])}, ${country(e.near[1])}` : 'far from any large city';
const path = e => e.type !== 'solar' || e.kind === 'partial' ? '' : `The path\u2019s midpoint is ${region(e)}${e.kind === 'total' && e.secs > 60 ? `, where the Sun stays covered for about ${Math.floor(e.secs / 60)} minutes` : ''}.`;

/* ---- the front page ---- */
const order = () => rules.order([...events, ...(storm?.event ? [storm.event] : [])].filter(e => e.time > Date.now() - 2 * HOUR), Date.now(), { off, cloudAt, reach });
// distances in miles where people use them, rounded to what the reckoning is good for
const far = km => { const mi = ['US', 'GB', 'LR'].includes(place.country), x = mi ? km / 1.609 : km, n = 10 ** Math.max(1, Math.floor(Math.log10(x)) - 1); return `${(Math.max(1, Math.round(x / n)) * n).toLocaleString('en-US')} ${mi ? 'miles' : 'km'}`; };
const trip = e => !e.there ? '' : e.type === 'aurora' ? `The forecast makes it likely about ${far(e.there.km)} ${e.dir} of here.` : `The path comes within about ${far(e.there.km)} of ${esc(place.name)}, to the ${e.there.dir}.`;
const link = (e, text) => `<a href="#${e.id}">${text}</a>`;
const kicker = ({ e, away }) => `<p class="kick">${away ? `${far(e.there.km)} away, ${inDays(e.time).replace('In', 'in').replace('To', 'to')}` : inDays(e.time)}</p>`;
const line = ({ e, away }) => away ? `${date(e.time)}` : when(e);
function row(x) {
  const { e, away } = x, c = cloudAt(e.time);
  return `<li><p class="date"><b>${fmt(e.time, { day: 'numeric' })}</b>${fmt(e.time, { month: 'short', ...(fmt(e.time, { year: 'numeric' }) !== fmt(Date.now(), { year: 'numeric' }) && e.time - Date.now() > 300 * DAY && { year: 'numeric' }) })}</p><div><h3>${link(e, e.title)}</h3><p>${away ? trip(e) : e.why}</p><p class="meta">${away ? '' : `${fmt(e.time, { weekday: 'long' })}, ${clock(e.time)}`}${c === null || away ? '' : `. ${cloudText(c)}`}</p></div></li>`;
}
function draw() {
  $('placeName').textContent = place.guess ? `${place.name} (change)` : place.name;
  $('tzNote').textContent = `Everything here is worked out for ${place.name}${place.guess ? ', chosen from your time zone' : ''}. Times are ${fmt(Date.now(), { timeZoneName: 'long' }).split(', ').pop()}.`;
  if (!events.length) return;
  const list = order(), shown = list.filter(x => !x.off), [lead, ...rest] = shown, side = rest.slice(0, 3), used = new Set([lead, ...side]), now = Date.now(), byDate = (a, b) => a.e.time - b.e.time;
  const left = shown.filter(x => !used.has(x)), soon = left.filter(x => !x.away && x.e.here !== false && x.e.time < now + 35 * DAY).sort(byDate), later = left.filter((x, i) => !x.away && x.e.here && x.e.time >= now + 35 * DAY && left.findIndex(y => y.e.title === x.e.title && y.e.time >= now + 35 * DAY) === i).slice(0, 10).sort(byDate), trips = left.filter(x => x.away).sort(byDate);
  const missed = list.find(x => x.off && lead && x.score > lead.score);
  const story = (x, big) => `<article class="${big ? 'lead' : 'side'}"><a class="pic" href="#${x.e.id}" tabindex="-1" aria-hidden="true">${big ? art(x.e, 1200, 560, x.away) : art(x.e, 480, 270, x.away)}</a>${big ? `<p class="cap">${caption(x.e, x.away)}</p>` : ''}<div class="say">${kicker(x)}<h2>${link(x.e, x.e.title)}</h2><p class="when">${line(x)}</p><p>${big ? `${x.e.what} ${x.e.why}${x.e.there ? ` ${trip(x.e)}` : ''}` : x.away ? trip(x.e) : x.e.why}</p>${big && !x.away && years(x.e) ? `<p>${years(x.e)}</p>` : ''}${!x.away && cloudAt(x.e.time) !== null ? `<p class="meta">${cloudText(cloudAt(x.e.time))}</p>` : ''}</div></article>`;
  const part = (title, xs, c = '') => xs.length ? `<section class="${c}"><h2>${title}</h2><ul class="rows">${xs.map(row).join('')}</ul></section>` : '';
  $('front').innerHTML = `<div class="top"><div class="main-col">${lead ? story(lead, true) : '<p class="empty">No kinds of event are switched on.</p>'}${part('The coming weeks', soon, 'wide')}</div><div class="sides">${side.map(x => story(x)).join('')}</div></div>
<div class="bar"><button id="kindBtn" aria-haspopup="dialog">${off.size ? `Your front page: ${Object.keys(KINDS).length - off.size} of ${Object.keys(KINDS).length} kinds` : 'Your front page'}</button>${missed ? `<p>Not shown: ${link(missed.e, missed.e.title)}, ${date(missed.e.time)}</p>` : ''}</div>
<div class="cols">${part('Further ahead', later, 'wide')}${part('If you travel', trips)}</div>`;
  $('kindBtn').onclick = kinds;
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

/* ---- one event: opened by its address (#id), so it can be shared ---- */
const find = id => id && (id === 'aurora' ? storm?.event : events.find(e => e.id === id));
async function show() {
  const e = find(decodeURIComponent(location.hash.slice(1))), d = $('eventDlg'); if (!e) { if (d.open) d.close(); return; }
  const c = cloudAt(e.time), away = e.type === 'solar' && !e.here, facts = [];
  if (e.here) facts.push(['Best time', when(e, true)], ['Where to look', `${cap(e.dir)}, ${rules.height(e.alt)}`]); else facts.push(['Greatest moment', `${when(e, true)}, in ${esc(place.name)} time`]);
  facts.push(['What you need', e.gear]); if (e.here) facts.push(['Clouds', c === null ? place.country === 'US' ? 'No forecast this far ahead' : 'No forecast for this location yet' : cloudText(c)]);
  d.innerHTML = `<div class="pic">${art(e, 900, 420, away)}</div><p class="cap">${caption(e, away)}</p><p class="kick">${inDays(e.time)}</p><h2 id="eventH">${e.title}</h2><p>${e.what} ${e.why}</p>${e.there ? `<p>${trip(e)}</p>` : ''}${path(e) ? `<p>${path(e)}</p>` : ''}${years(e) ? `<p>${years(e)}</p>` : ''}${e.warn ? `<p class="warn">${e.warn}</p>` : ''}
<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div id="curve"></div>
<div class="acts">${e.here && e.type !== 'aurora' ? '<button class="main" data-look>See it in the sky</button>' : ''}<button data-cal>Add to calendar</button><button data-close>Close</button></div>`;
  d.querySelector('[data-look]')?.addEventListener('click', ev => look(ev.currentTarget, e)); d.querySelector('[data-cal]').onclick = () => calendar(e);
  if (!d.open) d.showModal(); d.scrollTop = 0;
  if (e.here && e.type !== 'aurora') { const pts = await ask({ curve: { day: e.day, time: e.time, night: e.night, radiant: e.radiant, body: e.body } }); if ($('curve') && find(decodeURIComponent(location.hash.slice(1))) === e) $('curve').innerHTML = strip(e, pts); }
}
// its height through the night
function strip(e, c) {
  const W = innerWidth < 600 ? 360 : 720, H = 150, G = 122, a = c[0].m, b = c.at(-1).m, X = m => (m - a) / (b - a) * W, Y = alt => G - Math.max(-6, alt) / 90 * (G - 10), dim = s => Math.max(0, Math.min(1, (s + 18) / 24));
  const line = k => { let d = '', on = false; for (const p of c) { if (p[k] >= 0) { d += `${on ? 'L' : 'M'}${X(p.m).toFixed(1)} ${Y(p[k]).toFixed(1)}`; on = true; } else on = false; } return d; };
  let hours = ''; for (let m = Math.ceil(a / HOUR) * HOUR; m < b; m += HOUR) if (+new Intl.DateTimeFormat('en-US', { timeZone: place.tz, hour: 'numeric', hourCycle: 'h23' }).format(m) % 3 === 0 && X(m) > 24 && X(m) < W - 24) hours += `<text x="${X(m)}" y="${H - 9}" text-anchor="middle">${fmt(m, { hour: 'numeric' })}</text>`;
  const what = e.type === 'meteor' ? 'the point the meteors come from' : e.body === 'Sun' || e.body === 'Moon' ? `the ${e.body}` : e.body, moon = e.body !== 'Moon' && !e.day && line('moon');
  return `<svg class="strip" viewBox="0 0 ${W} ${H}" role="img" aria-label="Height of ${what} through the night, best at ${clock(e.time)}"><linearGradient id="nightG">${c.filter((_, i) => i % 3 === 0).map(p => `<stop offset="${((p.m - a) / (b - a)).toFixed(3)}" stop-color="rgb(${[[9, 86], [14, 124], [31, 176]].map(([x, y]) => Math.round(x + (y - x) * dim(p.sun)))})"/>`).join('')}</linearGradient><rect width="${W}" height="${G}" fill="url(#nightG)"/><path d="M0 ${G}H${W}" stroke="#66769a"/>${moon ? `<path d="${moon}" fill="none" stroke="#dfe5f1" stroke-width="1.6" stroke-dasharray="3 5"/>` : ''}<path d="${line('it')}" fill="none" stroke="#ffd467" stroke-width="3"/><circle cx="${X(e.time)}" cy="${Y(e.alt)}" r="6.5" fill="#ffd467" stroke="#0a0f1d" stroke-width="2"/>${hours}</svg><p class="cap">Height above the horizon: ${what}${moon ? ', with the Moon dashed' : ''}. The dot marks the best time.</p>`;
}
function calendar(e) {
  const z = m => new Date(m).toISOString().replace(/[-:]|\.\d+/g, ''), t = s => s.replace(/[,;\\]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SkyStalker//EN', 'BEGIN:VEVENT', `UID:${e.id}@skystalker.net`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.time)}`, `DTEND:${z(e.time + HOUR)}`, `SUMMARY:${t(e.title)}`, `DESCRIPTION:${t(`${e.why}${e.here ? ` Look ${e.dir}, ${rules.height(e.alt)}.` : ''} ${e.warn ?? ''}`)}`, `URL:https://skystalker.net/#${e.id}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${e.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function look(b, e) {
  const was = b.innerHTML; b.disabled = true; b.textContent = 'Opening\u2026';
  try { const [m, x] = await Promise.all([import('./look.js'), import('./events.js')]); $('eventDlg').close(); await m.open({ sky: x.makeSky(place.lat, place.lon), fmt, clock }, e); b.innerHTML = was; } catch { b.textContent = 'Could not open. Try again'; } b.disabled = false;
}

/* ---- the worker, or the same code on the page where workers are not allowed ---- */
let worker, calls = 0; const waiting = new Map();
function ask(msg) {
  const id = ++calls, here = async () => { const x = await import('./events.js'), s = x.makeSky(place.lat, place.lon); return msg.curve ? x.nightCurve(s, msg.curve) : { tonight: x.tonight(s, msg.now), events: x.eventsFor(s, msg.world, msg.now, msg.to) }; };
  if (worker === null) return here();
  if (!worker) try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waiting.get(data.id)?.done(data.out); waiting.delete(data.id); }; worker.onerror = () => { worker = null; for (const w of waiting.values()) w.done(w.here()); waiting.clear(); }; } catch { worker = null; return here(); }
  return new Promise(done => { waiting.set(id, { done, here }); worker.postMessage({ id, ...msg }); });
}
let world;
async function load() {
  const me = ++run, now = Date.now(); events = []; night = clouds = storm = null; draw(); $('tonight').innerHTML = ''; $('front').innerHTML = '<p class="empty">Working out your sky\u2026</p>';
  try {
    world ??= await (async () => { const r = await fetch('data/events.json'); if (!r.ok) throw new Error(r.status); return r.json(); })(); rules ??= await import('./rank.js');
    const got = await ask({ place: { lat: place.lat, lon: place.lon }, world, now, to: now + AHEAD }); if (me !== run) return; events = got.events; night = got.tonight; draw(); drawTonight(); show(); weather(me); aurora(me);
  } catch { if (me === run) $('front').innerHTML = '<p class="empty">The events could not be loaded. Reload the page to try again.</p>'; }
}

/* ---- clouds: the National Weather Service, for places it covers ---- */
async function weather(me) {
  if (place.country !== 'US') return; let got = [];
  try {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return (await r.json()).properties; };
    const g = await get((await get(`https://api.weather.gov/points/${+place.lat.toFixed(4)},${+place.lon.toFixed(4)}`)).forecastGridData);
    got = g.skyCover.values.map(({ validTime, value }) => { const [t, d] = validTime.split('/'), [, D, H] = d.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/), a = Date.parse(t); return { a, b: a + (+(D || 0) * 24 + +(H || 0)) * HOUR, v: value }; });
  } catch { /* the page works without clouds and says so */ }
  if (me !== run) return; clouds = got; draw(); drawTonight();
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
      const p = rules.auroraChance(top.kp, need), word = p < .03 ? 'Very unlikely here' : p < .2 ? 'Unlikely here' : p < .5 ? 'Possible here' : 'Likely here', view = rules.auroraView(top.kp, need);
      storm = { text: `${word} in the next three days` };
      if (p >= .03 || view.there?.wow > .02) storm.event = { id: 'aurora', type: 'aurora', time: top.t, here: p >= .03, alt: 10, dir: pole, sun: -18, ...view, gear: `Your eyes and a clear view to the ${pole}`, title: `Aurora: ${word.replace(' here', p < .2 ? ' here' : '').toLowerCase()}`, what: 'Storms from the Sun make the aurora reach farther from the poles.', why: `The storm forecast peaks at Kp ${Math.round(top.kp * 10) / 10} on a scale of 0 to 9${need < 9.5 ? `, and about ${Math.max(0, Math.round(need))} brings it to the ${pole}ern horizon here` : ''}.` };
    }
  } catch { if (me === run) storm = { text: 'The forecast could not be loaded' }; }
  if (me === run) { draw(); drawTonight(); if (location.hash === '#aurora') show(); }
}

/* ---- what to show ---- */
function kinds() { $('reach').innerHTML = Object.entries(TRAVEL).map(([k, t]) => `<label><input type="radio" name="reach" value="${k}" ${k === reach ? 'checked' : ''}>${t}</label>`).join(''); $('kinds').innerHTML = Object.entries(KINDS).map(([k, t]) => `<label><input type="checkbox" value="${k}" ${off.has(k) ? '' : 'checked'}>${t}</label>`).join(''); $('kindDlg').showModal(); }
$('kinds').onchange = () => { off = new Set([...$('kinds').querySelectorAll('input:not(:checked)')].map(i => i.value)); store('skystalker.off', [...off]); draw(); };
$('reach').onchange = ev => { reach = ev.target.value; store('skystalker.reach', reach); draw(); };

/* ---- the place: a city anywhere, a US ZIP code, or where the visitor is ---- */
let cities; const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function places() {
  if (cities) return cities; const r = await fetch('data/places.txt'); if (!r.ok) throw new Error(r.status); const [z, ...l] = (await r.text()).split('\n'), zones = z.split('|');
  return cities = l.map(s => { const [name, country, state, lat, lon, tz] = s.split('|'); return { name, country, state, lat: +lat, lon: +lon, tz: zones[tz], key: plain(name) }; });
}
const nearest = async (lat, lon) => { const k = Math.cos(lat * Math.PI / 180), far = c => (c.lat - lat) ** 2 + (((c.lon - lon + 540) % 360 - 180) * k) ** 2; return (await places()).reduce((p, c) => far(c) < far(p) ? c : p); };
const setPlace = p => { place = p; store('skystalker.place', p); $('placeDlg').close(); load(); };
const full = c => `${c.name}, ${c.state ? `${c.state}, ` : ''}${country(c.country)}`;
let hits = [], typed = 0;
async function search() {
  const me = ++typed, q = plain($('find').value.trim()), say = t => { $('placeMsg').textContent = t; }; hits = []; $('found').innerHTML = ''; say(''); if (q.length < 2) return;
  try {
    if (/^\d+$/.test(q)) {
      if (q.length !== 5) return; const r = await fetch('data/us-zip.txt'); if (!r.ok) throw new Error(r.status); const hit = ('\n' + await r.text()).match(new RegExp(`\\n${q} (\\S+) (\\S+)`));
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
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; let z = {}; try { z = await (await fetch('data/zones.json')).json(); } catch { /* fall through to London */ }
  const same = t => new Intl.DateTimeFormat('en-US', { timeZone: t }).resolvedOptions().timeZone, k = z[tz] ? tz : Object.keys(z).find(t => { try { return same(t) === same(tz); } catch { return false; } }), [name, c, lat, lon] = z[k] ?? ['London', 'GB', 51.51, -.13];
  return { name, country: c, lat, lon, tz: z[k] ? tz : 'Europe/London', guess: true };
}

$('skyBtn').onclick = () => look($('skyBtn'));
addEventListener('hashchange', show);
$('eventDlg').addEventListener('close', () => { if (location.hash) history.replaceState(null, '', location.pathname); });
document.addEventListener('click', ev => { const d = ev.target.closest?.('dialog'); if (ev.target.closest?.('[data-close]') || (ev.target === d && d.open)) d.close(); });
place = stored('skystalker.place', null); if (!place?.tz || !place.country || !Number.isFinite(place.lat)) place = await guess();
load();
