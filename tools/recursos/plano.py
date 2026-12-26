# Plano de una ciudad: baja de OpenStreetMap (ODbL) lo que hay alrededor de un recorrido y lo traza por calles de verdad. Lo usa ciudades.py.
import json,math,os,subprocess,sys,time,heapq
HOSTS=['https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass-api.de/api/interpreter']
def ask(q,f,k0=0):
    if os.path.exists(f):
        try: return json.load(open(f))
        except Exception: os.remove(f)
    for k in range(9):
        r=subprocess.run(['curl','-sS','-m','110','-A','game-map-tool/1.0','-o',f+'.t','-w','%{http_code}','--data-urlencode','data='+q,HOSTS[(k+k0)%2 if k<6 else k%3]],capture_output=True,text=True)
        if r.stdout.strip()=='200':
            try: d=json.load(open(f+'.t')); assert d['elements'] and 'remark' not in d; os.replace(f+'.t',f); return d
            except Exception as e: print('  otra vez',f,repr(e)[:80],flush=True)
        else: print('  falla',HOSTS[(k+k0)%2],r.stdout,r.stderr[:100],flush=True)
        time.sleep(4+3*k)
    raise SystemExit('sin plano '+f)
class Mapa:
    def __init__(s,lat,lon): s.lat,s.lon=lat,lon; s.kx=111320*math.cos(math.radians(lat)); s.kz=111132
    def xy(s,la,lo): return ((lo-s.lon)*s.kx,-(la-s.lat)*s.kz) # metros al este y al sur
    def ll(s,x,z): return (s.lat-z/s.kz,s.lon+x/s.kx)
def fetch(M,pts,out,m=460,k0=0):
    x=[p[0] for p in pts]; z=[p[1] for p in pts]; a=M.ll(min(x)-m,max(z)+m); b=M.ll(max(x)+m,min(z)-m); B='%.5f,%.5f,%.5f,%.5f'%(a[0],a[1],b[0],b[1])
    T='[out:json][timeout:100][bbox:'+B+'];'
    R=ask(T+'(way[highway];way[railway=tram];node[highway=crossing];node[natural=tree];node[name][historic];node[name][tourism];);out body geom;',f'{out}/red.json',k0)
    E=ask(T+'(way[building];way["building:part"];rel[building];rel["building:part"];);out body geom;',f'{out}/casas.json',k0+1)
    V=ask(T+'(way[leisure~"park|garden|pitch"];way[landuse~"grass|forest|cemetery"];way[natural~"water|coastline|wood|grassland|scrub|beach|sand"];way[waterway];rel[natural=water];rel[leisure~"park|garden"];way[man_made~"bridge|pier"];way[historic];way[tourism];rel[historic];);out body geom;',f'{out}/verde.json',k0)
    return R['elements'],E['elements'],V['elements']
CAR={'motorway':9,'trunk':1,'primary':1,'secondary':1,'tertiary':1.05,'unclassified':1.1,'residential':1.1,'living_street':1.2,'primary_link':1.1,'secondary_link':1.1,'tertiary_link':1.1,'trunk_link':1.2,'motorway_link':9,'busway':1.4,'service':1.9,'pedestrian':1.5,'footway':6}
def graph(M,R,ban=()):
    G={};P={}
    for w in R:
        t=w.get('tags',{}); k=CAR.get(t.get('highway')) if w['type']=='way' else None
        if not k or w['id'] in ban or t.get('area')=='yes' or t.get('tunnel') in('yes','building_passage') or t.get('indoor')=='yes' or t.get('covered')=='yes' or num(t.get('layer','0').replace('-','9'))>1: continue
        n=w['nodes']; g=[M.xy(q['lat'],q['lon']) for q in w['geometry']]
        for i in range(len(n)):
            P[n[i]]=g[i]
            if i: d=math.dist(g[i-1],g[i])*k; G.setdefault(n[i-1],[]).append((n[i],d,w['id'])); G.setdefault(n[i],[]).append((n[i-1],d,w['id']))
    return G,P
def num(s): return float(''.join(c for c in s.split(';')[0].replace(',','.') if c in'0123456789.') or 0)
def route(G,P,W):
    main=max(comps(G),key=len); snap=[min(main,key=lambda n:math.dist(P[n],w)) for w in W]; o=[]; used=set()
    for a,b in zip(snap,snap[1:]+snap[:1]):
        D={a:0};F={};H=[(0,a)]
        while H:
            d,n=heapq.heappop(H)
            if n==b: break
            if d>D[n]: continue
            for m,l,w in G[n]:
                e=d+l*(8 if (m,n) in used or (n,m) in used else 1)+.4*0
                if e<D.get(m,1e18): D[m]=e; F[m]=n; heapq.heappush(H,(e,m))
        L=[b]
        while L[-1]!=a: L.append(F[L[-1]])
        L=L[::-1]
        for u,v in zip(L,L[1:]): used.add((u,v))
        o+=L[:-1]
    return o,snap
def comps(G):
    S=set();O=[]
    for n in G:
        if n in S: continue
        q=[n];S.add(n);c=[]
        while q:
            a=q.pop();c.append(a)
            for b,_,_ in G[a]:
                if b not in S: S.add(b);q.append(b)
        O.append(c)
    return O
def dp(L,e):
    if len(L)<3: return L[:]
    a,b=L[0],L[-1]; d=math.dist(a,b); m,k=max(((abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/d if d>1e-6 else math.dist(a,p)),i) for i,p in enumerate(L[1:-1],1))
    return dp(L[:k+1],e)[:-1]+dp(L[k:],e) if m>e else [a,b]
def ring(P,e): k=max(range(len(P)),key=lambda i:math.dist(P[0],P[i])); return dp(P[:k+1],e)[:-1]+dp(P[k:]+P[:1],e)[:-1]
def calles(M,R,N,ban=()):
    """El recorrido por nombres de calle, en orden: cada tramo va del cruce con la anterior al cruce con la siguiente. Un elemento (x,z), en metros, es un punto de paso libre; 'nombre@lat,lon' elige el cruce más cercano a ese punto."""
    G,P=graph(M,R,ban); main=set(max(comps(G),key=len)); NM={w['id']:w.get('tags',{}).get('name','') for w in R if w['type']=='way'}; BY={}
    for n in main:
        for _,_,w in G[n]: BY.setdefault(NM[w],set()).add(n)
    L=[]
    for s in N:
        if isinstance(s,tuple): L.append((None,s)); continue
        a,_,h=s.partition('@'); L.append((a,M.xy(*map(float,h.split(','))) if h else None))
        if a not in BY: raise SystemExit(f'no hay calle {a!r}; parecidas: '+', '.join(k for k in BY if a.split()[-1].lower() in k.lower())[:600])
    J=[] # nodo de paso de la calle i a la siguiente
    for i,(a,h) in enumerate(L):
        b,_=L[(i+1)%len(L)]; hb=L[(i+1)%len(L)][1] if b is None else None
        if a is None: J.append(min(main,key=lambda n:math.dist(P[n],h))); continue
        if b is None: J.append(min(BY[a],key=lambda n:math.dist(P[n],hb))); continue
        A,B=BY[a],BY[b]; both=A&B
        if not both:
            d,u=min((math.dist(P[p],P[q]),p) for p in A for q in B); both={u}
            if d>45: print(f'  ojo: {a} y {b} no se tocan ({d:.0f} m)')
        J.append(min(both,key=lambda n:math.dist(P[n],h)) if h else sorted(both,key=lambda n:sum(math.dist(P[n],P[m]) for m in both))[0])
    o=[]
    for i,(a,_) in enumerate(L):
        s,e=J[i-1],J[i]
        if s==e: continue
        D={s:0};F={};H=[(0,s)]
        while H:
            d,n=heapq.heappop(H)
            if n==e: break
            if d>D[n]: continue
            for m,l,w in G[n]:
                x=d+l*(1 if NM[w]==a or a is None else 7)
                if x<D.get(m,1e18): D[m]=x;F[m]=n;heapq.heappush(H,(x,m))
        q=[e]
        while q[-1]!=s: q.append(F[q[-1]])
        o+=q[::-1][:-1]
    return [P[n] for n in o],[P[j] for j in J]
def limpia(A,e=4,corto=16):
    """Vértices de la vuelta: sin zigzags de menos de `corto` metros entre dos calzadas."""
    V=ring(A,e); again=True
    while again and len(V)>4:
        again=False
        for i in range(len(V)):
            a,b,c,d=V[i-1],V[i],V[(i+1)%len(V)],V[(i+2)%len(V)]; l=math.dist(b,c)
            if l<corto: # dos vértices pegados: o el punto donde se cruzan las calles de los lados, o el medio
                ux,uz=b[0]-a[0],b[1]-a[1]; vx,vz=c[0]-d[0],c[1]-d[1]; D=ux*vz-uz*vx; n=math.hypot(ux,uz)*math.hypot(vx,vz) or 1; m=((b[0]+c[0])/2,(b[1]+c[1])/2)
                if abs(D)/n>.35: t=((d[0]-a[0])*vz-(d[1]-a[1])*vx)/D; q=(a[0]+ux*t,a[1]+uz*t); m=q if math.dist(q,m)<30 else m
                k=(i+1)%len(V); V[i]=m; V.pop(k); again=True; break
        for i in range(len(V)): # picos de ida y vuelta
            a,b,c=V[i-1],V[i],V[(i+1)%len(V)]; u=math.atan2(a[1]-b[1],a[0]-b[0]); v=math.atan2(c[1]-b[1],c[0]-b[0]); g=abs((u-v+math.pi)%(2*math.pi)-math.pi)
            if g<.45 or g>3.10: V.pop(i); again=True; break
    return V
def centra(M,R,V,lim=9):
    """Lleva cada tramo al eje de la calle de verdad que tiene debajo y recalcula los vértices donde se cortan."""
    S=[]
    for w in R:
        if w['type']!='way' or CAR.get(w.get('tags',{}).get('highway'),9)>1.5: continue
        g=[M.xy(p['lat'],p['lon']) for p in w['geometry']]; S+=[(a,b) for a,b in zip(g,g[1:]) if math.dist(a,b)>1]
    n=len(V); L=[]
    for i in range(n):
        a,b=V[i],V[(i+1)%n]; l=math.dist(a,b); t=((b[0]-a[0])/l,(b[1]-a[1])/l); o=[]
        for p,q in S:
            m=math.dist(p,q); 
            if abs((q[0]-p[0])*t[1]-(q[1]-p[1])*t[0])/m>.12: continue
            for k in (.25,.75):
                x,z=p[0]+(q[0]-p[0])*k-a[0],p[1]+(q[1]-p[1])*k-a[1]; f=x*t[0]+z*t[1]; d=-x*t[1]+z*t[0]
                if l*.12<f<l*.88 and abs(d)<lim: o.append((d,m))
        W=sum(m for _,m in o); d=0
        if l>45 and W>l*.35: # la calzada más próxima, no la media de dos
            o.sort(key=lambda q:abs(q[0])); c=o[0][0]; o=[q for q in o if abs(q[0]-c)<3.2]; d=sum(q[0]*q[1] for q in o)/sum(q[1] for q in o)
        L.append(((a[0]-t[1]*d,a[1]+t[0]*d),t,d))
    O=[]
    for i in range(n):
        (p,t,d),(q,u,e)=L[i-1],L[i]; D=t[0]*u[1]-t[1]*u[0]; v=V[i]
        if abs(D)>.2: k=((q[0]-p[0])*u[1]-(q[1]-p[1])*u[0])/D; c=(p[0]+t[0]*k,p[1]+t[1]*k)
        else: m=(d+e)/2; c=(v[0]-(t[1]+u[1])/2*m,v[1]+(t[0]+u[0])/2*m)
        O.append(c if math.dist(c,v)<16 else v)
    return O
