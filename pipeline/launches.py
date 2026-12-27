"""The rocket launches of the next two weeks from Launch Library (The Space Devs), as one small file for the pages.

    python3 pipeline/launches.py out        writes out/launches.json

They ask that their answers be kept and served by the site itself, and allow 15 questions an hour from one address. The Worker cannot ask them: it shares
its addresses with many other sites, and was turned away (2026-12-27). Only launches whose time is known to the hour or better are kept.
"""
import json, sys, time, urllib.error, urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = 'https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=40&mode=normal&hide_recent_previous=true&net__lte='
SURE = {'Second': 2, 'Minute': 2, 'Hour': 1}


def ms(s): return round(datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp() * 1000) if s else None


def read(answer, now):
    out = []
    for x in answer['results']:
        pad, sure, t = x.get('pad') or {}, SURE.get((x.get('net_precision') or {}).get('name')), ms(x.get('net'))
        if not sure or not t or t < now - 36e5 or pad.get('latitude') is None or pad.get('longitude') is None: continue
        lat, lon = float(pad['latitude']), float(pad['longitude'])
        if abs(lat) > 90 or abs(lon) > 180: continue
        out.append({'id': str(x['id']), 't': t, 'end': ms(x.get('window_end')) or t, 'sure': sure, 'go': (x.get('status') or {}).get('abbrev') == 'Go', 'rocket': ((x.get('rocket') or {}).get('configuration') or {}).get('name') or 'rocket',
                    'mission': (x.get('mission') or {}).get('name'), 'by': (x.get('launch_service_provider') or {}).get('name'), 'site': (pad.get('location') or {}).get('name'), 'cc': (pad.get('country') or {}).get('alpha_2_code'), 'lat': round(lat, 3), 'lon': round(lon, 3)})
    return sorted(out, key=lambda x: x['t'])


if __name__ == '__main__':
    now = time.time(); url = URL + datetime.fromtimestamp(now + 14 * 86400, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': 'launch-cache/1.0'}), timeout=60) as r: answer = json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 429: print('asked too often from this address; the last list stays'); sys.exit()
        raise SystemExit(f'Launch Library answered {e.code}: {e.read()[:200]}')
    l = read(answer, now * 1000); out = Path(sys.argv[1]); out.mkdir(exist_ok=True); (out / 'launches.json').write_text(json.dumps({'checked': round(now * 1000), 'source': 'Launch Library, The Space Devs', 'launches': l}))
    for x in l: print(datetime.fromtimestamp(x['t'] / 1000, timezone.utc), x['rocket'], '|', x['mission'], '|', x['site'], x['cc'])
