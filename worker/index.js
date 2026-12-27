// api.skystalker.net (Cloudflare Worker). Its jobs:
//  - every 5 minutes, NOAA's forecast of the planetary K index becomes one small file in R2 (live/aurora.json). Visitors read that file from
//    data.skystalker.net through Cloudflare's cache, never through this Worker, so their number costs nothing here or at NOAA.
//  - every half hour, the rocket launches of the next two weeks from Launch Library, the same way (live/launches.json). It asks to be copied like this
//    and not called by visitors, and allows 15 questions an hour.
//  - GET /place?lat=&lon= names a point on the Earth. A name is asked of OpenStreetMap once and kept in R2 for everyone after.
// When a source fails, what was saved before stays, and it says when it was made.
import { DurableObject } from 'cloudflare:workers';

const KP = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', OSM = 'https://nominatim.openstreetmap.org/reverse', HOUR = 36e5;
const SITE = 'https://skystalker.net', head = { 'access-control-allow-origin': SITE, vary: 'origin', 'x-robots-tag': 'noindex' };
const reply = (body, status = 200, keep = 'no-store') => new Response(JSON.stringify(body), { status, headers: { ...head, 'content-type': 'application/json', 'cache-control': keep } });

/* ---- the aurora ---- */
// NOAA's list as [hours since 1970, Kp, 1 when it is a forecast], from a day back; null when it is not what is expected
export function readKp(list, now) {
  if (!Array.isArray(list)) return null; const out = [];
  for (const x of list) { const t = Date.parse(`${x?.time_tag}Z`), kp = Number(x?.kp); if (!Number.isFinite(t) || x.kp === null || !Number.isFinite(kp) || kp < 0 || kp > 9) return null; if (t > now - 24 * HOUR) out.push([t / HOUR, Math.round(kp * 100) / 100, x.observed === 'predicted' ? 1 : 0]); }
  out.sort((a, b) => a[0] - b[0]); return out.length > 3 && out.at(-1)[0] * HOUR > now ? out : null;
}
export async function aurora(env, now = Date.now()) {
  const r = await fetch(KP, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`NOAA answered ${r.status}`);
  const kp = readKp(await r.json(), now); if (!kp) throw new Error('NOAA sent something other than the forecast'); const made = Date.parse(r.headers.get('last-modified')) || now, mark = JSON.stringify(kp), old = await env.DATA.get('live/aurora.json');
  // written when the numbers change, and once an hour besides, so that its age tells whether this still runs
  if (old) { const o = await old.json().catch(() => null); if (o && JSON.stringify(o.kp) === mark && now - o.checked < HOUR - 6e4) return 'same'; }
  await env.DATA.put('live/aurora.json', JSON.stringify({ made, checked: now, source: 'NOAA Space Weather Prediction Center', kp }), { httpMetadata: { contentType: 'application/json', cacheControl: 'public, max-age=120' } }); return 'written';
}

/* ---- rocket launches ---- */
const LAUNCHES = 'https://ll.thespacedevs.com/2.3.0/launches/upcoming/', HALF = HOUR / 2, SURE = { Second: 2, Minute: 2, Hour: 1 };
// the ones whose time is known to the hour or better: when, what, from where; null when it is not the list that is expected
export function readLaunches(j, now) {
  if (!Array.isArray(j?.results)) return null; const out = [];
  for (const x of j.results) {
    const t = Date.parse(x?.net), lat = Number(x?.pad?.latitude), lon = Number(x?.pad?.longitude), sure = SURE[x?.net_precision?.name]; if (!x?.id || !sure || !Number.isFinite(t) || t < now - HOUR || !(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || x.pad.latitude === null) continue;
    out.push({ id: String(x.id), t, end: Date.parse(x.window_end) || t, sure, go: x.status?.abbrev === 'Go', rocket: x.rocket?.configuration?.name ?? 'rocket', mission: x.mission?.name ?? null, by: x.launch_service_provider?.name ?? null, site: x.pad.location?.name ?? null, cc: x.pad.country?.alpha_2_code ?? null, lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 });
  }
  return out.sort((a, b) => a.t - b.t);
}
export async function launches(env, now = Date.now()) {
  const old = await env.DATA.head('live/launches.json'); if (old && now - old.uploaded.getTime() < HALF - 6e4) return 'launches: fresh';
  const r = await fetch(`${LAUNCHES}?limit=20&mode=normal&hide_recent_previous=true&net__lte=${new Date(now + 14 * 24 * HOUR).toISOString().slice(0, 19)}Z`, { headers: { 'user-agent': 'launch-cache/1.0' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`Launch Library answered ${r.status}`);
  const list = readLaunches(await r.json(), now); if (!list) throw new Error('Launch Library sent something other than launches');
  await env.DATA.put('live/launches.json', JSON.stringify({ checked: now, source: 'Launch Library, The Space Devs', launches: list }), { httpMetadata: { contentType: 'application/json', cacheControl: 'public, max-age=300' } }); return `launches: ${list.length}`;
}

/* ---- the jobs at GitHub: its own schedule runs hours late or not at all, so they are started from here ---- */
const REPO = 'https://api.github.com/repos/BobotheHutt/sky-stalker/actions/workflows';
// clouds after each of NOAA's four runs, the satellite once an hour when its image is out, the space station's path four times a day
export function due(t) { const d = new Date(t), h = d.getUTCHours(), m = d.getUTCMinutes(); return [...(m === 45 ? ['satellite.yml'] : []), ...(h % 6 === 5 && m === 25 ? ['clouds.yml'] : []), ...(h % 6 === 2 && m === 15 ? ['station.yml'] : [])]; }
export async function start(env, file) {
  if (!env.GH_TOKEN) return `${file}: no token`;
  const r = await fetch(`${REPO}/${file}/dispatches`, { method: 'POST', headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'SkyStalker', 'x-github-api-version': '2022-11-28' }, body: '{"ref":"main"}', signal: AbortSignal.timeout(15000) }); r.body?.cancel(); if (!r.ok) throw new Error(`${file}: GitHub answered ${r.status}`); return `${file} started`;
}

/* ---- names of places ---- */
const cell = v => (Math.round(v * 50) / 50 + 0).toFixed(2);      // squares of 0.02 degrees, about 2 km: larger ones put towns on the coast into the sea
export const nameKey = (lat, lon) => `names/${cell(lat)}_${cell(((lon + 540) % 360) - 180)}.json`;
export function readName(a) { if (!a) return { name: null }; const name = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? a.state ?? a.country ?? null; return { name, state: a.state ?? null, cc: a.country_code?.toUpperCase() ?? null }; }

// One object for the whole world stands in line at OpenStreetMap: at most one question a second (its rule), and so many a day
export class Namer extends DurableObject {
  line = Promise.resolve(); waiting = 0; asked = new Map(); last = 0;
  async lookUp(lat, lon) {
    const key = nameKey(lat, lon), same = this.asked.get(key); if (same) return same; if (this.waiting >= +this.env.LINE) return null;
    this.waiting++; const p = this.line = this.line.then(() => this.ask(key, lat, lon)).catch(e => { console.error('name:', e.message); return null; }).finally(() => { this.waiting--; this.asked.delete(key); }); this.asked.set(key, p); return p;
  }
  async ask(key, lat, lon) {
    const had = await this.env.DATA.get(key); if (had) return had.json();
    const day = new Date().toISOString().slice(0, 10), c = await this.ctx.storage.get('count'), n = c?.day === day ? c.n : 0; if (n >= +this.env.NAMES_A_DAY) return null; await this.ctx.storage.put('count', { day, n: n + 1 });
    const wait = this.last + 1100 - Date.now(); if (wait > 0) await new Promise(ok => setTimeout(ok, wait)); this.last = Date.now();
    const r = await fetch(`${OSM}?format=jsonv2&addressdetails=1&zoom=10&accept-language=en&lat=${cell(lat)}&lon=${cell(lon)}`, { headers: { 'user-agent': this.env.AGENT }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(`OpenStreetMap answered ${r.status}`);
    const j = await r.json(); if (!j.address && !/unable to geocode/i.test(j.error ?? '')) throw new Error('OpenStreetMap sent something other than a place'); const out = readName(j.address);
    await this.env.DATA.put(key, JSON.stringify(out), { httpMetadata: { contentType: 'application/json' } }); return out;
  }
}
async function place(url, request, env, ctx) {
  const lat = parseFloat(url.searchParams.get('lat')), lon = parseFloat(url.searchParams.get('lon')); if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return reply({ error: 'lat and lon are needed' }, 400);
  const key = nameKey(lat, lon), at = new Request(`${url.origin}/${key}`), kept = await caches.default.match(at); if (kept) return kept;
  const saved = await env.DATA.get(key); let out = saved ? await saved.json() : null;
  if (!out) { if (!(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? '' })).success) return reply({ error: 'too many at once' }, 429); out = await env.NAMER.getByName('world').lookUp(lat, lon); }
  if (!out) return reply({ error: 'no name just now' }, 503); const r = reply(out, 200, 'public, max-age=2592000'); ctx.waitUntil(caches.default.put(at, r.clone())); return r;
}

export default {
  async scheduled(event, env) { const jobs = [aurora(env), launches(env), ...due(event.scheduledTime).map(f => start(env, f))], done = await Promise.allSettled(jobs); console.log('aurora, jobs:', ...done.map(d => d.value ?? d.reason?.message)); if (done[0].status === 'rejected') throw done[0].reason; },
  async fetch(request, env, ctx) {
    const url = new URL(request.url); if (request.method !== 'GET') return reply({ error: 'GET only' }, 405);
    try {
      if (url.pathname === '/place') return await place(url, request, env, ctx);
      if (url.pathname === '/health') { const o = await env.DATA.get('live/aurora.json'), a = o && await o.json(); return reply({ ok: !!a && Date.now() - a.checked < 2 * HOUR, aurora: a && { made: new Date(a.made).toISOString(), checked: new Date(a.checked).toISOString() } }); }
      return reply({ error: 'nothing here' }, 404);
    } catch (e) { console.error(url.pathname, e.message); return reply({ error: 'not available' }, 503); }
  },
};
