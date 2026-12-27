"""Takes the engravings out of the photos and lays them on the sky: the pictures and where.json in site/data/figures/. See README.md."""
import pickle,sys,hard
from eng import *
O='out/'; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; os.makedirs(O,exist_ok=True)
L=json.load(open(HERE+'links.json'))
def fit():
    sol={q[0]:(q[4],q[5],plane) for q in pickle.load(open('solved.pkl','rb')) if len(q)>4}
    for k,(s,c) in pickle.load(open('hard.pkl','rb')).items():
        if k!='Hya': sol[k]=(s,c,hard.st if s['wide'] else plane)
    kk,c,A=pickle.load(open('hya.pkl','rb')); sol['Hya']=(dict(k=kk,A=A['equal area'],deg=3),c,eqa)
    if os.path.exists('refined.pkl'):
        for k,(s,c,F) in pickle.load(open('refined.pkl','rb')).items(): sol[k]=(s,c,{'plane':plane,'st':hard.st,'eqa':eqa}[F])
    return sol
T=json.load(open(HERE+'tune.json'))
def read(n,N): i=cv2.imread(f'full/{n}.jpg'); f=N/max(i.shape[:2]); return cv2.resize(i,None,fx=f,fy=f,interpolation=cv2.INTER_AREA).astype(np.float32)/255
def one(a):
    k,(s,c,F)=a; c=np.array(c); t=T.get(k,{}); hv=L[k][0]; N=3000; h=read(hv+'-hevelius',N)
    p=read({'leo':'leoh','ara':'arah','corona-australis':'corona-australis-ann'}.get(hv,hv),N)
    if p.shape!=h.shape: p=cv2.resize(p,h.shape[1::-1])
    if k=='CrA': bg=cv2.medianBlur((h*255).astype(np.uint8),5).astype(np.float32)/255; w=soft((p.min(2)>.55)&(p.min(2)>h.min(2)+.15),2)>.05; p[w]=np.median(p[~w],0)*1.0
    d=((h-p)/np.maximum(1-p,.18)); d=np.sort(d,2)[...,1]; pm=p.max(2); star=((pm-soft(pm,9))>.16)|(pm>.8); d=np.clip(d,0,1)
    d=cv2.inpaint((d*255).astype(np.uint8),cv2.dilate(star.astype(np.uint8),np.ones((3,3),np.uint8)),3,cv2.INPAINT_TELEA).astype(np.float32)/255; d=np.maximum(0,d-.035)
    m=(soft(d,8)>t.get('low',.03)).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(m); keep=st[:,4]>t.get('part',.10)*st[1:,4].max(); keep[0]=False; area=keep[l]
    for x0,y0,x1,y1 in t.get('cut',[]): area[int(y0*N/1000):int(y1*N/1000),int(x0*N/1000):int(x1*N/1000)]=False
    if 'poly' in t: pg=np.zeros(area.shape,np.uint8); cv2.fillPoly(pg,[np.int32(np.array(t['poly'])*N/1000)],1); area&=pg>0
    hh,ww=area.shape; edge=np.minimum(np.minimum(np.arange(ww),np.arange(ww)[::-1])[None],np.minimum(np.arange(hh),np.arange(hh)[::-1])[:,None])/(.045*N); mask=np.clip(soft(area,5)*1.7,0,1)*np.clip(edge,0,1)**1.3; d*=mask      # what runs off the photo fades out
    return d.astype(np.float16),mask.astype(np.float16),area
def topic(a,N,shape):
    s,c,F=a; c=np.array(c)
    def go(v): X,dd=F(v,c); q=terms(X,s['deg'])@s['A']*N/1000; li=(s['A'][0]+X[:,:1]*s['A'][2]+X[:,1:]*s['A'][1])*N/1000; q[(dd<.02)|(np.abs(li-np.array(shape[::-1])/2)>.62*N).any(1)]=-1e5; return q
    return go
def lay(a):
    # one figure from one or more pictures, on the plane that touches the sky at its middle; `side` keeps one half of a long one
    k,src,side=a; N=3000; got=[(one((n,sol_[n])),sol_[n]) for n in src]; ph=np.arange(0,2*np.pi,np.pi/90); nets=[]
    for (d,mask,area),so in got:
        c=np.array(so[1]); e,u=frame(c); G=np.concatenate([np.cos(R)*c+np.sin(R)*(np.cos(ph)[:,None]*e+np.sin(ph)[:,None]*u) for R in np.arange(.002,1.25,.006)]); q=topic(so,N,area.shape)(G); ok=(q[:,0]>=0)&(q[:,1]>=0)&(q[:,0]<area.shape[1])&(q[:,1]<area.shape[0]); hit=np.zeros(len(G),bool); hit[ok]=area[q[ok,1].astype(int),q[ok,0].astype(int)]; nets.append(G[hit])
    if k=='Oph': nets[1]=nets[1][nets[1][:,2]>np.sin(10*r)]      # of the snake's own picture, its head
    G=np.concatenate(nets); ra=np.degrees(np.arctan2(G[:,1],G[:,0]))%360
    if side: G=G[(ra<side[1]+3)&(ra>side[0]-3)]
    cc=G.mean(0); cc/=np.linalg.norm(cc)
    for _ in range(4): X,_d=plane(G,cc); mid=(X.min(0)+X.max(0))/2; ee,uu=frame(cc); cc=cc-mid[0]*ee-mid[1]*uu; cc/=np.linalg.norm(cc)
    X,_d=plane(G,cc); z=np.ptp(X,0).max()*1.14; x0,y0=(X.min(0)+X.max(0)-z)/2; S0=1024; ee,uu=frame(cc)
    gu,gv=np.meshgrid((np.arange(S0)+.5)/S0,(np.arange(S0)+.5)/S0); D=cc-(x0+gu.ravel()*z)[:,None]*ee-(y0+gv.ravel()*z)[:,None]*uu; D/=np.linalg.norm(D,axis=1)[:,None]; V0=F0=None; steps=[]
    for n,((d,mask,area),so) in enumerate(got):
        q=topic(so,N,area.shape)(D).astype(np.float32).reshape(S0,S0,2); step=float(np.median(np.hypot(*(q[:,1:]-q[:,:-1]).transpose(2,0,1)))); steps.append(round(step,2)); rm=lambda i:cv2.remap(i.astype(np.float32),q[...,0],q[...,1],cv2.INTER_LINEAR,borderValue=0)
        d=d.astype(np.float32); v=rm(cv2.GaussianBlur(d,(0,0),step*.42) if step>1.2 else d); f=rm(mask); v/=np.percentile(v[v>.05],96)
        if n==0: V0,F0=v,f; inside=rm(np.clip(np.minimum(np.minimum(np.arange(area.shape[1]),np.arange(area.shape[1])[::-1])[None],np.minimum(np.arange(area.shape[0]),np.arange(area.shape[0])[::-1])[:,None])/(.045*N),0,1)**1.3)
        else: dec=np.degrees(np.arcsin(D[:,2])).reshape(S0,S0); g=(1-inside)*np.clip((dec-9)/1.5,0,1); V0=V0+v*g; F0=np.maximum(F0,f*g)
    if side: a=np.degrees(np.arctan2(D[:,1],D[:,0])).reshape(S0,S0)%360; g=np.clip((a-side[0]+1.5)/3 if side[0] else 1,0,1)*np.clip((side[1]+1.5-a)/3 if side[1]<360 else 1,0,1); V0=V0*g; F0=F0*g
    np.save(O+k+'.npy',np.stack([np.clip(V0,0,1.2),F0]).astype(np.float16)); f3=lambda U,V_:cc-(x0+U*z)*ee-(y0+V_*z)*uu; o=f3(0,0); return k,[round(float(t_),5) for t_ in [*(f3(1,0)-o),*(f3(0,1)-o),*o]],steps,round(z,2)
def tone(k):
    v,fig=np.load(O+k+'.npy').astype(np.float32); base=soft(v,9); amt=T.get(k,{}).get('gain',1); line=np.clip((v-base*.72)*1.9*amt,0,1)*np.clip(1.2-base*.8,0,1)
    return np.clip(line*.95+base*.16+fig*.05,0,1), np.clip(line**1.1*.95+.22*soft(line,2.5)+.42*soft(line,12)+.35*soft(line,34)+base*.06+fig*.04,0,1)
sol_=fit()
if __name__=='__main__':
    ks=sorted({k for k in sol_ if k not in ('Ser1','Ser2','Hya','Car')}|{'Hya1','Hya2'}); F=SITE+'figures/'; W=json.load(open(F+'where.json'))
    with ProcessPoolExecutor(4) as x:
        for k,w,s,z in x.map(lay,[(k,['Hya'] if k[:3]=='Hya' else ['Oph','Ser1'] if k=='Oph' else [k],{'Hya1':[0,170],'Hya2':[170,360]}.get(k)) for k in ks]):
            W[k]=w
            for look,v in zip(('glass','glow'),tone(k)): cv2.imwrite(F+f'{k}-{look}.webp',(v*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78])
    W.pop('Hya',None); json.dump(W,open(F+'where.json','w'),separators=(',',':'))
