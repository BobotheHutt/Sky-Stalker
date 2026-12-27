"""The figures of the constellations for the Sky view: site/data/figures/<id>-glow.webp and <id>-glass.webp, and where.json with where each belongs.
From Johan Meuris's drawings for Stellarium (Free Art License), as packaged in the npm package @found-in-space/stellarium-skycultures-western 0.3.0:
  npm pack @found-in-space/stellarium-skycultures-western@0.3.0 && tar xzf *.tgz && python3 tools/figures.py package/dist
Needs opencv-python-headless, scikit-image and numpy. The pictures are gray: the page gives them their color (site/figures.js).
where.json: for each figure nine numbers, the 3 by 3 matrix that turns (across, down, 1) in the picture, each 0 to 1, into a direction in the sky."""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from skimage.morphology import skeletonize

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'site', 'data', 'figures')
PAD, WORK = 1 / 8, 1536          # room around the figure for its glow, as a part of the drawing; and the size worked at
# drawings that need other limits: how dark still counts as drawn, how wide a gap and how large a hole is real, how small a speck is dropped
TUNE = {'Lib': {'dark': .045, 'close': 9}, 'Gru': {'dark': .05}, 'Lyr': {'gap': 7, 'hole': 300, 'close': 3}, 'Equ': {'hole': 9000}, 'Lep': {'hole': 40000}, 'Peg': {'hole': 9000}, 'Tuc': {'hole': 40000}, 'Eri': {'speck': 3500}, 'Dor': {'speck': 3500}, 'Aur': {'speck': 3500}, 'Vol': {'speck': 1500}}
soft = lambda x, s: cv2.GaussianBlur(x.astype(np.float32), (0, 0), s)
disk = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def draw(job):
    name, path, big = job; t = {'dark': .13, 'close': 17, 'gap': 31, 'hole': 2600, 'speck': 350, **TUNE.get(name, {})}
    g = cv2.imread(path, 0); z = round(g.shape[0] * PAD)
    g = cv2.resize(cv2.copyMakeBorder(g, z, z, z, z, cv2.BORDER_CONSTANT), (WORK, WORK), interpolation=cv2.INTER_LANCZOS4).astype(np.float32) / 255
    g = cv2.bilateralFilter(np.clip(g / np.percentile(g[g > .08], 96), 0, 1), 9, .12, 5)
    # the figure's outline: all that is not black, with the ink lines inside it closed
    m = cv2.morphologyEx((soft(g, 2) > t['dark']).astype(np.uint8), cv2.MORPH_CLOSE, disk(t['close']))
    n, label, stats, _ = cv2.connectedComponentsWithStats(1 - m)
    wide = np.zeros(n, bool); wide[np.unique(label[cv2.morphologyEx(1 - m, cv2.MORPH_OPEN, disk(t['gap'])) > 0])] = True   # a gap too narrow to be a real hole is thick ink
    wide &= stats[:, 4] >= t['hole']; wide[label[0, 0]] = True; m[(m == 0) & ~wide[label]] = 1
    n, label, stats, _ = cv2.connectedComponentsWithStats(m); keep = stats[:, 4] >= t['speck']; m[~keep[label]] = 0
    f = soft(m, 3.5); d = cv2.distanceTransform((f > .5).astype(np.uint8), cv2.DIST_L2, 5); s = np.clip((f - .5) * 7 + .5, 0, 1)
    # the ink inside becomes thin light lines
    a = soft(np.where(f > .5, g, .5), 1.6); ink = np.clip((soft(a, 11) - a - .035) * 3.2, 0, 1) * np.clip((d - 5) / 6, 0, 1)
    k = skeletonize(cv2.morphologyEx((ink > .2).astype(np.uint8), cv2.MORPH_CLOSE, disk(7)) > 0).astype(np.uint8)
    n, label, stats, _ = cv2.connectedComponentsWithStats(k, connectivity=8); keep = stats[:, 4] > 26; keep[0] = False
    thin = np.clip(soft(keep[label], 1.5) * 3, 0, 1) * np.clip((d - 3) / 4, 0, 1); form = np.clip(soft(np.where(f > .5, g, g[f > .5].mean()), 9), .35, 1)
    glass = s * (np.exp(-((d - 2) / 2) ** 2) * .85 + np.exp(-d / 24) * .2 + .62 * thin + .13 + .13 * form) + soft(s, 10) * (1 - s) * .07
    line = np.clip(s * (np.exp(-((d - 2) / 2.2) ** 2) + .8 * thin), 0, 1)
    glow = line * .95 + .6 * (soft(line, 5) + 1.3 * soft(line, 14) + 1.5 * soft(line, 38)) + s * (.09 + .24 * np.exp(-d / 34))
    edge = np.minimum.reduce(np.meshgrid(*[np.minimum(np.arange(WORK), np.arange(WORK)[::-1])] * 2)) / 60; size = 1024 if big else 512
    for look, v in (('glass', glass), ('glow', glow)):
        v = cv2.resize(np.clip(v * np.clip(edge, 0, 1), 0, 1), (size, size), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(OUT, f'{name}-{look}.webp'), (v * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 78])


if __name__ == '__main__':
    jobs, where = [], {}
    for c in json.load(open(os.path.join(SRC, 'manifest.json')))['constellations']:
        if 'image' not in c: continue
        i, name = c['image'], c['id'].split()[-1]; size = i['size'][0]
        at = np.array([[(a['pixel']['x'] / size + PAD) / (1 + 2 * PAD), (a['pixel']['y'] / size + PAD) / (1 + 2 * PAD), 1] for a in i['anchors']]).T
        sky = np.array([[np.cos(a['decDeg'] * np.pi / 180) * np.cos(a['raDeg'] * np.pi / 180), np.cos(a['decDeg'] * np.pi / 180) * np.sin(a['raDeg'] * np.pi / 180), np.sin(a['decDeg'] * np.pi / 180)] for a in i['anchors']]).T
        where[name] = [round(float(x), 5) for x in (sky @ np.linalg.inv(at)).T.flatten()]      # column by column
        jobs.append((name, os.path.join(SRC, i['file']), size > 256))
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor() as pool: list(pool.map(draw, jobs))
    json.dump(where, open(os.path.join(OUT, 'where.json'), 'w'), separators=(',', ':')); print(len(jobs), 'figures')
