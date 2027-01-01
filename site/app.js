// The views: each loads when it is first needed.
import { start } from './core.js';
start({ front: () => import('./front.js'), list: () => import('./list.js'), event: () => import('./event.js'), sky: () => import('./skyview.js'), earth: () => import('./earth.js'), worlds: () => import('./worlds.js'), about: () => import('./about.js') });
