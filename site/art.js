// The picture of an event, drawn from the event's own numbers: the sky's color from the Sun's height, the thing itself at its height
// above the horizon, distances to scale, one streak for each meteor expected in an hour.
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), f = x => (Math.round(x * 10) / 10).toString();
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), rgb = c => `rgb(${c})`;
const SKY = [[-18, [7, 11, 26], [24, 34, 62]], [-12, [11, 18, 44], [44, 56, 98]], [-6, [24, 38, 84], [150, 104, 122]], [0, [58, 92, 152], [232, 164, 112]], [10, [70, 124, 188], [172, 204, 224]]];
function sky(sun) { const s = clamp(sun, -18, 10); let i = 1; while (SKY[i][0] < s) i++; const t = (s - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]); return [1, 2].map(k => mix(SKY[i - 1][k], SKY[i][k], t)); }
const seeded = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, seedOf = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;
const TINT = { Mercury: '#d9cfc4', Venus: '#fff8dc', Mars: '#ff9d6c', Jupiter: '#ffe9c4', Saturn: '#f3d99c' };
let uid = 0;

// a soft glow that fades to nothing
const glow = (x, y, R, c, o) => { const id = `g${++uid}`; return `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${o * .4}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" fill="url(#${id})"/>`; };
const dot = (x, y, r, c) => `${glow(x, y, r * 6, c, .6)}<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/>`;
// a disc lit on one side; turn is the direction of the light, clockwise from straight up
const lit = (x, y, R, part, turn, c, dark) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(turn - 90)})"><circle r="${f(R)}" fill="${dark}"/><path fill="${c}" d="M0 ${f(-R)}A${f(R)} ${f(R)} 0 0 1 0 ${f(R)}A${f(Math.abs(2 * part - 1) * R)} ${f(R)} 0 0 ${part < .5 ? 0 : 1} 0 ${f(-R)}z"/></g>`;
const land = (W, H, r, h) => { let d = `M0 ${H}`, y; for (let i = 0; i <= 60; i++) { const x = i / 60; y = H - h * (.55 + .28 * Math.sin(x * 5 + r) + .14 * Math.sin(x * 13 + r * 2) + (i % 2 ? .1 : 0) * (Math.sin(x * 9 + r) > 0 ? 1 : 0)); d += `L${f(x * W)} ${f(y)}`; } return `<path d="${d}L${W} ${H}z" fill="#060a12"/>`; };
const maria = (x, y, R) => [[-.35, -.35, .28], [.2, -.3, .22], [.42, -.02, .17], [-.5, .1, .24], [-.1, .3, .15]].map(([a, b, r]) => `<circle cx="${f(x + a * R)}" cy="${f(y + b * R)}" r="${f(r * R)}" fill="#8b8472" opacity=".22"/>`).join('');

const DRAW = {
  solar(e, W, H, id, away) {
    const R = H * .27, x = W * .5, y = H * .47, z = away ? { sun: 1, moon: e.kind === 'annular' ? .94 : 1.03, d: 0, turn: 0 } : e.sizes, k = z.moon / z.sun, total = z.d < z.moon - z.sun, a = z.turn * RAD, q = z.d / z.sun * R;
    const rays = total ? Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 6.283 + .2 * Math.sin(i * 5), l = R * (1.25 + .75 * Math.cos(t) ** 2 * (.7 + .3 * Math.sin(i * 2.7))), c = Math.cos(t), s = Math.sin(t), w = R * .28; return `M${f(x + c * R * .9 + s * w)} ${f(y + s * R * .9 - c * w)}Q${f(x + c * R * 1.2)} ${f(y + s * R * 1.2)} ${f(x + c * l)} ${f(y + s * l)}Q${f(x + c * R * 1.2)} ${f(y + s * R * 1.2)} ${f(x + c * R * .9 - s * w)} ${f(y + s * R * .9 + c * w)}z`; }).join('') : '';
    return `<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f(R * .05)}"/></filter><radialGradient id="${id}c"><stop offset=".45" stop-color="#eef3ff" stop-opacity=".85"/><stop offset="1" stop-color="#9fb4e6" stop-opacity="0"/></radialGradient><clipPath id="${id}s"><circle cx="${x}" cy="${y}" r="${f(R)}"/></clipPath>
${total ? `<circle cx="${x}" cy="${y}" r="${f(R * 1.9)}" fill="url(#${id}c)"/><path d="${rays}" fill="#e7eeff" opacity=".55" filter="url(#${id}b)"/><circle cx="${x}" cy="${y}" r="${f(R * k)}" fill="#05070d"/>` : `${glow(x, y, R * 1.7, "#ffb54a", .55 * (1 - .7 * (e.cover ?? 1)))}<circle cx="${x}" cy="${y}" r="${f(R)}" fill="#ffc35c"/><circle cx="${f(x + Math.sin(a) * q)}" cy="${f(y - Math.cos(a) * q)}" r="${f(R * k)}" fill="#0a0d16" ${k < 1 ? '' : `clip-path="url(#${id}s)"`}/>`}`;
  },
  lunar(e, W, H, id, away) {
    const R = H * .29, x = W / 2, y = H * .46, d = away ? 1 : e.deep, c = e.kind === 'total' && d > .95 ? '#b8543a' : '#eee7d2', bite = e.kind === 'penumbral' ? 0 : d;
    return `<clipPath id="${id}m"><circle cx="${x}" cy="${y}" r="${f(R)}"/></clipPath>${glow(x, y, R * 2.1, c, .5)}<circle cx="${x}" cy="${y}" r="${f(R)}" fill="${c}"/>${maria(x, y, R)}${bite && bite < .95 ? `<circle cx="${f(x - R * (3.6 - 2 * bite))}" cy="${f(y - R * .3)}" r="${f(R * 2.6)}" fill="#2a1512" opacity=".88" clip-path="url(#${id}m)"/>` : ''}`;
  },
  moon(e, W, H) { const R = H * .24, x = W * .56, y = H * .5; return `${glow(x, y, R * 2.4, "#ffdca0", .5)}<circle cx="${x}" cy="${y}" r="${f(R)}" fill="#f6dca6"/>${maria(x, y, R)}`; },
  pair(e, W, H) {
    const moon = e.x === 'Moon', a = e.turn * RAD, far = moon ? Math.max(e.apart, .45) : e.apart, R = moon ? clamp(H * .3 * .26 / far, H * .028, H * .2) : 0, s = moon ? R / .26 : Math.min(H * .5 / far, H * .9), dx = Math.sin(a) * far * s, dy = -Math.cos(a) * far * s, x = W / 2 - dx / 2, y = H * .44 - dy / 2, big = H * .02;
    return `${moon ? `${glow(x, y, R * 2.6, "#eaf0ff", .4 * e.lit)}${lit(x, y, R, e.lit, e.limb, '#f4eed9', '#273149')}` : dot(x, y, big, TINT[e.x])}${dot(x + dx, y + dy, big, TINT[e.y])}`;
  },
  planet(e, W, H, id) {
    const R = H * .27, x = W * .7, y = H * .37, t = e.tele, X = W * .3, Y = H * (.84 - .72 * clamp(e.alt, 4, 85) / 90), c = TINT[e.body], b = e.body, r = { Jupiter: R * .13, Saturn: R * .2, Mars: R * .22, Venus: R * .34, Mercury: R * .18 }[b], s = r;
    let g = ''; if (b === 'Jupiter') g = `<circle cx="${x}" cy="${y}" r="${f(r)}" fill="${c}"/><path d="M${f(x - r * .93)} ${f(y - r * .32)}h${f(r * 1.86)}M${f(x - r * .93)} ${f(y + r * .32)}h${f(r * 1.86)}" stroke="#b98a5c" stroke-width="${f(r * .2)}"/>${t.moons.map(m => `<circle cx="${f(x - m * s * .26)}" cy="${f(y + m * .08)}" r="${f(H * .007)}" fill="#fff"/>`).join('')}`;
    else if (b === 'Saturn') { const o = Math.max(.02, Math.abs(Math.sin(t.ring * RAD))), arc = (k, w) => `M${f(x - r * k)} ${f(y)}A${f(r * k)} ${f(r * k * o)} 0 0 ${w} ${f(x + r * k)} ${f(y)}`; g = `<g fill="none" stroke="#d9be86" stroke-width="${f(r * .3 * Math.max(.25, o * 1.6))}"><path d="${arc(1.95, 1)}"/></g><circle cx="${x}" cy="${y}" r="${f(r)}" fill="${c}"/><g fill="none" stroke="#e9d09a" stroke-width="${f(r * .3 * Math.max(.25, o * 1.6))}"><path d="${arc(1.95, 0)}"/></g>`; }
    else g = lit(x, y, r, t.lit, e.side === 'morning' ? 100 : 260, c, '#1a2238');
    return `${dot(X, Y, H * (.012 - .0022 * clamp(e.mag, -4.6, 1)), c)}<circle cx="${x}" cy="${y}" r="${f(R)}" fill="#04060d" stroke="#7e8db3" stroke-width="1.5"/>${g}`;
  },
  meteor(e, W, H, id, away, rnd) {
    const n = Math.round(clamp(e.rate, 1, 150)), x = W * .5, y = H * (1 - clamp(e.alt, 8, 80) / 105); let out = '';
    for (let i = 0; i < n; i++) {
      const l = H * (.05 + .15 * rnd()), w = .7 + 1.6 * rnd() ** 3; let p, q, c, s;                       // each one lies wholly inside the picture, above the land, pointing away from the radiant
      for (let k = 0; k < 40; k++) { p = W * (.02 + .96 * rnd()); q = H * (.03 + .76 * rnd()); const d = Math.hypot(p - x, q - y) || 1; c = (p - x) / d; s = (q - y) / d; const u = p - c * l, v = q - s * l; if (d > l + H * .06 && u > 0 && u < W && v > 0 && v < H * .79) break; }
      out += `<path d="M${f(p - c * l)} ${f(q - s * l)}L${f(p - s * w)} ${f(q + c * w)}L${f(p + s * w)} ${f(q - c * w)}z" opacity="${f(.45 + .55 * rnd())}"/>`;
    }
    return `<g fill="#fff3cf">${out}</g>`;
  },
  aurora(e, W, H, id, away, rnd) {
    let out = `<linearGradient id="${id}a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6df0b0" stop-opacity=".75"/><stop offset=".45" stop-color="#4fd6a8" stop-opacity=".28"/><stop offset="1" stop-color="#a678e8" stop-opacity="0"/></linearGradient>`;
    for (let i = 0; i < 46; i++) { const x = i / 45 * W, b = H * (.76 + .06 * Math.sin(i * .32)), h = H * (.25 + .4 * rnd()); out += `<rect x="${f(x - W / 60)}" y="${f(b - h)}" width="${f(W / 28)}" height="${f(h)}" fill="url(#${id}a)" opacity="${f(.4 + .6 * rnd())}"/>`; }
    return out;
  },
};
const SAYS = {
  solar: (e, away) => away ? (e.kind === 'total' ? 'The Sun as it looks inside the path' : e.kind === 'annular' ? 'The ring of Sun, inside the path' : 'A partly covered Sun') : 'The Sun from here at the deepest point',
  lunar: () => 'The Moon at the deepest point', moon: () => 'The full moon soon after it rises', pair: e => e.x === 'Moon' ? 'The Moon and planet from here, with their distance to scale' : 'The two planets from here, with their distance to scale',
  planet: e => `${e.body} by eye from here, and in a small telescope`, meteor: () => 'One streak for each meteor expected in an hour', aurora: () => 'Illustration',
};
export const caption = (e, away) => e.type === 'pair' && e.apart < .45 ? 'The two from here at their closest' : SAYS[e.type](e, away);

export function art(e, W, H, away = false) {
  const id = `a${++uid}`, rnd = seeded(seedOf(e.id)), sun = e.type === 'solar' ? (away || e.seen === 'total' ? -9 : 10) : e.type === 'aurora' ? -18 : e.sun, [top, low] = sky(sun);
  let stars = ''; if (sun < -5) for (let i = 0; i < W * H / 3800; i++) stars += `<circle cx="${f(rnd() * W)}" cy="${f(rnd() * H)}" r="${f(.5 + rnd() ** 4)}" opacity="${f(.25 + .5 * rnd())}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${caption(e, away)}"><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="${rgb(top)}"/><stop offset="1" stop-color="${rgb(low)}"/></linearGradient><rect width="${W}" height="${H}" fill="${e.type === 'solar' && sun > 0 ? '#131a2c' : `url(#${id})`}"/><g fill="#fff">${stars}</g>${DRAW[e.type](e, W, H, id, away, rnd)}${e.type === 'solar' ? '' : land(W, H, seedOf(e.id) % 7, H * .15)}</svg>`;
}
