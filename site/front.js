// The front page: the greatest events ahead for the whole world, then what can be seen from the visitor's place if one is set, then the rest.
import { $, DAY, HOUR, settings, place, esc, inPlace, follows, star, storm, flyby, liftoff, tail, ask, dayOf, inDaysOf, chanceOf, link, localLine, monthOf, tonight, range, rangeKm, unit } from './core.js';
import { sections } from './rank.js';
import { art } from './art.js';
import { clip } from './clips.js';
import { hasFront, photo, pictureOf } from './photos.js';
import { blocks } from './paper.js';

let events = [], followed = [], near = new Map(), looks = new Map(), run = 0, shown = 4;
export const wait = () => { events = []; if (!$('view').firstElementChild) $('view').innerHTML = '<p class="empty">Loading\u2026</p>'; };
export async function load(current) {
  const now = Date.now(), [a, b, c] = await Promise.all([ask('range', now, now + 420 * DAY), ask('ids', settings.follow), place && range() ? ask('nearby', now, now + 420 * DAY, now + 60 * DAY, rangeKm()) : []]); if (current()) { events = a; followed = b; near = new Map(c); }
}
export function draw() {
  if (!events.length) return; const now = Date.now(), me = ++run, list = [...events, ...[storm?.event, flyby(), liftoff(), tail()].filter(Boolean)].map(e => { const reach = e.type === 'aurora' ? e.off && e.off.km <= rangeKm() ? e.off : null : near.get(e.id); return reach ? { ...e, reach } : e; }).filter(e => Math.max(e.time, e.peak) > now - 2 * HOUR), { big, mine, rest } = sections(list, now, { chanceOf });
  const pic = (e, w, h) => { if (hasFront(e)) return photo(e, w, h, { base: FILES.photos, front: true, sizes: w > 600 ? '(max-width: 860px) 100vw, 62vw' : '(max-width: 860px) 120px, (max-width: 1200px) 48vw, 24vw', soon: w > 600, credit: true }); const l = e.live ? e : looks.get(e.id); return l ? art(l, w, h) : `<svg viewBox="0 0 ${w} ${h}"></svg>`; };
  const card = (e, lead) => `<article class="${lead ? 'lead' : 'side'}">${star(e)}<a class="pic" href="/event/${e.id}" tabindex="-1" aria-hidden="true">${lead ? pic(e, 1200, 560) : pic(e, 480, 270)}</a><div class="say"><p class="kick">${inDaysOf(e)}</p><h2>${link(e)}</h2><p class="when">${dayOf(e, true)}</p><p>${clip(e, unit() === 'km')}</p></div></article>`;
  // further down: a story in words with its date set large, and one with a picture. In the visitor's own section also when to look and the sky
  const text = (e, mine) => `<article class="brief">${star(e)}<p class="date"><b>${monthOf(e, { day: 'numeric' })}</b>${monthOf(e, { month: 'short' })}${Math.abs(e.peak - now) > 300 * DAY ? `<i>${monthOf(e, { year: 'numeric' })}</i>` : ''}</p><div><p class="kick">${inDaysOf(e)}</p><h3>${link(e)}</h3><p>${clip(e, unit() === 'km', e.again)}</p>${mine ? localLine(e) : ''}</div></article>`;
  const tale = (e, mine, large) => `<article class="tale ${large ? 'large' : ''}">${star(e)}<a class="pic" href="/event/${e.id}" tabindex="-1" aria-hidden="true">${large ? pic(e, 800, 450) : pic(e, 480, 300)}</a><p class="kick">${inDaysOf(e)}</p><h2>${link(e)}</h2><p class="when">${dayOf(e, true)}</p><p>${clip(e, unit() === 'km', e.again)}</p>${mine ? localLine(e) : ''}</article>`;
  const block = (b, mine) => { const col = l => `<div class="col">${l.map(e => text(e, mine)).join('')}</div>`, t = b.lead && tale(b.lead, mine, b.kind !== 'mid'); return `<div class="block ${b.kind}">${b.kind === 'words' ? b.rest.map(e => text(e, mine)).join('') : b.kind === 'mid' ? col(b.rest.slice(0, 2)) + t + col(b.rest.slice(2)) : b.kind === 'left' ? t + col(b.rest) : col(b.rest) + t}</div>`; };
  const used = new Set(big.map(pictureOf)), here = blocks(mine, used, mine.length === 5 ? ['mid'] : ['left'], pictureOf), more = blocks(rest, used, ['mid', 'right', 'mid', 'left'], pictureOf), paper = (l, mine) => `<div class="paper">${l.map(b => block(b, mine)).join('')}</div>`;
  const part = (name, body) => body ? `<section class="wide"><h2>${name}</h2>${body}</section>` : '';
  const mineToo = [...new Map([...followed, ...events].filter(e => follows(e.id)).map(e => [e.id, e])).values()].filter(e => Math.max(e.time, e.peak) > now - DAY).sort((a, b) => a.time - b.time);
  $('view').innerHTML = `<h1 class="hide">Events in the sky</h1><div class="big">${card(big[0], true)}<div class="four">${big.slice(1).map(e => card(e)).join('')}</div></div>
${part('Following', mineToo.length && paper(blocks(mineToo, used, ['words'], () => ''), true))}${place ? part(`More you can see ${range() ? `within ${range().toLocaleString('en-US')} ${unit()} of ${esc(place.name.replace(/^Near /, ''))}` : inPlace()}`, `<p id="tonight">${tonight()}</p>${paper(here, true)}`) : ''}${part('More events', rest.length && `${paper(more.slice(0, shown))}<div id="more"></div>`)}`;
  // the next blocks come as the reader gets near the end, added below what is there
  const end = $('more'); if (end) { const o = new IntersectionObserver(l => { if (!end.isConnected || shown >= more.length) return o.disconnect(); if (!l[0].isIntersecting) return; end.previousElementSibling.insertAdjacentHTML('beforeend', more.slice(shown, shown + 3).map(b => block(b)).join('')); shown += 3; o.unobserve(end); o.observe(end); }, { rootMargin: '900px' }); o.observe(end); }
  const need = big.filter(e => !e.live && !hasFront(e) && !looks.has(e.id)).map(e => e.id); if (need.length) ask('look', need).then(l => { if (me !== run) return; for (const e of l) looks.set(e.id, e); draw(); });
}
