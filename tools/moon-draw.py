"""The Moon, every distance drawn for itself, down to the lander of Apollo 11 (owner, 2027-01-02: "Start with Apollo 11"), for the test page site/moon-test.html. The rules and the
drawing of heights and shadows are those of Mars (tools/mars-draw.py). Runs in .github/workflows/moon-test.yml.
  python3 tools/moon-draw.py prep <folder>       fetches the sources and keeps what is needed of them
  python3 tools/moon-draw.py draw <folder> [levels]      all pieces, the starting picture and the index; or only some levels, such as 4,5,6
  color    NASA's CGI Moon Kit (svs.gsfc.nasa.gov/4720): what the orbiter's wide camera measured in red, green and blue light
  heights  LOLA, the laser of the Lunar Reconnaissance Orbiter, NASA/USGS, 118 m; raised from afar (EX), at their true size from nearby
  photos   its wide camera, 100 m (USGS), and its narrow ones around the landing site, 1.3 and 0.5 m, from NASA's Planetary Data System: public domain (lroc.im-ldi.com/about/terms).
           The Sun of the wide map and of the sharpest photo is in the west, so the drawn one is too, and no shadow changes sides on the way down."""
import importlib.util, io, json, math, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import cv2
import healpy as hp
import numpy as np
import tifffile
from PIL import Image
spec = importlib.util.spec_from_file_location('mars', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mars-draw.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
R, E, LEVELS = 1737.4, 1024, 13; DOT = [R * math.sqrt(math.pi / 3) / 2 ** L / E for L in range(LEVELS)]; M = R * 1000
m.R, m.DOT, m.FINE, m.UNIT, m.AZ, m.POLE, m.SUN = R, DOT, .237, .5, math.radians(20), None, math.radians(24); m.EX = EX = lambda px: float(np.interp(math.log(px), np.log([.11, .22, .43, .87, 1.74]), [1.0, 1.15, 1.45, 1.9, 2.5]))
LAT, LON = .6742, 23.4731                                      # the lander, LROC (Wagner and others, 2017)
USGS, PDS = 'https://planetarymaps.usgs.gov/mosaic', 'https://pds.mcp.nasa.gov/data/store/img/lunar_reconnaissance_orbiter/pds4/lroc/lro-l-lroc-5-rdr/LROLRC_2001/EXTRAS/BROWSE'
WIDE, WEST, EAST = 'NAC_ROI/APOLLO11HIA/NAC_ROI_APOLLO11HIA_E010N0234.TIF', 'NAC_DTM/APOLLO11/NAC_DTM_APOLLO11_M150361817_50CM.TIF', 'NAC_ROI/APOLLO11HIB/NAC_ROI_APOLLO11HIB_E006N0235.TIF'
# ---- the sources
def part(url, a, n):
    for k in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'planet-map/1.0', 'Range': f'bytes={a}-{a + n - 1}'}), timeout=300) as r: b = r.read()
            if len(b) == n: return b
        except Exception as e: print(e)
        time.sleep(2 ** k)
    raise SystemExit(f'not loaded: {url}')
def halved(url, out):                                          # a map too large to keep, read in strips and kept at half its size
    if os.path.exists(out): return
    p = tifffile.TiffFile(io.BytesIO(part(url, 0, 4 << 20))).pages[0]; h, w = p.shape; t = p.dtype; at, one = p.dataoffsets[0], w * t.itemsize; assert p.compression == 1 and p.dataoffsets[1] - at == one * p.rowsperstrip; o = np.lib.format.open_memmap(out + '.part.npy', 'w+', t, (h // 2, w // 2))
    def strip(y): n = min(512, h // 2 * 2 - y); a = np.frombuffer(part(url, at + y * one, n * one), t.newbyteorder(p.parent.byteorder)).reshape(n, w).astype(np.float32); o[y // 2:(y + n) // 2] = np.round(cv2.resize(a[:, :w // 2 * 2], (w // 2, n // 2), interpolation=cv2.INTER_AREA))
    with ThreadPoolExecutor(6) as pool: list(pool.map(strip, range(0, h // 2 * 2, 512)))
    o.flush(); del o; os.rename(out + '.part.npy', out)
def crop(url, out, half):                                      # the part of it around the landing site, as it is
    if os.path.exists(out): return
    f = tifffile.TiffFile(io.BytesIO(part(url, 0, 4 << 20))); p = f.pages[0]; h, w = p.shape; t = p.dtype; s = math.pi * 2 * M / w; r, c, n = int((90 - LAT) / 180 * h), int((LON + 180) / 360 * w), int(half / s); one = w * t.itemsize
    a = np.frombuffer(part(url, p.dataoffsets[0] + (r - n) * one, 2 * n * one), t.newbyteorder(f.byteorder)).reshape(2 * n, w)[:, c - n:c + n]; np.savez(out, a=a.astype(t), x=((c - n) / w * 360 - 180 - LON) / 360 * math.pi * 2 * M, y=(90 - (r - n) / h * 180 - LAT) / 360 * math.pi * 2 * M, s=s)
def prep(folder):
    os.makedirs(folder, exist_ok=True); halved(f'{USGS}/Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif', f'{folder}/height.npy'); halved(f'{USGS}/Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif', f'{folder}/wac200.npy'); crop(f'{USGS}/Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif', f'{folder}/wac.npz', 400000)
    if not os.path.exists(f'{folder}/color800.npy'): c = tifffile.imread(io.BytesIO(m.get('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_16bit_srgb.tif', 900))); np.save(f'{folder}/color800.npy', np.stack([cv2.resize(c[..., i], (13680, 6840), interpolation=cv2.INTER_AREA) for i in range(3)], 2)); del c
    for f in (WIDE, WEST, EAST):
        g = f"{folder}/{f.split('/')[-1]}"
        if not os.path.exists(g): open(g + '.part', 'wb').write(m.get(f'{PDS}/{f}', 900)); os.rename(g + '.part', g)
# ---- the photos around the landing site, each on a flat grid around the lander (meters, right and up), as how much brighter than what is around it, as a logarithm
def blur(a, s): return m.soft(a, s)
def onto(folder, f, s, x, y):                                  # a photo on a grid of s meters, x and y meters from the lander to the edges; and where there is one
    f = f"{folder}/{f.split('/')[-1]}"; g = tifffile.TiffFile(f).geotiff_metadata; a = tifffile.memmap(f, mode='r'); px, t = g['ModelPixelScale'][0], g['ModelTiepoint']; lon0, std = g['ProjCenterLongGeoKey'], math.cos(math.radians(g['ProjStdParallel1GeoKey'])); k = std / math.cos(math.radians(LAT))
    cx, cy = (M * math.radians(LON - lon0) * std - t[3]) / px, (t[4] - M * math.radians(LAT)) / px; c0, c1, r0, r1 = (int(v) for v in (max(0, cx - x * k / px - 4), min(a.shape[1], cx + x * k / px + 4), max(0, cy - y / px - 4), min(a.shape[0], cy + y / px + 4))); q = np.array(a[r0:r1, c0:c1]); n = max(1, int(s / px)); ok = (q > 0).astype(np.uint8) * 255
    if n > 1: q, ok = (cv2.resize(v, None, fx=1 / n, fy=1 / n, interpolation=cv2.INTER_AREA) for v in (q, ok))
    w, h = int(2 * x / s), int(2 * y / s); X, Y = np.meshgrid((((np.arange(w) + .5) * s - x) * k / px).astype(np.float32), ((y - (np.arange(h) + .5) * s) / px).astype(np.float32)); X = ((X + cx - c0) / n - .5).astype(np.float32); Y = ((cy - Y - r0) / n - .5).astype(np.float32); q = cv2.remap(q.astype(np.float32), X, Y, cv2.INTER_CUBIC, borderValue=0); ok = cv2.remap(ok, X, Y, cv2.INTER_LINEAR, borderValue=0) > 250
    d = cv2.distanceTransform(cv2.copyMakeBorder(ok.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 3)[1:-1, 1:-1] * s; l = np.log(np.maximum(q, 1.5)); l = np.where(ok, l, l[ok].mean()); return l.astype(np.float32), d
def fine(l, d, s, much): w = (d > s * 2).astype(np.float32); t = blur(w, much / s); return (l - blur(l * w, much / s) / np.maximum(t, .05)) * w      # what is finer than so many meters, also next to where the photo ends
class Flat:
    def __init__(self, a, s, x, y): self.all = [(a, s)]; self.x, self.y = x, y
    def at(self, X, Y, px):
        while px > self.all[-1][1] * 2 and min(self.all[-1][0].shape) > 64: a, s = self.all[-1]; self.all.append((cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA), s * 2))
        k = max(i for i, (_, s) in enumerate(self.all) if s <= max(px * 1.05, self.all[0][1])); a, s = self.all[k]; return cv2.remap(a, ((X + self.x) / s - .5).astype(np.float32), ((self.y - Y) / s - .5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def site(folder):
    global W, A, B, AW, BW
    z = np.load(f'{folder}/wac.npz'); s = float(z['s']); a = np.log(np.maximum(z['a'].astype(np.float32), 2)); W = Flat(a - blur(a, 700 / s), s, -float(z['x']), float(z['y']))
    def under(s, x, y):                                        # the wide map on such a grid, in strips to spare the memory
        w, h = int(2 * x / s), int(2 * y / s); o = np.empty((h, w), np.float32); X = (np.arange(w, dtype=np.float32) + .5) * s - x
        for r in range(0, h, 512): Y = y - (np.arange(r, min(h, r + 512), dtype=np.float32) + .5) * s; o[r:r + 512] = W.at(*np.meshgrid(X, Y), s)
        return o
    s, x, y = 3.2, 12500, 24000; l, d = onto(folder, WIDE, s, x, y); A = Flat(blur(under(s, x, y), 110 / s) + fine(l, d, s, 110) * .85, s, x, y); AW = Flat(np.clip(d / 3500, 0, 1), s, x, y); del l, d
    s, x, y = .42, 2200, 2200; l, d = onto(folder, WEST, s, x, y); e, f = onto(folder, EAST, s, x, y); both = np.minimum(d, f); path = fine(fine(e, f, s, 12) * .5 + fine(l, d, s, 12) * .5, both, s, 12) * np.clip(both / 60, 0, 1); del both      # both photos together, lit from opposite sides: the shadows cancel, the footpath stays
    near = fine(l, d, s, 160); del l; other = fine(e, f, s, 160); del e, f; c = path.shape[0] // 2; k = int(14 / s); keep = path[c - k:c + k, c - k:c + k].copy()
    for q in (near, other): path *= 1 - np.clip(blur((q < -.45).astype(np.float32), 3.5) * 5 - .12, 0, 1)      # not in or beside the shadows of either, where the other has none; but at the lander itself
    path[c - k:c + k, c - k:c + k] = keep; del other, q; near *= .95; near += path * .9; del path; near += blur(under(s, x, y), 160 / s); B = Flat(near, s, x, y); BW = Flat(np.clip(d / 500, 0, 1), s, x, y)
def photo(L, lon, lat):
    px = DOT[L] * 1000; X, Y = np.radians((lon - LON + 180) % 360 - 180) * M * math.cos(math.radians(LAT)), np.radians(lat - LAT) * M
    if L == 3: return m.sample(FAR, lon, lat)
    o = W.at(X, Y, px); ease = lambda t: t * t * (3 - 2 * t)
    for a, w in ((A, AW), (B, BW)):
        if (abs(X) < a.x).any() and (abs(Y) < a.y).any() and abs(X).min() < a.x and abs(Y).min() < a.y: k = ease(np.clip(w.at(X, Y, px), 0, 1)) * (abs(X) < a.x) * (abs(Y) < a.y); o = o * (1 - k) + a.at(X, Y, px) * k
    return o
# ---- drawing
MUCH = lambda L: (0, 0, 0, .45, .85)[L] if L < 5 else 1.0      # how much the photos tell
def block(L, n, x0, x1, y0, y1):
    px = DOT[L]; lon, lat = m.lattice(L, n, x0, x1, y0, y1); k = (x1 - x0) // 2; lon0, lat0 = float(lon[k, k]), float(lat[k, k]); X, Y = m.flat(lon0, lat0, lon, lat); half = max(abs(X).max(), abs(Y).max()); lit, form, q, N = m.relief(min(L, 4), lon0, lat0, half); at = lambda a: cv2.remap(a, (X / q + N).astype(np.float32), (Y / q + N).astype(np.float32), cv2.INTER_CUBIC)
    c = [m.sample(m.fit(COLOR[i], .798, px), lon, lat) / 65535 for i in range(3)]; o = np.stack([np.where(v <= .04045, v / 12.92, ((np.maximum(v, 0) + .055) / 1.055) ** 2.4) for v in c[::-1]], 2).astype(np.float32); u = MUCH(L); v = np.maximum(at(lit), m.FILL * .5) ** (.80 - .25 * u) * np.exp(1.6 * at(form) * (1 - .55 * u))
    if u: v *= np.maximum(np.exp(photo(L, lon, lat) * u), .07)
    o = o * v[..., None] * EXP; y = o @ np.float32([.07, .72, .21]); o *= (np.where(y > .5, .5 + .5 * np.tanh((y - .5) / .5), y) / np.maximum(y, 1e-4))[..., None]; o = np.clip(o / np.maximum(1, o.max(2))[..., None], 0, 1); return (np.where(o <= .0031308, 12.92 * o, 1.055 * o ** (1 / 2.4) - .055) * 255 + .5).astype(np.uint8)
EXP = 1.15
def draw(L, n):
    k = max(1, 8 >> L); s = E // k; o = np.empty((E, E, 3), np.uint8)
    for a in range(k):
        for b in range(k): o[a * s:a * s + s, b * s:b * s + s] = block(L, n, a * s, a * s + s, b * s, b * s + s)
    return o
def begin(folder):
    global COLOR, FAR
    cv2.setNumThreads(1); h = np.load(f'{folder}/height.npy', mmap_mode='r'); m.HEIGHT = m.halves(h, 3, f'{folder}/height'); m.MID = 0; c = np.load(f'{folder}/color800.npy', mmap_mode='r'); COLOR = []
    for i in range(3):
        f = f'{folder}/color-{i}.npy'
        if not os.path.exists(f): np.save(f, c[..., i])
        COLOR.append(m.halves(np.load(f, mmap_mode='r'), 2, f'{folder}/color-{i}'))
    f = f'{folder}/far.npy'
    if not os.path.exists(f): a = np.log(np.maximum(np.load(f'{folder}/wac200.npy').astype(np.float32), 2)); a -= cv2.resize(cv2.GaussianBlur(cv2.resize(a, None, fx=1 / 4, fy=1 / 4, interpolation=cv2.INTER_AREA), (0, 0), 1.2), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR); np.save(f, a.astype(np.float16)); del a
    FAR = np.load(f, mmap_mode='r'); f = f'{folder}/sizes.json'
    if not os.path.exists(f):
        z = (np.arange(48) + .5) / 48 * 1.9 - .95; p = list(zip((np.arange(48) * 137.508 % 360).tolist(), np.degrees(np.arcsin(z)).tolist())); out = []
        for L in range(5):
            with ThreadPoolExecutor(4) as pool: a = list(pool.map(lambda q: m.relief(L, *q, 120 * DOT[L] * 2 ** max(0, L - 3), learn=True), p))
            out.append([None if a[0][k] is None else [float(np.median([r[k][j] for r in a])) for j in (0, 1)] for k in range(8)])
        json.dump(out, open(f, 'w'))
    m.SIZES = json.load(open(f))
def which():                                                   # all of the Moon to level 3, and below it what one sees on the way to the lander
    have = {L: list(range(12 * 4 ** L)) for L in range(4)}; v = np.array(hp.ang2vec(LON, LAT, lonlat=True))
    for L in range(4, LEVELS): have[L] = sorted(c for c in hp.query_disc(2 ** L, v, 2.4 * math.sqrt(math.pi / 3) / 2 ** L, nest=True).tolist() if c >> 2 in set(have[L - 1]))
    return have
def runs(a): o = []; a = np.array(a); cut = np.flatnonzero(np.diff(a) > 1) + 1; end = 0; [o.extend([int(g[0]) - end, len(g)]) or (end := int(g[-1]) + 1) for g in np.split(a, cut)]; return o
def pieces(folder, levels=None):
    begin(folder); site(folder); have = which(); m.draw = draw; todo = [(L, n) for L in reversed(range(LEVELS)) if not levels or L in levels for n in have[L]]; print({L: len(a) for L, a in have.items()}); m.many(folder, todo, os.cpu_count())
    if levels: return
    a = np.zeros((2048, 1536, 3), np.uint8)
    for n in range(12): a[n // 3 * 512:n // 3 * 512 + 512, n % 3 * 512:n % 3 * 512 + 512] = cv2.resize(np.array(Image.open(f'{folder}/out/0/{n}.avif').convert('RGB'))[..., ::-1], (512, 512), interpolation=cv2.INTER_AREA)
    m.save(folder, 'start', a, 60); json.dump({str(L): runs(a) for L, a in have.items()}, open(f'{folder}/out/index.json', 'w'), separators=(',', ':'))
if __name__ == '__main__': prep(sys.argv[2]) if sys.argv[1] == 'prep' else pieces(sys.argv[2], [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None)
