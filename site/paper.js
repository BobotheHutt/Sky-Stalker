// How the stories below the top of the front page are laid out, like a newspaper: so that nothing is left blank. Every story is measured first. A block is a
// picture story with columns of stories in words beside it; how many, and which goes in which column, is what makes the columns end at the same height, and
// the picture is made as high as is left for it. The few pixels still missing go between the stories.
// Each picture is on the page once, and that decides which stories get one: the most striking of the next few whose picture has not been shown.
const LINE = 41, MOST = 9;                                     // the space and the line between two stories; the most stories beside one picture
// On a computer a row is two or three columns wide (owner, 2026-12-27): a large picture with one column of stories, or three across.
// Where the picture stands, block after block, by the number of columns that fit: how many it takes, and how many stories' columns are to its left
const TURNS = { 1: [[1, 0]], 2: [[1, 0], [1, 1]], 3: [[1, 1], [2, 1], [1, 1], [2, 0]] };
export const columns = width => width < 680 ? 1 : width < 1000 ? 2 : 3;

// list: the stories in order. used: the pictures already on the page (added to here). width: of the page; gap: between columns. high: how high a story in
// words is; foot: the words under a picture that takes so many columns; pictureOf: the picture a story could have, '' for none; order: within a column
export function typeset({ list, used, width, gap, high, foot, pictureOf = () => '', order = () => 0, cols = columns(width) }) {
  const left = [...list], one = (width - gap * (cols - 1)) / cols, tall = l => l.reduce((s, e) => s + high(e), 0) + LINE * Math.max(0, l.length - 1), place = new Map(list.map((e, i) => [e, i])), sorted = l => l.sort((a, b) => order(a, b) || place.get(a) - place.get(b)); let turn = 0;
  // what is missing in each column, for every gap between its stories; and all of it as one number to compare layouts by
  const finish = (parts, full) => { const pad = parts.map(l => (full - tall(l)) / Math.max(1, l.length - 1)); return { parts: parts.map(sorted), pad, cost: pad.reduce((s, p, i) => s + (parts[i].length > 1 ? p : 2 * p), 0) }; };
  function picture() {
    const lead = left.slice(0, MOST + 1).filter(e => pictureOf(e) && !used.has(pictureOf(e))).sort((a, b) => b.w.wow - a.w.wow)[0]; if (!lead) return null;
    const [span, at] = TURNS[cols][turn % TURNS[cols].length], n = cols - span, pool = left.filter(e => e !== lead).slice(0, MOST), wide = one * span + gap * (span - 1); if (cols === 1) return { lead, span, at, picture: Math.round(wide * .6), parts: [pool.slice(0, 3)], pad: [0], cost: 0 };
    const under = foot(lead, span), low = wide * (span > 1 ? .42 : .5), top = wide * (span > 1 ? .68 : .95); let best = null;
    for (let k = n; k <= pool.length; k++) for (let m = 0; m < n ** k; m++) {
      const parts = Array.from({ length: n }, () => []); for (let i = 0, q = m; i < k; i++, q = Math.floor(q / n)) parts[q % n].push(pool[i]); if (parts.some(l => !l.length)) continue;
      const full = Math.max(...parts.map(tall)), room = full - under, off = Math.max(0, low - room, room - top); if (off > 40) continue; const f = finish(parts, full), cost = f.cost + off * 2 + k * .5; if (!best || cost < best.cost) best = { lead, span, at, picture: Math.floor(room), ...f, cost };
    }
    return best;
  }
  // without a picture: a few stories for each column, the longest first and each to the shortest column, then swapped while that evens them out. The last row
  // of the page takes all that is left, in three columns or two, whichever leaves less blank
  function words() {
    const last = left.length <= cols * 5, k = last ? left.length : cols * 3, most = Math.min(cols, left.length), ways = [spread(left.slice(0, k), most)]; if (last && most > 2) ways.push(spread(left.slice(0, k), 2)); return ways.reduce((a, b) => b.cost < a.cost ? b : a);
  }
  function spread(l, n) {
    const parts = Array.from({ length: n }, () => []); for (const e of l.sort((a, b) => high(b) - high(a))) parts.reduce((a, b) => tall(b) < tall(a) ? b : a).push(e);
    const uneven = () => { const t = parts.map(tall), m = Math.max(...t); return t.reduce((s, x) => s + m - x, 0); };
    for (let again = true, was = uneven(); again;) { again = false; for (const a of parts) for (const b of parts) if (a !== b) for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) { [a[i], b[j]] = [b[j], a[i]]; const u = uneven(); if (u < was - .5) { was = u; again = true; } else [a[i], b[j]] = [b[j], a[i]]; } }
    return finish(parts, Math.max(...parts.map(tall)));
  }
  return {
    cols, left: () => left.length,
    // the next block, or null at the end, or when it would leave more blank than is allowed
    next(most = Infinity) {
      if (!left.length) return null; let b = picture(); if (!b || b.cost > 90) b = words(); if (b.cost > most) return null;
      if (b.lead) { turn++; used.add(pictureOf(b.lead)); } const told = new Set([b.lead, ...b.parts.flat()]); for (let i = left.length; i--;) if (told.has(left[i])) left.splice(i, 1); return b;
    },
  };
}
