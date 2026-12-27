// Everything in the record: search, filters and order. The worker finds the words in the record first, so only what matches has to
// be worked out, a part at a time. The place is one more filter; the words and the order are the same without it.
import { $, DAY, HOUR, settings, place, inPlace, follows, comets, comet, flown, ask, monthOf, row, esc } from './core.js';
import { KINDS, LIVE, plain } from './names.js';

let now, f;
const PERIODS = { month: ['Next 30 days', 30], year: ['Next 12 months', 366], five: ['Next 5 years', 1827], all: ['All upcoming', 1e5], past: ['Past', 0] }, ORDERS = { soon: ['Date', 'Earliest first', 'Latest first'], best: ['Interest', 'Least interesting first', 'Most interesting first'], rare: ['Rarity', 'Most common first', 'Rarest first'] }, LEVELS = [[70, 'Only the best'], [30, 'Good and better'], [0, 'Everything']];
const asked = url => ({ q: url.get('q') ?? '', kinds: new Set(url.has('kinds') ? url.get('kinds').split(',') : Object.keys(KINDS)), period: PERIODS[url.get('period')] ? url.get('period') : '', by: ORDERS[url.get('by')] ? url.get('by') : 'soon', up: { up: true, down: false }[url.get('order')] ?? null, min: LEVELS.find(([n]) => String(n) === url.get('min'))?.[0] ?? 30, here: url.get('here') === '1', mine: url.get('mine') === '1' });
let found = [], done = false, turn = 0, limit = 60, ready = false, alive = () => true;
export function enter(url) { now = Date.now(); f = asked(url); found = []; done = ready = false; limit = 60; turn++; }
const floor = () => (f.min / 100) ** 2 * .6, period = () => f.period || (f.q || f.mine ? 'all' : 'year');      // a search looks through all the years unless told otherwise

// the way a list goes until told otherwise: soonest first, the newest of the past first, and the best and rarest first
const rising = p => f.by === 'soon' && p !== 'past';
export function wait() { found = []; done = false; if ($('results')) $('results').innerHTML = '<p class="empty">Loading\u2026</p>'; else build(); const here = $('filters').querySelector('[name=here]').parentNode; here.hidden = !place; if (place) here.lastElementChild.innerHTML = `Visible ${inPlace()}`; }
export async function load(current) { alive = current; ready = true; await search(); }
function build() {
  const pick = (type, name, value, on, text) => `<label><input type="${type}" name="${name}" value="${value}" ${on ? 'checked' : ''}><span>${text}</span></label>`, part = (t, inner) => `<fieldset><legend>${t}</legend>${inner}</fieldset>`;
  $('view').innerHTML = `<div class="listing"><h1 class="hide">All events</h1><form id="listForm" role="search"><input id="q" type="search" value="${esc(f.q)}" placeholder="Search events" aria-label="Search events" autocomplete="off" spellcheck="false"><button type="button" id="filt" aria-expanded="false" aria-controls="filters">Filters</button><div class="sort"><label>Sort <select id="by">${Object.entries(ORDERS).map(([k, [t]]) => `<option value="${k}" ${k === f.by ? 'selected' : ''}>${t}</option>`).join('')}</select></label><button type="button" id="way"></button></div><p id="count" role="status"></p></form>
<div id="filters">${part('When', Object.entries(PERIODS).map(([k, [t]]) => pick('radio', 'period', k, false, t)).join(''))}${part('Kinds', Object.entries(KINDS).filter(([k]) => k === 'comet' || !LIVE.includes(k)).map(([k, t]) => pick('checkbox', 'kind', k, f.kinds.has(k), t)).join(''))}${part('Interest', LEVELS.map(([n, t]) => pick('radio', 'min', n, f.min === n, t)).join(''))}${part('Only show', `${pick('checkbox', 'here', 1, f.here, '')}${pick('checkbox', 'mine', 1, f.mine, 'Following')}`)}</div>
<div id="matches"><div id="results"><p class="empty">Loading\u2026</p></div></div></div>`;
  const go = () => { limit = 60; search(); }; let t; $('listForm').onsubmit = ev => { ev.preventDefault(); go(); };
  $('q').oninput = () => { f.q = $('q').value.trim(); clearTimeout(t); t = setTimeout(go, 200); }; $('by').onchange = () => { f.by = $('by').value; f.up = null; limit = 60; draw(); }; $('way').onclick = () => { f.up = !(f.up ?? rising(period())); limit = 60; draw(); };
  $('filt').onclick = () => $('filt').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
  $('filters').onchange = ({ target: i }) => {
    if (i.name === 'period') f.period = i.value; else if (i.name === 'kind') i.checked ? f.kinds.add(i.value) : f.kinds.delete(i.value); else if (i.name === 'mine') f.mine = i.checked;
    else { if (i.name === 'min') f.min = +i.value; else f.here = i.checked; limit = 60; return draw(); } go();
  };
}
async function search() {
  if (!ready) return; const me = ++turn, p = period(), days = PERIODS[p][1], q = plain(f.q).split(/\s+/).filter(Boolean), stem = w => w.length > 3 ? w.replace(/s$/, '') : w; $('filters').querySelector(`[name=period][value=${p}]`).checked = true; found = []; done = false;
  draw(); let ids = (await ask('find', p === 'past' ? 0 : now - DAY, p === 'past' ? now : now + days * DAY, [...f.kinds], q.map(stem))).filter(id => !f.mine || follows(id)); if (me !== turn || !alive()) return;
  if (p === 'past') ids.reverse(); draw();
  for (let i = 0; i < ids.length; i += 40) { const part = await ask('ids', ids.slice(i, i + 40)); if (me !== turn || !alive()) return; found.push(...part.filter(e => p === 'past' ? e.time < now : Math.max(e.time, e.peak) > now - 2 * HOUR)); draw(); }
  // comets are not in the record: they come from the day's list
  if (f.kinds.has('comet') && p !== 'past' && !f.mine) { await flown; if (me !== turn || !alive()) return; found.push(...(comets?.list ?? []).map(c => comet(c)).filter(e => e.time < now + days * DAY && e.time > now - DAY && q.map(stem).every(w => plain(`${e.title} ${e.code} comets`).includes(w)))); }
  done = true; draw();
}
export function draw() {
  if (!$('results') || !ready) return; const p = period(), list = found.filter(e => e.w.wow >= floor() && (!place || !f.here || e.here) && (!f.mine || follows(e.id)));
  const up = f.up ?? rising(p), way = up ? 1 : -1, by = { soon: e => e.time, best: e => e.w.wow, rare: e => e.w.gap }[f.by]; list.sort((a, b) => way * (by(a) - by(b)) || b.w.wow - a.w.wow || a.time - b.time);
  $('way').textContent = up ? '\u2191' : '\u2193'; $('way').title = ORDERS[f.by][up ? 1 : 2]; $('way').setAttribute('aria-label', `${$('way').title}. Press to turn around`);
  $('count').textContent = `${list.length} ${list.length === 1 ? 'event' : 'events'}${done ? '' : ', still working'}`;
  let html = '', month = ''; for (const e of list.slice(0, limit)) { const m = f.by === 'soon' ? monthOf(e, p === 'month' || p === 'year' || p === 'past' ? { month: 'long', year: 'numeric' } : { year: 'numeric' }) : ''; if (m !== month || !html) { html += `${html ? '</ul>' : ''}${m ? `<h2>${m}</h2>` : ''}<ul class="rows">`; month = m; } html += row(e, { say: true }); }
  $('results').innerHTML = html ? `<div class="wide">${html}</ul></div>${list.length > limit ? '<button id="more">Show more</button>' : ''}` : done ? '<p class="empty">Nothing matches.</p>' : '<p class="empty">Loading\u2026</p>'; if ($('more')) $('more').onclick = () => { limit += 60; draw(); };
  const s = new URLSearchParams(); if (f.q) s.set('q', f.q); if (f.period) s.set('period', f.period); if (f.by !== 'soon') s.set('by', f.by); if (f.up !== null && f.up !== rising(p)) s.set('order', f.up ? 'up' : 'down'); if (f.min !== 30) s.set('min', f.min); if (f.here) s.set('here', 1); if (f.mine) s.set('mine', 1); if (Object.keys(KINDS).some(k => !f.kinds.has(k))) s.set('kinds', [...f.kinds]); history.replaceState(history.state, '', `${location.pathname}${s.size ? `?${s}` : ''}`);
}
