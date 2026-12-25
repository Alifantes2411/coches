import numpy as np, json, sys
from PIL import Image
B='assets/bake/'; T=['jacaranda_tree_LOD0','tree_small_02_LOD0','island_tree_01_LOD0','fir_tree_01_a_LOD0','fir_tree_01_b_LOD0','island_tree_02_LOD0','fir_sapling_medium_a_LOD0','searsia_lucida_a_LOD0']; O='arboles'
if 'zonas' in sys.argv: T=['palmera','cipres','acacia','cactus','pino','abedul','flor','platanera']; O='plantas' # las propias, de plantas.js
def load(n,v):
    r=lambda k:np.asarray(Image.open(f'{B}{n}_{v}_{k}.png').convert('RGB'),np.float32)/255
    return r('color'),r('extra'),r('mask')[...,:1]
def down(c,m,f):
    H,W=m.shape[:2]; q=lambda a:a.reshape(H//f,f,W//f,f,-1).mean((1,3)); mm=q(m); return np.where(mm>1e-4,q(c*m)/np.maximum(mm,1e-4),0),mm
def dilate(c,m,n=5):
    c=c*(m>0.02); w=(m>0.02).astype(np.float32); out=c.copy(); have=w.copy()
    s=1
    for _ in range(n):  # rellena el fondo con el color vecino a escalas crecientes
        H,W=have.shape[:2]; p=2**(_+1); hh,ww=H//p,W//p
        a=(c*w)[:hh*p,:ww*p].reshape(hh,p,ww,p,-1).sum((1,3)); b=w[:hh*p,:ww*p].reshape(hh,p,ww,p,-1).sum((1,3)); f=np.where(b>0,a/np.maximum(b,1e-6),0); f=f.repeat(p,0).repeat(p,1); bb=(b>0).astype(np.float32).repeat(p,0).repeat(p,1)
        out=np.where(have>0,out,f); have=np.maximum(have,bb)
    mean=(c*w).sum((0,1))/w.sum(); return np.where(have>0,out,mean)
if __name__=='__main__':
    C=np.zeros((4096,4096,4),np.float32); E=np.zeros((2048,2048,3),np.float32); info=[]
    for r,n in enumerate(T):
        j=json.load(open(B+n+'.json')); cov=[]
        for v in range(8):
            c,e,m=load(n,v); a,mm=down(c,m,3); d,_=down(e,m,3); a=dilate(a,mm); d=dilate(d,mm); y,x=r*512,v*512; C[y:y+512,x:x+512]=np.concatenate([a,np.clip(mm*1.15,0,1)],2); E[y//2:y//2+256,x//2:x//2+256]=d.reshape(256,2,256,2,3).mean((1,3)); cov.append((mm>.4).mean())
            if v==0: print(n,'albedo',(np.power(a,2.2)*mm).sum((0,1))/mm.sum(),'ao %.2f'%((d[...,2:]*mm).sum()/mm.sum()),'cob %.2f'%cov[0])
        info.append([round(j['size'],2),round(j['height'],2)])
    Image.fromarray((C*255+.5).astype(np.uint8)).save(f'out/{O}.webp',quality=78,alpha_quality=70,method=4,exact=True); Image.fromarray((E*255+.5).astype(np.uint8)).save(f'out/{O}_n.webp',quality=80,method=4); print(info)
    Image.fromarray((np.concatenate([np.power(np.power(C[::2,::2,:3],2.2)*C[::2,::2,3:]+(1-C[::2,::2,3:])*np.array([.35,.5,.8]),1/2.2)],2)*255).astype(np.uint8)).save(f'assets/{O}_ver.jpg',quality=85)
