# Baja modelos de Poly Haven (CC0): python3 -I tools/recursos/bajar.py <carpeta> <1k|2k> <modelo>…  → <carpeta>/kit/<modelo>/
import json,sys,os,urllib.request,concurrent.futures as F
out,res=sys.argv[1:3]
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'curl/8'}),timeout=100).read()
def one(m):
    g=json.loads(get('https://api.polyhaven.com/files/'+m))['gltf'][res]['gltf']; d=f'{out}/kit/{m}'; os.makedirs(d+'/textures',exist_ok=True); open(f'{d}/{m}.gltf','wb').write(get(g['url']))
    for k,v in g['include'].items():
        assert '..' not in k and not k.startswith('/'); p=f'{d}/{k}'; os.makedirs(os.path.dirname(p),exist_ok=True)
        if not os.path.exists(p): open(p,'wb').write(get(v['url']))
    return m
with F.ThreadPoolExecutor(6) as e:
    for m in e.map(one,sys.argv[3:]): print(m)
