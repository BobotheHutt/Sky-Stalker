// How the stories below the top of the front page are laid out, like a newspaper. Each picture is on the page once, and that decides which stories get one:
// the most striking of the next few whose picture has not been shown. The others are told in words. Blocks take turns:
//   left, right   a large picture with three stories beside it, on that side
//   mid           a picture between two columns of two stories
//   words         three stories without a picture, when no picture is left
// list: the stories in order; used: the pictures already on the page (added to here); pictureOf: the picture a story could have, '' for none
export function blocks(list, used, plan, pictureOf) {
  const left = [...list], out = []; let k = 0;
  while (left.length) {
    const kind = plan[k % plan.length], n = kind === 'mid' ? 5 : 4, free = left.slice(0, n + 5).filter(e => pictureOf(e) && !used.has(pictureOf(e))).sort((a, b) => b.w.wow - a.w.wow)[0];
    if (!free || left.length < n) { out.push({ kind: 'words', rest: left.splice(0, 3) }); continue; }
    k++; used.add(pictureOf(free)); left.splice(left.indexOf(free), 1); out.push({ kind, lead: free, rest: left.splice(0, n - 1) });
  }
  return out;
}
