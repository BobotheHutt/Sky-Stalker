"""The Sun as it is today, all the way around, for site/closeup.js: python3 pipeline/sun.py <folder>      needs numpy, pillow and opencv-python-headless
NASA's Solar Dynamics Observatory sees only the side that faces us, but the Sun turns once in about 27 days. So each map is put together from one picture a day
of the last 27 days (https://sdo.gsfc.nasa.gov/assets/img/browse/): what faces us is from the newest, and the far side from when it last faced us. The Sun turns
faster at its middle than near its poles, so what was seen earlier is moved along by as much. Longitudes are Carrington's, 0 in the middle of the map.
SDO's pictures are not copyrighted; credit: Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams."""
import json, math, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import cv2
import numpy as np
OUT, BASE, DAYS, W, H = sys.argv[1], 'https://sdo.gsfc.nasa.gov/assets/img/browse/', 27, 4096, 2048
KINDS = {'normal': 'HMIIF', 'gold': '0171', 'red': '0304', 'bronze': '0193', 'magnetic': 'HMIB'}      # the visible surface, three temperatures of its gas, and its magnetism
def get(url):
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'sun-map/1.0'}), timeout=60) as r: return r.read()
        except Exception as e:
            if n == 3 or '404' in str(e): print('not loaded:', url, e, flush=True); return None
            time.sleep(4 * (n + 1))
def seen_from_earth(t):
    """the longitude and latitude in the middle of the Sun's disk, and half its width as an angle in arcseconds; to about .02 degrees"""
    d = (t - datetime(2000, 1, 1, 12, tzinfo=timezone.utc)).total_seconds() / 86400; r = math.radians; g = r(357.529 + .98560028 * d); lon = r(280.459 + .98564736 * d + 1.915 * math.sin(g) + .020 * math.sin(2 * g)); far = 1.00014 - .01671 * math.cos(g) - .00014 * math.cos(2 * g); e = r(23.439)
    us = -np.array([math.cos(lon), math.cos(e) * math.sin(lon), math.sin(e) * math.sin(lon)]); ra, de = r(286.13), r(63.87); N = np.array([math.cos(de) * math.cos(ra), math.cos(de) * math.sin(ra), math.sin(de)]); q = np.cross([0, 0, 1], N); q /= np.linalg.norm(q); m = np.cross(N, q)
    w = 84.176 + 14.1844 * (d - far * .0057755); return (math.degrees(math.atan2(us @ m, us @ q)) - w) % 360, math.degrees(math.asin(us @ N)), math.degrees(math.asin(695700 / (far * 149597870.7))) * 3600
def main():
    os.makedirs(OUT, exist_ok=True); now = datetime.now(timezone.utc); files = {}
    with ThreadPoolExecutor(3) as pool:
        for s in pool.map(lambda n: get(f'{BASE}{now - timedelta(n):%Y/%m/%d}/'), range(DAYS + 2)):
            for day, at, kind in re.findall(r'href="(\d{8})_(\d{6})_2048_(\w+)\.jpg"', (s or b'').decode('utf8', 'ignore')): files.setdefault(kind, []).append(datetime.strptime(day + at, '%Y%m%d%H%M%S').replace(tzinfo=timezone.utc))
        made = {}
        for name, kind in KINDS.items():
            have = sorted(files.get(kind, [])); 
            if not have: print('nothing of', kind); continue
            last = have[-1]; pick = [min(have, key=lambda t: abs(t - (last - timedelta(n)))) for n in range(DAYS)]; pick = [t for n, t in enumerate(pick) if abs(t - (last - timedelta(n))) < timedelta(hours=14) and t not in pick[:n]]
            pics = list(pool.map(lambda t: get(f'{BASE}{t:%Y/%m/%d}/{t:%Y%m%d_%H%M%S}_2048_{kind}.jpg'), pick)); i = one(name, [(t, cv2.imdecode(np.frombuffer(b, np.uint8), 1)) for t, b in zip(pick, pics) if b], last)
            if i is None: continue
            stamp = f'{last:%Y%m%d%H%M}-{name}'
            for end, size in (('', (W, H)), ('-small', (W // 2, H // 2))): cv2.imwrite(f'{OUT}/{stamp}{end}.webp', cv2.resize(i, size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 80])
            made[name] = {'file': stamp, 't': int(last.timestamp() * 1000)}
    if 'normal' not in made: raise SystemExit('no map of the surface, so the last ones stay')
    json.dump(made, open(f'{OUT}/sun.json', 'w')); print(json.dumps(made))
def one(name, pics, last):
    lat = np.radians(90 - (np.arange(H) + .5) / H * 180)[:, None].astype(np.float32); lon = np.radians((np.arange(W) + .5) / W * 360 - 180)[None].astype(np.float32); s2 = np.sin(lat) ** 2; drift = 14.42 - 2.00 * s2 - 2.09 * s2 * s2 - 14.1844      # degrees a day, against the turning of the map: the rate of its magnetic features (Komm and others, 1993), which fits these pictures best
    total, weight, cover = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    for t, i in pics:
        if i is None: continue
        age = (last - t).total_seconds() / 86400; L, B, R = seen_from_earth(t); R = R / 1.2 if not KINDS[name].startswith('HMI') else edge(i); x0 = (i.shape[1] - 1) / 2
        if not R: continue
        l = lon - np.radians(L) - np.radians(drift * age); b = math.radians(B); z = np.sin(lat) * math.sin(b) + np.cos(lat) * math.cos(b) * np.cos(l); x = np.cos(lat) * np.sin(l); y = np.sin(lat) * math.cos(b) - np.cos(lat) * math.sin(b) * np.cos(l)
        f = i.astype(np.float32); f = even(f, x0, R); p = cv2.remap(f, (x0 + R * x).astype(np.float32), (x0 - R * y).astype(np.float32), cv2.INTER_LINEAR)
        k = np.clip((z - .22) / .5, 0, 1); k = (k * k * (3 - 2 * k) * math.exp(-age / 9) + .02 * np.clip(z, 0, 1)) ** 14; cover = np.maximum(cover, z); total += p * k[..., None]; weight += k
    if not weight.any(): return None
    i = total / np.maximum(weight, 1e-36)[..., None]; rows = np.nonzero(cover.min(1) > .14)[0]; a, b = rows[0], rows[-1]; near = np.arange(H, dtype=np.float32); k = np.clip(np.maximum(a + 90 - near, near - b + 90) / 90, 0, 1)[:, None, None]; flat = np.where(near[:, None, None] < H / 2, i[a + 20:a + 90].mean((0, 1)), i[b - 90:b - 20].mean((0, 1))); i = i * (1 - k) + flat * k      # the poles are never seen well, so they are left plain
    print(name, len(pics), 'pictures, latitudes', round(float(np.degrees(lat[rows[-1], 0]))), 'to', round(float(np.degrees(lat[rows[0], 0]))), flush=True); return i.clip(0, 255).astype(np.uint8)
def edge(i):      # half the width of the disk in a picture of the surface, which has a sharp edge
    g = i.max(2).astype(np.float32); m = i.shape[0] // 2; w = np.nonzero(g[m - 20:m + 20].mean(0) > 40)[0]; return (w[-1] - w[0]) / 2 if len(w) else None
def even(f, x0, R):      # the same brightness from the middle to the edge, where its gas looks brighter or its surface darker
    n = f.shape[0]; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); r = np.hypot(xx - x0, yy - x0) / R; g = f.mean(2); ring = (r * 40).astype(int); level = np.array([np.median(g[ring == k]) for k in range(40)]); mid = np.median(level[:24]); gain = np.interp(r, (np.arange(40) + .5) / 40, np.clip(mid / np.maximum(level, 4), .5, 2)) ** .8; return f * gain[..., None].astype(np.float32)
if __name__ == '__main__': main()
