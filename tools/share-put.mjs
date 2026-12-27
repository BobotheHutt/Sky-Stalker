// Puts the new share pictures into R2 and, last, the list of what is there: node tools/share-put.mjs <folder>. Needs CLOUDFLARE_API_TOKEN.
// Cloudflare takes 1,200 calls in 5 minutes from an account, for everything together, so this stays at 3 a second.
import { readFileSync, readdirSync } from 'node:fs';
const folder = process.argv[2], api = 'https://api.cloudflare.com/client/v4/accounts', headers = { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` }, wait = ms => new Promise(r => setTimeout(r, ms));
const accounts = await (await fetch(api, { headers })).json(), account = accounts.result?.[0]?.id; if (!account) throw new Error(`no account: ${JSON.stringify(accounts.errors)}`);
async function put(name, type, cache) {
  for (let n = 0; ; n++) { const r = await fetch(`${api}/${account}/r2/buckets/skystalker-data/objects/share/1/${name}`, { method: 'PUT', headers: { ...headers, 'content-type': type, 'cache-control': cache }, body: readFileSync(`${folder}/${name}`) }).catch(e => ({ status: e.message })); if (r.ok) return; if (n === 4) throw new Error(`${name}: ${r.status} ${await r.text?.()}`); await wait(r.status === 429 ? 60000 : 2000 * 2 ** n); }
}
const files = readdirSync(folder).filter(f => f.endsWith('.jpg')), going = []; for (const f of files) { going.push(put(f, 'image/jpeg', 'public, max-age=86400')); await wait(340); }
await Promise.all(going); await put('list.json', 'application/json', 'public, max-age=60'); console.log(`${files.length} pictures put`);
