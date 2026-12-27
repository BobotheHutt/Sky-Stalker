"""The 15 constellations Hevelius did not draw, traced by hand from Bode's Uranographia (1801) and shaded like an engraving. See README.md.
bode.json has, for each figure, its page and its shapes in that page's pixels, back to front: 's' is closed and hides what is behind it, 'l' is a line.
A closed shape may also say how dark Bode made it: a middle, a degree and the numbers of a slope, in parts of the picture's width. For each page it has
the fit that puts a place in the sky on the page, found from the stars printed there. No scans are needed: python3 bode.py"""
import json, os
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from scipy.spatial import cKDTree
from eng import SITE, frame, plane, soft, terms, way

DATA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bode.json'))); FIGURES = SITE + 'figures/'; SIZE, LINE = 2048, 4; LENGTHS = np.random.default_rng(4).random(5000).astype(np.float32)


def on_page(name):
    p = DATA['pages'][name]; c, fit = np.array(p['middle']), np.array(p['fit']); e, u = frame(c)
    def go(v):
        d = v @ c; flat = np.c_[-(v @ e), -(v @ u)] * 2 / (1 + d)[:, None] if p['flat'] == 'stereo' else plane(v, c)[0]
        return terms(flat, p['degree']) @ fit
    return go, c, .35 if p['flat'] == 'stereo' else .8


def strokes(mask, q, shade):
    # strokes that start at the outline and run inward, thinning out; longer and heavier where the part is dark, and no two the same length
    out = np.zeros((SIZE, SIZE), np.float32); x0, y0 = np.maximum(0, np.floor(q.min(0) - 6)).astype(int); x1, y1 = np.minimum(SIZE, np.ceil(q.max(0) + 6)).astype(int)
    y, x = np.mgrid[y0:y1:8, x0:x1:8]; mu, degree, numbers = shade; tone = (terms((np.c_[x.ravel(), y.ravel()] / SIZE - mu) * 4, degree) @ numbers).reshape(x.shape).astype(np.float32); tone = np.clip(cv2.resize(tone, (x1 - x0, y1 - y0)), 0, 1)
    inside = cv2.copyMakeBorder((mask[y0:y1, x0:x1] > 127).astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT); tone = cv2.copyMakeBorder(tone, 1, 1, 1, 1, cv2.BORDER_REPLICATE)
    if not inside.any(): return out
    low, high = np.percentile(tone[inside > 0], [8, 95]); dark = np.clip(.45 * tone + .55 * np.clip((tone - low) / max(.18, high - low), 0, 1) * np.clip(tone * 2.2, .25, 1), 0, 1)
    # for every point, how deep inside it is and how far along the outline its nearest edge is
    deep, label = cv2.distanceTransformWithLabels(inside, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); far = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; along = np.arange(0, far[-1], 1.); rim = np.c_[np.interp(along, far, q[:, 0]), np.interp(along, far, q[:, 1])] - [x0 - 1, y0 - 1]
    oy, ox = np.nonzero(inside == 0); place = np.zeros(label.max() + 1, np.float32); place[label[oy, ox]] = along[cKDTree(rim).query(np.c_[ox, oy])[1]]
    half = deep.max(); count = max(4, round(far[-1] / max(9., min(13., half * .55)))); gap = far[-1] / count; at = (place[label] + deep * .35) / gap; length = LENGTHS[np.floor(at).astype(int) % count % len(LENGTHS)]
    reach = min(half * 1.02, 120) * (.16 + .95 * dark) * (.55 + .75 * length); left = np.clip(1 - deep / np.maximum(reach, 1), 0, 1); width = .35 + 2.1 * left ** .8 * (.55 + .45 * dark)
    out[y0:y1, x0:x1] = (np.clip(width - np.abs(at % 1 - .5) * gap + .5, 0, 1) * np.clip(left * 3.2, 0, 1) * (.55 + .45 * left) * (deep > 0))[1:-1, 1:-1]; return out


def draw(name):
    fig = DATA['figures'][name]; go, c, reach = on_page(fig['page']); shapes = [(k, np.array(p)) for k, p, *_ in fig['shapes']]; shades = [dict(enumerate(x)).get(2) for x in fig['shapes']]; every = np.concatenate([p for _, p in shapes]); mid = every.mean(0)
    # where the middle of the figure is in the sky: the nearest of a net of directions, then closer step by step
    net = way(*np.meshgrid(np.arange(0, 360, 3.), np.arange(-89, 30, 3.))).reshape(-1, 3); net = net[net @ c > reach]; at = net[np.hypot(*(go(net) - mid).T).argmin()]; unit = lambda v: v / np.linalg.norm(v)
    for _ in range(12):
        a, b = frame(at); here = go(at[None])[0]; slope = np.c_[(go(unit(at + 1e-3 * a)[None])[0] - here) * 1e3, (go(unit(at + 1e-3 * b)[None])[0] - here) * 1e3]
        step = np.linalg.solve(slope, mid - here); step *= min(1, .1 / max(1e-9, np.hypot(*step))); at = unit(at + a * step[0] + b * step[1])
    # from the page to the plane that touches the sky there
    a, b = frame(at); far = np.ptp(every, 0).max() / np.sqrt(abs(np.linalg.det(slope))) * .9; x, y = [g.ravel() for g in np.meshgrid(*[np.linspace(-far, far, 41)] * 2)]
    d = at - x[:, None] * a - y[:, None] * b; back = np.linalg.lstsq(terms((go(d / np.linalg.norm(d, axis=1)[:, None]) - mid) / 100, 5), np.c_[x, y], rcond=None)[0]
    fine = lambda p: np.concatenate([np.linspace(p[i], p[i + 1], 8, endpoint=False) for i in range(len(p) - 1)] + [p[-1:]]); shapes = [(k, terms((fine(p) - mid) / 100, 5) @ back) for k, p in shapes]
    every = np.concatenate([p for _, p in shapes]); lo, hi = every.min(0), every.max(0); wide = (hi - lo).max() * 1.18; o = (lo + hi) / 2 - wide / 2; lines = np.zeros((SIZE, SIZE), np.uint8); body = lines.copy(); shading = np.zeros((SIZE, SIZE), np.float32)
    for (kind, p), shade in zip(shapes, shades):
        q = (p - o) / wide * SIZE; p = np.int32(q * 16)
        if kind == 's':
            mask = np.zeros((SIZE, SIZE), np.uint8); cv2.fillPoly(mask, [p], 255, cv2.LINE_AA, 4); cv2.fillPoly(lines, [p], 0, cv2.LINE_AA, 4); cv2.fillPoly(body, [p], 255, cv2.LINE_AA, 4)
            m = mask.astype(np.float32) / 255; shading *= 1 - m; shading += (strokes(mask, q, shade) * m if shade else 0)
        cv2.polylines(lines, [p], kind == 's', 255, LINE, cv2.LINE_AA, 4)
    small = lambda i: cv2.resize(cv2.GaussianBlur(i.astype(np.float32), (0, 0), .9), (SIZE // 2, SIZE // 2), interpolation=cv2.INTER_AREA); v = np.maximum(np.clip(small(lines) / 255 * 1.1, 0, 1) * .95, small(shading) * .8); inside = small(body) / 255
    for look, i in (('glow', v * .95 + .25 * soft(v, 3) + .36 * soft(v, 12) + .32 * soft(v, 32) + inside * .04), ('glass', v * .92 + inside * .06)):
        cv2.imwrite(FIGURES + f'{name}-{look}.webp', (np.clip(i, 0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    corner = at - o[0] * a - o[1] * b; return [round(float(k), 5) for k in [*(-wide * a), *(-wide * b), *corner]]


if __name__ == '__main__':
    where = json.load(open(FIGURES + 'where.json')); names = list(DATA['figures'])
    with ProcessPoolExecutor(4) as pool: where.update(zip(names, pool.map(draw, names)))
    json.dump(where, open(FIGURES + 'where.json', 'w'), separators=(',', ':')); print(len(DATA['figures']), 'figures')
