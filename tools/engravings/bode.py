"""The 15 constellations Hevelius did not draw, as thin outlines traced by hand from Bode's Uranographia (1801). See README.md.
bode.json has, for each figure, its page and its shapes in that page's pixels, back to front: 's' is closed and hides what is behind it, 'l' is a line.
For each page it has the fit that puts a place in the sky on the page, found from the stars printed there. No scans are needed: python3 bode.py"""
import json, os
import cv2
import numpy as np
from eng import SITE, frame, plane, soft, terms, way

DATA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bode.json'))); FIGURES = SITE + 'figures/'; SIZE, LINE = 2048, 5


def on_page(name):
    p = DATA['pages'][name]; c, fit = np.array(p['middle']), np.array(p['fit']); e, u = frame(c)
    def go(v):
        d = v @ c; flat = np.c_[-(v @ e), -(v @ u)] * 2 / (1 + d)[:, None] if p['flat'] == 'stereo' else plane(v, c)[0]
        return terms(flat, p['degree']) @ fit
    return go, c, .35 if p['flat'] == 'stereo' else .8


def draw(name):
    fig = DATA['figures'][name]; go, c, reach = on_page(fig['page']); shapes = [(k, np.array(p)) for k, p in fig['shapes']]; every = np.concatenate([p for _, p in shapes]); mid = every.mean(0)
    # where the middle of the figure is in the sky: the nearest of a net of directions, then closer step by step
    net = way(*np.meshgrid(np.arange(0, 360, 3.), np.arange(-89, 30, 3.))).reshape(-1, 3); net = net[net @ c > reach]; at = net[np.hypot(*(go(net) - mid).T).argmin()]; unit = lambda v: v / np.linalg.norm(v)
    for _ in range(12):
        a, b = frame(at); here = go(at[None])[0]; slope = np.c_[(go(unit(at + 1e-3 * a)[None])[0] - here) * 1e3, (go(unit(at + 1e-3 * b)[None])[0] - here) * 1e3]
        step = np.linalg.solve(slope, mid - here); step *= min(1, .1 / max(1e-9, np.hypot(*step))); at = unit(at + a * step[0] + b * step[1])
    # from the page to the plane that touches the sky there
    a, b = frame(at); far = np.ptp(every, 0).max() / np.sqrt(abs(np.linalg.det(slope))) * .9; x, y = [g.ravel() for g in np.meshgrid(*[np.linspace(-far, far, 41)] * 2)]
    d = at - x[:, None] * a - y[:, None] * b; back = np.linalg.lstsq(terms((go(d / np.linalg.norm(d, axis=1)[:, None]) - mid) / 100, 5), np.c_[x, y], rcond=None)[0]
    fine = lambda p: np.concatenate([np.linspace(p[i], p[i + 1], 8, endpoint=False) for i in range(len(p) - 1)] + [p[-1:]]); shapes = [(k, terms((fine(p) - mid) / 100, 5) @ back) for k, p in shapes]
    every = np.concatenate([p for _, p in shapes]); lo, hi = every.min(0), every.max(0); wide = (hi - lo).max() * 1.18; o = (lo + hi) / 2 - wide / 2; lines = np.zeros((SIZE, SIZE), np.uint8); body = lines.copy()
    for kind, p in shapes:
        p = np.int32((p - o) / wide * SIZE * 16)
        if kind == 's': cv2.fillPoly(lines, [p], 0, cv2.LINE_AA, 4); cv2.fillPoly(body, [p], 255, cv2.LINE_AA, 4)
        cv2.polylines(lines, [p], kind == 's', 255, LINE, cv2.LINE_AA, 4)
    small = lambda i: cv2.resize(cv2.GaussianBlur(i, (0, 0), 1), (SIZE // 2, SIZE // 2), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; v = np.clip(small(lines) * 1.1, 0, 1); inside = small(body)
    for look, i in (('glow', v * .95 + .25 * soft(v, 3) + .5 * soft(v, 12) + .45 * soft(v, 32) + inside * .05), ('glass', v * .92 + inside * .07)):
        cv2.imwrite(FIGURES + f'{name}-{look}.webp', (np.clip(i, 0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    corner = at - o[0] * a - o[1] * b; return [round(float(k), 5) for k in [*(-wide * a), *(-wide * b), *corner]]


if __name__ == '__main__':
    where = json.load(open(FIGURES + 'where.json')); where.update({k: draw(k) for k in DATA['figures']}); json.dump(where, open(FIGURES + 'where.json', 'w'), separators=(',', ':')); print(len(DATA['figures']), 'figures')
