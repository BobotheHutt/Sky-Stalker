import { makeSky, eventsFor, tonight, nightCurve } from './events.js';
let sky;
onmessage = ({ data: { id, place, world, now, to, curve } }) => {
  if (curve) return postMessage({ id, out: nightCurve(sky, curve) });
  sky = makeSky(place.lat, place.lon); postMessage({ id, out: { tonight: tonight(sky, now), events: eventsFor(sky, world, now, to) } });
};
