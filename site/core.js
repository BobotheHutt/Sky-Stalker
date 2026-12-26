// What every view shares: the settings, the place, words for times and distances, the worker that knows the place, clouds, the
// aurora, and the parts of the page around the view. app.js picks the view.
import { KINDS, plain, bare } from './names.js';
import * as rules from './rank.js';
import { Clouds, load as loadClouds, loadUsual, sayClouds, percent, through } from './clouds.js';

// FILES is written in by tools/build.mjs: where each data file is, with the fingerprint of its contents in its name

export const $ = id => document.getElementById(id), DAY = 864e5, HOUR = 36e5, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), cap = s => s[0].toUpperCase() + s.slice(1);

/* ---- everything a visitor has chosen, in one record: kept in this browser, and able to move into an account as it is ---- */
const KEY = 'skystalker', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export const settings = { place: null, off: [], reach: 'country', follow: [], fav: [], recent: [], ...read() };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage off */ } };
export function change(o) { Object.assign(settings, o); store(); view?.draw(); }
export const follows = id => settings.follow.includes(id);
const TRAVEL = { home: 'Stay near home', near: 'A few hours\u2019 drive', country: 'Across the country', world: 'Anywhere in the world' };

export let place = null, night = null, clouds = null, storm = null; let usual = null, view = null, run = 0;

/* ---- words for times, in the place's own time zone and the visitor's own 12 or 24 hour clock ---- */
const h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
export const fmt = (m, o) => new Intl.DateTimeFormat('en-US', { timeZone: place.tz, ...(o.hour && (h12 ? { hour12: true } : { hourCycle: 'h23' })), ...o }).format(m);
export const clock = m => fmt(m, { hour: 'numeric', minute: '2-digit' });
const dayNo = m => { const [y, mo, d] = new Intl.DateTimeFormat('en-CA', { timeZone: place.tz }).format(m).split('-').map(Number); return Date.UTC(y, mo - 1, d) / DAY; };
export const inDays = m => { const n = dayNo(m) - dayNo(Date.now()); if (n < 0) return n === -1 ? 'Yesterday' : n > -60 ? `${-n} days ago` : `${Math.round(-n / 30.44)} months ago`; return n < 1 ? 'Today' : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : n < 730 ? `In ${Math.round(n / 30.44)} months` : `In ${Math.round(n / 365.25)} years`; };
export const date = (m, long) => fmt(m, { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', ...(Math.abs(m - Date.now()) > 300 * DAY && { year: 'numeric' }) });
export const country = c => { try { return new Intl.DisplayNames('en', { type: 'region' }).of(c); } catch { return c; } };
export const when = (e, long) => `${date(e.time, long)}, ${clock(e.time)}`;
export const cloudAt = m => clouds?.at?.(m) ?? null, cloudText = sayClouds;      // clouds: null while loading, false when there are none
// the chance of seeing an event through the clouds at its best time, and the words for it, or for why there is none yet
// from the forecast while it reaches that far, and from then on what is usual here in that month
export const usualOf = (e, m = e.time) => m < Date.now() - HOUR ? null : usual?.chance(m, through(e)) ?? null;
export const chanceOf = (e, m = e.time) => clouds?.chance?.(m, through(e)) ?? usualOf(e, m);
export const chanceText = e => { const p = chanceOf(e); return p === null ? '' : cloudAt(e.time) ? `${percent(p)} chance of seeing it through the clouds` : `Usual chance through the clouds in ${fmt(e.time, { month: 'long' })}: ${percent(p)}`; };
export const noClouds = m => clouds === null ? 'Loading' : clouds && m > clouds.hours.at(-1) ? 'The forecast reaches 7 days ahead' : 'The forecast could not be loaded';
export const years = e => { if (!(e.gap >= 1.5) || e.wow < .1) return ''; const n = Math.round(e.gap); return e.more ? `Nothing as good of this kind comes here for at least ${n} years.` : `The next one as good from here is in ${n} years.`; };
const region = e => e.near ? `near ${esc(e.near[0])}, ${country(e.near[1])}` : 'far from any large city';
export const path = e => e.type !== 'solar' || e.kind === 'partial' ? '' : `The path\u2019s midpoint is ${region(e)}${e.kind === 'total' && e.secs > 60 ? `, where the Sun stays covered for about ${Math.floor(e.secs / 60)} minutes` : ''}.`;

// distances in miles where people use them, rounded to what the reckoning is good for
export const far = km => { const mi = ['US', 'GB', 'LR'].includes(place.country), x = mi ? km / 1.609 : km, n = 10 ** Math.max(1, Math.floor(Math.log10(x)) - 1); return `${(Math.max(1, Math.round(x / n)) * n).toLocaleString('en-US')} ${mi ? 'miles' : 'km'}`; };
export const trip = e => !e.there ? '' : e.type === 'aurora' ? `The forecast makes it likely about ${far(e.there.km)} ${e.dir} of here.` : `The path comes within about ${far(e.there.km)} of ${esc(place.name)}, to the ${e.there.dir}.`;
export const link = (e, text = e.title) => `<a href="/event/${e.id}">${text}</a>`;
export const lower = s => s.replace(/^(In|Today|Tomorrow|Yesterday)/, w => w.toLowerCase());
export function row(x) {
  const { e, away } = x, c = chanceText(e), y = m => fmt(m, { year: 'numeric' });
  return `<li><p class="date"><b>${fmt(e.time, { day: 'numeric' })}</b>${fmt(e.time, { month: 'short' })}${y(e.time) === y(Date.now()) || (e.time > Date.now() && e.time - Date.now() < 300 * DAY) ? '' : ` ${y(e.time)}`}</p><div><h3>${link(e)}</h3><p>${away ? trip(e) : e.why}</p><p class="meta">${follows(e.id) ? 'Following. ' : ''}${away ? '' : `${fmt(e.time, { weekday: 'long' })}, ${clock(e.time)}`}${!c || away ? '' : `. ${c}`}</p></div></li>`;
}

function drawTonight() {
  if (!night) return; const { set, rise, black, up, lit, mid, light } = night, c = cloudAt(Math.max(Date.now(), mid - 2 * HOUR)), parts = [];
  const span = u => { const first = u.from - Math.max(set ?? 0, Date.now()) < 1.3 * HOUR, last = rise && rise - u.to < 1.5 * HOUR; return first && last ? 'until dawn' : first ? `until ${clock(u.to)}` : last ? `from ${clock(u.from)}` : `${clock(u.from)} to ${clock(u.to)}`; };
  parts.push(['Night', set && rise ? `${clock(set)} to ${clock(rise)}${black && black > set ? `, fully dark by ${clock(black)}` : ''}` : light ? 'The Sun does not set' : 'The Sun does not rise']);
  if (up.length) parts.push(['In the sky', up.map(u => `${u.body}${u.body === 'Moon' ? ` (${Math.round(lit * 100)}% lit)` : ''} ${span(u)}`).join(', ')]);
  parts.push(['Clouds', c !== null ? cloudText(c) : noClouds(mid)]);
  if (storm) parts.push(['Aurora', storm.text]);
  $('tonight').innerHTML = `<h2>${set && Date.now() < set - 6 * HOUR ? 'Coming night' : 'Tonight'}</h2><dl>${parts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
}


export function calendar(e) {
  const z = m => new Date(m).toISOString().replace(/[-:]|\.\d+/g, ''), t = s => s.replace(/[,;\\]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SkyStalker//EN', 'BEGIN:VEVENT', `UID:${e.id}@skystalker.net`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.time)}`, `DTEND:${z(e.time + HOUR)}`, `SUMMARY:${t(e.title)}`, `DESCRIPTION:${t(`${e.why}${e.here ? ` Look ${e.dir}, ${rules.height(e.alt)}.` : ''} ${e.warn ?? ''}`)}`, `URL:https://skystalker.net/event/${e.id}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${e.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/* ---- questions about the place go to the worker, or to the same code on the page where workers are not allowed ---- */
let worker, calls = 0, page = null; const waiting = new Map();
const here = async (q, args) => { page ??= (await import('./world.js')).everything(place, FILES); return page[q](...args); };
function begin() {
  page = null; for (const w of waiting.values()) w.done(new Promise(() => {})); waiting.clear();
  if (worker === undefined) try { worker = new Worker(document.body.dataset.worker, { type: 'module' }); worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.bad ? w?.fail(new Error(data.bad)) : w?.done(data.out); }; worker.onerror = () => { worker = null; for (const w of waiting.values()) w.done(here(w.q, w.args)); waiting.clear(); }; } catch { worker = null; }
  worker?.postMessage({ set: { place: { lat: place.lat, lon: place.lon }, files: { events: new URL(FILES.events, location.origin).href } } });
}
export const ask = (q, ...args) => worker ? new Promise((done, fail) => { const id = ++calls; waiting.set(id, { done, fail, q, args }); worker.postMessage({ id, ask: q, args }); }) : here(q, args);

async function load() {
  const me = ++run; night = clouds = usual = storm = null; $('tonight').innerHTML = ''; view.wait(); around();
  try {
    begin();
    const [t] = await Promise.all([ask('tonight', Date.now()), view.load(() => me === run)]); if (me !== run) return; night = t; view.draw(); drawTonight(); weather(me); aurora(me);
  } catch { if (me === run) $('view').innerHTML = '<p class="empty">The events could not be loaded. Reload the page to try again.</p>'; }
}
function around() {
  $('placeName').textContent = place.name; const away = !!settings.place && !same(place, settings.place); $('homeBtn').hidden = !away; if (away) { $('homeBtn').lastElementChild.textContent = `Back to ${settings.place.name}`; $('homeBtn').title = `Back to ${settings.place.name}`; }
  $('tzNote').textContent = `Everything here is worked out for ${place.name}${place.guess ? ', chosen from your time zone' : ''}. Times are ${fmt(Date.now(), { timeZoneName: 'long' }).split(', ').pop().replace(/^GMT.*/, 'local')}.`;
}

/* ---- clouds: our own file, from NOAA; in the United States the National Weather Service when that fails ---- */
async function weather(me) {
  loadUsual(place, DATA, load1).then(u => { if (me === run) { usual = u; view.draw(); } }).catch(() => {});      // the page works without them
  let got = false; try { got = await loadClouds(place, DATA, load1); } catch { if (place.country === 'US') got = await fromNWS().catch(() => false); }
  if (me !== run) return; clouds = got; view.draw(); drawTonight();
}
async function fromNWS() {
  const g = (await load1((await load1(`https://api.weather.gov/points/${+place.lat.toFixed(4)},${+place.lon.toFixed(4)}`, 10000)).properties.forecastGridData, 10000)).properties, hours = [], cover = [];
  for (const { validTime, value } of g.skyCover.values) { const [t, d] = validTime.split('/'), [, D, H] = d.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/); for (let h = 0; h < +(D || 0) * 24 + +(H || 0); h++) { hours.push(Date.parse(t) + h * HOUR); cover.push(value); } } return new Clouds(hours, cover, null, {});
}
/* ---- aurora: NOAA's Kp forecast against the Kp this place needs, as a degree and not a cutoff ---- */
// our own copy, one small file kept by the Worker for everyone; NOAA itself when that copy is missing or was not checked lately; an old copy, with its age, when both fail
const DATA = 'https://data.skystalker.net', API = 'https://api.skystalker.net', load1 = async (url, wait = 6000) => { const r = await fetch(url, { signal: AbortSignal.timeout(wait) }); if (!r.ok) throw new Error(r.status); return r.json(); };
async function kpForecast() {
  let kept = null; try { const a = await load1(`${DATA}/live/aurora.json`); kept = { made: a.made, list: a.kp.map(([h, kp]) => ({ t: h * HOUR, kp })) }; if (Date.now() - a.checked < 3 * HOUR) return kept; } catch { /* on to the source */ }
  try { return { made: Date.now(), list: (await load1('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', 10000)).map(x => ({ t: Date.parse(x.time_tag + 'Z'), kp: +x.kp })) }; } catch (e) { if (kept) return { ...kept, old: true }; throw e; }
}
async function aurora(me) {
  const need = rules.auroraKp(place.lat, place.lon), pole = place.lat < 0 ? 'south' : 'north';
  try {
    const got = await kpForecast(); const dark = new Set(night.dark), next = got.list.filter(x => x.t > Date.now() - 3 * HOUR); if (me !== run) return; if (!next.length) throw new Error('empty');
    const hrs = next.flatMap(x => [0, 1, 2].map(h => ({ t: x.t + h * HOUR, kp: x.kp })).filter(h => dark.has(h.t))), top = hrs.reduce((p, c) => c.kp > p.kp ? c : p, { kp: -1 });
    if (top.kp < 0) storm = { text: 'No dark sky in the forecast period' };
    else {
      const p = rules.auroraChance(top.kp, need), word = `${rules.chanceWord(p)} here`, seen = rules.auroraView(top.kp, need);
      storm = { text: `${word} in the next three days` };
      storm.news = p >= .03 || seen.there?.wow > .02;
      storm.event = { id: 'aurora', type: 'aurora', time: top.t, here: p >= .03, alt: Math.min(85, 10 + Math.max(0, top.kp - need) * 32), dir: pole, sun: -18, ...seen, gear: `Your eyes and a clear view to the ${pole}`, title: `Aurora: ${word.replace(' here', p < .2 ? ' here' : '').toLowerCase()}`, what: 'Storms from the Sun make the aurora reach farther from the poles.', why: `The storm forecast peaks at Kp ${Math.round(top.kp * 10) / 10} on a scale of 0 to 9${need < 9.5 ? `, and about ${Math.max(0, Math.round(need))} brings it to the ${pole}ern horizon here` : ''}.` };
    }
    storm.series = next; if (got.old) storm.text += `. The forecast is from ${lower(inDays(got.made)) === 'today' ? clock(got.made) : lower(inDays(got.made))}`;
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

/* ---- the place. Home is kept in the settings; a place being visited lasts as long as this browser tab, and every view follows it ---- */
const MOST = 5;
const session = v => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(KEY)); v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* storage off */ } return null; };
// cities come in small files: by the first two letters of the name, and by where they are (squares of 5 degrees, with what lies just outside)
const pieces = new Map(), piece = name => { if (!pieces.has(name)) pieces.set(name, fetch(name).then(r => { if (r.status === 404) return []; if (!r.ok) throw new Error(r.status); return r.text().then(t => t.split('\n').map(l => l.split('|'))); }).catch(e => { pieces.delete(name); throw e; })); return pieces.get(name); };
const city = ([name, country, state, lat, lon, tz]) => ({ name, country, state, lat: +lat, lon: +lon, tz, key: plain(name), bare: bare(name) });
const zones = async () => json(FILES.zones), json = u => { if (!pieces.has(u)) pieces.set(u, fetch(u).then(r => r.json())); return pieces.get(u); };
const apart = (lat, lon) => { const k = Math.cos(lat * Math.PI / 180); return c => (c.lat - lat) ** 2 + (((c.lon - lon + 540) % 360 - 180) * k) ** 2; };
async function nearest(lat, lon) { const l = (await piece(`${FILES.near}/${Math.min(35, Math.floor((lat + 90) / 5))}-${Math.floor(((lon + 540) % 360) / 5)}.txt`)).filter(r => r.length > 5).map(city), far = apart(lat, lon); return l.length ? l.reduce((p, c) => far(c) < far(p) ? c : p) : null; }
// the time zone of a point far from any city: that of the nearest large city of its country
async function zoneIn(lat, lon, cc) { const far = apart(lat, lon), l = Object.entries(await zones()).filter(([, z]) => z[1] === cc).map(([tz, z]) => ({ tz, lat: z[2], lon: z[3] })); return l.length ? l.reduce((p, c) => far(c) < far(p) ? c : p).tz : null; }
const near = async (lat, lon) => await nearest(lat, lon) ?? { name: 'here', country: '', state: '', lat, lon, tz: `Etc/GMT${lon / 15 > .5 ? '-' : lon / 15 < -.5 ? '+' : ''}${Math.abs(Math.round(lon / 15)) || ''}` };
const same = (a, b) => !!a && !!b && Math.abs(a.lat - b.lat) < .02 && Math.abs(a.lon - b.lon) < .02;
const full = c => `${c.name}, ${c.state ? `${c.state}, ` : ''}${country(c.country)}`, label = p => p.label ?? p.name;
const keep = ({ name, label, country, lat, lon, tz }) => ({ name, label, country, lat, lon, tz });
const once = l => l.filter((x, i) => l.findIndex(y => same(x, y)) === i);
// to a place: the first one chosen becomes home; after that others are visited, and home stays where it is
export function goTo(p) {
  p = keep(p); const left = place; if (!settings.place) settings.place = p; else session(same(p, settings.place) ? null : p);
  settings.recent = [p, ...(left && !left.guess ? [keep(left)] : []), ...settings.recent]; settings.recent = once(settings.recent).slice(0, MOST + 2); store(); place = same(p, settings.place) ? settings.place : p; $('placeDlg').close(); load();
}
let hits = [], typed = 0;
const say = t => { $('placeMsg').textContent = t; }, starIcon = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z" ${on ? 'class="on"' : ''}/></svg>`;
function rows() {                                              // the present place, favorites and recent places
  const list = [], isFav = p => settings.fav.some(f => same(f, p)), row = (p, kind) => { const i = list.push(p) - 1, now = same(p, place), at = same(p, settings.place); return `<li><button type="button" class="go" data-go="${i}" ${now ? 'aria-current="true"' : ''}>${esc(label(p))}${at ? ' <small>Home</small>' : ''}</button>${kind === 'now' && !at ? `<button type="button" class="small" data-home="${i}">Make home</button>` : ''}<button type="button" class="ic" data-star="${i}" aria-pressed="${isFav(p)}" aria-label="Favorite: ${esc(label(p))}">${starIcon(isFav(p))}</button>${kind === 'recent' ? `<button type="button" class="ic" data-drop="${i}" aria-label="Remove ${esc(label(p))}">\u00d7</button>` : ''}</li>`; };
  const others = [...(settings.place && !same(settings.place, place) ? [settings.place] : [])], fav = settings.fav.filter(p => !same(p, place) && !others.some(o => same(o, p))), recent = settings.recent.filter(p => !same(p, place) && !isFav(p) && !same(p, settings.place)).slice(0, MOST), part = (t, l, k) => l.length ? `<h3>${t}</h3><ul>${l.map(p => row(p, k)).join('')}</ul>` : '';
  $('mine').innerHTML = `<ul>${place.guess ? '' : row(keep(place), 'now')}${others.map(p => row(p, 'home')).join('')}</ul>${part('Favorites', fav, 'fav')}${part('Recent', recent, 'recent')}`;
  $('mine').onclick = ev => {
    const b = ev.target.closest('button'), d = b?.dataset; if (!b) return; const p = list[+(d.go ?? d.star ?? d.home ?? d.drop)];
    if (d.go) return same(p, place) ? $('placeDlg').close() : goTo(p);
    if (d.star) { if (isFav(p)) settings.fav = settings.fav.filter(f => !same(f, p)); else if (settings.fav.length >= MOST) return say(`There is room for ${MOST} favorites. Remove one first.`); else settings.fav = [...settings.fav, p]; }
    if (d.home) { settings.recent = once([settings.place, ...settings.recent]).filter(x => !same(x, p)); settings.place = p; session(null); place = p; around(); }
    if (d.drop) settings.recent = settings.recent.filter(x => !same(x, p)); say(''); store(); rows();
  };
}
function offer(list, q) { hits = list; $('found').innerHTML = hits.map((h, i) => `<button type="button" data-hit="${i}">${esc(h.label)}</button>`).join('') + (q ? `<button type="button" class="wide" data-osm>Search everywhere for \u201c${esc(q)}\u201d</button>` : ''); $('mine').hidden = !!$('find').value.trim(); }
async function search() {                                      // while typing: our own list, or a US ZIP code
  const me = ++typed, raw = $('find').value.trim(), q = plain(raw); hits = []; say(''); if (q.length < 2) return offer([]);
  try {
    let l = []; if (/^\d{5}$/.test(q)) { const hit = (await piece(`${FILES.zip}/${q.slice(0, 3)}.txt`)).map(l => l[0].split(' ')).find(l => l[0] === q); if (hit) { const c = await near(+hit[1], +hit[2]); l = [{ lat: +hit[1], lon: +hit[2], tz: c.tz, country: 'US', name: `ZIP ${q}`, label: `ZIP ${q}, near ${c.name}` }]; } }
    else if (!/^\d/.test(q)) { const [name, ...w] = q.split(/\s*,\s*/), n = bare(name); if (n.length < 2) return offer([], raw); l = (await piece(`${FILES.places}/${/^[a-z]{2}/.test(n) ? n.slice(0, 2) : '_'}.txt`)).filter(r => r.length > 5).map(city).filter(c => c.bare.startsWith(n) && w.every(x => plain(full(c)).includes(x))).sort((a, b) => (b.bare === n) - (a.bare === n)).slice(0, 6).map(c => ({ ...keep(c), label: full(c) })); }
    if (me === typed) offer(l, raw);
  } catch { if (me === typed) { offer([], raw); say('The list of places could not be loaded.'); } }
}
// anything else in the world, asked of OpenStreetMap only when the visitor asks (its rules do not allow it while typing)
async function everywhere() {
  const me = ++typed, q = $('find').value.trim(); if (q.length < 2) return; offer([]); say('Searching\u2026');
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=en&q=${encodeURIComponent(q)}`); if (!r.ok) throw new Error(r.status); const got = await r.json(), l = [];
    for (const x of got) { const a = x.address ?? {}, lat = +(+x.lat).toFixed(3), lon = +(+x.lon).toFixed(3), town = a.city ?? a.town ?? a.village ?? a.hamlet ?? a.municipality, name = x.name || [a.house_number, a.road].filter(Boolean).join(' ') || x.display_name.split(',')[0], cc = (a.country_code ?? '').toUpperCase(), c = await near(lat, lon); l.push({ name, label: [...new Set([name, town, a.state, cc ? country(cc) : a.country].filter(Boolean))].join(', '), lat, lon, tz: c.tz, country: cc || c.country }); }
    if (me !== typed) return; offer(l.filter((x, i) => l.findIndex(y => y.label === x.label) === i)); say(l.length ? 'Results from OpenStreetMap' : 'Nothing was found with that name.');
  } catch { if (me === typed) say('The search could not be reached. Try again.'); }
}
// the name of a point: from our Worker, which remembers every name for everyone; from OpenStreetMap itself, one question a second at most, when the Worker cannot
let asked = 0;
async function named(lat, lon) {
  const at = `lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`; try { return await load1(`${API}/place?${at}`, 8000); } catch { /* on to the source */ }
  const wait = asked + 1100 - Date.now(); asked = Math.max(Date.now(), asked + 1100); if (wait > 0) await new Promise(ok => setTimeout(ok, wait));
  const a = (await load1(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=10&accept-language=en&${at}`, 10000)).address; return a ? { name: a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? a.state ?? a.country, state: a.state, cc: a.country_code?.toUpperCase() } : { name: null };
}
// a point on the map as a place, with the time zone of the nearest city
export async function placeAt(lat, lon) {
  const c = await nearest(lat, lon).catch(() => null), km = c ? 111 * Math.hypot(c.lat - lat, ((c.lon - lon + 540) % 360 - 180) * Math.cos(lat * Math.PI / 180)) : 1e9, off = Math.round(lon / 15), at = `${Math.abs(lat).toFixed(1)}\u00b0 ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(1)}\u00b0 ${lon < 0 ? 'W' : 'E'}`;
  const p = { lat: +lat.toFixed(3), lon: +lon.toFixed(3), name: at, label: at, country: km < 300 ? c.country : '', tz: km < 300 ? c.tz : off ? `Etc/GMT${off > 0 ? '-' : '+'}${Math.abs(off)}` : 'Etc/GMT' };
  return { ...p, naming: (async () => {
    try { const a = await named(lat, lon); if (!a.name) return p; const { name, state } = a, cc = a.cc ?? ''; return { ...p, name, country: cc || p.country, tz: (cc && cc !== p.country && await zoneIn(lat, lon, cc)) || p.tz, label: [...new Set([name, state, cc ? country(cc) : ''].filter(Boolean))].join(', ') }; } catch { return p; }
  })() };
}
export const saved = p => settings.fav.some(f => same(f, p));
export function save(p) { if (saved(p)) return true; if (settings.fav.length >= MOST) return false; settings.fav = [...settings.fav, keep(p)]; store(); return true; }
// to another view as a visit to this place
export function visit(p, href) { if (!settings.place) { settings.place = keep(p); store(); } else session(same(p, settings.place) ? null : keep(p)); location.href = href; }

let looking = null; $('find').oninput = () => { looking = search(); }; $('placeForm').onsubmit = async ev => { ev.preventDefault(); await looking; hits.length ? goTo(hits[0]) : everywhere(); };
$('found').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; 'osm' in b.dataset ? everywhere() : goTo(hits[+b.dataset.hit]); };
$('placeBtn').onclick = () => { $('find').value = ''; say(''); offer([]); rows(); $('placeDlg').showModal(); };
$('homeBtn').onclick = () => goTo(settings.place);
$('geo').onclick = () => {
  if (!navigator.geolocation) return say('Your location is not available in this browser.'); say('Finding you\u2026');
  navigator.geolocation.getCurrentPosition(async p => { const lat = +p.coords.latitude.toFixed(2), lon = +p.coords.longitude.toFixed(2); try { const c = await near(lat, lon); goTo({ lat, lon, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, country: c.country, name: `Near ${c.name}`, label: `Near ${full(c)}` }); } catch { say('The list of places could not be loaded. Try again.'); } }, () => say('Your location is not available. Search for a place instead.'), { timeout: 15000 });
};
// before a visitor says where they are: the largest city of their time zone
async function guess() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; let z = {}; try { z = await zones(); } catch { /* fall through to London */ }
  const real = t => new Intl.DateTimeFormat('en-US', { timeZone: t }).resolvedOptions().timeZone, k = z[tz] ? tz : Object.keys(z).find(t => { try { return real(t) === real(tz); } catch { return false; } }), [name, c, lat, lon] = z[k] ?? ['London', 'GB', 51.51, -.13];
  return { name, country: c, lat, lon, tz: z[k] ? tz : 'Europe/London', guess: true };
}

document.addEventListener('click', ev => {
  const d = ev.target.closest?.('dialog'); if (ev.target.closest?.('[data-close]') || (ev.target === d && d.open)) d.close();
  const f = ev.target.closest?.('[data-follow]')?.dataset.follow; if (f) change({ follow: follows(f) ? settings.follow.filter(x => x !== f) : [...settings.follow, f] });
});
export async function start(v) { view = v; place = settings.place?.tz ? session() ?? settings.place : await guess(); load(); }
