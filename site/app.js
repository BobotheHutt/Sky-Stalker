// Starts the view this page is for: the front page, the list of all events, one event, the sky, or the Earth.
import { start } from './core.js';
start(await import({ front: './front.js', list: './list.js', event: './event.js', sky: './skyview.js', earth: './earth.js' }[document.body.dataset.view]));
