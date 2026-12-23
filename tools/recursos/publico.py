from PIL import Image; import sys,numpy as np; sys.path.insert(0,'tools/recursos'); import atlas
a=np.asarray(Image.open('assets/publico.png').convert('RGBA'),np.float32)/255; c,m=atlas.down(a[...,:3],a[...,3:],3); print(c.shape); c=atlas.dilate(c,m,4); Image.fromarray((np.concatenate([c,m],2)*255+.5).astype('uint8')).save('out/publico.webp',quality=84,alpha_quality=80,exact=True)
