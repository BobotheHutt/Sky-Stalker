"""How much brighter the night sky is than a natural one because of city lights, everywhere, as one file. Made once; again when there is a newer map.

    python3 pipeline/lights.py out        writes out/lights-2021.bin

From the yearly map of city lights seen by the VIIRS satellites (Earth Observation Group, Annual VNL V2.1, 2021, CC BY 4.0, in the copy of
zenodo.org/records/7750175). The light of every spot within 300 km is added up, fading with distance to the power 2.5 (Walker's law; the National Park
Service's model, Duriscoe and others 2018, works the same way with a slower fall for the whole sky). SKY and CITY turn that sum into the brightness
straight up. They were fitted (2026-12-27) to meter readings on clear, moonless nights from Globe at Night, 2021 to 2025 (CC BY 4.0), in half the
squares of 2 degrees, and tried on the others: 613 places, typical miss 0.32 magnitudes per square arcsecond against 1.05 without the lights. The readings are used
for this alone. The famous World Atlas of night sky brightness is not used: its license bars commercial use.

The file: one byte a cell, 80 times the logarithm of (sky with lights / natural sky), cells of 1/30 degree from 87.3729 N and 180 W, in squares of 16
by 16 cells with one more row and column of the next squares (17 by 17 bytes), so that a page reads the 289 bytes around its place (site/lights.js).
"""
import sys, urllib.request
from pathlib import Path
import numpy as np, rasterio

URL = 'https://zenodo.org/api/records/7750175/files/nightlights.average_viirs.v21_m_500m_s_20210101_20211231_go_epsg4326_v20230318.tif/content'
SKY, CITY = 1.53, 1.10     # a natural sky, and what a unit of the sum adds, both in units of 21.8 magnitudes per square arcsecond
KM, STEP, REACH, SIDE = 111.2, 1 / 60, 300, 16


def coarse(path):
    """The map in cells of 1/60 degree, in nW/cm2/sr"""
    r = rasterio.open(path); H, W = r.shape; out = np.zeros((H // 4, W // 4), np.float32)
    for y in range(0, H // 4 * 4, 1200):
        n = min(1200, H // 4 * 4 - y); a = r.read(1, window=((y, y + n), (0, W))).astype(np.float32); a[a < 0] = 0; out[y // 4:(y + n) // 4] = a.reshape(n // 4, 4, W // 4, 4).mean((1, 3)) / 10
    return out, r.bounds.top


def add_up(c, top):
    """Strip by strip, since a cell gets narrower toward the poles"""
    H, W = c.shape; out = np.zeros_like(c); pad = int(REACH / KM / STEP) + 1; y = 0
    while y < H:
        mid = top - (y + 60) * STEP; n = min(120 if abs(mid) < 60 else 60 if abs(mid) < 75 else 30, H - y); lat = np.radians(top - (y + n / 2) * STEP); a, b = max(0, y - pad), min(H, y + n + pad); s = c[a:b]
        if s.max() > 0:
            dy = (np.arange(-pad, pad + 1) * STEP * KM)[:, None]; wx = min(W // 2, int(REACH / KM / STEP / np.cos(lat)) + 1); dx = np.arange(-wx, wx) * STEP * KM * np.cos(lat); d = np.hypot(dy, dx[None]); k = np.where(d < REACH, np.maximum(d, 1) ** -2.5, 0) * (STEP * KM) ** 2 * np.cos(lat)
            m = s.shape[0] + 2 * pad; K = np.zeros((m, W), np.float32)
            for i in range(-pad, pad + 1): K[i % m, np.arange(-wx, wx) % W] = k[i + pad]
            S = np.zeros((m, W), np.float32); S[:s.shape[0]] = s; out[y:y + n] = np.fft.irfft2(np.fft.rfft2(S) * np.fft.rfft2(K), (m, W))[y - a:y - a + n]
        y += n
    return np.maximum(out, 0)


def pack(s):
    H, W = s.shape[0] // 2, s.shape[1] // 2; g = 1 + s[:H * 2, :W * 2].reshape(H, 2, W, 2).mean((1, 3)) * CITY / SKY; q = np.rint(np.clip(80 * np.log10(g), 0, 255)).astype(np.uint8)
    down = -(-H // SIDE); q = np.pad(q, ((0, down * SIDE + 1 - H), (0, 0))); q = np.hstack([q, q[:, :1]])
    return b''.join(q[y * SIDE:y * SIDE + SIDE + 1, x * SIDE:x * SIDE + SIDE + 1].tobytes() for y in range(down) for x in range(W // SIDE)), down, W // SIDE


if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(exist_ok=True); path = sys.argv[2] if len(sys.argv) > 2 else urllib.request.urlretrieve(URL, '/tmp/lights.tif')[0]
    s = add_up(*coarse(path)); data, down, across = pack(s); (out / 'lights-2021.bin').write_bytes(data); print(f'{len(data) / 1e6:.0f} MB, {down} by {across} squares, brightest {1 + s.max() * CITY / SKY:.0f} times a natural sky')
    if len(sys.argv) > 3: np.save(sys.argv[3], s)
