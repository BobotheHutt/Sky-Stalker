// Starts the view this page is for: the front page, the list of all events, or one event.
import { start } from './core.js';
start(await import({ front: './front.js', list: './list.js', event: './event.js' }[document.body.dataset.view]));
