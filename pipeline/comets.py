"""The comets worth watching for in the coming year, picked from every comet NASA knows, as one small file for the pages. New ones come in by themselves.

    python3 pipeline/comets.py out        writes out/comets.json

JPL's Small-Body Database lists all comets (about 4,100) with a rough law for their brightness. Those that could reach magnitude 10 near the Sun in the
next 13 months are asked of JPL Horizons, day by day: where they stand, how bright by that law, and how far from the Sun. Kept are the ones that reach
magnitude 9 while at least 25 degrees from the Sun.

These magnitudes are too faint for the great comets: for NEOWISE they say 7.4 in mid-July 2020, when it was easily seen by eye; for Lemmon 7.6 in October
2025, when it was reported near 4. So they choose what to watch and are never shown as how bright a comet will be. Tried on 2019 to 2025 (2026-12-27): 7.6
or brighter picks 6 comets in 7 years: NEOWISE, Tsuchinshan-ATLAS, Lemmon, Pons-Brooks, C/2024 G3, and C/2019 Y4, which broke up. Up to 9 adds ZTF and a
few that needed binoculars. C/2025 R2 (SWAN), at 10.6, is missed.
"""
import json, math, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

LIST = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,full_name,q,tp,per_y,M1,K1&sb-kind=c'
HORIZONS = 'https://ssd.jpl.nasa.gov/api/horizons.api?'
DAYS, KEEP, CLEAR = 400, 9, 25


def get(url):
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': 'comet-cache/1.0'}), timeout=90) as r: return r.read().decode()
        except Exception as e:
            if n == 3: raise
            print('again:', e); time.sleep(5 * 2 ** n)


def candidates(rows, today):
    """Designation and name of those that could be bright enough: a lower bound, with the Earth as near as it can be"""
    jd = (today - datetime(2000, 1, 1, 12, tzinfo=timezone.utc)).total_seconds() / 86400 + 2451545; out = []
    for des, full, q, tp, per, m, k in rows:
        if not (q and tp and m) or re.search(r'-[A-Z]+$', des) or re.match(r'^(\d+)?D', des): continue      # no law, a fragment, or a comet that is gone
        q, tp = float(q), float(tp)
        if per and float(per) < 250:
            p = float(per) * 365.25
            if tp < jd - 200: tp += math.ceil((jd - 200 - tp) / p) * p
        if not jd - 200 < tp < jd + DAYS + 200: continue
        if float(m) + float(k or 10) * math.log10(q) + 5 * math.log10(max(.1, abs(q - 1))) < KEEP + 1: out.append((des, re.sub(r'^.*?[/(]\s*|\)\s*$', '', full.strip()) if '(' not in full else re.search(r'\(([^)]*)\)', full)[1]))
    return out


def follow(des, today):
    """Day by day from three days ago: right ascension, declination (degrees), magnitude by JPL's law, degrees from the Sun"""
    q = {'format': 'text', 'OBJ_DATA': 'NO', 'MAKE_EPHEM': 'YES', 'EPHEM_TYPE': 'OBSERVER', 'COMMAND': f"'DES={des};CAP;NOFRAG'", 'CENTER': "'500@399'", 'START_TIME': f"'{today - timedelta(days=3):%Y-%m-%d}'",
         'STOP_TIME': f"'{today + timedelta(days=DAYS):%Y-%m-%d}'", 'STEP_SIZE': "'1d'", 'QUANTITIES': "'1,9,23'", 'ANG_FORMAT': "'DEG'", 'CSV_FORMAT': "'YES'"}
    t = get(HORIZONS + urllib.parse.urlencode(q)); m = re.search(r'\$\$SOE(.*?)\$\$EOE', t, re.S)
    if not m: print('nothing for', des, '|', t[-160:].replace('\n', ' ')); return None
    out = []
    for l in m[1].strip().split('\n'):
        c = [x.strip() for x in l.split(',')]
        try: out.append((float(c[3]), float(c[4]), float(c[5]), float(c[7])))
        except ValueError: return None
    return out


if __name__ == '__main__':
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0); rows = json.loads(get(LIST))['data']
    if len(rows) < 3000: raise SystemExit('the list of comets is not whole')
    ask = candidates(rows, today); print(len(rows), 'comets known,', len(ask), 'to ask about'); kept = []
    for des, name in ask:
        d = follow(des, today); time.sleep(.5)
        if not d: continue
        good = [i for i, (_, _, m, s) in enumerate(d) if m <= KEEP and s >= CLEAR]
        if not good: continue
        a, z = max(0, good[0] - 20), min(len(d) - 1, good[-1] + 20); top = min(good, key=lambda i: d[i][2])
        kept.append({'id': des, 'name': name, 'from': round((today.timestamp() + (a - 3) * 86400) * 1000), 'top': round((today.timestamp() + (top - 3) * 86400) * 1000), 'best': d[top][2], 'days': [[round(r * 100), round(e * 100), round(m * 100), round(s)] for r, e, m, s in d[a:z + 1]]})
        print(des, name, '| best', d[top][2], (today + timedelta(days=top - 3)).date())
    kept.sort(key=lambda c: c['best']); out = Path(sys.argv[1]); out.mkdir(exist_ok=True); s = json.dumps({'checked': round(time.time() * 1000), 'source': 'NASA/JPL', 'known': len(rows), 'comets': kept[:12]}); (out / 'comets.json').write_text(s); print(len(kept), 'kept,', len(s) // 1024, 'KB')
