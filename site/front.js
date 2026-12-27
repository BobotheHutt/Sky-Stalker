// The front page: the greatest events ahead for the whole world, then what can be seen from the visitor's place if one is set, then the rest.
import { $, DAY, HOUR, settings, change, place, esc, inPlace, follows, storm, flyby, liftoff, ask, dayOf, inDaysOf, chanceOf, link, row, rows, tonight, range, rangeKm, unit } from './core.js';
import { sections } from './rank.js';
import { art } from './art.js';
import { hasPhoto, photo } from './photos.js';
import { KINDS } from './names.js';

let events = [], followed = [], near = new Map(), looks = new Map(), run = 0, along = 0;
export const wait = () => { events = []; if (!$('view').firstElementChild) $('view').innerHTML = '<p class="empty">Loading\u2026</p>'; };
export async function load(current) {
  const now = Date.now(), [a, b, c] = await Promise.all([ask('range', now, now + 420 * DAY), ask('ids', settings.follow), place && range() ? ask('nearby', now, now + 420 * DAY, now + 60 * DAY, rangeKm()) : []]); if (current()) { events = a; followed = b; near = new Map(c); }
}
export function draw() {
  if (!events.length) return; const now = Date.now(), me = ++run, list = [...events, ...[storm?.event, flyby(), liftoff()].filter(Boolean)].map(e => { const reach = e.type === 'aurora' ? e.off && e.off.km <= rangeKm() ? e.off : null : near.get(e.id); return reach ? { ...e, reach } : e; }).filter(e => Math.max(e.time, e.peak) > now - 2 * HOUR), { big, mine, rest } = sections(list, now, { off: new Set(settings.off), chanceOf });
  const pic = (e, w, h) => { if (hasPhoto(e)) return photo(e, w, h, { base: FILES.photos, sizes: w > 600 ? '(max-width: 860px) 100vw, 740px' : '(max-width: 860px) 120px, 380px', soon: w > 600, credit: true }); const l = e.live ? e : looks.get(e.id); return l ? art(l, w, h) : `<svg viewBox="0 0 ${w} ${h}"></svg>`; };
  const card = (e, lead) => `<article class="${lead ? 'lead' : 'side'}"><a class="pic" href="/event/${e.id}" tabindex="-1" aria-hidden="true">${lead ? pic(e, 1200, 560) : pic(e, 480, 270)}</a><div class="say"><p class="kick">${inDaysOf(e)}</p><h2>${link(e)}</h2><p class="when">${dayOf(e, true)}</p><p>${e.why}</p></div></article>`;
  const part = (name, body) => body ? `<section class="wide"><h2>${name}</h2>${body}</section>` : '';
  const mineToo = followed.filter(e => Math.max(e.time, e.peak) > now - DAY).sort((a, b) => a.time - b.time);
  $('view').innerHTML = `<h1 class="hide">Events in the sky</h1><div class="chips kinds" role="group" aria-label="Kinds of event to show">${Object.entries(KINDS).map(([k, t]) => `<button data-kind="${k}" aria-pressed="${!settings.off.includes(k)}">${t}</button>`).join('')}</div><div class="big">${big.length ? card(big[0], true) : '<p class="empty">No kinds of event are switched on.</p>'}<div class="three">${big.slice(1).map(e => card(e)).join('')}</div></div>
${part('Following', mineToo.length && rows(mineToo.map(e => row(e))))}${place ? part(`What you can see ${range() ? `within ${range().toLocaleString('en-US')} ${unit()} of ${esc(place.name.replace(/^Near /, ''))}` : inPlace()}`, `<p id="tonight">${tonight()}</p>${rows(mine.map(e => row(e)))}`) : ''}${part('More events', rest.length && rows(rest.map(e => row(e, { local: false }))))}`;
  const bar = $('view').querySelector('.kinds'); bar.scrollLeft = along; bar.onscroll = () => { along = bar.scrollLeft; }; bar.onclick = ev => { const k = ev.target.dataset.kind; if (!k) return; change({ off: settings.off.includes(k) ? settings.off.filter(x => x !== k) : [...settings.off, k] }); $('view').querySelector(`[data-kind=${k}]`).focus({ preventScroll: true }); };
  const need = big.filter(e => !e.live && !hasPhoto(e) && !looks.has(e.id)).map(e => e.id); if (need.length) ask('look', need).then(l => { if (me !== run) return; for (const e of l) looks.set(e.id, e); draw(); });
}
