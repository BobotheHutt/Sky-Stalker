"""Finds where in the sky a NOIRLab photo of a constellation is, from its own stars. See README.md."""
import json, os, sys, itertools
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
r = np.pi / 180; SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../site/data/'); soft = lambda x, s: cv2.GaussianBlur(x.astype(np.float32), (0, 0), s)
S = json.load(open(SITE + 'stars.json')); ST = np.array([x[:3] for x in S['stars']], float)
way = lambda a, d: np.stack([np.cos(d * r) * np.cos(a * r), np.cos(d * r) * np.sin(a * r), np.sin(d * r)], -1); V = way(ST[:, 0], ST[:, 1])
CON = {}
for x in S['cons']: CON.setdefault(x[4], []).append(way(x[0], x[1]))
def frame(c): e = np.cross([0, 0, 1], c); e /= np.linalg.norm(e); return e, np.cross(c, e)
def plane(v, c): e, u = frame(c); d = v @ c; return np.c_[-(v @ e) / d, -(v @ u) / d], d
def terms(X, n): return np.stack([X[:, 0] ** i * X[:, 1] ** j for k in range(n + 1) for i in range(k + 1) for j in [k - i]], -1)
def solve(photo, c, reach):
    H, W = photo.shape[:2]; k = 1000 / max(H, W); g = soft(cv2.resize(photo, (round(W * k), round(H * k)), interpolation=cv2.INTER_AREA).max(2), 2.2); g -= soft(g, 12)
    ys, xs = np.nonzero((g == cv2.dilate(g, np.ones((13, 13)))) & (g > 14)); o = np.argsort(-g[ys, xs])[:90]; P = np.c_[xs[o], ys[o]].astype(float); q = P @ [1, 1j]
    near = np.nonzero(V @ c > np.cos(reach * r))[0]; near = near[np.argsort(ST[near, 2])][:90]; t = plane(V[near], c)[0] @ [1, 1j]; best = (0,)
    for i, j in itertools.permutations(range(26), 2):
        if abs(t[i] - t[j]) < .06: continue
        m = (q[:18, None] - q[None, :18]) / (t[i] - t[j]); ks, ls = np.nonzero((abs(m) > 380) & (abs(m) < 6500) & (abs(np.angle(m)) < 1.2))
        for a, b in zip(ks, ls):
            w = m[a, b] * (t[:60] - t[i]) + q[a]; inn = (w.real > 0) & (w.real < g.shape[1]) & (w.imag > 0) & (w.imag < g.shape[0]); n0 = inn.sum()
            if n0 < 7: continue
            n = (abs(w[inn][:, None] - q[None]).min(1) < 7).sum(); f = n * n / n0
            if f > best[0]: best = (f, m[a, b], q[a] - m[a, b] * t[i], n, n0)
    f, m, b, n, n0 = best; X, d = plane(V, c); idx = np.nonzero((d > .35) & (ST[:, 2] < 5.6))[0]; X = X[idx]; w = m * (X @ [1, 1j]) + b; pr = np.c_[w.real, w.imag]; deg = 1; A = None
    for tol, want in ((11, 1), (9, 1), (8, 1), (7, 2), (6, 2), (5, 3), (4, 3), (4, 3)):
        inn = (pr[:, 0] > 0) & (pr[:, 0] < g.shape[1]) & (pr[:, 1] > 0) & (pr[:, 1] < g.shape[0]); D = abs((pr @ [1, 1j])[:, None] - q[None]); j = D.argmin(1); good = inn & (D[np.arange(len(j)), j] < tol)
        deg = min(want, 3 if good.sum() > 34 else 2 if good.sum() > 18 else 1); A = np.linalg.lstsq(terms(X[good], deg), P[j[good]], rcond=None)[0]; pr = terms(X, deg) @ A
    bright = inn & (ST[idx, 2] < 3.6); hit = D[np.arange(len(j)), j] < 6
    return dict(k=k, A=A, deg=deg, m=m, b=b, score=float(f), n=int(n), of=int(n0), stars=int(good.sum()), miss=float(np.median(np.hypot(*(pr[good] - P[j[good]]).T)) / abs(m) / r), bright=f'{int((bright & hit).sum())}/{int(bright.sum())}', scale=abs(m), turn=float(np.angle(m) / r))
# the plane for the widest photo, Hydra's
def eqa(v,c): e,u=frame(c); d=v@c; k=np.sqrt(2/(1+d)); return np.c_[-(v@e)*k,-(v@u)*k],d
def try_one(a):
    k, (hv, pl, _) = a; pl = {'leo': 'leoh', 'ara': 'arah'}.get(hv, hv); p = cv2.imread(f'full/{pl}.jpg'); h = cv2.imread(f'full/{hv}-hevelius.jpg')
    if p is None or h is None: return k, hv, None if h is None else h.shape, 'missing plain' if p is None else 'missing'
    cs = CON[k.rstrip('12')]; c = cs[int(k[-1]) - 1] if k[-1] in '12' and len(cs) > 1 else cs[0]; best = max((solve(p, c, R) for R in (26, 45)), key=lambda s: s['score']); return k, hv, h.shape[:2], p.shape[:2], best, c.tolist()
if __name__ == '__main__':
    L = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'links.json'))); 
    with ProcessPoolExecutor(4) as x: R = list(x.map(try_one, L.items(), chunksize=1))
    import pickle; pickle.dump(R, open('solved.pkl', 'wb'))
    for q in sorted(R, key=lambda q: q[4]['score'] if len(q) > 4 else -1): print(*q[:4], *([f"score {q[4]['score']:.1f} {q[4]['n']}/{q[4]['of']} bright {q[4]['bright']} stars {q[4]['stars']} deg {q[4]['deg']} miss {q[4]['miss']:.2f}d scale {q[4]['scale']:.0f} turn {q[4]['turn']:.0f}"] if len(q) > 4 else []))
