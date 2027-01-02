// Makes the site that is published, in _site/. Every script, style, picture and data file goes to _site/f/ with a fingerprint of its contents in
// its name: a file that did not change keeps its name, so a browser never fetches it twice, and one that did change can never be mistaken for the
// old one. The record of events is cut into a file a year, the places into small files by name and by position. Every event gets its own page, with its words in it.
//   npm ci && node tools/build.mjs [address of the live site]     with the address, the live version's files are kept too, for pages open now
import { hasPhoto, photo, photoCaption } from '../site/photos.js';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { build, transform } from 'esbuild';
import { story, bare, yearOf } from '../site/names.js';
import { sheet } from '../site/sheet.js';
import { PAGES, nameOf } from '../site/pages.js';

const root = new URL('../', import.meta.url), src = new URL('site/', root), out = new URL('_site/', root), MIN = 6e4, read = f => readFileSync(new URL(f, src)), mark = b => createHash('sha256').update(b).digest('hex').slice(0, 10);
rmSync(out, { recursive: true, force: true }); mkdirSync(new URL('f/', out), { recursive: true }); const kept = [];
const file = (name, data) => { const i = name.lastIndexOf('.'), path = `f/${name.slice(0, i)}.${mark(data)}${name.slice(i)}`; writeFileSync(new URL(path, out), data); kept.push(path); return `/${path}`; };
const folder = (name, files) => { const h = createHash('sha256'); for (const [f, d] of files) h.update(f).update(d); const path = `f/${name}.${h.digest('hex').slice(0, 10)}`; mkdirSync(new URL(`${path}/`, out)); for (const [f, d] of files) writeFileSync(new URL(`${path}/${f}`, out), d); return `/${path}`; };

/* ---- data ---- */
const { from, to, events } = JSON.parse(read('data/events.json')), years = {}, first = new Date(from).getUTCFullYear(), last = new Date(to).getUTCFullYear() - 1; for (let y = first; y <= last; y++) years[y] = [];
for (const e of events) years[yearOf(e.id)].push({ ...e, peak: e.peak / MIN });
const [zoneLine, ...cities] = read('data/places.txt').toString().split('\n'), zones = zoneLine.split('|'), letters = {}, squares = {};
for (const line of cities) {
  const c = line.split('|'), [lat, lon] = [+c[3], +c[4]], row = [...c.slice(0, 5), zones[c[5]]].join('|'), k = bare(c[0]); (letters[/^[a-z]{2}/.test(k) ? k.slice(0, 2) : '_'] ??= []).push(row);
  const seen = new Set(), wide = Math.min(20, 2.7 / Math.max(.1, Math.cos(lat * Math.PI / 180)));      // in its own square, and in the ones it is within 300 km of
  for (const a of [-2.7, 0, 2.7]) for (const b of [-wide, 0, wide]) { const y = Math.floor((lat + a + 90) / 5), x = Math.floor(((lon + b + 540) % 360) / 5); if (y >= 0 && y < 36) seen.add(`${y}-${x}`); } for (const s of seen) (squares[s] ??= []).push(row);
}
const zips = {}; for (const l of read('data/us-zip.txt').toString().trim().split('\n')) (zips[l.slice(0, 3)] ??= []).push(l);
const s = JSON.parse(read('data/stars.json')), n = s.stars.length, b = Buffer.alloc(4 + n * 6); b.writeUInt32LE(n, 0);
s.stars.forEach(([ra, dec, mag, color], i) => { b.writeUInt16LE(Math.round(ra / 360 * 65536) % 65536, 4 + i * 2); b.writeInt16LE(Math.round(dec / 90 * 32767), 4 + n * 2 + i * 2); b.writeInt8(Math.round(mag * 18), 4 + n * 4 + i); b.writeInt8(Math.max(-127, Math.min(127, Math.round(color * 50))), 4 + n * 5 + i); });
const text = o => Object.entries(o).map(([k, l]) => [`${k}.txt`, l.join('\n')]);
const FILES = {
  events: folder('events', Object.entries(years).map(([y, l]) => [`${y}.json`, JSON.stringify(l)])), years: [first, last],
  places: folder('places', text(letters)), near: folder('near', text(squares)), zip: folder('zip', text(zips)), zones: file('zones.json', read('data/zones.json')),
  stars: file('stars.bin', gzipSync(Buffer.concat([b, Buffer.from(JSON.stringify({ names: s.stars.map((x, i) => x[4] && [i, x[4]]).filter(Boolean), lines: s.lines, cons: s.cons }))]), { level: 9 })),
  photos: folder('photos', readdirSync(new URL('data/photos/', src)).sort().map(f => [f, read(`data/photos/${f}`)])),
  figures: folder('figures', readdirSync(new URL('data/figures/', src)).sort().filter(f => !f.endsWith('.txt')).map(f => [f, read(`data/figures/${f}`)])),
  planets: folder('planets', readdirSync(new URL('data/planets/', src)).sort().filter(f => !f.endsWith('.txt')).map(f => [f, read(`data/planets/${f}`)])),
  worlds: folder('worlds', readdirSync(new URL('data/worlds/', src)).sort().map(f => [f, read(`data/worlds/${f}`)])),
  land: file('land.png', read('data/land.png')), lights: file('lights.webp', read('data/lights.webp')), globe: '/f/maplibre-6.23.1',
};
cpSync(new URL('vendor/maplibre-6.23.1/', src), new URL('f/maplibre-6.23.1/', out), { recursive: true });

/* ---- code and styles ---- */
// the page and its worker are built together, so what both use is one file; the worker's name goes in the page, not in the code
const app = (await build({ entryPoints: ['app.js', 'worker.js'].map(f => new URL(f, src).pathname), bundle: true, splitting: true, loader: { '.html': 'text' }, format: 'esm', minify: true, target: 'es2022', charset: 'utf8', define: { FILES: JSON.stringify(FILES) }, metafile: true, write: false, outdir: new URL('f/', out).pathname, entryNames: '[name].[hash]', chunkNames: '[name].[hash]', legalComments: 'eof' }));
for (const o of app.outputFiles) { writeFileSync(o.path, o.contents); kept.push(o.path.slice(out.pathname.length)); }
const entry = (r, name) => Object.entries(r.metafile.outputs).find(([, o]) => o.entryPoint?.endsWith(`site/${name}`)), web = p => '/' + p.slice(p.indexOf('_site/') + 6);
const main = entry(app, 'app.js')[0], worker = web(entry(app, 'worker.js')[0]);
const needs = view => { const all = new Set(), go = p => { if (all.has(p)) return; all.add(p); for (const i of app.metafile.outputs[p].imports) if (i.kind === 'import-statement') go(i.path); }; go(main); go(entry(app, view)[0]); return [...all].map(web); };
const fonts = Object.fromEntries(['bricolage-latin.woff2', 'bricolage-accents.woff2'].map(f => [f, file(f, read(`vendor/${f}`))])), css = file('app.css', Buffer.from((await transform(read('app.css').toString().replace(/\/vendor\/([\w-]+\.woff2)/g, (_, f) => fonts[f]), { loader: 'css', minify: true })).code));

/* ---- pages ---- */
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), swap = (s, a, b) => { if (!a.test(s)) throw new Error(`not in index.html: ${a}`); return s.replace(a, () => b); };
const VIEW = { front: 'front.js', list: 'list.js', event: 'event.js', sky: 'skyview.js', earth: 'earth.js', about: 'about.js', worlds: 'worlds.js' }, shell = view => { let s = swap(read('index.html').toString(), /"\/app\.css"/, `"${css}"`); s = swap(s, /"\/vendor\/bricolage-latin\.woff2"/, `"${fonts['bricolage-latin.woff2']}"`); s = swap(s, /"\/app\.js"/, `"${web(main)}"`); s = swap(s, / data-view="front"/, ` data-worker="${worker}" data-view="front"`); return swap(s, /<\/head>/, `${needs(VIEW[view]).map(p => `<link rel="modulepreload" href="${p}">`).join('\n')}\n</head>`); }, shells = {};
function page({ path, name, text, view, id, body }) {
  let s = shells[view] ??= shell(view); if (name) { s = swap(s, /<title>.*?<\/title>/, `<title>${esc(name)}</title>`); s = swap(s, /(?<=<meta name="description" content=").*?(?=")/, esc(text)); s = swap(s, /(?<=property="og:title" content=").*?(?=")/, esc(name)); s = swap(s, /(?<=property="og:description" content=").*?(?=")/, esc(text));
    s = swap(s, /(?<=rel="canonical" href="https:\/\/skystalker\.net\/)(?=")/, path); s = swap(s, /(?<=property="og:url" content="https:\/\/skystalker\.net\/)(?=")/, path); s = swap(s, / data-view="front"/, ` data-view="${view}"${id ? ` data-id="${id}"` : ''}`); s = swap(s, / aria-current="page"/, ''); }
  // the picture that goes with a shared link (tools/share.mjs)
  if (id) s = swap(s, /(?<=property="og:image" content="https:\/\/data\.skystalker\.net\/share\/1\/)home(?=\.jpg")/, id);
  if (body) s = swap(s, /(?<=<div id="view" tabindex="-1">)(?=<\/div>)/, body);
  if (['events', 'sky', 'earth', 'planets'].includes(path)) s = swap(s, new RegExp(`<a href="/${path}">`), `<a href="/${path}" aria-current="page">`); writeFileSync(new URL(`${path}.html`, out), s);
}
for (const f of ['vendor/bricolage-LICENSE.txt', 'data/stars-LICENSE.txt']) cpSync(new URL(f, src), new URL(`f/${f.split('/')[1]}`, out));
// test pages, not linked and not in the sitemap: the deep sky and the sharper Moon (2027-01-02). Take each out with its files when it is on the site
// the Moon's has no menus, so it gets the two things it needs of core.js, and not the rest
const core = { name: 'core', setup(b) { b.onLoad({ filter: /site\/core\.js$/ }, () => ({ contents: "export const DATA = 'https://data.skystalker.net', far = km => `${(Math.round(km / 1.609 / 100) * 100).toLocaleString('en-US')} miles`;" })); } };
for (const n of ['deep-test', 'moon-test']) { const t = await build({ entryPoints: [new URL(`${n}.js`, src).pathname], plugins: n === 'moon-test' ? [core] : [], bundle: true, format: 'esm', minify: true, target: 'es2022', charset: 'utf8', define: { FILES: JSON.stringify(FILES) }, write: false }); let h = read(`${n}.html`).toString(); h = swap(h, new RegExp(`"/${n}\\.js"`), `"${file(`${n}.js`, Buffer.from(t.outputFiles[0].contents))}"`); writeFileSync(new URL(`${n}.html`, out), swap(h, /"\/app\.css"/, `"${css}"`)); }
cpSync(new URL('favicon.svg', src), new URL('favicon.svg', out)); mkdirSync(new URL('event/', out)); page({ path: 'index', view: 'front' });
page({ path: 'events', view: 'list', name: PAGES.list[1], text: 'Search every eclipse, meteor shower, planet, close pair, full moon and season to 2041.' });
page({ path: 'sky', view: 'sky', name: PAGES.sky[1], text: 'What can be seen in the sky tonight from where you are, when, and where to look among the constellations.' });
page({ path: 'earth', view: 'earth', name: PAGES.earth[1], text: 'Where on Earth each event can be seen: eclipse paths, the aurora and the night, moving across the globe.' });
page({ path: 'planets', view: 'worlds', name: PAGES.worlds[1], text: 'The Sun, the planets and their moons in 3D. Turn them, and zoom in on real maps of each.' });
page({ path: 'about', view: 'about', name: PAGES.about[1], text: 'What SkyStalker shows, how it is worked out, and where the data comes from.', body: read('about.html').toString() });
page({ path: 'event/space-station', view: 'event', id: 'space-station', name: nameOf({ type: 'station' }), text: 'When the International Space Station crosses the sky where you are, and where to look.' });
page({ path: 'event/rocket-launch', view: 'event', id: 'rocket-launch', name: nameOf({ type: 'launch' }), text: 'The rocket launches of the next two weeks, and which ones you might see from where you are.' });
page({ path: 'event/comet', view: 'event', id: 'comet', name: nameOf({ type: 'comet' }), text: 'The comets worth watching for in the coming year, and when to look from where you are.' });
page({ path: 'event/aurora', view: 'event', id: 'aurora', name: nameOf({ type: 'aurora' }), text: 'How likely the aurora is from where you are in the next three days.' });
for (const e of events) {
  const say = o => new Date(e.peak).toLocaleString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric', ...o }), d = say();
  page({ path: `event/${e.id}`, view: 'event', id: e.id, name: nameOf(e), text: `${d}. ${story(e)}`, body: sheet(e, { ...(hasPhoto(e) && { pic: photo(e, 1200, 560, { base: FILES.photos, sizes: '(max-width: 1240px) 100vw, 1192px', soon: true }), cap: photoCaption(e) }), on: say({ weekday: 'long' }), peak: say({ weekday: 'long', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) }) });
}
// for search engines: every page there is
const all = ['', 'events', 'earth', 'sky', 'planets', 'about', 'event/aurora', 'event/space-station', 'event/rocket-launch', 'event/comet', ...events.map(e => `event/${e.id}`)]; writeFileSync(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(p => `<url><loc>https://skystalker.net/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(new URL('robots.txt', out), 'User-agent: *\nAllow: /\nSitemap: https://skystalker.net/sitemap.xml\n');

/* ---- everything in /f/ may be kept for good by browsers and Cloudflare, so the list of it stays outside.
   the live version's code stays for pages that are open, or held by a cache, while this one goes out ---- */
const live = process.argv[2]; let old = 0; writeFileSync(new URL('files.json', out), JSON.stringify(kept));
if (live) try { const list = await (await fetch(`${live}/files.json`, { signal: AbortSignal.timeout(15000) })).json(); await Promise.all(list.filter(p => /^f\/[\w.-]+$/.test(p) && !existsSync(new URL(p, out))).map(async p => { const r = await fetch(`${live}/${p}`, { signal: AbortSignal.timeout(20000) }); if (r.ok) { writeFileSync(new URL(p, out), Buffer.from(await r.arrayBuffer())); old++; } })); } catch (e) { console.log('the live version could not be read:', e.message); }
console.log(events.length + 6, 'pages,', readdirSync(new URL('f/', out)).length, 'files and folders in f/,', old, 'kept from the live version');
