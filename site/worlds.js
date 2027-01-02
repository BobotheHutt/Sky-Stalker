// Planets and moons: every world there is a map of, whatever is in the sky, and each of them up close with all the others below it.
import { $ } from './core.js';
import { Planet, SYSTEM, address, picture } from './planet.js';
let at = 0, first = null, from = 0;
const item = ([n, w]) => `<a href="${address(n)}" data-world="${n}"><i>${picture(n, w)}</i>${n}</a>`, row = () => $('worlds').querySelector('.row');
const planet = new Planet({ box: () => $('worldBox'), words: 'All planets and moons', dark: false, time: () => Date.now(), open() { from = scrollY; at = row().scrollLeft; $('worlds').hidden = true; $('worldBox').hidden = false; scrollTo(0, 0); }, shut() { if (!$('worlds')) return; $('worldBox').hidden = true; $('worlds').hidden = false; row().scrollLeft = at; scrollTo(0, from); }, home: () => address() });
export function enter(url) { first = url.get('near'); }
export function leave() { planet.away(); $('view').innerHTML = ''; }
export function wait() { if (!$('worlds')) build(); }
export async function load() { if (first) { const n = first; first = null; await planet.show(n); } }
export function draw() {}
function build() {
  $('view').innerHTML = `<div class="worlds" id="worlds"><h1>Planets and moons</h1><div class="row" tabindex="0" aria-label="The planets, from the Sun outward"><ol>${SYSTEM.map(x => `<li>${item(x)}${x[2] ? `<ul aria-label="Moons of ${x[0]}" data-many="${Math.min(3, Math.ceil(x[2].length / 2))}">${x[2].map(m => `<li>${item(m)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ol></div><button class="go" id="goLeft" aria-label="Toward the Sun" hidden>\u2039</button><button class="go" id="goRight" aria-label="Away from the Sun" hidden>\u203a</button><p id="note" role="status"></p></div><div class="skymap" id="worldBox" hidden></div>`;
  slide();
  $('view').onclick = ev => planet.click(ev);
}
// the row goes sideways: by the wheel, by dragging it, by its two buttons, and by a finger
function slide() {
  const row = $('worlds').querySelector('.row'), ends = () => { $('goLeft').hidden = row.scrollLeft < 8; $('goRight').hidden = row.scrollLeft > row.scrollWidth - row.clientWidth - 8; }, go = k => row.scrollBy({ left: k * row.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('goLeft').onclick = () => go(-1); $('goRight').onclick = () => go(1); row.onscroll = ends; new ResizeObserver(ends).observe(row); let from = null, moved = false;
  row.addEventListener('wheel', ev => { const k = ev.deltaY * (ev.deltaMode ? 30 : 1); if (ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY) || row.scrollWidth <= row.clientWidth + 2 || (k < 0 ? row.scrollLeft < 1 : row.scrollLeft >= row.scrollWidth - row.clientWidth - 1)) return; ev.preventDefault(); row.scrollLeft += k; }, { passive: false });
  row.onpointerdown = ev => { moved = false; from = ev.pointerType === 'mouse' && !ev.button ? [ev.clientX, row.scrollLeft] : null; }; row.onpointermove = ev => { if (!from) return; if (!(ev.buttons & 1)) { from = null; return; } if (Math.abs(ev.clientX - from[0]) > 5) moved = true; if (moved) row.scrollLeft = from[1] - (ev.clientX - from[0]); }; row.ondragstart = ev => ev.preventDefault();
  row.addEventListener('click', ev => { if (moved) { ev.preventDefault(); ev.stopPropagation(); moved = false; } }, true);
}
export function moved(u) { if (!$('worlds') || u.pathname !== '/planets') return false; const n = u.searchParams.get('near'); planet.pushed = false; n ? planet.show(n) : planet.away(); return true; }
addEventListener('keydown', ev => { if (planet.near && $('worldBox') && ev.key === 'Escape') planet.back(); });
