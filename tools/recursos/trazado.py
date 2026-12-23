# Trazado real de MotorLand Aragón (variante FIM): lo descarga de OpenStreetMap (ODbL), lo suaviza, lo gira hasta poner la recta de meta en +x y le mide las alturas en EU-DEM.
# Desde la raíz: python3 tools/recursos/trazado.py  -> out/alcaniz.json
import json,math,time,urllib.request
UA={'User-Agent':'game-map-tool/1.0'}
d=json.load(urllib.request.urlopen(urllib.request.Request('https://api.openstreetmap.org/api/0.6/map.json?bbox=-0.216,41.068,-0.176,41.088',headers=UA),timeout=60))['elements']
N={e['id']:(e['lon'],e['lat']) for e in d if e['type']=='node'}; W={e['id']:e['nodes'] for e in d if e['type']=='way'}
def cut(w,a,b): n=W[w]; return n[n.index(a):n.index(b)+1]
A=1418982615; parts=[cut(A,2387857062,8039699863),W[1418983515],W[1418983516],W[230261828],W[1418983514],W[1418983513],W[1418983517],W[1418983512],W[871207237],cut(A,2387857049,1871759729),W[871207238]]
ids=[]
for p in parts:
    if ids: assert ids[-1]==p[0],(ids[-1],p[0])
    ids+=p if not ids else p[1:]
assert ids[0]==ids[-1]; ids=ids[:-1]
XY=lambda n:((N[n][0]+.196)*math.cos(math.radians(41.078))*111320,-(N[n][1]-41.078)*111132)
P=[XY(n) for n in ids]
def res(P,st):
    n=len(P); acc=[0]
    for i in range(n): acc.append(acc[-1]+math.dist(P[i],P[(i+1)%n]))
    L=acc[-1]; m=round(L/st); o=[]; j=0
    for i in range(m):
        s=L*i/m
        while acc[j+1]<s: j+=1
        t=(s-acc[j])/((acc[j+1]-acc[j]) or 1); a,b=P[j],P[(j+1)%n]; o.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
    return o,L
Q,L=res(P,2); print('longitud',L)
def smooth(Q,k):
    for _ in range(k): n=len(Q); Q=[((Q[i-1][0]+2*Q[i][0]+Q[(i+1)%n][0])/4,(Q[i-1][1]+2*Q[i][1]+Q[(i+1)%n][1])/4) for i in range(n)]
    return Q
Q=smooth(Q,50); Q,L=res(Q,2); n=len(Q)
# alturas
import os
if not os.path.exists('assets/alcaniz_alturas.json'):
    H=[]; pts=Q[::25]
    for k in range(0,len(pts),100):
        loc='|'.join('%.6f,%.6f'%(41.078-z/111132,-.196+x/(math.cos(math.radians(41.078))*111320)) for x,z in pts[k:k+100])
        r=urllib.request.urlopen(urllib.request.Request('https://api.opentopodata.org/v1/eudem25m?locations='+loc,headers={'User-Agent':'game-map-tool/1.0'}),timeout=30); H+=[q['elevation'] for q in json.load(r)['results']]; time.sleep(1.2)
    json.dump(H,open('assets/alcaniz_alturas.json','w'))
H=json.load(open('assets/alcaniz_alturas.json'))
# recta de meta: la más recta cerca del edificio de boxes; se gira hasta +x y se pone en z = 0
def head(i,k): a,b=Q[i%n],Q[(i+k)%n]; return math.atan2(b[1]-a[1],b[0]-a[0])
cur=[abs((head(i,5)-head(i-5,5)+math.pi)%(2*math.pi)-math.pi)/10 for i in range(n)]
t1=next(i for i in range(60,n) if cur[i]>.006 and all(c>.004 for c in cur[i:i+4]) and i*2>350); print('T1 a',t1*2)
s=t1-95; a=head(s-120,190); c,S=math.cos(-a),math.sin(-a); o=Q[s]
R=[((x-o[0])*c-(z-o[1])*S,(x-o[0])*S+(z-o[1])*c) for x,z in Q]; R=R[s:]+R[:s]
h=lambda i:H[int((i%n)/25)%len(H)]+(H[(int((i%n)/25)+1)%len(H)]-H[int((i%n)/25)%len(H)])*(((i%n)/25)%1)
xs=[p[0] for p in R]; zs=[p[1] for p in R]; print('caja',min(xs),max(xs),min(zs),max(zs),'recta z',[round(R[i][1],1) for i in (-170,-120,-60,0,40,80)])
E0=[h(i+s)-h(s) for i in range(n)]; print('alt',min(E0),max(E0)); el=[[round(i/40,3),round(E0[int(n*i/40)%n],1)] for i in range(41)]; print(el)
out,_=res(R,14); json.dump({'path':[[round(x,1),round(z,1)] for x,z in out],'elevation':el},open('out/alcaniz.json','w'))  # de aquí a engine/data/tracks/alcaniz.json, con la recta de meta puesta a cero
