import numpy as np, re
def read(p):
    b=open(p,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); m=re.match(rb'-Y (\d+) \+X (\d+)',b[i:j]); H,W=int(m[1]),int(m[2]); d=np.frombuffer(b,np.uint8,offset=j+1); out=np.empty((H,W,4),np.uint8); q=0; d=d.tobytes()
    for y in range(H):
        assert d[q]==2 and d[q+1]==2; q+=4
        for c in range(4):
            parts=[]; n=0
            while n<W:
                k=d[q]; q+=1
                if k>128: parts.append(bytes([d[q]])*(k-128)); q+=1; n+=k-128
                else: parts.append(d[q:q+k]); q+=k; n+=k
            out[y,:,c]=np.frombuffer(b''.join(parts),np.uint8)
    e=out[...,3].astype(np.int32); f=np.where(e>0,np.ldexp(1.0,e-136),0).astype(np.float32); return out[...,:3]*f[...,None]
