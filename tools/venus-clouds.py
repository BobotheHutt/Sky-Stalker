"""Venus's clouds all the way around, for site/closeup.js: one map from pictures in ultraviolet by Japan's Akatsuki, taken over five days while the clouds went around once.
  python3 tools/venus-clouds.py <folder for the downloads>      needs numpy, scipy and opencv-python-headless
Pictures and the place of each of their points on Venus: Murakami and others, 10.17597/isas.darts/vco-00003 and vco-00004, from NASA's copy,
https://pds-atmospheres.nmsu.edu/PDS/data/vcouvi_1001/ and vcouvi_2001/. Orbit 15, May 13 to 18, 2016, when it was closest.
Each picture is laid out as a map, its light evened out, and moved along by how far the clouds had gone: 78 degrees a day against the Sun, measured by comparing
neighbors. Every part is then from the picture that saw it best. The colors are ours, close to those of Mariner 10's photo PIA23791."""
import csv, os, sys, urllib.request
from datetime import datetime
from multiprocessing import Pool
import cv2
import numpy as np
from scipy.interpolate import LinearNDInterpolator
DIR, FROM = sys.argv[1], 'https://pds-atmospheres.nmsu.edu/PDS/data/'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/data/planets/venus-clouds'); W, H, RATE = 1440, 720, 78
def get(path):
    f = os.path.join(DIR, os.path.basename(path)) if path.endswith('.fit') else os.path.join(DIR, path.replace('/', '-'))
    if not os.path.exists(f): d = urllib.request.urlopen(FROM + path, timeout=120).read(); open(f, 'wb').write(d)
    return f
def pictures():
    rows = lambda v: [[x.strip().strip('"').strip() for x in r] for r in csv.reader(open(get(f'vcouvi_{v}/index/index.tab')))]; image = {r[0]: r[4] for r in rows(1001)}; out = []
    for r in rows(2001):
        o = dict(t=datetime.fromisoformat(r[1]), geo=r[4], img=image.get(r[0]), d=float(r[15]), sl=float(r[17])); side = abs((o['sl'] - float(r[19]) + 180) % 360 - 180)
        if r[9] == 'VENUS' and '_365_' in r[4] and o['img'] and 1.6 < o['d'] < 12 and abs(float(r[21]) - 512) < 420 and abs(float(r[22]) - 512) < 420 and side < 75 and datetime(2016, 5, 13, 13) < o['t'] < datetime(2016, 5, 18, 18): out.append(o)
    return sorted(out, key=lambda o: o['t'])
def fits(f):      # the pictures in a FITS file, by name
    b=open(f,'rb').read(); o=0; out=[]
    while o<len(b):
        h={}
        while True:
            blk=b[o:o+2880]; o+=2880
            for k in range(0,2880,80):
                c=blk[k:k+80].decode('latin1')
                if '=' in c[:10]: h[c[:8].strip()]=c[10:].split('/')[0].strip().strip("' ")
            if any(blk[k:k+8]==b'END     ' for k in range(0,2880,80)): break
        d=int(h.get('NAXIS',0)); n=1
        for a in range(d): n*=int(h[f'NAXIS{a+1}'])
        if d==0: continue
        bp=int(h['BITPIX']); s=n*abs(bp)//8
        if d>=2: out.append((h.get('EXTNAME','main'),np.frombuffer(b[o:o+s],{-32:'>f4',16:'>i2',-64:'>f8',8:'u1',32:'>i4'}[bp]).reshape(-1,int(h['NAXIS1'])).astype(np.float32)[:1024]))
        o+=-(-s//2880)*2880
    return out
def one(o):                                     # a picture laid out by latitude and by distance from the middle of the day, its light evened out
    I=fits(get('vcouvi_1001/'+o['img'].replace('.lbl','.fit')))[0][1]; g=dict(fits(get('vcouvi_2001/'+o['geo'].replace('.lbl','.fit')))); la,lo,inc,em=(g[k] for k in ('Latitude','Longitude','Incidence angle','Emission angle'))
    ok=np.isfinite(la)&(abs(la)<=90)&(inc<84)&(inc>=0)&(em<80)&(em>=0)&np.isfinite(I); mu0,mu=np.cos(np.radians(inc)),np.cos(np.radians(em)); a=.35; f=a*2*mu0/(mu0+mu)+(1-a)*mu0; v=np.where(ok,I/np.maximum(f,.05),0)
    x=((lo-o['sl']+180)%360)/360*W; y=(90-la)/180*H; m=ok
    # turn the picture's grid into the map's: where in the picture is each spot of the map
    step=max(1,int(np.sqrt(m.sum()/60000))); yy,xx=np.mgrid[0:1024:1,0:1024:1]; s=m&(yy%step==0)&(xx%step==0); P=np.stack([x[s],y[s]],1); gx,gy=np.meshgrid(np.arange(W)+.5,np.arange(H)+.5)
    L=LinearNDInterpolator(P,np.stack([xx[s],yy[s]],1).astype(np.float32),fill_value=-1); q=L(gx,gy).astype(np.float32)
    smap=lambda z:cv2.remap(z.astype(np.float32),q[...,0],q[...,1],cv2.INTER_CUBIC,borderValue=0); mm=cv2.erode(m.astype(np.uint8),np.ones((5,5))); M=(cv2.remap(mm,q[...,0],q[...,1],cv2.INTER_NEAREST)>0)&(q[...,0]>=0); return smap(v)*M,M,np.clip(smap(mu0),0,1)*np.clip(smap(mu),0,1)*M

def main():
    S=pictures(); print(len(S),'pictures')
    with Pool(4) as p: D=p.map(one,S)
    t=[(o['t']-S[0]['t']).total_seconds()/86400 for o in S]; X=[]; wrap=lambda a,s:cv2.GaussianBlur(np.tile(a,(1,3)),(0,0),s)[:,W:2*W]; rows=np.arange(H); lat=90-(rows+.5)/H*180; M0=((lat<71)&(lat>-66))[:,None]      # nearer the poles the light is too low
    for (v,M,w),o,at in zip(D,S,t):
        M=M&M0; mid=np.zeros((H,W),bool); mid[200:520]=True; v=v/np.median(v[M&mid]); s=int(round(RATE*at*W/360)); d=cv2.distanceTransform(cv2.erode(M.astype(np.uint8),np.ones((13,13))),cv2.DIST_L2,5); X.append([np.roll(a,s,1) for a in (v,w,d)]+[o['d']])
    Z=np.full((H,len(X)),np.nan)                 # the tone of each band of latitude in each picture, and in all
    for i,(v,w,d,_) in enumerate(X): g=d>4; n=g.sum(1); Z[:,i]=np.where(n>30,(v*g).sum(1)/np.maximum(n,1),np.nan)
    ok=np.isfinite(Z).any(1); mean=np.zeros(H); mean[ok]=np.nanmedian(Z[ok],1); mean[lat<-58]=mean[np.argmin(abs(lat+58))]; mean[lat>66]=mean[np.argmin(abs(lat-66))]; ok|=abs(lat)>58; mean=cv2.blur(np.interp(rows,rows[ok],mean[ok])[:,None].astype(np.float32),(1,9))[:,0]
    score=np.array([np.where(d>6,w**1.5*np.clip(d/60,0,1)*min(1.3,(size/3)**.5),0) for v,w,d,size in X]); win=score.argmax(0); none=score.max(0)<=0; num,den=[0]*7,[0]*7
    for i,(v,w,d,_) in enumerate(X):             # fine detail is joined sharply and broad tones softly
        Z[lat<-58,i]=Z[np.argmin(abs(lat+58)),i]; z=cv2.blur(np.where(np.isfinite(Z[:,i]),Z[:,i],mean)[:,None].astype(np.float32),(1,15))[:,0]; k=(d>3).astype(np.float32); u=np.where(k>0,v/z[:,None],0).astype(np.float32); G=np.where(k>0,u,wrap(u*k,25)/np.maximum(wrap(k,25),1e-3)).astype(np.float32); own=((win==i)&~none).astype(np.float32)
        for n in range(7): B=wrap(G,2.0*2**n) if n<6 else 0; a=wrap(own,min(40,3*2**n))*k; num[n]=num[n]+(G-B)*a; den[n]=den[n]+a; G=B
    out=sum(a/np.maximum(b,1e-3) for a,b in zip(num,den)); far=np.maximum(wrap(cv2.dilate(none.astype(np.float32),np.ones((9,9))),7),none); soft=wrap(np.where(none,1,out).astype(np.float32),30); out=(out*(1-far)+soft*far)*mean[:,None]      # what was not seen well, around the poles, is left plain
    lo,hi=np.percentile(out[~none],[.4,99.6]); x=((out-lo)/(hi-lo)).clip(0,1); x=cv2.resize(x.astype(np.float32),(2048,1024),interpolation=cv2.INTER_CUBIC).clip(0,1); stops=np.array([(150,104,70),(196,152,112),(224,196,164),(240,228,210),(250,248,244)],np.float32); i=np.stack([np.interp(x,np.linspace(0,1,5),stops[:,k]) for k in (2,1,0)],2); cv2.imwrite(OUT+'.webp',(i+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
if __name__=='__main__': main()
