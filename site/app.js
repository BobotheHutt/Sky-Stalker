import { eventsFor, makeSky, nightCurve, auroraKp, height, VERDICTS } from './events.js';

const $ = id => document.getElementById(id), DAY = 864e5, KEY = 'skystalker.place';

const START = { lat: 39, lon: -98, name: 'Central US', tz: 'America/Chicago', start: true };
let place = START, sky, events = [], clouds = null, years = 1, type = '', run = 0;
try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) place = p; } catch { /* storage off */ }

const fmt = (m, o) => new Intl.DateTimeFormat('en-US', { timeZone: place.tz, ...o }).format(m);
const clock = m => fmt(m, { hour: 'numeric', minute: '2-digit' });
const cap = s => s[0].toUpperCase() + s.slice(1);
// calendar days from today to a moment, in the place's own time zone
const dayNo = m => { const [y, mo, d] = new Intl.DateTimeFormat('en-CA', { timeZone: place.tz }).format(m).split('-').map(Number); return Date.UTC(y, mo - 1, d) / DAY; };
const inDays = m => { const n = dayNo(m) - dayNo(Date.now()); return n < 1 ? 'today' : n === 1 ? 'tomorrow' : n < 60 ? `in ${n} days` : `in ${Math.round(n / 30.4)} months`; };

/* ---- one verdict for an event, with the clouds once the forecast reaches it: every display asks here ---- */
function cloudAt(m) { const c = clouds?.find(c => m >= c.a && m < c.b); return c ? c.v : null; }
function verdict(e) {
  const c = cloudAt(e.time);
  if (c !== null && c >= 80 && (e.verdict === 'go' || e.verdict === 'maybe')) return { k: 'skip', text: 'Likely clouded out', c };
  return { k: e.verdict, text: VERDICTS[e.verdict], c };
}
const cloudText = c => `${Math.round(c)}% cloud cover: ${c < 30 ? 'mostly clear' : c < 80 ? 'some gaps likely' : 'little chance of seeing it'}`;

/* ---- the night of an event, drawn from the same positions as the text ---- */
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
function skyColor(sun) {
  const S = [[-18, [10, 17, 36]], [-10, [27, 41, 82]], [-4, [94, 80, 122]], [0, [196, 128, 98]], [8, [96, 146, 196]]];
  if (sun <= S[0][0]) return `rgb(${S[0][1]})`; for (let i = 1; i < S.length; i++) if (sun <= S[i][0]) return `rgb(${mix(S[i - 1][1], S[i][1], (sun - S[i - 1][0]) / (S[i][0] - S[i - 1][0]))})`;
  return `rgb(${S[4][1]})`;
}
let gid = 0;
function strip(e) {
  const c = nightCurve(sky, e), W = innerWidth < 560 ? 360 : 720, H = 150, G = 122, a = c[0].m, b = c[c.length - 1].m, X = m => (m - a) / (b - a) * W, Y = alt => G - Math.max(-6, alt) / 90 * (G - 10), id = 'g' + ++gid;
  const line = k => { let d = '', on = false; for (const p of c) { if (p[k] >= 0) { d += `${on ? 'L' : 'M'}${X(p.m).toFixed(1)} ${Y(p[k]).toFixed(1)}`; on = true; } else on = false; } return d; };
  let hours = ''; for (let m = Math.ceil(a / 36e5) * 36e5; m < b; m += 36e5) { const h = +fmt(m, { hour: 'numeric', hourCycle: 'h23' }); if (h % 3 === 0 && X(m) > 24 && X(m) < W - 24) hours += `<text x="${X(m)}" y="${H - 9}" text-anchor="middle">${fmt(m, { hour: 'numeric' })}</text>`; }
  const moon = e.body !== 'Moon' && line('moon'), x = X(e.time), what = e.type === 'meteor' ? 'where the meteors come from' : `the ${e.body === 'Sun' ? 'Sun' : e.body === 'Moon' ? 'Moon' : 'planet'}`;
  return `<svg class="strip" viewBox="0 0 ${W} ${H}" role="img" aria-label="Height of ${what} through the night. Best time ${clock(e.time)}."><defs><linearGradient id="${id}">${c.filter((_, i) => i % 3 === 0).map(p => `<stop offset="${((p.m - a) / (b - a)).toFixed(3)}" stop-color="${skyColor(p.sun)}"/>`).join('')}</linearGradient></defs>
<rect width="${W}" height="${H}" fill="#0a1120"/><rect width="${W}" height="${G}" fill="url(#${id})"/><path d="M0 ${G}H${W}" stroke="#66769a"/>
${moon ? `<path d="${moon}" fill="none" stroke="#dfe5f1" stroke-width="1.6" stroke-dasharray="3 5" opacity=".8"/>` : ''}<path d="${line('it')}" fill="none" stroke="#f3d88f" stroke-width="3"/>
${e.alt > 0 ? `<path d="M${x} 8V${G}" stroke="#fff" opacity=".55"/><circle cx="${x}" cy="${Y(e.alt)}" r="6.5" fill="#f3d88f" stroke="#0f1828" stroke-width="2"/>` : ''}${hours}</svg>
<p class="key">The yellow line is the height of ${what}${moon ? ', and the dashed line is the Moon' : ''}.${e.alt > 0 ? ' The dot marks the best time.' : ''}</p>`;
}

const facts = (e, v) => `<dl class="facts">${e.verdict === 'no' ? '' : `<div><dt>Best time</dt><dd>${clock(e.time)}</dd></div><div><dt>Where to look</dt><dd>${cap(e.dir)}, ${height(e.alt)}</dd></div>`}<div><dt>What you need</dt><dd>${e.gear}</dd></div>${v.c === null || e.verdict === 'no' ? '' : `<div><dt>Cloud forecast</dt><dd>${cloudText(v.c)}</dd></div>`}</dl>`;
const extra = e => `${e.warn ? `<p class="warn">${e.warn}</p>` : ''}${e.verdict === 'no' ? '' : strip(e)}<div class="acts">${e.verdict === 'no' ? '' : `<button class="main" data-look="${e.id}">See it in the sky</button> <button data-cal="${e.id}">Add to calendar</button>`}</div>`;

function hero() {
  const soon = events.filter(e => e.time > Date.now() && ['go'].includes(verdict(e).k)), e = soon[0] ?? events.find(e => e.time > Date.now() && verdict(e).k === 'maybe');
  if (!e) { $('hero').innerHTML = '<p>Nothing stands out in this period.</p>'; return; }
  const v = verdict(e);
  $('hero').innerHTML = `<p class="lead">Next one worth going out for, ${inDays(e.time)}</p><h2>${e.title}</h2><p class="when">${fmt(e.time, { weekday: 'long', month: 'long', day: 'numeric' })} at ${clock(e.time)}</p><span class="pill ${v.k}">${v.text}</span><p class="why">${e.why} ${e.about}</p>${facts(e, v)}${extra(e)}`;
}
function list() {
  const open = new Set([...document.querySelectorAll('details[open]')].map(d => d.id)), good = $('good').checked; let html = '', month = '';
  for (const e of events) {
    const v = verdict(e); if ((type && e.type !== type) || (good && (v.k === 'skip' || v.k === 'no'))) continue;
    const mo = fmt(e.time, { month: 'long', year: 'numeric' }); if (mo !== month) { html += `<h3 class="month">${mo}</h3>`; month = mo; }
    html += `<details id="${e.id}" class="${v.k === 'skip' || v.k === 'no' ? 'dim' : ''}"><summary><div class="day"><b>${fmt(e.time, { day: 'numeric' })}</b><span>${fmt(e.time, { weekday: 'short' })}</span></div><h3>${e.title}</h3><span class="pill ${v.k}">${v.text}</span><p class="sub">${e.verdict === 'no' ? e.why : `${clock(e.time)}, look ${e.dir}`}</p></summary><div class="body"></div></details>`;
  }
  $('list').innerHTML = html || '<p class="empty">Nothing of this kind in this period.</p>';
  for (const d of document.querySelectorAll('#list details')) { d.addEventListener('toggle', () => fill(d)); if (open.has(d.id)) d.open = true; }
  $('more').hidden = years > 1;
}
function fill(d) { const b = d.querySelector('.body'); if (!d.open || b.innerHTML) return; const e = events.find(e => e.id === d.id), v = verdict(e); b.innerHTML = `<p>${e.why}</p><p>${e.about}</p>${facts(e, v)}${extra(e)}`; }
const draw = () => { $('placeName').textContent = place.start ? 'Set your location' : place.name; $('tzNote').textContent = `Everything here is worked out for ${place.start ? 'the middle of the US until you set your location' : place.name}. Times are ${fmt(Date.now(), { timeZoneName: 'long' }).split(', ').pop().replace(/ (Standard|Daylight) Time$/, ' Time')}.`; if (events.length) { hero(); list(); } };

/* ---- the list is worked out in a worker, or on the page where workers are not allowed ---- */
function work(a, b) {
  return new Promise(done => {
    const here = () => setTimeout(() => done(eventsFor(place.lat, place.lon, a, b)), 30);
    try { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { done(e.data); w.terminate(); }; w.onerror = here; w.postMessage([place.lat, place.lon, a, b]); } catch { here(); }
  });
}
async function load() {
  const me = ++run, now = Date.now(); sky = makeSky(place.lat, place.lon); events = []; clouds = null; draw();
  $('hero').innerHTML = '<p class="load">Working out your sky\u2026</p>'; $('list').innerHTML = ''; $('more').hidden = true;
  weather(me); aurora(me);
  const got = await work(now, now + years * 366 * DAY); if (me !== run) return; events = got; draw();
}

/* ---- National Weather Service: the place's name, time zone and cloud cover for the coming week ---- */
async function weather(me) {
  try {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return (await r.json()).properties; };
    const p = await get(`https://api.weather.gov/points/${+place.lat.toFixed(4)},${+place.lon.toFixed(4)}`); if (me !== run) return;
    if (!place.start) { const c = p.relativeLocation.properties; place.tz = p.timeZone; if (!place.named) { place.name = `${c.city}, ${c.state}`; place.named = true; } save(); draw(); }
    const g = await get(p.forecastGridData); if (me !== run) return;
    clouds = g.skyCover.values.map(({ validTime, value }) => { const [t, d] = validTime.split('/'), [, D, H] = d.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/), a = Date.parse(t); return { a, b: a + (+(D || 0) * 24 + +(H || 0)) * 36e5, v: value }; });
    draw();
  } catch { /* outside the US, or the service is down: the page works without clouds */ }
}
/* ---- aurora: NOAA's Kp forecast against the Kp this place needs ---- */
async function aurora(me) {
  const need = Math.max(0, Math.ceil(auroraKp(place.lat, place.lon))), box = (pill, k, text) => { $('aurora').innerHTML = `<h3>Aurora</h3><span class="pill ${k}">${pill}</span><p>${text}</p>`; };
  if (need > 9) return box('Not likely here', 'skip', 'You are too far south for all but the most extreme storms.');
  box('Checking', '', 'Loading the storm forecast.');
  try {
    const r = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json'); if (!r.ok) throw new Error(r.status);
    const now = Date.now(), next = (await r.json()).map(x => ({ t: Date.parse(x.time_tag + 'Z'), kp: +x.kp })).filter(x => x.t > now - 3 * 36e5); if (me !== run) return; if (!next.length) throw new Error('empty');
    // only the 3-hour blocks with a dark sky at this place count
    const dark = next.filter(x => [0, 1, 2, 3].some(h => sky.at('Sun', x.t + h * 36e5).alt < -10)), top = dark.reduce((p, c) => c.kp > p.kp ? c : p, { kp: 0 }), yes = top.kp >= need;
    const tail = `Magnetic storms are rated 0 to 9 (the Kp scale), and you need about ${need} to see the aurora from here. The strongest forecast during your dark hours over the next few days is ${Math.round(top.kp * 10) / 10}.`;
    box(yes ? 'Possible' : 'Not right now', yes ? 'maybe' : '', yes ? `${tail} Look north around ${fmt(top.t, { weekday: 'long' })} at ${clock(top.t)}.` : tail);
  } catch { if (me === run) box('No forecast', '', 'The storm forecast could not be loaded. Try again later.'); }
}

/* ---- place, filters, calendar ---- */
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(place)); } catch { /* storage off */ } };
const setPlace = p => { place = { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...p }; years = 1; save(); $('placeDlg').close(); load(); };
$('placeBtn').onclick = () => { $('dlgMsg').textContent = ''; $('placeDlg').showModal(); };
$('dlgClose').onclick = () => $('placeDlg').close();
$('zipForm').onsubmit = async ev => {
  ev.preventDefault(); const z = $('zip').value.trim();
  try { const r = await fetch('data/us-zip.txt'); if (!r.ok) throw 0; const hit = ('\n' + await r.text()).match(new RegExp(`\\n${z} (\\S+) (\\S+)`)); if (!hit) { $('dlgMsg').textContent = 'That ZIP code was not found.'; return; } setPlace({ lat: +hit[1], lon: +hit[2], name: `ZIP ${z}` }); } catch { $('dlgMsg').textContent = 'The ZIP list could not be loaded. Try again.'; }
};
$('geo').onclick = () => { $('dlgMsg').textContent = 'Finding you\u2026'; navigator.geolocation.getCurrentPosition(p => setPlace({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), name: 'Your location' }), () => { $('dlgMsg').textContent = 'Your location is not available. Use a ZIP code instead.'; }, { timeout: 15000 }); };
for (const b of document.querySelectorAll('[data-type]')) b.onclick = () => { type = b.dataset.type; for (const x of document.querySelectorAll('[data-type]')) x.setAttribute('aria-pressed', x === b); list(); };
$('good').onchange = list; $('more').onclick = () => { years = 2; load(); };
// the sky view, its code and the stars are fetched on the first tap, never with the page
async function look(b, e) { const was = b.innerHTML; b.disabled = true; b.textContent = 'Opening\u2026'; try { const m = await import('./look.js'); b.disabled = false; b.innerHTML = was; b.focus(); await m.open({ sky, fmt, clock }, e); } catch { b.disabled = false; b.textContent = 'Could not open. Try again'; } }
$('lookUp').onclick = () => look($('lookUp'));
document.addEventListener('click', ev => {
  const go = ev.target.closest?.('[data-look]'); if (go) return look(go, events.find(e => e.id === go.dataset.look));
  const id = ev.target.closest?.('[data-cal]')?.dataset.cal; if (!id) return; const e = events.find(e => e.id === id), z = m => new Date(m).toISOString().replace(/[-:]|\.\d+/g, ''), t = s => s.replace(/[,;\\]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SkyStalker//EN', 'BEGIN:VEVENT', `UID:${e.id}@skystalker.net`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.time)}`, `DTEND:${z(e.time + 36e5)}`, `SUMMARY:${t(e.title)}`, `DESCRIPTION:${t(`${e.why} Look ${e.dir}, ${height(e.alt)}. ${e.warn ?? ''}`)}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${e.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
load();
