// Starts the view this page is for: the front page, the list of all events, one event, or the sky.
import { start } from './core.js';
start(await import({ front: './front.js', list: './list.js', event: './event.js', sky: './skyview.js' }[document.body.dataset.view]));
