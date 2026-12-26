"""Makes site/data/land.png, land and sea for Earth view's globe (white land, black sea, 4096 x 2048, whole Earth), from Natural Earth 1:50m
(public domain) as shipped in the npm package world-atlas. python3 tools/build-land.py <land-50m.json>"""
import json, sys
from PIL import Image, ImageDraw
t = json.load(open(sys.argv[1])); (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']; arcs = []
for a in t['arcs']:
    x = y = 0; out = []
    for dx, dy in a: x += dx; y += dy; out.append((x * sx + tx, y * sy + ty))
    arcs.append(out)
def ring(ids):
    out = []
    for i in ids: a = arcs[i] if i >= 0 else arcs[~i][::-1]; out += a[1:] if out else a
    # across the date line the longitude runs on past 180 instead of jumping back, and a shape around a pole is closed over the pole
    for k in range(1, len(out)):
        lon, lat = out[k]; before = out[k - 1][0]
        while lon - before > 180: lon -= 360
        while lon - before < -180: lon += 360
        out[k] = (lon, lat)
    if abs(out[-1][0] - out[0][0]) > 180: pole = -90 if out[0][1] < 0 else 90; out += [(out[-1][0], pole), (out[0][0], pole)]
    return out
def draw(d, ids, fill):
    r = ring(ids)
    for turn in (-360, 0, 360): d.polygon([((lon + turn + 180) / 360 * W, (90 - lat) / 180 * H) for lon, lat in r], fill=fill)
W, H = 16384, 8192; im = Image.new('1', (W, H), 0); d = ImageDraw.Draw(im); o = t['objects']['land']; polys = []
for g in o.get('geometries', [o]): polys += g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
for p in polys:                                               # every shape, then its lakes and inland seas
    draw(d, p[0], 1)
    for hole in p[1:]: draw(d, hole, 0)
im.convert('L').resize((4096, 2048), Image.BOX).point(lambda v: 255 if v > 127 else 0).convert('1').save('site/data/land.png', optimize=True)
