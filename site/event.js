// The page of one event. Its words are already in the file (sheet.js); this adds the picture and what is particular to the visitor's place.
import { $, HOUR, follows, place, storm, ask, esc, cap, fmt, clock, dayOf, inDaysOf, peakOf, when, cloudAt, cloudText, chanceOf, noClouds, row, rows, calendar, zone, height, far } from './core.js';
import { percent } from './clouds.js';
import { art, caption } from './art.js';
import { sheet, list } from './sheet.js';
import { nameOf } from './pages.js';

let id, aurora, got = null, curve = null, done = false;
export function enter(url, which) { id = which; aurora = id === 'aurora'; }
export const wait = () => { got = curve = null; done = false; if (!$('view').firstElementChild) $('view').innerHTML = '<p class="empty">Loading\u2026</p>'; };
export async function load(current) {
  if (aurora) { document.title = nameOf({ type: 'aurora' }); return; } const g = await ask('page', id); if (!current()) return; got = g; done = true; if (g) document.title = nameOf(g.e);
  if (g?.e.here) { const e = g.e, c = await ask('curve', { day: e.day, time: e.time, night: e.night, radiant: e.radiant, body: e.body }); if (current()) curve = c; }
}
export function draw() {
  if (aurora) { if (!storm) return; if (!storm.event) { $('view').innerHTML = `<div class="event"><h1>Aurora</h1><p class="lede">${storm.text}.</p></div>`; return; } got = { e: storm.event, look: storm.event, stages: [], next: [] }; }
  if (!got) { if (done) $('view').innerHTML = '<p class="empty">This event is not in the record.</p>'; return; }
  const { e, look, stages, next, path } = got, c = cloudAt(e.time), facts = [], name = place && esc(place.name);
  if (e.here) {
    facts.push(['Best time', when(e, true)], ['Where to look', `${cap(e.dir)}, ${height(e.alt)}`]); if (e.note) facts.push([{ solar: 'How much', lunar: 'How much', meteor: 'Meteors' }[e.type] ?? 'Here', e.note]);
    if (e.time > Date.now() - HOUR) { facts.push(['Clouds', c === null ? noClouds(e.time) : cloudText(c)]); const p = chanceOf(e); if (p !== null) facts.push([c ? 'Chance of seeing it' : `Usual chance in ${fmt(e.time, { month: 'long' })}`, percent(p)]); }
  }
  if (path) facts.push(['Nearest part of the path', `About ${far(path.km)} from you, to the ${path.dir}`]); if (e.off) facts.push(['Likely', `About ${far(e.off.km)} from you, to the ${e.off.dir}`]);
  const from = place ? `<section><h2>From ${name}</h2>${e.here ? `${list(facts)}${curve ? strip(e, curve) : ''}` : `<p>${{ solar: 'The Sun is not covered here', lunar: 'The Moon is below the horizon here while it happens', pair: 'They are not up in a dark sky here at their closest', planet: 'It does not clear the horizon here', meteor: 'The point the meteors come from does not rise in a dark sky here' }[e.type] ?? 'It cannot be seen here'}.</p>${facts.length ? list(facts) : ''}`}</section>` : '';
  const steps = stages.length ? `<section><h2>Step by step</h2><ol class="steps">${stages.map(s => `<li class="${s.up ? '' : 'dim'}"><b>${clock(s.m)}</b>${s.name}${s.up ? '' : ', below the horizon here'}</li>`).join('')}</ol></section>` : '';
  $('view').innerHTML = sheet(e, { on: dayOf(e, true, true), peak: peakOf(e), soon: inDaysOf(e), pic: art(look, 1200, 460), cap: caption(look),
    acts: `${aurora ? '' : `<button class="main" data-follow="${e.id}" aria-pressed="${follows(e.id)}">${follows(e.id) ? 'Following' : 'Follow'}</button>`}<a class="btn" href="/earth?event=${e.id}">See it on the Earth</a>${e.here ? `<a class="btn" href="/sky?event=${e.id}">See it in the sky</a>` : ''}<button data-cal>Add to calendar</button>`,
    after: `${from}${steps}${next.length ? `<section class="wide"><h2>The next ones</h2>${rows(next.map(x => row(x, { say: true })))}</section>` : ''}` });
  $('view').querySelector('[data-cal]').onclick = () => calendar(e);
}
// its height through the night
function strip(e, c) {
  const W = Math.max(330, Math.min(1192, $('view').clientWidth)), H = 150, G = 122, a = c[0].m, b = c.at(-1).m, X = m => (m - a) / (b - a) * W, Y = alt => G - Math.max(-6, alt) / 90 * (G - 10), dim = s => Math.max(0, Math.min(1, (s + 18) / 24));
  const line = k => { let d = '', on = false; for (const p of c) { if (p[k] >= 0) { d += `${on ? 'L' : 'M'}${X(p.m).toFixed(1)} ${Y(p[k]).toFixed(1)}`; on = true; } else on = false; } return d; };
  let hours = ''; for (let m = Math.ceil(a / HOUR) * HOUR; m < b; m += HOUR) if (+new Intl.DateTimeFormat('en-US', { timeZone: zone(), hour: 'numeric', hourCycle: 'h23' }).format(m) % 3 === 0 && X(m) > 24 && X(m) < W - 24) hours += `<text x="${X(m)}" y="${H - 9}" text-anchor="middle">${fmt(m, { hour: 'numeric' })}</text>`;
  const what = e.type === 'meteor' ? 'the point the meteors come from' : e.body === 'Sun' || e.body === 'Moon' ? `the ${e.body}` : e.body, moon = e.body !== 'Moon' && !e.day && line('moon');
  return `<svg class="strip" viewBox="0 0 ${W} ${H}" role="img" aria-label="Height of ${what} through the night, best at ${clock(e.time)}"><linearGradient id="nightG">${c.filter((_, i) => i % 3 === 0).map(p => `<stop offset="${((p.m - a) / (b - a)).toFixed(3)}" stop-color="rgb(${[[9, 86], [14, 124], [31, 176]].map(([x, y]) => Math.round(x + (y - x) * dim(p.sun)))})"/>`).join('')}</linearGradient><rect width="${W}" height="${G}" fill="url(#nightG)"/><path d="M0 ${G}H${W}" stroke="#66769a"/>${moon ? `<path d="${moon}" fill="none" stroke="#dfe5f1" stroke-width="1.6" stroke-dasharray="3 5"/>` : ''}<path d="${line('it')}" fill="none" stroke="#ffd467" stroke-width="3"/><circle cx="${X(e.time)}" cy="${Y(e.alt)}" r="6.5" fill="#ffd467" stroke="#0a0f1d" stroke-width="2"/>${hours}</svg><p class="cap">Height above the horizon: ${what}${moon ? ', with the Moon dashed' : ''}. The dot marks the best time.</p>`;
}
