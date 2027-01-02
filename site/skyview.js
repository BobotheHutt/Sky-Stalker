// Sky view: the sky from the visitor's place, tonight or on the night of an event. The words come first (what is up, when and where), the
// drawn sky after them. Events are marked against the constellations; anything tapped opens a small card, and an event's card leads to its page.
import { $, tabOf, DAY, HOUR, settings, change, place, glow, clouds, storm, station, rockets, flown, flyby, flight, course, liftoff, lift, comets, comet, tail, ask, esc, cap, fmt, clock, date, cloudAt, noClouds, chanceOf, skies } from './core.js';
import { SLIDERS, FULL, EXIT, CLOUD, NOCLOUD, BRIGHT, DIM, LOCK, OPEN } from './icons.js';
import { direction, clamp, UP } from './rank.js';
import { darkness, enough, DARKSITE, LOW } from './see.js';
import { makeSky, meteorRate, nightNow, few, shows } from './events.js';
import { SHOWERS } from './record.js';
import { needs } from './names.js';
import { along } from './station.js';
import { stand } from './comet.js';
import { SkyView, horizonColor, vec, turn } from './sky.js';
import { creditOf } from './figures.js';
import { Planet } from './planet.js';
import { dateBox, timeBar, dates, dayNo, speeds, clockAt, ticks, playing as face } from './timebar.js';
import * as A from './vendor/astronomy.js';

const MIN = 6e4, STEP = UP.step, RAD = Math.PI / 180;
const NEAR = ['Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const SPEEDS = [1, 2, 4, .5], START = { feed: true, events: true, bodies: true, lines: true, names: true, all: false, glow: true, stars: true, color: true, clouds: true, real: false, north: true, site: 'dark' }, SWITCHES = { feed: 'Event panel', events: 'Event outlines', bodies: 'Moon and planets', lines: 'Constellation lines', names: 'Constellation names', all: 'All constellations', glow: 'Constellation glow', stars: 'Star names', color: 'Background color' };
const show = () => { const s = { ...START, ...settings.sky }; return { ...s, site: s.site === 'dark' || glow === undefined ? 'dark' : 'here' }; };
let glass = null; let sky, view, stars, night, list = [], came = null, card = null, playing = 0, speed = 1, around = [], turnNo = 0, wanted = null;

export const NEEDS = { title: 'Sky view', why: 'The sky is different from every place on Earth, so Sky view needs a location.' };
export function enter(url) { wanted = url.get('event'); }
export function leave() { if (!$('skyBox')) return; stop(); sky = null; planet.away(); unglass(); turnNo++; full(false); if (document.fullscreenElement) document.exitFullscreen(); $('view').innerHTML = ''; view = night = came = card = null; list = around = []; }
export function wait() { stop(); planet.away(); sky = null; list = []; if (!$('skyBox')) build(); $('say').textContent = 'Loading the sky\u2026'; $('up').innerHTML = ''; close(); }
export async function load(current) {
  sky = makeSky(place.lat, place.lon, glow); view.sky = sky; const live = { 'space-station': flyby, 'rocket-launch': liftoff, comet: () => tail(9999) }[wanted]; if (live) await flown; came = live ? live() : wanted ? (await ask('ids', [wanted])).find(e => e.type !== 'season') ?? null : null; if (!current()) return;
  if (came?.here) await open(came.day ? came.time : came.night, came.top ?? came.time, came); else await tonight();
  try { stars ??= await starsFrom(FILES.stars); if (!current()) return; view.setStars(stars); } catch { $('note').textContent = 'The stars could not be loaded.'; }
  const n = new URLSearchParams(location.search).get('near'); if (n) { history.replaceState(history.state, '', planet.home()); await planet.show(n, true); }      // an address of before 2027-01-02
}
// after a switch, the clouds or the aurora change
export function draw() { if (!night) return; const s = show(); view.show = s; const b = $('bright'); b.innerHTML = s.real ? DIM : BRIGHT; b.setAttribute('aria-pressed', !s.real); b.setAttribute('aria-label', 'Enhanced brightness'); b.title = s.real ? 'Realistic brightness. Switch to enhanced' : 'Enhanced brightness. Switch to realistic'; $('site').hidden = glow === undefined; $('site').querySelector('span').textContent = place.name; for (const i of $('site').querySelectorAll('input')) i.checked = i.value === s.site; $('lock').innerHTML = s.north ? LOCK : OPEN; $('lock').setAttribute('aria-pressed', !!s.north); $('lock').setAttribute('aria-label', 'Keep north at the top'); $('lock').title = s.north ? 'North stays at the top. Unlock to turn the compass with the view' : 'The compass turns with the view. Lock north at the top'; view.cover = cloudAt(view.t); marks(); words(); say(); view.draw(); if (card && !$('card').hidden && card.clouds !== clouds) pick(card.x, card.spot); }

// the browser's own full screen where it has one, and the whole window where it does not (iPhones)
const full = on => { document.documentElement.classList.toggle('skyfull', on); $('fill').innerHTML = on ? EXIT : FULL; $('fill').title = on ? 'Exit full screen' : 'Full screen'; $('fill').setAttribute('aria-label', $('fill').title); };
document.addEventListener('fullscreenchange', () => { if ($('skyBox') && !document.fullscreenElement) full(false); });
addEventListener('keydown', ev => { if (!$('skyBox')) return; if (ev.key !== 'Escape') return; if (planet.near) planet.back(); else if (!$('card').hidden) hush(); else if (!$('switches').hidden) $('layers').click(); else if (document.documentElement.classList.contains('skyfull')) $('fill').click(); });

// the compass at the lower right, with the way one is looking in the middle. Locked, north stays at the top and the pointer goes around; unlocked, the
// pointer stays at the top and the dial turns
const DIAL = `<div id="dialBox"><svg id="dial" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48"/><g>${Array.from({ length: 24 }, (_, i) => `<path d="M0 -47V${i % 6 ? -43 : -40}" transform="rotate(${i * 15})"/>`).join('')}${['N', 'E', 'S', 'W'].map((n, i) => `<g transform="rotate(${i * 90}) translate(0 -32)"><text class="${n}">${n}</text></g>`).join('')}</g><path class="tip" d="M-6 -50H6L0 -41z"/><text class="way"></text></svg><button id="lock"></button></div>`;
function build() {
  $('view').innerHTML = `<div class="skymap" id="skyBox"><canvas id="canvas" tabindex="0" role="img"></canvas><div class="skysay"><h1 id="skyH">Tonight</h1>${dateBox('Night')}<p id="say" role="status"></p><p id="note"></p></div>
<div class="skytools"><button id="cloudy" hidden></button><button id="bright"></button><button id="layers" aria-label="Show or hide" title="Show or hide" aria-expanded="false" aria-controls="switches">${SLIDERS}</button><button id="fill" aria-label="Full screen" title="Full screen">${FULL}</button><button id="zin" aria-label="Zoom in">+</button><button id="zout" aria-label="Zoom out">\u2212</button></div><div id="switches" hidden></div><div id="card" role="region" aria-label="Selected" hidden></div>
<div class="skybar">${DIAL}<button id="upBtn" aria-expanded="false" aria-controls="up"></button><ol id="up" aria-label="In the sky this night"></ol>${timeBar('Time of night')}</div></div>`;
  $('skyBox').onclick = ev => planet.click(ev); view = new SkyView($('canvas'), say, tap); view.pad = 118; const s = show(), [ring, ...letters] = $('dial').querySelectorAll('g'); view.turned = (az, way) => {
    const turn = show().north ? 0 : az; ring.setAttribute('transform', `rotate(${-turn})`); for (const l of letters) l.firstChild.setAttribute('transform', `rotate(${turn - 90 * letters.indexOf(l)})`); $('dial').querySelector('.tip').setAttribute('transform', `rotate(${az - turn})`); $('dial').lastChild.textContent = way;
  };
  $('switches').innerHTML = Object.entries(SWITCHES).map(([k, t]) => `<label><input type="checkbox" value="${k}" ${s[k] ? 'checked' : ''}>${t}</label>`).join('') + `<fieldset id="site"><legend>Lights around you</legend><label><input type="radio" name="site" value="dark">Dark sky</label><label><input type="radio" name="site" value="here"><span></span></label></fieldset>`;
  $('switches').onchange = ev => { const i = ev.target; change({ sky: { ...settings.sky, ...(i.name === 'site' ? { site: i.value } : { [i.value]: i.checked }) } }); };
  $('lock').onclick = () => change({ sky: { ...settings.sky, north: !show().north } });
  $('bright').onclick = () => change({ sky: { ...settings.sky, real: !show().real } });
  $('cloudy').onclick = () => change({ sky: { ...settings.sky, clouds: !show().clouds } });
  $('layers').onclick = () => { const o = $('switches').hidden; $('switches').hidden = !o; $('layers').setAttribute('aria-expanded', o); if (o) hush(); };
  $('fill').onclick = async () => { const on = !document.documentElement.classList.contains('skyfull'); full(on); try { if (on) await $('skyBox').requestFullscreen(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* the whole window is what there is */ } };
  $('zin').onclick = () => view.zoom(.75); $('zout').onclick = () => view.zoom(1.33); $('up').onclick = ev => { const b = ev.target.closest('[data-i]'); if (b) go(list[+b.dataset.i]); }; $('time').oninput = () => { stop(); at(+$('time').value); };
  speeds(SPEEDS, () => speed, x => { speed = x; }); $('time').step = STEP; const shown = () => dayNo((night.day ? night.mid : evening(night.mid))); dates(() => [shown(), 1], d => step(d - dayNo(evening(sky.nightOf(night.mid)))));
  $('play').onclick = () => playing ? stop() : play(); $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('now').onclick = tonight;
}

/* ---- which night, and what is in it ---- */
function span(mid, day) {
  const near = (d, from) => { const q = A.SearchRiseSet('Sun', sky.obs, d, A.MakeTime(new Date(from)), 1); return q && q.date.getTime(); };
  if (day) return { mid, day, from: mid - 3 * HOUR, to: mid + 3 * HOUR };
  const set = near(-1, mid - DAY / 2), rise = near(1, mid); return { mid, set, rise, from: set ? set - 20 * MIN : mid - 9 * HOUR, to: rise ? rise + 20 * MIN : mid + 9 * HOUR };
}
// the evening a night begins with, which gives the night its date
const evening = mid => mid - 6 * HOUR;
const tonightMid = (now = Date.now()) => nightNow(sky, now);
const isTonight = () => !night.day && Math.abs(night.mid - tonightMid()) < DAY / 2;
async function tonight() { came = null; const now = Date.now(), mid = tonightMid(now); let t = now; if (sky.at('Sun', now).alt > -9 || mid - now > DAY / 2) for (t = Math.max(now, mid - 9 * HOUR); t < mid && sky.at('Sun', t).alt > -9; t += STEP); await open(mid, t); }
async function step(n) { came = null; const keep = view.t - night.mid; await open(sky.nightOf(night.mid) + n * DAY, null, null, keep); }
async function open(mid, t, e, keep) {
  stop(); close(); const me = ++turnNo; night = span(mid, e?.day); $('time').min = Math.ceil(night.from / STEP) * STEP; $('time').max = Math.floor(night.to / STEP) * STEP; const stops = []; for (let i = 0; i <= 24; i++) stops.push(horizonColor(sky.at('Sun', night.from + i / 24 * (night.to - night.from)).alt)); $('time').style.setProperty('--night', `linear-gradient(90deg,${stops})`); ticks(+$('time').min, +$('time').max); view.pad = Math.max(118, $('play').parentNode.offsetHeight + 14);
  { const a = evening(mid), b = mid + 6 * HOUR, m = x => fmt(x, { month: 'short' }), d = x => fmt(x, { day: 'numeric' }); $('when').textContent = night.day ? date(mid) : `${m(a)} ${d(a)} to ${m(a) === m(b) ? '' : `${m(b)} `}${d(b)}${Math.abs(mid - Date.now()) > 300 * DAY ? `, ${fmt(b, { year: 'numeric' })}` : ''}`; } $('now').textContent = sky.at('Sun', Date.now()).alt > -9 ? 'Tonight' : 'Now';
  around = e ? [e] : []; at(clamp(t ?? mid + keep, night.from, night.to)); draw(); if (e) aim(e); else home();
  const got = await ask('range', mid - 24 * DAY, mid + 24 * DAY); if (me !== turnNo) return; around = got.filter(x => x.here && x.type !== 'season'); if (e && !around.some(x => x.id === e.id)) around.push(e); draw(); const it = e && list.find(x => x.mark?.id === e.id); if (it && $('card').hidden) light(it);
}
function home() { const p = list.filter(x => x.from <= view.t && view.t <= x.to).map(x => spotOf(x, view.t)).find(p => p && p.alt > 8); view.look(p ? p.az : place.lat < 0 ? 0 : 180, view.level(100), 100, false); }

// the time a thing is well up and can be seen: from, to and best. by: whether every one of these can be found by eye then, or in binoculars where it takes them
const by = (l, how) => m => l.every(b => shows(sky, b, m, undefined, enough(how)));
function uptime(where, floor = UP.alt, seen = m => darkness(sky, m, DARKSITE) > 3.5) {
  let best = null, from = null, to = null; for (let m = UP.first(night.from); m <= night.to; m += STEP) { if (sky.at('Sun', m).alt > -1) continue; const p = where(m); if (p.alt < floor || !seen(m)) continue; from ??= m; to = m; if (!best || p.alt > best.alt + .01) best = { ...p, m }; }
  return best && { from, to, best };
}
// the stars, packed as numbers by tools/build.mjs: positions, brightness and color in columns, then the names and the constellations
async function starsFrom(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(r.status); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), ra = new Uint16Array(b, 4, n), dec = new Int16Array(b, 4 + n * 2, n), mag = new Int8Array(b, 4 + n * 4, n), color = new Int8Array(b, 4 + n * 5, n), rest = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4 + n * 6))), names = new Map(rest.names);
  return { stars: Array.from({ length: n }, (_, i) => [ra[i] * 360 / 65536, dec[i] * 90 / 32767, mag[i] / 18, color[i] / 50, names.get(i)]), lines: rest.lines, cons: rest.cons };
}
const spotOf = (x, t) => x.path ? along(x, t) : x.days ? (s => s ? sky.fixed(s.ra, s.dec, t) : { alt: -90, az: 0 })(stand(x, t)) : x.star ? null : x.radiant ? sky.fixed(...x.radiant, t) : x.pole ? { az: x.pole === 'south' ? 180 : 0, alt: x.best.alt } : x.body ? sky.at(x.body, t) : null;
function marks() {
  const out = [], taken = new Set(), same = e => Math.abs(e.night - (night.day ? sky.nightOf(night.mid) : night.mid)) < DAY / 2;
  for (const e of around) {
    if ((e.path || e.days) && e.live) continue;                            // the space station comes from its own list, below
    const mine = e.id === came?.id; let k = null;
    if (e.type === 'meteor') { const d = SHOWERS[e.name]; let top = 0, best = 0; for (let m = night.from; m <= night.to; m += 3 * STEP) { const r = meteorRate(sky, d, e.peak, m, DARKSITE); if (r > top) { top = r; best = m; } } if (top < 3 && !mine) continue; const u = uptime(m => sky.fixed(d.ra, d.dec, m), 0); if (u) k = { radiant: e.radiant, ...u, best: { ...sky.fixed(d.ra, d.dec, best || u.best.m), m: best || u.best.m }, rate: show().site === 'dark' ? top : meteorRate(sky, d, e.peak, best || u.best.m), dark: top, label: `${e.name}s` }; }
    else if (e.type === 'solar') { if (night.day && same(e)) k = { bodies: ['Moon', 'Sun'], body: 'Sun', from: night.from, to: night.to, best: { ...sky.at('Sun', e.time), m: e.time }, label: e.title }; }
    else if (night.day) continue;
    else if (e.type === 'planet') { if (Math.abs(e.night - night.mid) > 21 * DAY && !mine) continue; const u = uptime(m => sky.at(e.body, m), LOW, by([e.body], e.how)); if (u) k = { bodies: [e.body], body: e.body, ...u, label: `${e.body}, at its best` }; }
    else if (e.type === 'asteroid') { if (same(e) && e.window) k = { bodies: ['Apophis'], body: 'Apophis', from: e.window[0], to: e.window[1], best: { ...sky.at('Apophis', e.time), m: e.time }, label: 'Apophis' }; }      // while it is bright enough for the eye
    else if (same(e)) { const b = e.type === 'pair' ? [e.x, e.y] : ['Moon'], u = uptime(m => { const p = b.map(x => sky.at(x, m)); return p.reduce((a, q) => q.alt < a.alt ? q : a); }, LOW, e.type === 'pair' ? by(b, e.how) : m => sky.at('Sun', m).alt <= UP.sun); if (u) k = { bodies: b, body: b[b.length - 1], ...u, best: { ...sky.at(b[b.length - 1], e.time), m: e.time }, label: e.title }; }
    if (k && same(e) && !night.day) Object.assign(k, { from: Math.min(k.from, e.time), to: Math.max(k.to, e.time), best: { alt: e.alt, az: e.az, m: e.time }, ...(e.rate && { rate: show().site === 'dark' ? e.dark : e.rate, note: e.note }) });      // on its own night the event's own time and numbers, as on its page
    if (k && e.type === 'lunar') { const h = (e.half[1] || e.half[0]) * MIN; k.from = Math.max(k.from, e.peak - h); k.to = Math.min(k.to, e.peak + h); }      // the eclipse, not the whole night of the Moon
    if (k) out.push({ id: e.id, e, title: e.title, ...k });
  }
  if (!night.day && storm?.event?.here && storm.news && storm.event.time > night.from - HOUR && storm.event.time < night.to) out.push({ id: 'aurora', e: storm.event, title: storm.event.title, pole: storm.event.dir, strength: storm.event.wow, from: night.from, to: night.to, best: { az: storm.event.dir === 'south' ? 180 : 0, alt: storm.event.alt, m: storm.event.time }, label: storm.event.title });
  if (!night.day) (station?.passes ?? []).filter(p => p.to > night.from && p.from < night.to).forEach((p, i) => { const e = flight(p), mine = came?.id === e.id ? p.from === came.from : !i; out.push({ id: mine ? e.id : `${e.id}-${i}`, e, title: e.title, path: p.path, from: p.from, to: p.to, best: { az: p.az, alt: p.alt, m: p.time }, label: 'Space station' }); });
  // comets that can be looked for this night
  if (!night.day) (comets?.list ?? []).filter(c => c.here && night.mid > c.first - DAY && night.mid < c.last + DAY).forEach((c, i) => { const e = comet(c), u = uptime(m => spotOf(c, m), 8); if (u) out.push({ id: came?.code === c.id || !came && !i ? 'comet' : `comet-${i}`, e, title: e.title, days: c.days, from0: c.from, kind: c.kind, ...u, label: e.title }); });
  // rocket launches in view in this night, by the direction of the launch site
  if (!night.day) (rockets?.list ?? []).filter(l => l.here && l.path && l.sun < -4 && l.t > night.from && l.t < night.to).forEach((l, i) => { const e = lift(l), mine = came?.id === e.id ? l.t === came.t : !i, p = l.path; out.push({ id: mine ? e.id : `${e.id}-${i}`, e, title: e.title, path: p, from: p[0].m, to: p.at(-1).m, best: { az: l.az, alt: l.alt, m: l.top }, label: 'Rocket launch' }); });
  // one thing in the sky carries one mark: the rarer event on it wins, and the other stays in the list
  out.sort((a, b) => b.e.wow - a.e.wow); view.marks = out.filter(k => { if (!k.bodies) return true; if (k.bodies.some(b => taken.has(b))) return false; k.bodies.forEach(b => taken.add(b)); return true; });
  list = out.map(k => ({ ...k, mark: k })); if (!night.day) for (const b of ['Moon', 'Venus', 'Jupiter', 'Saturn', 'Mars', 'Mercury']) if (!out.some(k => k.bodies?.includes(b) && k.e.type !== 'pair')) { const u = uptime(m => sky.at(b, m), b === 'Mercury' ? LOW : UP.alt, by([b])); if (u) list.push({ id: b, body: b, title: b, ...u }); }
  list.sort((a, b) => a.from - b.from || a.best.m - b.best.m);
}

/* ---- the words ---- */
const times = x => { if (x.path) return `${clock(x.from)} to ${clock(x.to)}`; const early = night.set && x.from - night.set < 75 * MIN, late = night.rise && night.rise - x.to < 75 * MIN; return early && late ? 'All night' : early ? `Until ${clock(x.to)}` : late ? `From ${clock(x.from)}` : `${clock(x.from)} to ${clock(x.to)}`; };
function words() {
  const now = isTonight(), ahead = Math.round((night.mid - tonightMid()) / DAY), dark = []; for (let m = Math.max(night.from, now ? Date.now() : 0); m < night.to; m += HOUR) if (sky.at('Sun', m).alt < -9) dark.push(m);
  $('skyH').textContent = came?.here ? came.title : now ? 'Tonight' : ahead === 1 ? 'Tomorrow night' : ahead > 1 && ahead < 7 ? `${fmt(evening(night.mid), { weekday: 'long' })} night` : 'The night sky';
  const c = dark.map(m => ({ m, v: cloudAt(m)?.cover ?? null })).filter(x => x.v !== null), lit = Math.round(A.Illumination('Moon', new Date(night.mid)).phase_fraction * 100), moon = !night.day && uptime(m => sky.at('Moon', m), UP.alt, by(['Moon'])), parts = [];
  if (!night.day && !uptime(() => ({ alt: 90 }), 0, m => sky.at('Sun', m).alt < -9)) parts.push('It does not get fully dark.');
  if (c.length) { const low = c.reduce((a, b) => b.v < a.v ? b : a), high = c.reduce((a, b) => b.v > a.v ? b : a); const word = v => v < 35 ? 'Clear skies' : v < 65 ? 'Some clouds' : 'Cloudy'; parts.push(high.v - low.v < 25 || word(low.v) === word(high.v) ? `${word((low.v + high.v) / 2)} all night.` : `${word(low.v)} around ${fmt(low.m, { hour: 'numeric' })}, ${word(high.v).toLowerCase()} around ${fmt(high.m, { hour: 'numeric' })}.`);
    if (low.v > 50) { const other = [1, 2, 3, 4, 5].map(n => night.mid + n * DAY).map(m => ({ m, v: Math.min(...[-3, -1, 1, 3].map(h => cloudAt(m + h * HOUR)?.cover ?? 101)) })).filter(x => x.v < low.v - 20)[0]; if (other) parts.push(`${fmt(evening(other.m), { weekday: 'long' })} night looks clearer.`); } }
  else if (now || clouds) parts.push(clouds === null ? 'Loading the cloud forecast.' : (t => t === 'Too early to tell' ? 'It is too early to know about clouds.' : `${t}.`)(noClouds(night.mid)));
  if (moon && lit > 25) parts.push(`The Moon is ${lit}% lit and up ${times(moon).replace(/^\w+/, w => w.toLowerCase())}, which hides faint stars.`);
  $('say').textContent = parts.join(' ');
  $('up').hidden = $('upBtn').hidden = !show().feed; $('upBtn').innerHTML = `<b>What\u2019s up ${night.day ? 'that day' : isTonight() ? 'tonight' : 'that night'}</b><span>${list.length}</span><i></i>`; $('upBtn').onclick = () => $('upBtn').setAttribute('aria-expanded', $('up').classList.toggle('open')); $('up').innerHTML = list.map((x, i) => `<li><button data-i="${i}" class="${x.mark ? 'ev' : ''}"><b>${esc(x.title)}</b> <span></span></button></li>`).join(''); feed();
  const has = [...Array(25)].map((_, i) => cloudAt(night.from + i / 24 * (night.to - night.from))?.cover ?? null); $('cloudbar').hidden = has.every(v => v === null); const b = $('cloudy'), on = show().clouds; b.hidden = $('cloudbar').hidden; b.innerHTML = on ? CLOUD : NOCLOUD; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', 'Clouds'); b.title = on ? 'Hide clouds' : 'Show clouds (their places are not known)';
  $('cloudbar').firstElementChild.style.background = `linear-gradient(90deg,${has.map(v => `rgba(214,222,236,${(v ?? 0) / 100})`)})`; $('cloudbar').title = 'Cloud cover through the night';
}

/* ---- the list of the night, over the sky: faint until a thing is up at the time shown, then solid ---- */
function feed() {
  for (const b of $('up').querySelectorAll('[data-i]')) {
    const x = list[+b.dataset.i], on = isUp(x), was = b.classList.contains('on'), later = view.t < x.from; b.classList.toggle('on', on); b.classList.toggle('new', on && !was && !!playing);
    const t = night.day ? clock(x.best.m) : on ? `up until ${clock(x.to)}` : later ? `from ${clock(x.from)}` : `until ${clock(x.to)}`, s = b.lastElementChild; if (s.textContent !== t) s.textContent = t;
    if (on && !was && playing) b.scrollIntoView({ block: 'nearest' });
  }
}
const isUp = x => x.from <= view.t + STEP / 2 && view.t - STEP / 2 <= x.to;
// to where it is at the time shown, or, when it is not up, to the time and place it is first seen. It is lit up there; its card opens when it is tapped
function go(x) { stop(); close(); if (!isUp(x)) at(x.from); aim(x); light(x); }

/* ---- where a thing stands among the stars ---- */
const eqj = x => { if (x.star) { const v = x.star.v; return { ra: (Math.atan2(v[1], v[0]) / RAD + 360) % 360, dec: Math.asin(v[2]) / RAD }; } if (x.radiant) return { ra: x.radiant[0], dec: x.radiant[1] }; const q = A.Equator(x.body, A.MakeTime(new Date(view.t)), sky.obs, false, true); return { ra: q.ra * 15, dec: q.dec }; };
function among(x) {
  if (x.pole || x.body === 'Sun') return {}; const p = eqj(x), c = A.Constellation(p.ra / 15, p.dec), con = stars?.cons.find(k => k[4] === c.symbol), v = vec(p.ra, p.dec), rot = A.Rotation_EQJ_HOR(A.MakeTime(new Date(view.t)), sky.obs).rot;
  const near = stars?.stars.filter(s => s[4] && s[2] < 2.1).map(s => { const w = vec(s[0], s[1]); return { n: s[4], w, d: Math.acos(clamp(v[0] * w[0] + v[1] * w[1] + v[2] * w[2], -1, 1)) / RAD }; }).filter(s => s.d > 1 && s.d < 28 && turn(rot, s.w)[2] > .03).sort((a, b) => a.d - b.d)[0];
  let from = ''; if (near) { const a = turn(rot, near.w), b = turn(rot, v), h = Math.hypot(a[0], a[1]), right = (a[1] * b[0] - a[0] * b[1]) / h, up = b[2] * h - a[2] * (a[0] * b[0] + a[1] * b[1]) / h, w = ['above', 'to the right of', 'below', 'to the left of'][Math.round(Math.atan2(right, up) / RAD / 90 + 4) % 4]; if (near.d < 15) from = `${near.d < 6 ? 'Just' : 'A little way'} ${w} the star ${near.n}`; }
  return { con: c.symbol, name: con?.[2] ?? c.name, from };
}

/* ---- the card ---- */
// NOIRLab's guide has a page for each of the 88: the name as one word, but for these
const SPELT = { 'Corona Austrina': 'coronaaustralis', 'Piscis Austrinus': 'piscis-austrinus', 'Triangulum Australe': 'triangulum-australe', 'Ursa Major': 'ursa-major', 'Ursa Minor': 'ursa-minor' };
const guide = n => `https://noirlab.edu/public/education/constellations/${SPELT[n] ?? n.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}/`;
const tap = (hit, at) => { if (!hit) return $('card').hidden ? close() : hush(); stop(); pick(hit.mark ? list.find(x => x.mark?.id === hit.mark.id) ?? hit.mark : hit.body ? list.find(x => x.id === hit.body) ?? { id: hit.body, body: hit.body, title: hit.body } : hit.con ? { id: hit.con.id, con: hit.con, title: hit.con.n } : { id: hit.star.n, star: hit.star, title: hit.star.n }, at); };
// puts the card away, and what is picked stays lit; close() lets go of both
function hush() { $('card').hidden = true; unglass(); }
function close() { if (!$('card')) return; hush(); if (view?.picked) { view.picked = null; view.draw(); } }
// beside the point clicked, or beside the thing itself when it was picked from the list; always wholly inside the sky (on narrow screens the style puts it at the bottom)
let aimed = null;
function put(x, at) {
  const card = $('card'), W = view.w, H = view.h, w = card.offsetWidth, h = card.offsetHeight, p = spotOf(x, view.t), [X, Y] = at ?? (aimed?.id === x.id ? aimed.at : p && view.where(p)) ?? [W / 2, H / 2];
  card.style.left = `${clamp(X + 28 + w <= W - 12 ? X + 28 : X - 28 - w, 12, Math.max(12, W - w - 12))}px`; card.style.top = `${clamp(Y - 44, 12, Math.max(12, H - h - 12))}px`;
}
function pick(x, spot) {
  if (!x) return; const e = x.e, a = x.con?.n || x.path || x.days || x.body === 'Apophis' ? {} : among(x), p = x.con ? null : x.star ? (q => sky.fixed(q.ra, q.dec, view.t))(eqj(x)) : spotOf(x, view.t), c = cloudAt(view.t), facts = [], figure = x.con?.n ?? (x.star ? a.name : ''), also = e ? list.filter(y => y.mark && y.id !== x.id && y.bodies?.some(b => x.bodies?.includes(b))) : [];
  if (x.best && !night.day) facts.push(['When', `${times(x)}${e && !x.path ? `, best around ${clock(x.best.m)}` : ''}`]);
  if (p) facts.push(['Where', x.path ? course(e) : p.alt > 0 ? `Face ${direction(p.az)}` : x.from > view.t ? 'Not up yet' : 'Not up any more']); if (a.from && p?.alt > 0 && !x.radiant) facts.push(['Find it', a.from]);
  const inside = x.con ? [...new Set(list.filter(y => y.body && y.body !== 'Sun' && A.Constellation(eqj(y).ra / 15, eqj(y).dec).symbol === x.con.id).map(y => y.body === 'Moon' ? 'the Moon' : y.body))] : [];
  if (e && needs(e)) facts.push(['You need', needs(e)]); if (c && !x.con && p?.alt > 0) facts.push(['Clouds', skies(chanceOf(e ?? { body: x.body }, view.t))]);
  const about = x.con ? `A constellation.${inside.length ? ` ${cap(inside.length < 2 ? inside[0] : `${inside.slice(0, -1).join(', ')} and ${inside.at(-1)}`)} ${inside.length > 1 ? 'are' : 'is'} in it ${isTonight() ? 'tonight' : 'that night'}.` : ''}` : x.star ? `A star${a.name ? ` in the constellation ${a.name}` : ''}.` : e ? e.type === 'meteor' ? `${x.note ?? `${few(x.dark)} under a dark sky`}.` : e.why : a.name ? `In the constellation ${a.name}.` : '';
  const balls = 'WebGL2RenderingContext' in globalThis ? (x.bodies?.length ? x.bodies : x.body ? [x.body] : []).filter(n => NEAR.includes(n)) : [];
  unglass(); $('card').innerHTML = `<button id="cardX" aria-label="Close">\u00d7</button><h2>${esc(x.title)}</h2>${about ? `<p>${about}</p>` : ''}<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${balls.length === 1 ? `<div class="seen"><fieldset><legend>How it looks</legend>${['By eye', 'Binoculars', 'Telescope'].map(k => `<label><input type="radio" name="seen" value="${k}"><span>${k}</span></label>`).join('')}</fieldset><div id="glass" data-of="${balls[0]}" hidden></div><p id="glassSay" role="status"></p></div>` : ''}${balls.map(n => `<button class="btn main" data-near="${n}">${balls.length > 1 ? `${n} up close` : 'See it up close'}</button>`).join('')}${e ? `<a class="btn${balls.length ? '' : ' main'}" href="/event/${e.id}">Open its page</a>` : x.body ? `<a class="btn" href="/events?q=${x.body === 'Moon' ? 'moon' : x.body.toLowerCase()}">Events with ${x.body === 'Moon' ? 'the Moon' : x.body}</a>` : ''}${figure ? `<a class="btn" href="${guide(figure)}" target="_blank" rel="noopener">More about ${figure}</a>` : ''}${also.map(y => `<a class="btn" href="/event/${y.id}">${esc(y.title)}</a>`).join('')}${x.con ? `<small>${creditOf(x.con.id)}</small>` : ''}`;
  card = { x, spot, clouds }; $('card').hidden = false; $('switches').hidden = true; $('layers').setAttribute('aria-expanded', false); $('cardX').onclick = hush; for (const b of $('card').querySelectorAll('[data-near]')) b.onclick = () => planet.show(b.dataset.near, true); $('card').querySelector('.seen')?.addEventListener('change', ev => look(balls[0], ev.target.value)); $('card').scrollTop = 0; put(x, spot); light(x);
}
/* ---- a planet or a moon up close: its page (planet.js), over the sky, which stays as it is behind it. The back button, Escape and its own button all lead back to the sky ---- */
const planet = new Planet({ box: () => sky && $('skyBox'), words: 'Back to the sky', dark: true, time: () => view.t, home: () => `/sky${wanted ? `?event=${wanted}` : ''}`,
  open() { stop(); hush(); $('switches').hidden = true; $('layers').setAttribute('aria-expanded', false); $('skyBox').classList.add('nearer'); }, shut() { if (!$('skyBox')) return; $('skyBox').classList.remove('nearer'); tabOf('sky'); if (view && sky) view.draw(); } });
// a step back or forward that only opens or closes it needs no new page
export function moved(u) { if (!$('skyBox') || !sky) return false; const n = u.searchParams.get('near'); if (u.pathname === '/planets' && n) { planet.show(n); return true; } if (u.pathname !== '/sky' || u.searchParams.get('event') !== wanted) return false; planet.away(); return true; }
// how a planet looks by eye, in binoculars and in a telescope, in its card, once asked for
function unglass() { glass?.end(); glass = null; }
async function look(name, size) {
  let m; try { m = await import('./closeup.js'); } catch { $('glassSay').textContent = 'It could not be loaded.'; return; } const box = $('glass'); if (!box || box.dataset.of !== name || box.parentElement.querySelector(':checked')?.value !== size) return;
  box.hidden = false; if (glass) glass.show(size); else glass = new m.Glass(box, name, { t: view.t, sky, stars: view.data?.stars, size }); $('glassSay').textContent = glass.say(); if (card) put(card.x, card.spot);
}
function light(x) { view.picked = { id: x.id, body: x.body, star: x.star, con: x.con?.id }; view.draw(); }

/* ---- time and direction ---- */
function aim(x) { const p = spotOf(x.e ? x : { ...x, body: x.body, radiant: x.radiant }, view.t); if (!p) return; const fov = x.radiant || x.pole ? 105 : night.day ? 45 : (x.e ?? x).type === 'pair' ? 50 : 80; let alt = Math.max(view.level(fov), Math.min(85, (x.pole ? 25 : p.alt) - 6));
  // where the list lies across the picture, as on a phone: to the middle of the sky left open between the words and the list
  const box = $('canvas').getBoundingClientRect(), up = $('up').getBoundingClientRect(), across = up.height > 0 && up.right - box.left > view.w / 2; view.low = across ? -30 : 5;
  if (across) { const mid = ($('say').getBoundingClientRect().bottom + up.top) / 2 - box.top, y = a => view.where(p, { az: p.az, alt: a, fov })?.[1] ?? 0; while (alt > view.low && y(alt) > mid) alt -= .5; while (alt < 85 && y(alt) < mid - 8) alt += .5; }
  aimed = { id: x.id, at: view.where(p, { az: p.az, alt, fov }) }; view.look(p.az, alt, fov); }
function say() { if (!night) return; $('canvas').setAttribute('aria-label', `The sky facing ${direction(view.az)}, ${date(view.t)}, ${clock(view.t)}. Drag, or use the arrow keys, to look around.`); }
function at(t) { view.t = t; view.cover = cloudAt(t); clockAt(t, clock(t)); view.draw(); glass?.at(t); say(); feed(); }
// at 1x a quarter of an hour goes by each second, so a night takes about a minute
function play() { hush(); if (view.t > night.to - 3 * STEP) at(night.from); face(true); let last = performance.now(); const go = n => { const t = view.t + Math.min(100, n - last) / 1000 * HOUR / 4 * speed; last = n; if (t >= night.to) return stop(); at(t); playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }
function stop() { cancelAnimationFrame(playing); playing = 0; face(false); }
