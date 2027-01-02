"""The Moon, every distance drawn for itself, down to the six landers of Apollo (owner, 2027-01-02: "Draw the whole Moon"). The rules and the drawing of heights and shadows are
those of Mars (tools/mars-draw.py). Runs in .github/workflows/moon.yml.
  python3 tools/moon-draw.py low <folder>              levels 0 to 3, the starting picture and the index
  python3 tools/moon-draw.py faces <folder> 0,1,2      level 4 of these faces of the 12
  python3 tools/moon-draw.py site <folder> "Apollo 11"      levels 5 to 12 around a landing site
  color    NASA's CGI Moon Kit (svs.gsfc.nasa.gov/4720): what the orbiter's wide camera measured in red, green and blue light
  heights  LOLA, the laser of the Lunar Reconnaissance Orbiter, NASA/USGS, 118 m; raised from afar (EX), at their true size from nearby
  photos   its wide camera, 100 m (USGS), and its narrow ones around the landing sites, about 1 and 0.5 m, from NASA's Planetary Data System: public domain (lroc.im-ldi.com/about/terms).
           The Sun of the wide map is in the west, and so is that of the sharpest photos but for Apollo 15, so the drawn one is too, and the shadows keep their side on the way down.
           Of Apollo 15 there is none with the Sun in the west; to turn the light by the measured heights was tried and made streaks."""
import importlib.util, io, json, math, os, shutil, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import cv2
import healpy as hp
import numpy as np
import tifffile
from PIL import Image
spec = importlib.util.spec_from_file_location('mars', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mars-draw.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
R, E, LEVELS = 1737.4, 1024, 13; DOT = [R * math.sqrt(math.pi / 3) / 2 ** L / E for L in range(LEVELS)]; M = R * 1000
m.R, m.DOT, m.FINE, m.UNIT, m.AZ, m.POLE, m.SUN = R, DOT, .237, .5, math.radians(20), None, math.radians(24); m.EX = EX = lambda px: float(np.interp(math.log(px), np.log([.11, .22, .43, .87, 1.74]), [1.0, 1.15, 1.45, 1.9, 2.5]))
USGS, PDS = 'https://planetarymaps.usgs.gov/mosaic', 'https://pds.mcp.nasa.gov/data/store/img/lunar_reconnaissance_orbiter/pds4/lroc/lro-l-lroc-5-rdr/LROLRC_2001/EXTRAS/BROWSE'; WAC = f'{USGS}/Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif'
roi, dtm = lambda g, n: f'NAC_ROI/{g}/NAC_ROI_{g}_{n}.TIF', lambda g, n: f'NAC_DTM/{g}/NAC_DTM_{g}_{n}.TIF'
# latitude and longitude of the lander (LROC, Coordinates of Human Features, 2016), a wide photo, the sharpest, and for Apollo 11 one lit from the other side, which shows the footpath
SITES = {'Apollo 11': (.67416, 23.47314, roi('APOLLO11HIA', 'E010N0234'), dtm('APOLLO11', 'M150361817_50CM'), roi('APOLLO11HIB', 'E006N0235')), 'Apollo 12': (-3.0128, -23.4219, roi('APOLLO12LOA', 'E024S3368'), dtm('APOLLO12', 'M120005333_50CM'), None),
  'Apollo 14': (-3.64589, -17.47194, roi('APOLLO14LOA', 'E038S3426'), dtm('APOLLO14', 'M150633128_50CM'), None), 'Apollo 15': (26.13239, 3.6333, dtm('APOLLO15_2', 'M1121209902_120CM'), dtm('APOLLO15', 'M111571816_50CM'), None),
  'Apollo 16': (-8.9734, 15.5011, roi('APOLLO16LOA', 'E090S0155'), dtm('APOLLO16_2', 'M152770233_50CM'), None), 'Apollo 17': (20.1911, 30.7723, roi('APOLLO17LOA', 'E201N0308'), dtm('APOLLO17_1', 'M134985003_60CM'), None)}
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
def keep(url, out):
    if not os.path.exists(out): open(out + '.part', 'wb').write(m.get(url, 900)); os.rename(out + '.part', out)
def begin(folder):                                             # what every part needs: the heights, the color, and how strong the landforms of each size are
    global COLOR
    os.makedirs(folder, exist_ok=True); cv2.setNumThreads(1); halved(f'{USGS}/Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif', f'{folder}/height.npy'); m.HEIGHT = m.halves(np.load(f'{folder}/height.npy', mmap_mode='r'), 3, f'{folder}/height'); m.MID = 0; COLOR = []
    if not os.path.exists(f'{folder}/color-2.npy'):
        c = tifffile.imread(io.BytesIO(m.get('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_16bit_srgb.tif', 900)))
        for i in range(3): np.save(f'{folder}/color-{i}.npy', cv2.resize(c[..., i], (13680, 6840), interpolation=cv2.INTER_AREA))
        del c
    for i in range(3): COLOR.append(m.halves(np.load(f'{folder}/color-{i}.npy', mmap_mode='r'), 2, f'{folder}/color-{i}'))
    f = f'{folder}/sizes.json'
    if not os.path.exists(f):
        z = (np.arange(48) + .5) / 48 * 1.9 - .95; p = list(zip((np.arange(48) * 137.508 % 360).tolist(), np.degrees(np.arcsin(z)).tolist())); out = []
        for L in range(5):
            with ThreadPoolExecutor(4) as pool: a = list(pool.map(lambda q: m.relief(L, *q, 120 * DOT[L] * 2 ** max(0, L - 3), learn=True), p))
            out.append([None if a[0][k] is None else [float(np.median([r[k][j] for r in a])) for j in (0, 1)] for k in range(8)])
        json.dump(out, open(f, 'w'))
    m.SIZES = json.load(open(f)); m.draw = draw
def far(folder, sharp):                                        # the wide photos of the whole Moon, and how bright they are around every place
    global FAR, LOW
    halved(WAC, f'{folder}/wac200.npy'); a = np.load(f'{folder}/wac200.npy', mmap_mode='r'); f = f'{folder}/low.npy'
    if not os.path.exists(f): b = cv2.resize(np.log(np.maximum(a, 2).astype(np.float32)), None, fx=1 / 4, fy=1 / 4, interpolation=cv2.INTER_AREA); np.save(f, cv2.GaussianBlur(b, (0, 0), 1.1)); del b
    LOW = np.load(f); FAR = a
    if sharp: keep_large(WAC, f'{folder}/wac.tif'); FAR = tifffile.memmap(f'{folder}/wac.tif', mode='r')
def keep_large(url, out):
    if os.path.exists(out): return
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'planet-map/1.0'}), timeout=900) as r, open(out + '.part', 'wb') as f: shutil.copyfileobj(r, f, 1 << 24)
    os.rename(out + '.part', out)
# ---- the photos around the landing site, each on a flat grid around the lander (meters, right and up), as how much brighter than what is around it, as a logarithm
def blur(a, s): return m.soft(a, s)
def onto(folder, f, s, x, y):                                  # a photo on a grid of s meters, x and y meters from the lander to the edges; and where there is one
    f = f"{folder}/{f.split('/')[-1]}"; g = tifffile.TiffFile(f).geotiff_metadata; a = tifffile.memmap(f, mode='r'); px, t = g['ModelPixelScale'][0], g['ModelTiepoint']; lon0, std = g['ProjCenterLongGeoKey'], math.cos(math.radians(g['ProjStdParallel1GeoKey'])); k = std / math.cos(math.radians(LAT))
    cx, cy = (M * math.radians((LON - lon0 + 180) % 360 - 180) * std - t[3]) / px, (t[4] - M * math.radians(LAT)) / px; c0, c1, r0, r1 = (int(v) for v in (max(0, cx - x * k / px - 4), min(a.shape[1], cx + x * k / px + 4), max(0, cy - y / px - 4), min(a.shape[0], cy + y / px + 4))); q = np.array(a[r0:r1, c0:c1]); n = max(1, int(s / px)); ok = (q > 0).astype(np.uint8) * 255
    if n > 1: q, ok = (cv2.resize(v, None, fx=1 / n, fy=1 / n, interpolation=cv2.INTER_AREA) for v in (q, ok))
    w, h = int(2 * x / s), int(2 * y / s); X, Y = np.meshgrid((((np.arange(w) + .5) * s - x) * k / px).astype(np.float32), ((y - (np.arange(h) + .5) * s) / px).astype(np.float32)); X = ((X + cx - c0) / n - .5).astype(np.float32); Y = ((cy - Y - r0) / n - .5).astype(np.float32); q = cv2.remap(q.astype(np.float32), X, Y, cv2.INTER_CUBIC, borderValue=0); ok = cv2.remap(ok, X, Y, cv2.INTER_LINEAR, borderValue=0) > 250
    d = cv2.distanceTransform(cv2.copyMakeBorder(ok.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 3)[1:-1, 1:-1] * s; l = np.log(np.maximum(q, 1.5)); l = np.where(ok, l, l[ok].mean()); return l.astype(np.float32), d
def fine(l, d, s, much): w = (d > s * 2).astype(np.float32); t = blur(w, much / s); return (l - blur(l * w, much / s) / np.maximum(t, .05)) * w      # what is finer than so many meters, also next to where the photo ends
class Flat:
    def __init__(self, a, s, x, y): self.all = [(a, s)]; self.x, self.y = x, y
    def at(self, X, Y, px):
        while px > self.all[-1][1] * 2 and min(self.all[-1][0].shape) > 64: a, s = self.all[-1]; self.all.append((cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA), s * 2))
        k = max(i for i, (_, s) in enumerate(self.all) if s <= max(px * 1.05, self.all[0][1])); a, s = self.all[k]; return cv2.remap(a, ((X + self.x) / s - .5).astype(np.float32), ((self.y - Y) / s - .5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def site(folder, name):
    global LAT, LON, W, A, B, AW, BW
    LAT, LON, WIDE, WEST, EAST = SITES[name]; crop(WAC, f'{folder}/wac-{name}.npz', 400000)
    for f in (WIDE, WEST, EAST): f and keep(f'{PDS}/{f}', f"{folder}/{f.split('/')[-1]}")
    z = np.load(f'{folder}/wac-{name}.npz'); s = float(z['s']); a = np.log(np.maximum(z['a'].astype(np.float32), 2)); W = Flat(a - blur(a, 700 / s), s, -float(z['x']), float(z['y']))
    def under(s, x, y):                                        # the wide map on such a grid, in strips to spare the memory
        w, h = int(2 * x / s), int(2 * y / s); o = np.empty((h, w), np.float32); X = (np.arange(w, dtype=np.float32) + .5) * s - x
        for r in range(0, h, 512): Y = y - (np.arange(r, min(h, r + 512), dtype=np.float32) + .5) * s; o[r:r + 512] = W.at(*np.meshgrid(X, Y), s)
        return o
    s, x, y = 3.2, 12500, 24000; l, d = onto(folder, WIDE, s, x, y); A = Flat(blur(under(s, x, y), 110 / s) + fine(l, d, s, 110) * .85, s, x, y); AW = Flat(np.clip(d / 3500, 0, 1), s, x, y); del l, d
    s, x, y = .42, 2200, 2200; l, d = onto(folder, WEST, s, x, y); near = fine(l, d, s, 160)
    if EAST:                                                   # both photos together, lit from opposite sides: the shadows cancel, the footpath stays
        e, f = onto(folder, EAST, s, x, y); both = np.minimum(d, f); path = fine(fine(e, f, s, 12) * .5 + fine(l, d, s, 12) * .5, both, s, 12) * np.clip(both / 60, 0, 1); del both, l; other = fine(e, f, s, 160); del e, f; c = path.shape[0] // 2; k = int(14 / s); lander = path[c - k:c + k, c - k:c + k].copy()
        for q in (near, other): path *= 1 - np.clip(blur((q < -.45).astype(np.float32), 3.5) * 5 - .12, 0, 1)      # not in or beside the shadows of either, where the other has none; but at the lander itself
        path[c - k:c + k, c - k:c + k] = lander; del other, q; near *= .95; near += path * .9; del path
    else: near *= .95
    near += blur(under(s, x, y), 160 / s); B = Flat(near, s, x, y); BW = Flat(np.clip(d / 500, 0, 1), s, x, y)
def photo(L, lon, lat):
    if L < 5: a = np.log(np.maximum(m.sample(FAR, lon, lat), 2)) - m.sample(LOW, lon, lat); return np.clip(a, -2.5, 1.2)
    px = DOT[L] * 1000; X, Y = np.radians((lon - LON + 180) % 360 - 180) * M * math.cos(math.radians(LAT)), np.radians(lat - LAT) * M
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
def which():                                                   # all of the Moon to level 4, and below it what one sees on the way to each lander
    have = {L: list(range(12 * 4 ** L)) for L in range(5)}; own = {k: [] for k in SITES}
    for L in range(5, LEVELS):
        up = set(have[L - 1]); have[L] = []
        for k, (la, lo, *_) in SITES.items(): a = [c for c in hp.query_disc(2 ** L, np.array(hp.ang2vec(lo, la, lonlat=True)), 2.4 * math.sqrt(math.pi / 3) / 2 ** L, nest=True).tolist() if c >> 2 in up and c not in have[L]]; have[L] += a; own[k] += [(L, c) for c in a]
        have[L].sort()
    return have, own
def runs(a): o = []; a = np.array(a); cut = np.flatnonzero(np.diff(a) > 1) + 1; end = 0; [o.extend([int(g[0]) - end, len(g)]) or (end := int(g[-1]) + 1) for g in np.split(a, cut)]; return o
def low(folder):
    begin(folder); far(folder, False); have, _ = which(); m.many(folder, [(L, n) for L in (3, 2, 1, 0) for n in have[L]], os.cpu_count()); a = np.zeros((2048, 1536, 3), np.uint8)
    for n in range(12): a[n // 3 * 512:n // 3 * 512 + 512, n % 3 * 512:n % 3 * 512 + 512] = cv2.resize(np.array(Image.open(f'{folder}/out/0/{n}.avif').convert('RGB'))[..., ::-1], (512, 512), interpolation=cv2.INTER_AREA)
    m.save(folder, 'start', a, 60); json.dump({str(L): runs(a) for L, a in have.items()}, open(f'{folder}/out/index.json', 'w'), separators=(',', ':'))
def faces(folder, l): begin(folder); far(folder, True); m.many(folder, [(4, n) for f in map(int, l.split(',')) for n in range(f << 8, (f + 1) << 8)], os.cpu_count())
def around(folder, name): begin(folder); site(folder, name); m.many(folder, which()[1][name], os.cpu_count())
if __name__ == '__main__': {'low': low, 'faces': faces, 'site': around}[sys.argv[1]](*sys.argv[2:])
