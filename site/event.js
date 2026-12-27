// The page of one event. Its words are already in the file (sheet.js); this adds the picture and what it is like at the visitor's place.
import { $, HOUR, follows, place, inPlace, storm, station, flyby, course, rockets, liftoff, siteOf, ask, cap, esc, fmt, clock, dayOf, inDaysOf, peakOf, date, cloudAt, chanceOf, usualOf, skies, row, rows, calendar, far, unit } from './core.js';
import { percent } from './clouds.js';
import { art, caption, spot } from './art.js';
import { hasPhoto, photo, photoCaption } from './photos.js';
import { few } from './events.js';
import { gear } from './names.js';
import { sheet } from './sheet.js';
import { nameOf } from './pages.js';

let id, live, aurora, got = null, curve = null, done = false;
export function enter(url, which) { id = which; live = { aurora: 'aurora', 'space-station': 'station', 'rocket-launch': 'launch' }[id]; aurora = live === 'aurora'; }
export const wait = () => { got = curve = null; done = false; if (!$('view').firstElementChild) $('view').innerHTML = '<p class="empty">Loading\u2026</p>'; };
export async function load(current) {
  if (live) { document.title = nameOf({ type: live }); return; } const g = await ask('page', id); if (!current()) return; got = g; done = true; if (g) document.title = nameOf(g.e);
  if (g?.e.here) { const e = g.e, c = await ask('curve', { day: e.day, time: e.time, night: e.night, radiant: e.radiant, body: e.body }); if (current()) curve = c; }
}
// from when to when it can be seen: the time around the best one that it is up, in a dark enough sky, and going on
function span(e, stages) {
  if (!curve) return null; const [a, b] = e.window ?? (e.type === 'solar' || e.type === 'lunar' ? stages.length ? [stages[0].m, stages.at(-1).m] : [0, 9e15] : [0, 9e15]), low = e.type === 'meteor' ? 10 : 4, ok = p => p.m >= a - 9e5 && p.m <= b + 9e5 && p.it > (e.day ? 0 : low) && (e.day || p.sun < -5);
  let i = curve.reduce((k, p, n) => Math.abs(p.m - e.time) < Math.abs(curve[k].m - e.time) ? n : k, 0), j = i; if (!ok(curve[i])) return null; while (i > 0 && ok(curve[i - 1])) i--; while (j < curve.length - 1 && ok(curve[j + 1])) j++;
  const from = Math.max(curve[i].m, a), to = Math.min(curve[j].m, b); return to - from > HOUR / 2 ? [from, to] : null;
}
// will it be clear: hour by hour while the forecast reaches that night, and before that how often it is
function clear(e, s) {
  const p = chanceOf(e), u = usualOf(e); if (e.time < Date.now() - HOUR || p === null) return ''; let say, bars = '';
  if (cloudAt(e.time)) {
    const [a, b] = s ?? [e.time - 2 * HOUR, e.time + 2 * HOUR], h = []; for (let m = Math.ceil(a / HOUR) * HOUR; m <= b; m += HOUR) if (cloudAt(m) && m > Date.now() - HOUR) h.push([m, chanceOf(e, m)]); const best = h.reduce((x, y) => !x || y[1] > x[1] ? y : x, null);
    say = `${skies(p)}${best && best[1] > p + .15 && !(e.live && e.path) ? `, with a better chance around ${fmt(best[0], { hour: 'numeric' })}` : ''}.`; if (h.length > 1 && !(e.live && e.path)) bars = `<ol class="hours" aria-label="The chance of a clear view, hour by hour">${h.map(([m, x]) => `<li><span>${percent(x)}</span><i style="height:${Math.round(x * 56) + 4}px"></i><b>${fmt(m, { hour: 'numeric' })}</b></li>`).join('')}</ol>`;
  } else say = `Too early to tell. In ${fmt(e.time, { month: 'long' })} the sky ${inPlace()} is clear enough about ${Math.round(u * 10)} times in 10.`;
  return `<div class="clear"><h3>Will it be clear?</h3><p>${say}</p>${bars}</div>`;
}
// other nights that are worth it, where an event has more than one
function others(e, nights) {
  if (e.type === 'planet') return '<h3>Other good nights</h3><p>Any clear night in the weeks around it is nearly as good.</p>'; if (!nights) return '';
  const worth = n => n.rate * (.2 + .8 * (chanceOf(e, n.time) ?? 1)), top = Math.max(...nights.map(n => n.rate)), good = nights.filter(n => n.rate >= 1.5 && n.rate > top * .12 && n.time > Date.now() - HOUR); if (good.length < 2) return ''; const best = good.reduce((a, b) => worth(b) > worth(a) ? b : a);
  return `<h3>Which night</h3><ul class="nights">${good.map(n => `<li ${n === best ? 'class="best"' : ''}><b>${date(n.time)}, ${fmt(n.time, { hour: 'numeric' })}${n === best ? ' <em>Best pick</em>' : ''}</b><span>${few(n.rate).replace(/^You (might|would only|could) see /, '').replace(/^./, c => c.toUpperCase())}</span>${cloudAt(n.time) ? `<span>${skies(chanceOf(e, n.time))}</span>` : ''}</li>`).join('')}</ul>`;
}
// the space station's passes in the days its path is known for
function flights(e) { return `<h3>${e.passes.length > 1 ? 'All the flyovers coming up' : 'Coming up'}</h3><ul class="nights flights">${e.passes.map(p => `<li ${p.from === e.from && e.passes.length > 1 ? 'class="best"' : ''}><b>${date(p.from)}, ${clock(p.from)}${p.from === e.from && e.passes.length > 1 ? ' <em>Best pick</em>' : ''}</b><span>${course(p)}, for ${Math.max(1, Math.round((p.to - p.from) / 6e4))} minutes</span>${cloudAt(p.from) ? `<span>${skies(chanceOf({ type: 'station', time: p.from }))}</span>` : ''}</li>`).join('')}</ul>`; }
// the launches of the next two weeks: those that might be seen from the place, and the rest
function liftoffs(e) {
  const item = l => `<li><b>${date(l.t)}, ${l.sure < 2 ? 'around ' : ''}${clock(l.t)}${l.id === e.pick ? ' <em>Best pick</em>' : ''}</b><span>${[l.rocket, l.mission?.replace(/\?$/, '')].filter(Boolean).map(esc).join(', ')}, from ${esc(siteOf(l))}</span>${l.here ? `<span>About ${far(l.km)} to the ${l.dir}</span>` : ''}</li>`, mine = e.all.filter(l => l.here), rest = e.all.filter(l => !l.here), part = (t, l) => l.length ? `<section><h2>${t}</h2><ul class="nights flights">${l.map(item).join('')}</ul></section>` : '';
  return part('Launches you might see', mine) + part(mine.length ? 'Other launches' : 'The next launches', rest);
}
const NOT = { asteroid: 'It will not be bright enough to see while it is dark', launch: 'None of the launches in the next two weeks is close enough to see', station: 'It does not pass high enough in a dark sky in the next few days', solar: 'The Sun will not be covered', lunar: 'The Moon will not be up while it happens', pair: 'They will not be up while it is dark', planet: 'It will not rise high enough to see', meteor: 'None will be visible' };
export function draw() {
  if (aurora) { if (!storm) return; if (!storm.event) { $('view').innerHTML = `<div class="event"><h1>Aurora</h1><p class="lede">${storm.text}.</p></div>`; return; } got = { e: storm.event, look: storm.event, stages: [], next: [] }; }
  if (live === 'station') { if (!station) return; const e = flyby() ?? { id, type: 'station', live: true, here: place ? false : null, peak: Date.now() + HOUR, time: Date.now(), alt: 60 }; if (station.failed) NOT.station = 'The flyover times could not be loaded'; got = { e, look: e, stages: [], next: [] }; }
  if (live === 'launch') { if (!rockets) return; const e = liftoff() ?? { id, type: 'launch', live: true, here: place ? false : null, peak: Date.now() + HOUR, time: Date.now(), why: '', all: [] }; if (rockets.failed) NOT.launch = 'The launch list could not be loaded'; if (e.here === null && place) e.here = false; e.pick = e.here ? e.all.find(l => l.t === e.t)?.id : null; got = { e, look: e, stages: [], next: [] }; }
  if (!got) { if (done) $('view').innerHTML = '<p class="empty">This event is not in the record.</p>'; return; }
  const { e, look, stages, next, path, nights } = got, dim = live === 'launch' && !(e.sun < -4 && e.path), s = span(e, stages), hour = m => clock(Math.round(m / 9e5) * 9e5), more = [], near = path ? `The nearest part of the path is about ${far(path.km)} away, to the ${path.dir}.` : e.off ? `It is more likely about ${far(e.off.km)} to the ${e.off.dir}.` : '';
  let local = place ? `<section><h2>${cap(inPlace())}</h2><p>${NOT[e.type] ?? 'It will not be visible'}.${near ? ` ${near}` : ''}</p></section>` : e.peak > Date.now() ? `<section><h2>Where you are</h2><p>Set your location to see when to look, where, and whether it will be clear.</p><p><button id="ask">Set location</button></p></section>` : '';
  if (e.here) local = `<section><h2>${cap(inPlace())}</h2>${e.note ? `<p class="note">${e.note}.${near ? ` ${near}` : ''}</p>` : near ? `<p class="note">${near}</p>` : ''}<div class="here"><div>
<h3>When to go out</h3><p><b>${date(e.time)}, ${live === 'station' || live === 'launch' && e.sure > 1 ? 'at' : 'around'} ${clock(e.time)}</b>${live === 'launch' ? '<br>It is in view for a few minutes. Launches are often delayed, so check again before you go out.' : e.path && live ? `<br>It crosses the sky in about ${Math.max(1, Math.round((e.to - e.from) / 6e4))} minutes` : s ? `<br>${e.type === 'solar' || e.type === 'lunar' ? 'It lasts' : e.type === 'pair' || e.type === 'meteor' ? 'You can see them' : 'You can see it'} from about ${hour(s[0])} to ${hour(s[1])}` : ''}</p>${clear(e, s)}<h3>What you need</h3><p>${gear(e)}.</p>${live === 'station' ? flights(e) : live === 'launch' ? '' : others(e, nights)}</div>
<div><h3>Where to look</h3>${spot(e)}<p class="cap">${live === 'station' ? `Face ${e.start} at ${clock(e.from)}, and follow it ${e.fades ? `until it fades in the ${e.end}` : `to the ${e.end}`}.` : live === 'launch' ? `Face ${e.dir}. It climbs from the horizon, and can drift to either side.` : aurora ? `Face ${e.dir}, low in the sky.` : `Face ${e.dir}, around ${clock(e.time)}.`} ${aurora || dim ? '' : `<a href="/sky?event=${e.id}">See it in Sky view</a>`}</p></div></div></section>`;
  if (live === 'launch' && e.rocket) more.push(['Rocket', esc(e.rocket)], ...(e.mission ? [['Mission', esc(e.mission.replace(/\?$/, ''))]] : []), ...(e.by ? [['Launched by', esc(e.by)]] : []), ['Launch site', esc(siteOf(e))], ...(e.here ? [['Distance', far(e.km)], ['Chance of being in view, before clouds', percent(e.p)]] : []));
  if (e.here && live !== 'launch') more.push(live === 'station' ? ['Highest point', `${Math.round(e.alt)}\u00b0 above the horizon, at ${clock(e.top)}`] : ['Direction and height', `${cap(e.dir)}, ${Math.round(e.alt)}\u00b0 above the horizon`]); if (e.w?.rate) more.push(['Meteors an hour at the best place', `About ${e.w.rate}`]); if (e.here && e.rate) more.push([`Meteors an hour ${inPlace()}`, `About ${Math.max(1, Math.round(e.rate))}`]);
  if (e.type === 'asteroid') more.push(['Closest distance', far(31632)]); if (e.sep !== undefined) more.push(['Distance in the sky', `${e.sep.toFixed(1)}\u00b0`]); if (e.kp !== undefined) more.push(['Storm strength (Kp)', `${e.kp} on a scale of 0 to 9`]); if (e.mag !== undefined) more.push(['Brightness', `Magnitude ${e.mag}`]); if (e.type === 'solar' && e.path && e.secs) more.push([e.kind === 'total' ? 'Longest total cover' : 'Longest ring', `${Math.floor(e.secs / 60)} min ${e.secs % 60} s`]); if (e.type === 'moon' && e.km) more.push(['Distance of the Moon', far(e.km)]);
  if (e.here && chanceOf(e) !== null) more.push([cloudAt(e.time) ? 'Chance through the clouds' : 'Usual chance through the clouds', percent(chanceOf(e))]);
  const steps = stages.length ? `<section><h2>Step by step</h2><ol class="steps">${stages.map(x => `<li class="${x.up ? '' : 'dim'}"><b>${clock(x.m)}</b>${x.name}${x.up ? '' : ', not visible'}</li>`).join('')}</ol></section>` : '';
  $('view').innerHTML = sheet(e, { ...((live === 'station' && !e.here || live === 'launch' && !e.t) ? { on: '', peak: 'Different for every place' } : { on: dayOf(e, true, true), peak: peakOf(e), soon: inDaysOf(e) }), ...(hasPhoto(e) ? { pic: photo(e, 1200, 560, { base: FILES.photos, sizes: '(max-width: 1240px) 100vw, 1192px', soon: true }), cap: photoCaption(e) } : { pic: art(look, 1200, 460), cap: caption(look) }), local, more, metric: unit() === 'km', after: `${live === 'launch' ? liftoffs(e) : ''}${steps}${next.length ? `<section class="wide"><h2>The next ones</h2>${rows(next.map(x => row(x, { say: true })))}</section>` : ''}`,
    acts: (live === 'station' && !e.here || live === 'launch' && !e.t) ? '' : `${live ? '' : `<button class="main" data-follow="${e.id}" aria-pressed="${follows(e.id)}">${follows(e.id) ? 'Following' : 'Follow'}</button>`}${e.here && !aurora && !dim ? `<a class="btn" href="/sky?event=${e.id}">Sky view</a>` : ''}${live === 'station' || live === 'launch' ? '' : `<a class="btn" href="/earth?event=${e.id}">Earth view</a>`}<button data-cal>Add to calendar</button>` });
  const keep = $('view').querySelector('[data-cal]'); if (keep) keep.onclick = () => calendar(e); if ($('ask')) $('ask').onclick = () => $('placeBtn').click();
}
