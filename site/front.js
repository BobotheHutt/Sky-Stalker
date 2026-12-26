// The front page: the greatest events ahead for the whole world, then what can be seen from the visitor's place if one is set, then the rest.
import { $, DAY, HOUR, settings, place, follows, storm, ask, dayOf, inDaysOf, chanceOf, link, row, rows, openSettings, tonight } from './core.js';
import { sections } from './rank.js';
import { art } from './art.js';
import { KINDS } from './names.js';

let events = [], followed = [], looks = new Map(), run = 0;
export const wait = () => { events = []; if (!$('view').firstElementChild) $('view').innerHTML = '<p class="empty">Loading\u2026</p>'; };
export async function load(current) {
  const now = Date.now(), [a, b] = await Promise.all([ask('range', now, now + 420 * DAY), ask('ids', settings.follow)]); if (current()) { events = a; followed = b; }
}
export function draw() {
  if (!events.length) return; const now = Date.now(), me = ++run, list = [...events, ...(storm?.event ? [storm.event] : [])].filter(e => Math.max(e.time, e.peak) > now - 2 * HOUR), { big, mine, rest } = sections(list, now, { off: new Set(settings.off), chanceOf });
  const pic = (e, w, h) => { const l = e.type === 'aurora' ? e : looks.get(e.id); return l ? art(l, w, h) : `<svg viewBox="0 0 ${w} ${h}"></svg>`; };
  const card = (e, lead) => `<article class="${lead ? 'lead' : 'side'}"><a class="pic" href="/event/${e.id}" tabindex="-1" aria-hidden="true">${lead ? pic(e, 1200, 560) : pic(e, 480, 270)}</a><div class="say"><p class="kick">${inDaysOf(e)}</p><h2>${link(e)}</h2><p class="when">${dayOf(e, true)}</p><p>${e.why}</p></div></article>`;
  const part = (name, body) => body ? `<section class="wide"><h2>${name}</h2>${body}</section>` : '', off = settings.off.length, kinds = Object.keys(KINDS).length;
  const mineToo = followed.filter(e => Math.max(e.time, e.peak) > now - DAY).sort((a, b) => a.time - b.time);
  $('view').innerHTML = `<h1 class="hide">Events in the sky</h1><div class="big">${big.length ? card(big[0], true) : '<p class="empty">No kinds of event are switched on.</p>'}<div class="three">${big.slice(1).map(e => card(e)).join('')}</div></div>
${part('Following', mineToo.length && rows(mineToo.map(e => row(e))))}${place ? part(`From ${place.name}`, `<div id="tonight">${tonight()}</div>${rows(mine.map(e => row(e)))}`) : ''}${part('More events', rest.length && rows(rest.map(e => row(e, { local: false }))))}
<div class="bar"><a class="btn" href="/events">All events</a><button id="kindBtn" aria-haspopup="dialog">${off ? `Kinds of event: ${kinds - off} of ${kinds}` : 'Kinds of event'}</button></div>`;
  $('kindBtn').onclick = openSettings;
  const need = big.filter(e => e.type !== 'aurora' && !looks.has(e.id)).map(e => e.id); if (need.length) ask('look', need).then(l => { if (me !== run) return; for (const e of l) looks.set(e.id, e); draw(); });
}
