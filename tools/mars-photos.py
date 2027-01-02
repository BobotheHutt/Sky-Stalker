"""The photos of Mars that tools/mars-draw.py draws from, fetched once:   python3 tools/mars-photos.py <face 0 to 11> <folder>
The Context Camera of the Mars Reconnaissance Orbiter, NASA/JPL/MSSS/The Murray Lab, as cut by the CDS in Strasbourg (HiPS CDS/P/Mars/MRO-CTX, ODbL 1.0,
"clonableOnce": may be copied from the CDS itself, as here, and not on from a copy). 15 GB for the planet, so never more than a few at a time. Last run 2027-01-01 (GitHub run
53208543585, its files "gray-..." are kept to the end of January 2027).
Writes <folder>/gray/<cell of level 3>.avif, 4096 dots wide, row is x and column is y, and .npy, where there are photos (every 8th dot)."""
import io, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
from PIL import Image
CTX = 'https://alasky.cds.unistra.fr/CDS_P_Mars_MRO-CTX'; pool = ThreadPoolExecutor(5)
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
def gray(folder, n):                                           # the pictures of a cell of order 3, kept nearly as they came
    f = f'{folder}/gray/{n}'
    if os.path.exists(f + '.avif'): a = np.load(f + '.npy'); return np.array(Image.open(f + '.avif').convert('L')), cv2.resize(a.astype(np.uint8), (4096, 4096), interpolation=cv2.INTER_NEAREST) > 0
    g, ok = raw(3, n, 3); os.makedirs(f'{folder}/gray', exist_ok=True); np.save(f + '.npy', cv2.erode(ok.astype(np.uint8), np.ones((9, 9)))[::8, ::8] > 0); Image.fromarray(g).save(f + '.avif', quality=90, speed=8); return g, ok
if __name__ == '__main__':
    f = int(sys.argv[1])
    for n in range(f * 64, f * 64 + 64): gray(sys.argv[2], n); print(n, flush=True)
