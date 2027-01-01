// Planets and moons: every world there is a map of, whatever is in the sky, and each of them up close with all the others below it.
import { $ } from './core.js';
// in their order from the Sun, and the moons of each in their order from it: the name, and how wide it is drawn on a page 1,300 wide. Larger ones are larger, though not to scale
const SYSTEM = [['Mercury', 58], ['Venus', 88], ['Earth', 92, [['Moon', 46]]], ['Mars', 72], ['Ceres', 40], ['Jupiter', 168, [['Io', 48], ['Europa', 44], ['Ganymede', 60], ['Callisto', 56]]],
  ['Saturn', 262, [['Mimas', 32], ['Enceladus', 34], ['Tethys', 40], ['Dione', 40], ['Rhea', 44], ['Titan', 60], ['Iapetus', 44]]], ['Uranus', 112], ['Neptune', 110, [['Triton', 46]]], ['Pluto', 50, [['Charon', 34]]]];
let near = null, turn = 0, pushed = false, first = null, from = 0;
const picture = (n, w) => `<img src="${FILES.worlds}/${n.toLowerCase()}.webp" alt="" style="--w:${w}" width="${w}" height="${Math.round(n === 'Saturn' ? w * .46 : w)}" decoding="async">`, item = ([n, w]) => `<a href="${address(n)}" data-world="${n}"><i>${picture(n, w)}</i>${n}</a>`, address = n => n ? `/planets?near=${n.toLowerCase()}` : '/planets';
export function enter(url) { first = url.get('near'); }
export function leave() { shut(); $('view').innerHTML = ''; }
export function wait() { if (!$('worlds')) build(); }
export async function load() { if (first) { const n = first; first = null; await open(n); } }
export function draw() {}
function build() {
  $('view').innerHTML = `<div class="worlds" id="worlds"><h1>Planets and moons</h1><div class="row"><b class="sun" aria-hidden="true"></b><ol>${SYSTEM.map(x => `<li>${item(x)}${x[2] ? `<ul aria-label="Moons of ${x[0]}" data-many="${Math.min(3, Math.ceil(x[2].length / 2))}">${x[2].map(m => `<li>${item(m)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ol></div><p id="note" role="status"></p></div><div class="skymap" id="worldBox" hidden></div>`;
  $('view').onclick = ev => { const a = ev.target.closest('[data-world]'); if (!a || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; ev.preventDefault(); open(a.dataset.world, true); };
}
// from the page one step in; from one world to another without a step more, so that back always leads to them all
async function open(name, step = false) {
  const me = ++turn; let m; try { m = await import('./closeup.js'); } catch { $('note').textContent = 'The close-up could not be loaded.'; return; } const world = m.bodyOf(name); if (me !== turn || !$('worlds') || !world) return; if (!m.canShow(world)) { $('note').textContent = 'This browser cannot show them in 3D.'; return; }
  const dark = near?.dark ?? false; if (near) { near.end(); if (step) history.replaceState(history.state, '', address(world)); } else { from = scrollY; if (step) { history.pushState({ y: 0 }, '', address(world)); pushed = true; } }
  $('worlds').hidden = true; $('worldBox').hidden = false; scrollTo(0, 0); near = new m.Closeup($('worldBox'), world, { t: Date.now(), dark, back: all, words: 'All planets and moons', below: strip(world) }); $('worldBox').querySelector('.family [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
}
// all the planets in their order, and next to the one that is shown, or whose moon is, its moons
function strip(world) {
  const one = (n, w) => `<a href="${address(n)}" data-world="${n}"${n === world ? ' aria-current="true"' : ''}>${picture(n, w)}${n}</a>`;
  return `<div class="family">${SYSTEM.map(([n, , moons]) => one(n, n === 'Saturn' ? 66 : 40) + (moons && (n === world || moons.some(m => m[0] === world)) ? `<span>${moons.map(m => one(m[0], 30)).join('')}</span>` : '')).join('')}</div>`;
}
function shut() { turn++; if (!near) return; near.end(); near = null; pushed = false; if (!$('worlds')) return; $('worldBox').hidden = true; $('worlds').hidden = false; scrollTo(0, from); }
function all() { if (pushed) history.back(); else { history.replaceState(history.state, '', address()); shut(); } }
export function moved(u) { if (!$('worlds') || u.pathname !== '/planets') return false; const n = u.searchParams.get('near'); n ? open(n) : shut(); return true; }
addEventListener('keydown', ev => { if (near && $('worldBox') && ev.key === 'Escape') all(); });
