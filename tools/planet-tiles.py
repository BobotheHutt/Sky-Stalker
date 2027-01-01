"""Sharp maps for zooming in on the Moon and the planets (site/closeup.js), cut into pieces, so that only what is looked at is loaded.
  python3 tools/planet-tiles.py <folder with the sources> [names]      needs opencv-python-headless, numpy, tifffile, imagecodecs; after tools/planets.py
Sources, by the names they have in the folder:
  lroc_color_16bit_srgb_16k.tif ldem_64_uint.tif    https://svs.gsfc.nasa.gov/4720, NASA's CGI Moon Kit: color from LRO's camera, heights from its laser
  mars_1km.jpg     https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m, the version of 1 km; only its detail is used, on the color of our own map
  Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m.tif, Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m.tif, Mars_MGS_MOLA_ClrShade_merge_global_463m.tif
                   https://planetarymaps.usgs.gov/mosaic/
  PIA00255.jpg PIA00256.jpg PIA17386.jpg            https://images.nasa.gov/, the original size
  mars.webp venus.webp                              https://github.com/johnmorrisdotca/wakusei-planets, textures/*-2048.webp
  Cassini_ISS_MT2_Saturn_global_map.fits Cassini_ISS_MT3_Jupiter_global_map_1.fits
                   https://pds-atmospheres.nmsu.edu/PDS/data/PDS4/co_iss_global-maps/data_derived/, doi 10.17189/rkkb-6y30: October 23, 2009 and December 6, 2000
A piece is 1024 wide with a border of 8 that repeats its neighbors, so 1008 of it count. <name>/<row>-<column>.webp, from the north and from 180 degrees west."""
import os, sys
from multiprocessing import Pool
import cv2
import numpy as np
import tifffile
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/data/planets/'); IN, EDGE = 1008, 8
def save(name, i, q): cv2.imwrite(OUT + name + '.webp', i, [cv2.IMWRITE_WEBP_QUALITY, q])
def cut(name, i, q):
    i = np.concatenate([i[:, -EDGE:], i, i[:, :EDGE]], 1); i = np.concatenate([i[:1]] * EDGE + [i] + [i[-1:]] * EDGE, 0)
    for r in range((i.shape[0] - 2 * EDGE) // IN):
        for c in range((i.shape[1] - 2 * EDGE) // IN): save(f'{name}.{r}-{c}', i[r * IN:r * IN + IN + 2 * EDGE, c * IN:c * IN + IN + 2 * EDGE], q)
def shrink(a, cols):                                           # a map too large for memory, strip by strip
    W, H = cols * IN, cols * IN // 2; h = a.shape[0]; out = np.zeros((H, W) + a.shape[2:], np.float32)
    for y in range(0, H, 126): s = np.asarray(a[y * h // H:(y + 126) * h // H]).astype(np.float32); out[y:y + 126] = cv2.resize(s, (W, 126), interpolation=cv2.INTER_AREA if a.shape[1] >= W else cv2.INTER_LINEAR)
    return out
def tif(n):
    try: a = tifffile.memmap(os.path.join(SRC, n), mode='r')
    except ValueError: a = tifffile.imread(os.path.join(SRC, n))
    return np.moveaxis(a, 0, 2) if a.ndim == 3 and a.shape[0] == 3 else a      # some have their colors one after the other
byte = lambda i: i.clip(0, 255).astype(np.uint8)
def whole(name, i, q, small=True):
    save(name, cv2.resize(i, (4096, 2048), interpolation=cv2.INTER_AREA), q)
    if small: save(name + '-small', cv2.resize(i, (2048, 1024), interpolation=cv2.INTER_AREA), q)

def moon():
    i = byte(shrink(tif('lroc_color_16bit_srgb_16k.tif'), 16)[..., 2::-1] / 257); cut('moon', i, 72); whole('moon', i, 80)
def relief():                                                  # which way the ground tilts: east in red, north in green; twice as steep as it is, to show
    h = shrink(tif('ldem_64_uint.tif'), 16) / 2; H, W = h.shape; step = 2 * np.pi * 1737400 / W; lat = np.radians(90 - (np.arange(H) + .5) / H * 180)
    def tilt(h, step, wide=1):
        x = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * step * np.maximum(np.cos(np.radians(90 - (np.arange(h.shape[0]) + .5) / h.shape[0] * 180)), .02))[:, None]; y = np.gradient(h, axis=0) / -step; x, y = -2 * x, -2 * y; n = np.sqrt(x * x + y * y + 1); return byte(np.stack([np.full_like(x, 128), y / n * 127.5 + 127.5, x / n * 127.5 + 127.5], 2) + .5)
    cut('moon-relief', tilt(h, step), 74); s = cv2.resize(h, (4096, 2048), interpolation=cv2.INTER_AREA); t = tilt(s, step * W / 4096); save('moon-relief', t, 82); save('moon-relief-small', cv2.resize(t, (2048, 1024), interpolation=cv2.INTER_AREA), 84)
def mars():
    g = shrink(cv2.imread(os.path.join(SRC, 'mars_1km.jpg'), cv2.IMREAD_GRAYSCALE), 16); H, W = g.shape; base = cv2.imread(os.path.join(SRC, 'mars.webp')).astype(np.float32); low = cv2.resize(cv2.resize(g, (2048, 1024), interpolation=cv2.INTER_AREA), (W, H), interpolation=cv2.INTER_CUBIC); ratio = ((g + 12) / (low + 12)).clip(.4, 2.2)
    i = np.stack([byte(cv2.resize(base[..., k], (W, H), interpolation=cv2.INTER_CUBIC) * ratio) for k in range(3)], 2); cut('mars', i, 70); whole('mars', i, 80)
def mercury():
    g = shrink(tif('Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m.tif'), 16); g = g.reshape(g.shape[:2]); ok = g > 0; lo, hi = np.percentile(g[ok], [.5, 99.7]); i = byte(30 + ((g - lo) / (hi - lo)).clip(0, 1) ** .62 * 222); i[~ok] = np.median(i[ok]); cut('mercury', i, 68); whole('mercury', i, 80)
def enhanced():
    i = shrink(tif('Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m.tif'), 10)[..., 2::-1]; old = cv2.imread(os.path.join(SRC, 'PIA17386.jpg')).astype(np.float32); ok = old.sum(2) > 30; new = cv2.resize(i, (4096, 2048), interpolation=cv2.INTER_AREA)
    for k in range(3): a, b = new[ok][:, k], old[ok][:, k]; i[..., k] = (i[..., k] - a.mean()) * (b.std() / a.std()) + b.mean()      # the softer colors of the version NASA shows
    gap = cv2.dilate((i.max(2) < 42).astype(np.uint8), np.ones((9, 9))) * (np.abs(np.arange(i.shape[0]) / i.shape[0] - .5) > .46)[:, None]; i[gap > 0] = np.median(i[200:600, ::40].reshape(-1, 3), 0)      # the last bit at the poles was not seen
    cut('mercury-color', byte(i), 72); whole('mercury-color', byte(i), 76)
def height():
    i = byte(shrink(tif('Mars_MGS_MOLA_ClrShade_merge_global_463m.tif'), 12)[..., 2::-1]); cut('mars-height', i, 72); whole('mars-height', i, 78)
def venus():                                                   # two halves of a little more than 180 degrees, laid on a coarser map of the same kind (found by matching), which fills what they miss
    read = lambda n: cv2.imread(os.path.join(SRC, n))[..., :3]; soft = lambda i, s: cv2.GaussianBlur(i, (0, 0), s); wide = lambda i: soft(i, 60); COLS = 8; W, H = COLS * IN, COLS * IN // 2; f = W / 4096
    base = cv2.resize(read('venus.webp'), (4096, 2048), interpolation=cv2.INTER_CUBIC).astype(np.float32); got = np.zeros((2048, 4096, 3), np.float32); sure = np.zeros((2048, 4096), np.float32); full = np.zeros((H, W, 3), np.float32); weight = np.zeros((H, W), np.float32)
    for name, left in (('PIA00255.jpg', 680), ('PIA00256.jpg', 2642)):
        raw = read(name); half = cv2.resize(raw, None, fx=.328, fy=.328, interpolation=cv2.INTER_AREA).astype(np.float32)[2:2050]; h, w = half.shape[:2]; gray = half.mean(2); rough = soft(np.abs(gray - soft(gray, 3)), 12)
        ok = np.clip((rough - .9) / .8, 0, 1) * np.clip((soft(gray, 6) - 42) / 20, 0, 1); ok *= np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / 40, 0, 1)[None]; ok = soft(cv2.erode(ok.astype(np.float32), np.ones((15, 15))), 9)
        x = (np.arange(w) + left) % 4096; got[:h, x] += half * ok[..., None]; sure[:h, x] += ok
        big = cv2.resize(raw, (round(w * f), round(raw.shape[0] * .328 * f)), interpolation=cv2.INTER_AREA).astype(np.float32)[round(2 * f):][:round(h * f)][:H]; n, m = big.shape[:2]; o = cv2.resize(ok, (m, n)); x = (np.arange(m) + round(left * f)) % W; full[:n, x] += big * o[..., None]; weight[:n, x] += o
    detail = got / np.maximum(sure, 1e-3)[..., None]; tone = wide(base) / np.maximum(8, wide(np.where(sure[..., None] > .05, detail, base))); k = np.clip(weight, 0, 1)[..., None]
    i = byte(full / np.maximum(weight, 1e-3)[..., None] * cv2.resize(tone, (W, H)) * k + cv2.resize(base, (W, H), interpolation=cv2.INTER_CUBIC) * (1 - k)); cut('venus-radar', i, 66); whole('venus-radar', i, 76)
def infrared():                                                # Cassini's maps of Saturn and Jupiter in near-infrared light, with colors of our own
    def one(name, fits, colors, sharp):
        a = np.frombuffer(open(os.path.join(SRC, fits), 'rb').read()[2880:], '>f4', 3601 * 1801).reshape(1801, 3601)[::-1, :-1].astype(np.float32); a = np.roll(a, 1800, 1)      # from the north, with longitude 0 in the middle
        ok = (a != 110) & (a > 0) & (a > a[a > 0].min()); rows = ok.mean(1) > .85;      # 110 and -999.9 mean no data, and the lowest value what was too dark
        lat = 90 - np.arange(1801) * .1
        line = np.array([np.median(r[k]) if k.any() else np.nan for r, k in zip(a, ok)], np.float32); good = rows & np.isfinite(line); good = cv2.erode(good.astype(np.uint8)[:, None], np.ones((7, 1)), borderValue=0)[:, 0] > 0; print(name, 'latitudes', lat[good].min(), lat[good].max(), 'rows without', int((~good).sum()), flush=True)
        a = np.where(ok, a, line[:, None]); from scipy.interpolate import interp1d
        idx = np.nonzero(good)[0]; fill = interp1d(idx, a[idx], axis=0, bounds_error=False, fill_value=(a[idx[30:60]].mean(), a[idx[-60:-30]].mean()))(np.arange(1801)).astype(np.float32)      # the few rows hidden by the rings, from the rows beside them
        flat = {'saturn': .09796, 'jupiter': .06487}[name.split('-')[0]]; H, W = 2048, 4096; g = 90 - (np.arange(H) + .5) / H * 180; c = np.degrees(np.arctan(np.tan(np.radians(g)) * (1 - flat) ** 2)); y = np.repeat(((90 - c) * 10)[:, None], W, 1).astype(np.float32); x = np.repeat(((np.arange(W) + .5) / W * 3600 - .5)[None], H, 0).astype(np.float32)      # our ball wants the other kind of latitude
        i = cv2.remap(np.concatenate([fill, fill[:, :1]], 1), x.clip(0, 3600), y, cv2.INTER_LINEAR); lo, hi = np.percentile(i[200:-200], [.6, 99.6]); v = ((i - lo) / (hi - lo)).clip(0, 1); v = (v + sharp * (v - cv2.GaussianBlur(v, (0, 0), 10))).clip(0, 1)
        stops = np.array(colors, np.float32); pos = np.linspace(0, 1, len(stops)); out = np.stack([np.interp(v, pos, stops[:, k]) for k in (2, 1, 0)], 2); whole(name, byte(out), 82)
    one('saturn-infrared', 'Cassini_ISS_MT2_Saturn_global_map.fits', [(28, 24, 66), (40, 78, 130), (70, 150, 158), (196, 196, 138), (255, 232, 190)], .5)
    one('jupiter-infrared', 'Cassini_ISS_MT3_Jupiter_global_map_1.fits', [(40, 6, 14), (120, 22, 18), (196, 70, 24), (246, 160, 60), (255, 238, 190)], .4)
JOBS = {f.__name__: f for f in (moon, relief, mars, mercury, enhanced, height, venus, infrared)}
def run(n): JOBS[n](); return n
if __name__ == '__main__':
    with Pool(3) as p:
        for n in p.imap_unordered(run, sys.argv[2:] or JOBS): print(n, flush=True)
