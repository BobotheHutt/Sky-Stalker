// The front page: the greatest events ahead for the whole world, then what can be seen from the visitor's place if one is set, then the rest.
import { $, DAY, HOUR, settings, place, esc, inPlace, follows, star, storm, flyby, liftoff, tail, ask, dayOf, inDaysOf, chanceOf, link, localLine, monthOf, tonight, range, rangeKm, unit } from './core.js';
import { sections } from './rank.js';
import { art } from './art.js';
import { clip } from './clips.js';
import { hasFront, photo, pictureOf } from './photos.js';
import { typeset, columns } from './paper.js';

const GAP = 40;

let events = [], followed = [], near = new Map(), looks = new Map(), run = 0, shown = 4, drawn = 0;
addEventListener('resize', () => { if ($('more') && $('view').clientWidth !== drawn) draw(); });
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
  const tale = (e, mine, span, high) => `<article class="tale ${span > 1 ? 'large' : ''}">${star(e)}${high ? `<a class="pic" href="/event/${e.id}" tabindex="-1" aria-hidden="true" style="height:${high}px">${pic(e, 800, 450)}</a>` : ''}<p class="kick">${inDaysOf(e)}</p><h2>${link(e)}</h2><p class="when">${dayOf(e, true)}</p><p>${clip(e, unit() === 'km', e.again)}</p>${mine ? localLine(e) : ''}</article>`;
  // the layout needs to know how high every story is, at the width it will have (paper.js): written out of sight, all at once, and measured
  const width = $('view').clientWidth, cols = columns(width), one = (width - GAP * (cols - 1)) / cols, box = document.createElement('div'), used = new Set(big.map(pictureOf)); box.className = 'paper measure'; $('view').append(box);
  const sizes = (html, w) => { box.style.width = `${w}px`; box.innerHTML = html.join(''); return [...box.children].map(x => x.getBoundingClientRect().height); };
  const setter = (list, mine, more) => { const h = new Map(sizes(list.map(e => text(e, mine)), one).map((x, i) => [list[i], x])); return typeset({ list, used, width, gap: GAP, high: e => h.get(e), foot: (e, span) => sizes([tale(e, mine, span)], one * span + GAP * (span - 1))[0] + 12, pictureOf, ...more }); };
  const block = (b, mine) => { const c = b.parts.map((l, i) => `<div class="col" style="--pad:${Math.floor(b.pad[i] * 50) / 100}px">${l.map(e => text(e, mine)).join('')}</div>`); if (b.lead) c.splice(b.at, 0, tale(b.lead, mine, b.span, b.picture)); return `<div class="block" style="--c:${b.lead ? cols : b.parts.length}">${c.join('')}</div>`; };
  const byTime = (a, b) => a.time - b.time, told = [], here = []; if (place && mine.length) { const s = setter(mine, true, { order: byTime }); for (let b, n = 0; n < 6 && (b = s.next(here.length ? 40 : Infinity)); ) { here.push(b); const l = [b.lead, ...b.parts.flat()].filter(Boolean); told.push(...l); n += l.length; } }
  const paper = (l, mine) => `<div class="paper">${l.map(b => block(b, mine)).join('')}</div>`, others = rest(told), more = setter(others), first = []; while (first.length < shown && more.left()) first.push(more.next());
  const part = (name, body) => body ? `<section class="wide"><h2>${name}</h2>${body}</section>` : '';
  const mineToo = [...new Map([...followed, ...events].filter(e => follows(e.id)).map(e => [e.id, e])).values()].filter(e => Math.max(e.time, e.peak) > now - DAY).sort(byTime), kept = []; if (mineToo.length) { const s = setter(mineToo, true, { pictureOf: () => '' }); while (s.left()) kept.push(s.next()); }
  $('view').innerHTML = `<h1 class="hide">Events in the sky</h1><div class="big">${card(big[0], true)}<div class="four">${big.slice(1).map(e => card(e)).join('')}</div></div>
${part('Following', mineToo.length && paper(kept, true))}${place ? part(`More you can see ${range() ? `within ${range().toLocaleString('en-US')} ${unit()} of ${esc(place.name.replace(/^Near /, ''))}` : inPlace()}`, `<p id="tonight">${tonight()}</p>${paper(here, true)}`) : ''}${part('More events', first.length && `${paper(first)}<div id="more"></div>`)}`;
  // the next blocks come as the reader gets near the end, added below what is there
  const end = $('more'), go = () => { const l = []; $('view').append(box); while (l.length < 3 && more.left()) l.push(more.next()); box.remove(); end.previousElementSibling.insertAdjacentHTML('beforeend', l.map(b => block(b)).join('')); shown += l.length; };
  if (end) { const o = new IntersectionObserver(l => { if (!end.isConnected || !more.left()) return o.disconnect(); if (!l[0].isIntersecting) return; go(); o.unobserve(end); o.observe(end); }, { rootMargin: '900px' }); o.observe(end); }
  // laid out again when the width changes, and once the letters of the headlines have come
  drawn = width; if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (me === run && $('more')) draw(); });
  const need = big.filter(e => !e.live && !hasFront(e) && !looks.has(e.id)).map(e => e.id); if (need.length) ask('look', need).then(l => { if (me !== run) return; for (const e of l) looks.set(e.id, e); draw(); });
}
