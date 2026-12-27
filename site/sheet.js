// The page of one event: what it is, what it is like at the visitor's place, a few facts, and the numbers. tools/build.mjs writes it into every event's
// file with the words that are the same for everyone, so they are there before any code runs; event.js writes it again with the picture and the place.
import { title, story, gear, warn, isBig } from './names.js';
import { facts } from './facts.js';

const numbers = l => `<dl class="facts">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const PEAK = { solar: 'Greatest moment', lunar: 'Greatest moment', meteor: 'Peak', moon: 'Exactly full', pair: 'Closest', planet: 'At its best', asteroid: 'Closest to Earth', aurora: 'Strongest', station: 'Starts', launch: 'Liftoff', comet: 'Best around', season: 'Exact moment' };
// where on Earth it is best, in a sentence
const where = e => ({
  solar: () => e.path ? `Only people inside the path get the full show${e.w.lands.length ? `. It crosses ${e.w.lands.join(', ')}` : ', and it stays over the ocean'}. Around the path the Sun is partly covered.` : 'The Sun is only partly covered, and only in some places.',
  lunar: () => 'Anywhere the Moon is up while it happens. It looks the same everywhere.', meteor: () => `Best ${Math.abs(e.w.at[0]) < 12 ? 'near the equator' : e.w.at[0] > 0 ? 'in the northern half of the world' : 'in the southern half of the world'}.`,
  comet: () => 'It depends on the comet, and changes from week to week.',
  asteroid: () => 'Europe, Africa and much of Asia, where it is dark while it goes by. In the Americas it is daytime then, and it is too faint by nightfall.',
  aurora: () => 'Near the Arctic and Antarctic, and farther from them the stronger the storm.', station: () => 'It passes over most of the world. Only the far north and far south miss it.', launch: () => 'Within a few hundred miles of the launch site, and best just before sunrise or just after sunset.' })[e.type]?.() ?? 'Most of the world can see it.';
export function sheet(e, { on, peak, soon = '\u00a0', pic = '', cap = '\u00a0', acts = '', local = '', after = '', more = [], metric = false }) {
  const know = facts({ ...e, big: e.type === 'moon' && isBig(e) }, metric);
  return `<article class="event"><div class="pic">${pic}</div><p class="cap">${cap}</p>
<div class="head"><div><p class="kick">${soon}</p><h1>${title(e)}</h1><p class="when">${on}</p></div><div class="acts">${acts}</div></div>
<p class="lede">${story(e)}</p>${warn(e) ? `<p class="warn">${warn(e)}</p>` : ''}
${local || e.type === 'season' ? local : `<section><h2>What you need</h2><p>${gear(e)}.</p></section>`}
<section><h2>Good to know</h2><ul class="know">${know.list.map(([t, x]) => `<li><b>${t}</b>${x}</li>`).join('')}</ul><p class="meta">From <a href="${know.from}" target="_blank" rel="noopener">${know.by}</a></p></section>
<section><h2>The numbers</h2>${numbers([[PEAK[e.type], peak], ...more])}</section>
${e.type === 'season' ? '' : `<section><h2>Where on Earth it is best</h2><p>${where(e)}${['station', 'launch', 'comet'].includes(e.type) ? '' : ` <a href="/earth?event=${e.id}">See it on the globe</a>`}</p></section>`}${after}</article>`;
}
