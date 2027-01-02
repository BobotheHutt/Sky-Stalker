// What every view shares: the settings, the place, words for times and distances, the worker that knows the place, clouds, the
// aurora, the parts of the page around the view, and moving from one view to another.
import { plain, bare, title, what, say as line, gear, stormSay } from './names.js';
import * as rules from './rank.js';
import { PAGES, routeOf } from './pages.js';
import { GEAR } from './icons.js';
import { glowAt } from './lights.js';
import { Clouds, load as loadClouds, loadUsual, percent, through } from './clouds.js';

// FILES is written in by tools/build.mjs: where each data file is, with the fingerprint of its contents in its name

export const $ = id => document.getElementById(id), DAY = 864e5, HOUR = 36e5, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), cap = s => s[0].toUpperCase() + s.slice(1);

/* ---- everything a visitor has chosen, in one record: kept in this browser ---- */
const KEY = 'skystalker', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export const settings = { place: null, follow: [], fav: [], recent: [], ...read() };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage off */ } };
// how things are said and shown. Without a choice: the clock of the device, miles where the place uses them, dark
const MILES = ['US', 'GB', 'LR'], miles = () => settings.units ? settings.units === 'mi' : MILES.includes(place?.country ?? navigator.language.split('-').pop());
export const RANGE = { mi: [0, 50, 150, 300, 1000], km: [0, 100, 250, 500, 1500] }, unit = () => miles() ? 'miles' : 'km', range = () => RANGE[miles() ? 'mi' : 'km'][settings.range ?? 0], rangeKm = () => range() * (miles() ? 1.609 : 1);
export const far = km => { const x = miles() ? km / 1.609 : km, n = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(x, 1))) - 1); return `${(Math.max(1, Math.round(x / n)) * n).toLocaleString('en-US')} ${unit()}`; };
export function change(o) { Object.assign(settings, o); store(); redraw(); }
export const follows = id => settings.follow.includes(id);

export let place = null, night = null, clouds = null, storm = null, station = null, rockets = null, comets = null, flown = null; let usual = null, view = null, run = 0;

/* ---- words for times: in the place's own time zone, or by the visitor's clock when no place is set, and the visitor's own 12 or 24 hours ---- */
export const zone = () => place?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
const device12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12, h12 = () => settings.clock ? settings.clock === '12' : device12;
export const fmt = (m, o) => new Intl.DateTimeFormat('en-US', { timeZone: zone(), ...(o.hour && (h12() ? { hour12: true } : { hourCycle: 'h23' })), ...o }).format(m);
export const clock = m => fmt(m, { hour: 'numeric', minute: '2-digit' });
const dayNo = m => { const [y, mo, d] = new Intl.DateTimeFormat('en-CA', { timeZone: zone() }).format(m).split('-').map(Number); return Date.UTC(y, mo - 1, d) / DAY; };
const ahead = n => { if (n < 0) return n === -1 ? 'Yesterday' : n > -60 ? `${-n} days ago` : `${Math.round(-n / 30.44)} months ago`; return n < 1 ? 'Today' : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : n < 730 ? `In ${Math.round(n / 30.44)} months` : `In ${Math.round(n / 365.25)} years`; };
export const inDays = m => ahead(dayNo(m) - dayNo(Date.now()));
export const date = (m, long) => fmt(m, { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', ...(Math.abs(m - Date.now()) > 300 * DAY && { year: 'numeric' }) });
export const country = c => { try { return new Intl.DisplayNames('en', { type: 'region' }).of(c); } catch { return c; } };
export const when = (e, long) => `${date(e.time, long)}, ${clock(e.time)}`;
// the date of an event, one everywhere on the site: that of the best night at the place, or the calendar date of its peak for everyone (UTC). The aurora
// is news of the next days, so it goes by the visitor's own day
const own = e => e.here || e.live ? {} : { timeZone: 'UTC' }, moment = e => e.here ? e.time : e.peak;
export const dayOf = (e, long, year) => fmt(moment(e), { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', ...((year || Math.abs(e.peak - Date.now()) > 300 * DAY) && { year: 'numeric' }), ...own(e) });
export const inDaysOf = e => ahead((e.here || e.live ? dayNo(moment(e)) : Math.floor(e.peak / DAY)) - dayNo(Date.now()));
export const monthOf = (e, o) => fmt(moment(e), { ...o, ...own(e) }), peakOf = e => fmt(e.peak, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', ...own(e) }) + (place && !e.here && !e.live ? `, or ${fmt(e.peak, { ...(new Date(e.peak).toISOString().slice(8, 10) !== fmt(e.peak, { day: '2-digit' }) && { weekday: 'long' }), hour: 'numeric', minute: '2-digit' })} ${inPlace()}` : '');
export const cloudAt = m => clouds?.at?.(m) ?? null;      // clouds: null while loading, false when there are none
// the chance of seeing an event through the clouds at its best time, and the words for it, or for why there is none yet
// from the forecast while it reaches that far, and from then on what is usual here in that month
export const usualOf = (e, m = e.time) => m < Date.now() - HOUR ? null : usual?.chance(m, through(e)) ?? null;
export const chanceOf = (e, m = e.time) => clouds?.chance?.(m, through(e)) ?? usualOf(e, m);
// clouds in a word, for the days that the forecast reaches; and how often it is clear enough there in that month, for the days beyond
export const skies = p => p >= .65 ? 'Skies look clear' : p >= .35 ? 'It might be cloudy' : 'Probably cloudy';
const skiesOf = e => cloudAt(e.time) ? skies(chanceOf(e)) : '';
export const noClouds = m => clouds === null ? 'Loading' : clouds && m > clouds.hours.at(-1) ? 'Too early to tell' : 'The forecast could not be loaded';
export const link = (e, text = e.title) => `<a href="/event/${e.id}">${text}</a>`;
export const lower = s => s.replace(/^(In|Today|Tomorrow|Yesterday)/, w => w.toLowerCase());
// the place inside a sentence: in Denver, near Denver
export const inPlace = () => /^Near /.test(place.name) ? `near ${esc(place.name.slice(5))}` : `in ${esc(place.name)}`;
// follow an event, at the upper right of it wherever it is listed: an outline, and solid once followed. News of the coming days has nothing to follow
export const star = e => e.live ? '' : `<button type="button" class="star" data-follow="${e.id}" aria-pressed="${follows(e.id)}" aria-label="Follow ${e.title}" title="${follows(e.id) ? 'Following' : 'Follow'}">${starIcon(follows(e.id))}</button>`;
const reachSay = e => `${e.reach.path ? 'The path is' : e.type === 'aurora' ? 'Likely' : 'Can be seen'} about ${far(e.reach.km)} to the ${e.reach.dir}.`;
// one event in a list: the date and words everyone gets, and under them, in gray, what is particular to the visitor's place
export function row(e, { local: show = true, say = false } = {}) {
  const local = !show ? '' : e.here ? [`${fmt(e.time, { weekday: 'long' })}, ${clock(e.time)}`, e.note, e.type === 'season' ? '' : skiesOf(e)].filter(Boolean).join('. ') + '.' : say && e.here === false && !e.reach ? `Not visible ${inPlace()}.` : '';
  const off = show && e.reach ? reachSay(e) : '', meta = [local, off].filter(Boolean).join(' ');
  return `<li>${star(e)}<p class="date"><b>${monthOf(e, { day: 'numeric' })}</b>${monthOf(e, { month: 'short', ...(Math.abs(e.peak - Date.now()) > 300 * DAY && { year: 'numeric' }) })}</p><div><h3>${link(e)}</h3><p>${e.why}</p>${meta ? `<p class="meta">${meta}</p>` : ''}</div></li>`;
}
// when to look at it from the place, in gray, for a story on the front page
export const localLine = e => { const t = e.here ? [`${fmt(e.time, { weekday: 'long' })}, ${clock(e.time)}`, e.note, e.type === 'season' ? '' : skiesOf(e)].filter(Boolean).join('. ') + '.' : e.reach ? reachSay(e) : ''; return t && `<p class="meta">${t}</p>`; };
export const rows = l => `<ul class="rows">${l.join('')}</ul>`;

// the coming or present night at the place, in a few sentences
export function tonight() {
  if (!night) return ''; const { set, rise, black, up, mid, light } = night, now = Date.now(), c = cloudAt(Math.max(now, mid - 2 * HOUR)), say = [], the = b => b === 'Moon' ? 'the Moon' : b, and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
  say.push(set && rise ? black && black > now ? `Fully dark by ${clock(black)}` : now < set ? `Sunset is at ${clock(set)}` : `Dark until about ${clock(rise - HOUR)}` : light ? 'The Sun does not set' : 'The Sun does not rise'); if (c) say.push(c.cover < 35 ? 'Clear skies' : c.cover < 65 ? 'Some clouds' : 'Cloudy');
  const first = Math.max(set ?? 0, now) + 1.3 * HOUR, early = up.filter(u => u.from < first), late = up.filter(u => u.from >= first); if (early.length) say.push(`${and(early.map(u => the(u.body)))} ${early.length > 1 ? 'are' : 'is'} up ${now > (set ?? 0) ? 'now' : 'after sunset'}`); if (late.length) say.push(`Look for ${and(late.map(u => `${the(u.body)} from ${clock(u.from)}`))}`);
  if (storm?.event?.here && storm.event.chance >= .2) say.push('The aurora is possible'); return `<b>${set && now < set - 6 * HOUR ? 'Coming night' : 'Tonight'}.</b> ${say.map(x => x[0].toUpperCase() + x.slice(1)).join('. ')}.`;
}

export function calendar(e) {
  const z = m => new Date(m).toISOString().replace(/[-:]|\.\d+/g, ''), t = s => s.replace(/[,;\\]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SkyStalker//EN', 'BEGIN:VEVENT', `UID:${e.id}@skystalker.net`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.time)}`, `DTEND:${z(e.to ?? e.time + HOUR)}`, `SUMMARY:${t(e.title)}`, `DESCRIPTION:${t(`${e.why}${e.here && e.dir ? ` Look ${e.dir}.` : ''} ${e.warn ?? ''}`)}`, `URL:https://skystalker.net/event/${e.id}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${e.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/* ---- questions about the place go to the worker, or to the same code on the page where workers are not allowed ---- */
let worker, calls = 0, page = null; const waiting = new Map();
const here = async (q, args) => { page ??= (await import('./world.js')).everything(lit(), FILES); return page[q](...args); };
function begin() {
  page = null; for (const w of waiting.values()) w.done(new Promise(() => {})); waiting.clear();
  if (worker === undefined) try { worker = new Worker(document.body.dataset.worker, { type: 'module' }); worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.bad ? w?.fail(new Error(data.bad)) : w?.done(data.out); }; worker.onerror = () => { worker = null; for (const w of waiting.values()) w.done(here(w.q, w.args)); waiting.clear(); }; } catch { worker = null; }
  worker?.postMessage({ set: { place: place && { lat: place.lat, lon: place.lon, glow }, files: { events: new URL(FILES.events, location.origin).href, years: FILES.years } } });
}
export const ask = (q, ...args) => worker ? new Promise((done, fail) => { const id = ++calls; waiting.set(id, { done, fail, q, args }); worker.postMessage({ id, ask: q, args }); }) : here(q, args);

/* ---- the place and the view. What belongs to the place (the worker, the night, clouds, aurora) stays when the view changes ---- */
let turn = 0, shown = -1, ready = null, since = 0; const redraw = () => { if (shown === turn) view.draw(); };
// the city lights of the place come first, since every answer about it takes them in; without them the page goes on as for a dark sky
export let glow; let known = null; const lit = () => place && { ...place, glow }, lights = async () => { const p = place; if (!p) { glow = undefined; return; } if (known && same(known, p)) return; let g; try { g = await glowAt(p, DATA); } catch { /* not known */ } if (place === p) { glow = g; known = g === undefined ? null : p; } };
async function settle() {
  const me = ++run; night = clouds = usual = storm = station = rockets = comets = null; since = Date.now(); around(); await lights(); if (me !== run) return; begin();
  ready = (async () => { const t = place && await ask('tonight', Date.now()); if (me === run) night = t; })();
  ready.then(() => { if (me !== run) return; if (place) weather(me); aurora(me); }).catch(() => {}); flown = Promise.all([flights(me), launches(me), tails(me)]);
}
async function open(y = null) {
  const me = ++turn, current = () => me === turn; shown = -1; if (!place && view.NEEDS) { view.leave?.(); return askPlace(); }
  try { view.wait(); await Promise.all([ready, view.load(current)]); if (!current()) return; shown = me; view.draw(); if (y !== null) scrollBack(y, current); }
  catch (e) { console.error(e); if (current()) { view.leave?.(); $('view').innerHTML = '<p class="empty">The events could not be loaded. Reload the page to try again.</p>'; } }
}
const load = async () => { await settle(); return open(); };

/* ---- from page to page without loading anew. Any failure, such as a file of an older version that is gone, falls back to an ordinary load ---- */
let views = {}, going = 0;
function enter(module, { view: name, id }, query) {
  view = module; Object.assign(document.body.dataset, { view: name, id: id ?? '' }); tabOf(name); view.enter?.(query, id);
}
// the title, and which of the tabs is lit
export function tabOf(name) { if (PAGES[name]) document.title = PAGES[name][1]; for (const a of document.querySelectorAll('nav a')) if (a.pathname === PAGES[name]?.[0]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
async function go(address, push = true, y = 0) {
  const u = new URL(address, location.href), to = routeOf(u.pathname), me = ++going; let next; try { next = await views[to.view](); } catch { location.href = u.href; return; } if (me !== going) return;
  if (push) { history.replaceState({ y: scrollY }, ''); history.pushState({ y: 0 }, '', u); }
  turn++; view.leave?.(); for (const d of document.querySelectorAll('dialog[open]')) d.close(); $('setMenu').hidePopover(); $('view').innerHTML = ''; scrollTo(0, 0); enter(next, to, u.searchParams); if (Date.now() - since > HOUR / 2) await settle(); $('view').focus({ preventScroll: true }); await open(y);
}
// back where the page was, once it is long enough again, unless the visitor has moved on
function scrollBack(y, current) { if (!y) return; const until = performance.now() + 2500; let moved = false; for (const n of ['wheel', 'touchstart', 'keydown']) addEventListener(n, () => { moved = true; }, { once: true, passive: true }); const step = () => { if (moved || !current()) return; scrollTo(0, y); if (Math.abs(scrollY - y) > 2 && performance.now() < until) requestAnimationFrame(step); }; step(); }
const ours = ev => { const a = ev.target.closest?.('a[href]'); return a && !a.target && !a.hasAttribute('download') && a.origin === location.origin && routeOf(a.pathname) ? a : null; };
document.addEventListener('click', ev => { const a = !ev.defaultPrevented && !ev.button && !(ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) && ours(ev); if (a) { ev.preventDefault(); go(a.href); } });
for (const n of ['pointerover', 'focusin']) document.addEventListener(n, ev => { const a = ours(ev); if (a) views[routeOf(a.pathname).view]?.().catch(() => {}); });      // the view of a link comes while the pointer is on it
// a view may take a step back or forward that stays inside it
addEventListener('popstate', ev => view?.moved?.(new URL(location.href)) || go(location.href, false, ev.state?.y ?? 0));
let scrolled; addEventListener('scroll', () => { clearTimeout(scrolled); scrolled = setTimeout(() => history.replaceState({ y: scrollY }, ''), 150); }, { passive: true });
export async function start(all) {
  views = all; history.scrollRestoration = 'manual'; const to = routeOf(location.pathname) ?? { view: 'front' }, y = history.state?.y ?? 0; place = settings.place?.tz ? session() ?? settings.place : session();
  const first = await views[to.view](), title = document.title; enter(first, to, new URLSearchParams(location.search)); if (to.id) document.title = title; await settle(); await open(y);
}

function around() {
  $('placeName').textContent = place?.name ?? 'Set location'; const away = !!settings.place && !same(place, settings.place); $('homeBtn').hidden = !away; if (away) { $('homeBtn').lastElementChild.textContent = `Back to ${settings.place.name}`; $('homeBtn').title = `Back to ${settings.place.name}`; }
}
// a view that is about one place, when none is set
function askPlace() { $('view').innerHTML = `<div class="needs"><h1>${view.NEEDS.title}</h1><p>${view.NEEDS.why}</p><button class="main">Set location</button></div>`; $('view').querySelector('button').onclick = () => $('placeBtn').click(); }

/* ---- clouds: our own file, from NOAA; in the United States the National Weather Service when that fails ---- */
async function weather(me) {
  loadUsual(place, DATA, load1).then(u => { if (me === run) { usual = u; redraw(); } }).catch(() => {});      // the page works without them
  let got = false; try { got = await loadClouds(place, DATA, load1); } catch { if (place.country === 'US') got = await fromNWS().catch(() => false); }
  if (me !== run) return; clouds = got; redraw();
}
async function fromNWS() {
  const g = (await load1((await load1(`https://api.weather.gov/points/${+place.lat.toFixed(4)},${+place.lon.toFixed(4)}`, 10000)).properties.forecastGridData, 10000)).properties, hours = [], cover = [];
  for (const { validTime, value } of g.skyCover.values) { const [t, d] = validTime.split('/'), [, D, H] = d.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/); for (let h = 0; h < +(D || 0) * 24 + +(H || 0); h++) { hours.push(Date.parse(t) + h * HOUR); cover.push(value); } } return new Clouds(hours, cover, null, {});
}
/* ---- aurora: NOAA's Kp forecast against the Kp this place needs, as a degree and not a cutoff ---- */
// our own copy, one small file kept by the Worker for everyone; NOAA itself when that copy is missing or was not checked lately; an old copy, with its age, when both fail
export const DATA = 'https://data.skystalker.net'; const API = 'https://api.skystalker.net', load1 = async (url, wait = 6000) => { const r = await fetch(url, { signal: AbortSignal.timeout(wait) }); if (!r.ok) throw new Error(r.status); return r.json(); };
async function kpForecast() {
  let kept = null; try { const a = await load1(`${DATA}/live/aurora.json`); kept = { made: a.made, list: a.kp.map(([h, kp]) => ({ t: h * HOUR, kp })) }; if (Date.now() - a.checked < 3 * HOUR) return kept; } catch { /* on to the source */ }
  try { return { made: Date.now(), list: (await load1('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', 10000)).map(x => ({ t: Date.parse(x.time_tag + 'Z'), kp: +x.kp })) }; } catch (e) { if (kept) return { ...kept, old: true }; throw e; }
}
async function aurora(me) {
  try {
    const got = await kpForecast(), next = got.list.filter(x => x.t > Date.now() - 3 * HOUR); if (me !== run) return; if (!next.length) throw new Error('empty'); const best = (l, f) => l.reduce((p, c) => f(c) > f(p) ? c : p), top = best(next, x => x.kp), kp = Math.round(top.kp * 10) / 10;
    const event = { id: 'aurora', type: 'aurora', live: true, title: 'Aurora', what: what({ type: 'aurora' }), why: stormSay(top.kp), kp, gear: gear({ type: 'aurora' }), peak: top.t, time: top.t, here: null, w: { wow: rules.stormView(top.kp), gap: 0 }, wow: rules.stormView(top.kp) };
    storm = { text: stormSay(top.kp).replace(/\.$/, ''), event, series: next };
    if (place) {
      const need = rules.auroraKp(place.lat, place.lon), dark = new Set(night.dark), hrs = next.flatMap(x => [0, 1, 2].map(h => ({ t: x.t + h * HOUR, kp: x.kp })).filter(h => dark.has(h.t)));
      if (!hrs.length) { storm.text = 'No dark sky in the forecast period'; event.here = false; }
      else { const k = best(hrs, x => x.kp), p = rules.auroraChance(k.kp, need), word = rules.chanceWord(p); storm.text = `${word} here in the next three days`; Object.assign(event, { time: k.t, here: p >= .03, alt: Math.min(85, 10 + Math.max(0, k.kp - need) * 32), dir: place.lat < 0 ? 'south' : 'north', sun: -18, off: p < .5 ? { km: rules.auroraAway(k.kp, place.lat, place.lon), dir: place.lat < 0 ? 'south' : 'north' } : null, wow: rules.auroraView(k.kp, need), note: p >= .5 ? 'You will likely see it' : p >= .2 ? 'You might see it' : 'It is unlikely to reach you', chance: p }); }
    }
    if (got.old) storm.text += `. The forecast is from ${lower(inDays(got.made)) === 'today' ? clock(got.made) : lower(inDays(got.made))}`;
  } catch { if (me === run) storm = { text: 'The forecast could not be loaded' }; }
  if (me === run) redraw();
}

/* ---- the space station: NASA's path of it for the coming days, kept by us as one small file; the passes over the place are worked out in the worker ---- */
async function flights(me) {
  let got; try { const path = await load1(`${DATA}/live/station.json`, 15000); if (me !== run) return; got = { passes: await ask('station', path, Date.now()) }; } catch { got = { failed: true }; }
  if (me === run) { station = got; redraw(); }
}
const HEIGHT = a => a < 35 ? 'Low in the sky' : a < 60 ? 'About halfway up the sky' : a < 78 ? 'High in the sky' : 'Straight overhead';
// a pass in words: how high, and from where to where
export const course = p => `${HEIGHT(p.alt)}, ${p.start === p.end ? `in the ${p.start}` : `${p.start} to ${p.end}`}`;
// one pass as an event, with the others beside it
export const flight = (p, others = [p]) => ({ id: 'space-station', type: 'station', live: true, title: title({ type: 'station' }), what: what({ type: 'station' }), why: line({ type: 'station' }), gear: gear({ type: 'station' }), ...p, top: p.time, time: p.from, peak: p.from, dir: p.start, here: true, w: { wow: p.wow, gap: 0 }, note: course(p), passes: others });
// the one to tell about: of those still ahead, by how high it goes, how soon it is and how likely the sky is clear, as on the front page
export function flyby() { const now = Date.now(), l = station?.passes?.filter(p => p.to > now) ?? []; return l.length ? l.map(p => flight(p, l)).map(e => [rules.pull(e.wow, (e.time - now) / DAY, 0, chanceOf(e)), e]).reduce((a, b) => b[0] > a[0] ? b : a)[1] : null; }

/* ---- rocket launches: the list of the next two weeks, kept by the Worker; how likely each is to be seen from the place is worked out in the worker ---- */
async function launches(me) {
  let got; try { const d = await load1(`${DATA}/live/launches.json`, 15000); if (me !== run) return; got = { list: await ask('launches', d.launches) ?? d.launches }; } catch { got = { failed: true }; }
  if (me === run) { rockets = got; redraw(); }
}
const STATES = { CA: 'California', FL: 'Florida', TX: 'Texas', VA: 'Virginia', AK: 'Alaska' };
// the launch site as one would say it: Vandenberg Space Force Base, California
export const siteOf = l => { const p = (l.site ?? '').split(/,\s*/).filter(Boolean), name = (p[0] ?? '').replace(/ SFB$/, ' Space Force Base').replace(/ SFS$/, ' Space Force Station'); return l.cc === 'US' ? [name, STATES[p[1]]].filter(Boolean).join(', ') : [name, l.cc && country(l.cc)].filter((x, i, a) => x && a.indexOf(x) === i).join(', '); };
const ODDS = p => p >= .6 ? 'Good chance of seeing it if the sky is clear' : p >= .3 ? 'You might see it if the sky is clear' : 'Hard to see from that far';
export const lift = (l, all = []) => ({ type: 'launch', live: true, title: title({ type: 'launch' }), what: what({ type: 'launch' }), gear: gear({ type: 'launch' }), here: null, ...l, id: 'rocket-launch', why: `${/^[AEIOU]/.test(l.rocket) ? 'An' : 'A'} ${esc(l.rocket)} rocket lifts off from ${esc(siteOf(l))}.`, time: l.t, from: l.t, to: l.t + 6e5, end: l.dir, start: l.dir, peak: l.t, w: { wow: l.here ? l.wow : .05, gap: 0 }, ...(l.here && { note: `About ${far(l.km)} to the ${l.dir}. ${ODDS(l.p)}` }), all });
// the one to tell about: the most likely and striking of those that can be seen from the place, or else the next one anywhere
export function liftoff() { const now = Date.now(), l = rockets?.list?.filter(x => x.t > now - 6e5) ?? [], mine = l.filter(x => x.here).map(x => lift(x, l)); return mine.length ? mine.map(e => [rules.pull(e.wow, (e.time - now) / DAY, 0, chanceOf(e)), e]).reduce((a, b) => b[0] > a[0] ? b : a)[1] : l.length ? lift(l[0], l) : null; }

/* ---- comets: the few worth watching for, picked every day from all that NASA knows ---- */
async function tails(me) {
  let got; try { const d = await load1(`${DATA}/live/comets.json`, 15000); if (me !== run) return; got = { list: await ask('comets', d.comets, Date.now()), known: d.known }; } catch { got = { failed: true }; }
  if (me === run) { comets = got; redraw(); }
}
const CHANCE = { eyes: 'It might get bright enough to see with just your eyes.', binoculars: 'Binoculars might show it as a small, fuzzy spot.' };
export const comet = (c, all = []) => { const e = { type: 'comet', live: true, ...c }; return { ...e, id: 'comet', code: c.id, title: title(e), what: what(e), why: CHANCE[c.kind], gear: gear(e), peak: c.time ?? c.peak, w: { wow: c.kind === 'eyes' ? .3 : .1, gap: c.kind === 'eyes' ? 1 : 0 }, ...(c.here && { note: `Best from ${date(c.first)} to ${date(c.last)}` }), all }; };
// the one to tell about: the most striking of those that can be looked for from the place, or else the next one
export function tail(soon = 60) { const now = Date.now(), l = (comets?.list ?? []).filter(c => (c.last ?? c.peak) > now - DAY), near = l.filter(c => c.kind === 'eyes' && (c.first ?? c.peak) < now + soon * DAY && c.here !== false); const pool = near.length ? near : soon > 999 ? l : []; return pool.length ? comet(pool.reduce((a, b) => (b.here ? b.wow : 0) > (a.here ? a.wow : 0) ? b : a), l) : null; }

/* ---- the site's settings: a small menu under the gear, one row for each, in force as soon as it is changed ---- */
const CHOICES = () => [
  ['look', 'Appearance', [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']], settings.look ?? 'dark'], ['clock', 'Clock', [['12', '12 hour'], ['24', '24 hour']], h12() ? '12' : '24'],
  ['units', 'Distance', [['mi', 'Miles'], ['km', 'Kilometers']], miles() ? 'mi' : 'km'],
  ['range', `Viewable from <b>${range() ? `places within ${range().toLocaleString('en-US')} ${unit()}` : place ? esc(place.name) : 'your location'}</b>`, RANGE[miles() ? 'mi' : 'km'].map((n, i) => [String(i), n ? n.toLocaleString('en-US') : 'Here']), String(settings.range ?? 0)]];
const drawSettings = () => { $('setMenu').innerHTML = CHOICES().map(([k, name, l, now]) => `<fieldset><legend>${name}</legend><div class="pick">${l.map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}" ${v === now ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('') + `<label class="flip"><span>Red light</span><input type="checkbox" role="switch" name="red" ${settings.red ? 'checked' : ''}></label><p>SkyStalker shows what is coming up in the sky and when to look. Read more <a href="/about">about</a> it.</p>`; };
const lightNow = matchMedia('(prefers-color-scheme: light)');
// index.html does the same before the page is first drawn
function wear() { const c = document.documentElement.classList, light = settings.look === 'light' || settings.look === 'auto' && lightNow.matches; c.toggle('light', light && !settings.red); c.toggle('red', !!settings.red); document.querySelector('meta[name=theme-color]').content = light && !settings.red ? '#f5f6fa' : '#0a0f1d'; }
lightNow.onchange = wear; wear();
$('setBtn').innerHTML = GEAR;
$('setMenu').addEventListener('beforetoggle', ev => { if (ev.newState !== 'open') return; drawSettings(); const b = $('setBtn').getBoundingClientRect(); Object.assign($('setMenu').style, { top: `${b.bottom + 8}px`, right: `${document.documentElement.clientWidth - b.right}px` }); });
$('setMenu').onchange = ev => { const { name, value, checked } = ev.target; Object.assign(settings, { [name]: name === 'range' ? +value : name === 'red' ? checked : value }); store(); wear(); around(); if (name === 'range' || name === 'units') { drawSettings(); $('setMenu').querySelector(`[name=${name}]:checked`).focus(); if (document.body.dataset.view === 'front') return open(); } redraw(); };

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
  settings.recent = [p, ...(left ? [keep(left)] : []), ...settings.recent]; settings.recent = once(settings.recent).slice(0, MOST + 2); store(); place = same(p, settings.place) ? settings.place : p; $('placeDlg').close(); load();
}
let hits = [], typed = 0;
const say = t => { $('placeMsg').textContent = t; }, starIcon = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z" ${on ? 'class="on"' : ''}/></svg>`;
function mine() {                                              // the present place, favorites and recent places
  const list = [], isFav = p => settings.fav.some(f => same(f, p)), row = (p, kind) => { const i = list.push(p) - 1, now = same(p, place), at = same(p, settings.place); return `<li><button type="button" class="go" data-go="${i}" ${now ? 'aria-current="true"' : ''}>${esc(label(p))}${at ? ' <small>Home</small>' : ''}</button>${kind === 'now' && !at ? `<button type="button" class="small" data-home="${i}">Make home</button>` : ''}<button type="button" class="ic" data-star="${i}" aria-pressed="${isFav(p)}" aria-label="Favorite: ${esc(label(p))}">${starIcon(isFav(p))}</button>${kind === 'recent' ? `<button type="button" class="ic" data-drop="${i}" aria-label="Remove ${esc(label(p))}">\u00d7</button>` : ''}</li>`; };
  const others = [...(settings.place && !same(settings.place, place) ? [settings.place] : [])], fav = settings.fav.filter(p => !same(p, place) && !others.some(o => same(o, p))), recent = settings.recent.filter(p => !same(p, place) && !isFav(p) && !same(p, settings.place)).slice(0, MOST), part = (t, l, k) => l.length ? `<h3>${t}</h3><ul>${l.map(p => row(p, k)).join('')}</ul>` : '';
  $('mine').innerHTML = `<ul>${place ? row(keep(place), 'now') : ''}${others.map(p => row(p, 'home')).join('')}</ul>${part('Favorites', fav, 'fav')}${part('Recent', recent, 'recent')}`;
  $('mine').onclick = ev => {
    const b = ev.target.closest('button'), d = b?.dataset; if (!b) return; const p = list[+(d.go ?? d.star ?? d.home ?? d.drop)];
    if (d.go) return same(p, place) ? $('placeDlg').close() : goTo(p);
    if (d.star) { if (isFav(p)) settings.fav = settings.fav.filter(f => !same(f, p)); else if (settings.fav.length >= MOST) return say(`There is room for ${MOST} favorites. Remove one first.`); else settings.fav = [...settings.fav, p]; }
    if (d.home) { settings.recent = once([settings.place, ...settings.recent]).filter(x => !same(x, p)); settings.place = p; session(null); place = p; around(); }
    if (d.drop) settings.recent = settings.recent.filter(x => !same(x, p)); say(''); store(); mine();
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
export function visit(p, href) { const home = same(p, settings.place); session(home ? null : keep(p)); place = home ? settings.place : keep(p); settle().then(() => go(href)); }

let looking = null; $('find').oninput = () => { looking = search(); }; $('placeForm').onsubmit = async ev => { ev.preventDefault(); await looking; hits.length ? goTo(hits[0]) : everywhere(); };
$('found').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; 'osm' in b.dataset ? everywhere() : goTo(hits[+b.dataset.hit]); };
$('placeBtn').onclick = () => { $('find').value = ''; say(''); offer([]); mine(); $('noPlace').hidden = !place; $('placeDlg').showModal(); };
$('noPlace').onclick = () => { settings.place = null; store(); session(null); place = null; $('placeDlg').close(); load(); };
$('homeBtn').onclick = () => goTo(settings.place);
$('geo').onclick = () => {
  if (!navigator.geolocation) return say('Your location is not available in this browser.'); say('Finding you\u2026');
  navigator.geolocation.getCurrentPosition(async p => { const lat = +p.coords.latitude.toFixed(2), lon = +p.coords.longitude.toFixed(2); try { const c = await near(lat, lon); goTo({ lat, lon, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, country: c.country, name: `Near ${c.name}`, label: `Near ${full(c)}` }); } catch { say('The list of places could not be loaded. Try again.'); } }, () => say('Your location is not available. Search for a place instead.'), { timeout: 15000 });
};
document.addEventListener('click', ev => {
  const d = ev.target.closest?.('dialog'); if (ev.target.closest?.('[data-close]') || (ev.target === d && d.open)) d.close();
  const b = ev.target.closest?.('[data-follow]'), f = b?.dataset.follow; if (!f) return; const same = () => [...document.querySelectorAll(`[data-follow="${f}"]`)], n = same().indexOf(b);
  change({ follow: follows(f) ? settings.follow.filter(x => x !== f) : [...settings.follow, f] }); same().at(Math.min(n, same().length - 1))?.focus({ preventScroll: true });
});
