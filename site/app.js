// Starts the view this page is for: the front page, the list of all events, one event, the sky, or the Earth.
import { start } from './core.js';
start(await { front: () => import('./front.js'), list: () => import('./list.js'), event: () => import('./event.js'), sky: () => import('./skyview.js'), earth: () => import('./earth.js') }[document.body.dataset.view]());
