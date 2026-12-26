// Writes the list of all events (site/events.html), Sky view (site/sky.html) and a page for every event (site/event/<id>.html) from site/index.html, so that each has its
// own address, title and description. Runs on every deploy; the files are not kept in the repository. For a local copy: node tools/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { title, what } from '../site/names.js';
const site = new URL('../site/', import.meta.url), shell = readFileSync(new URL('index.html', site), 'utf8'), { events } = JSON.parse(readFileSync(new URL('data/events.json', site)));
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), swap = (s, a, b) => { if (!a.test(s)) throw new Error(`not in index.html: ${a}`); return s.replace(a, () => b); };
function page({ path, name, text, body }) {
  let s = swap(shell, /<title>.*?<\/title>/, `<title>${esc(name)}</title>`); s = swap(s, /(?<=<meta name="description" content=").*?(?=")/, esc(text)); s = swap(s, /(?<=property="og:title" content=").*?(?=")/, esc(name)); s = swap(s, /(?<=property="og:description" content=").*?(?=")/, esc(text));
  s = swap(s, /(?<=rel="canonical" href="https:\/\/skystalker\.net\/)(?=")/, path); s = swap(s, /(?<=property="og:url" content="https:\/\/skystalker\.net\/)(?=")/, path); s = swap(s, / data-view="front"/, body); s = swap(s, /  <h1 class="hide">.*?<\/h1>\n/, ''); s = swap(s, / aria-current="page"/, '');
  if (path === 'events' || path === 'sky') s = swap(s, new RegExp(`<a href="/${path}">`), `<a href="/${path}" aria-current="page">`); writeFileSync(new URL(`${path}.html`, site), s);
}
rmSync(new URL('event/', site), { recursive: true, force: true }); mkdirSync(new URL('event/', site));
page({ path: 'events', name: 'All events: SkyStalker', text: 'Search every eclipse, meteor shower, planet, close pair and full moon to 2041, as seen from where you are.', body: ' data-view="list"' });
page({ path: 'sky', name: 'The sky tonight: SkyStalker', text: 'What can be seen in the sky tonight from where you are, when, and where to look among the constellations.', body: ' data-view="sky"' });
page({ path: 'event/aurora', name: 'Aurora forecast: SkyStalker', text: 'How likely the aurora is from where you are in the next three days.', body: ' data-view="event" data-id="aurora"' });
for (const e of events) { const d = new Date(e.peak).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }); page({ path: `event/${e.id}`, name: `${title(e)}, ${d}: SkyStalker`, text: `${d}. ${what(e)}`, body: ` data-view="event" data-id="${e.id}"` }); }
console.log(events.length + 3, 'pages');
