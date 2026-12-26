// What an event is called and what it is, from the world's record alone. The page, the search, the page addresses and the
// place calculations all take their words from here.
export const KINDS = { solar: 'Solar eclipses', lunar: 'Lunar eclipses', meteor: 'Meteor showers', planet: 'Planets at their best', pair: 'Close pairs', moon: 'Full moons', aurora: 'Aurora' };
const the = b => b === 'Moon' ? 'the Moon' : b, cap = s => s[0].toUpperCase() + s.slice(1), side = e => e.side === 'evening' ? 'after sunset' : 'before sunrise';
const NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Corn', 'Hunter\u2019s', 'Beaver', 'Cold'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// an event's id, and so its page's address, follows from what it is and the day of its peak
export const idOf = e => `${{ solar: 'solar-eclipse', lunar: 'lunar-eclipse', moon: 'full-moon', planet: e.body, pair: `${e.x}-${e.y}`, meteor: `${e.name}s` }[e.type]}-${new Date(e.peak).toISOString().slice(0, 10)}`.toLowerCase().replace(/ /g, '-');
export const yearOf = id => +id.match(/-(\d{4})-\d\d-\d\d$/)?.[1];
export const nearness = e => 384400 / e.km - 1;               // how much wider than average a full moon looks
export const isBig = e => nearness(e) > .06;
export const title = e => ({
  solar: () => `${{ total: 'Total', annular: 'Annular' }[e.kind] ?? 'Partial'} solar eclipse`, lunar: () => `${cap(e.kind)} lunar eclipse`, meteor: () => `${e.name} meteor shower`,
  planet: () => `${e.body} at its best${e.side ? ` ${side(e)}` : ''}`, pair: () => `${cap(the(e.x))} next to ${e.y}`, moon: () => e.blue ? 'Blue Moon' : isBig(e) ? 'Supermoon' : 'Full Moon', aurora: () => 'Aurora',
})[e.type]();
export const what = (e, month = new Date(e.peak).getUTCMonth()) => ({
  solar: () => e.kind === 'total' ? 'The Moon covers the Sun completely along a narrow path across the Earth.' : e.kind === 'annular' ? 'The Moon leaves a bright ring of Sun showing along a narrow path across the Earth.' : 'The Moon covers part of the Sun.',
  lunar: () => e.kind === 'total' ? `The Moon passes through Earth\u2019s shadow and stays red for ${Math.round(e.half[2] * 2)} minutes.` : e.kind === 'partial' ? `Earth\u2019s shadow covers up to ${Math.max(1, Math.round(e.cover * 100))}% of the Moon.` : 'The Moon crosses the faint outer edge of Earth\u2019s shadow and dims slightly.',
  meteor: () => 'Meteors can appear anywhere in the sky, and trace back to one point.',
  planet: () => e.side ? `${e.body} is at its farthest from the Sun in the sky, so it stays up longest ${side(e)}.` : `Earth passes between ${e.body} and the Sun, so ${e.body} is close, bright and up all night.`,
  pair: () => e.x === 'Moon' ? `The bright light near the Moon is ${e.y}.` : 'Two planets line up as seen from Earth, although they are millions of miles apart.',
  moon: () => e.blue ? 'The third full moon of a season that has four. It is a matter of the calendar, not of color.' : isBig(e) ? 'A full moon that falls while the Moon is near its closest to Earth.' : `The full moon of ${MONTHS[month]}, called the ${NAMES[month]} Moon in North American tradition.`,
  aurora: () => 'Storms from the Sun make the aurora reach farther from the poles.',
})[e.type]();
// the words a search looks through: name, kind, date and, for eclipses, where the middle of the path is
export const words = (e, country) => { const d = new Date(e.peak); return [title(e), KINDS[e.type], MONTHS[d.getUTCMonth()], d.getUTCFullYear(), e.kind === 'annular' ? 'ring of fire' : '', e.type === 'meteor' ? 'shooting stars' : '', e.type === 'pair' ? 'conjunction' : '', e.type === 'planet' && !e.side ? 'opposition' : '', e.near ? `${e.near[0]} ${country(e.near[1])}` : ''].join(' ').toLowerCase(); };
// letters as they are typed without a special keyboard: accents dropped, and the letters that are not an accent on another one spelled out
const SPELL = { '\u00f8': 'o', '\u0142': 'l', '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe', '\u0111': 'd', '\u00f0': 'd', '\u00fe': 'th', '\u0131': 'i', '\u0127': 'h', '\u0259': 'a' };
export const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u00f8\u0142\u00df\u00e6\u0153\u0111\u00f0\u00fe\u0131\u0127\u0259]/g, c => SPELL[c]);
export const bare = s => plain(s).replace(/[^a-z0-9]/g, '');
