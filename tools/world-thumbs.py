"""The small pictures of the worlds on the page Planets and moons: site/data/worlds/, from the maps in site/data/planets/, and the Moon and Mars from the starting pictures of their own maps (tools/moon-draw.py, tools/mars-draw.py).
  python3 tools/world-thumbs.py      needs opencv-python-headless, numpy, healpy and pillow 12; after tools/planets.py and tools/planet-tiles.py"""
import os, sys
import cv2
import numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/data/'); os.makedirs(D + 'worlds', exist_ok=True); SUN = np.array((-.45, .25, .86)); SUN = SUN / np.linalg.norm(SUN); OWN = {'moon': 'moon/1/start.avif', 'mars': 'mars-test/3/start.avif?2'}
def own(where):
    """the 12 faces as they are in the starting picture, 3 in a row, as a map with longitude 0 in the middle"""
    import io, urllib.request, healpy as hp
    from PIL import Image
    i = np.array(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request('https://data.skystalker.net/maps/' + where, headers={'user-agent': 'planet-map/1.0'}), timeout=60).read())).convert('RGB'))[..., ::-1]
    lon, lat = np.meshgrid((np.arange(2048) + .5) / 2048 * 360 - 180, 90 - (np.arange(1024) + .5) / 1024 * 180); x, y, f = hp.pix2xyf(512, hp.ang2pix(512, lon, lat, nest=True, lonlat=True), nest=True); return i[f // 3 * 512 + x, f % 3 * 512 + y]
def ball(name, lon=0, lat=10, n=520, flat=0, ring=0, color=None, out=None, wide=0, even=False):
    """lon, lat: the spot on the map that is in the middle"""
    W, H = int(n * (2.4 if ring else 1.02)), int(n * (1.104 if ring else 1.02)); y, x = np.mgrid[0:H, 0:W]; X = (x - W / 2 + .5) / (n / 2); Y = -(y - H / 2 + .5) / (n / 2) / (1 - flat); r = X * X + Y * Y; Z = np.sqrt(np.clip(1 - r, 0, 1)); a = np.radians(lat); y2, z2 = Y * np.cos(a) + Z * np.sin(a), -Y * np.sin(a) + Z * np.cos(a)
    if color: c = np.ones((H, W, 3), np.float32) * np.float32(color[::-1]) * 255
    else: m = own(OWN[name]) if name in OWN else cv2.imread(D + f'planets/{name}.webp')[..., :3]; h, w = m.shape[:2]; c = cv2.remap(m, (((np.arctan2(X, z2) + np.radians(lon)) / (2 * np.pi) + .5) % 1 * (w - 1)).astype(np.float32), ((.5 - np.arcsin(np.clip(y2, -1, 1)) / np.pi) * (h - 1)).astype(np.float32), cv2.INTER_AREA).astype(np.float32)
    l = np.clip(X * SUN[0] + Y * SUN[1] + Z * SUN[2], 0, 1) ** .75; c *= ((.62 + .42 * Z) if even else (.05 + 1.12 * l))[..., None]; al = np.clip((1 - np.sqrt(r)) * n / 2 + .5, 0, 1)
    if ring: g = cv2.imread(D + 'planets/saturn-ring.webp', -1)[0].astype(np.float32); q = np.hypot(X, Y * (1 - flat) / np.sin(np.radians(ring))); t = (q - 1.241) / (2.274 - 1.241); R = g[np.clip(t * 2047, 0, 2047).astype(int)]; k = R[..., 3] / 255 * ((t > 0) & (t < 1)) * ((Y < 0) | (al <= 0)); c = c * al[..., None] * (1 - k[..., None]) + R[..., :3] * k[..., None]; al = np.maximum(al, k); c /= np.maximum(al, 1e-3)[..., None]
    i = np.dstack([c.clip(0, 255), al * 255]).astype(np.uint8); w = wide or (1040 if ring else 480); cv2.imwrite(D + f'worlds/{out}.webp', cv2.resize(i, (w, round(w * H / W)), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 86])
for n, k in {'mercury': {}, 'venus': dict(name='venus-clouds', lon=15, lat=5), 'moon': dict(lat=0), 'mars': dict(lon=-70), 'earth': dict(lon=-40, lat=20), 'ceres': {}, 'jupiter': dict(lon=-60, lat=3, flat=.065), 'io': dict(lon=80), 'europa': dict(lon=60), 'ganymede': dict(lon=170), 'callisto': dict(lon=-50), 'saturn': dict(lat=18, flat=.098, ring=18), 'titan': dict(color=(.76, .6, .3)), 'rhea': dict(lon=90), 'iapetus': dict(lon=-10),
             'dione': dict(lon=90), 'tethys': dict(lon=-140), 'enceladus': dict(lon=90, lat=-20), 'mimas': dict(lon=-100), 'uranus': dict(color=(.64, .775, .79)), 'neptune': dict(lon=15, lat=-10), 'triton': dict(lat=-30), 'pluto': dict(lon=175, lat=30), 'charon': dict(lat=35)}.items(): ball(k.pop('name', n), out=n, **k)
if len(sys.argv) > 1:      # the Sun, from a map made by pipeline/sun.py: python3 tools/world-thumbs.py <map>.webp
    m = cv2.imread(sys.argv[1]); cv2.imwrite(D + 'planets/sun-now.webp', m); SUN = np.array((0, 0, 1.)); ball('sun-now', lon=float(sys.argv[2]), lat=-3, n=900, out='sun', wide=800, even=True); os.remove(D + 'planets/sun-now.webp')
