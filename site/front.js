// The front page: what matters most from the visitor's place, in the order rank.js gives.
import { $, DAY, HOUR, settings, change, follows, storm, ask, fmt, date, when, inDays, lower, cloudAt, cloudText, years, trip, far, link, row, openSettings } from './core.js';
import { order } from './rank.js';
import { art, caption } from './art.js';
import { KINDS } from './names.js';

let events = [], followed = [];
export const wait = () => { events = []; $('view').innerHTML = '<p class="empty">Working out your sky\u2026</p>'; };
export async function load(current) {
  const now = Date.now(), [a, b] = await Promise.all([ask('range', now, now + 420 * DAY), ask('ids', settings.follow)]); if (current()) { events = a; followed = b; }
}
const kicker = ({ e, away }) => `<p class="kick">${away ? `${far(e.there.km)} away, ${lower(inDays(e.time))}` : inDays(e.time)}</p>`;
const line = ({ e, away }) => away ? `${date(e.time)}` : when(e);
export function draw() {
  if (!events.length) return;
  const list = order([...events, ...(storm?.news ? [storm.event] : [])].filter(e => e.time > Date.now() - 2 * HOUR), Date.now(), { off: new Set(settings.off), cloudAt, reach: settings.reach }), shown = list.filter(x => !x.off), [lead, ...rest] = shown, side = rest.slice(0, 3), used = new Set([lead, ...side]), now = Date.now(), byDate = (a, b) => a.e.time - b.e.time;
  const mine = settings.follow.map(id => list.find(x => x.e.id === id) ?? (e => e && { e, away: !e.here })(followed.find(e => e.id === id && e.time > now - DAY))).filter(x => x && !used.has(x)).sort(byDate), left = shown.filter(x => !used.has(x) && !follows(x.e.id)), soon = left.filter(x => !x.away && x.e.here !== false && x.e.time < now + 35 * DAY).sort(byDate), later = left.filter((x, i) => !x.away && x.e.here && x.e.time >= now + 35 * DAY && left.findIndex(y => y.e.title === x.e.title && y.e.time >= now + 35 * DAY) === i).slice(0, 10).sort(byDate), trips = left.filter(x => x.away).sort(byDate);
  const missed = list.find(x => x.off && lead && x.score > lead.score);
  const story = (x, big) => `<article class="${big ? 'lead' : 'side'}"><a class="pic" href="/event/${x.e.id}" tabindex="-1" aria-hidden="true">${big ? art(x.e, 1200, 560, x.away) : art(x.e, 480, 270, x.away)}</a>${big ? `<p class="cap">${caption(x.e, x.away)}</p>` : ''}<div class="say">${kicker(x)}<h2>${link(x.e)}</h2><p class="when">${line(x)}</p><p>${big ? `${x.e.what} ${x.e.why}${x.e.there ? ` ${trip(x.e)}` : ''}` : x.away ? trip(x.e) : x.e.why}</p>${big && !x.away && years(x.e) ? `<p>${years(x.e)}</p>` : ''}${!x.away && cloudAt(x.e.time) !== null ? `<p class="meta">${cloudText(cloudAt(x.e.time))}</p>` : ''}</div></article>`;
  const part = (title, xs, c = '') => xs.length ? `<section class="${c}"><h2>${title}</h2><ul class="rows">${xs.map(row).join('')}</ul></section>` : '';
  $('view').innerHTML = `<div class="top"><div class="main-col">${lead ? story(lead, true) : '<p class="empty">No kinds of event are switched on.</p>'}${part('Following', mine, 'wide')}${part('The coming weeks', soon, 'wide')}</div><div class="sides">${side.map(x => story(x)).join('')}</div></div>
<div class="bar"><button id="kindBtn" aria-haspopup="dialog">${settings.off.length ? `Your front page: ${Object.keys(KINDS).length - settings.off.length} of ${Object.keys(KINDS).length} kinds` : 'Your front page'}</button>${missed ? `<p>Not shown: ${link(missed.e)}, ${date(missed.e.time)}</p>` : ''}</div>
<div class="cols">${part('Further ahead', later, 'wide')}${part('If you travel', trips)}</div>`;
  $('kindBtn').onclick = openSettings;
}
