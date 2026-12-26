# Las quince ciudades calcadas de la realidad: calles, plantas y alturas de los edificios, árboles, tranvías y agua de OpenStreetMap (© sus colaboradores, ODbL) y relieve de los Terrain Tiles (SRTM, EU-DEM, NED y otros), girados para que la meta quede en el origen mirando a +x.
# Desde la raíz: python3 -I tools/recursos/ciudades.py <carpeta de trabajo> <ciudad…>  -> src/assets/ciudad/r_<ciudad>.json y su circuito en engine/data/tracks/urbanos.json
import sys,os,fcntl,math,json,base64,subprocess,tempfile; sys.path.insert(0,os.path.dirname(os.path.abspath(sys.argv[0])) if sys.argv[0].endswith('ciudades.py') else 'tools/recursos')
import numpy as np; from PIL import Image; from plano import *; import ciudades_datos as K
out=sys.argv[1]; r1=lambda v:round(v*10)/10; flat=lambda P:[round(v*10) for p in P for v in p]
def area(P): return sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)))/2
def inside(p,P):
    c=False
    for i in range(len(P)):
        a,b=P[i-1],P[i]
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c
def relieve(M,x0,z0,x1,z1,paso):
    """Altura del terreno en una rejilla (m al este y al sur); las casas que el satélite confunde con el suelo se quitan quedándose con lo más bajo de alrededor."""
    Z=15; T={}
    def tile(i,j):
        f=f'{out}/dem/{Z}_{i}_{j}.png'
        if (i,j) not in T:
            os.makedirs(out+'/dem',exist_ok=True)
            if not os.path.exists(f): subprocess.run(['curl','-sSf','-m','40','--retry','3','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{i}/{j}.png'],check=True)
            a=np.asarray(Image.open(f).convert('RGB')).astype(float); T[i,j]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
        return T[i,j]
    nx=int((x1-x0)/15)+1; nz=int((z1-z0)/15)+1; A=np.zeros((nz,nx)); S=2**Z
    for b in range(nz):
        for a in range(nx):
            la,lo=M.ll(x0+a*15,z0+b*15); u=(lo+180)/360*S; v=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*S; t=tile(int(u),int(v)); A[b,a]=t[min(255,int((v%1)*256)),min(255,int((u%1)*256))]
    A=np.maximum(A,1) # el fondo del mar no cuenta
    def roll(A,r,f):
        P=np.pad(A,r,mode='edge'); O=None
        for i in range(-r,r+1):
            for j in range(-r,r+1):
                if i*i+j*j<=r*r+.5: q=P[r+i:r+i+A.shape[0],r+j:r+j+A.shape[1]]; O=q.copy() if O is None else f(O,q)
        return O
    A=roll(roll(A,3,np.minimum),2,np.maximum); g=np.exp(-.5*(np.arange(-8,9)/3.4)**2); g/=g.sum(); P=np.pad(A,8,mode='edge'); P=np.apply_along_axis(lambda r:np.convolve(r,g,'valid'),1,P); P=np.apply_along_axis(lambda r:np.convolve(r,g,'valid'),0,P)
    def h(x,z):
        a=max(0,min(nx-1.001,(x-x0)/15)); b=max(0,min(nz-1.001,(z-z0)/15)); i,j=int(a),int(b); f,e=a-i,b-j; return (P[j,i]*(1-f)+P[j,i+1]*f)*(1-e)+(P[j+1,i]*(1-f)+P[j+1,i+1]*f)*e
    return h
def axis(C):
    o=[];n=len(C)
    for i in range(n):
        a,b,c=C[i-1],C[i],C[(i+1)%n]; ux,uz,vx,vz=a[0]-b[0],a[1]-b[1],c[0]-b[0],c[1]-b[1]; lu=math.hypot(ux,uz);lv=math.hypot(vx,vz);ux/=lu;uz/=lu;vx/=lv;vz/=lv
        an=math.acos(max(-1,min(1,ux*vx+uz*vz))); t=min(b[2]/math.tan(an/2),lu*.48,lv*.48); r=t*math.tan(an/2); mx,mz=ux+vx,uz+vz; ml=math.hypot(mx,mz) or 1; d=r/math.sin(an/2); cx,cz=b[0]+mx/ml*d,b[1]+mz/ml*d
        a0=math.atan2(b[1]+uz*t-cz,b[0]+ux*t-cx); da=math.atan2(b[1]+vz*t-cz,b[0]+vx*t-cx)-a0; da=(da+math.pi)%(2*math.pi)-math.pi; m=max(4,math.ceil(abs(da)*r/2)); o+=[(cx+r*math.cos(a0+da*k/m),cz+r*math.sin(a0+da*k/m)) for k in range(m+1)]
    return o
def ciudad(c):
    q=K.C[c]; O=K.P[c]; M=Mapa(*q['o']); d=f'{out}/{c}'; W=[M.xy(*p) for p in q['w']]; R,E,V=fetch(M,W,d); A=centra(M,R,q['v'] if 'v' in q else limpia(calles(M,R,q['c'],q.get('ban',()))[0])); A=[tuple(p) for p in A]
    # vértices casi en línea, fuera; radio de cada curva: el que deja la trazada a menos de `dev` metros del cruce de verdad
    i=0
    while i<len(A):
        a,b,e=A[i-1],A[i],A[(i+1)%len(A)]; g=abs((math.atan2(b[1]-a[1],b[0]-a[0])-math.atan2(e[1]-b[1],e[0]-b[0])+math.pi)%(2*math.pi)-math.pi)
        if g<.022 and len(A)>4: A.pop(i)
        else: i+=1
    n=len(A); L=[math.dist(A[i],A[(i+1)%n]) for i in range(n)]
    def rad(i):
        a,b,e=A[i-1],A[i],A[(i+1)%n]; g=abs((math.atan2(b[1]-a[1],b[0]-a[0])-math.atan2(e[1]-b[1],e[0]-b[0])+math.pi)%(2*math.pi)-math.pi); dev=q.get('dev',7); r=dev/(1/math.cos(g/2)-1) if g<3 else 12; return round(max(11,min(900,r)),1)
    RD=[rad(i) for i in range(n)]
    s=q.get('meta') or max(range(n),key=lambda i:L[i]); a,b=A[s],A[(s+1)%n]; H=((b[0]-a[0])/L[s],(b[1]-a[1])/L[s]); f=min(L[s]*.5,max(L[s]*.36,min(130,L[s]*.5))); S0=(a[0]+H[0]*f,a[1]+H[1]*f)
    rot=lambda p:((p[0]-S0[0])*H[0]+(p[1]-S0[1])*H[1],-(p[0]-S0[0])*H[1]+(p[1]-S0[1])*H[0]); inv=lambda p:(p[0]*H[0]-p[1]*H[1]+S0[0],p[0]*H[1]+p[1]*H[0]+S0[1])
    order=[(s+1+k)%n for k in range(n)]; corners=[[r1(v) for v in rot(A[i])]+[RD[i]] for i in order]
    def eje(EL,WD=[[0,5,6.4,6.4],[1,5,6.4,6.4]]):
        with tempfile.NamedTemporaryFile('w',suffix='.json') as t: json.dump({'id':c,'corners':corners,'elevation':EL,'start':[0,0],'halfWidth':5.8,'verge':[7.1,1.1],'road':True,'street':True,'widths':WD},t); t.flush(); return [tuple(p) for p in json.loads(subprocess.run(['node','tools/run.mjs','eje',t.name],check=True,capture_output=True,text=True).stdout)]
    AX=eje([[0,0],[1,0]]); N=len(AX); X=np.array(AX); near=lambda p:float(np.sqrt(((X-np.array(p))**2).sum(1).min())); xy=lambda g:[rot(M.xy(p['lat'],p['lon'])) for p in g if p]
    LEN=sum(math.dist(AX[i],AX[(i+1)%N]) for i in range(N)); bx=(X[:,0].min(),X[:,1].min(),X[:,0].max(),X[:,1].max())
    # ---------- relieve ----------
    m=950; C4=[inv(p) for p in((bx[0]-m,bx[1]-m),(bx[2]+m,bx[1]-m),(bx[2]+m,bx[3]+m),(bx[0]-m,bx[3]+m))]; h=relieve(M,min(p[0] for p in C4),min(p[1] for p in C4),max(p[0] for p in C4),max(p[1] for p in C4),15); alt0=h(*S0); hh=lambda p:h(*inv(p))-alt0
    y=np.array([hh(p) for p in AX]); w=int(60/LEN*N); k=np.hanning(2*w+1); k/=k.sum(); y=np.convolve(np.concatenate([y[-w:],y,y[:w]]),k,'valid'); lim=.075*LEN/N
    for _ in range(400): # ninguna cuesta de más del 7,5 %
        g=np.diff(y,append=y[0]); e=np.clip(g,-lim,lim)-g; 
        if abs(e).max()<1e-4: break
        y-=e*.5; y=np.where(True,y+np.roll(e,1)*.5,y)
    y-=y[0]; ne=max(24,int(LEN/45)); EL=[[round(i/ne,4),round(float(np.interp(i/ne*N,np.arange(N+1),np.append(y,y[0]))),2)] for i in range(ne+1)]; EL[-1]=[1,EL[0][1]]
    ST=45; gx0,gz0=math.floor(bx[0]-m+60),math.floor(bx[1]-m+60); gw,gh=int((bx[2]-bx[0]+2*m-120)/ST)+1,int((bx[3]-bx[1]+2*m-120)/ST)+1; ALT=[gx0,gz0,ST,gw,gh,[round(hh((gx0+i*ST,gz0+j*ST))*10) for j in range(gh) for i in range(gw)]]
    # ---------- agua ----------
    AG=None
    if O.get('agua'):
        COAST=[];POLY=[]
        for v in V:
            t=v.get('tags',{})
            if t.get('natural')=='coastline': g=xy(v['geometry']); COAST+=list(zip(g,g[1:]))
            elif t.get('natural')=='water' or t.get('waterway')=='riverbank':
                if v['type']=='way': g=xy(v['geometry']); len(g)>3 and abs(area(g))>900 and POLY.append([g])
                else:
                    POLY.append([xy(k['geometry']) for k in v.get('members',[]) if k.get('geometry')])
        stp=8; wx,wz=math.floor(bx[0]-620),math.floor(bx[1]-620); ww,wh=int((bx[2]-bx[0]+1240)/stp)+1,int((bx[3]-bx[1]+1240)/stp)+1; gx,gz=np.meshgrid(wx+np.arange(ww)*stp,wz+np.arange(wh)*stp); IN=np.zeros(gx.shape,bool); D=np.full(gx.shape,1e9); SG=np.full(gx.shape,-1.)
        def seg(a,b,sign):
            ax,az,ex,ez=a[0],a[1],b[0]-a[0],b[1]-a[1]; l2=ex*ex+ez*ez or 1e-9
            if max(ax,b[0])<wx-300 or min(ax,b[0])>wx+ww*stp+300 or max(az,b[1])<wz-300 or min(az,b[1])>wz+wh*stp+300: return
            t=np.clip(((gx-ax)*ex+(gz-az)*ez)/l2,0,1); dd=np.hypot(gx-ax-ex*t,gz-az-ez*t); 
            if sign: s=(gz-az)*ex-(gx-ax)*ez; pd=np.abs(s)/math.sqrt(l2); better=(dd<D-1e-6)|((np.abs(dd-D)<=1e-6)&(pd>PD)); SG[better]=np.where(s>0,1,-1)[better]; PD[better]=pd[better]
            else: better=dd<D
            D[better]=dd[better]
        PD=np.zeros(gx.shape)
        for a,b in COAST: seg(a,b,1)
        coast=SG>0 if COAST else np.zeros(gx.shape,bool)
        for lago in POLY: # cada lago con sus islas; si dos se pisan, sigue siendo agua
            I=np.zeros(gx.shape,bool)
            for g in lago:
                for a,b in zip(g,g[1:]):
                    if a[1]!=b[1]: u=(a[1]>gz)!=(b[1]>gz); I^=u&(gx<(b[0]-a[0])*(gz-a[1])/(b[1]-a[1])+a[0])
                    seg(a,b,0)
            IN|=I
        WET=IN|coast; SDF=np.clip(np.where(WET,D,-D),-31,31)
        if (WET.any()):
            cells=[(wx+i*stp,wz+j*stp) for j in range(0,wh,3) for i in range(0,ww,3) if WET[j,i]]; lev=float(np.percentile([hh(p) for p in cells],12)); sd=lambda p:SDF[min(wh-1,max(0,round((p[1]-wz)/stp))),min(ww-1,max(0,round((p[0]-wx)/stp)))]
            cerca=[y[i] for i in range(0,N,4) if sd(AX[i])>-30]; lev=min([lev]+[float(v)-2.6 for v in cerca]) if cerca else lev; pt=[i/N for i in range(N) if sd(AX[i])>-3]
            AG=[wx,wz,stp,ww,wh,round(lev*10),base64.b64encode((np.round(SDF*4)+128).clip(0,255).astype(np.uint8).tobytes()).decode()]; print('  agua: nivel',round(lev,1),'mojado',int(WET.sum()*stp*stp/1e4),'ha; puentes',[round(u,3) for u in pt[::max(1,len(pt)//8)]])
    # ---------- edificios ----------
    MON=K.MON[c]; OUT=[];PART=[];own=[]
    def rings(e):
        if e['type']=='way': g=xy(e['geometry']); return [g[:-1]] if len(g)>3 and math.dist(g[0],g[-1])<.3 else []
        Q=[xy(k['geometry']) for k in e.get('members',[]) if k['type']=='way' and k.get('role') in('outer','outline','') and k.get('geometry')]; o=[]
        while Q:
            a=Q.pop()
            while math.dist(a[0],a[-1])>.3:
                k=next((i for i,b in enumerate(Q) if min(math.dist(a[-1],b[0]),math.dist(a[-1],b[-1]))<.3),None)
                if k is None: break
                b=Q.pop(k); a+=b[1:] if math.dist(b[0],a[-1])<.3 else b[-2::-1]
            if len(a)>3 and math.dist(a[0],a[-1])<.3: o.append(a[:-1])
        return o
    def item(g,t):
        if len(g)<3: return
        if area(g)<0: g=g[::-1]
        H=num(t.get('height','0')) or num(t.get('building:levels','0'))*3.4+(1 if t.get('building:levels') else 0); return {'P':g,'c':(sum(p[0] for p in g)/len(g),sum(p[1] for p in g)/len(g)),'h':H,'m':num(t.get('min_height','0')) or num(t.get('building:min_level','0'))*3.4,'a':abs(area(g)),'t':t}
    for e in E+[v for v in V if v['id'] in MON]:
        t=e.get('tags',{}); 
        if e['id'] in MON and not any(o[0]==MON[e['id']] for o in own):
            G=rings(e) or [xy(e.get('geometry',[]))]; G=[g for g in G if len(g)>2]
            if G: g=max(G,key=lambda g:abs(area(g))); own.append((MON[e['id']],g if area(g)>0 else g[::-1])); continue
        if t.get('building') in('roof','ruins','no') or t.get('building:part') in('roof','no') or num(t.get('layer','0') if t.get('layer','0')[0]!='-' else '9')>5 or t.get('location')=='underground': continue
        if t.get('height','').startswith('0.') : continue
        for g in rings(e):
            it=item(g,t)
            if it: (PART if 'building:part' in t and 'building' not in t else OUT).append(it)
    OP=[p for k,p in own if abs(area(p))>60]; PART=[p for p in PART if not any(inside(p['c'],o) for o in OP)]; OUT=[p for p in OUT if not any(inside(p['c'],o) for o in OP)]
    cell={}
    for p in PART: cell.setdefault((int(p['c'][0]//40),int(p['c'][1]//40)),[]).append(p)
    B=[];gid=0;med=K.C[c].get('alto',{'nuevayork':30,'tokio':16,'dubai':24}.get(c,15))
    def put(q,g,H,mn=0):
        nonlocal B
        if H-mn<2: return
        dd=min(near(p) for p in q['P'][::max(1,len(q['P'])//6)]); far=dd>75
        if dd>(330 if H<45 else 700) or (dd>200 and H<14 and q['a']<250): return
        P=ring(q['P'],1.8 if far else .4) if len(q['P'])>3 else q['P']; a=abs(area(P)) if len(P)>2 else 0
        if a<(60 if far else 8): return
        s=1 if q['t'].get('roof:shape') in('gabled','hipped','pyramidal','half-hipped') else 0; B.append([round(H*10),s,g,int(far),round(mn*10)]+flat(P))
    used=set(); seen=set()
    for q2 in OUT:
        key=(round(q2['c'][0]),round(q2['c'][1]),round(q2['a']))
        if key in seen: continue
        seen.add(key); x=[p[0] for p in q2['P']];z=[p[1] for p in q2['P']]; dist=near(q2['c'])
        kids=[p for i in range(int(min(x)//40),int(max(x)//40)+1) for j in range(int(min(z)//40),int(max(z)//40)+1) for p in cell.get((i,j),[]) if id(p) not in used and inside(p['c'],q2['P'])]; gid+=1; base=q2['h'] or (4.5 if q2['a']<60 else med+((gid*7)%5-2)*1.7)
        for p in kids: used.add(id(p))
        hi=max([p['h'] for p in kids]+[0])
        if kids and sum(p['a'] for p in kids if p['m']<3)>.45*q2['a'] and (dist<150 or hi>45):
            for p in kids: p['h']>0 and put(p,gid,p['h'],p['m'])
        else:
            if kids and not q2['h']: base=sum(p['h']*p['a'] for p in kids)/(sum(p['a'] for p in kids) or 1) or base
            put(q2,gid,base)
            if hi>45: [put(p,gid,p['h'],p['m']) for p in kids if p['h']>base+3]
    for p in PART:
        if id(p) not in used and p['h']>0 and near(p['c'])<300: gid+=1; put(p,gid,p['h'],p['m'])
    # ---------- calles, vías, árboles, verde ----------
    WD={'motorway':12,'trunk':11,'primary':10,'secondary':9,'tertiary':8,'unclassified':7,'residential':6.5,'living_street':5,'primary_link':5,'secondary_link':5,'tertiary_link':5,'trunk_link':5,'motorway_link':5,'busway':6}; CL=[]
    def trozos(g,lim,paso=9):
        o=[];L=[]
        for a,b in zip(g,g[1:]):
            k=max(1,round(math.dist(a,b)/paso)); o+=[(a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k) for j in range(k)]
        o.append(g[-1]); T=[]
        for p in o+[None]:
            if p and near(p)<lim: L.append(p)
            else:
                if len(L)>2: T.append(L)
                L=[]
        return T
    for w in R:
        t=w.get('tags',{}); k=t.get('highway')
        if w['type']!='way' or k not in WD or t.get('tunnel') in('yes','building_passage') or t.get('covered')=='yes' or t.get('area')=='yes': continue
        l=num(t.get('lanes','0')); wd=num(t.get('width','0')) or (l*3.1+1 if l else WD[k]*(.62 if t.get('oneway')=='yes' and k in('primary','secondary','tertiary','trunk') and False else 1)); br=1 if t.get('bridge') not in(None,'no') else 0
        for T in trozos(xy(w['geometry']),270): CL.append([round(min(24,max(3.5,wd))*10),2*br+(1 if t.get('oneway')=='yes' else 0)]+flat(ring_open(T,.25)))
    VIAS=[flat(T) for w in R if w.get('tags',{}).get('railway')=='tram' for T in trozos(xy(w['geometry']),190,7)]
    TR=[flat([p]) for p in (rot(M.xy(n['lat'],n['lon'])) for n in R if n['type']=='node' and n.get('tags',{}).get('natural')=='tree') if 0<near(p)<150]
    if len(TR)>620: TR=TR[::math.ceil(len(TR)/620)]
    ZB=[]
    for n0 in R:
        if n0['type']=='node' and n0.get('tags',{}).get('highway')=='crossing':
            p=rot(M.xy(n0['lat'],n0['lon']))
            if near(p)<9 and all(math.dist(p,z)>24 for z in ZB): ZB.append(p)
    PK=[]
    for v in V:
        t=v.get('tags',{}); 
        if v['id'] in MON or not(t.get('leisure') in('park','garden') or t.get('landuse') in('grass','forest','cemetery') or t.get('natural') in('wood','grassland','scrub')): continue
        for g in rings(v):
            if abs(area(g))>90 and min(near(p) for p in g[::max(1,len(g)//12)])<330: PK.append(flat(ring(g,1.2)))
    # ---------- anchos: los que caben de verdad entre fachadas ----------
    fL=np.full(N,99.);fR=np.full(N,99.); TX=np.roll(X,-1,0)-np.roll(X,1,0); TX/=np.linalg.norm(TX,axis=1)[:,None]
    def ve(p):
        v=np.array(p)-X; i=int((v**2).sum(1).argmin()); a=v[i]; o=a[0]*-TX[i,1]+a[1]*TX[i,0]
        if abs(a@TX[i])>8: return
        F=fL if o<0 else fR
        for j in(-1,0,1): F[(i+j)%N]=min(F[(i+j)%N],abs(o))
    for P in [[(b[5+i]/10,b[6+i]/10) for i in range(0,len(b)-5,2)] for b in B if not b[3] and b[4]<50]+OP:
        for i in range(len(P)):
            a,b=P[i-1],P[i]; k=max(1,int(math.dist(a,b)/1.5))
            for j in range(k):
                p=(a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k)
                if near(p)<30: ve(p)
    if AG: # el pretil no se mete en el agua, salvo en los puentes
        for i in range(N):
            for sg,F in((-1,fL),(1,fR)):
                for o in np.arange(4.5,12,.5):
                    p=(AX[i][0]-TX[i,1]*o*sg,AX[i][1]+TX[i,0]*o*sg)
                    if sd(AX[i])<-6 and sd(p)>-1.2: F[i]=min(F[i],max(6.2,o+1.2)); break
    BM=O['hm']+1.4; HM=O['hm']; lado=lambda f:min(BM,f-2.6) if f>=7.6 else max(4.75,f-1.35)
    low=lambda A,r:np.min([np.roll(A,j) for j in range(-r,r+1)],0); avg=lambda A,r:np.mean([np.roll(A,j) for j in range(-r,r+1)],0)
    wl=avg(low(np.array([lado(f) for f in fL]),4),5); wr=avg(low(np.array([lado(f) for f in fR]),4),5); hw=avg(low(np.minimum(np.minimum(wl,wr)-.65,HM),3),4); wl=np.minimum(wl,hw+1.45+2.2*0); wr=np.minimum(wr,hw+1.45)
    WS=[[round(i/N,5),round(float(hw[i]),2),round(float(wl[i]),2),round(float(wr[i]),2)] for i in range(0,N,3)]; WS.append([1,*WS[0][1:]])
    # ---------- lo que se guarda ----------
    def caja(P): # rectángulo más ajustado, para orientar los monumentos
        best=None
        for i in range(len(P)):
            a,b=P[i-1],P[i]; l=math.dist(a,b)
            if l<.5: continue
            u=((b[0]-a[0])/l,(b[1]-a[1])/l); s=[p[0]*u[0]+p[1]*u[1] for p in P]; t=[-p[0]*u[1]+p[1]*u[0] for p in P]; ar=(max(s)-min(s))*(max(t)-min(t))
            if best is None or ar<best[0]: cs,ct=(max(s)+min(s))/2,(max(t)+min(t))/2; best=(ar,cs*u[0]-ct*u[1],cs*u[1]+ct*u[0],u,(max(s)-min(s))/2,(max(t)-min(t))/2)
        _,x,z,u,l,w=best
        if w>l: u=(-u[1],u[0]); l,w=w,l
        return [r1(x),r1(z),round(u[0],4),round(u[1],4),r1(l),r1(w)]
    PR=[[k,caja(P),flat(ring(P,.25) if len(P)>6 else P)] for k,P in own]
    for k,la,lo in K.LEJOS.get(c,[]): p=rot(M.xy(la,lo)); PR.append([k,[r1(p[0]),r1(p[1]),1,0,1,1],[]])
    falta=[k for k in MON.values() if not any(k==o[0] for o in own)]
    QUITA={'casablanca':[[-590,-200,120]],'atenas':[[395,1151.7,230]]}.get(c) # donde va un monumento nuestro, fuera los volúmenes del plano: x, z y radio
    D={**({'quita':QUITA} if QUITA else {}),'v':2,'giro':[round(H[0],6),round(H[1],6),round(S0[0],1),round(S0[1],1)],'b':B,'calles':CL,'vias':VIAS,'cruces':[flat([p]) for p in ZB],'arboles':TR,'parques':PK,'propios':PR,'alt':ALT,'agua':AG}
    s=json.dumps(D,separators=(',',':')); open(f'src/assets/ciudad/r_{c}.json','w').write(s)
    F=out+'/nuevas.json'; LK=open(out+'/lock','w'); fcntl.flock(LK,fcntl.LOCK_EX); U=json.load(open(F)); T=next(t for t in U if t['id']=='urb'+c); hm=round(float(np.max(hw)),2)
    T.update({'halfWidth':hm,'corners':corners,'elevation':EL,'start':[0,0],'widths':WS,'verge':[round(hm+1.4,2),1.1]}); T.pop('paved',None); T['deco']={}
    G=open(F,'w'); json.dump(U,G,ensure_ascii=False,separators=(',',':')); G.close(); LK.close()
    print(c,round(LEN),'m;',len(B),'volúmenes, cerca',sum(1 for b in B if not b[3]),';',len(CL),'calles',len(VIAS),'vías',len(TR),'árboles',len(PK),'parques',len(ZB),'cebras;',len(s)//1024,'KB; ancho',round(float(hw.min()),1),round(float(hw.mean()),1),'; cota',round(float(y.min()),1),round(float(y.max()),1),'; sin planta:',falta,flush=True)
def ring_open(L,e): return dp(L,e)
for c in sys.argv[2:]: ciudad(c)
