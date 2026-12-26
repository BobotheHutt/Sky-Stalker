// Makes the site that is published, in _site/: a copy of site/ with a page for the list of all events, Sky view and every event, each with its
// own address, title and description. Every script, style and data file is asked for with the version of the whole site (?v=...), so a browser or
// a cache that still holds an older file can never mix it with newer ones. Runs on every deploy. For a local copy: node tools/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { title, what } from '../site/names.js';
const from = new URL('../site/', import.meta.url), site = new URL('../_site/', import.meta.url); rmSync(site, { recursive: true, force: true }); cpSync(from, site, { recursive: true });
const files = readdirSync(site, { recursive: true }).filter(f => /\.(js|css|html|json|txt)$/.test(f)).sort(), hash = createHash('sha256'); for (const f of files) hash.update(f).update(readFileSync(new URL(f, site)));
const version = hash.digest('hex').slice(0, 10), stamp = s => s.replace(/(['"])(\.?\/(?:data\/|vendor\/)?[\w-]+\.(?:js|css|json|txt|webp))\1/g, `$1$2?v=${version}$1`);
for (const f of files) if (/^[\w-]+\.js$/.test(f) || f === 'index.html') writeFileSync(new URL(f, site), stamp(readFileSync(new URL(f, site), 'utf8')));
const shell = readFileSync(new URL('index.html', site), 'utf8'), { events } = JSON.parse(readFileSync(new URL('data/events.json', site)));
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), swap = (s, a, b) => { if (!a.test(s)) throw new Error(`not in index.html: ${a}`); return s.replace(a, () => b); };
function page({ path, name, text, body }) {
  let s = swap(shell, /<title>.*?<\/title>/, `<title>${esc(name)}</title>`); s = swap(s, /(?<=<meta name="description" content=").*?(?=")/, esc(text)); s = swap(s, /(?<=property="og:title" content=").*?(?=")/, esc(name)); s = swap(s, /(?<=property="og:description" content=").*?(?=")/, esc(text));
  s = swap(s, /(?<=rel="canonical" href="https:\/\/skystalker\.net\/)(?=")/, path); s = swap(s, /(?<=property="og:url" content="https:\/\/skystalker\.net\/)(?=")/, path); s = swap(s, / data-view="front"/, body); s = swap(s, /  <h1 class="hide">.*?<\/h1>\n/, ''); s = swap(s, / aria-current="page"/, '');
  if (path === 'events' || path === 'sky' || path === 'earth') s = swap(s, new RegExp(`<a href="/${path}">`), `<a href="/${path}" aria-current="page">`); writeFileSync(new URL(`${path}.html`, site), s);
}
mkdirSync(new URL('event/', site));
page({ path: 'events', name: 'All events: SkyStalker', text: 'Search every eclipse, meteor shower, planet, close pair and full moon to 2041, as seen from where you are.', body: ' data-view="list"' });
page({ path: 'sky', name: 'The sky tonight: SkyStalker', text: 'What can be seen in the sky tonight from where you are, when, and where to look among the constellations.', body: ' data-view="sky"' });
page({ path: 'earth', name: 'Earth view: SkyStalker', text: 'Where on Earth each event can be seen: eclipse paths, the aurora and the night, moving across the globe.', body: ' data-view="earth"' });
page({ path: 'event/aurora', name: 'Aurora forecast: SkyStalker', text: 'How likely the aurora is from where you are in the next three days.', body: ' data-view="event" data-id="aurora"' });
for (const e of events) { const d = new Date(e.peak).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }); page({ path: `event/${e.id}`, name: `${title(e)}, ${d}: SkyStalker`, text: `${d}. ${what(e)}`, body: ` data-view="event" data-id="${e.id}"` }); }
console.log(events.length + 4, 'pages, version', version);
