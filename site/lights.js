// How much brighter than a natural one the night sky is at a place, from city lights: 1 for none, about 75 for downtown Los Angeles. One world file, made by
// pipeline/lights.py, which says what is in it; a page reads the 289 bytes around its place, once, and keeps the answer
const FILE = 'lights-2021.bin', NORTH = 87.37291676565, WEST = -180.00208333335, STEP = 1 / 30, SIDE = 16, ACROSS = 675, DOWN = 281, SIZE = (SIDE + 1) ** 2;
export const seat = (lat, lon) => { const y = (NORTH - lat) / STEP - .5, x = (((lon - WEST) % 360 + 360) % 360) / STEP - .5, a = Math.floor(y / SIDE), b = Math.floor(Math.max(0, x) / SIDE); return y < 0 || a >= DOWN || b >= ACROSS ? null : { from: (a * ACROSS + b) * SIZE, y: y - a * SIDE, x: Math.max(0, x) - b * SIDE }; };
export function read(at, v) { const j = Math.min(SIDE - 1, Math.floor(at.y)), i = Math.min(SIDE - 1, Math.floor(at.x)), a = at.y - j, b = at.x - i, q = (p, r) => v[(j + p) * (SIDE + 1) + i + r]; return 10 ** (((q(0, 0) * (1 - b) + q(0, 1) * b) * (1 - a) + (q(1, 0) * (1 - b) + q(1, 1) * b) * a) / 80); }
const KEY = 'skystalker-lights';
export async function glowAt({ lat, lon }, base) {
  const id = `${lat.toFixed(3)},${lon.toFixed(3)}`; let kept = {}; try { kept = JSON.parse(localStorage[KEY] ?? '{}'); } catch { /* nothing kept */ } if (kept[id]) return kept[id];
  const at = seat(lat, lon); if (!at) return 1; const r = await fetch(`${base}/live/${FILE}`, { headers: { range: `bytes=${at.from}-${at.from + SIZE - 1}` }, signal: AbortSignal.timeout(1500) }); if (r.status !== 206) { r.body?.cancel(); throw new Error(`lights: ${r.status}`); }
  const glow = Math.round(read(at, new Uint8Array(await r.arrayBuffer())) * 100) / 100; try { localStorage[KEY] = JSON.stringify(Object.fromEntries([[id, glow], ...Object.entries(kept)].slice(0, 20))); } catch { /* not kept */ } return glow;
}
