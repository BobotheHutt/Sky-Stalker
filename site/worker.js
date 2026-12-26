import { eventsFor } from './events.js';
onmessage = ({ data: [lat, lon, a, b] }) => postMessage(eventsFor(lat, lon, a, b));
