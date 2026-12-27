"""Where the International Space Station will be for the next days, from NASA's own file, as one small file for the pages.

    python3 pipeline/station.py out        writes out/station.json

NASA's flight controllers publish its path as position and speed every 4 minutes for about 15 days, anew every few days (717 KB). Here that becomes one
every 12 minutes as whole numbers, 2 bytes each: positions in quarter kilometers, speeds in 0.3 meters a second, in NASA's frame (EME2000). The page
fills in between with the pull of the Earth (site/station.js), to within a kilometer. Checked 2026-12-27 against the US Space Force's tracking (from
CelesTrak) with a file 9 days old: 28 km apart that day and 46 km six days on, 4 to 6 seconds along its way.
"""
import base64, json, math, struct, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = 'https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt'
STEP, POS, VEL = 720, .25, .0003


def ms(s): return round(datetime.fromisoformat(s).replace(tzinfo=timezone.utc).timestamp() * 1000)


def read(text):
    head = dict(p.split('=', 1) for p in (l.replace(' ', '') for l in text.splitlines()[:40]) if '=' in p and not p.startswith('COMMENT'))
    if head.get('OBJECT_NAME') != 'ISS' or head.get('REF_FRAME') != 'EME2000' or head.get('TIME_SYSTEM') != 'UTC': raise SystemExit('not the file that is expected')
    rows = [l.split() for l in text.splitlines() if l[:2] == '20']; rows = [(ms(r[0]) / 1000, [float(v) for v in r[1:7]]) for r in rows]
    if len(rows) < 100 or any(not 6600 < math.hypot(*s[:3]) < 7000 for _, s in rows): raise SystemExit('the path is not one of the station')
    return ms(head['CREATION_DATE']), rows


def between(a, b, t):       # position and speed at a time between two rows, from both of each
    h = b[0] - a[0]; x = (t - a[0]) / h; out = []
    for k in range(3): p, q, v, w = a[1][k], b[1][k], a[1][k + 3] * h, b[1][k + 3] * h; out.append((p * (2 * x**3 - 3 * x * x + 1) + v * (x**3 - 2 * x * x + x) + q * (3 * x * x - 2 * x**3) + w * (x**3 - x * x), (p * (6 * x * x - 6 * x) + v * (3 * x * x - 4 * x + 1) + q * (6 * x - 6 * x * x) + w * (3 * x * x - 2 * x)) / h))
    return [o[0] for o in out] + [o[1] for o in out]


def pack(made, rows, now):
    first = max(rows[0][0], now - 3600); t = math.ceil(first / STEP) * STEP; start = t; i = 0; out = bytearray()
    while t <= rows[-1][0]:
        while rows[i + 1][0] < t: i += 1
        if rows[i + 1][0] - rows[i][0] > 300: raise SystemExit('a gap in the path')
        s = between(rows[i], rows[i + 1], t); out += struct.pack('<6h', *(round(v / (POS if k < 3 else VEL)) for k, v in enumerate(s))); t += STEP
    if len(out) < 12 * 10: raise SystemExit('the path is over; NASA has no newer one yet')
    return {'made': made, 'checked': round(now * 1000), 'source': 'NASA', 'from': start * 1000, 'step': STEP * 1000, 'pos': POS, 'vel': VEL, 'state': base64.b64encode(bytes(out)).decode()}


if __name__ == '__main__':
    with urllib.request.urlopen(urllib.request.Request(URL, headers={'user-agent': 'station-cache/1.0'}), timeout=60) as r: text = r.read().decode()
    d = pack(*read(text), time.time()); out = Path(sys.argv[1]); out.mkdir(exist_ok=True); (out / 'station.json').write_text(json.dumps(d))
    print('made', datetime.fromtimestamp(d['made'] / 1000, timezone.utc), '| to', datetime.fromtimestamp((d['from'] + d['step'] * (len(base64.b64decode(d['state'])) // 12 - 1)) / 1000, timezone.utc), '|', len(d['state']) // 1024, 'KB')
