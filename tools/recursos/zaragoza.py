# Zaragoza de verdad: calles, plantas y alturas de los edificios, árboles y riberas de OpenStreetMap (ODbL), girados para que la meta quede en el origen mirando a +x.
# Desde la raíz: python3 -I tools/recursos/zaragoza.py <carpeta de trabajo>  -> src/assets/ciudad/zaragoza.json y engine/data/tracks/zaragoza.json
import json,math,os,subprocess,sys,tempfile,time,xml.etree.ElementTree as E
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
LON,LAT=-0.8785,41.6525; KX=111320*math.cos(math.radians(LAT)); KZ=111132
N={};W={};R={}
for i in range(5):
    for j in range(4):
        f=f'{out}/t{i}_{j}.osm'
        if not os.path.exists(f):
            b=f'{-.896+i*.0065:.4f},{41.644+j*.0045:.4f},{-.8895+i*.0065:.4f},{41.6485+j*.0045:.4f}'; subprocess.run(['curl','-sSf','-m','90','-A','game-map-tool/1.0','https://api.openstreetmap.org/api/0.6/map?bbox='+b,'-o',f],check=True); time.sleep(1)
        for e in E.parse(f).getroot():
            t={k.get('k'):k.get('v') for k in e.findall('tag')}
            if e.tag=='node': N[e.get('id')]=((float(e.get('lon'))-LON)*KX,-(float(e.get('lat'))-LAT)*KZ,t)
            elif e.tag=='way': W[e.get('id')]=([n.get('ref') for n in e.findall('nd')],t)
            elif e.tag=='relation': R[e.get('id')]=([(m.get('type'),m.get('ref'),m.get('role')) for m in e.findall('member')],t)
# ---------- el recorrido: vértices sobre las calles reales y radio de cada curva ----------
V=[(84,-475,600),(-34.3,-558.2,190),(-184.7,-573.5,900),(-257,-600,17), # Echegaray
(-320.5,-507.5,17),(-197.6,-526,93),(-138.4,-505.8,35),(-100.3,-451.6,79),(168,-337,20),(140.8,-294.8,152), # César Augusto, las Murallas y la plaza del Pilar
(79,-189,593),(30.7,-118.7,806),(-6.2,-58.9,126),(-89.1,17.1,349),(-136.4,61,30),(-151.2,54.2,28),(-232,80,60), # Don Jaime I y plaza de España
(-462,378,900),(-556,469,300),(-605,547,20),(-574.2,593,18), # Independencia, plaza Aragón y Paraíso
(-470,531,300),(-362,465,60),(-298,465,90),(-180.4,524.8,300),(-60.6,597.6,72),(57,553,45),(98,467,300),(144.9,384.1,70),(214.1,352,60), # Constitución y la Mina, rodeando las manzanas
(330.1,375.9,300),(449.9,384,300),(616,362,80),(719.6,235,120),(706.4,140.4,61),(677,105.7,100),(640,54.4,172),(598.8,-12.2,227),(562.2,-71.1,69),(541,-236,40),(478,-268,150),(405,-296,500),(218,-393.5,900)] # Asalto y vuelta a Echegaray
S0=(110,-459.2); H=(84-218,-475+393.5); l=math.hypot(*H); H=(H[0]/l,H[1]/l)
def rot(p): x,z=p[0]-S0[0],p[1]-S0[1]; return (x*H[0]+z*H[1],-x*H[1]+z*H[0])
r1=lambda v:round(v*10)/10
corners=[[r1(a) for a in rot(v)]+[v[2]] for v in V]
def axis(C):
    o=[];n=len(C)
    for i in range(n):
        a,b,c=C[i-1],C[i],C[(i+1)%n]; ux,uz,vx,vz=a[0]-b[0],a[1]-b[1],c[0]-b[0],c[1]-b[1]; lu=math.hypot(ux,uz);lv=math.hypot(vx,vz);ux/=lu;uz/=lu;vx/=lv;vz/=lv
        an=math.acos(max(-1,min(1,ux*vx+uz*vz))); t=min(b[2]/math.tan(an/2),lu*.48,lv*.48); r=t*math.tan(an/2); mx,mz=ux+vx,uz+vz; ml=math.hypot(mx,mz) or 1; d=r/math.sin(an/2); cx,cz=b[0]+mx/ml*d,b[1]+mz/ml*d
        a0=math.atan2(b[1]+uz*t-cz,b[0]+ux*t-cx); da=math.atan2(b[1]+vz*t-cz,b[0]+vx*t-cx)-a0; da=(da+math.pi)%(2*math.pi)-math.pi; m=max(4,math.ceil(abs(da)*r/2)); o+=[(cx+r*math.cos(a0+da*k/m),cz+r*math.sin(a0+da*k/m)) for k in range(m+1)]
    q=[]
    for i,p in enumerate(o):
        s=o[(i+1)%len(o)]; L=math.dist(p,s); k=max(1,int(L/6)); q+=[(p[0]+(s[0]-p[0])*j/k,p[1]+(s[1]-p[1])*j/k) for j in range(k)]
    return q
AX=axis(corners); near=lambda p:min((p[0]-a[0])**2+(p[1]-a[1])**2 for a in AX)**.5
xy=lambda n:rot(N[n]); poly=lambda n:[xy(q) for q in n if q in N]
def area(P): return sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)))/2
def inside(p,P):
    c=False
    for i in range(len(P)):
        a,b=P[i-1],P[i]
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c
def thin(P,e): # Douglas-Peucker en anillo
    def go(L):
        if len(L)<3: return L[:1]
        a,b=L[0],L[-1]; d=math.dist(a,b) or 1e-9; m,k=max((abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/d if d>1e-6 else math.dist(a,p),i) for i,p in enumerate(L[1:-1],1))
        return go(L[:k+1])+go(L[k:]) if m>e else L[:1]
    k=max(range(len(P)),key=lambda i:math.dist(P[0],P[i])); return go(P[:k+1])+go(P[k:]+P[:1])
def ring(m): # une los trozos del contorno de una relación
    L=[list(W[r][0]) for t,r,c in m if t=='way' and c=='outer' and r in W]; o=[]
    while L:
        a=L.pop()
        while a[0]!=a[-1]:
            k=next((i for i,b in enumerate(L) if a[-1] in(b[0],b[-1])),None)
            if k is None: break
            b=L.pop(k); a+=b[1:] if b[0]==a[-1] else b[-2::-1]
        if a[0]==a[-1]: o.append(a[:-1])
    return o
num=lambda s:float(''.join(c for c in s.split(';')[0].replace(',','.') if c in'0123456789.') or 0)
OUT=[];PART=[]
SKIP={'6240416','6251159','6251161','6255490','6257682','6257683'} # quiosco de la entrada oeste de la plaza: por ahí pasa la pista
OWN={'1352311','1352133','1352304','1352309','1352310','6290895'} # el Pilar, la Seo, la Lonja, el Ayuntamiento, San Juan de los Panetes y la Zuda: los levanta src/zaragoza.js
own=[]
def item(P,t): 
    if len(P)<3: return
    if area(P)<0: P=P[::-1]
    c=(sum(p[0] for p in P)/len(P),sum(p[1] for p in P)/len(P)); lv=num(t.get('building:levels','0')); h=num(t.get('height','0')); return {'P':P,'c':c,'lv':lv or (h/3.3 if h else 0),'a':abs(area(P)),'t':t}
for i,(n,t) in W.items():
    if n[0]!=n[-1] or t.get('building:part')=='roof' or t.get('building')in('roof','ruins'): continue
    if 'building:part' in t: q=item(poly(n[:-1]),t); q and PART.append(q)
    elif 'building' in t: q=item(poly(n[:-1]),t); q and OUT.append(q)
for i,(m,t) in R.items():
    if i not in SKIP and ('building' in t or 'building:part' in t):
        for g in ring(m):
            q=item(poly(g),t)
            if not q: continue
            if i in OWN: own.append((i,q))
            else: (PART if 'building:part' in t else OUT).append(q)
print('contornos',len(OUT),'partes',len(PART),'propios',[(i,round(q['a'])) for i,q in own])
OP=[q['P'] for i,q in own if q['a']>60]; PART=[p for p in PART if not any(inside(p['c'],o) for o in OP)]; OUT=[p for p in OUT if not any(inside(p['c'],o) for o in OP)]
cell={}
for p in PART: cell.setdefault((int(p['c'][0]//40),int(p['c'][1]//40)),[]).append(p)
B=[];gid=0
def cls(c): # 0 casco antiguo, 1 ensanche, 2 bloques modernos, 3 Independencia (porches)
    x,z=c; w=(x*H[0]-z*H[1]+S0[0],x*H[1]+z*H[0]+S0[1]); ax=(-228,82); u=(-.632,.775); s=(w[0]-ax[0])*u[0]+(w[1]-ax[1])*u[1]; d=abs((w[0]-ax[0])*-u[1]+(w[1]-ax[1])*u[0])
    if -5<s<470 and d<52: return 3
    if w[1]<-640: return 2
    if w[1]>95+.44*(w[0]+130)*-1*(w[0]<-130)+.25*max(0,w[0]+130) and w[0]<230: return 1
    return 2 if w[1]>370 or w[0]>715 else 0
def put(q,k,g,lv,e):
    d=min(near(p) for p in q['P'][::max(1,len(q['P'])//6)]); 
    if d>430: return
    far=d>70; P=thin(q['P'],1.6 if far else e); a=abs(area(P)) if len(P)>2 else 0
    if a<(45 if far else 7): return
    s={'gabled':1,'hipped':1,'skillion':1,'pyramidal':1}.get(q['t'].get('roof:shape'),0); B.append([k,round(max(1,lv or 4)),s,g,int(far)]+[round(v*10) for p in P for v in p])
used=set()
for q in OUT:
    x=[p[0] for p in q['P']];z=[p[1] for p in q['P']]; kids=[p for i in range(int(min(x)//40),int(max(x)//40)+1) for j in range(int(min(z)//40),int(max(z)//40)+1) for p in cell.get((i,j),[]) if id(p) not in used and inside(p['c'],q['P'])]
    gid+=1; k=cls(q['c'])
    if sum(p['a'] for p in kids)>.45*q['a']:
        top=max(p['lv'] for p in kids)
        for p in kids: used.add(id(p)); p['lv']>0 and put(p,k,gid,p['lv'],.35)
    else: put(q,k,gid,q['lv'] or (1 if q['a']<130 and near(q['c'])>40 else 4),.35)
for p in PART:
    if id(p) not in used and p['lv']>0: gid+=1; put(p,cls(p['c']),gid,p['lv'],.35)
print('volúmenes',len(B),'cerca',sum(1 for b in B if not b[4]))
flat=lambda P:[round(v*10) for p in P for v in p]
TR=[flat([rot(n)]) for n in N.values() if n[2].get('natural')=='tree' and near(rot(n))<160]
# la ribera del Ebro, verde a los dos lados
def orilla(L,s):
    o=[]
    for i,p in enumerate(L): a,b=L[max(0,i-1)],L[min(len(L)-1,i+1)]; l=math.dist(a,b); o.append((p[0]-(b[1]-a[1])/l*s,p[1]+(b[0]-a[0])/l*s))
    return o
def dense(L): return [(a[0]+(b[0]-a[0])*k/8,a[1]+(b[1]-a[1])*k/8) for a,b in zip(L,L[1:]) for k in range(8)]+[L[-1]]
PK=[flat(thin(poly(n[:-1]),1)) for n,t in W.values() if (t.get('leisure')in('park','garden') or t.get('landuse')=='grass') and n[0]==n[-1] and len(n)>4 and abs(area(poly(n[:-1])))>120 and near(poly(n)[0])<430]
RIO=[[(-2119,-1518),(-1300,-1305),(-923,-827),(-405,-629),(-240,-613),(-90,-588),(144,-497),(230,-433),(327,-390),(753,-191),(1136,-58),(1435,53),(2009,220),(2903,450)],[(2775,338),(1732,-32),(1536,-21),(1050,-245),(579,-449),(292,-614),(-60,-672),(-414,-714),(-1004,-1063),(-1307,-1445),(-2119,-1645)]]
for L in RIO: L=dense([rot(p) for p in L if -700<p[0]<1000]); PK.append(flat(orilla(L,-2)+orilla(L,26)[::-1]))
ZB=[]
for v in N.values():
    if v[2].get('highway')=='crossing' and near(rot(v))<9: ZB.append(rot(v))
ZB=[p for i,p in enumerate(ZB) if all(math.dist(p,q)>24 for q in ZB[:i])]; print('pasos de cebra',len(ZB))
VIAS=[]
for n,t in W.values():
    if t.get('railway')!='tram': continue
    L=[]
    for q in dense(poly(n))+[(1e9,1e9)]:
        if near(q)<150 and q[0]<1e8: L.append(q)
        else:
            if len(L)>3: VIAS.append(flat(L))
            L=[]
print('vías del tranvía',len(VIAS))
D={'vias':VIAS,'cruces':[flat([p])for p in ZB],'b':B,'arboles':TR,'parques':PK,'rio':[flat([rot(p) for p in L]) for L in RIO],'giro':[round(H[0],6),round(H[1],6),*S0],'propios':[[i,flat(thin(q['P'],.25))] for i,q in own if q['a']>60]}
s=json.dumps(D,separators=(',',':')); open('src/assets/ciudad/zaragoza.json','w').write(s); print(len(s)//1024,'KB',len(TR),'árboles',len(PK),'parques')
# el motor redondea las curvas cerradas: desde aquí se mide sobre el eje que él traza, para que cada altura y cada ancho caigan en su sitio
def eje(EL):
    with tempfile.NamedTemporaryFile('w',suffix='.json') as f: json.dump({'id':'zaragoza','corners':corners,'elevation':EL,'start':[0,0],'halfWidth':5.8,'verge':[7.1,1.1],'road':True,'street':True,'widths':[[0,5,6.4,6.4],[1,5,6.4,6.4]]},f); f.flush(); return [tuple(p) for p in json.loads(subprocess.run(['node','tools/run.mjs','eje',f.name],check=True,capture_output=True,text=True).stdout)]
PL=AX; AX=eje([[0,0],[1,0]])
L=[0]
for i in range(len(AX)): L.append(L[-1]+math.dist(AX[i],AX[(i+1)%len(AX)]))
def at(w): p=rot(w); return min(range(len(AX)),key=lambda i:math.dist(AX[i],p))
st=0; frac=lambda w:round(((L[at(w)]-st)%L[-1])/L[-1],4)
EL=[(0,0),*[(frac(w),h) for w,h in [((-255,-590),.4),((-306,-526),1.5),((40,-364),1.7),((143,-296),2.0),((-20,-60),6.2),((-128,58),8.0),((-232,80),8.3),((-545,476),10.3),((-578,588),10.4),((-298,465),9.8),((18,574),9.0),((214,352),8.0),((450,384),7.0),((700,232),5.6),((556,-78),2.6),((478,-262),.6)]],(1,0)]; print(L[-1],EL)
# ---------- anchos: los que caben de verdad entre fachadas ----------
n=len(AX); K=[i/n for i in range(n)]
OBS=[p for b in B if not b[4] for p in [[(b[5+i]/10,b[6+i]/10) for i in range(0,len(b)-5,2)]]]+[q['P'] for i,q in own]
MON=[(-157,-491,12),(-95,-471,6.5),(140,-329,2.5),(122,-340,7.5),(-286,-506,3),(-209,48,8.5),(-525,463,5)]+[(-263-5.5*k,-571+8.75*k,3.1) for k in range(5)] # fuentes, estatuas y murallas que levanta src/zaragoza.js
fL=[99]*n;fR=[99]*n
def seen(p):
    i=min(range(n),key=lambda i:math.dist(AX[i],p)); a,b=AX[i-1],AX[(i+1)%n]; l=math.dist(a,b); t=((b[0]-a[0])/l,(b[1]-a[1])/l); d=(p[0]-AX[i][0])*-t[1]+(p[1]-AX[i][1])*t[0]
    if abs((p[0]-AX[i][0])*t[0]+(p[1]-AX[i][1])*t[1])>8: return
    F=fL if d<0 else fR
    for j in range(-1,2): F[(i+j)%n]=min(F[(i+j)%n],abs(d))
for P in OBS:
    if min(near(p) for p in P)>60: continue
    for i in range(len(P)):
        a,b=P[i-1],P[i]; m=max(1,int(math.dist(a,b)/1.5))
        for k in range(m):
            p=(a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m)
            if near(p)<40: seen(p)
for x,z,r in MON:
    for q in range(48): p=rot((x,z)); seen((p[0]+r*math.cos(q*math.pi/24),p[1]+r*math.sin(q*math.pi/24)))
ZON=[((-285,-561),6.2,7.5,2.6),((-217,-524),6,8,2.6),((157,-337),11,19,2.6),((-130,53),4.1,4.75,1.35),((-206,64),7,8.6,2.6),((-575,500),8.6,10.6,3.4),((-562,581),7,8.6,2.6),((62,538),6.8,8.2,2.6),((327,374),5.6,6.9,2.6),((697,128),6,7.3,2.6),((562,-70),4.5,5.5,1.3),((546,-160),6,7.3,2.6),(None,6.2,7.5,2.6)] # hasta qué punto de la ciudad: media calzada, barrera y acera mínima hasta la fachada
ZON=[(frac(w) if w else 1.01,*q) for w,*q in ZON]; print('tramos',[z[0] for z in ZON]); assert ZON==sorted(ZON)
def want(u): return next(q for e,*q in ZON if u<e)
wl=[];wr=[]
for i in range(n): h,b,m=want(K[i]); lo=min(b,h+.65 if h<5 else 6.4); wl.append(max(lo,min(b,fL[i]-m))); wr.append(max(lo,min(b,fR[i]-m)))
low=lambda A,r:[min(A[(i+j)%n] for j in range(-r,r+1)) for i in range(n)]
avg=lambda A,r:[sum(A[(i+j)%n] for j in range(-r,r+1))/(2*r+1) for i in range(n)]
wl,wr=(avg(low(A,3),3) for A in(wl,wr)); hw=avg(low([min(want(K[i])[0],wl[i]-.65,wr[i]-.65) for i in range(n)],3),3)
WD=sorted([round(K[i],5),round(hw[i],2),round(wl[i],2),round(wr[i],2)] for i in range(n)); WD=[w for i,w in enumerate(WD) if i%2==0 or i==n-1]; WD=[[0,*WD[0][1:]]]+[w for w in WD if w[0]>0]+[[1,*WD[0][1:]]]
for u in [0,.05,.1,.13,.15,.17,.19,.2,.21,.23,.25,.27,.29,.31,.35,.4,.44,.5,.55,.6,.65,.75,.82,.9]: print(min(WD,key=lambda w:abs(w[0]-u)),[round(v,1) for v in min(zip(K,fL,fR),key=lambda q:abs(q[0]-u))[1:]])
T={'id':'zaragoza','name':'Zaragoza','description':'Calcado de las calles de verdad: Echegaray junto al Ebro, la plaza del Pilar, Don Jaime, Independencia y vuelta por la Mina','halfWidth':5.8,'corners':corners,'elevation':[list(e) for e in EL],'start':[0,0],'laps':2,'widths':WD,'paved':[[frac((-284,-564)),frac((-101,30))]],'verge':[7.1,1.1],'road':True,'street':True,'deco':{}}
json.dump(T,open('engine/data/tracks/zaragoza.json','w'),ensure_ascii=False,separators=(',',':'))
