"""Tightens every match: pairs the brightest spots of the photo with the bright stars, a little closer each time. After eng.py, hard.py and hya.py. See README.md."""
import pickle, sys
from eng import *
import make as M
def one(k):
    s, c, F = M.sol_[k]; s = dict(s); c = np.array(c); hv = M.L[k][0]; p = cv2.imread('full/' + {'leo': 'leoh', 'ara': 'arah', 'corona-australis': 'corona-australis-hevelius'}.get(hv, hv) + '.jpg'); f = 2000 / max(p.shape[:2]); g = cv2.resize(p, None, fx=f, fy=f, interpolation=cv2.INTER_AREA).max(2); flux = soft(g, 3) - soft(g, 14)
    ys, xs = np.nonzero((flux == cv2.dilate(flux, np.ones((17, 17)))) & (flux > 6)); o = np.argsort(-flux[ys, xs]); X, d = F(V, c); H, W = g.shape; best = []
    for lim, n in ((4.2, 1.6), (4.7, 1.6), (5.2, 1.6), (4.7, 2.4), (5.2, 2.4)):
        i = np.nonzero((d > .02) & (ST[:, 2] < lim))[0]; x = X[i]; A = s['A']; deg = s['deg']; lin = (A[0] + x[:, :1] * A[2] + x[:, 1:] * A[1]) * 2; box = (np.abs(lin - [W / 2, H / 2]) < [W * .56, H * .56]).all(1); x = x[box]; m = ST[i, 2][box]
        for tol in (16, 12, 9, 7, 5, 4, 4):
            P = terms(x, deg) @ A * 2; ok = (P > 6).all(1) & (P[:, 0] < W - 6) & (P[:, 1] < H - 6); top = o[:int(n * ok.sum())]; Q = np.c_[xs[top], ys[top]].astype(float); D = np.hypot(*(P[:, None] - Q[None]).transpose(2, 0, 1)); j = D.argmin(1); back = D.argmin(0)[j] == np.arange(len(P)); good = ok & back & (D[np.arange(len(P)), j] < tol)
            if good.sum() < 8: break
            deg = 3 if good.sum() > 32 else 2 if good.sum() > 16 else 1; A = np.linalg.lstsq(terms(x[good], deg), Q[j[good]] / 2, rcond=None)[0]
        best.append((good.sum() / max(1, ok.sum()), int(good.sum()), int(ok.sum()), dict(s, A=A, deg=deg)))
    return k, [(b[3], c.tolist(), F.__name__, b[1], b[2]) for b in best]
names=[c[4] for c in S['cons']]; lines={}
for l in S['lines']: lines.setdefault(names[l[0]],[]).append([(l[i],l[i+1]) for i in range(1,len(l),2)])
# how far the stars of the constellation's own lines are, in the photo at full size, from where the fit has them, in degrees
def check(k):
    s,c,Fn=M.sol_[k]; c=np.array(c); hv=M.L[k][0]; p=cv2.imread('full/'+{'leo':'leoh','ara':'arah','corona-australis':'corona-australis-hevelius'}.get(hv,hv)+'.jpg'); g=soft(p.max(2),2); f=max(p.shape[:2])/1000; q=sorted({x for l in lines[k.rstrip('12')] for x in l}); v=way(np.array([x[0] for x in q]),np.array([x[1] for x in q])); X,d=Fn(v,c); P=terms(X,s['deg'])@s['A']*f; out=[]; R=int(.6*r*s['scale']*f) if 'scale' in s else int(.6*r*510*f)
    sc=s.get('scale',510)
    for x,y in P:
        if not(R<x<p.shape[1]-R and R<y<p.shape[0]-R): continue
        w=g[int(y)-R:int(y)+R+1,int(x)-R:int(x)+R+1]; j=np.unravel_index(w.argmax(),w.shape)
        if w.max()>110: 
            b=(w>w.max()*.8)&(np.hypot(*np.indices(w.shape)-np.array(j)[:,None,None])<R*.3); yy,xx=np.nonzero(b); out.append(np.hypot(xx.mean()-R-(x-int(x)),yy.mean()-R-(y-int(y)))/f/sc/r)
    return out
PLANES = {'plane': plane, 'st': M.hard.st, 'eqa': eqa}
def choose(k):
    # a try replaces the match only when the constellation's own stars fit it better
    miss = lambda: np.mean(np.minimum(check(k) or [.5], .5)); was = best = miss()
    for turn in range(3):
        old = M.sol_[k]; took = old
        for x in one(k)[1]:
            M.sol_[k] = (x[0], np.array(x[1]), PLANES[x[2]]); v = miss()
            if v < best - .003: best, took = v, M.sol_[k]
        M.sol_[k] = took
        if took is old: break
    s, c, F = M.sol_[k]; return k, (s, list(c), F.__name__), was, best
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as x: R = list(x.map(choose, [k for k in M.sol_ if k != 'Car']))
    pickle.dump({k: v for k, v, *_ in R}, open('refined.pkl', 'wb'))
    print('mean miss of the own stars, degrees:', *(f'{k} {a:.2f}>{b:.2f}' for k, _, a, b in R))
