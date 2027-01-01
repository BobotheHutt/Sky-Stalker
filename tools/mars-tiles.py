"""Mars in pieces at 100 meters a dot, and a few places at 5, for the test page site/mars-test.html (owner, 2027-01-01). Runs in .github/workflows/mars-test.yml.
  python3 tools/mars-tiles.py face <0 to 11> <folder>     one of the twelve faces of the ball: levels 3 to 5
  python3 tools/mars-tiles.py place <name> <folder>       a place, down to where the pictures have no more: levels 6 to 10
  python3 tools/mars-tiles.py top <folder>                 after the faces and places: levels 0 to 2, the starting picture, the map the site had, and the index
The ball is cut as astronomers cut the sky (HEALPix, nested): 12 faces, each in 4, and so on, all of the same area, so nothing is wasted toward the poles. A piece
of level L is 1024 dots wide. Row is x and column is y, as in HiPS.
Detail: the Context Camera of the Mars Reconnaissance Orbiter, NASA/JPL/MSSS/The Murray Lab, as cut by the CDS in Strasbourg (HiPS CDS/P/Mars/MRO-CTX, ODbL 1.0,
"clonableOnce": may be copied from the CDS itself, as here, and not on from a copy). The map the site has (Viking) gives only the hue, and how light or dark a region is over more than about 100 km.
A piece is kept only where it shows more than the piece above it, enlarged, does."""
import io, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import cv2
import healpy as hp
import numpy as np
from PIL import Image
CTX, ROOT = 'https://alasky.cds.unistra.fr/CDS_P_Mars_MRO-CTX', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SAME, Q = .962, 72      # 72: likeness to the original .956; 62 gave .936, hardly better than the maps of before
PLACES = {'jezero': (77.45, 18.42, 26), 'gale': (137.4, -4.75, 26), 'victoria': (-5.5, -2.07, 12)}      # where rovers landed: east longitude, latitude, kilometers around
pool = ThreadPoolExecutor(5)
def get(url):
    for n in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'planet-map/1.0'}), timeout=60) as r: return r.read()
        except Exception as e:
            if '404' in str(e): return None
            time.sleep(2 ** n)
    raise SystemExit(f'not loaded: {url}')
def spread(n):                                                 # the x and y of a piece within its parent, from its number
    x = y = 0
    for b in range(12): x |= (n >> 2 * b & 1) << b; y |= (n >> 2 * b + 1 & 1) << b
    return x, y
def raw(order, n, deep):                                       # the picture of cell n of an order, put together from the pictures `deep` orders below: gray, and where there is any
    k = 2 ** deep; g = np.zeros((512 * k, 512 * k), np.uint8); a = np.zeros_like(g)
    def one(i):
        b = get(f'{CTX}/Norder{order + deep}/Dir{(n * k * k + i) // 10000 * 10000}/Npix{n * k * k + i}.png')
        if b: x, y = spread(i); p = np.array(Image.open(io.BytesIO(b)).convert('RGBA')); g[x * 512:x * 512 + 512, y * 512:y * 512 + 512] = p[..., 0]; a[x * 512:x * 512 + 512, y * 512:y * 512 + 512] = p[..., 3]
    list(pool.map(one, range(k * k))); return g, a > 128
def where(order, n, size, step=16):                            # longitude and latitude of every 16th dot of a cell, for what changes slowly
    m = size // step; s = size.bit_length() - 1; x = np.arange(m) * step + step // 2; X, Y = np.meshgrid(x, x, indexing='ij'); f = np.zeros_like(X, dtype=np.int64)
    for b in range(s): f |= (X >> b & 1).astype(np.int64) << 2 * b | (Y >> b & 1).astype(np.int64) << 2 * b + 1
    return hp.pix2ang(2 ** (order + s), n * size * size + f, nest=True, lonlat=True)
def flat(field, lon, lat): h, w = field.shape[:2]; return cv2.remap(field, (((lon + 180) % 360) / 360 * w - .5).astype(np.float32), ((90 - lat) / 180 * h - .5).clip(0, h - 1).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
def wide(folder):                                              # what is wide, of the color map and of the gray pictures: made once
    f = f'{folder}/wide.npz'
    if not os.path.exists(f):
        W, H = 8192, 4096; c = cv2.resize(cv2.imread(f'{ROOT}/site/data/planets/mars.webp'), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32); lon, lat = np.meshgrid((np.arange(W) + .5) / W * 360 - 180, 90 - (np.arange(H) + .5) / H * 180); pix = hp.ang2pix(2 ** 11, lon, lat, nest=True, lonlat=True); g = np.zeros((H, W), np.float32); a = np.zeros((H, W), np.float32)
        for n in range(192):
            p, ok = raw(2, n, 0); m = pix >> 18 == n; q = pix[m] & 0x3ffff; x = y = 0
            for b in range(9): x = x | (q >> 2 * b & 1) << b; y = y | (q >> 2 * b + 1 & 1) << b
            g[m] = p[x, y]; a[m] = ok[x, y]
        stretch = np.minimum(40, 1 / np.maximum(.02, np.cos(np.radians(lat[:, 0]))))
        def soft(i, sig):                                      # the same distance on the ground at every latitude; sig in dots of 2.6 km
            i = cv2.sepFilter2D(np.concatenate([i[:, -500:], i, i[:, :500]], 1), -1, np.ones(1, np.float32), cv2.getGaussianKernel(6 * sig + 1, sig, cv2.CV_32F)); o = np.empty_like(i)
            for y in range(H): t = min(160, sig * stretch[y]); k = int(3 * t) * 2 + 1; o[y] = cv2.GaussianBlur(i[y:y + 1], (k, 1), t).reshape(o[y].shape)
            return o[:, 500:-500]
        hue = soft(c, 10); hue /= hue.mean(2, keepdims=True); mean = hue[1000:3100].mean((0, 1)); hue = mean + .45 * (hue - mean); a2 = soft(a, 16); np.savez(f, hue=hue.astype(np.float16), light=soft(c.mean(2), 16).astype(np.float16), gray=(soft(g * a, 16) / np.maximum(a2, 1e-3)).astype(np.float16), full=c.astype(np.uint8))
    z = np.load(f); return {k: z[k].astype(np.float32) for k in ('hue', 'light', 'gray', 'full')}
def paint(order, n, g, ok, W):                                 # the detail of the pictures on the color of the map
    size = g.shape[0]; lon, lat = where(order, n, size); big = lambda i: cv2.resize(i, (size, size), interpolation=cv2.INTER_CUBIC); g = g.astype(np.float32); near = np.maximum(big(flat(W['gray'], lon, lat)), 20); full = flat(W['full'], lon, lat).mean(2); hue = flat(W['hue'], lon, lat); bad = cv2.dilate((~ok).astype(np.uint8), np.ones((9, 9))) if not ok.all() else None
    light = big(flat(W['light'], lon, lat)) * (g / near).clip(.3, 2.4); out = np.empty((size, size, 3), np.uint8); keep = None if bad is None else 1 - cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 6)
    for k in range(3):
        v = big(hue[..., k]) * light
        if keep is not None: v = v * keep + big(hue[..., k] * full) * (1 - keep)      # no picture there: the map as it is
        out[..., k] = v.clip(0, 255)
    return out
def likeness(a, b):
    a, b = (cv2.cvtColor(i, cv2.COLOR_BGR2GRAY).astype(np.float32) for i in (a, b)); s = lambda x: cv2.GaussianBlur(x, (11, 11), 1.5); ma, mb = s(a), s(b); va, vb, c = s(a * a) - ma * ma, s(b * b) - mb * mb, s(a * b) - ma * mb; return float(((2 * ma * mb + 6.5) * (2 * c + 58.5) / ((ma * ma + mb * mb + 6.5) * (va + vb + 58.5))).mean())
half = lambda i: cv2.resize(i, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
def save(folder, name, i, q=Q): os.makedirs(os.path.dirname(f'{folder}/out/{name}'), exist_ok=True); Image.fromarray(i[..., ::-1]).save(f'{folder}/out/{name}.avif', quality=q, speed=6)
def cells(i, k): s = i.shape[0] // k; return {(x, y): i[x * s:x * s + s, y * s:y * s + s] for x in range(k) for y in range(k)}
def number(x, y): return sum((x >> b & 1) << 2 * b | (y >> b & 1) << 2 * b + 1 for b in range(12))
def under_places(): return {(L, int(p)) for lon, lat, r in PLACES.values() for L in range(3, 7) for p in hp.query_disc(2 ** L, hp.ang2vec(lon, lat, lonlat=True), r / 3390 * 1.1, inclusive=True, nest=True)}
def gray(folder, n):                                           # the pictures of a cell of order 3, kept nearly as they came, so that another color or compression does not ask Strasbourg again
    f = f'{folder}/gray/{n}'
    if os.path.exists(f + '.avif'): a = np.load(f + '.npy'); return np.array(Image.open(f + '.avif').convert('L')), cv2.resize(a.astype(np.uint8), (4096, 4096), interpolation=cv2.INTER_NEAREST) > 0
    g, ok = raw(3, n, 3); os.makedirs(f'{folder}/gray', exist_ok=True); np.save(f + '.npy', cv2.erode(ok.astype(np.uint8), np.ones((9, 9)))[::8, ::8] > 0); Image.fromarray(g).save(f + '.avif', quality=90, speed=8); return g, ok
def face(f, folder, only=None):
    W = wide(folder); must = under_places(); have = []; tops = {}; tried = [0, 0]
    for n in only or range(f * 64, f * 64 + 64):
        g, ok = gray(folder, n); i5 = paint(3, n, g, ok, W); i4 = half(i5); i3 = half(i4); save(folder, f'3/{n}', i3); have.append((3, n)); tops[n] = half(i3); up4 = cells(cv2.resize(i4, (4096, 4096), interpolation=cv2.INTER_CUBIC), 4); up3 = cells(cv2.resize(i3, (2048, 2048), interpolation=cv2.INTER_CUBIC), 2); c5 = cells(i5, 4); fine = set()
        jobs = []
        for (x, y), i in c5.items():
            m = n * 16 + number(x, y); tried[1] += 1
            if (5, m) in must or likeness(i, up4[x, y]) < SAME: fine.add((x // 2, y // 2)); have.append((5, m)); jobs.append((f'5/{m}', i))
        for (x, y), i in cells(i4, 2).items():
            m = n * 4 + number(x, y); tried[0] += 1
            if (x, y) in fine or (4, m) in must or likeness(i, up3[x, y]) < SAME: have.append((4, m)); jobs.append((f'4/{m}', i))
        list(pool.map(lambda j: save(folder, *j), jobs)); print(n, 'kept', len(jobs), 'of 20', flush=True)
    os.makedirs(f'{folder}/parts', exist_ok=True); np.savez(f'{folder}/parts/face{f}.npz', ids=list(tops), tops=np.stack(list(tops.values())), have=np.array(have)); print('face', f, 'kept', len(have), 'of', len(tops) * 21)
def place(name, folder):
    W = wide(folder); lon, lat, r = PLACES[name]; v = hp.ang2vec(lon, lat, lonlat=True); have = []; level = {int(p): None for p in hp.query_disc(2 ** 6, v, r / 3390, inclusive=True, nest=True)}
    def down(L, n, above):                                     # a piece, and the four below it where they show more
        if L > 10: return
        g, ok = raw(L, n, 1); i = paint(L, n, g, ok, W)
        if above is not None and likeness(i, cv2.resize(above, (1024, 1024), interpolation=cv2.INTER_CUBIC)) >= SAME: return
        save(folder, f'{L}/{n}', i); have.append((L, n))
        for c in range(4):
            lo, la = hp.pix2ang(2 ** (L + 1), n * 4 + c, nest=True, lonlat=True)
            if L < 10 and np.degrees(np.arccos(np.clip(hp.ang2vec(lo, la, lonlat=True) @ v, -1, 1))) * 59.2 < r + 60 / 2 ** (L - 5): x, y = spread(c); down(L + 1, n * 4 + c, i[x * 512:x * 512 + 512, y * 512:y * 512 + 512])
    for n in level: down(6, n, None)
    os.makedirs(f'{folder}/parts', exist_ok=True); np.savez(f'{folder}/parts/place-{name}.npz', have=np.array(have)); print(name, len(have), {L: sum(h[0] == L for h in have) for L in range(6, 11)})
def top(folder):
    have, tops = [], {}
    for f in sorted(os.listdir(f'{folder}/parts')): z = np.load(f'{folder}/parts/{f}'); have += z['have'].tolist(); tops.update(zip(z['ids'].tolist(), z['tops'])) if 'ids' in z else None
    for L in (2, 1, 0):
        up = {}
        for n in range(12 * 4 ** L):
            i = np.zeros((1024, 1024, 3), np.uint8)
            for c in range(4): x, y = spread(c); i[x * 512:x * 512 + 512, y * 512:y * 512 + 512] = tops.get(n * 4 + c, 0)
            save(folder, f'{L}/{n}', i); up[n] = half(i); have.append([L, n])
        tops = up
    a = np.zeros((2048, 1536, 3), np.uint8)
    for n in range(12): a[n // 3 * 512:n // 3 * 512 + 512, n % 3 * 512:n % 3 * 512 + 512] = tops[n]
    save(folder, 'start', a, 55); old(folder); ids = {}
    for L, n in have: ids.setdefault(L, set()).add(n)
    json.dump({str(L): pack(sorted(s)) for L, s in sorted(ids.items())}, open(f'{folder}/out/index.json', 'w'), separators=(',', ':')); print({L: f'{len(s)} of {12 * 4 ** L}' for L, s in sorted(ids.items())})
def pack(l):                                                   # runs of numbers: the gap to the next run, and how many
    out, last = [], 0
    for n in l:
        if out and n == last: out[-1] += 1
        else: out += [n - last, 1]
        last = n + 1
    return out
def old(folder):                                               # the map the site has now, cut the same way, to compare
    for L in range(3):
        for n in range(12 * 4 ** L):
            lon, lat = where(L, n, 1024, 1); x = ((lon + 180) % 360) / 360 * 16; y = (90 - lat) / 180 * 8; i = np.zeros((1024, 1024, 3), np.uint8); c, r = np.minimum(x.astype(int), 15), np.minimum(y.astype(int), 7)
            for k in np.unique(r * 16 + c): m = r * 16 + c == k; t = cv2.imread(f'{ROOT}/site/data/planets/mars.{k // 16}-{k % 16}.webp'); q = cv2.remap(t, ((x - k % 16) * 1008 + 7.5).astype(np.float32), ((y - k // 16) * 1008 + 7.5).astype(np.float32), cv2.INTER_LINEAR); i[m] = q[m]
            save(folder, f'old/{L}/{n}', i, 85)
if __name__ == '__main__':
    what, *args = sys.argv[1:]; os.makedirs(args[-1], exist_ok=True)
    if what == 'face': face(int(args[0]), args[-1], [int(x) for x in args[1:-1]] or None)
    elif what == 'place': place(*args)
    elif what == 'wide': wide(args[0])
    else: top(args[0])
