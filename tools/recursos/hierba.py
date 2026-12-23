import numpy as np,sys; sys.path.insert(0,'tools/recursos'); from atlas import load,down,dilate; import json; from PIL import Image
P=640; W=1024; H=256; r=np.random.default_rng(4)
def spr(n,v):
    c,e,m=load(n,v); j=json.load(open(f'assets/bake/{n}.json')); return c*(.45+.75*e[...,2:]),m,j['size']
G={k:[spr(k,0),spr(k,1)] for k in ['grass_medium_01_large_a_LOD0','grass_medium_01_large_b_LOD0','grass_medium_01_mid_a_LOD0','grass_medium_01_tall_a_LOD0','grass_medium_02_d','grass_medium_02_e']}
R=[(['grass_medium_01_large_a_LOD0','grass_medium_01_large_b_LOD0','grass_medium_01_mid_a_LOD0'],34,.85,1.2),(['grass_medium_01_large_a_LOD0','grass_medium_01_mid_a_LOD0','grass_medium_01_tall_a_LOD0'],38,1.0,1.5),(['grass_medium_01_tall_a_LOD0','grass_medium_01_mid_a_LOD0','grass_medium_02_d'],44,.95,1.25),(['grass_medium_02_d','grass_medium_02_e'],34,.8,1.0)]
out=np.zeros((1024,1024,4),np.float32)
for i,(K,n,a,b) in enumerate(R):
    col=np.zeros((H,W,3),np.float32); al=np.zeros((H,W,1),np.float32)
    for q in range(n):
        c,m,s=G[K[r.integers(len(K))]][r.integers(2)]; k=r.uniform(a,b); px=max(8,int(s*k*P)); im=np.concatenate([c*m,m],2); im=np.stack([np.asarray(Image.fromarray(im[...,h]).resize((px,px),Image.LANCZOS if px>200 else Image.BOX)) for h in range(4)],2); im=np.clip(im,0,1)
        if r.random()<.5: im=im[:,::-1]
        x0=int((q+r.uniform(-.8,.8))/n*W-px/2); y0=H-px+int((1-q/n)*6)-2; t=r.uniform(.85,1.15)*(.72+.28*q/n)
        for y in range(max(0,y0),min(H,y0+px)):
            row=im[y-y0]; xs=(np.arange(px)+x0)%W; A=row[:,3:]; col[y,xs]=col[y,xs]*(1-A)+row[:,:3]*t; al[y,xs]=al[y,xs]*(1-A)+A
    c=np.where(al>1e-3,col/np.maximum(al,1e-3),0); c=dilate(c,al,6); out[i*H:(i+1)*H]=np.concatenate([c,al],2); print(i,(np.power(c,2.2)*al).sum((0,1))/al.sum(),al.mean())
Image.fromarray((np.clip(out,0,1)*255+.5).astype(np.uint8)).save('out/hierba.webp',quality=82,alpha_quality=80,method=5,exact=True); Image.fromarray((np.power(np.power(out[...,:3],2.2)*out[...,3:]+(1-out[...,3:])*.35,1/2.2)*255).astype(np.uint8)).save('assets/hierba_ver.jpg',quality=88)
