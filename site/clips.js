// The clip of a story on the front page: two or three short sentences that make one want to see the event. The same for everyone, so nothing here is
// about the visitor's place. What it tells comes from the record and from the facts in facts.js, which were read at NASA; nothing is from memory
import { count } from './rank.js';
import { across, isBig, say, what } from './names.js';

const up = e => `Up to ${count(e.w.rate).replace('meteor', 'shooting star')} an hour`;
const METEOR = {
  Quadrantid: e => `${up(e)}, but it is a short show. Most showers are good for about two days. This one peaks for only a few hours.`,
  Lyrid: e => `People have watched this one for 2,700 years. ${up(e)}, all of them crumbs from a comet.`,
  'Eta Aquariid': e => `Crumbs from Halley\u2019s Comet. The comet itself will not be back until 2061. ${up(e)}.`,
  Perseid: e => `Known for its fireballs. ${up(e)}, all of them crumbs from a comet that takes 133 years to go around the Sun.`,
  Orionid: (e, km) => `Crumbs from Halley\u2019s Comet, hitting the air at ${km ? '66 kilometers' : '41 miles'} a second. Some leave a trail that glows for seconds, or even minutes. ${up(e)}.`,
  Leonid: e => `In 1966 it rained thousands of stars a minute. Most years it is a small shower. This time it is up to ${count(e.w.rate)} an hour.`,
  Geminid: (e, km) => `One of the best showers of the year, and often yellow. ${up(e)}, all of them crumbs from an asteroid about ${km ? '5 kilometers' : '3 miles'} wide.`,
};
const PLANET = {
  Mercury: () => 'The fastest planet, all the way around the Sun in 88 days. It stays low, so find a spot with nothing in the way.', Venus: () => 'It outshines every star, and it is hot enough down there to melt lead.',
  Mars: () => 'A whole planet covered in rust, and that is why it looks red. It comes around like this only about every 26 months.', Jupiter: () => 'Brighter than any star, and so big that 1,000 Earths would fit inside. Binoculars show up to four of its moons.',
  Saturn: (e, km) => `By eye it is a steady yellow light. A small telescope shows the rings, which reach ${km ? '282,000 kilometers' : '175,000 miles'} out.`,
};
const BY = { Mercury: 'a planet where a year is only 88 days long', Venus: 'a planet hot enough to melt lead', Mars: 'a planet covered in rust', Jupiter: 'a planet so big that 1,000 Earths would fit inside', Saturn: 'a planet so light that it would float in water' };
// what else there is to tell of a planet by the Moon, in turn
const ELSE = {
  Mercury: km => [`It reaches ${km ? '430\u00b0C by day and drops to 180' : '800\u00b0F by day and drops to 290'} below zero at night.`, 'It is a small world, only a little more than a third as wide as Earth.'],
  Venus: () => ['A day there is longer than a year. It takes 243 Earth days to turn once, and only 225 to go around the Sun.', 'In a telescope it goes through phases, just like the Moon.'],
  Mars: () => ['A year there is 687 days long, so the seasons last longer than ours, too.', 'It has two moons of its own, too small to be round. They look like potatoes.'],
  Jupiter: () => ['It spins faster than any other planet. A day there is only 10 hours long.', 'It has one giant storm, bigger than Earth, that has raged for hundreds of years.'],
  Saturn: km => [`Its rings reach ${km ? '282,000 kilometers' : '175,000 miles'} out, but the main ones are only about ${km ? '10 meters' : '30 feet'} thick.`, 'It has more moons than any other planet. The count was 274 in 2025.'],
};
const MOON = km => ['The Moon has no light of its own. Moonlight is sunlight bouncing off it.', 'We only ever see one side of the Moon. Nobody saw the other until a spacecraft flew past in 1959.', `The Moon gets about ${km ? '2.5 centimeters' : 'an inch'} farther from Earth every year.`];
const CLIP = {
  solar: e => e.kind === 'total' ? `Day turns to dusk, and the Sun\u2019s hidden glow shines out around the Moon. It happens along a narrow path ${across(e)}.` : e.kind === 'annular' ? `A ring of fire. The Moon is too far away to cover the whole Sun, so a bright circle is left around it. It happens along a narrow path ${across(e)}.` : 'The Moon takes a bite out of the Sun. The two do not line up exactly, so part of the Sun stays bright.',
  lunar: e => e.kind === 'total' ? `The Moon turns red for ${Math.round(e.half[2] * 2)} minutes. The light comes from all the world\u2019s sunrises and sunsets at once.` : e.kind === 'partial' ? `Earth takes a bite out of the Moon. Its shadow covers up to ${Math.max(1, Math.round(e.cover * 100))}% of it.` : what(e),
  meteor: (e, km) => METEOR[e.name]?.(e, km) ?? `${up(e)}. Each one is a bit of dust that a comet or an asteroid left behind, burning up in the air.`,
  planet: (e, km) => PLANET[e.body](e, km), pair: (e, km, again) => e.x !== 'Moon' ? `${say(e)} One is ${BY[e.x]}, and the other is ${BY[e.y]}.` : again ? `That bright light by the Moon is ${e.y}. ${ELSE[e.y](km)[(again - 1) % 2]}` : `That bright light by the Moon is ${e.y}, ${BY[e.y]}.`,
  moon: (e, km) => isBig(e) && !e.blue ? 'The Moon at its closest. It can look 14% bigger and 30% brighter than the smallest full moon of the year.' : `${what(e)} ${MOON(km)[new Date(e.peak).getUTCMonth() % 3]}`,
  station: (e, km) => `There are people up there, usually a crew of seven. They go around the Earth 16 times a day, at ${km ? '8 kilometers' : '5 miles'} a second.`,
  asteroid: (e, km) => `A rock ${km ? 'about 340 meters across' : 'longer than three football fields'} flies past us, closer than many satellites. It looks like a star slowly crossing the sky.`,
  season: e => `${say(e)} ${e.turn % 2 ? 'Stonehenge was built to follow the Sun through the year, and people have marked this day since ancient times.' : 'That is what equinox means in Latin: equal night.'}`,
  comet: e => `A ball of ice as big as a town, lighting up as it nears the Sun. ${e.why}`, aurora: e => `Tiny particles from the Sun hit the air and make it glow. ${e.why}`,
  launch: e => `${e.why} ${e.dusk ? 'It climbs into sunlight while the ground is dark, and its trail can glow in the shape of a jellyfish.' : 'From far away it looks like a bright light climbing the sky.'}`,
};
// again: how many of this kind come before it on the page, so that the Moon next to Jupiter does not tell the same thing every month
export const clip = (e, metric = false, again = 0) => CLIP[e.type](e, metric, again);
