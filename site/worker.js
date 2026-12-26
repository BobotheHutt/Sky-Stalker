// Runs events.js and world.js away from the page. The first message sets the place; the others ask one question of it.
import { everything } from './world.js';
let here;
onmessage = async ({ data: { id, set, ask, args } }) => { if (set) return void (here = everything(set.place, set.files)); try { postMessage({ id, out: await here[ask](...args) }); } catch (e) { postMessage({ id, bad: String(e) }); } };
