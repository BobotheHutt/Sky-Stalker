"""The pictures for the close-up of the Moon and the planets (site/closeup.js): maps that go around a ball, and real photos in other kinds of light.
  python3 tools/planets.py <folder with the sources>      needs opencv-python-headless and numpy
Sources, by the names they have in the folder:
  PIA07782 PIA17386 PIA02031 PIA00255 PIA00256 PIA03474 PIA13760 PIA01268 PIA23791 (.jpg)   https://images.nasa.gov/, the original size of each
  mars mercury venus saturn saturn-ring (.webp)   https://github.com/johnmorrisdotca/wakusei-planets, textures/*-2048.webp; its NOTICE.md says where each is from
  moon_color_4k.jpg moon_normal_2k.jpg      https://github.com/JackieTsiHuang/MoonClaw, public/textures, made from NASA's CGI Moon Kit
Maps are 2 to 1 with longitude 0 in the middle and east to the right. A photo is cut out around its planet, with the planet's own middle in the middle."""
import os, sys
import cv2
import numpy as np
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/data/planets/'); os.makedirs(OUT, exist_ok=True)
read = lambda n: cv2.imread(os.path.join(SRC, n), cv2.IMREAD_UNCHANGED)
fit = lambda i, w: cv2.resize(i, (w, w // 2), interpolation=cv2.INTER_AREA if i.shape[1] > w else cv2.INTER_CUBIC)
def save(name, i, q=82): cv2.imwrite(OUT + name + '.webp', i, [cv2.IMWRITE_WEBP_QUALITY, q])
def both(name, i, q=82): save(name, fit(i, 4096), q); save(name + '-small', fit(i, 2048), q)      # the small one for phones

both('moon', read('moon_color_4k.jpg'), 80); save('moon-relief', read('moon_normal_2k.jpg'), 86); both('jupiter', read('PIA07782.jpg'), 84)
for n in ('mars', 'mercury', 'saturn'): save(n, read(n + '.webp'), 84)
ring = read('saturn-ring.webp'); save('saturn-ring', np.repeat(ring, 2, 0), 92); both('mercury-color', read('PIA17386.jpg'), 78)
# Venus by radar: two halves of a little more than 180 degrees, laid on a coarser map of the same kind (found by matching), which fills what they miss
base = cv2.resize(read('venus.webp')[..., :3], (4096, 2048), interpolation=cv2.INTER_CUBIC).astype(np.float32); got = np.zeros((2048, 4096, 3), np.float32); sure = np.zeros((2048, 4096), np.float32)
for name, left in (('PIA00255.jpg', 680), ('PIA00256.jpg', 2642)):
    half = cv2.resize(read(name)[..., :3], None, fx=.328, fy=.328, interpolation=cv2.INTER_AREA).astype(np.float32)[2:2050]; h, w = half.shape[:2]; gray = half.mean(2); rough = cv2.GaussianBlur(np.abs(gray - cv2.GaussianBlur(gray, (0, 0), 3)), (0, 0), 12)
    ok = np.clip((rough - .9) / .8, 0, 1) * np.clip((cv2.GaussianBlur(gray, (0, 0), 6) - 42) / 20, 0, 1); ok *= np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / 40, 0, 1)[None]; ok = cv2.GaussianBlur(cv2.erode(ok.astype(np.float32), np.ones((15, 15))), (0, 0), 9)
    x = (np.arange(w) + left) % 4096; got[:h, x] += half * ok[..., None]; sure[:h, x] += ok
detail = got / np.maximum(sure, 1e-3)[..., None]; wide = lambda i: cv2.GaussianBlur(i, (0, 0), 60); tone = wide(base) / np.maximum(8, wide(np.where(sure[..., None] > .05, detail, base))); k = np.clip(sure, 0, 1)[..., None]; both('venus-radar', (detail * tone * k + base * (1 - k)).clip(0, 255).astype(np.uint8), 74)
# Mars by height: a Mercator map to 77 degrees and two polar maps, put together
m = read('PIA02031.jpg').astype(np.float32); k = m.shape[1] / 1248; W, H = 2048, 1024; lon = (np.arange(W) + .5) / W * 360 - 180; lat = 90 - (np.arange(H) + .5) / H * 180; lo, la = np.meshgrid(lon, lat); rad = np.radians
at = lambda x, y: cv2.remap(m, np.float32(x * k), np.float32(y * k), cv2.INTER_LINEAR); merc = lambda d: np.degrees(np.log(np.tan(rad(45 + np.clip(d, -85, 85) / 2))))
flat = at(83.5 + (lo + 180) / 360 * 970.5, 799.5 - merc(la) / 360 * 970.5); r = lambda d: np.minimum(199, np.tan(rad(90 - np.abs(d)) / 2) / np.tan(rad(10)) * 202)
south = at(285 + r(la) * np.sin(rad(lo)), 258 - r(la) * np.cos(rad(lo))); north = at(825 + r(la) * np.sin(rad(lo)), 258 + r(la) * np.cos(rad(lo))); t = np.clip((np.abs(la) - 68.7) / .8, 0, 1)[..., None]; mars = (flat * (1 - t) + np.where(la[..., None] > 0, north, south) * t).clip(0, 255).astype(np.uint8)
clean = cv2.morphologyEx(mars, cv2.MORPH_CLOSE, np.ones((3, 9), np.uint8)); mars = np.where(t > 0, clean, mars)      # without the thin lines of the polar maps
hole = la[:, 0] < -86.9; mars[hole] = mars[np.nonzero(~hole)[0][-1] - 3].mean(0); save('mars-height', mars, 82)
# Jupiter in ultraviolet: the map has the middle 115 degrees; toward the poles its edge goes on, smoothed
u = read('PIA03474.jpg'); u = cv2.cvtColor(u, cv2.COLOR_GRAY2BGR) if u.ndim == 2 else u[..., :3]; rows = np.nonzero(u.max((1, 2)) > 60)[0]; u = u[rows[0] + 22:rows[-1] - 22]; h = round(u.shape[0] * 2048 / u.shape[1]); u = cv2.resize(u, (2048, h), interpolation=cv2.INTER_CUBIC); top = (1024 - h) // 2
u = ((u.astype(np.float32) - u.mean()) * 1.8 + u.mean()).clip(0, 255); full = np.zeros((1024, 2048, 3), np.float32); full[top:top + h] = u
for rows_, edge in ((range(top - 1, -1, -1), u[:24]), (range(top + h, 1024), u[-24:])):
    full[list(rows_)] = edge.astype(np.float32).mean((0, 1))
seam = cv2.GaussianBlur(full, (0, 0), 16); w = np.exp(-(np.minimum(np.abs(np.arange(1024) - top), np.abs(np.arange(1024) - top - h)) / 30.) ** 2)[:, None, None]; save('jupiter-uv', (full * (1 - w) + seam * w).clip(0, 255).astype(np.uint8), 84)


def photo(name, file, x, y, a, tall, wide, size, turn=0, mask=None):
    """x, y: the planet's middle; a: its half width; the picture kept is wide by tall, counted in half widths"""
    i = read(file)[..., :3].astype(np.float32); s = size / (2 * wide * a); M = np.float32([[s, 0, size / 2 - x * s], [0, s, size * tall / wide / 2 - y * s]]); o = cv2.warpAffine(i, M, (size, round(size * tall / wide)), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    alpha = np.full(o.shape[:2], 255, np.float32)
    if mask: yy, xx = np.mgrid[0:o.shape[0], 0:o.shape[1]]; p, q = (xx - size / 2) / (s * a), (yy - o.shape[0] / 2) / (s * a); c, n = np.cos(rad(turn)), np.sin(rad(turn)); d = np.hypot(p * c + q * n, (q * c - p * n) / mask); alpha = np.clip((1.012 - d) / .03, 0, 1) * 255
    save(name, np.dstack([o.clip(0, 255), alpha]).astype(np.uint8), 86)


if __name__ == '__main__':
    photo('jupiter-infrared', 'PIA13760.jpg', 3810, 1163, 1108, 1.1, 1.1, 1200, 22, .935)
    photo('saturn-infrared', 'PIA01268.jpg', 562, 368, 218, 1.22, 2.34, 1100)
    photo('venus-clouds', 'PIA23791.jpg', 1711, 548, 466, 1.05, 1.05, 1000, 0, 1)
