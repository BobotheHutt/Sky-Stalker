#!/usr/bin/env python3
"""The usual odds: how often clouds let a thing be seen, for every place, month and time of day, from NOAA's archive of its global forecasts, every
third day from March 2021 to November 2025. Made once, and again only when this file changes (.github/workflows/usual.yml).

    python3 pipeline/usual.py OUT_DIR      writes OUT_DIR/<hash>.bin, OUT_DIR/<hash>.npz and OUT_DIR/usual.json

It is the mean of the very chance that the page works out from a forecast (site/clouds.js), so that a forecast and the usual odds are one
quantity. The .bin is in the slots of clouds.py: uint8 (2, months, times, side + 1, side + 1), percent: faint things, which any cloud hides, then
bright ones, which only low and middle cloud hides (LOW, as in site/clouds.js). The .npz has the usual amount as GFS gives it, toward which clouds.py leans the days ahead."""
import concurrent.futures as cf, datetime as dt, gzip, hashlib, json, os, sys, time
import numpy as np, pygrib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import clouds as C

LOW, SIDE = ((.7, 1.25, 2, 5, 9, 12), (.36, .55, .63, .68, .76, .9)), 5; DAYS = [d for d in (dt.datetime(2021, 3, 24) + dt.timedelta(days=3 * k) for k in range(600)) if d < dt.datetime(2025, 12, 1)]


def part(j):
    S = np.zeros((7, 12, 4, 361, 720), np.float32); n = np.zeros((12, 4), int); lost = 0

    def one(a):
        try: return a, C.fields(f'{C.GFS}/gfs.{a[0]:%Y%m%d}/00/atmos/gfs.t00z.pgrb2.0p25.f{a[1]:03d}', C.NAMES)
        except Exception: return a, None
    with cf.ThreadPoolExecutor(8) as ex:
        for i in range(0, len(DAYS[j::4]), 16):                     # a few days at a time, so that the files do not pile up in memory
            for (d, h), r in ex.map(one, [(d, h) for d in DAYS[j::4][i:i + 16] for h in (6, 12, 18, 24)]):
                if r is None: lost += 1; continue
                f = {k: np.ma.filled(pygrib.fromstring(b).values, 0).astype(np.float32) for k, b in r.items()}; x = C.wide(f['t'])[::2, ::2] / 100; t = C.wide(C.thickness(f))[::2, ::2]; m, k = (d + dt.timedelta(hours=h)).month - 1, h // 6 % 4; n[m, k] += 1; S[0, m, k] += x
                for q, w in enumerate((1, np.interp(t, *LOW).astype(np.float32))): S[1 + 3 * q, m, k] += w; S[2 + 3 * q, m, k] += w * x; S[3 + 3 * q, m, k] += w * x * x
    return S, n, lost


def main(out):
    t0 = time.time()
    with cf.ProcessPoolExecutor(4) as ex: R = list(ex.map(part, range(4)))
    n = sum(r[1] for r in R); lost = sum(r[2] for r in R); S = sum(r[0] for r in R) / n[None, :, :, None, None]; print(f'{n.sum()} times, {n.min()} to {n.max()} for a month and time of day, {lost} lost, {time.time() - t0:.0f} s', flush=True); assert lost < 100
    S = (np.roll(S, 1, 1) + 2 * S + np.roll(S, -1, 1)) / 4; u = S[0]; P = np.zeros((2, *u.shape)); a, b, c, e, f, g, p, q = C.AMOUNT; d = 1 / 7      # a month leans on its neighbors
    F = np.stack([[C.light(dt.datetime(2025, m + 1, 15, 6 * h), *C.HALF) for h in range(4)] for m in range(12)]); sun = lambda w, s: s * (1 - F) + F * (C.DAY[0] * w + C.DAY[1] * s)      # as clouds.seen
    for k in range(2): w, wx, wxx = S[1 + 3 * k:4 + 3 * k]; P[k] = 1 - sun(w, (a + c * d + (p + q * d) * u) * w + (b + e * d) * wx + (f + g * d) * wxx)
    P = np.rint(np.clip(P, .02, .98) * 100).astype(np.uint8); s = []
    for y in range(0, 360, SIDE):
        for x in range(0, 720, SIDE): s.append(gzip.compress(P[..., y:y + SIDE + 1, :][..., np.arange(x, x + SIDE + 1) % 720].tobytes(), 9, mtime=0))
    size = max(map(len, s)) + 4; data = b''.join((len(z).to_bytes(4, 'little') + z).ljust(size, b'\0') for z in s); name = hashlib.sha256(data).hexdigest()[:10]; os.makedirs(out, exist_ok=True); open(f'{out}/{name}.bin', 'wb').write(data)
    np.savez_compressed(f'{out}/{name}.npz', amount=np.rint(u * 200).astype(np.uint8)); json.dump({'name': name, 'north': 90, 'west': 0, 'step': .5, 'side': SIDE, 'across': 720 // SIDE, 'down': 360 // SIDE, 'at': 0, 'size': size}, open(f'{out}/usual.json', 'w'), separators=(',', ':'))
    print(f'{len(data) / 1e6:.1f} MB, one place reads {size / 1024:.1f} KB; mean chance', P.reshape(2, -1).mean(1).round(), f'{time.time() - t0:.0f} s')


if __name__ == '__main__': main(sys.argv[1])
