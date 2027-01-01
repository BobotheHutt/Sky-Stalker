"""The pictures for the close-up of the Moon and the planets (site/closeup.js) that come in one piece; tools/planet-tiles.py makes the rest.
  python3 tools/planets.py <folder with the sources>      needs opencv-python-headless and numpy
Sources, by the names they have in the folder:
  PIA07782 PIA03474 PIA23791 (.jpg)     https://images.nasa.gov/, the original size of each
  saturn saturn-ring (.webp)            https://github.com/johnmorrisdotca/wakusei-planets, textures/*-2048.webp; its NOTICE.md says where each is from
Maps are 2 to 1 with longitude 0 in the middle and east to the right."""
import os, sys
import cv2
import numpy as np
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/data/planets/'); os.makedirs(OUT, exist_ok=True)
read = lambda n: cv2.imread(os.path.join(SRC, n), cv2.IMREAD_UNCHANGED)
fit = lambda i, w: cv2.resize(i, (w, w // 2), interpolation=cv2.INTER_AREA if i.shape[1] > w else cv2.INTER_CUBIC)
def save(name, i, q=82): cv2.imwrite(OUT + name + '.webp', i, [cv2.IMWRITE_WEBP_QUALITY, q])
def both(name, i, q=82): save(name, fit(i, 4096), q); save(name + '-small', fit(i, 2048), q)      # the small one for phones

both('jupiter', read('PIA07782.jpg'), 84)
save('saturn', read('saturn.webp'), 84)
ring = read('saturn-ring.webp'); save('saturn-ring', np.repeat(ring, 2, 0), 92)
# Jupiter in ultraviolet: the map has the middle 115 degrees; toward the poles its edge goes on, smoothed
u = read('PIA03474.jpg'); u = cv2.cvtColor(u, cv2.COLOR_GRAY2BGR) if u.ndim == 2 else u[..., :3]; rows = np.nonzero(u.max((1, 2)) > 60)[0]; u = u[rows[0] + 22:rows[-1] - 22]; h = round(u.shape[0] * 2048 / u.shape[1]); u = cv2.resize(u, (2048, h), interpolation=cv2.INTER_CUBIC); top = (1024 - h) // 2
u = ((u.astype(np.float32) - u.mean()) * 1.8 + u.mean()).clip(0, 255); full = np.zeros((1024, 2048, 3), np.float32); full[top:top + h] = u
for rows_, edge in ((range(top - 1, -1, -1), u[:24]), (range(top + h, 1024), u[-24:])):
    full[list(rows_)] = edge.astype(np.float32).mean((0, 1))
seam = cv2.GaussianBlur(full, (0, 0), 16); w = np.exp(-(np.minimum(np.abs(np.arange(1024) - top), np.abs(np.arange(1024) - top - h)) / 30.) ** 2)[:, None, None]; save('jupiter-uv', (full * (1 - w) + seam * w).clip(0, 255).astype(np.uint8), 84)
# Venus's clouds, a photo cut out around the planet, whose middle and half width are given in its own pixels
i = read('PIA23791.jpg')[..., :3].astype(np.float32); x, y, a, half, size = 1711, 548, 466, 1.05, 1000; s = size / (2 * half * a); o = cv2.warpAffine(i, np.float32([[s, 0, size / 2 - x * s], [0, s, size / 2 - y * s]]), (size, size), flags=cv2.INTER_CUBIC)
yy, xx = np.mgrid[0:size, 0:size]; alpha = np.clip((1.012 - np.hypot(xx - size / 2, yy - size / 2) / (s * a)) / .03, 0, 1) * 255; save('venus-clouds', np.dstack([o.clip(0, 255), alpha]).astype(np.uint8), 86)
