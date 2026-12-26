// Runs events.js away from the page. The first message sets the place; the others ask one question of it.
import { localizer } from './events.js';
let here;
onmessage = ({ data: { id, set, ask, args } }) => { if (set) here = localizer(set.place, set.world); else postMessage({ id, out: here[ask](...args) }); };
