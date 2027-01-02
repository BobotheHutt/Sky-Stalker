"""The places in the sky that Hubble and Webb photographed, each with one picture, where exactly it is, and the stars around it, for the test page site/deep-test.html
(owner, 2027-01-02). Runs in .github/workflows/deep-test.yml.   python3 tools/deep.py <folder> [how many]
Pictures: ESA/Hubble and ESA/Webb, CC BY 4.0, credited one by one, from their own list for planetariums (/images/d2d/), which gives the position, size and turn.
Stars: the US Naval Observatory's UCAC4, to about magnitude 16, from NASA's archive at IPAC (doi 10.26131/IRSA17). Gaia's data and the Digitized Sky Survey may not be
used for a business, so neither is in here."""
import csv, io, json, math, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
UA = {'User-Agent': 'sky-pictures/1.0'}; NOT = re.compile(r'(?i)ground|wide.?field|annotat|compass|label|artist|locat|finder|chart|zoom|simulat|\b3-?d\b|compar|side.by.side|spectr|digiti[sz]ed|detail|inset|close-?up of|illustrat|concept|diagram|graph|map of|light curve|x-ray|chandra|spitzer|radio|lensing mass|dark matter|region around|survey area|before and after|highlight|pull.?out|excerpt|crop|sequence|ALMA|VLT|composite with|multi-?wavelength|expansion of')
def get(url, wait=90):
    for n in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=wait) as r: return r.read()
        except Exception as e:
            if '404' in str(e): raise
            last = e; time.sleep(2 ** n)
    raise last
def feed(folder):
    f = f'{folder}/feed.json'
    if os.path.exists(f): return json.load(open(f))
    out = {}
    for site in ('esahubble', 'esawebb'):
        first = json.loads(get(f'https://{site}.org/images/d2d/')); pages = math.ceil(first['Count'] / len(first['Collections']))
        with ThreadPoolExecutor(3) as pool:
            for p in [first, *pool.map(lambda n: json.loads(get(f'https://{site}.org/images/d2d/?page={n}')), range(2, pages + 1))]:
                for x in p['Collections']: out.setdefault(x['ID'], x)
    json.dump(list(out.values()), open(f, 'w')); return list(out.values())
def nice(names):                                               # what people call it: a name, else Messier's number, else another catalog's
    names = [n.strip() for n in names if n and len(n) < 34]; rank = lambda n: 0 if not re.search(r'\d', n) else 1 if n.startswith(('Messier', 'M ')) else 2 if n.startswith(('NGC', 'IC')) else 3
    return min(names, key=lambda n: (rank(n), names.index(n)), default='')
def choose(pictures):
    L = []
    for x in pictures:
        a = x['Assets'][0]; o = a.get('ObservationData') or {}; s = o.get('Spatial') or {}; r = {q['ResourceType']: q for q in a['Resources']}; who = o.get('Facility') or []
        if not (s.get('Scale') and s.get('ReferenceValue') and s.get('ReferencePixel') and s.get('ReferenceDimension')) or 'Large' not in r or 'Attribution 4.0' not in x['Rights'] or NOT.search(x['Title']): continue
        if not who or not all_space(who) or len(s['Scale']) < 2 or s['Scale'][0] >= 0 or s['Scale'][1] <= 0: continue
        w, h = r['Large']['Dimensions']; deg = abs(s['Scale'][0]) * s['ReferenceDimension'][0]; high = deg * h / w
        if not .004 < max(deg, high) < 1.3 or min(w, h) < 700 or max(w, h) / min(w, h) > 4 or abs(s['Scale'][0] / s['Scale'][1] + 1) > .02: continue
        ra, dec = s['ReferenceValue']; t = math.radians(s.get('Rotation') or 0); k = abs(s['Scale'][0]); dx, dy = (s['ReferenceDimension'][0] / 2 - s['ReferencePixel'][0]) * k, -(s['ReferenceDimension'][1] / 2 - s['ReferencePixel'][1]) * k      # the middle from the point of reference, right and down
        x_, y_ = dx * math.cos(t) - dy * math.sin(t), dx * math.sin(t) + dy * math.cos(t); dec2 = dec - y_; ra2 = (ra - x_ / math.cos(math.radians(dec2))) % 360; d = (o.get('Distance') or [None])[0]
        L.append(dict(id=x['ID'], site='esawebb' if 'esawebb' in x['ReferenceURL'] else 'esahubble', n=nice(x['Subject'].get('Name') or []), title=x['Title'], ra=round(ra2, 6), dec=round(dec2, 6), turn=round(s.get('Rotation') or 0, 3), deg=round(deg, 6), w=w, h=h, by=re.sub(r'<[^>]+>', '', x['Credit']).strip(), eye='Webb' if any('Webb' in f for f in who) else 'Hubble', ly=d if d and d < 1e9 else None, cat=(x['Subject'].get('Category') or [''])[0], score=x['Priority'] + 6 * math.log2(max(w, h) / 2000) + (8 if x['Subject'].get('Name') else 0)))
    L.sort(key=lambda x: -x['score']); out = []
    for x in L:
        v = unit(x['ra'], x['dec'])
        if all(v @ y['v'] < math.cos(math.radians(max(.012, .55 * max(x['deg'], y['deg'])))) for y in out): x['v'] = v; out.append(x)
    for x in out: del x['v']
    return out
all_space = lambda who: all(re.search('Hubble|Webb', f) for f in who)
def unit(ra, dec): a, d = math.radians(ra), math.radians(dec); return np.array([math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d)])
def ask(where):                                                # every question waits about a minute in line there, however small, so many places go into one
    q = 'SELECT ra,dec,apmag,vmag,jmag,kmag FROM ucac4_sources WHERE ' + where
    for n in range(5):
        try: b = urllib.request.urlopen(urllib.request.Request('https://irsa.ipac.caltech.edu/TAP/sync', data=urllib.parse.urlencode({'FORMAT': 'csv', 'QUERY': q}).encode(), headers=UA), timeout=900).read().decode()
        except Exception as e: b = f'<{e}'
        if not b.startswith('<'): break
        print('asked again:', b[-300:], flush=True); time.sleep(5 * 2 ** n)
    else: raise SystemExit('no stars')
    a = np.array([[float(c) if c else 99 for c in r] for r in list(csv.reader(io.StringIO(b)))[1:]], np.float64).reshape(-1, 6); m = np.where((a[:, 2] > 1) & (a[:, 2] < 19.5), a[:, 2], a[:, 3]); red = np.where((a[:, 4] < 19) & (a[:, 5] < 19), a[:, 4] - a[:, 5], .4); return np.column_stack([a[:, :2], m, red])
TIERS = ((9, 9.2), (3.2, 11.3), (1.2, 13.2), (.42, 14.8), (.16, 16.3)); SEEN, MOST = 6, 700      # how far around, in degrees, and how faint: about as many stars in view at every step. Brighter than SEEN are in site/data/stars.json
def box(x, r, m):
    k = r / max(.03, math.cos(math.radians(min(89, abs(x['dec']) + r)))); a = f"dec BETWEEN {x['dec'] - r:.4f} AND {x['dec'] + r:.4f} AND apmag<{m}"; lo, hi = x['ra'] - k, x['ra'] + k
    if k >= 180: return f'({a})'
    if lo < 0 or hi > 360: return f"({a} AND (ra>{lo % 360:.4f} OR ra<{hi % 360:.4f}))"
    return f'({a} AND ra BETWEEN {lo:.4f} AND {hi:.4f})'
def flat(x, s):                                                # right and up of the middle, in degrees, as in a picture
    a, d, a0, d0 = np.radians(s[:, 0]), np.radians(s[:, 1]), math.radians(x['ra']), math.radians(x['dec']); c = math.sin(d0) * np.sin(d) + math.cos(d0) * np.cos(d) * np.cos(a - a0); ok = c > .5
    return np.degrees(np.column_stack([-np.cos(d) * np.sin(a - a0) / np.where(ok, c, 1), (math.cos(d0) * np.sin(d) - math.sin(d0) * np.cos(d) * np.cos(a - a0)) / np.where(ok, c, 1)])), ok
def stars(L, folder):
    os.makedirs(f'{folder}/out/s', exist_ok=True); bright = [x for lo, hi in ((-90, -30), (-30, 0), (0, 30), (30, 90)) for x in [f'apmag<{TIERS[1][1]} AND dec>={lo} AND dec<{hi + (hi == 90)}']]; parts = [L[i:i + 50] for i in range(0, len(L), 50)]
    with ThreadPoolExecutor(3) as pool: wide = pool.map(ask, bright) if len(L) > 100 else iter([ask(' OR '.join(box(x, *TIERS[1]) for x in L)), ask(' OR '.join(box(x, *TIERS[0]) for x in L))]); near = pool.map(lambda p: ask(' OR '.join(box(x, r, m) for x in p for r, m in TIERS[2:])), parts); wide = np.concatenate(list(wide)); near = list(near)
    print(len(wide), 'bright stars,', sum(map(len, near)), 'around the places', flush=True); wide = np.unique(wide, axis=0)
    for p, n in zip(parts, near):
        n = np.unique(n, axis=0)
        for x in p:
            out, was = [], SEEN
            for k, (r, m) in enumerate(TIERS):
                a = wide if k < 2 else n; a = a[(a[:, 2] > was) & (a[:, 2] <= m) & (abs(a[:, 1] - x['dec']) < r)]; f, ok = flat(x, a); ok &= np.hypot(*f.T) < r; a, f = a[ok], f[ok]; o = np.argsort(a[:, 2])[:MOST]; a, f = a[o], f[o]; was = m
                out.append(np.uint16([len(a)]).tobytes() + np.round(f / r * 32767).astype('<i2').tobytes() + np.clip(np.round(a[:, 2] * 12), 0, 255).astype(np.uint8).tobytes() + np.clip(np.round(a[:, 3] * 100 + 50), 0, 255).astype(np.uint8).tobytes())
            open(f"{folder}/out/s/{x['id']}.bin", 'wb').write(b''.join(out))
DEEPER = {'CEERS1': (25470 / 46200, 8790 / 46200, .238, .0606)}    # one galaxy of the strip
def picture(x, folder):                                        # a middling one of every place, and a large one of the best
    try:
        for size, name, most in ((1280, 'screen', 0), (2800, 'publicationjpg', 1)):
            if most and not x['big']: continue
            at = f"https://{x['site']}.org/media/archives/images/"
            try: im = Image.open(io.BytesIO(get(f"{at}{name}/{x['id']}.jpg", 180))).convert('RGB')
            except urllib.error.HTTPError: im = Image.open(io.BytesIO(get(f"{at}large/{x['id']}.jpg", 180))).convert('RGB')      # small ones have no such size
            im.thumbnail((size, size), Image.LANCZOS); f = f"{folder}/out/{'b' if most else 'p'}/{x['id']}.avif"; os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, quality=66 if most else 62, speed=6)
            if not most: x['ratio'] = round(im.height / im.width, 4)
        x['more'] = []
        if x['id'] in DEEPER:                                  # parts of it, sharper, for going all the way in: middle and width, as shares of the picture's width
            im = Image.open(io.BytesIO(get(f"{at}large/{x['id']}.jpg", 300))).convert('RGB'); cx, cy, *wide = DEEPER[x['id']]
            for k, w in enumerate(wide):
                a, b, h = cx * im.width, cy * im.width, w * im.width / 2; c = im.crop((round(a - h), round(b - h), round(a + h), round(b + h))); c.thumbnail((2800, 2800), Image.LANCZOS); c.save(f"{folder}/out/b/{x['id']}-{k}.avif", quality=70, speed=6); x['more'].append([cx, cy, w])
        return True
    except Exception as e: print(x['id'], 'left out:', e, flush=True); return False
KIND = (('Planetary', 'Planetary nebula'), ('Supernova Remnant', 'Supernova remnant'), ('Star Formation', 'Star-forming region'), ('H II Region', 'Emission nebula'), ('Reflection', 'Reflection nebula'), ('Globular', 'Globular cluster'), ('Open', 'Open cluster'), ('Interacting', 'Interacting galaxies'), ('Barred', 'Barred spiral galaxy'), ('Spiral', 'Spiral galaxy'), ('Elliptical', 'Elliptical galaxy'), ('Lenticular', 'Lenticular galaxy'), ('Irregular', 'Irregular galaxy'), ('Dwarf', 'Dwarf galaxy'), ('Gravitationally Lensed', 'Gravitational lens'), ('Lensing', 'Gravitational lens'), ('Deep Field', 'Deep field'), ('Grouping : Cluster', 'Galaxy cluster'), ('Quasar', 'Quasar'), ('Nebula', 'Nebula'), ('Galaxy', 'Galaxy'))
def kind(c): return next((k for w, k in KIND if w in c and not (w == 'Grouping : Cluster' and 'Galaxy' not in c)), '')
if __name__ == '__main__':
    folder = sys.argv[1]; os.makedirs(folder, exist_ok=True); L = choose(feed(folder)); only = sys.argv[2:]; L = [x for x in L if not only or x['id'] in only]; print(len(L), 'places', flush=True)
    for i, x in enumerate(L): x['big'] = i < 220
    with ThreadPoolExecutor(5) as pool: ok = list(pool.map(lambda x: picture(x, folder), L))
    L = [x for x, k in zip(L, ok) if k]; stars(L, folder)
    json.dump([[x['id'], x['n'] or x['title'], kind(x['cat']), x['ra'], x['dec'], x['turn'], x['deg'], x['ratio'], int(x['big']), x['eye'], x['ly'], re.sub(r'\s+', ' ', x['by']), x['more']] for x in L], open(f'{folder}/out/index.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, l in os.walk(f'{folder}/out') for f in l); print(len(L), 'places,', round(size / 1e6), 'MB')
