// The picture that goes with a link when someone shares it: one for every event, and one each for the pages without a date. 1200 by 630 pixels, about 50 KB.
// No page loads them; only the og:image line of a page names them (tools/build.mjs). They live in R2, share/<version>/<id>.jpg, put there by
// .github/workflows/share.yml, which draws only what is new or changed since the last time.
//   node tools/share.mjs <folder> [list.json of what is there already] [ids to draw, separated by commas]
// Needs playwright-core and Chrome.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { localEvent, makeSky } from '../site/events.js';
import { art } from '../site/art.js';
import { title } from '../site/names.js';
import { hasFront, photo } from '../site/photos.js';

const need = createRequire(import.meta.url), site = f => new URL(`../site/${f}`, import.meta.url), data = (f, t) => `data:${t};base64,${readFileSync(site(f)).toString('base64')}`, esc = s => s.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`);
const { events } = JSON.parse(readFileSync(site('data/events.json'))), [folder, had, only] = process.argv.slice(2);
// the best night is not on the same date everywhere: the first and last date among cities around the world where it can be seen
const CITIES = [[34, -118, 'America/Los_Angeles'], [40.7, -74, 'America/New_York'], [-23.5, -46.6, 'America/Sao_Paulo'], [51.5, 0, 'Europe/London'], [30, 31, 'Africa/Cairo'], [-26, 28, 'Africa/Johannesburg'], [28.6, 77, 'Asia/Kolkata'], [35.7, 139.7, 'Asia/Tokyo'], [-33.9, 151.2, 'Australia/Sydney'], [21.3, -157.9, 'Pacific/Honolulu']].map(([a, b, zone]) => ({ sky: makeSky(a, b), day: new Intl.DateTimeFormat('en-CA', { timeZone: zone }) }));
const say = (d, o) => new Date(`${d}T12:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o }), MD = { month: 'long', day: 'numeric' };
export function dates(e) {
  const l = CITIES.map(c => { const o = localEvent(c.sky, e); return o.here && (o.wow > .01 || e.type === 'season' || e.type === 'moon') && c.day.format(o.time); }).filter(Boolean).sort(), a = l[0] ?? new Date(e.peak).toISOString().slice(0, 10), z = l.at(-1) ?? a;
  return a === z ? say(a, { weekday: 'long', year: 'numeric', ...MD }) : a.slice(0, 4) !== z.slice(0, 4) ? `${say(a, { year: 'numeric', ...MD })} to ${say(z, { year: 'numeric', ...MD })}` : a.slice(0, 7) === z.slice(0, 7) ? `${say(a, MD)} to ${+z.slice(8)}, ${z.slice(0, 4)}` : `${say(a, MD)} to ${say(z, MD)}, ${z.slice(0, 4)}`;
}
const PLAIN = [
  { id: 'home', e: { type: 'solar', kind: 'total' }, t: 'What is coming up in the sky', d: 'Eclipses, meteors, planets' }, { id: 'space-station', e: { type: 'station', id: 'space-station' }, t: 'Space station flyovers', d: 'When it passes over, and where to look' },
  { id: 'rocket-launch', e: { type: 'launch' }, t: 'Rocket launches', d: 'The next two weeks' }, { id: 'comet', e: { type: 'comet' }, t: 'Comets', d: 'The ones worth watching for' }, { id: 'aurora', e: { type: 'aurora' }, t: 'Aurora', d: 'The forecast for the next three days' }];
const cards = [...PLAIN, ...events.map(e => ({ id: e.id, e, t: title(e), d: dates(e) }))].map(c => {
  if (!hasFront(c.e)) return { ...c, pic: art(c.e.w ? localEvent(makeSky(...c.e.w.at), c.e) : c.e, 1200, 630), drawn: true };
  const x = photo(c.e, 1200, 630, { base: '', front: true, credit: true }); return { ...c, file: x.match(/\/([\w-]+)-600/)[1], at: x.match(/object-position:([^"]*)"/)[1], by: x.match(/<small>(.*?)<\/small>/)[1] };
});
const STYLE = `@font-face{font-family:B;src:url(${data('vendor/bricolage-latin.woff2', 'font/woff2')});font-weight:200 800}*{margin:0;box-sizing:border-box}body{position:relative;width:1200px;height:630px;overflow:hidden;background:#080d1a;color:#fff;font-family:B}img,body>svg{position:absolute;top:0;left:270px;width:1120px;height:630px;object-fit:cover}body>svg{left:0;width:1200px}
i{position:absolute;inset:0;background:linear-gradient(to right,#080d1a 23%,rgba(8,13,26,.82) 34%,rgba(8,13,26,0) 58%)}.early i{background:linear-gradient(to right,#080d1a 23%,rgba(8,13,26,0) 36%)}.drawn i{background:linear-gradient(to top,rgba(5,8,18,.8) 0,rgba(5,8,18,0) 60%)}div{position:absolute;left:56px;right:56px;bottom:52px}h1{font-size:84px;font-weight:800;letter-spacing:-.035em;line-height:.98;text-wrap:balance;max-width:545px}.drawn h1{max-width:900px}p{font-size:36px;font-weight:600;color:#ffd467;margin-top:16px;text-shadow:0 1px 10px #080d1a}b{position:absolute;left:56px;top:40px;font-size:38px;font-weight:800;letter-spacing:-.03em;text-shadow:0 1px 8px #000}small{position:absolute;right:24px;bottom:16px;font:15px system-ui,sans-serif;opacity:.75;text-shadow:0 0 4px #000}`;
const inside = c => `${c.drawn ? c.pic : `<img src="PIC" style="object-position:${c.at}">`}<i></i><div><h1>${esc(c.t)}</h1><p>${esc(c.d)}</p></div><b>SkyStalker</b>${c.by ? `<small>${esc(c.by)}</small>` : ''}`;
// the Moon and Venus are far apart in their photo, so there the dark for the words ends sooner
const look = c => c.drawn ? 'drawn' : c.file === 'moon-venus' ? 'early' : '';
// the drawing's own numbers count, so that a card is made again when anything in it changes, but not the running number in the names of its colors
const mark = c => createHash('sha256').update(STYLE + look(c) + inside(c).replace(/\ba\d+/g, 'a') + (c.file ?? '')).digest('hex').slice(0, 12);

if (process.argv[1]?.endsWith('share.mjs')) {
  const there = had && existsSync(had) ? JSON.parse(readFileSync(had)) : {}, list = Object.fromEntries(cards.map(c => [c.id, mark(c)])), todo = cards.filter(c => only ? only.split(',').includes(c.id) : there[c.id] !== list[c.id]), t0 = Date.now(); mkdirSync(folder, { recursive: true });
  let pw; try { pw = need('playwright-core'); } catch { pw = need('playwright'); } const browser = await pw.chromium.launch(process.env.CI ? { channel: 'chrome' } : {}), pics = {}; let i = 0, bytes = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await page.setContent(`<style>${STYLE}</style><body></body>`); await page.evaluate(() => document.fonts.load('800 84px B'));
    while (i < todo.length) {
      const c = todo[i++]; if (c.file) pics[c.file] ??= data(`data/photos/${c.file}-1200.webp`, 'image/webp');
      await page.evaluate(async ([h, drawn, pic]) => { document.body.className = drawn; document.body.innerHTML = h.replace('PIC', pic ?? ''); await Promise.all([...document.images].map(x => x.decode())); }, [inside(c), look(c), pics[c.file]]);
      const { length } = await page.screenshot({ path: `${folder}/${c.id}.jpg`, type: 'jpeg', quality: 82 }); bytes += length;
    }
  }));
  await browser.close(); writeFileSync(`${folder}/list.json`, JSON.stringify(list)); console.log(`${todo.length} of ${cards.length} pictures drawn, ${(bytes / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - t0) / 1000)} s`);
}
