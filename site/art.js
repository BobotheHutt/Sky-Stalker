// The picture of an event, drawn from the event's own numbers: the sky's color from the Sun's height, the thing itself at its height
// above the horizon, distances to scale, one streak for each meteor expected in an hour.
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), f = x => (Math.round(x * 10) / 10).toString();
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), rgb = c => `rgb(${c})`;
const SKY = [[-18, [7, 11, 26], [24, 34, 62]], [-12, [11, 18, 44], [44, 56, 98]], [-6, [24, 38, 84], [150, 104, 122]], [0, [58, 92, 152], [232, 164, 112]], [10, [70, 124, 188], [172, 204, 224]]];
function sky(sun) { const s = clamp(sun, -18, 10); let i = 1; while (SKY[i][0] < s) i++; const t = (s - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]); return [1, 2].map(k => mix(SKY[i - 1][k], SKY[i][k], t)); }
const seeded = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, seedOf = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;
const TINT = { Mercury: '#d9cfc4', Venus: '#fff8dc', Mars: '#ff9d6c', Jupiter: '#ffe9c4', Saturn: '#f3d99c', Apophis: '#ffffff' };
let uid = 0;

// a soft glow that fades to nothing
const glow = (x, y, R, c, o) => { const id = `g${++uid}`; return `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${o * .4}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" fill="url(#${id})"/>`; };
const dot = (x, y, r, c) => `${glow(x, y, r * 6, c, .6)}<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/>`;
// a disc lit on one side; turn is the direction of the light, clockwise from straight up
const lit = (x, y, R, part, turn, c, dark) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(turn - 90)})"><circle r="${f(R)}" fill="${dark}"/><path fill="${c}" d="M0 ${f(-R)}A${f(R)} ${f(R)} 0 0 1 0 ${f(R)}A${f(Math.abs(2 * part - 1) * R)} ${f(R)} 0 0 ${part < .5 ? 0 : 1} 0 ${f(-R)}z"/></g>`;
const land = (W, H, r, h) => { let d = `M0 ${H}`, y; for (let i = 0; i <= 60; i++) { const x = i / 60; y = H - h * (.55 + .28 * Math.sin(x * 5 + r) + .14 * Math.sin(x * 13 + r * 2) + (i % 2 ? .1 : 0) * (Math.sin(x * 9 + r) > 0 ? 1 : 0)); d += `L${f(x * W)} ${f(y)}`; } return `<path d="${d}L${W} ${H}z" fill="#060a12"/>`; };
const maria = (x, y, R) => [[-.35, -.35, .28], [.2, -.3, .22], [.42, -.02, .17], [-.5, .1, .24], [-.1, .3, .15]].map(([a, b, r]) => `<circle cx="${f(x + a * R)}" cy="${f(y + b * R)}" r="${f(r * R)}" fill="#8b8472" opacity=".22"/>`).join('');

const DRAW = {
  solar(e, W, H, id) {
    const R = H * .27, x = W * .5, y = H * .47, z = e.sizes, k = z.moon / z.sun, total = z.d < z.moon - z.sun, a = z.turn * RAD, q = z.d / z.sun * R;
    const rays = total ? Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 6.283 + .2 * Math.sin(i * 5), l = R * (1.25 + .75 * Math.cos(t) ** 2 * (.7 + .3 * Math.sin(i * 2.7))), c = Math.cos(t), s = Math.sin(t), w = R * .28; return `M${f(x + c * R * .9 + s * w)} ${f(y + s * R * .9 - c * w)}Q${f(x + c * R * 1.2)} ${f(y + s * R * 1.2)} ${f(x + c * l)} ${f(y + s * l)}Q${f(x + c * R * 1.2)} ${f(y + s * R * 1.2)} ${f(x + c * R * .9 - s * w)} ${f(y + s * R * .9 + c * w)}z`; }).join('') : '';
    return `<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f(R * .05)}"/></filter><radialGradient id="${id}c"><stop offset=".45" stop-color="#eef3ff" stop-opacity=".85"/><stop offset="1" stop-color="#9fb4e6" stop-opacity="0"/></radialGradient><clipPath id="${id}s"><circle cx="${x}" cy="${y}" r="${f(R)}"/></clipPath>
${total ? `<circle cx="${x}" cy="${y}" r="${f(R * 1.9)}" fill="url(#${id}c)"/><path d="${rays}" fill="#e7eeff" opacity=".55" filter="url(#${id}b)"/><circle cx="${x}" cy="${y}" r="${f(R * k)}" fill="#05070d"/>` : `${glow(x, y, R * 1.7, "#ffb54a", .55 * (1 - .7 * (e.cover ?? 1)))}<circle cx="${x}" cy="${y}" r="${f(R)}" fill="#ffc35c"/><circle cx="${f(x + Math.sin(a) * q)}" cy="${f(y - Math.cos(a) * q)}" r="${f(R * k)}" fill="#0a0d16" ${k < 1 ? '' : `clip-path="url(#${id}s)"`}/>`}`;
  },
  lunar(e, W, H, id) {
    const R = H * .29, x = W / 2, y = H * .46, d = e.deep, c = e.kind === 'total' && d > .95 ? '#b8543a' : '#eee7d2', bite = e.kind === 'penumbral' ? 0 : d;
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
  meteor(e, W, H, id, rnd) {
    const n = Math.round(clamp(e.rate, 1, 150)), x = W * .5, y = H * (1 - clamp(e.alt, 8, 80) / 105); let out = '';
    for (let i = 0; i < n; i++) {
      const l = H * (.05 + .15 * rnd()), w = .7 + 1.6 * rnd() ** 3; let p, q, c, s;                       // each one lies wholly inside the picture, above the land, pointing away from the radiant
      for (let k = 0; k < 40; k++) { p = W * (.02 + .96 * rnd()); q = H * (.03 + .76 * rnd()); const d = Math.hypot(p - x, q - y) || 1; c = (p - x) / d; s = (q - y) / d; const u = p - c * l, v = q - s * l; if (d > l + H * .06 && u > 0 && u < W && v > 0 && v < H * .79) break; }
      out += `<path d="M${f(p - c * l)} ${f(q - s * l)}L${f(p - s * w)} ${f(q + c * w)}L${f(p + s * w)} ${f(q - c * w)}z" opacity="${f(.45 + .55 * rnd())}"/>`;
    }
    return `<g fill="#fff3cf">${out}</g>`;
  },
  asteroid(e, W, H, id) { const x = W * .6, y = H * .36; return `<linearGradient id="${id}t"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient><path d="M${f(W * .26)} ${f(H * .56)}L${f(x)} ${f(y)}" stroke="url(#${id}t)" stroke-width="${f(H * .006)}" stroke-dasharray="${f(H * .012)} ${f(H * .02)}" stroke-linecap="round"/>${dot(x, y, H * .011, '#ffffff')}`; },
  // the Earth from space with the Sun to the right, north up: the line between day and night leans as the Earth does that day
  season(e, W, H, id) {
    const x = W / 2, y = H / 2, R = H * .36, lean = [0, 23.4, 0, -23.4][e.turn], line = l => { const h = Math.sin(l * RAD) * R, w = Math.cos(l * RAD) * R; return `<path d="M${f(x - w)} ${f(y - h)}H${f(x + w)}" stroke="#fff" stroke-opacity="${l ? .16 : .4}" stroke-width="${f(H * .004)}"/>`; };
    return `<radialGradient id="${id}e" cx=".68" cy=".45" r=".75"><stop offset="0" stop-color="#7fb6f2"/><stop offset=".6" stop-color="#3f78c4"/><stop offset="1" stop-color="#234a86"/></radialGradient><linearGradient id="${id}n"><stop offset=".47" stop-color="#050914" stop-opacity=".9"/><stop offset=".53" stop-color="#050914" stop-opacity="0"/></linearGradient>${glow(W, y, H * .8, '#ffd467', .45)}<path d="M${f(x)} ${f(y - R * 1.16)}V${f(y + R * 1.16)}" stroke="#fff" stroke-opacity=".6" stroke-width="${f(H * .006)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" fill="url(#${id}e)"/>${[-60, -30, 0, 30, 60].map(line).join('')}<circle cx="${f(x)}" cy="${f(y)}" r="${f(R + 1)}" fill="url(#${id}n)" transform="rotate(${-lean} ${f(x)} ${f(y)})"/>`;
  },
  station(e, W, H, id) {                                       // a long exposure: the light's way across, brightest at its end
    const y = H * (.8 - .62 * clamp(e.alt ?? 60, 15, 90) / 90), x = W * .72; return `<linearGradient id="${id}t"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><path d="M${f(W * .06)} ${f(H * .78)}Q${f(W * .36)} ${f(y - H * .12)} ${f(x)} ${f(y)}" stroke="url(#${id}t)" stroke-width="${f(H * .011)}" fill="none" stroke-linecap="round"/>${dot(x, y, H * .015, '#ffffff')}`;
  },
  aurora(e, W, H, id, rnd) {
    let out = `<linearGradient id="${id}a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6df0b0" stop-opacity=".75"/><stop offset=".45" stop-color="#4fd6a8" stop-opacity=".28"/><stop offset="1" stop-color="#a678e8" stop-opacity="0"/></linearGradient>`;
    for (let i = 0; i < 46; i++) { const x = i / 45 * W, b = H * (.76 + .06 * Math.sin(i * .32)), h = H * (.25 + .4 * rnd()); out += `<rect x="${f(x - W / 60)}" y="${f(b - h)}" width="${f(W / 28)}" height="${f(h)}" fill="url(#${id}a)" opacity="${f(.4 + .6 * rnd())}"/>`; }
    return out;
  },
};
const SAYS = {
  solar: e => e.kind === 'total' ? 'The Sun as it looks inside the path' : e.kind === 'annular' ? 'The ring of Sun, inside the path' : 'The Sun where the most of it is covered',
  lunar: () => 'The Moon at its darkest', moon: () => 'The full moon soon after it rises', pair: e => e.x === 'Moon' ? 'The Moon and planet as they will look' : 'The two planets as they will look',
  planet: e => `${e.body} by eye, and in a small telescope`, meteor: () => 'One streak for each meteor in an hour, where it is best', aurora: () => 'Illustration', station: () => 'The path of the light across the sky', asteroid: () => 'A point of light on the move', season: () => 'How sunlight falls on the Earth that day, with the equator across the middle',
};
export const caption = e => e.type === 'pair' && e.apart < .45 ? 'The two at their closest' : SAYS[e.type](e);

export function art(e, W, H) {
  const id = `a${++uid}`, rnd = seeded(seedOf(e.id)), sun = e.type === 'solar' ? (e.seen === 'total' || e.seen === 'annular' ? -9 : 10) : e.type === 'aurora' ? -18 : e.sun ?? -12, [top, low] = sky(sun);
  let stars = ''; if (sun < -5) for (let i = 0; i < W * H / 3800; i++) stars += `<circle cx="${f(rnd() * W)}" cy="${f(rnd() * H)}" r="${f(.5 + rnd() ** 4)}" opacity="${f(.25 + .5 * rnd())}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${caption(e)}"><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="${rgb(top)}"/><stop offset="1" stop-color="${rgb(low)}"/></linearGradient><rect width="${W}" height="${H}" fill="${e.type === 'solar' && sun > 0 ? '#131a2c' : `url(#${id})`}"/><g fill="#fff">${stars}</g>${DRAW[e.type](e, W, H, id, rnd)}${e.type === 'solar' || e.type === 'season' ? '' : land(W, H, seedOf(e.id) % 7, H * .15)}</svg>`;
}

// where to look: a piece of the sky as wide as one sees without turning, with the ground, the compass directions and the thing at its own height
const POINTS = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
export function spot(e) {
  const W = 600, H = 330, G = 268, id = `s${++uid}`, az = e.az ?? (e.dir === 'south' ? 180 : 0), wrap = d => ((d + 540) % 360) - 180, X = a => W / 2 + wrap(a - az) / (e.type === 'station' ? 250 : 110) * W, Y = h => G - Math.min(h, 88) / 90 * (G - 26), [top, low] = sky(e.day ? 10 : e.sun ?? -18), rnd = seeded(seedOf(e.id)), x = X(az), y = Y(Math.max(1, e.alt)), side = y < 70 ? 34 : -24;
  let out = ''; if ((e.sun ?? -18) < -5) for (let i = 0; i < 70; i++) out += `<circle cx="${f(rnd() * W)}" cy="${f(rnd() * G)}" r="${f(.5 + rnd() ** 4)}" fill="#fff" opacity="${f(.2 + .5 * rnd())}"/>`;
  const moon = (mx, my) => `<circle cx="${f(mx)}" cy="${f(my)}" r="9" fill="#f6efd8"/>`, name = { solar: 'Sun', lunar: 'Moon', moon: 'Moon', planet: e.body, asteroid: 'Apophis', comet: e.title, meteor: 'Meteors spread out from this side', pair: e.x === 'Moon' ? `Moon and ${e.y}` : `${e.x} and ${e.y}` }[e.type];
  if (e.type === 'launch') out += `<linearGradient id="${id}r" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb35a" stop-opacity=".1"/><stop offset="1" stop-color="#ffe2ae"/></linearGradient><path d="M${f(x - 2)} ${G}L${f(x - 4)} ${f(y)}h8L${f(x + 2)} ${G}z" fill="url(#${id}r)"/>${dot(x, y, 4, '#fff1d0')}`;
  else if (e.type === 'station') { let last = null, d = ''; for (const p of e.path) { const q = [X(p.az), Y(p.alt)]; d += `${last && Math.abs(q[0] - last[0]) < W / 3 ? 'L' : 'M'}${f(q[0])} ${f(q[1])}`; last = q; } const a = e.path[0], b = e.path.at(-1), end = (p, t) => `<text x="${f(clamp(X(p.az), 40, W - 40))}" y="${f(clamp(Y(p.alt) + 26, 20, G - 8))}" text-anchor="middle" fill="#fff" font-size="17" font-weight="600" stroke="#050914" stroke-width="3" paint-order="stroke">${t}</text>`; out += `<path d="${d}" stroke="#ffd467" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${f(X(a.az))}" cy="${f(Y(a.alt))}" r="5" fill="#ffd467"/>${dot(X(b.az), Y(b.alt), 4, '#ffffff')}${end(a, 'Starts')}${end(b, 'Ends')}`; }
  else if (e.type === 'aurora') out += `<linearGradient id="${id}a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6df0b0" stop-opacity=".7"/><stop offset="1" stop-color="#6df0b0" stop-opacity="0"/></linearGradient><path d="M0 ${G}V${G - 70}Q${W / 2} ${G - 190} ${W} ${G - 70}V${G}z" fill="url(#${id}a)"/>`;
  else if (e.type === 'solar') out += `${glow(x, y, 60, '#ffd467', .7)}<circle cx="${f(x)}" cy="${f(y)}" r="11" fill="#ffe9a8"/>`; else if (e.type === 'moon' || e.type === 'lunar') out += moon(x, y);
  else if (e.type === 'meteor') for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283 + .3, a = 22 + 14 * rnd(), b = a + 26 + 26 * rnd(), py = y + Math.sin(t) * b; if (py < G - 4) out += `<path d="M${f(x + Math.cos(t) * a)} ${f(y + Math.sin(t) * a)}L${f(x + Math.cos(t) * b)} ${f(py)}" stroke="#fff3cf" stroke-width="2" stroke-linecap="round"/>`; }
  else if (e.type === 'comet') out += `<linearGradient id="${id}k" x1="0" y1="1" x2=".5" y2="0"><stop offset="0" stop-color="#dfe9ff" stop-opacity=".8"/><stop offset="1" stop-color="#dfe9ff" stop-opacity="0"/></linearGradient><path d="M${f(x - 3)} ${f(y)}L${f(x + 18)} ${f(y - 74)}L${f(x + 40)} ${f(y - 66)}L${f(x + 4)} ${f(y + 2)}z" fill="url(#${id}k)"/>${dot(x, y, 4, '#eef4ff')}`;
  else if (e.type === 'pair') { const d = Math.max(19, e.apart / 110 * W), t = e.turn * RAD; out += `${e.x === 'Moon' ? moon(x - Math.sin(t) * d, y + Math.cos(t) * d) : dot(x - Math.sin(t) * d, y + Math.cos(t) * d, 3.4, TINT[e.x])}${dot(x, y, 3.4, TINT[e.y])}`; } else out += dot(x, y, 4, TINT[e.body]);
  if (name) { const ty = clamp(y + side, 20, G - 10); out += `<text x="${W / 2}" y="${f(e.type === 'meteor' ? clamp(y - 66, 20, G) : ty)}" text-anchor="middle" fill="#fff" font-size="17" font-weight="600" stroke="#050914" stroke-width="3" paint-order="stroke">${name}</text>`; }
  const marks = POINTS.map((n, i) => [n, X(i * 45)]).filter(p => p[1] > 30 && p[1] < W - 30).map(([n, px]) => `<text x="${f(px)}" y="${H - 18}" text-anchor="middle" fill="#dfe5f1" font-size="17">${n}</text>`).join('');
  return `<svg class="spot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name ?? ({ station: 'Space station', launch: 'Rocket launch' }[e.type] ?? 'Aurora')}: ${e.dir}"><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rgb(top)}"/><stop offset="1" stop-color="${rgb(low)}"/></linearGradient><rect width="${W}" height="${H}" fill="url(#${id})"/>${out}${land(W, H - 40, 3, 40)}<rect y="${H - 41}" width="${W}" height="41" fill="#05080f"/>${marks}</svg>`;
}
