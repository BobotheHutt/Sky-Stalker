// One event: what it is, how it looks from the visitor's place, what traveling would gain, and the ones that follow.
import { $, HOUR, settings, follows, place, storm, night, ask, esc, cap, fmt, clock, date, when, inDays, lower, cloudAt, cloudText, chanceOf, noClouds, years, path, trip, far, row, calendar } from './core.js';
import { art, caption } from './art.js';
import { height } from './rank.js';
import { percent } from './clouds.js';

const id = document.body.dataset.id, aurora = id === 'aurora'; let got = null, curve = null;
export const wait = () => { got = curve = null; $('view').innerHTML = '<p class="empty">Working out your sky\u2026</p>'; };
export async function load(current) {
  if (aurora) return; const g = await ask('page', id); if (!current()) return; got = g;
  if (g?.e.here) { const e = g.e; curve = await ask('curve', { day: e.day, time: e.time, night: e.night, radiant: e.radiant, body: e.body }); }
}
export function draw() {
  if (aurora) { if (!storm) return; if (!storm.event) { $('view').innerHTML = `<div class="event"><h1>Aurora</h1><p class="lede">${storm.text}.</p></div>`; return; } got = { e: storm.event, stages: [], next: [] }; }
  if (!got) { if (night) $('view').innerHTML = '<p class="empty">This event is not in the record.</p>'; return; }
  const { e, stages, next } = got, c = cloudAt(e.time), out = !e.here && !!e.there, name = esc(place.name), facts = [];
  if (e.here) facts.push(['Best time', when(e, true)], ['Where to look', `${cap(e.dir)}, ${height(e.alt)}`]); else facts.push(['Greatest moment', `${when(e, true)}, in ${name} time`]);
  facts.push(['What you need', e.gear]); if (e.here && e.time > Date.now() - HOUR) { facts.push(['Clouds', c === null ? noClouds(e.time) : cloudText(c)]); const p = chanceOf(e); if (p !== null) facts.push([c ? 'Chance of seeing it' : `Usual chance in ${fmt(e.time, { month: 'long' })}`, percent(p)]); }
  const share = e.type === 'solar' && e.here ? `${Math.max(1, Math.round(e.cover * 100))}% of the Sun covered` : '';
  // home beside the best place within reach: the picture says more than the number
  // home beside the best place within reach: the picture says more than the number
  const both = e.there && e.type === 'solar', top = both ? `<div class="both"><figure>${e.here ? art(e, 600, 340) : '<div class="none">Below the horizon</div>'}<figcaption><b>From ${name}</b>${e.here ? share : 'It cannot be seen'}</figcaption></figure><figure>${art(e, 600, 340, true)}<figcaption><b>${far(e.there.km)} to the ${e.there.dir}</b>${e.kind === 'total' ? 'The Sun completely covered, in darkness' : 'A full ring of Sun'}</figcaption></figure></div>` : `<div class="pic">${art(e, 1200, 460, out)}</div><p class="cap">${caption(e, out)}</p>`;
  const more = [e.there && !both ? trip(e) : '', path(e)].filter(Boolean).join(' ');
  const steps = stages.length ? `<section><h2>Step by step</h2><ol class="steps">${stages.map(s => `<li class="${s.up ? '' : 'dim'}"><b>${clock(s.m)}</b>${s.name}${s.up ? '' : ', below the horizon here'}</li>`).join('')}</ol></section>` : '';
  $('view').innerHTML = `<article class="event">${top}
<div class="head"><div><p class="kick">${out ? `${far(e.there.km)} away, ${lower(inDays(e.time))}` : inDays(e.time)}</p><h1>${e.title}</h1><p class="when">${date(e.time, true)}${e.here ? `, ${clock(e.time)}` : ''}</p></div>
<div class="acts">${aurora ? '' : `<button class="main" data-follow="${e.id}" aria-pressed="${follows(e.id)}">${follows(e.id) ? 'Following' : 'Follow'}</button>`}${`<a class="btn" href="/earth?event=${e.id}">See it on the Earth</a>`}${e.here && !aurora ? `<a class="btn" href="/sky?event=${e.id}">See it in the sky</a>` : ''}<button data-cal>Add to calendar</button></div></div>
<p class="lede">${e.what} ${e.why}${years(e) ? ` ${years(e)}` : ''}${more ? ` ${more}` : ''}</p>${e.warn ? `<p class="warn">${e.warn}</p>` : ''}
<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
${curve && e.here ? strip(e, curve) : ''}${steps}${next.length ? `<section class="wide"><h2>The next ones</h2><ul class="rows">${next.map(x => row({ e: x, away: !x.here && !!x.there })).join('')}</ul></section>` : ''}</article>`;
  $('view').querySelector('[data-cal]').onclick = () => calendar(e);
}
// its height through the night
function strip(e, c) {
  const W = Math.max(330, Math.min(1192, $('view').clientWidth)), H = 150, G = 122, a = c[0].m, b = c.at(-1).m, X = m => (m - a) / (b - a) * W, Y = alt => G - Math.max(-6, alt) / 90 * (G - 10), dim = s => Math.max(0, Math.min(1, (s + 18) / 24));
  const line = k => { let d = '', on = false; for (const p of c) { if (p[k] >= 0) { d += `${on ? 'L' : 'M'}${X(p.m).toFixed(1)} ${Y(p[k]).toFixed(1)}`; on = true; } else on = false; } return d; };
  let hours = ''; for (let m = Math.ceil(a / HOUR) * HOUR; m < b; m += HOUR) if (+new Intl.DateTimeFormat('en-US', { timeZone: place.tz, hour: 'numeric', hourCycle: 'h23' }).format(m) % 3 === 0 && X(m) > 24 && X(m) < W - 24) hours += `<text x="${X(m)}" y="${H - 9}" text-anchor="middle">${fmt(m, { hour: 'numeric' })}</text>`;
  const what = e.type === 'meteor' ? 'the point the meteors come from' : e.body === 'Sun' || e.body === 'Moon' ? `the ${e.body}` : e.body, moon = e.body !== 'Moon' && !e.day && line('moon');
  return `<svg class="strip" viewBox="0 0 ${W} ${H}" role="img" aria-label="Height of ${what} through the night, best at ${clock(e.time)}"><linearGradient id="nightG">${c.filter((_, i) => i % 3 === 0).map(p => `<stop offset="${((p.m - a) / (b - a)).toFixed(3)}" stop-color="rgb(${[[9, 86], [14, 124], [31, 176]].map(([x, y]) => Math.round(x + (y - x) * dim(p.sun)))})"/>`).join('')}</linearGradient><rect width="${W}" height="${G}" fill="url(#nightG)"/><path d="M0 ${G}H${W}" stroke="#66769a"/>${moon ? `<path d="${moon}" fill="none" stroke="#dfe5f1" stroke-width="1.6" stroke-dasharray="3 5"/>` : ''}<path d="${line('it')}" fill="none" stroke="#ffd467" stroke-width="3"/><circle cx="${X(e.time)}" cy="${Y(e.alt)}" r="6.5" fill="#ffd467" stroke="#0a0f1d" stroke-width="2"/>${hours}</svg><p class="cap">Height above the horizon: ${what}${moon ? ', with the Moon dashed' : ''}. The dot marks the best time.</p>`;
}
