// Everything in the record: search, filters and order. The words are searched in the world's record first, so only what matches has to
// be worked out for the place, a part at a time.
import { $, DAY, HOUR, settings, follows, world, storm, ask, fmt, country, row, esc } from './core.js';
import { KINDS, words } from './names.js';

const now = Date.now(), plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), url = new URLSearchParams(location.search);
const PERIODS = { year: ['Next 12 months', 366], five: ['Next 5 years', 1827], all: ['All to come', 1e5], past: ['Past', 0] }, ORDERS = { soon: 'Soonest first', best: 'Most striking from here', rare: 'Rarest from here' };
const f = { q: url.get('q') ?? '', kinds: new Set(url.has('kinds') ? url.get('kinds').split(',') : Object.keys(KINDS).filter(k => !settings.off.includes(k))), period: PERIODS[url.get('period')] ? url.get('period') : '', by: ORDERS[url.get('by')] ? url.get('by') : 'soon', min: url.has('min') ? Math.min(100, Math.max(0, +url.get('min') || 0)) : 30, here: url.get('here') === '1', mine: url.get('mine') === '1' };
let found = [], done = false, turn = 0, limit = 60, texts = null, alive = () => true;
const floor = () => (f.min / 100) ** 2 * .6, period = () => f.period || (f.q || f.mine ? 'all' : 'year');      // a search looks through all the years unless told otherwise

export function wait() { found = []; done = false; if ($('results')) $('results').innerHTML = '<p class="empty">Working out your sky\u2026</p>'; else build(); }
export async function load(current) { alive = current; texts ??= new Map(world.events.map(e => [e.id, plain(words(e, country))])); search(); }
function build() {
  $('view').innerHTML = `<div class="listing"><h1>All events</h1><form id="listForm" role="search"><input id="q" type="search" value="${esc(f.q)}" placeholder="Saturn, eclipse 2028, Perseid" aria-label="Search events" autocomplete="off" spellcheck="false">
<select id="period" aria-label="Period">${Object.entries(PERIODS).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select><select id="by" aria-label="Order">${Object.entries(ORDERS).map(([k, t]) => `<option value="${k}" ${k === f.by ? 'selected' : ''}>${t}</option>`).join('')}</select></form>
<div class="chips" id="chips" role="group" aria-label="Kinds of event">${Object.entries(KINDS).filter(([k]) => k !== 'aurora').map(([k, t]) => `<button data-kind="${k}" aria-pressed="${f.kinds.has(k)}">${t}</button>`).join('')}</div>
<div class="chips"><label class="range"><span>Great events only</span><input id="min" type="range" min="0" max="100" step="5" value="${100 - f.min}" aria-label="How minor an event to include"><span>Everything</span></label><label><input type="checkbox" id="here" ${f.here ? 'checked' : ''}>Can be seen from here</label><label><input type="checkbox" id="mine" ${f.mine ? 'checked' : ''}>Following</label></div>
<p id="count" class="meta" role="status"></p><div id="results"><p class="empty">Working out your sky\u2026</p></div></div>`;
  const go = () => { limit = 60; search(); }; let t; $('listForm').onsubmit = ev => { ev.preventDefault(); go(); };
  $('q').oninput = () => { f.q = $('q').value.trim(); clearTimeout(t); t = setTimeout(go, 200); }; $('period').onchange = () => { f.period = $('period').value; go(); }; $('by').onchange = () => { f.by = $('by').value; limit = 60; draw(); };
  $('chips').onclick = ev => { const k = ev.target.dataset.kind; if (!k) return; f.kinds.has(k) ? f.kinds.delete(k) : f.kinds.add(k); ev.target.setAttribute('aria-pressed', f.kinds.has(k)); go(); };
  $('min').oninput = () => { f.min = 100 - $('min').value; limit = 60; draw(); }; $('here').onchange = () => { f.here = $('here').checked; limit = 60; draw(); }; $('mine').onchange = () => { f.mine = $('mine').checked; go(); };
}
async function search() {
  if (!texts) return; const me = ++turn, p = period(), days = PERIODS[p][1], q = plain(f.q).split(/\s+/).filter(Boolean), stem = w => w.length > 3 ? w.replace(/s$/, '') : w; $('period').value = p; found = []; done = false;
  let ids = world.events.filter(e => f.kinds.has(e.type) && (p === 'past' ? e.peak < now : e.peak > now - DAY && e.peak < now + days * DAY) && (!f.mine || follows(e.id)) && q.every(w => texts.get(e.id).includes(stem(w)))).map(e => e.id);
  if (p === 'past') ids.reverse(); draw();
  for (let i = 0; i < ids.length; i += 40) { const part = await ask('ids', ids.slice(i, i + 40)); if (me !== turn || !alive()) return; found.push(...part.filter(e => p === 'past' ? e.time < now : e.time > now - 2 * HOUR)); draw(); }
  done = true; draw();
}
export function draw() {
  if (!$('results') || !texts) return; const size = e => Math.max(e.wow, e.there?.wow ?? 0), p = period(), list = found.filter(e => size(e) >= floor() && (!f.here || e.here) && (e.here || e.there || f.min === 0) && (!f.mine || follows(e.id)));
  list.sort(f.by === 'soon' ? (a, b) => p === 'past' ? b.time - a.time : a.time - b.time : f.by === 'best' ? (a, b) => b.wow - a.wow || a.time - b.time : (a, b) => (b.gap ?? 0) - (a.gap ?? 0) || b.wow - a.wow);
  const hidden = found.length - list.length; $('count').textContent = `${list.length} ${list.length === 1 ? 'event' : 'events'}${done ? '' : ', still working'}${hidden ? `. ${hidden} left out by the filters` : ''}`;
  let html = '', month = ''; for (const e of list.slice(0, limit)) { const m = f.by === 'soon' ? fmt(e.time, p === 'year' || p === 'past' ? { month: 'long', year: 'numeric' } : { year: 'numeric' }) : ''; if (m !== month || !html) { html += `${html ? '</ul>' : ''}${m ? `<h2>${m}</h2>` : ''}<ul class="rows">`; month = m; } html += row({ e, away: !e.here && !!e.there }); }
  $('results').innerHTML = html ? `<div class="wide">${html}</ul></div>${list.length > limit ? '<button id="more">Show more</button>' : ''}` : done ? '<p class="empty">Nothing matches.</p>' : '<p class="empty">Working out your sky\u2026</p>'; if ($('more')) $('more').onclick = () => { limit += 60; draw(); };
  const s = new URLSearchParams(); if (f.q) s.set('q', f.q); if (f.period) s.set('period', f.period); if (f.by !== 'soon') s.set('by', f.by); if (f.min !== 30) s.set('min', f.min); if (f.here) s.set('here', 1); if (f.mine) s.set('mine', 1); if (Object.keys(KINDS).some(k => f.kinds.has(k) === settings.off.includes(k))) s.set('kinds', [...f.kinds]); history.replaceState(null, '', `${location.pathname}${s.size ? `?${s}` : ''}`);
}
