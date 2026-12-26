// The page of one event. tools/build.mjs writes it into every event's file with the words that are the same for everyone, so they are there before any
// code runs; event.js writes it again with the picture, the follow button and what is particular to the visitor's place.
import { title, story, gear, warn } from './names.js';

const list = facts => `<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
export const PEAK = { solar: 'Greatest moment', lunar: 'Greatest moment', meteor: 'Peak', moon: 'Exactly full', pair: 'Closest', planet: 'At its best', aurora: 'Strongest' };
// on: the date; peak: the moment, with its time zone; the rest is added on the page
export function sheet(e, { on, peak, soon = '\u00a0', pic = '', cap = '\u00a0', acts = '', after = '' }) {
  return `<article class="event"><div class="pic">${pic}</div><p class="cap">${cap}</p>
<div class="head"><div><p class="kick">${soon}</p><h1>${title(e)}</h1><p class="when">${on}</p></div><div class="acts">${acts}</div></div>
<p class="lede">${story(e)}</p>${warn(e) ? `<p class="warn">${warn(e)}</p>` : ''}
${list([[PEAK[e.type], peak], ['What you need', gear(e)], ...(e.w?.lands?.length ? [['The path crosses', e.w.lands.join(', ')]] : [])])}${after}</article>`;
}
export { list };
