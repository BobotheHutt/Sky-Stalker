"""Sharp maps for zooming in on the Moon and the planets (site/closeup.js), cut into pieces, so that only what is looked at is loaded.
  python3 tools/planet-tiles.py <folder with the sources> [names]      needs opencv-python-headless, numpy, tifffile, imagecodecs; after tools/planets.py
Sources, by the names they have in the folder:
  lroc_color_16bit_srgb_16k.tif ldem_64_uint.tif    https://svs.gsfc.nasa.gov/4720, NASA's CGI Moon Kit: color from LRO's camera, heights from its laser
  mars_1km.jpg     https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m, the version of 1 km; only its detail is used, on the color of our own map
  Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m.tif, Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m.tif, Mars_MGS_MOLA_ClrShade_merge_global_463m.tif
                   https://planetarymaps.usgs.gov/mosaic/
  Io_, Europa_, Ganymede_, Callisto_, Titan_, Triton_, Charon_, Pluto_ and Ceres_*.tif, by the names in WORLDS    https://planetarymaps.usgs.gov/mosaic/
  PIA18434.img to PIA18439.img, PIA11707.img, PIA01400.img, PIA18182.img, PIA14602.img    https://images.nasa.gov/, the original size
  the files in HEIGHTS                              https://planetarymaps.usgs.gov/mosaic/, and ldem_64_uint.tif as above
  LDAM_GRGM1200A_002_700_16PPD-0centered.jpg        https://science.nasa.gov/svs/grail-primary-mission-gravity-maps-agu-2012/
  BlackMarble_2016_global_7km.png                   https://science.nasa.gov/svs/black-marble-2016/
  PIA24027.img                                      https://images.nasa.gov/, the original size
  flat_earth_Largest_still-0330.jpg                 https://svs.gsfc.nasa.gov/3615
  neptune-2k.webp                                   https://www.solarsystemscope.com/textures/, 2k_neptune, as kept by https://github.com/JackieTsiHuang/MoonClaw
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
# the other worlds: file, the longitude in the middle of it, how many pieces wide (0: none), and the color to give a map that is black and white, by the brightness of a photo
WORLDS = {
    'io': ('Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif', 0, 10), 'europa': ('Europa_Voyager_GalileoSSI_global_mosaic_500m.tif', 180, 10, (610, 296, 150)), 'ganymede': ('Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif', 180, 10),
    'callisto': ('Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif', 180, 10, (1632, 296, 190)), 'titan': ('Titan_ISS_P19658_Mosaic_Global_4km.tif', 180, 0), 'mimas': ('PIA18437.img', 180, 6), 'enceladus': ('PIA18435.img', 180, 10), 'tethys': ('PIA18439.img', 180, 10),
    'dione': ('PIA18434.img', 180, 10), 'rhea': ('PIA18438.img', 180, 10), 'iapetus': ('PIA18436.img', 180, 10), 'triton': ('Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif', 0, 10), 'charon': ('Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif', 0, 10),
    'pluto': ('Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif', 180, 12), 'ceres': ('Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif', 180, 6), 'earth': ('flat_earth_Largest_still-0330.jpg', 0, 8),
}
def filled(i, gap):                                            # what was never seen is left plain: the color of what is near it, without detail
    w = (~gap).astype(np.float32); out = i.astype(np.float32); s = i.shape[1] // 512; small = cv2.resize(i.astype(np.float32) * w[..., None], None, fx=1 / s, fy=1 / s, interpolation=cv2.INTER_AREA); ws = cv2.resize(w, None, fx=1 / s, fy=1 / s, interpolation=cv2.INTER_AREA); near = np.zeros_like(small); got = np.zeros_like(ws)
    lat = np.cos(np.radians(90 - (np.arange(small.shape[0]) + .5) / small.shape[0] * 180)); ws *= np.maximum(lat, .05)[:, None]; small *= np.maximum(lat, .05)[:, None, None]
    for sig in (6, 20, 60, 160): a = cv2.GaussianBlur(np.tile(small, (1, 3, 1)), (0, 0), sig)[:, small.shape[1]:-small.shape[1]]; b = cv2.GaussianBlur(np.tile(ws, (1, 3)), (0, 0), sig)[:, ws.shape[1]:-ws.shape[1]]; k = np.clip((b - .02) / .1, 0, 1) * (1 - got); near += a / np.maximum(b, 1e-5)[..., None] * k[..., None]; got += k
    near = cv2.GaussianBlur(near / np.maximum(got, 1e-3)[..., None], (0, 0), 4); near = cv2.resize(near, (i.shape[1], i.shape[0]), interpolation=cv2.INTER_CUBIC); k = cv2.GaussianBlur(cv2.dilate(gap.astype(np.float32), np.ones((9, 9))), (0, 0), 6); k = np.maximum(k, gap)[..., None]; return byte(out * (1 - k) + near * k)
def world(name):
    file, mid, cols, *tint = WORLDS[name]; a = tif(file) if file.endswith('.tif') else cv2.imread(os.path.join(SRC, file))[..., ::-1]; i = shrink(a, cols or 4); i = np.repeat(i.reshape(i.shape[0], i.shape[1], -1), 3, 2) if i.ndim == 2 or i.shape[2] == 1 else i[..., 2::-1]; i = i.copy()
    if mid: i = np.roll(i, i.shape[1] // 2, 1)
    gap = cv2.morphologyEx((i.max(2) < 2).astype(np.uint8), cv2.MORPH_OPEN, np.ones((25, 25))) > 0
    if name == 'pluto':                                        # its color is from an earlier, coarser map, the detail from this one
        c = np.roll(cv2.imread(os.path.join(SRC, 'PIA11707.img')).astype(np.float32), 5926 // 2, 1); c = cv2.resize(c, (4096, 2048), interpolation=cv2.INTER_AREA); l = c.max(2); seen = (cv2.erode((l > 14).astype(np.uint8), np.ones((25, 25)))).astype(np.float32); g = cv2.resize(i[..., 0], (4096, 2048), interpolation=cv2.INTER_AREA)
        shift, sure = cv2.phaseCorrelate(cv2.GaussianBlur(np.float64(g[400:1100]), (0, 0), 3), cv2.GaussianBlur(np.float64(c[400:1100].mean(2)), (0, 0), 3)); print('pluto: the two maps are off by', np.round(shift, 1), 'of 4096, sure', round(sure, 2), flush=True)
        soft = lambda x: cv2.GaussianBlur(x, (0, 0), 5); w = soft(seen); hue = soft(c * seen[..., None]) / np.maximum(soft(c.mean(2) * seen), 1)[..., None]; mean = (hue[seen > 0]).mean(0); hue = np.where(w[..., None] > .02, hue, mean); hue = hue * w[..., None] + mean * (1 - w[..., None]); i = (i * .86 + 26) * cv2.resize(hue, (i.shape[1], i.shape[0]))
    if name in ('europa', 'callisto'):
        p = cv2.imread(os.path.join(SRC, 'PIA01400.img')).astype(np.float32); x, y, r = tint[0]; yy, xx = np.mgrid[0:p.shape[0], 0:p.shape[1]]; q = p[np.hypot(xx - x, yy - y) < r * .8]; v = q.mean(1); o = np.argsort(v); q = q[o]; n = len(q); steps = np.linspace(.02, .98, 24); lut = np.array([q[int((s - .02) * n):int((s + .02) * n) + 1].mean(0) for s in steps]); ok = ~gap; g = cv2.GaussianBlur(i[..., 0], (0, 0), 2); at = np.quantile(g[ok][::97], steps)
        hue = lut / lut.mean(1, keepdims=True); hue = (hue - 1) * .8 + 1 if name == 'europa' else np.tile(np.array([.86, .98, 1.16]), (24, 1)); i = np.stack([i[..., 0] * np.interp(g, at, hue[:, k]) for k in range(3)], 2) * (1.05 if name == 'europa' else 1.45)
    i = filled(byte(i), gap); whole(name, i, 80)
    if cols: cut(name, i, 64)
def neptune():                                                 # the map in the strong blue it is known for, and one in its real color: about that of Uranus, a little bluer (Irwin and others, 2024)
    i = cv2.imread(os.path.join(SRC, 'neptune-2k.webp')).astype(np.float32); save('neptune-strong', byte(i), 86); u = cv2.imread(os.path.join(SRC, 'PIA18182.img')); u = np.median(u[700:1020, 700:1020].reshape(-1, 3), 0); l = i.mean(2); print('uranus, blue green red', u, flush=True)
    d = cv2.cvtColor(np.uint8([[u]]), cv2.COLOR_BGR2HSV)[0, 0].astype(int); base = cv2.cvtColor(np.uint8([[[d[0] + 4, min(255, d[1] + 34), d[2]]]]), cv2.COLOR_HSV2BGR)[0, 0].astype(np.float32); save('neptune', byte(base * .78 * (1 + .32 * (l / l.mean() - 1))[..., None]), 86); t = cv2.imread(os.path.join(SRC, 'PIA14602.img')); g = t.max(2) > 90; y, x = np.nonzero(g); print('titan, blue green red', np.median(t[int(y.mean()) - 120:int(y.mean()) + 120, int(x.mean()) - 120:int(x.mean()) + 120].reshape(-1, 3), 0), flush=True)
# heights: file, the longitude in the middle of it, how many pieces wide, the radius it is measured on, how much steeper to draw it, how it is squashed (polar radius)
HEIGHTS = {
    'moon': ('ldem_64_uint.tif', 0, 12, 1737400, 3), 'mercury': ('Mercury_Messenger_USGS_DEM_Global_665m_v2.tif', 180, 12, 2439400, 4), 'venus': ('Venus_Magellan_Topography_Global_4641m_v02.tif', 0, 6, 6051800, 12),
    'ceres': ('Ceres_Dawn_FC_HAMO_DTM_DLR_Global_60ppd_Oct2016.tif', 180, 8, 470000, 2, 445940), 'pluto': ('Pluto_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif', 180, 10, 1188300, 4), 'charon': ('Charon_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif', 0, 8, 606000, 2),
}
LOW_TO_HIGH = np.array([(70, 30, 130), (44, 60, 200), (40, 150, 225), (50, 200, 140), (110, 210, 60), (240, 225, 70), (240, 150, 50), (205, 75, 50), (190, 140, 130), (250, 250, 250)], np.float32)      # in the order of the map of Mars
def terrain(name):
    file, mid, cols, R, steep, *polar = HEIGHTS[name]; a = tif(file); W, H = cols * IN, cols * IN // 2; h = np.zeros((H, W), np.float32); ok = np.zeros((H, W), bool)
    for y in range(0, H, 126): s = np.asarray(a[y * a.shape[0] // H:(y + 126) * a.shape[0] // H]).astype(np.float32); k = (s > -32000).astype(np.float32); d = cv2.resize(k, (W, 126), interpolation=cv2.INTER_AREA); h[y:y + 126] = cv2.resize(s * k, (W, 126), interpolation=cv2.INTER_AREA) / np.maximum(d, .5); ok[y:y + 126] = d > .99
    if mid: h, ok = np.roll(h, W // 2, 1), np.roll(ok, W // 2, 1)
    if name == 'moon': h /= 2                                  # in half meters
    lat = np.radians(90 - (np.arange(H) + .5) / H * 180)
    if polar: h -= (1 / np.sqrt((np.cos(lat) / 482100) ** 2 + (np.sin(lat) / polar[0]) ** 2) - R).astype(np.float32)[:, None]
    some = np.sort(h[ok][::997]); lo, hi = np.percentile(some, [.3, 99.8]); h[~ok] = np.median(some); step = 2 * np.pi * R / W; out = np.zeros((H, W, 3), np.uint8)
    for y in range(0, H, 504):                                 # the color is half by height and half by rank, so that no color is wasted; the light is from the upper left
        q = h[max(0, y - 1):y + 505]; top = y - max(0, y - 1); dx = (np.roll(q, -1, 1) - np.roll(q, 1, 1)) / (2 * step); dy = -np.gradient(q, axis=0) / step; cut_ = slice(top, top + 504); q, dx, dy = q[cut_], dx[cut_] / np.maximum(np.cos(lat[y:y + 504]), .05)[:, None] * steep, dy[cut_] * steep
        x = .5 * ((q - lo) / (hi - lo)).clip(0, 1) + .5 * np.searchsorted(some, q) / len(some); light = (.45 + .75 * (dx * .5 - dy * .35 + .79) / np.sqrt(1 + dx * dx + dy * dy)).clip(.25, 1.35); out[y:y + 504] = np.stack([byte(np.interp(x, np.linspace(0, 1, 10), LOW_TO_HIGH[:, k]) * light) for k in (2, 1, 0)], 2)
    out[~ok] = 105; cut(name + '-height', out, 62); whole(name + '-height', out, 76); print(name, 'heights from', round(float(lo)), 'to', round(float(hi)), 'meters, known for', round(float((ok * np.cos(lat)[:, None]).mean() / np.cos(lat).mean()), 2), flush=True)
def extras():
    i = cv2.imread(os.path.join(SRC, 'LDAM_GRGM1200A_002_700_16PPD-0centered.jpg')); whole('moon-gravity', i, 78)
    i = cv2.imread(os.path.join(SRC, 'BlackMarble_2016_global_7km.png'))[:2880].astype(np.float32); i = cv2.resize(i, (6 * IN, 3 * IN), interpolation=cv2.INTER_CUBIC).clip(0, 255) / 255; warm = (i[..., 2] - i[..., 0] * .95).clip(0, 1); warm = (warm * 2.6 + cv2.GaussianBlur(warm, (0, 0), 3) * 3.2)[..., None] * np.float32((.62, .84, 1)); i = byte(255 * (i ** .8 * 1.1 + warm)); cut('earth-night', i, 72); whole('earth-night', i, 82)      # brighter than it came
    i = cv2.imread(os.path.join(SRC, 'PIA24027.img')); i = cv2.resize(i, (8 * IN, 4 * IN), interpolation=cv2.INTER_AREA); cut('enceladus-infrared', i, 72); whole('enceladus-infrared', i, 82)
JOBS = {f.__name__: f for f in (moon, relief, mars, mercury, enhanced, height, venus, infrared, neptune, extras)}
JOBS.update({n + '-height': (lambda n=n: terrain(n)) for n in HEIGHTS})
def run(n): world(n) if n in WORLDS else JOBS[n](); return n
if __name__ == '__main__':
    with Pool(3) as p:
        for n in p.imap_unordered(run, sys.argv[2:] or [*JOBS, *WORLDS]): print(n, flush=True)
