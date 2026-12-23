import glob,numpy as np; from PIL import Image
A='assets/acg2/'
for n,o,s in [('Asphalt031','asfalto',1024),('Asphalt015','asfalto2',512),('Grass004','cesped',1024),('Ground037','prado',1024),('Gravel041','grava',1024),('Rock030','roca',1024),('Concrete034','hormigon',512)]:
    f=lambda k:Image.open(glob.glob(f'{A}{n}/*_{k}.jpg')[0])
    c=f('Color').convert('RGB').resize((s,s),Image.LANCZOS); N=np.asarray(f('NormalGL').convert('RGB').resize((s,s),Image.LANCZOS),np.float32); D=np.asarray(f('Displacement').convert('L').resize((s,s),Image.LANCZOS),np.float32); lo,hi=np.percentile(D,1),np.percentile(D,99); D=np.clip((D-lo)/(hi-lo)*255,0,255)
    c.save(f'out/{o}.webp',quality=80,method=5); Image.fromarray(np.dstack([N[...,0],N[...,1],D]).astype(np.uint8)).save(f'out/{o}_n.webp',quality=84,method=5); a=np.power(np.asarray(c,np.float32)/255,2.2); print(o,'albedo',a.mean((0,1)).round(3))
# tierra de los tramos de rally (Poly Haven): el color queda neutro para que cada circuito ponga el suyo
P='assets/ph/rocky_trail_02'; r=lambda k,m:Image.open(f'{P}_{k}_1k.jpg').convert(m); c=r('diff','RGB'); N=np.asarray(r('nor_gl','RGB'),np.float32); D=np.asarray(r('disp','L'),np.float32); lo,hi=np.percentile(D,1),np.percentile(D,99)
c.save('out/tierra.webp',quality=78,method=5); Image.fromarray(np.dstack([N[...,0],N[...,1],np.clip((D-lo)/(hi-lo)*255,0,255)]).astype(np.uint8)).save('out/tierra_n.webp',quality=80,method=5)

# manchas de aceite y humedad del asfalto viejo: solo cuánto oscurece, con 128 = nada
a=np.asarray(Image.open(glob.glob(A+'Asphalt026C/*_Color.jpg')[0]).convert('L').resize((512,512),Image.LANCZOS),np.float32); Image.fromarray(np.clip(128*a/a.mean(),0,255).astype(np.uint8)).convert('RGB').save('out/manchas.webp',quality=82,method=6)
