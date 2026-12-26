#!/usr/bin/env python3
"""The cloud forecast for every place, one file a run, four times a day (.github/workflows/clouds.yml), all from NOAA's open data.

Two numbers for each place and hour: how much of the sky is covered, and how thick the cloud is (how many magnitudes it dims a star).
    world   the global model (GFS), hourly to day 5, then every 3 hours to day 7, every half degree. The amount is the mean over about 110 km,
            then corrected with what weather stations saw at night (AMOUNT), leaning toward what is usual for the place and month
            (usual.py) the further ahead it is
    us      the National Blend of Models over the contiguous United States and its borders, every tenth of a degree, the mean over about 12 km,
            with a small correction of its own (AMOUNT_US). The thickness there is the world's, which the blend does not have
The tests are in docs/BRAINSTORM.md. The thickness follows from the water in the cloud and its low, middle and high parts (THICK), fitted to the
sunlight that the same model lets through where it is overcast; it was never held against a real sky.

    python3 pipeline/clouds.py OUT_DIR      writes OUT_DIR/<run>.bin and OUT_DIR/clouds.json

The .bin is slots of equal size, one for a square of the grid (its own points and one row and column more, so that a page can blend between
points): 4 bytes, the length n, then n bytes of gzip: uint8 (2, hours, side + 1, side + 1), the amount in percent, in steps of 2, and the thickness
in tenths of a magnitude, in steps of 5, each as the change from the hour before. A page reads one slot with a range request. clouds.json says how to find it."""
import concurrent.futures as cf, datetime as dt, gzip, hashlib, json, os, sys, time, urllib.request
import numpy as np, pygrib

GFS, NBM = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com', 'https://noaa-nbm-grib2-pds.s3.amazonaws.com'
# share of the sky covered as seen by stations, from the forecast share x and the days ahead (in weeks, d): 1, x, d, xd, x2, x2d, and for the world
# the usual share u and ud. Fitted only on airports whose reports mention high cloud; most of the world's do not
AMOUNT = (.092, .497, .010, -.312, .146, -.096, .116, .384)
AMOUNT_US = (.047, 1.115, .067, -.263, -.147, .186)
DAY = (.18, .82)                                         # by daylight airports see more of the thin cloud: the share they report, from the share above
DATA = 'https://data.skystalker.net/live'            # behind Cloudflare, which turns away Python's own name
# ln(1 + optical depth): 1, low, middle, high cloud in percent, ln of the water (kg/m2) in the cloudy part, its square
THICK = (4.0348, .0063, -.0006, -.0004, 1.0517, .0754)
HALF = np.arange(90, -90.1, -.5), np.arange(0, 360, .5)            # the world's grid
NAMES = {'t': ':TCDC:entire atmosphere:', 'l': ':LCDC:low cloud layer:', 'm': ':MCDC:middle cloud layer:', 'h': ':HCDC:high cloud layer:', 'w': ':CWAT:entire atmosphere'}


def get(url, span=None, tries=5):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={**({'Range': f'bytes={span[0]}-{span[1]}'} if span else {}), **({'User-Agent': 'SkyStalker'} if url.startswith(DATA) else {})}), timeout=60).read()
        except Exception:
            if k == tries - 1: raise
            time.sleep(1 + 2 * k)


def fields(url, want):
    """{name: GRIB message} for the lines of the index that hold the words asked for, values at one time only"""
    x = get(url + '.idx').decode().splitlines(); out = {}
    for name, words in want.items():
        k = next(i for i, l in enumerate(x) if words in l and ' ave ' not in l and 'std dev' not in l and 'prob' not in l); a = int(x[k].split(':')[1]); out[name] = get(url, (a, int(x[k + 1].split(':')[1]) - 1 if k + 1 < len(x) else ''))
    return out


def there(url):
    try: return urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=20).status == 200
    except Exception: return False


def newest(url, leads, now):
    """the newest run that has every hour: they come out over an hour or so, and not in order"""
    r = now.replace(minute=0, second=0, microsecond=0) - dt.timedelta(hours=now.hour % 6)
    with cf.ThreadPoolExecutor(24) as ex:
        for _ in range(8):
            if there(url(r, leads[-1]) + '.idx') and all(ex.map(lambda h: there(url(r, h) + '.idx'), leads)): return r
            r -= dt.timedelta(hours=6)
    raise RuntimeError('no complete run in two days')


def wide(a, n=5):
    """the mean over n x n points of the whole Earth"""
    h = n // 2; p = np.concatenate([a[:, -h:], a, a[:, :h]], 1); p = np.pad(p, ((h, h), (0, 0)), mode='edge'); c = np.pad(p, ((1, 0), (1, 0))).cumsum(0, dtype=np.float64).cumsum(1); return ((c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)).astype(np.float32)


def amount(t, days, k, usual=None):
    x, d = t / 100, days / 7; y = k[0] + k[1] * x + k[2] * d + k[3] * x * d + k[4] * x * x + k[5] * x * x * d; return np.clip(100 * (y if usual is None else y + k[6] * usual + k[7] * usual * d), 0, 100)


def light(t, lats, lons):
    """0 at night (the Sun 6 degrees down or lower), 1 by day, for every latitude and longitude at a time (UTC)"""
    n = t.timetuple().tm_yday + t.hour / 24; dec = np.radians(-23.44 * np.cos(2 * np.pi * (n + 10) / 365.25)); g = 2 * np.pi * (n - 81) / 365; eq = (9.87 * np.sin(2 * g) - 7.53 * np.cos(g) - 1.5 * np.sin(g)) / 60; h = np.radians(15 * (t.hour + t.minute / 60 + eq - 12) + lons)[None]; a = np.radians(lats)[:, None]
    return np.clip(np.degrees(np.arcsin(np.sin(a) * np.sin(dec) + np.cos(a) * np.cos(dec) * np.cos(h))) / 6 + 1, 0, 1).astype(np.float32)


def seen(A, t, lats, lons): f = light(t, lats, lons); return A * (1 - f) + f * (100 * DAY[0] + DAY[1] * A)


def usual():
    """the usual amount for a time, every half degree: between the months' middles, and between the four times of the day"""
    import io; U = np.load(io.BytesIO(get(f"{DATA}/usual/{json.loads(get(f'{DATA}/usual.json'))['name']}.npz")))['amount'].astype(np.float32) / 200

    def at(t): m, h = t.month - 1 + (t.day - 15) / 30, t.hour / 6; i, j = int(np.floor(m)), int(h); a, b = m - i, h - j; return sum(U[(i + p) % 12, (j + q) % 4] * w for p, q, w in ((0, 0, (1 - a) * (1 - b)), (1, 0, a * (1 - b)), (0, 1, (1 - a) * b), (1, 1, a * b)))
    return at


def thickness(f):
    """magnitudes; where there is hardly any cloud, that of thin cloud"""
    share = np.clip(f['t'], 5, 100) / 100; w = np.log(np.clip(f['w'] / share, 1e-4, None)); a, l, m, h, p, q = THICK
    return np.clip(1.086 * np.expm1(np.clip(a + l * f['l'] + m * f['m'] + h * f['h'] + p * w + q * w * w, 0, 5)), 0, 12)


def world(now):
    url = lambda r, h: f'{GFS}/gfs.{r:%Y%m%d}/{r:%H}/atmos/gfs.t{r:%H}z.pgrb2.0p25.f{h:03d}'; leads = [*range(0, 121), *range(123, 169, 3)]; run = newest(url, leads, now); u = usual()
    with cf.ThreadPoolExecutor(16) as ex: raw = list(ex.map(lambda h: fields(url(run, h), NAMES), leads))
    A, T = [], []
    for h, r in zip(leads, raw):
        f = {k: np.ma.filled(pygrib.fromstring(b).values, 0).astype(np.float32) for k, b in r.items()}; assert all(v.shape == (721, 1440) for v in f.values()) and 20 < f['t'].mean() < 95, f't at {h} h: {f["t"].mean()}'
        t = run + dt.timedelta(hours=h); A.append(seen(amount(wide(f['t'])[::2, ::2], h / 24, AMOUNT, u(t)), t, *HALF)); T.append(wide(np.clip(thickness(f), 0, 12))[::2, ::2])
    return run, leads, np.stack(A), np.stack(T)


def us(now):
    url = lambda r, h: f'{NBM}/blend.{r:%Y%m%d}/{r:%H}/core/blend.t{r:%H}z.core.f{h:03d}.co.grib2'; leads = [*range(1, 37), *range(39, 169, 3)]; run = newest(url, leads, now)
    with cf.ThreadPoolExecutor(12) as ex: raw = list(ex.map(lambda h: fields(url(run, h), {'t': ':TCDC:surface:'})['t'], leads))
    lats, lons = np.round(np.arange(53, 21.95, -.1), 1), np.round(np.arange(-130, -59.95, .1), 1); out = np.full((len(leads), len(lats), len(lons)), np.nan, np.float32); at = None
    for i, b in enumerate(raw):
        m = pygrib.fromstring(b); v = np.ma.filled(m.values.astype(np.float32), np.nan)
        if at is None:
            import pyproj; la, lo = m.latlons(); p = pyproj.Proj(m.projparams); x0, y0 = p(lo[0, 0], la[0, 0]); dx, dy = p(lo[0, 1], la[0, 1])[0] - x0, p(lo[1, 0], la[1, 0])[1] - y0; X, Y = p(*np.meshgrid(lons, lats)); at = np.rint((Y - y0) / dy).astype(int), np.rint((X - x0) / dx).astype(int); ok = (at[0] >= 2) & (at[0] < v.shape[0] - 2) & (at[1] >= 2) & (at[1] < v.shape[1] - 2)
        c = np.pad(np.nan_to_num(v, nan=0), ((1, 0), (1, 0))).cumsum(0, dtype=np.float64).cumsum(1); n = np.pad(np.isfinite(v).astype(np.float32), ((1, 0), (1, 0))).cumsum(0, dtype=np.float64).cumsum(1); y, x = at[0][ok], at[1][ok]; box = lambda q: q[y + 3, x + 3] - q[y - 2, x + 3] - q[y + 3, x - 2] + q[y - 2, x - 2]; s, k = box(c), box(n); out[i][ok] = np.where(k > 12, s / np.maximum(k, 1), np.nan)
    out[:, ~np.isfinite(out).all(0)] = np.nan; out = amount(out, np.array(leads)[:, None, None] / 24, AMOUNT_US); out = np.stack([seen(a, run + dt.timedelta(hours=h), lats, lons) for a, h in zip(out, leads)]); mean = np.nanmean(out); assert 15 < mean < 95, mean; return run, leads, lats, lons, out


def slots(A, T, side, wrap):
    """A, T: (hours, ny, nx), rows from the north; None for a square without a full set of values"""
    q = np.stack([np.where(np.isfinite(A), np.rint(np.nan_to_num(A) / 2) * 2, 255), np.rint(np.clip(T, 0, 12) * 2) * 5]).astype(np.uint8); ny, nx = A.shape[1:]; out = []
    for y in range(0, ny - 1, side):
        for x in range(0, nx if wrap else nx - 1, side):
            iy, ix = np.minimum(np.arange(y, y + side + 1), ny - 1), np.arange(x, x + side + 1); ix = ix % nx if wrap else np.minimum(ix, nx - 1); b = q[:, :, iy][:, :, :, ix]
            out.append(None if (b[0] == 255).all() else gzip.compress(np.diff(b, axis=1, prepend=np.uint8(0)).tobytes(), 9, mtime=0))
    return out


def main(out):
    t0 = time.time(); now = dt.datetime.now(dt.UTC).replace(tzinfo=None); rw, lw, Aw, Tw = world(now); print(f'world: run {rw}, {len(lw)} hours, covered {Aw.mean():.0f}%, thickness {np.median(Tw):.1f}, {time.time() - t0:.0f} s', flush=True)
    ru, lu, lats, lons, Au = us(now); hu = [(ru - rw).total_seconds() / 3600 + h for h in lu]; Tu = np.empty_like(Au)
    y, x = (90 - lats) / .5, (lons % 360) / .5; j, i = np.floor(y).astype(int), np.floor(x).astype(int); a, b = (y - j)[:, None], (x - i)[None]
    for k, h in enumerate(hu): n = np.interp(h, lw, np.arange(len(lw))); g = Tw[int(n)] * (1 - n % 1) + Tw[min(int(n) + 1, len(lw) - 1)] * (n % 1); f = lambda p, q: g[np.minimum(j + p, 360)][:, (i + q) % 720]; Tu[k] = f(0, 0) * (1 - a) * (1 - b) + f(1, 0) * a * (1 - b) + f(0, 1) * (1 - a) * b + f(1, 1) * a * b
    print(f'us: run {ru}, {len(lu)} hours, covered {np.nanmean(Au):.0f}%, {time.time() - t0:.0f} s', flush=True)
    hours = lambda r, l: [int((r - dt.datetime(1970, 1, 1)).total_seconds() // 3600) + h for h in l]
    grids = [(key, slots(A, T, side, wrap), {**grid, 'side': side, 'across': -(-(A.shape[2] if wrap else A.shape[2] - 1) // side), 'down': -(-(A.shape[1] - 1) // side), 'run': int(r.replace(tzinfo=dt.UTC).timestamp() * 1000), 'hours': hours(r, l)}) for key, r, l, A, T, side, wrap, grid in (('world', rw, lw, Aw, Tw, 5, True, {'north': 90, 'west': 0, 'step': .5}), ('us', ru, lu, Au, Tu, 10, False, {'north': 53, 'west': -130, 'step': .1}))]
    print(save(out, 'clouds', grids), f'{time.time() - t0:.0f} s')


def save(out, name, grids):
    """the slots of the grids one after another in one file, and the index that finds them"""
    parts, at, index = [], 0, {'made': int(time.time() * 1000), 'file': '', 'source': 'NOAA'}
    for key, s, g in grids: size = max(len(z) for z in s if z) + 4; parts += [(len(z).to_bytes(4, 'little') + z if z else b'\0' * 4).ljust(size, b'\0') for z in s]; index[key] = {**g, 'at': at, 'size': size}; at += size * len(s)
    data = b''.join(parts); index['file'] = f'{grids[0][2]["run"] // 1000}-{hashlib.sha256(data).hexdigest()[:10]}.bin'      # a new name for new contents, so that caches never mix two files
    os.makedirs(out, exist_ok=True); open(f'{out}/{index["file"]}', 'wb').write(data); json.dump(index, open(f'{out}/{name}.json', 'w'), separators=(',', ':')); return f'{at / 1e6:.1f} MB; one place reads ' + ', '.join(f'{index[k]["size"] / 1024:.1f} KB ({k})' for k, *_ in grids) + ';'


if __name__ == '__main__': main(sys.argv[1])
