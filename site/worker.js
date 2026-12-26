// Runs events.js and world.js away from the page. The first message sets the place; the others ask one question of it.
import { everything } from './world.js';
let here;
onmessage = ({ data: { id, set, ask, args } }) => { if (set) here = everything(set.place, set.world); else postMessage({ id, out: here[ask](...args) }); };
