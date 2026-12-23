# panorama HDR -> media esfera superior en 8 bits: (v/(1+v))^(1/2.2); el disco solar se recorta (lo pone el juego)
import sys,numpy as np; sys.path.insert(0,'tools/recursos'); import hdr; from PIL import Image
src,out,W=sys.argv[1],sys.argv[2],int(sys.argv[3]); a=hdr.read(src); H0,W0=a.shape[:2]; L=a@np.array([.2126,.7152,.0722],np.float32); y,x=np.unravel_index(L.argmax(),L.shape)
el=90-(y+.5)/H0*180; az=(x+.5)/W0*360
# energía del cielo (sin el sol) y del sol sobre un plano horizontal
th=(np.arange(H0//2)+.5)/H0*np.pi; dw=(np.pi/H0)*(2*np.pi/W0)*np.sin(th)[:,None]; c=np.cos(th)[:,None]; up=a[:H0//2]; yy,xx=np.mgrid[0:H0//2,0:W0]; e=np.pi/2-(yy+.5)/H0*np.pi; q=(xx+.5)/W0*2*np.pi; se,sa=np.radians(el),np.radians(az); cosd=np.sin(e)*np.sin(se)+np.cos(e)*np.cos(se)*np.cos(q-sa); sun=cosd>np.cos(np.radians(1.2))
Esky=(np.where(sun[...,None],0,up)*(dw*c)[...,None]).sum((0,1)); Esun=(np.where(sun[...,None],up,0)*dw[...,None]).sum((0,1)); ring=(cosd>np.cos(np.radians(2.4)))&~sun
print(src.split('/')[-1],'elev %.2f az %.2f'%(el,az),'E cielo',Esky.round(3),'E sol (normal)',Esun.round(3),'razón horiz %.1f'%(Esun.mean()*np.sin(se)/Esky.mean()),'halo',up[ring].mean(0).round(2))
low=np.concatenate([a[H0//2-8:H0//2]]).mean((0,1)); print('  horizonte',low.round(3))
k=np.pi*.33/Esky.mean(); up=up*k  # normaliza: E de cielo media = pi*0.33
cap=np.percentile(up,99.97); M=1e9; n=W0//W; hh=H0//2//n; s=np.minimum(up,M)[:hh*n,:W*n].reshape(hh,n,W,n,3).mean((1,3)); s=np.roll(s,int(W/2-az/360*W),1) # sol centrado en u=0.5
v=(s/(1+s))**(1/2.2)*255+(np.random.default_rng(1).random(s.shape)-.5)*.9; Image.fromarray(np.clip(v+.5,0,255).astype(np.uint8)).save(out,quality=int(sys.argv[4]) if len(sys.argv)>4 else 84,method=6); print('  escala %.4f'%k,'tope',cap.round(2),s.shape)
