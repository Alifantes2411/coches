import sys,math; sys.path.insert(0,'tools/recursos'); from plano import *; from ciudades_datos import C; from PIL import Image,ImageDraw
out=sys.argv[1]
for i,c in enumerate(sys.argv[2:]):
    q=C[c]; M=Mapa(*q['o']); W=[M.xy(*p) for p in q['w']]; d=f'{out}/{c}'; os.makedirs(d,exist_ok=True); R,E,V=fetch(M,W,d,k0=len(c)); A,S=(q['v'],[]) if 'v' in q else calles(M,R,q['c'],q.get('ban',())) if 'c' in q else (lambda G,P:(lambda r:([P[n] for n in r[0]],[P[n] for n in r[1]]))(route(G,P,W)))(*graph(M,R)); A=limpia(A) if 'c' in q and 'v' not in q else A; B=centra(M,R,A); print(c,'desplazado',round(max(math.dist(a,b) for a,b in zip(A,B)),1)); A=B; X=[p[0] for p in A+W]; Z=[p[1] for p in A+W]; m=170; s=min(1500/(max(X)-min(X)+2*m),1500/(max(Z)-min(Z)+2*m)); T=lambda p:((p[0]-min(X)+m)*s,(p[1]-min(Z)+m)*s)
    I=Image.new('RGB',(int((max(X)-min(X)+2*m)*s),int((max(Z)-min(Z)+2*m)*s)),'#eee'); D=ImageDraw.Draw(I); g=lambda w:[T(M.xy(p['lat'],p['lon'])) for p in w.get('geometry',[]) if p]
    for w in V:
        t=w.get('tags',{}); h=[g(w)] if w['type']=='way' else [g(k) for k in w.get('members',[]) if k['type']=='way']
        for l in h:
            if len(l)>2 and l[0]==l[-1] : D.polygon(l,fill='#9cc4e4' if t.get('natural')=='water' or t.get('waterway') else '#bfe0b0' if t.get('leisure') or t.get('landuse') or t.get('natural') else None,outline='#8a8')
            elif len(l)>1 and (t.get('natural') in('water','coastline') or t.get('waterway')): D.line(l,fill='#3a7ac0',width=4)
    for w in E:
        for l in ([g(w)] if w['type']=='way' else [g(k) for k in w.get('members',[]) if k['type']=='way']):
            if len(l)>2: D.polygon(l,fill='#c9b9a6' if w['type']=='way' else None,outline='#8d7b68')
    for w in R:
        if w['type']=='way' and w['tags'].get('highway') in CAR and w['tags']['highway'] not in('footway','service'): D.line(g(w),fill='#fff' if w['tags']['highway']!='pedestrian' else '#f3d9c8',width=max(2,int(6*s)))
        if w['type']=='way' and w['tags'].get('railway')=='tram': D.line(g(w),fill='#a0a',width=1)
    D.line([T(p) for p in A+A[:1]],fill='#e02020',width=max(3,int(5*s)))
    for k,n in enumerate(S): x,y=T(n); D.ellipse([x-9,y-9,x+9,y+9],fill='#00a'); D.text((x-3,y-6),str(k),fill='#fff')
    if 'c' in q or 'v' in q:
        for k,n in enumerate(A): x,y=T(n); D.ellipse([x-5,y-5,x+5,y+5],outline='#000'); D.text((x+7,y-14),f'{k} {n[0]:.0f},{n[1]:.0f}',fill='#c00')
    for v in range(-1500,1501,100):
        x=T((v,0))[0]; y=T((0,v))[1]; f='#b8b8d8' if v else '#4040c0'
        if 0<x<I.width: D.line([(x,0),(x,I.height)],fill=f); D.text((x+2,2),str(v),fill='#0000c0'); D.text((x+2,I.height//2),str(v),fill='#0000c0')
        if 0<y<I.height: D.line([(0,y),(I.width,y)],fill=f); D.text((2,y+1),str(v),fill='#0000c0'); D.text((I.width//2,y+1),str(v),fill='#0000c0')
    seen=set()
    for w in E+V:
        n=w.get('tags',{}).get('name'); b=w.get('bounds')
        if n and b and n not in seen and (w['tags'].get('historic') or w['tags'].get('tourism') or w['tags'].get('amenity') in('place_of_worship','theatre','townhall')) : seen.add(n); x,y=T(M.xy((b['minlat']+b['maxlat'])/2,(b['minlon']+b['maxlon'])/2)); D.text((x-20,y-5),n.encode('latin1','ignore').decode('latin1')[:24] or w['tags'].get('name:en','')[:24],fill='#004')
    I.save(f'{out}/{c}.png'); print(c,round(sum(math.dist(a,b) for a,b in zip(A,A[1:]+A[:1]))),'m; edificios',len(E),flush=True)
