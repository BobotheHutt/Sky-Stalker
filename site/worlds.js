// Planets and moons: every world there is a map of, whatever is in the sky, and each of them up close with the rest of its family below it.
import { $ } from './core.js';
const FAMILIES = [['Close to the Sun', ['Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Ceres']], ['Jupiter and its moons', ['Jupiter', 'Io', 'Europa', 'Ganymede', 'Callisto']], ['Saturn and its moons', ['Saturn', 'Titan', 'Rhea', 'Iapetus', 'Dione', 'Tethys', 'Enceladus', 'Mimas']], ['Far from the Sun', ['Uranus', 'Neptune', 'Triton', 'Pluto', 'Charon']]];
// how wide each is drawn: larger ones larger, though not to scale
const WIDE = { Jupiter: 176, Saturn: 300, Uranus: 130, Neptune: 130, Earth: 126, Venus: 122, Mars: 104, Mercury: 92, Moon: 86, Ceres: 66, Io: 88, Europa: 82, Ganymede: 104, Callisto: 100, Titan: 104, Rhea: 80, Iapetus: 78, Dione: 74, Tethys: 74, Enceladus: 64, Mimas: 60, Triton: 86, Pluto: 84, Charon: 64 };
let near = null, turn = 0, pushed = false, first = null, from = 0;
const picture = (n, w) => `<img src="${FILES.worlds}/${n.toLowerCase()}.webp" alt="" width="${w}" height="${Math.round(n === 'Saturn' ? w * .46 : w)}" decoding="async">`, address = n => n ? `/planets?near=${n.toLowerCase()}` : '/planets';
export function enter(url) { first = url.get('near'); }
export function leave() { shut(); $('view').innerHTML = ''; }
export function wait() { if (!$('worlds')) build(); }
export async function load() { if (first) { const n = first; first = null; await open(n); } }
export function draw() {}
function build() {
  $('view').innerHTML = `<div class="worlds" id="worlds"><h1>Planets and moons</h1>${FAMILIES.map(([t, l]) => `<section><h2>${t}</h2><ul>${l.map(n => `<li><a href="${address(n)}" data-world="${n}">${picture(n, WIDE[n])}${n}</a></li>`).join('')}</ul></section>`).join('')}<p id="note" role="status"></p></div><div class="skymap" id="worldBox" hidden></div>`;
  $('view').onclick = ev => { const a = ev.target.closest('[data-world]'); if (!a || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; ev.preventDefault(); open(a.dataset.world, true); };
}
// from the page one step in; from one world to another of the family without a step more, so that back always leads to them all
async function open(name, step = false) {
  const me = ++turn; let m; try { m = await import('./closeup.js'); } catch { $('note').textContent = 'The close-up could not be loaded.'; return; } const world = m.bodyOf(name); if (me !== turn || !$('worlds') || !world) return; if (!m.canShow(world)) { $('note').textContent = 'This browser cannot show them in 3D.'; return; }
  const dark = near?.dark ?? false; if (near) { near.end(); if (step) history.replaceState(history.state, '', address(world)); } else { from = scrollY; if (step) { history.pushState({ y: 0 }, '', address(world)); pushed = true; } } const family = FAMILIES.find(([, l]) => l.includes(world))[1];
  $('worlds').hidden = true; $('worldBox').hidden = false; scrollTo(0, 0); near = new m.Closeup($('worldBox'), world, { t: Date.now(), dark, back: all, words: 'All planets and moons', below: `<div class="family">${family.map(n => `<a href="${address(n)}" data-world="${n}"${n === world ? ' aria-current="true"' : ''}>${picture(n, n === 'Saturn' ? 92 : 44)}${n === 'Moon' ? 'The Moon' : n}</a>`).join('')}</div>` }); $('worldBox').querySelector('.family [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
}
function shut() { turn++; if (!near) return; near.end(); near = null; pushed = false; if (!$('worlds')) return; $('worldBox').hidden = true; $('worlds').hidden = false; scrollTo(0, from); }
function all() { if (pushed) history.back(); else { history.replaceState(history.state, '', address()); shut(); } }
export function moved(u) { if (!$('worlds') || u.pathname !== '/planets') return false; const n = u.searchParams.get('near'); n ? open(n) : shut(); return true; }
addEventListener('keydown', ev => { if (near && $('worldBox') && ev.key === 'Escape') all(); });
