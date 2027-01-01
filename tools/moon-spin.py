"""Where the poles of the moons and Ceres point and how they turn, for site/closeup.js: fitted to what JPL Horizons (https://ssd.jpl.nasa.gov/api/horizons.api)
says of the side that faces the Earth, 2027 to 2041. Prints, for each, right ascension and declination of the pole, the turn at noon on January 1, 2000 and per day,
and by how much that is off at most: two degrees or less, but for Mimas, which swings by 5.
  python3 tools/moon-spin.py      needs numpy"""
import concurrent.futures as C, json, re, time, urllib.parse as P, urllib.request as U
B={'Io':501,'Europa':502,'Ganymede':503,'Callisto':504,'Mimas':601,'Enceladus':602,'Tethys':603,'Dione':604,'Rhea':605,'Titan':606,'Iapetus':608,'Triton':801,'Charon':901,'Ceres':'1;'}
def get(n,a,b,s):
    q=dict(format='text',COMMAND=f"'{B[n]}'",OBJ_DATA="'YES'",MAKE_EPHEM="'YES'",EPHEM_TYPE="'OBSERVER'",CENTER="'500@399'",START_TIME=f"'{a}'",STOP_TIME=f"'{b}'",STEP_SIZE=f"'{s}'",QUANTITIES="'1,14,15,17,20,21'",ANG_FORMAT="'DEG'",CSV_FORMAT="'YES'",EXTRA_PREC="'YES'")
    for k in range(3):
        try: return U.urlopen('https://ssd.jpl.nasa.gov/api/horizons.api?'+P.urlencode(q),timeout=40).read().decode()
        except Exception as e: err=str(e); time.sleep(2)
    return 'ERR '+err
def run(n): return n,get(n,'2027-01-01','2027-01-21','6h'),get(n,'2027-01-01','2041-01-01','60d')
with C.ThreadPoolExecutor(2) as e: R={n:(a,b) for n,a,b in e.map(run,B)}
import numpy as np
from datetime import datetime, timezone
J=datetime(2000,1,1,12,tzinfo=timezone.utc); r=np.radians; out={}
def rows(s):
    east='East-longitude positive' in re.search(r'Target pole/equ.*',s)[0]; o=[]
    for l in s[s.index('$$SOE')+5:s.index('$$EOE')].strip().split('\n'):
        f=[x.strip() for x in l.split(',')]; t=(datetime.strptime(f[0],'%Y-%b-%d %H:%M').replace(tzinfo=timezone.utc)-J).total_seconds()/86400; v=[float(x) for x in f[3:] if x]; o.append([t]+v)
    return np.array(o),east
def basis(a):  # from our side: T toward the viewer, north pole from latitude and position angle, then the turn
    ra,de,lon,lat,pa,lt=r(a[:,1]),r(a[:,2]),r(a[:,3]),r(a[:,4]),r(a[:,7]),a[:,11]/1440 if a.shape[1]>11 else 0
    d=np.stack([np.cos(de)*np.cos(ra),np.cos(de)*np.sin(ra),np.sin(de)],1); T=-d; U=np.stack([-np.sin(de)*np.cos(ra),-np.sin(de)*np.sin(ra),np.cos(de)],1); E=np.stack([-np.sin(ra),np.cos(ra),0*ra],1)
    N=np.sin(lat)[:,None]*T+np.cos(lat)[:,None]*(np.cos(pa)[:,None]*U+np.sin(pa)[:,None]*E); return T,N,lon,lat
for n,(a,b) in R.items():
    A,e=rows(a); B,_=rows(b); s=1 if e else -1; TA,NA,lo,_=basis(A); TB,NB,lb,_=basis(B); N=NB.mean(0); N/=np.linalg.norm(N); sp=np.degrees(np.arccos(np.clip(NB@N,-1,1))).max()
    def turn(T,lon,t,lt):
        q=np.cross([0,0,1],N); q/=np.linalg.norm(q); m=np.cross(N,q); return np.degrees(np.arctan2(T@m,T@q))-np.degrees(s*lon), t-lt/1440
    WA,ta=turn(TA,lo,A[:,0],A[:,-1]); WB,tb=turn(TB,lb,B[:,0],B[:,-1]); wa=np.unwrap(r(WA)); k=np.polyfit(ta,np.degrees(wa),1)[0]
    w0=WA[0]; t0=ta[0]; rate=k+(1440 if n=='Ceres' else 0)
    for hi in (200,700,2000,6000):           # longer and longer stretches, so that no turn is miscounted
        m=tb-t0<hi; res=(WB[m]-w0-rate*(tb[m]-t0)+180)%360-180
        if m.sum()>2: p=np.polyfit(tb[m]-t0,res,1); rate+=p[0]; w0+=p[1]
    res=(WB-w0-rate*(tb-t0)+180)%360-180; W=(w0-rate*t0)%360; ra,de=np.degrees(np.arctan2(N[1],N[0]))%360,np.degrees(np.arcsin(N[2]))
    rad=re.search(r'(?:Mean )?[Rr]adius[^=]*=\s*([\d.]+)',a); rad2=re.search(r'Target radii\s*:\s*([^{]+)',a)[1].strip(); print(f'{n:10s} ra {ra:.3f} dec {de:.3f} W {W:.3f} rate {rate:.7f} period {360/rate:.5f} d | pole wanders {sp:.2f} | turn off by at most {abs(res).max():.2f} | {"E" if e else "W"} | radii {rad2}'); out[n]=[round(ra,3),round(de,3),round(W,3),round(rate,7)]
print(json.dumps(out))
