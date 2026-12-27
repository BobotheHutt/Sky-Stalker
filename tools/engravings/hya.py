"""Hydra, whose photo is too wide for eng.py and hard.py: grows the match outward from a small patch. See README.md."""
import hard,pickle
from eng import *
photo=cv2.imread('full/hydra.jpg'); H,W=photo.shape[:2]; kk=1000/W; g0=cv2.resize(photo,(1000,round(H*kk)),interpolation=cv2.INTER_AREA).max(2); g=soft(g0,1.4)-soft(g0,6)
ys,xs=np.nonzero((g==cv2.dilate(g,np.ones((9,9))))&(g>12)); o=np.argsort(-g[ys,xs])[:420]; q=xs[o]+1j*ys[o]; P=np.c_[xs[o],ys[o]].astype(float); h=len(g); print(len(q),h)
cent=CON['Hya']; print([ (round(float(np.degrees(np.arctan2(c[1],c[0]))%360)),round(float(np.degrees(np.arcsin(c[2]))))) for c in cent])
# seed: the hardest agreement on a small patch around each of many centers
best=(0,)
for ra in range(130,221,10):
  for de in (-30,-20,-10,0):
    c=way(ra,de); near=np.nonzero(V@c>np.cos(15*r))[0]; near=near[np.argsort(ST[near,2])][:34]; t=plane(V[near],c)[0]@[1,1j]
    for i,j in itertools.combinations(range(9),2):
        if abs(t[i]-t[j])<.1: continue
        m=(q[:70,None]-q[None,:70])/(t[i]-t[j]); a,b=np.nonzero((abs(m)>400)&(abs(m)<680)&(abs(np.angle(m))<.7))
        for x,y in zip(a,b):
            w=m[x,y]*(t-t[i])+q[x]; n=(abs(w[:,None]-q[None]).min(1)<3).sum()/len(t)
            if n>best[0]: best=(n,m[x,y],q[x]-m[x,y]*t[i],c,(ra,de),len(t))
n,m,b,c,at,of=best; print('seed',round(n,2),of,at,'scale',abs(m),'turn',np.degrees(np.angle(m)),'px',b)
out={}
for nm,F in (('equal area',eqa),):
    X,d=F(V,c); idx=np.nonzero((d>.05)&(ST[:,2]<5.0))[0]; X=X[idx]; ang=np.degrees(np.arccos(d[idx])); w=m*(X@[1,1j])+b; pr=np.c_[w.real,w.imag]
    for R in range(16,84,4):
        inn=(ang<R)&(pr[:,0]>4)&(pr[:,0]<996)&(pr[:,1]>4)&(pr[:,1]<h-4); D=abs((pr@[1,1j])[:,None]-q[None]); j=D.argmin(1); near=D[np.arange(len(j)),j]; good=inn&(near<4.5); dg=3 if good.sum()>30 else 2 if good.sum()>16 else 1; A=np.linalg.lstsq(terms(X[good],dg),P[j[good]],rcond=None)[0]; pr=terms(X,dg)@A
    br=inn&(ST[idx,2]<3.8); print(nm,good.sum(),'of',inn.sum(),'bright',(br&(near<5)).sum(),br.sum(),round(float(np.median(near[good])),2)); out[nm]=(good.sum(),A)
pickle.dump((kk,c.tolist(),{k:v[1] for k,v in out.items()}),open('hya.pkl','wb'))
