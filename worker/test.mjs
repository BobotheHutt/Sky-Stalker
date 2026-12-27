// Runs the Worker in Cloudflare's own runtime on this machine (Miniflare), with stand-ins for NOAA and OpenStreetMap: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
const H = 36e5, forecast = (kp = 3) => Array.from({ length: 40 }, (_, i) => ({ time_tag: new Date(Math.floor(Date.now() / (3 * H)) * 3 * H + (i - 20) * 3 * H).toISOString().slice(0, 19), kp: i === 25 ? kp : 2.33, observed: i > 20 ? 'predicted' : 'observed', noaa_scale: null }));
let noaa = () => Response.json(forecast()), osm = () => Response.json({ address: { city: 'Luxor', state: 'Luxor Governorate', country: 'Egypt', country_code: 'eg' } }), asked = [], agent;
const start = (vars = {}) => new Miniflare(convertV4MiniflareOptions({ modules: true, script: readFileSync(new URL('index.js', import.meta.url), 'utf8'), compatibilityDate: '2026-11-01', r2Buckets: ['DATA'], durableObjects: { NAMER: { className: 'Namer', useSQLite: true } }, ratelimits: { LIMIT: { namespace_id: '1', simple: { limit: 6, period: 60 } } }, bindings: { AGENT: 'test', NAMES_A_DAY: '5000', LINE: '8', ...vars },
  outboundService: async r => { if (r.url.includes('api.github.com')) { started.push([r.url.split('/').at(-2), r.method, r.headers.get('authorization'), await r.text()]); return new Response(null, { status: github }); } if (r.url.includes('swpc.noaa.gov')) return noaa(); if (r.url.includes('thespacedevs')) { rockets.push(r.url); return space(); } asked.push([Date.now(), r.url]); agent = r.headers.get('user-agent'); return osm(); } }));
let n = 0; const test = async (name, f) => { await f(); n++; console.log('ok', name); };
const started = [], rockets = []; let github = 204;
const lift = (h, o = {}) => ({ id: `r${h}`, net: new Date(Date.now() + h * H).toISOString(), window_end: null, net_precision: { name: 'Minute' }, status: { abbrev: 'Go' }, rocket: { configuration: { name: 'Falcon 9' } }, mission: null, pad: { latitude: 34.632, longitude: -120.611, location: { name: 'Vandenberg SFB, CA, USA' }, country: { alpha_2_code: 'US' } }, ...o });
let space = () => Response.json({ results: [lift(40), lift(20), lift(30, { net_precision: { name: 'Month' } }), lift(25, { pad: { latitude: null, longitude: null } }), lift(-5)] });
let mf = start(), get = (p, ip = '1.1.1.1') => mf.dispatchFetch(`https://api.skystalker.net${p}`, { headers: { 'cf-connecting-ip': ip } }), tick = async () => (await mf.getWorker()).scheduled({ cron: '*/5 * * * *' }), file = async () => { const o = await (await mf.getR2Bucket('DATA')).get('live/aurora.json'); return o && { ...await o.json(), etag: o.uploaded.getTime(), cache: o.httpMetadata.cacheControl }; };

await test('Before the first run nothing is claimed', async () => { assert.equal((await (await get('/health')).json()).ok, false); });
await test('The forecast is saved small, and only again when it changes', async () => {
  await tick(); const a = await file(); assert.equal(a.kp.length, 27); assert.deepEqual(a.kp.map(x => x.length), a.kp.map(() => 3)); assert.ok(a.kp.at(-1)[0] * H > Date.now()); assert.equal(a.cache, 'public, max-age=120'); assert.equal((await (await get('/health')).json()).ok, true);
  await tick(); assert.equal((await file()).checked, a.checked); noaa = () => Response.json(forecast(7)); await tick(); const b = await file(); assert.notEqual(b.checked, a.checked); assert.ok(b.kp.some(x => x[1] === 7));
});
await test('When NOAA fails or sends nonsense, the last good forecast stays', async () => {
  const a = await file(); for (const bad of [() => new Response('down', { status: 503 }), () => new Response('<html>'), () => Response.json({}), () => Response.json([]), () => Response.json([{ time_tag: 'x', kp: 1 }]), () => Response.json(forecast().map(x => ({ ...x, kp: null }))), () => Response.json(forecast(42)), () => Response.json(forecast().slice(0, 10))]) { noaa = bad; await tick().catch(() => {}); assert.deepEqual(await file(), a); }
});
await test('Launches: the ones with a known time are kept, soonest first, asked for at most every half hour, and the last good list stays', async () => {
  const list = async () => (await (await mf.getR2Bucket('DATA')).get('live/launches.json')).json(), a = await list(); assert.deepEqual(a.launches.map(x => x.id), ['r20', 'r40']); assert.equal(a.launches[0].rocket, 'Falcon 9'); assert.equal(a.launches[0].site, 'Vandenberg SFB, CA, USA');
  noaa = () => Response.json(forecast()); const n = rockets.length; await tick(); assert.equal(rockets.length, n); assert.equal(n, 1); await (await mf.getR2Bucket('DATA')).delete('live/launches.json'); for (const bad of [() => new Response('slow down', { status: 429 }), () => Response.json({ detail: 'no' })]) { space = bad; assert.equal((await tick()).outcome, 'ok'); assert.equal(await (await mf.getR2Bucket('DATA')).get('live/launches.json'), null); }
});
await test('A place is asked for once, and kept for its neighbors', async () => {
  const r = await get('/place?lat=25.70&lon=32.64'); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { name: 'Luxor', state: 'Luxor Governorate', cc: 'EG' }); assert.equal(r.headers.get('access-control-allow-origin'), 'https://skystalker.net'); assert.match(r.headers.get('cache-control'), /max-age=2592000/);
  await (await get('/place?lat=25.70&lon=32.64')).json(); await (await get('/place?lat=25.705&lon=32.645')).json(); assert.equal(asked.length, 1); assert.equal(agent, 'test'); assert.ok(await (await mf.getR2Bucket('DATA')).get('names/25.70_32.64.json'));
});
await test('A point is asked about within 1.6 km of where it is', async () => { asked = []; await (await get('/place?lat=36.013&lon=-5.603')).json(); const u = new URL(asked[0][1]); assert.ok(Math.hypot(+u.searchParams.get('lat') - 36.013, (+u.searchParams.get('lon') + 5.603) * .81) * 111 < 1.6); });
await test('Open sea has no name, and that is remembered too', async () => { osm = () => Response.json({ error: 'Unable to geocode' }); asked = []; assert.equal((await (await get('/place?lat=0.004&lon=-30')).json()).name, null); await (await get('/place?lat=-0.004&lon=-30')).json(); assert.equal(asked.length, 1); });
await test('Many at once are asked no faster than one a second, and the same place only once', async () => {
  osm = () => Response.json({ address: { town: 'Somewhere', country_code: 'us' } }); asked = []; const r = await Promise.all(['40', '41', '42', '40'].map((l, i) => get(`/place?lat=${l}&lon=-100`, `2.2.2.${i}`))); assert.ok(r.every(x => x.status === 200)); assert.equal(asked.length, 3); for (let i = 1; i < 3; i++) assert.ok(asked[i][0] - asked[i - 1][0] >= 1050, asked[i][0] - asked[i - 1][0]);
});
await test('A failure is not remembered', async () => { osm = () => new Response('busy', { status: 429 }); assert.equal((await get('/place?lat=50&lon=10', '3.3.3.3')).status, 503); osm = () => Response.json({ address: { village: 'Back', country_code: 'de' } }); assert.equal((await (await get('/place?lat=50&lon=10', '3.3.3.3')).json()).name, 'Back'); });
await test('Bad requests are refused', async () => { for (const p of ['/place', '/place?lat=95&lon=0', '/place?lat=a&lon=b']) assert.equal((await get(p)).status, 400); assert.equal((await get('/')).status, 404); assert.equal((await mf.dispatchFetch('https://api.skystalker.net/place', { method: 'POST' })).status, 405); });
await test('One address cannot ask for new names without end', async () => { osm = () => new Response('busy', { status: 500 }); const s = await Promise.all(Array.from({ length: 16 }, async (_, i) => (await get(`/place?lat=${-10 - i}&lon=20`, '4.4.4.4')).status)); const no = s.filter(x => x === 429).length; assert.ok(no >= 4 && no <= 10, s.join()); assert.ok(s.every(x => x === 429 || x === 503)); });      // 6 a minute; 16 at once are over it even when the minute turns between them
await test('The jobs at GitHub are started on time, only with a token, and a refusal does not stop the aurora', async () => {
  noaa = () => Response.json(forecast(5)); const at = async t => (await mf.getWorker()).scheduled({ cron: '*/5 * * * *', scheduledTime: new Date(t) }); await at('2026-12-26T11:25:00Z'); assert.equal(started.length, 0);
  await mf.dispose(); mf = start({ GH_TOKEN: 'secret' }); for (const t of ['2026-12-26T11:20:00Z', '2026-12-26T10:25:00Z', '2026-12-26T11:25:00Z', '2026-12-26T11:45:00Z']) await at(t);
  assert.deepEqual(started, [['clouds.yml', 'POST', 'Bearer secret', '{"ref":"main"}'], ['satellite.yml', 'POST', 'Bearer secret', '{"ref":"main"}']]); github = 401; const r = await at('2026-12-26T12:45:00Z'); assert.equal(r.outcome, 'ok'); assert.ok((await file()).kp.length);
});
await mf.dispose(); mf = start({ NAMES_A_DAY: '1', LINE: '2' }); osm = () => Response.json({ address: { city: 'One', country_code: 'us' } }); asked = [];
await test('It stops for the day at its limit, and a long line is turned away', async () => { assert.equal((await get('/place?lat=1&lon=1')).status, 200); assert.equal((await get('/place?lat=2&lon=1')).status, 503); assert.equal((await get('/place?lat=1&lon=1')).status, 200); assert.equal(asked.length, 1); });
await mf.dispose(); console.log(n, 'passed');
