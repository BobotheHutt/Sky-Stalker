#!/usr/bin/env python3
"""The coming hours outside the United States, once an hour: the clouds of the newest satellite image carried along their own motion and mixed into the
forecast of clouds.py (.github/workflows/satellite.yml). WeatherWatcher's method for clouds over water, tested over land all over the world
(docs/BRAINSTORM.md). In the United States the forecast there is about as good without it.

The images are NOAA's global mosaic of the American, Japanese and European satellites: infrared, about 8 km, every hour, from 72 north to 72 south, out
about 40 minutes later. Cloud is how much colder the image is than the ground in the global model.

    python3 pipeline/satellite.py OUT_DIR      writes OUT_DIR/<image time>-<hash>.bin and OUT_DIR/now.json, in the slots of clouds.py's world"""
import concurrent.futures as cf, datetime as dt, gzip, io, json, os, re, sys, time
import cv2, h5py, numpy as np, pygrib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import clouds as C

SAT = 'https://noaa-gmgsi-pds.s3.amazonaws.com'; W, H, HOURS = 2500, 1500, 12
# what is added to the forecast share c, with m the carried cloud over about 150 km, n over about 50 km, and L the hours after the image, (hour - 1) / 9:
# 1, c - .5, m, n - m, and the same four times L. By night, by day. Fitted on the airports that report high cloud
MIX = (-.109, -.358, .319, .065, .055, .204, -.140, -.178), (-.096, -.286, .293, .095, .050, .322, -.194, -.190)


def image(t):
    """kelvin on the mosaic's own grid at half its size, 0 where there is none, and its latitudes"""
    k = re.findall(r'<Key>([^<]*\.nc)', C.get(f'{SAT}/?list-type=2&prefix=GMGSI_LW/{t:%Y/%m/%d/%H}/').decode())
    if not k: return None
    f = h5py.File(io.BytesIO(C.get(f'{SAT}/{k[-1]}'))); g = f['data'][0].astype(np.float32); K = np.where(g <= 176, 330 - g / 2, 418 - g); K[(g <= 0) | (g >= 255)] = np.nan; half = lambda a, w: cv2.resize(a, (w, H), interpolation=cv2.INTER_AREA)
    K = half(K, W); assert g.shape == (3000, 4999) and np.isnan(K).mean() < .2 and 240 < np.nanmedian(K) < 300, 'not the image it should be'; return np.nan_to_num(K), half(f['lat'][:, :1], 1)[:, 0]


def flow(a, b):
    """how far the clouds move from a to b, in cells: both ways, and smooth over 6 cells where there is cloud"""
    A, B = [np.uint8(q * 255) for q in (a, b)]; D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); v = (D.calc(A, B, None) - D.calc(B, A, None)) / 2; g = cv2.GaussianBlur(np.maximum(A, B).astype(np.float32), (0, 0), 2)[..., None] + 1
    return cv2.GaussianBlur(v * g, (0, 0), 6) / cv2.GaussianBlur(g, (0, 0), 6)[..., None]


def forecast():
    """the world's part of the forecast that the page reads now: its index, and (2, hours, 361, 720)"""
    j = json.loads(C.get(f'{C.DATA}/clouds.json')); g = j['world']; n, s, T = g['across'] * g['down'], g['side'], len(g['hours']); b = C.get(f'{C.DATA}/clouds/{j["file"]}', (g['at'], g['at'] + n * g['size'] - 1)); Q = np.zeros((2, T, 361, 720), np.uint8)
    for k in range(n): z = b[k * g['size']:(k + 1) * g['size']]; y, x = k // g['across'] * s, k % g['across'] * s; Q[:, :, y:y + s + 1, x:x + s] = np.cumsum(np.frombuffer(gzip.decompress(z[4:4 + int.from_bytes(z[:4], 'little')]), np.uint8).reshape(2, T, s + 1, s + 1), 1, dtype=np.uint8)[..., :s]
    return g, Q.astype(np.float32) / np.array([1, 10], np.float32)[:, None, None, None]


def main(out):
    t0 = time.time(); now = dt.datetime.now(dt.UTC).replace(tzinfo=None, minute=0, second=0, microsecond=0)
    with cf.ThreadPoolExecutor(6) as ex:
        base = ex.submit(forecast); I = dict(zip(range(6), ex.map(lambda k: image(now - dt.timedelta(hours=k)), range(6)))); k = next(k for k in range(4) if I[k] and I[k + 1] and I[k + 2]); at = now - dt.timedelta(hours=k); g, B = base.result()
    epoch = int((at - dt.datetime(1970, 1, 1)).total_seconds() // 3600); run = dt.datetime(1970, 1, 1) + dt.timedelta(milliseconds=g['run']); lead = epoch - g['hours'][0]; assert 0 <= lead <= 48, f'the forecast is {lead} hours older than the image'
    s = np.ma.filled(pygrib.fromstring(C.fields(f'{C.GFS}/gfs.{run:%Y%m%d}/{run:%H}/atmos/gfs.t{run:%H}z.pgrb2.0p25.f{lead:03d}', {'s': ':TMP:surface:'})['s']).values, 0).astype(np.float32); print(f'image {at}, forecast {run}, {time.time() - t0:.0f} s', flush=True)
    lat = I[k][1]; lon = -180 + (np.arange(W) + .5) * 360 / W; X = np.repeat((((lon % 360) / .25)[None]).astype(np.float32), H, 0); Y = np.repeat(((90 - lat) / .25)[:, None].astype(np.float32), W, 1); ground = cv2.remap(np.concatenate([s, s[:, :2]], 1), X, Y, cv2.INTER_LINEAR)
    cloud = [np.where(I[q][0] > 0, np.clip((ground - I[q][0] - 6) / 14, 0, 1), 0).astype(np.float32) for q in (k, k + 1, k + 2)]; v = (flow(cloud[1], cloud[0]) + flow(cloud[2], cloud[1])) / 2      # 0 as warm as the ground, 1 from 20 degrees colder
    X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); x, y = X.copy(), Y.copy(); lats, lons = C.HALF; inside = np.clip((np.min([lat[0], -lat[-1]]) - 1 - np.abs(lats)) / 3, 0, 1)[:, None]
    to = np.repeat((((lons + 180) % 360) / 360 * W - .5)[None].astype(np.float32), 361, 0), np.repeat(np.interp(lats, lat[::-1], np.arange(H)[::-1])[:, None].astype(np.float32), 720, 1); A, T = [], []
    for L in range(HOURS + 1):
        if L:
            for _ in range(2): u = cv2.remap(v, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) / 2; x -= u[..., 0]; y -= u[..., 1]      # back along the path, half an hour a step; around the world at the date line
        q = cv2.remap(np.concatenate([cloud[0], cloud[0], cloud[0]], 1), x + W, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); n, m = [cv2.remap(cv2.blur(q, (z, z)), *to, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for z in (3, 9)]
        h = np.interp(epoch + L, g['hours'], np.arange(len(g['hours']))); i = int(h); j = min(i + 1, len(g['hours']) - 1); c, thick = B[:, i] * (1 - h % 1) + B[:, j] * (h % 1); c = c / 100; l = (max(L, 1) - 1) / 9; f = C.light(at + dt.timedelta(hours=L), lats, lons)
        add = [sum(p * w for p, w in zip(K, (1, c - .5, m, n - m, l, l * (c - .5), l * m, l * (n - m)))) for K in MIX]; A.append(100 * np.clip(c + (add[0] * (1 - f) + add[1] * f) * inside * np.interp(L, (8, HOURS), (1, 0)), 0, 1)); T.append(thick)      # tested to 8 hours by day and 10 by night, let go by 12
    A, T = np.stack(A), np.stack(T); print(f'cloud at the image {cloud[0].mean():.2f}, moving {np.hypot(*np.moveaxis(v, 2, 0)).mean() * 16:.0f} km an hour, covered {A.mean():.0f}%, mean change to the forecast {np.abs(A[1] - B[0, lead + 1]).mean():.0f} points at 1 hour, {np.abs(A[8] - np.nan_to_num(B[0, min(lead + 8, len(g["hours"]) - 1)])).mean():.0f} at 8')
    print(C.save(out, 'now', [('world', C.slots(A, T, g['side'], True), {**{q: g[q] for q in ('north', 'west', 'step', 'side', 'across', 'down')}, 'run': epoch * 3600000, 'hours': [epoch + L for L in range(HOURS + 1)]})]), f'{time.time() - t0:.0f} s')


if __name__ == '__main__': main(sys.argv[1])
