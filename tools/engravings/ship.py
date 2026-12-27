"""The ship Argo (Carina, Puppis and Vela), from the page of Hevelius's atlas itself, since NOIRLab's photo cuts it off. See README.md.
The page shows the sky from outside, so it comes out turned over. python3 ship.py <the page, 2,000 pixels wide>"""
import cv2,json,sys,numpy as np
from eng import *
im = cv2.imread(sys.argv[1])
Q=np.array([(107,843),(157,741),(97,757),(153,796),(302,847),(374,863),(483,846),(66,960),(386,943),(377,913),(425,1025),(291,1124),(365,1122),(388,1200),(345,1317),(282,1354),(301,1405),(417,401),(583,604),(508,678),(500,753),(553,764),(776,928),(807,884),(745,1047),(708,904),(878,656),(889,703),(838,527),(866,519),(813,62),(965,139),(1103,806),(1170,710),(935,1002),(1106,1046),(1140,1075),(974,1132),(1138,1205),(1278,1132),(1261,1034),(1299,1070),(1371,999),(1380,697),(1497,835),(1538,857),(1537,1101),(1531,1207),(1402,1234),(1316,1345),(1472,1340),(1804,1249),(1893,1208),(1878,1141),(1815,1136),(1849,946),(1760,1389),(1768,1462),(1497,1437),(762,1367),(769,1269),(598,1212),(665,1472),(977,1425),(1227,1396),(1301,1300),(1288,118),(1614,243),(1592,345)],float)
# where the page's own grid (around the south pole of the ecliptic, longitudes of 1690) puts each real star
ob=23.4393*r; i=np.nonzero(ST[:,2]<4.6)[0]; v=V[i]; y=v[:,1]*np.cos(ob)+v[:,2]*np.sin(ob); z=-v[:,1]*np.sin(ob)+v[:,2]*np.cos(ob); lam=np.degrees(np.arctan2(y,v[:,0]))-4.33; be=np.degrees(np.arcsin(z)); R_=23.2*(90+be); g=np.c_[1005-R_*np.sin((150-lam)*r),1573-R_*np.cos((150-lam)*r)]
ok=(be<-20)&(g[:,0]>-60)&(g[:,0]<2060)&(g[:,1]>0)&(g[:,1]<1600); i,g=i[ok],g[ok]; c=way(120.,-45.); X=plane(V[i],c)[0]; p=g; mag=ST[i,2]
for tol,dg in ((45,1),(38,2),(32,2),(28,3),(26,3)):
    D=np.hypot(*(p[:,None]-Q[None]).transpose(2,0,1)); D=D+np.maximum(0,mag[:,None]-3)*3; j=D.argmin(1); good=(D[np.arange(len(p)),j]<tol)&(D.argmin(0)[j]==np.arange(len(p))); gg=np.linalg.lstsq(terms(g[good]/1000,dg),Q[j[good]],rcond=None)[0]; p=terms(g/1000,dg)@gg
d=np.hypot(*(p[good]-Q[j[good]]).T); print('matched',good.sum(),'of',len(Q),'printed stars; median miss px',round(float(np.median(d)),1),'of 23 px a degree')
F=np.linalg.lstsq(terms(X[good],3),Q[j[good]],rcond=None)[0]; e=np.hypot(*(terms(X[good],3)@F-Q[j[good]]).T); print('fit',round(float(np.median(e)),1),round(float(np.percentile(e,90)),1))
O_=[(512,132),(560,150),(785,325),(778,192),(850,190),(872,200),(1018,425),(1180,665),(1282,792),(1268,806),(1238,790),(1330,885),(1388,960),(1396,1050),(1352,1072),(1475,1186),(1445,1216),(1400,1190),(1384,1292),(1362,1290),(1330,1262),(1290,1262),(1235,1315),(1198,1388),(1165,1440),(1160,1475),(900,1530),(500,1525),(350,1490),(480,1440),(560,1430),(510,1350),(488,1230),(512,1100),(560,960),(575,862),(520,865),(488,832),(452,780),(441,690),(446,655),(520,640),(495,592),(440,565),(388,592),(370,520),(335,527),(270,425),(290,403),(350,400),(390,376),(470,398),(498,480),(500,545),(540,500),(620,481),(692,518),(708,582),(660,608),(628,602),(620,700),(668,728),(672,792),(690,815),(730,808),(832,840),(822,800),(796,545),(768,420),(762,388),(700,388),(642,332),(636,264),(590,262),(530,192)]
q=2; gm=cv2.resize(im.min(2),None,fx=q,fy=q,interpolation=cv2.INTER_CUBIC).astype(np.float32); paper=soft(cv2.dilate(gm,np.ones((61,61))),25); a=np.clip((1-gm/paper-.13)*1.55,0,1); m=np.zeros(a.shape,np.uint8); cv2.fillPoly(m,[np.int32(np.array(O_)*q)],1)

h,w=a.shape; yy,xx=np.mgrid[0:h,0:w].astype(np.float32)/q
# the scale around the pole: carry the lines across it from outside to inside
cx,cy=1005.,1573.; rr=np.hypot(xx-cx,yy-cy); th=np.arctan2(yy-cy,xx-cx); r1,r2=935.,968.; band=(rr>r1)&(rr<r2); s=(rr-r1)/(r2-r1); smp=lambda R:cv2.remap(a,((cx+R*np.cos(th))*q).astype(np.float32),((cy+R*np.sin(th))*q).astype(np.float32),cv2.INTER_LINEAR)
mir1,mir2=smp(2*r1-rr),smp(2*r2-rr); e1,e2=smp(np.full_like(rr,r1-1)),smp(np.full_like(rr,r2+1)); k=np.clip(s,0,1); near=np.maximum(mir1*(s<.5),mir2*(s>=.5)); fill=(e1*(1-k)+e2*k)*.55+near*.45; b=np.where(band,fill,a).astype(np.float32)
bad=np.zeros(a.shape,np.uint8); G=lambda A,B,wd:cv2.line(bad,tuple(int(x*q) for x in A),tuple(int(x*q) for x in B),1,int(wd*q))
for A,B in (((993.1,1562.6),(81.9,18.9)),((1006.4,1558),(1000.1,20)),((1020,1564.4),(1908.5,19.1)),((986.4,1575.6),(15.9,1023.4)),((1024,1576),(1994,1005))): G(A,B,5.5)      # where the chart lines are, measured
lines=bad.copy(); bad[:]=0
an=np.linspace(0,2*np.pi,72,endpoint=False)
for x,y in Q:
    R=11
    for t in np.arange(8,30,1.):
        px=np.clip(((x+t*np.cos(an))*q).astype(int),0,w-1); py=np.clip(((y+t*np.sin(an))*q).astype(int),0,h-1)
        if np.mean(a[py,px])>.33: R=t
        elif t>R+3: break
    cv2.circle(bad,(int(x*q),int(y*q)),int((min(R,25)+1.5)*q),1,-1)
for x,y,R in ((508,615,9),(536,690,11),(638,737,11),(748,897,11),(693,932,11),(1000,842,11),(1046,899,10),(1040,922,8),(1125,892,12),(1379,1180,12),(1330,1117,13),(976,857,13),(997,842,13),(1137,1457,13),(1288,1203,12),(1230,1183,12),(508,1355,10),(1015,650,14),(545,775,20),(1222,1335,12)): cv2.circle(bad,(int(x*q),int(y*q)),int((R+2)*q),1,-1)
b=cv2.inpaint((b*255).astype(np.uint8),lines&(1-bad),4,cv2.INPAINT_TELEA).astype(np.float32)/255
# a printed star leaves an even tone like that around it
K=(1-bad).astype(np.float32); even=soft(b*K,5*q)/np.maximum(soft(K,5*q),.02); near=soft(b*K,1.2*q)/np.maximum(soft(K,1.2*q),.02); dist=cv2.distanceTransform(bad,cv2.DIST_L2,5); t_=np.clip(dist/(3.5*q),0,1); b=np.where(bad>0,near*(1-t_)+even*t_,b)
m=np.zeros(a.shape,np.uint8); cv2.fillPoly(m,[np.int32(np.array(O_)*q)],1)
cv2.fillPoly(m,[np.int32(np.array([(1258,812),(1330,885),(1290,895),(1262,868),(1240,835)])*q)],0); cv2.fillPoly(m,[np.int32(np.array([(1392,1075),(1500,1160),(1500,1230),(1440,1225),(1385,1150)])*q)],0); cv2.fillPoly(m,[np.int32(np.array([(1258,1240),(1330,1255),(1240,1320),(1210,1395),(1160,1480),(1110,1500),(1105,1435),(1165,1430)])*q)],0)      # the cloud of the oak behind
for x_,y_,R_ in ((1322,1272,30),(1300,1262,22),(1408,1182,30),(1425,1215,26),(1455,1200,26)): cv2.circle(m,(x_*q,y_*q),R_*q,0,-1)      # tips of the oak and of the flying fish
fade=np.clip((1522-yy)/70,0,1)*np.clip((xx-340)/90,0,1)*np.clip((1500-xx)/45,0,1); M=np.clip(soft(m,2)*1.3-.15,0,1)*np.where(yy>1440,fade,np.clip((1500-xx)/45,0,1)); 
n,l,st,_=cv2.connectedComponentsWithStats((b>.25).astype(np.uint8)); small=st[:,4]<26; b=np.where(small[l]&(b>.25),0,b)   # specks of paper
line=(b*M).astype(np.float32); g=np.linspace(-.9,.9,900); gx,gy=np.meshgrid(g,g); T=np.c_[gx.ravel(),gy.ravel()]; p=terms(T,3)@F*q; near=(np.abs(T)<.75).all(1); ok=near&(p[:,0]>0)&(p[:,1]>0)&(p[:,0]<w-1)&(p[:,1]<h-1); hit=np.zeros(len(T),bool); hit[ok]=m[p[ok,1].astype(int),p[ok,0].astype(int)]>0; T=T[hit]; e,u=frame(c)
cc=(c-T[:,:1].mean()*e-T[:,1:].mean()*u); cc/=np.linalg.norm(cc); D=c-T[:,:1]*e-T[:,1:]*u; D/=np.linalg.norm(D,axis=1)[:,None]
for _ in range(4): Y,_d=plane(D,cc); mid=(Y.min(0)+Y.max(0))/2; ee,uu=frame(cc); cc=cc-mid[0]*ee-mid[1]*uu; cc/=np.linalg.norm(cc)
Y,_d=plane(D,cc); z=np.ptp(Y,0).max()*1.12; o=(Y.min(0)+Y.max(0)-z)/2; ee,uu=frame(cc); S0=1024; U,W_=np.meshgrid((np.arange(S0)+.5)/S0,(np.arange(S0)+.5)/S0); d=cc-(o[0]+U.ravel()*z)[:,None]*ee-(o[1]+W_.ravel()*z)[:,None]*uu; d/=np.linalg.norm(d,axis=1)[:,None]; pp=(terms(plane(d,c)[0],3)@F*q).reshape(S0,S0,2).astype(np.float32); step=float(np.median(np.hypot(*(pp[:,1:]-pp[:,:-1]).transpose(2,0,1)))); v=cv2.remap(cv2.GaussianBlur(line,(0,0),step*.38),pp[...,0],pp[...,1],cv2.INTER_LINEAR); base=soft(v,8); v=np.clip((v-base*.80)*1.9+base*.10,0,1)*np.clip(1.1-base*.55,.35,1)
gl=np.clip(v**.95*.95+.2*soft(v,2.5)+.32*soft(v,12)+.26*soft(v,34),0,1); gs=np.clip(v*.95,0,1); f3=lambda A,B:cc-(o[0]+A*z)*ee-(o[1]+B*z)*uu; O=f3(0,0); P_=SITE+'figures/'; wh=json.load(open(P_+'where.json')); wh['Car']=[round(float(x),5) for x in [*(f3(1,0)-O),*(f3(0,1)-O),*O]]; json.dump(wh,open(P_+'where.json','w'),separators=(',',':'))
for L,i in (('glow',gl),('glass',gs)): cv2.imwrite(P_+f'Car-{L}.webp',(i*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
