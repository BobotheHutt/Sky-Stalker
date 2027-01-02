// The page of a planet or a moon: one for each, with one address (/planets?near=saturn), whether one comes to it from Sky view or from Planets and moons (owner, 2027-01-02).
// Only three things come from where one was: the way back, the time, and whether the dark side is shown, which is on from the sky and off from the list, and stays as it is set
// from one world to the next. Nothing on it is about tonight or about the visitor's place; that is Sky view's.
import { $, tabOf } from './core.js';
// in their order from the Sun, and the moons of each in their order from it: the name, and how wide it is drawn on a page 1,300 wide. Larger ones are larger, though not to scale
export const SYSTEM = [['Sun', 330], ['Mercury', 58], ['Venus', 88], ['Earth', 92, [['Moon', 46]]], ['Mars', 72], ['Ceres', 40], ['Jupiter', 168, [['Io', 48], ['Europa', 44], ['Ganymede', 60], ['Callisto', 56]]],
  ['Saturn', 262, [['Mimas', 32], ['Enceladus', 34], ['Tethys', 40], ['Dione', 40], ['Rhea', 44], ['Titan', 60], ['Iapetus', 44]]], ['Uranus', 112], ['Neptune', 110, [['Triton', 46]]], ['Pluto', 50, [['Charon', 34]]]];
export const picture = (n, w) => `<img src="${FILES.worlds}/${n.toLowerCase()}.webp" alt="" style="--w:${w}" width="${w}" height="${Math.round(n === 'Saturn' ? w * .46 : w)}" decoding="async">`, address = n => n ? `/planets?near=${n.toLowerCase()}` : '/planets';
// all the planets in their order, and next to the one that is shown, or whose moon is, its moons
function strip(world) {
  const one = (n, w) => `<a href="${address(n)}" data-world="${n}"${n === world ? ' aria-current="true"' : ''}>${picture(n, w)}${n}</a>`;
  return `<div class="family">${SYSTEM.map(([n, , moons]) => one(n, n === 'Saturn' ? 66 : 40) + (moons && (n === world || moons.some(m => m[0] === world)) ? `<span>${moons.map(m => one(m[0], 30)).join('')}</span>` : '')).join('')}</div>`;
}
// in a box of a view that stays as it is behind it. open: called when it is there, before it is shown; shut: when it is put away. words: the way back
export class Planet {
  // home: the address that the way back leads to
  constructor({ box, words, dark, time, open, shut, home }) { Object.assign(this, { box, words, first: dark, time, open, shut, home, turn: 0, near: null, pushed: false }); }
  // step: by a click. The first is a step in the browser's history, and from one world to another none more, so that back always leads to where one came from
  async show(name, step = false) {
    const me = ++this.turn; let m; try { m = await import('./closeup.js'); } catch { $('note').textContent = 'The close-up could not be loaded.'; return; } const world = m.bodyOf(name), box = this.box(); if (me !== this.turn || !box || !world) return; if (!m.canShow(world)) { $('note').textContent = 'This browser cannot show them in 3D.'; return; }
    const was = this.near, t = was?.t ?? this.time(), dark = was?.dark ?? this.first; if (was) { was.end(); if (step) history.replaceState(history.state, '', address(world)); } else if (step) { history.pushState({ y: 0 }, '', address(world)); this.pushed = true; }
    if (!was) this.open(); this.near = new m.Closeup(box, world, { t, dark, back: () => this.back(), words: this.words, below: strip(world) }); tabOf('worlds'); box.querySelector('.family [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  away() { this.turn++; if (!this.near) return; this.near.end(); this.near = null; this.pushed = false; this.shut(); }
  back() { if (this.pushed) history.back(); else { history.replaceState(history.state, '', this.home()); this.away(); } }
  // a click on a world, in the strip or elsewhere in the view; one that asks for a new tab is left to the browser
  click(ev) { const a = ev.target.closest('a[data-world]'); if (!a || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; ev.preventDefault(); this.show(a.dataset.world, true); }
}
