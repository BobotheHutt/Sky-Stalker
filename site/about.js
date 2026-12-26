// The About page. Its text is about.html, which the build also writes into the page itself.
import text from './about.html';
import { $ } from './core.js';
export const wait = () => {}, load = async () => {}, draw = () => { if (!$('view').querySelector('.about')) $('view').innerHTML = text; };
