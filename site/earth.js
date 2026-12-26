// Earth view: a globe with night, city lights, the aurora and the events of a week on it. The map library, the land, the lights and the towns load with
// this view and with no other. What is drawn comes from world.js, so the shading, a clicked place and an event's page give the same answer.
import { $, DAY, HOUR, settings, change, place, storm, ask, esc, fmt, clock, date, placeAt, save, saved, visit, zone, footer } from './core.js';
import { auroraKp, auroraChance, chanceWord, clamp } from './rank.js';
import { SLIDERS, FULL, EXIT, PIN } from './icons.js';
import { fixed } from './world.js';

const MIN = 6e4, RAD = Math.PI / 180, WEEK = 7 * DAY, LIB = `${FILES.globe}/maplibre-gl`;
const START = { feed: true, night: true, lights: true, aurora: true, shade: true, names: true, borders: true, roads: true }, SWITCHES = { feed: 'Event panel', night: 'Day and night', lights: 'City lights', aurora: 'Aurora', shade: 'Shading: how good the view is', names: 'Place names', borders: 'Borders', roads: 'Roads' }, SPEEDS = [1, 2, 4];
const show = () => ({ ...START, ...settings.earth });
let map, home, from, to, t = Date.now(), list = [], picked = null, view = null, card = null, playing = 0, speed = 1, turnNo = 0, first = true, wide = null, wanted = null, went = false;

export function enter(url) { wanted = url.get('event'); first = true; went = false; t = Date.now(); }
export function leave() { if (!$('skyBox')) return; stop(); turnNo++; full(false); if (document.fullscreenElement) document.exitFullscreen(); card = picked = view = from = null; list = []; map?.remove(); map = home = null; footer(); $('view').innerHTML = ''; }
export function wait() { stop(); if (!$('skyBox')) build(); $('say').textContent = 'Loading the globe\u2026'; closeCard(); }
export async function load(current) {
  const ready = map ? null : globe(); if (first) from = dayStart(Date.now());
  if (wanted && first) { const e = (await ask('ids', [wanted]))[0]; if (e) from = dayStart(e.peak) - 3 * DAY; } if (!current()) return;
  await ready; if (!current() || !map) return; marker(); map.jumpTo({ center: place ? [place.lon, clamp(place.lat, -60, 60)] : [0, 20], zoom: base(), padding: room() }); await week(from); if (!current()) return; if (!wanted || !first) map.jumpTo({ zoom: base(), padding: room() });
  if (wanted && first) { const x = list.find(e => e.id === wanted); if (x) await pick(x); } first = false;
}
export function draw() { if (!map || !from) return; const s = show(); $('up').hidden = !s.feed; layers(); at(t); say(); if (storm?.series && !list.some(x => x.id === 'aurora')) feedList(list.filter(x => x.id !== 'aurora')); if (wanted === 'aurora' && !picked && storm?.series) { const a = list.find(x => x.id === 'aurora'); if (a && !went) { went = true; pick(a); } } map.triggerRepaint(); }
const dayStart = m => { const h = +new Intl.DateTimeFormat('en-US', { timeZone: zone(), hour: 'numeric', hourCycle: 'h23' }).format(m); return Math.floor(m / HOUR) * HOUR - h * HOUR; };

const full = on => { document.documentElement.classList.toggle('skyfull', on); $('fill').innerHTML = on ? EXIT : FULL; $('fill').title = on ? 'Exit full screen' : 'Full screen'; $('fill').setAttribute('aria-label', $('fill').title); };
document.addEventListener('fullscreenchange', () => { if ($('skyBox') && !document.fullscreenElement) full(false); });
addEventListener('keydown', ev => { if (!$('skyBox')) return; if (ev.key === 'Escape') { if (!$('card').hidden) closeCard(); else if (!$('switches').hidden) $('layers').click(); } });

function build() {
  $('view').innerHTML = `<div class="skymap earth" id="skyBox"><div id="globe"></div><div class="skysay"><h1 id="skyH">Earth view</h1><p id="say" role="status"></p></div>
<div class="skytools"><button id="layers" aria-label="Show or hide" title="Show or hide" aria-expanded="false" aria-controls="switches">${SLIDERS}</button><button id="fill" aria-label="Full screen" title="Full screen">${FULL}</button><button id="zin" aria-label="Zoom in">+</button><button id="zout" aria-label="Zoom out">\u2212</button></div><div id="switches" hidden></div><div id="card" role="region" aria-label="This place" hidden></div>
<div class="skybar"><div id="left"><ol id="up" aria-label="Events of the week"></ol><button id="big">Next big event</button></div><div class="skyrow"><button id="prev" aria-label="Week before">\u2039</button><b id="when"></b><button id="next" aria-label="Week after">\u203a</button><button id="play">Play</button><button id="speed" aria-label="Speed">1x</button><button id="now">This week</button><button id="whole" hidden>Whole week</button></div><input type="range" id="time" aria-label="Time"></div></div>`;
  $('switches').innerHTML = Object.entries(SWITCHES).map(([k, n]) => `<label><input type="checkbox" value="${k}" ${show()[k] ? 'checked' : ''}>${n}</label>`).join(''); $('switches').insertAdjacentHTML('beforeend', '<p class="credit">Map: <a href="https://openfreemap.org/">OpenFreeMap</a>, <a href="https://www.openmaptiles.org/">OpenMapTiles</a>, \u00a9 <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></p>'); footer($('switches'));
  $('switches').onchange = ev => change({ earth: { ...settings.earth, [ev.target.value]: ev.target.checked } });
  $('layers').onclick = () => { const o = $('switches').hidden; $('switches').hidden = !o; $('layers').setAttribute('aria-expanded', o); if (o) closeCard(); };
  $('fill').onclick = async () => { const on = !document.documentElement.classList.contains('skyfull'); full(on); try { if (on) await $('skyBox').requestFullscreen(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* the whole window is what there is */ } };
  $('zin').onclick = () => map?.zoomIn(); $('zout').onclick = () => map?.zoomOut(); $('time').oninput = () => { stop(); at(+$('time').value); }; $('play').onclick = () => playing ? stop() : play();
  $('speed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % 3]; $('speed').textContent = `${speed}x`; }; $('prev').onclick = () => week(from - WEEK); $('next').onclick = () => week(from + WEEK); $('now').onclick = () => week(dayStart(Date.now())); $('whole').onclick = () => unpick();
  $('up').onclick = ev => { const b = ev.target.closest('[data-i]'); if (b) pick(list[+b.dataset.i]); };
  $('big').onclick = async () => { const b = await ask('big', Math.max(t, picked?.peak ?? 0)); if (!b) return; await week(dayStart(b.peak) - 3 * DAY); const x = list.find(e => e.id === b.id); if (x) pick(x); };
}

/* ---- the week and its events ---- */
async function week(start) {
  stop(); closeCard(); const me = ++turnNo; from = start; to = start + WEEK; picked = view = null; $('whole').hidden = true; const got = await ask('during', from, to); if (me !== turnNo) return;
  const now = Date.now(); feedList(got); bar(from, to, 10 * MIN); at(now >= from && now < to ? now : got.length ? clamp(got[0].span[0], from, to) : from); layers();
}
function feedList(l) {
  const s = storm?.series; if (s?.length) { const a = [s[0].t, s.at(-1).t + 3 * HOUR]; if (a[1] > from && a[0] < to) l = [{ id: 'aurora', type: 'aurora', title: 'Aurora', span: a, here: !!storm.event?.here, peak: storm.event?.time ?? a[0] }, ...l]; } list = l.sort((a, b) => a.span[0] - b.span[0]);
  $('up').innerHTML = list.map((x, i) => `<li><button data-i="${i}" class="ev"><b>${esc(x.title)}</b> <span></span>${x.here ? `<i title="Can be seen from ${esc(place.name)}">${PIN}<em>${esc(place.name)}</em></i>` : ''}</button></li>`).join('') || '<li class="none">No events this week.</li>'; feed(); say();
}
function feed() {
  for (const b of $('up').querySelectorAll('[data-i]')) {
    const x = list[+b.dataset.i], on = t >= x.span[0] && t <= x.span[1], was = b.classList.contains('on'); b.classList.toggle('on', on); b.classList.toggle('new', on && !was && !!playing); b.classList.toggle('sel', picked === x);
    const s = b.querySelector('span'), n = on ? 'under way' : t < x.span[0] ? fmt(x.span[0], { weekday: 'short', hour: 'numeric' }) : 'over'; if (s.textContent !== n) s.textContent = n; if (on && !was && playing) b.scrollIntoView({ block: 'nearest' });
  }
}
function say() {
  const w = `${date(from + HOUR)} to ${date(to - HOUR)}`; $('skyH').textContent = picked ? picked.title : t >= from && Date.now() >= from && Date.now() < to ? 'This week' : `Week of ${fmt(from + HOUR, { month: 'short', day: 'numeric' })}`; if (!picked) return $('say').textContent = `${w}.`;
  $('say').textContent = picked.type === 'aurora' ? 'The green band is where the aurora is expected.' : picked.type === 'solar' ? view?.band ? `In the bright band, ${picked.kind === 'annular' ? 'you see a full ring of Sun' : 'the Sun is completely covered'}. The farther from it, the less is covered.` : view ? 'The brighter the shading, the more of the Sun is covered.' : '' : picked.type === 'moon' ? `A full moon can be seen from the whole night side.` : `The brighter the shading, the better the view.`;
}
function bar(a, b, step) { const i = $('time'); i.min = Math.ceil(a / step) * step; i.max = Math.floor(b / step) * step; i.step = step; i.style.setProperty('--night', 'linear-gradient(#33426a, #33426a)'); }
function at(m) { t = clamp(m, picked ? picked.span[0] : from, picked ? picked.span[1] : to); const i = $('time'); i.value = t; i.setAttribute('aria-valuetext', when()); $('when').textContent = when(); feed(); if (card) cardNow(); map?.triggerRepaint(); }
const when = () => `${fmt(t, { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock(t)}`;
// one steady speed for the whole bar: a week or an event takes about 40 seconds at 1x
function play() { const [a, b] = picked ? picked.span : [from, to]; if (t >= b - (b - a) / 200) at(a); $('play').textContent = 'Stop'; let last = performance.now(); const go = n => { const m = t + Math.min(100, n - last) * (b - a) / 40000 * speed; last = n; if (m >= b) { at(b); return stop(); } at(m); playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }
function stop() { cancelAnimationFrame(playing); playing = 0; if ($('play')) $('play').textContent = 'Play'; }

async function pick(x) {
  if (picked === x) return; stop(); closeCard(); if (!picked) wide = t; const me = ++turnNo; picked = x; view = null; $('whole').hidden = false; bar(...x.span, MIN); at(x.peak); say(); layers(); const v = x.type === 'aurora' ? null : await ask('view', x.id); if (me !== turnNo) return;
  view = v; layers(); say(); map.triggerRepaint(); const spot = x.type === 'solar' && x.lat !== undefined ? [x.lon, x.lat] : place && (x.here || !v || v.best[2] <= 0) ? [place.lon, place.lat] : !v ? [map.getCenter().lng, map.getCenter().lat] : [v.best[1], v.best[0]]; map.flyTo({ center: [spot[0], clamp(spot[1], -65, 65)], zoom: base(), padding: room(), speed: 1.1, essential: false });
}
function unpick() { turnNo++; stop(); picked = view = null; $('whole').hidden = true; closeCard(); bar(from, to, 10 * MIN); at(wide ?? t); layers(); say(); }

/* ---- the globe ---- */
// the room the globe has above the controls, and the zoom that fills it
const room = () => { const g = $('globe'), narrow = g.clientWidth <= 860; return { top: narrow ? 110 : 24, left: 0, right: 0, bottom: narrow ? Math.min($('skyBox').querySelector('.skybar').offsetHeight, g.clientHeight * .55) : 104 }; };
const base = () => { const g = $('globe'), r = room(); return clamp(Math.log2(Math.min(g.clientWidth - 16, g.clientHeight - r.top - r.bottom) / 512 * Math.PI), .4, 3); };
const kpAt = m => storm?.series?.find(x => m >= x.t && m < x.t + 3 * HOUR)?.kp ?? null;
async function globe() {
  if (!document.querySelector(`link[href="${LIB}.css"]`)) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${LIB}.css`; document.head.append(css); }
  const lib = await import(new URL(`${LIB}.mjs`, location.origin).href), font = ['Noto Sans Regular'], name = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], osm = { source: 'osm' }; if (!$('globe')) return;
  const place = (id, cls, min, max, size, color) => ({ id, type: 'symbol', ...osm, 'source-layer': 'place', minzoom: min, maxzoom: max, filter: ['in', ['get', 'class'], ['literal', cls]], layout: { 'text-field': name, 'text-font': font, 'text-size': size, 'text-max-width': 7, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 9] }, paint: { 'text-color': color, 'text-halo-color': '#070b16', 'text-halo-width': 1.3 } });
  home = { lib }; map = new lib.Map({
    container: 'globe', attributionControl: false, center: [0, 20], zoom: base(), minZoom: 0, maxZoom: 13, dragRotate: false, pitchWithRotate: false, doubleClickZoom: false,
    style: { version: 8, projection: { type: 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: { path: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
      layers: [
        // our own land and sea are under these (paint in the layers below); closer in, the exact coast takes over, once its tiles have come
        { id: 'near', type: 'background', minzoom: 4.5, layout: { visibility: 'none' }, paint: { 'background-color': '#34456a' } }, { id: 'water', type: 'fill', ...osm, 'source-layer': 'water', minzoom: 4.5, paint: { 'fill-color': '#142445' } },
        { id: 'borders', type: 'line', ...osm, 'source-layer': 'boundary', filter: ['all', ['<=', ['coalesce', ['get', 'admin_level'], 99], ['step', ['zoom'], 2, 3.5, 4]], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#6f82ad', 'line-width': ['case', ['<=', ['coalesce', ['get', 'admin_level'], 99], 2], 1, .6], 'line-opacity': .65 } },
        { id: 'roads', type: 'line', ...osm, 'source-layer': 'transportation', minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]], paint: { 'line-color': '#8b9bc2', 'line-opacity': .55, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, .5, 12, 2.4] } },
        { id: 'band', type: 'fill', source: 'path', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#ffd467', 'fill-opacity': .3 } }, { id: 'edge', type: 'line', source: 'path', paint: { 'line-color': '#ffd467', 'line-width': ['case', ['==', ['geometry-type'], 'Polygon'], 1.6, 1], 'line-opacity': ['case', ['==', ['geometry-type'], 'Polygon'], 1, .55] } },
        place('countries', ['country'], 1, 6, 13, '#c9d3ea'), place('cities', ['city'], 3.4, 14, 13, '#eef1f8'), place('towns', ['town'], 7, 14, 12, '#d5ddf0'), place('villages', ['village', 'hamlet'], 10, 14, 11, '#b8c3dd') ] },
  });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation?.(); map.on('error', () => {}); map.on('move', putCard);
  map.on('sourcedata', ev => { if (ev.sourceId === 'osm' && ev.tile && map.getLayer('near') && map.getZoom() > 4.5 && ev.tile.state === 'loaded') map.setLayoutProperty('near', 'visibility', 'visible'); });
  map.on('click', ev => { const p = ev.lngLat.wrap(); openCard(p.lat, p.lng); });
  const mine = map; await new Promise(ok => mine.once('style.load', ok)); if (map !== mine) return; map.addLayer(paint('ground'), 'near'); map.addLayer(paint('overlay'), 'band');
}
function layers() {
  if (!map?.getSource('path')) return; const s = show(), f = (type, coordinates) => ({ type: 'Feature', properties: {}, geometry: { type, coordinates } });
  map.getSource('path').setData({ type: 'FeatureCollection', features: view?.band ? [f('Polygon', [view.band.ring]), f('LineString', view.band.line)] : [] });
  for (const [k, ids] of Object.entries({ borders: ['borders'], roads: ['roads'], names: ['countries', 'cities', 'towns', 'villages'] })) for (const id of ids) map.setLayoutProperty(id, 'visibility', s[k] ? 'visible' : 'none');
}
function marker() { home.pin?.remove(); if (!place) return; const d = document.createElement('div'); d.className = 'homepin'; d.innerHTML = `${PIN}<b>${esc(place.name)}</b>`; home.pin = new home.lib.Marker({ element: d, anchor: 'bottom', opacityWhenCovered: '0' }).setLngLat([place.lon, place.lat]).addTo(map); }

// two layers worked out for each point on the graphics chip: the ground (land and sea, poles included), and over the map's own lines the day
// and night, city lights, the Moon's shadow, the view and the aurora
function paint(id) {
  const programs = {}, N = 96, pts = [], idx = []; for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) pts.push(x / N, -.45 + 1.9 * y / N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  let vb, ib, lights, grid, shown = null, white; const FRAG = `#version 300 es
precision highp float; in vec2 at; out vec4 color; uniform vec3 sun, moon, pole; uniform float ground, night, lit, near, kp, shade, solar; uniform sampler2D lamps, seen; const float PI = 3.14159265;
vec3 col = vec3(0.); float al = 0.; void over(vec3 c, float a) { col = mix(col, c, a); al = a + al * (1. - a); }
float covered(float s, float m, float d) { if (d >= s + m) return 0.; if (d <= abs(s - m)) return m >= s ? 1. : m * m / (s * s); float a = acos(clamp((d*d + s*s - m*m) / (2.*d*s), -1., 1.)), b = acos(clamp((d*d + m*m - s*s) / (2.*d*m), -1., 1.)); return (s*s*(a - sin(2.*a)/2.) + m*m*(b - sin(2.*b)/2.)) / (PI*s*s); }
// between the points of the grid along smooth curves, not straight lines (cubic, from five reads)
vec3 smoothly(vec2 p, vec2 size) { p -= .5; vec2 f = fract(p), i = floor(p) + .5; vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), m = b + c, q = c / m; vec3 t = vec3(0.);
  t += texture(seen, vec2(i.x + q.x, i.y - 1.) / size).rgb * m.x * a.y; t += texture(seen, vec2(i.x - 1., i.y + q.y) / size).rgb * a.x * m.y; t += texture(seen, vec2(i.x + q.x, i.y + q.y) / size).rgb * m.x * m.y; t += texture(seen, vec2(i.x + 2., i.y + q.y) / size).rgb * d.x * m.y; t += texture(seen, vec2(i.x + q.x, i.y + 2.) / size).rgb * m.x * d.y;
  return t / (m.x * a.y + a.x * m.y + m.x * m.y + d.x * m.y + m.x * d.y); }
void main() {
  float lon = (at.x - .5) * 2. * PI, lat = atan(sinh(PI * (1. - 2. * at.y))), F = .99664719 * .99664719; vec3 n = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)); float R = 6378.137 / sqrt(1. - (1. - F) * n.z * n.z); vec3 p = vec3(R * n.xy, R * F * n.z);
  if (ground > 0.) { color = vec4(mix(vec3(.078, .141, .271), vec3(.204, .271, .416), smoothstep(.3, .7, texture(lamps, vec2(lon / (2. * PI) + .5, (PI / 2. - lat) / PI)).r)), 1.); return; }
  vec3 toSun = sun - p; float h = dot(normalize(toSun), n), dark = smoothstep(.0, -.31, h), day = smoothstep(-.02, .12, h);
  if (night > 0.) { over(vec3(.60, .74, .92), .24 * day * night); over(vec3(.015, .025, .07), .66 * dark * night); }
  if (shade > 0.) { vec2 uv = vec2(lon / (2. * PI) + .5, (PI / 2. - lat) / PI); vec2 size = vec2(textureSize(seen, 0)); vec3 g = smoothly(vec2(uv.x * size.x + .5, uv.y * (size.y - 1.) + .5), size); float v = clamp(g.r, 0., 1.);
    if (solar > 0.) { float k = g.g * 5., w = fwidth(k); over(vec3(1., .83, .40), smoothstep(0., .03, v) * (.05 + .26 * v)); if (g.g > .1 && g.g < .9) over(vec3(1., .86, .5), .6 * smoothstep(0., .05, g.b) * (1. - smoothstep(.0, 1.6, abs(fract(k + .5) - .5) / max(w, 1e-4)))); }
    else over(vec3(1., .83, .40), .5 * v); }
  if (solar > 0.) { vec3 a = normalize(toSun), b = normalize(moon - p); float c = h > 0. ? covered(asin(695700. / length(toSun)), asin(1737.4 / length(moon - p)), length(a - b)) : 0.; over(vec3(.0, .0, .02), .72 * c); if (c > .985) over(vec3(0.), .9); }
  if (kp >= 0.) { float m = abs(asin(dot(n, pole))) * 180. / PI, e = 66.5 - 2.05 * kp, band = smoothstep(e - 3.5, e + 2., m) * (1. - smoothstep(e + 5., e + 13., m)), rays = .72 + .28 * sin(lon * 40. + sin(lon * 11.) * 3.); over(vec3(.27, .95, .60), .62 * band * rays * smoothstep(-.03, -.2, h)); }
  float lamp = lit * dark * (1. - near) * pow(texture(lamps, vec2(lon / (2. * PI) + .5, (PI / 2. - lat) / PI)).r, .8); color = vec4(col * al + vec3(1., .82, .52) * lamp * .9, al);
}`;
  const compile = (gl, sd) => { const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, `#version 300 es\n${sd.vertexShaderPrelude}\n${sd.define}\nin vec2 a_pos; out vec2 at; void main() { at = a_pos; gl_Position = projectTile(a_pos); }`)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(p, 0, 'a_pos'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const x = gl.getActiveUniform(p, i).name; u[x] = gl.getUniformLocation(p, x); } return { p, u }; };
  const params = (gl, wrap) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); };
  return { id, type: 'custom', renderingMode: '2d',
    onAdd(m, gl) {
      vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); ib = gl.createBuffer(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      lights = gl.createTexture(); grid = gl.createTexture(); for (const x of [lights, grid]) { gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); params(gl, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); } gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, lights); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); const c = document.createElement('canvas'), big = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096; c.width = big ? 4096 : 2048; c.height = c.width / 2; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); m.triggerRepaint(); }; im.src = id === 'ground' ? FILES.land : FILES.lights;
    },
    render(gl, a) {
      const { p, u } = programs[a.shaderData.variantName] ??= compile(gl, a.shaderData), d = a.defaultProjectionData, s = show(); gl.useProgram(p);
      if (view && shown !== view) { shown = view; const top = picked.type === 'solar' ? 1 : Math.max(.05, view.best[2]), b = new Float32Array(view.grid.length * 4); for (let i = 0; i < view.grid.length; i++) { b[4 * i] = clamp(view.grid[i] / top, 0, 1); if (view.deep) { b[4 * i + 1] = view.deep[i]; b[4 * i + 2] = view.high[i]; } } gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, grid); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, view.w, view.h, 0, gl.RGBA, gl.FLOAT, b); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
      const mat = (k, v) => u[k] && gl.uniformMatrix4fv(u[k], false, v), v4 = (k, v) => u[k] && v && gl.uniform4f(u[k], ...v); mat('u_projection_matrix', d.mainMatrix); mat('u_projection_fallback_matrix', d.fallbackMatrix); v4('u_projection_tile_mercator_coords', d.tileMercatorCoords); v4('u_projection_clipping_plane', d.clippingPlane); v4('u_projection_tile_origin', d.tileOrigin ?? [0, 0, 0, 0]); if (u.u_projection_tile_origin_position) gl.uniform2f(u.u_projection_tile_origin_position, ...(d.tileOriginPosition ?? [0, 0])); if (u.u_projection_transition) gl.uniform1f(u.u_projection_transition, d.projectionTransition);
      const kp = s.aurora ? kpAt(t) : null, one = (k, v) => gl.uniform1f(u[k], v), isSun = picked?.type === 'solar'; gl.uniform3f(u.sun, ...fixed('Sun', t)); gl.uniform3f(u.moon, ...fixed('Moon', t)); gl.uniform3f(u.pole, Math.cos(80.8 * RAD) * Math.cos(72.7 * RAD), -Math.cos(80.8 * RAD) * Math.sin(72.7 * RAD), Math.sin(80.8 * RAD));
      one('ground', id === 'ground' ? 1 : 0); one('night', s.night ? 1 : 0); one('lit', s.lights ? 1 : 0); one('near', clamp((map.getZoom() - 5) / 3, 0, 1)); one('kp', kp ?? -1); one('shade', s.shade && view && picked ? 1 : 0); one('solar', isSun ? 1 : 0); gl.uniform1i(u.lamps, 0); gl.uniform1i(u.seen, 1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, grid); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lights); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
    } };
}

/* ---- the card of a clicked place ---- */
const sunUp = (lat, lon, m) => { const s = fixed('Sun', m), n = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]; return Math.asin((s[0] * n[0] + s[1] * n[1] + s[2] * n[2]) / Math.hypot(...s)) / RAD; };
const minutes = s => s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
async function openCard(lat, lon) {
  stop(); $('switches').hidden = true; const me = card = { lat, lon }; $('card').innerHTML = '<h2>Finding the place\u2026</h2>'; $('card').hidden = false; putCard();
  const [p, e] = await Promise.all([placeAt(lat, lon), picked?.type === 'aurora' ? null : ask('spot', lat, lon, picked ? [picked.id] : list.filter(x => x.id !== 'aurora').map(x => x.id))]); if (card !== me) return; Object.assign(card, { p, e }); cardBody(); const { naming, ...rest } = p, named = await naming; if (card !== me) return; card.p = named ?? rest; card.done = true; cardBody();
}
function cardBody() {
  const { p, e } = card, kind = !picked && e ? '<p class="meta">Best here this week</p>' : ''; let what = '';
  if (picked?.type === 'aurora') what = '<p id="glow"></p>'; else if (e && (e.here || picked)) what = `${kind}<h3><a href="/event/${e.id}">${e.title}</a></h3><p>${e.lasts ? `The Sun is ${e.seen === 'total' ? 'completely covered' : 'a full ring'} for ${minutes(e.lasts)}.` : e.here ? e.note ? `${e.note}.` : e.why : 'It cannot be seen here.'}</p>${e.here ? `<p class="meta">${fmt(e.time, { weekday: 'short', month: 'short', day: 'numeric', timeZone: p.tz })}, ${fmt(e.time, { hour: 'numeric', minute: '2-digit', timeZone: p.tz })} there</p>` : ''}`; else what = '<p>No events can be seen here this week.</p>';
  $('card').innerHTML = `<button id="cardX" aria-label="Close">\u00d7</button><h2>${esc(p.name)}</h2><p class="meta">${p.label !== p.name ? `${esc(p.label.split(', ').slice(1).join(', '))}. ` : ''}</p>${what}<p class="meta" id="there"></p><div class="acts"><button class="main" id="goSky">See the sky here</button><button id="addIt">${saved(p) ? 'Added' : 'Add this place'}</button></div><p class="meta" id="addSay" role="status"></p>`;
  $('cardX').onclick = closeCard; $('goSky').onclick = () => visit(p, e?.here ? `/sky?event=${e.id}` : '/sky'); $('addIt').onclick = () => { if (save(p)) $('addIt').textContent = 'Added'; else $('addSay').textContent = 'There is room for 5 favorites. Remove one in the location box first.'; }; cardNow(); putCard();
}
// what is true there at the moment shown
function cardNow() {
  if (!card?.p || !$('there')) return; const { p } = card, h = sunUp(p.lat, p.lon, t); $('there').textContent = `At this moment: ${fmt(t, { weekday: 'short', timeZone: p.tz })} ${fmt(t, { hour: 'numeric', minute: '2-digit', timeZone: p.tz })}, ${h > 0 ? 'day' : h > -6 ? 'twilight' : h > -18 ? 'nearly dark' : 'dark'}.`;
  if ($('glow')) { const kp = kpAt(t); $('glow').textContent = kp === null ? 'There is no storm forecast for this moment.' : `${chanceWord(auroraChance(kp, auroraKp(p.lat, p.lon)))} at this moment${h > -6 ? ', but the sky is not dark' : ''}.`; }
}
function putCard() {                                           // beside the point clicked, and gone while that point is behind the globe
  if (!card || !map) return; const el = $('card'), c = map.getCenter(), W = $('skyBox').clientWidth, H = $('skyBox').clientHeight, a = c.lat * RAD, b = card.lat * RAD, turned = Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((card.lon - c.lng) * RAD) < .12, q = map.project([card.lon, card.lat]), w = el.offsetWidth, h = el.offsetHeight; el.style.visibility = turned && map.getZoom() < 5 && W > 860 ? 'hidden' : '';
  el.style.left = `${clamp(q.x + 24 + w <= W - 12 ? q.x + 24 : q.x - 24 - w, 12, Math.max(12, W - w - 12))}px`; el.style.top = `${clamp(q.y - 44, 12, Math.max(12, H - h - 12))}px`;
}
function closeCard() { card = null; if ($('card')) $('card').hidden = true; }
