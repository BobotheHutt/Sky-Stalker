// What an event is called and what it is, from the world's record alone. The page, the search, the page addresses and the
// place calculations all take their words from here.
import { count } from './rank.js';

export const KINDS = { solar: 'Solar eclipses', lunar: 'Lunar eclipses', meteor: 'Meteor showers', planet: 'Planets', pair: 'Close pairs', asteroid: 'Asteroids', comet: 'Comets', moon: 'Full moons', season: 'Seasons', aurora: 'Aurora', station: 'Space station', launch: 'Rocket launches' };
// the kinds that are news of the coming days and not in the record of events
export const LIVE = ['aurora', 'station', 'launch', 'comet'];
const the = b => b === 'Moon' ? 'the Moon' : b, cap = s => s[0].toUpperCase() + s.slice(1), side = e => e.side === 'evening' ? 'after sunset' : 'before sunrise';
const NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Corn', 'Hunter\u2019s', 'Beaver', 'Cold'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// the id a new event gets, from what it is and the day of its peak. It is its page's address, so it stays as it is in the record for good, also
// when the date is corrected later (tools/build-events.mjs)
export const idOf = e => `${{ solar: 'solar-eclipse', lunar: 'lunar-eclipse', moon: 'full-moon', season: `${['march-equinox', 'june-solstice', 'september-equinox', 'december-solstice'][e.turn]}`, planet: e.body, pair: `${e.x}-${e.y}`, asteroid: `asteroid-${e.name}`, meteor: `${e.name}s` }[e.type]}-${new Date(e.peak).toISOString().slice(0, 10)}`.toLowerCase().replace(/ /g, '-');
export const yearOf = id => +id.match(/-(\d{4})-\d\d-\d\d$/)?.[1];
export const nearness = e => 384400 / e.km - 1;               // how much wider than average a full moon looks
export const isBig = e => nearness(e) > .06;
// the season that begins, turn 0 to 3 from March to December. South of the equator it is the opposite one (south: true there, false in the north, and
// not set when no place is known, and then the words name the half of the world)
const SEASON = ['spring', 'summer', 'fall', 'winter'], seasonOf = e => SEASON[(e.turn + (e.south ? 2 : 0)) % 4];
export const title = e => ({
  solar: () => `${{ total: 'Total', annular: 'Annular' }[e.kind] ?? 'Partial'} solar eclipse`, lunar: () => `${cap(e.kind)} lunar eclipse`, meteor: () => `${e.name} meteor shower`,
  season: () => `First day of ${seasonOf(e)}${e.south === undefined ? ' in the north' : ''}`,
  planet: () => `${e.body} at its best${e.side ? ` ${side(e)}` : ''}`, pair: () => `${cap(the(e.x))} next to ${e.y}`, moon: () => e.blue ? 'Blue Moon' : isBig(e) ? 'Supermoon' : 'Full Moon', asteroid: () => `Asteroid ${e.name} flies past Earth`, aurora: () => 'Aurora', station: () => 'Space station flyover', launch: () => 'Rocket launch', comet: () => e.name ? `Comet ${e.name}` : 'Comets',
})[e.type]();
export const what = (e, month = new Date(e.peak).getUTCMonth()) => ({
  solar: () => e.kind === 'total' ? 'The Moon covers the Sun completely along a narrow path across the Earth.' : e.kind === 'annular' ? 'The Moon leaves a bright ring of Sun showing along a narrow path across the Earth.' : 'The Moon covers part of the Sun.',
  lunar: () => e.kind === 'total' ? `The Moon passes through Earth\u2019s shadow and stays red for ${Math.round(e.half[2] * 2)} minutes.` : e.kind === 'partial' ? `Earth\u2019s shadow covers up to ${Math.max(1, Math.round(e.cover * 100))}% of the Moon.` : 'The full Moon dims a little. It is easy to miss.',
  meteor: () => 'Shooting stars can appear anywhere in the sky.',
  planet: () => e.side ? `${e.body} is at its farthest from the Sun in the sky, so it stays up longest ${side(e)}.` : `Earth passes between ${e.body} and the Sun, so ${e.body} is close, bright and up all night.`,
  pair: () => e.x === 'Moon' ? `The bright light near the Moon is ${e.y}.` : 'They only look close. In space they are millions of miles apart.',
  moon: () => e.blue ? 'An extra full moon in the season. It is not really blue.' : isBig(e) ? 'A full moon while the Moon is closest to Earth, so it looks a little bigger.' : `The full moon of ${MONTHS[month]}, called the ${NAMES[month]} Moon in North American tradition.`,
  season: () => e.south === undefined ? `${say(e)} It is the first day of ${SEASON[(e.turn + 2) % 4]} in the south.` : `${say(e)} After this, ${{ spring: 'the days are longer than the nights', summer: 'the days get shorter', fall: 'the nights are longer than the days', winter: 'the days get longer again' }[seasonOf(e)]}.`,
  asteroid: () => 'It will miss us, but it comes closer than many satellites.',
  aurora: () => 'The northern and southern lights. Storms from the Sun bring them farther from the poles.',
  station: () => 'The International Space Station goes around the Earth about every 90 minutes, with a crew on board.',
  comet: () => 'A comet is a ball of ice and dust that lights up as it nears the Sun. Nobody can be sure how bright one will get.',
  launch: () => 'From far away it looks like a bright light climbing the sky. Near sunrise or sunset its trail can glow.',
})[e.type]();
// the one line that lists and cards give an event, the same for everyone. What is true at one place is never in here
const and = l => l.length < 2 ? l.join('') : l.length === 2 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
export const across = e => { const l = e.w?.lands ?? []; return !l.length ? 'over the ocean' : l.length < 6 ? `across parts of ${and(l)}` : `across parts of ${l.length} countries, from ${l[0]} to ${l.at(-1)}`; };
export const say = e => ({
  solar: () => e.kind === 'total' ? `The Moon completely covers the Sun along a narrow path ${across(e)}.` : e.kind === 'annular' ? `A ring of Sun shows around the Moon along a narrow path ${across(e)}.` : 'The Moon covers part of the Sun.',
  season: () => e.turn % 2 === 0 ? 'Day and night are about the same length.' : e.south === undefined ? `The ${e.turn === 1 ? 'longest' : 'shortest'} day of the year in the north, and the ${e.turn === 1 ? 'shortest' : 'longest'} in the south.` : `The ${seasonOf(e) === 'summer' ? 'longest' : 'shortest'} day of the year.`,
  lunar: () => what(e), meteor: () => `Up to ${count(e.w.rate)} an hour, away from city lights.`,
  planet: () => ({ Mercury: 'It stays low, so find a spot with nothing in the way.', Venus: 'It outshines every star and planet. The weeks on either side are nearly as good.', Mars: 'A steady orange light. Mars comes around like this only about every 26 months.', Jupiter: 'It is brighter than any star. The weeks on either side are nearly as good.', Saturn: 'A steady yellow light. The weeks on either side are nearly as good.' })[e.body],
  pair: () => e.x === 'Moon' ? what(e) : `Two planets, ${e.sep < .35 ? 'almost touching' : e.sep < 1.1 ? 'very close together' : 'close together'}.`, moon: () => what(e), asteroid: () => 'It looks like a star slowly crossing the sky.', aurora: () => e.why, station: () => 'A bright, steady light that crosses the sky in a few minutes.', launch: () => e.why ?? '', comet: () => e.why ?? '',
})[e.type]();
// what an event cannot be seen without, beyond your eyes
export const needs = e => e.type === 'solar' ? 'Certified eclipse glasses' : e.type === 'comet' && e.kind === 'binoculars' || e.how === 'binoculars' ? 'Binoculars' : '';
export const gear = e => needs(e) || (({ meteor: 'Your eyes, and 30 minutes to get used to the dark', aurora: 'Your eyes, and a dark sky' })[e.type] ?? ({ Jupiter: 'Your eyes. Binoculars show up to four of its moons', Saturn: 'Your eyes. A small telescope shows the rings' })[e.type === 'planet' ? e.body : ''] ?? 'Just your eyes');
export const warn = e => e.type === 'solar' ? 'Never look at the Sun without certified eclipse glasses.' : '';
// a storm by its strength, in the names NOAA gives them
export const stormSay = kp => kp < 4 ? 'Quiet. The lights stay in the far north and far south.' : kp < 5 ? 'A little stronger than usual, but still best in the far north and far south.' : `A ${kp < 6 ? 'minor' : kp < 7 ? 'moderate' : kp < 8 ? 'strong' : 'severe'} storm. The lights could be seen ${kp < 6 ? 'a little farther' : kp < 7 ? 'farther' : 'much farther'} from the poles than usual.`;
// all an event page says to everyone, longer than the one line
export const story = e => [...new Set([what(e), ['lunar', 'moon', 'season'].includes(e.type) ? '' : say(e), e.type === 'solar' && e.secs ? `At the middle of the path it lasts ${e.secs >= 60 ? `about ${Math.round(e.secs / 60)} ${Math.round(e.secs / 60) === 1 ? 'minute' : 'minutes'}` : `${e.secs} seconds`}.` : ''])].filter(Boolean).slice(e.type === 'solar' && e.path ? 1 : 0).join(' ');
// the words a search looks through: name, kind, date and, for eclipses, where the path is
export const words = (e, country) => { const d = new Date(e.peak); return [title(e), KINDS[e.type], MONTHS[d.getUTCMonth()], d.getUTCFullYear(), e.kind === 'annular' ? 'ring of fire' : '', e.type === 'meteor' ? 'shooting stars' : '', e.type === 'pair' ? 'conjunction' : '', e.type === 'season' ? `${e.turn % 2 ? 'solstice' : 'equinox'} ${seasonOf(e) === 'fall' ? 'autumn' : ''}` : '', e.type === 'planet' && !e.side ? 'opposition' : '', e.near ? `${e.near[0]} ${country(e.near[1])}` : '', ...(e.w?.lands ?? [])].join(' ').toLowerCase(); };
// letters as they are typed without a special keyboard: accents dropped, and the letters that are not an accent on another one spelled out
const SPELL = { '\u00f8': 'o', '\u0142': 'l', '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe', '\u0111': 'd', '\u00f0': 'd', '\u00fe': 'th', '\u0131': 'i', '\u0127': 'h', '\u0259': 'a' };
export const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u00f8\u0142\u00df\u00e6\u0153\u0111\u00f0\u00fe\u0131\u0127\u0259]/g, c => SPELL[c]);
export const bare = s => plain(s).replace(/[^a-z0-9]/g, '');
