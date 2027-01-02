"""Mars, every distance drawn for itself (owner, 2027-01-02), as pieces for the test page site/mars-test.html. Runs in .github/workflows/mars-test.yml.
  python3 tools/mars-draw.py stats <folder>                how strong the landforms of each size are, over the whole planet: read by all the rest
  python3 tools/mars-draw.py low <folder>                  levels 0 to 3, the starting picture, the map the site had, and the index
  python3 tools/mars-draw.py face <0 to 11> <folder>       levels 4 and 5 of a face
  python3 tools/mars-draw.py places <folder>               levels 6 to 10, around the landing sites
  python3 tools/mars-draw.py pole <folder>                 the far north and south again, alone
Pieces: HEALPix, nested; a piece of level L is 1024 dots wide, row is x and column is y.
Mapmakers do not shrink a detailed map, they draw each scale anew. So: color from one clean map at every distance; the shape of the ground from its measured heights, lit by a low
Sun from the upper left, with the shadows it casts; the photos only from near by, and of them only what is finer than the heights can tell.
  color    between the measured spectra of Mars's darkest and brightest ground (McCord and Westphal 1971: Syrtis Major and Arabia, as given by doi 10.5281/zenodo.17470005, CC BY 4.0),
           seen by the standard eye (CIE 1931) in sunlight, by the brightness that the Thermal Emission Spectrometer measured (USGS), finer detail of it from Viking (USGS).
           Nothing is tinted to look nice (owner: "don't lie to make it pretty"). Not measured: the white of the ice.
  heights  MOLA, NASA/USGS, 463 m. They are raised (EX), most from afar: at their true size Mars would look smooth from there. The page says so.
  photos   the Context Camera, NASA/JPL/MSSS/The Murray Lab, as cut by the CDS in Strasbourg (HiPS CDS/P/Mars/MRO-CTX, ODbL 1.0), as fetched once by tools/mars-photos.py"""
import json, math, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import cv2
import healpy as hp
import numpy as np
from PIL import Image
LIVE, USGS, R, E = 'https://data.skystalker.net/maps/mars-test/2', 'https://planetarymaps.usgs.gov/mosaic', 3389.5, 1024; DOT = [R * math.sqrt(math.pi / 3) / 2 ** L / E for L in range(11)]      # kilometers a dot, by level
SUN, FILL, EXP, FORM = math.radians(20), .20, 1.36, 2.6; BRIGHT, DARK, ICE = (np.float32(c) for c in ((.0744, .1757, .3396), (.0613, .1021, .1564), (.40, .43, .44))); MARGIN = 260      # colors: blue, green, red, as light
FINE, UNIT, AZ, POLE = .463, 1, math.radians(46), 86.7      # kilometers a dot of the heights, and their unit in meters; where the Sun is, north of west; how far toward the poles they were measured. tools/moon-draw.py sets its own
EX = lambda px: float(np.interp(math.log(px), np.log([.125, .375, 1.25, 3.17, 6.67]), [1.1, 1.3, 2.0, 3.2, 4.6]))
def near(px): t = min(1, max(0, (math.log(2.17) - math.log(px)) / math.log(10))); return t * t * (3 - 2 * t)      # how much the photos tell: nothing from afar, all from 0.2 km a dot
def get(url, wait=120):
    for n in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'planet-map/1.0'}), timeout=wait) as r: return r.read()
        except Exception as e:
            if '404' in str(e): return None
            time.sleep(2 ** n)
    raise SystemExit(f'not loaded: {url}')
def soft(a, s):                                                # a wide blur is made on a smaller picture
    k = 1
    while s / k > 5: k *= 2
    if k == 1: return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REFLECT)
    h, w = a.shape[:2]; b = cv2.resize(a, (max(8, round(w / k)), max(8, round(h / k))), interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(b, (0, 0), s / k, borderType=cv2.BORDER_REFLECT), (w, h), interpolation=cv2.INTER_CUBIC)
# ---- where things are
def spread(n):
    n = np.asarray(n, np.int64); x = y = 0
    for b in range(22): x = x | (n >> 2 * b & 1) << b; y = y | (n >> 2 * b + 1 & 1) << b
    return x, y
ROW, COL = np.array([2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4]), np.array([1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7])
def ball(f, x, y):                                             # a place on a face, 0 to 1, as longitude and latitude. Past the edge it goes on as the formula does, which is right but for the faces at the poles
    j = ROW[f] - x - y; north, south = j < 1, j > 3; n = np.where(north, j, np.where(south, 4 - j, 1.)); n = np.maximum(n, 1e-9); z = np.where(north, 1 - n * n / 3, np.where(south, n * n / 3 - 1, (2 - j) * 2 / 3)); return np.degrees((COL[f] * n + x - y) * math.pi / 4 / n), np.degrees(np.arcsin(np.clip(z, -1, 1)))
def lattice(L, n, x0, x1, y0, y1):                             # the dots x0 to x1, y0 to y1 of a piece
    f = n >> 2 * L; x, y = spread(n & (1 << 2 * L) - 1); X, Y = np.meshgrid((int(x) + (np.arange(x0, x1) + .5) / E) / 2 ** L, (int(y) + (np.arange(y0, y1) + .5) / E) / 2 ** L, indexing='ij'); return ball(f, X, Y)
def flat(lon0, lat0, lon, lat):                                # right and down of a middle, in kilometers: equal distances from it stay equal
    a, b, c = np.radians(lon - lon0), np.radians(lat), math.radians(lat0); cs = math.sin(c) * np.sin(b) + math.cos(c) * np.cos(b) * np.cos(a); x, y = np.cos(b) * np.sin(a), math.cos(c) * np.sin(b) - math.sin(c) * np.cos(b) * np.cos(a); s = np.hypot(x, y); k = np.where(s > 1e-9, np.arctan2(s, cs) / np.maximum(s, 1e-9), 1) * R; return x * k, -y * k
def back(lon0, lat0, x, y):
    c = math.radians(lat0); r = np.hypot(x, y) / R; s = np.where(r > 1e-9, np.sin(r) / np.maximum(r, 1e-9), 1) / R; u, v, w = x * s, -y * s, np.cos(r); sl = v * math.cos(c) + w * math.sin(c); return lon0 + np.degrees(np.arctan2(u, w * math.cos(c) - v * math.sin(c))), np.degrees(np.arcsin(np.clip(sl, -1, 1)))
# ---- the maps
def sample(a, lon, lat, mid=0):                                # a map of the whole planet, 180 degrees west on its left edge (mid: what longitude is in the middle)
    h, w = a.shape[:2]; x = ((lon - mid + 180) % 360) / 360 * w - .5; y = np.clip((90 - lat) / 180 * h - .5, 0, h - 1.001); i, j = np.floor(y).astype(np.int32), np.floor(x).astype(np.int32); f, g = (y - i).astype(np.float32), (x - j).astype(np.float32); j0, j1 = j % w, (j + 1) % w; i1 = np.minimum(i + 1, h - 1); t = lambda p, q: a[p, q].astype(np.float32); return (t(i, j0) * (1 - g) + t(i, j1) * g) * (1 - f) + (t(i1, j0) * (1 - g) + t(i1, j1) * g) * f
def halves(a, n, f):                                           # the map, and halved again and again: on the disk, so that what is not looked at takes no memory
    out = [a]
    for k in range(1, n + 1):
        d = f'{f}-{k}.npy'
        if not os.path.exists(d):
            b = out[-1]; h, w = b.shape; c = np.empty((h // 2, w // 2), b.dtype)
            for y in range(0, h // 2, 512): q = b[2 * y:2 * min(h // 2, y + 512), :w // 2 * 2].astype(np.float32); c[y:y + 512] = (q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]) / 4
            np.save(d, c); del c
        out.append(np.load(d, mmap_mode='r'))
    return out
def file(folder, name):
    f = f'{folder}/{name}'; os.makedirs(folder, exist_ok=True)
    if not os.path.exists(f): open(f + '.part', 'wb').write(get(f'{USGS}/{name}', 900)); os.rename(f + '.part', f)
    return f
def maps(folder):
    global HEIGHT, TONE, WHITE
    import tifffile
    HEIGHT = halves(tifffile.memmap(file(folder, 'Mars_MGS_MOLA_DEM_mosaic_global_463m.tif'), mode='r'), 3, f'{folder}/height'); d = f'{folder}/tone.npy'
    if not os.path.exists(d):
        t = tifffile.imread(file(folder, 'Mars_MGS_TES_Albedo_mosaic_global_7410m.tif')).astype(np.float32); lat = 90 - (np.arange(1440) + .5) / 8; t = np.where(np.isfinite(t) & (t > .06) & (t < .6), t, np.nan)
        for up, a, b in ((1, 81, 84), (-1, 72, 77)):           # toward a pole the measurements get ragged and end: the ground around it takes over, little by little, so that there is no edge
            l = lat * up; ring = np.nanmean(t[(l > a - 3) & (l < a)], 0); ring = cv2.GaussianBlur(np.tile(np.where(np.isfinite(ring), ring, np.nanmean(ring)), 3)[None].astype(np.float32), (0, 0), 90)[0, 2880:5760]; w = np.clip((l - a) / (b - a), 0, 1)[:, None]; w = w * w * (3 - 2 * w); k = np.clip(1 - (l - a) / (90 - a), 0, 1)[:, None]; t = np.where(w > 0, np.nan_to_num(t, nan=ring.mean()) * (1 - w) + (ring.mean() + (ring - ring.mean()) * k) * w, t)
        t = np.nan_to_num(t, nan=.22).astype(np.float32)
        at = lambda lo, la: t[int((90 - la) * 8) - 13:int((90 - la) * 8) + 14, int((lo + 180) * 8) - 13:int((lo + 180) * 8) + 14].mean(); lo, hi = at(70, 10), at(25, 22); t = (t - lo) / (hi - lo); print('brightness measured at Syrtis Major and Arabia', lo, hi)
        v = tifffile.imread(file(folder, 'Mars_Viking_ClrMosaic_global_925m.tif')); v = v if v.shape[0] == 3 else v.transpose(2, 0, 1); red = v[0].astype(np.float32); small = cv2.resize(red, (2880, 1440), interpolation=cv2.INTER_AREA); rs = cv2.GaussianBlur(small, (0, 0), 1.2); eq = abs(lat) < 55; q = rs[eq].ravel().astype(np.float64); slope = .8 * np.polyfit(q - q.mean(), t[eq].ravel().astype(np.float64), 1)[0]; print('the two maps agree', np.corrcoef(q, t[eq].ravel())[0, 1])
        h, w = red.shape; big = lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_LINEAR); tone = np.clip(big(t) + (cv2.GaussianBlur(red, (0, 0), 2.4) - big(rs)) * slope, -.12, 1.12); np.save(d, tone.astype(np.float16)); del tone, red
        c = ((np.maximum(v, 1) / np.float32(255)) ** np.float32(2.2)); y = .21 * c[0] + .72 * c[1] + .07 * c[2]; la = 90 - (np.arange(h) + .5) / h * 180; ice = np.clip((cv2.GaussianBlur(y, (0, 0), 3.2) - .30) / .15, 0, 1) * np.clip((abs(la) - 62) / 10, 0, 1)[:, None]; np.save(f'{folder}/ice.npy', ice.astype(np.float16))
    TONE, WHITE = (halves(np.load(f'{folder}/{n}.npy', mmap_mode='r'), 2, f'{folder}/{n}') for n in ('tone', 'ice'))
def fit(levels, size, px): k = 0; return levels[min(len(levels) - 1, max(0, int(math.floor(math.log2(max(1, px * .9 / size))))))]
# ---- the photos: how bright, as a logarithm
PHOTOS = None
LOG = np.float32(2.2 * np.log((np.arange(256) + 6) / 255))
@lru_cache(14)
def whole(n):                                                  # a cell of level 3, 4096 dots wide, as gray; where the photos have a gap, what is around it
    f = f'{PHOTOS}/{n}'
    if not os.path.exists(f + '.avif'):
        g = np.zeros((4096, 4096), np.uint8)
        for c in range(16): x, y = spread(c); g[x * E:x * E + E, y * E:y * E + E] = np.clip(piece(5, n * 16 + c), 0, 255)
        return g
    g = np.array(Image.open(f + '.avif').convert('L')); ok = cv2.resize(np.load(f + '.npy').astype(np.uint8), (4096, 4096), interpolation=cv2.INTER_NEAREST) > 0
    if ok.all(): return g
    w = ok.astype(np.float32); g = g.astype(np.float32); t = soft(w, 60); m = np.where(t > .02, soft(g * w, 60) / np.maximum(t, .02), 120); w = cv2.GaussianBlur(cv2.erode(w, np.ones((9, 9))), (0, 0), 5); return np.clip(g * w + m * (1 - w) + .5, 0, 255).astype(np.uint8)
@lru_cache(900)
def less(n, k):
    if k == 2 and not os.path.exists(f'{PHOTOS}/{n}.avif'): return piece(3, n)
    a = whole(n).astype(np.float32) if k == 2 else less(n, k - 1); q = 2 if k > 2 else 4; return cv2.resize(a, None, fx=1 / q, fy=1 / q, interpolation=cv2.INTER_AREA)
@lru_cache(40)
def half(n):
    if not os.path.exists(f'{PHOTOS}/{n}.avif'): return np.block([[piece(4, n * 4 + x + 2 * y) for y in (0, 1)] for x in (0, 1)]).astype(np.float16)
    return cv2.resize(whole(n).astype(np.float32), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA).astype(np.float16)
def cell(n, k): return whole(n) if k == 0 else half(n) if k == 1 else less(n, k)
def piece(L, n):                                               # from the map made before: where there is none, the one above it, enlarged
    b = old_piece(L, n)
    if b is not None: return b.astype(np.float32)
    x, y = spread(n & 3); x, y = int(x), int(y); return cv2.resize(piece(L - 1, n >> 2)[x * 512:x * 512 + 512, y * 512:y * 512 + 512], (E, E), interpolation=cv2.INTER_CUBIC)
@lru_cache(300)
def old_piece(L, n):
    import io
    b = get(f'{LIVE}/{L}/{n}.avif'); return None if b is None else np.array(Image.open(io.BytesIO(b)).convert('L'))
@lru_cache(200)
def close(L, n): return piece(L, n).astype(np.float16)
def photo(L, lon, lat):                                        # the photos at the dots of a level
    pix = hp.ang2pix(2 ** (L + 10), lon, lat, nest=True, lonlat=True); up = 3 if L <= 5 else L; k = 5 - L; bits = 12 - k if L <= 5 else 10; m = pix >> 2 * bits; out = np.empty(pix.shape, np.float32); x, y = spread(pix & (1 << 2 * bits) - 1)
    for n in np.unique(m): s = m == n; a = (cell(int(n), k) if L <= 5 else close(L, int(n)))[x[s], y[s]]; out[s] = LOG[a] if a.dtype == np.uint8 else 2.2 * np.log((a.astype(np.float32) + 6) / 255)
    return out
# ---- drawing
SIZES = None
def relief(L, lon0, lat0, half, learn=None):                   # the light on the ground around a place: how lit it is, and its forms; with the grid it is on
    px = DOT[L]; f = 2 ** max(0, L - 3); q = px * f; N = int(half / q) + MARGIN; t = (np.arange(-N, N + 1) * q).astype(np.float64); X, Y = np.meshgrid(t, t); lon, lat = back(lon0, lat0, X, Y); h = (sample(fit(HEIGHT, FINE, q), lon, lat, 0 if MID == 0 else 180) * UNIT / 1000 / q).astype(np.float32); flo = FINE * .972 / q
    a, b = flat(lon0, lat0, lon, np.minimum(lat + .02, 90)); a, b = a - X, b - Y; c = np.maximum(np.hypot(a, b), 1e-9); a, b = a / c, b / c; u, v = math.cos(AZ), math.sin(AZ); dx, dy = (a * u + b * v).astype(np.float32), (b * u - a * v).astype(np.float32)      # the Sun: from the northwest, at every spot
    if abs(lat0) > 80 and POLE: t = np.clip((abs(lat) - POLE) / .9, 0, 1).astype(np.float32); h = h * (1 - t) + soft(h, 22 / q) * t      # the heights were not measured past 87 degrees, only filled in: no ridges there that nobody saw
    h = h if q > .5 else soft(h, flo); H = np.zeros_like(h); form = np.zeros_like(h); was = h; got = []
    for k in range(8):
        s = 1.2 * 2 ** k / f
        if s < .5: got.append(None); continue
        cur = soft(h, max(s, flo)); b = was - cur; was = cur; w = min(s * 6, 90 / max(1, f ** .5)); e = np.sqrt(soft(b * b, w) + 1e-12); d = -(cv2.Sobel(b, cv2.CV_32F, 1, 0, scale=.125) * dx + cv2.Sobel(b, cv2.CV_32F, 0, 1, scale=.125) * dy); ed = np.sqrt(soft(d * d, w) + 1e-10)
        if learn is not None: c = slice(MARGIN, -MARGIN, 4); got.append([float(np.median(e[c, c])), float(np.median(ed[c, c]))]); continue
        me, md = SIZES[L][k]; H += b * (np.maximum(e, me * .25) / me) ** -.30
        if k < 7 and s > flo * .8: form += np.tanh(d / ed * .5) * np.minimum(1, (ed / md) ** .55) * (.085, .12, .13, .11, .08, .05, .03)[k]
    if learn is not None: return got
    H = (H + was) * EX(px); sx, sy = (cv2.Sobel(H, cv2.CV_32F, *o, scale=.125) for o in ((1, 0), (0, 1))); lamb = np.clip((math.sin(SUN) - math.cos(SUN) * (sx * dx + sy * dy)) / np.sqrt(1 + sx * sx + sy * sy), 0, None) / math.sin(SUN); yy, xx = np.mgrid[:2 * N + 1, :2 * N + 1].astype(np.float32); block = np.full_like(H, -1e3); d = 1.5
    while d < 220 / f: block = np.maximum(block, cv2.remap(H, xx + dx * d, yy + dy * d, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - H - d * math.tan(SUN)); d *= 1.16
    return (lamb * (1 - cv2.GaussianBlur(np.clip(block / (.25 + .02 * np.abs(block)) + .5, 0, 1), (0, 0), .7)) * (1 - FILL) + FILL).astype(np.float32), form, q, N
def grain(L, lon0, lat0, n, x0, x1, y0, y1, half):             # what the photos add, by size: small things on the dots themselves, so that nothing is lost; large ones on a coarser grid that reaches past the piece
    px = DOT[L]; w = lambda s: 1 if s * px < 5 else max(.6, 1 - (s * px - 5) / 10); G = (.10, .13, .14, .13, .12, .10, .08, .06); K = 96; lon, lat = lattice(L, n, x0 - K, x1 + K, y0 - K, y1 + K); p = photo(L, lon % 360, lat); out = np.zeros_like(p); was = p; edge = lambda b, s: np.sqrt(soft(b * b, min(s * 6, 90)) + 1e-6); part = lambda b, e, k: np.tanh(b / e * .6) * np.minimum(1.5, (e / .07) ** .6) * G[k] * w(1.2 * 2 ** k)
    for k in range(3): s = 1.2 * 2 ** k; cur = soft(p, s); b = was - cur; was = cur; out += part(b, edge(b, s), k)
    out = out[K:-K, K:-K]
    if L: q = px * 2; N = int(half / q) + MARGIN; t = np.arange(-N, N + 1) * q; lo, la = back(lon0, lat0, *np.meshgrid(t, t)); p = photo(L - 1, lo % 360, la); big = np.zeros_like(p); was = soft(p, 2.4)
    else: return out
    for k in range(3, 8): s = .6 * 2 ** k; cur = soft(p, s); b = was - cur; was = cur; big += part(b, edge(b, s), k)
    lon, lat = lattice(L, n, x0, x1, y0, y1); X, Y = flat(lon0, lat0, lon, lat); return out + cv2.remap(big, (X / q + N).astype(np.float32), (Y / q + N).astype(np.float32), cv2.INTER_LINEAR)
def block(L, n, x0, x1, y0, y1):
    px = DOT[L]; lon, lat = lattice(L, n, x0, x1, y0, y1); m = (x1 - x0) // 2; lon0, lat0 = float(lon[m, m]), float(lat[m, m]); X, Y = flat(lon0, lat0, lon, lat); half = max(abs(X).max(), abs(Y).max()); lit, form, q, N = relief(L, lon0, lat0, half); at = lambda a: cv2.remap(a, (X / q + N).astype(np.float32), (Y / q + N).astype(np.float32), cv2.INTER_CUBIC)
    t, i = (sample(fit(a, .925, px), lon, lat)[..., None] for a in (TONE, WHITE)); i = np.clip(i, 0, 1); o = (DARK * (1 - t) + BRIGHT * t) * (1 - i) + ICE * i; u = near(px); v = np.maximum(at(lit), FILL * .5) ** (.85 - .30 * u) * np.exp(FORM * at(form) * (1 - .40 * u))
    if u > .01: v *= np.exp(grain(L, lon0, lat0, n, x0, x1, y0, y1, half) * u * (2.1 if L < 5 else 1.75))
    o = o * v[..., None] * EXP; y = o @ np.float32([.07, .72, .21]); o *= (np.where(y > .55, .55 + .45 * np.tanh((y - .55) / .45), y) / np.maximum(y, 1e-4))[..., None]; o = np.clip(o, 0, 1); return (np.where(o <= .0031308, 12.92 * o, 1.055 * o ** (1 / 2.4) - .055) * 255 + .5).astype(np.uint8)
def draw(L, n):                                                # a piece. Far-off levels in parts, since a flat drawing holds for a small stretch of the ball only
    k = max(1, 8 >> L); s = E // k; o = np.empty((E, E, 3), np.uint8)
    for a in range(k):
        for b in range(k): o[a * s:a * s + s, b * s:b * s + s] = block(L, n, a * s, a * s + s, b * s, b * s + s)
    return o
def save(folder, name, i, q=72): f = f'{folder}/out/{name}.avif'; os.makedirs(os.path.dirname(f), exist_ok=True); Image.fromarray(i[..., ::-1]).save(f, quality=q, speed=6)
# ---- the jobs
MID = 0
def begin(folder, sizes=True):
    global SIZES, PHOTOS, MID
    cv2.setNumThreads(1); maps(folder); PHOTOS = f'{folder}/gray'; MID = 0 if sample(HEIGHT[3], np.float64(226.2), np.float64(18.65)) > 12000 else 180; top = sample(HEIGHT[3], np.float64(226.2), np.float64(18.65), MID); print('Olympus Mons is', round(float(top)), 'm high'); assert top > 12000
    if sizes: SIZES = json.load(open(f'{folder}/sizes.json'))
def stats(folder):                                             # the middle of how strong each size is, over places spread evenly, so that every piece is drawn by one rule
    begin(folder, False); z = (np.arange(60) + .5) / 60 * 1.9 - .95; lat, lon = np.degrees(np.arcsin(z)), np.arange(60) * 137.508 % 360; out = []
    for L in range(11):
        with ThreadPoolExecutor(4) as pool: a = list(pool.map(lambda p: relief(L, *p, 120 * DOT[L] * 2 ** max(0, L - 3), learn=True), zip(lon.tolist(), lat.tolist())))
        out.append([None if a[0][k] is None else [float(np.median([r[k][j] for r in a])) for j in (0, 1)] for k in range(8)])
    json.dump(out, open(f'{folder}/sizes.json', 'w')); print('sizes', [None if s is None else round(s[0], 4) for s in out[3]])
def index(): return {int(L): [v for a, c in zip(np.cumsum(np.add(r[::2], [0, *r[1:-2:2]])).tolist(), r[1::2]) for v in range(a, a + c)] for L, r in json.loads(get(f'{LIVE}/index.json')).items()}      # which pieces there are: as before, the finest only where they show more
def many(folder, todo, threads=4):
    t = time.time(); done = [0]
    def one(j):
        save(folder, f'{j[0]}/{j[1]}', draw(*j)); done[0] += 1
        if done[0] % 50 == 0: print(done[0], 'of', len(todo), round(time.time() - t), 's', flush=True)
    with ThreadPoolExecutor(threads) as pool: list(pool.map(one, todo))
    print('drawn', len(todo), 'in', round(time.time() - t), 's')
def low(folder):
    begin(folder); have = index(); many(folder, [(L, n) for L in (3, 2, 1, 0) for n in have[L]]); a = np.zeros((2048, 1536, 3), np.uint8)
    for n in range(12): a[n // 3 * 512:n // 3 * 512 + 512, n % 3 * 512:n % 3 * 512 + 512] = cv2.resize(np.array(Image.open(f'{folder}/out/0/{n}.avif').convert('RGB'))[..., ::-1], (512, 512), interpolation=cv2.INTER_AREA)
    save(folder, 'start', a, 60); open(f'{folder}/out/index.json', 'wb').write(get(f'{LIVE}/index.json'))
    for L in range(3):
        for n in range(12 * 4 ** L): os.makedirs(f'{folder}/out/old/{L}', exist_ok=True); open(f'{folder}/out/old/{L}/{n}.avif', 'wb').write(get(f'{LIVE}/old/{L}/{n}.avif'))
def face(f, folder): begin(folder); have = index(); many(folder, [(L, n) for L in (4, 5) for n in have[L] if n >> 2 * L == f])
def places(folder): begin(folder); have = index(); many(folder, [(L, n) for L in range(6, 11) for n in have[L]])
def pole(folder):                                              # the far north and south alone, and the starting picture
    import io
    begin(folder); have = index(); at = lambda L, n: hp.pix2ang(2 ** L, n, nest=True, lonlat=True)[1]; w = lambda L: np.degrees(hp.max_pixrad(2 ** L)); many(folder, [(L, n) for L in range(6) for n in have[L] if at(L, n) < -72 + w(L) or at(L, n) > 81 - w(L)]); a = np.zeros((2048, 1536, 3), np.uint8)
    for n in range(12): f = f'{folder}/out/0/{n}.avif'; a[n // 3 * 512:n // 3 * 512 + 512, n % 3 * 512:n % 3 * 512 + 512] = cv2.resize(np.array(Image.open(f if os.path.exists(f) else io.BytesIO(get(f"{LIVE[:-1]}3/0/{n}.avif"))).convert('RGB'))[..., ::-1], (512, 512), interpolation=cv2.INTER_AREA)
    save(folder, 'start', a, 60)
if __name__ == '__main__':
    what, *args = sys.argv[1:]; {'stats': stats, 'low': low, 'places': places, 'pole': pole}.get(what, lambda d: face(int(args[0]), d))(args[-1])
