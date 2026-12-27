"""The photos eng.py cannot place by itself: wide ones, and ones full of the Milky Way. Their scale is known, which narrows the search. See README.md."""
import pickle,sys
from eng import *
def st(v,c): e,u=frame(c); d=v@c; return np.c_[-(v@e),-(v@u)]*2/(1+d)[:,None],d      # stereographic, for the wide ones
def hard(name,file,k,lo,hi,wide,turn=25,masked=None,floor=14):
    photo=cv2.imread(f'full/{file}.jpg'); H,W=photo.shape[:2]; kk=1000/max(H,W); g0=cv2.resize(photo,(round(W*kk),round(H*kk)),interpolation=cv2.INTER_AREA).max(2); g=soft(g0,1.6)-soft(g0,7)
    if masked is not None: g*=masked(g0)
    ys,xs=np.nonzero((g==cv2.dilate(g,np.ones((11,11))))&(g>floor)); o=np.argsort(-g[ys,xs])[:260]; q=xs[o]+1j*ys[o]; P=np.c_[xs[o],ys[o]].astype(float)
    best=(0,); F=st if wide else plane; big=q[:45]
    for c0 in CON[k]:
        e,u=frame(c0)
        for de in (0,10,-10,20,-20) if wide else (0,):
            c=c0+np.tan(de*r)*e; c/=np.linalg.norm(c); near=np.nonzero(V@c>np.cos((22 if wide else 20)*r))[0]; near=near[np.argsort(ST[near,2])][:70]; t=F(V[near],c)[0]@[1,1j]
            for i,j in itertools.permutations(range(22),2):
                if abs(t[i]-t[j])<.12: continue
                m=(big[:,None]-big[None])/(t[i]-t[j]); a,b=np.nonzero((abs(m)>lo)&(abs(m)<hi)&(abs(np.angle(m))<turn*r))
                for x,y in zip(a,b):
                    w=m[x,y]*(t-t[i])+big[x]; n=(abs(w[:,None]-q[None]).min(1)<4).sum()
                    if n>best[0]: best=(n,m[x,y],big[x]-m[x,y]*t[i],c,len(t))
    n,m,b,c,of=best; X,d=F(V,c); idx=np.nonzero((d>(0 if wide else .4))&(ST[:,2]<5.6))[0]; X=X[idx]; ang=np.degrees(np.arccos(d[idx])); w=m*(X@[1,1j])+b; pr=np.c_[w.real,w.imag]
    for R,dg,tol in ((14,1,6),(20,1,7),(26,2,6),(34,2,6),(42,3,6),(50,3,6),(60,3,5),(60,3,4)):
        inn=(ang<R)&(pr[:,0]>0)&(pr[:,0]<g.shape[1])&(pr[:,1]>0)&(pr[:,1]<g.shape[0]); D=abs((pr@[1,1j])[:,None]-q[None]); j=D.argmin(1); near=D[np.arange(len(j)),j]; good=inn&(near<tol); dg=min(dg,3 if good.sum()>30 else 2 if good.sum()>15 else 1); A=np.linalg.lstsq(terms(X[good],dg),P[j[good]],rcond=None)[0]; pr=terms(X,dg)@A
    br=inn&(ST[idx,2]<3.8); print(name,f'{n}/{of}','scale',round(abs(m)),'turn',round(np.degrees(np.angle(m))),'stars',good.sum(),'bright',f'{(br&(near<6)).sum()}/{br.sum()}','miss',round(float(np.median(near[good]))/abs(m)/r,2),flush=True)
    return dict(k=kk,A=A,deg=dg,m=m,wide=wide,scale=abs(m)),c.tolist()
J={'Eri':('Eri','eridanus','Eri',640,780,True),'Ara':('Ara','arah','Ara',1540,1680,False),'CrA':('CrA','corona-australis-hevelius','CrA',1540,1680,False),'Cet':('Cet','cetus','Cet',780,930,True)}
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor as X
    with X(4) as x: f={k:x.submit(hard,*a) for k,a in J.items()}; pickle.dump({k:v.result() for k,v in f.items()},open('hard.pkl','wb'))
