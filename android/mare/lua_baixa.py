import sys,struct,numpy as np,urllib3,time
from concurrent.futures import ThreadPoolExecutor
B='https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/'
F={'dem':('Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif',46080,92160,'<i2'),'clem':('Lunar_Clementine_UVVIS_750nm_Global_Mosaic_118m_v2.tif',46080,92160,'u1'),'wac':('Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif',54582,109164,'u1')}
k=sys.argv[1]; n,H,W,t=F[k]; N=3072; J=3
import os; H_=urllib3.ProxyManager(os.environ['HTTPS_PROXY'],ca_certs='/root/.ccr/ca-bundle.crt',maxsize=20,retries=urllib3.Retry(5,backoff_factor=.5))
def le(a,b):
    r=H_.request('GET',B+n,headers={'Range':f'bytes={a}-{b-1}'}); assert r.status==206 and len(r.data)==b-a,(r.status,len(r.data)); return r.data
h=le(0,16); e='<' if h[:2]==b'II' else '>'; big=struct.unpack(e+'H',h[2:4])[0]==43
off=struct.unpack(e+('Q' if big else 'I'),h[8:16] if big else h[4:8])[0]
if big: c=struct.unpack(e+'Q',le(off,off+8))[0]; d=le(off+8,off+8+20*c); T={struct.unpack(e+'H',d[i:i+2])[0]:(struct.unpack(e+'HQQ',d[i+2:i+20])) for i in range(0,20*c,20)}
else: c=struct.unpack(e+'H',le(off,off+2))[0]; d=le(off+2,off+2+12*c); T={struct.unpack(e+'H',d[i:i+2])[0]:(struct.unpack(e+'HII',d[i+2:i+12])) for i in range(0,12*c,12)}
ty,cn,po=T[273]; z={4:4,16:8}[ty]; so=np.frombuffer(le(po,po+z*cn),e+{4:'u4',8:'u8'}[z])
dt=np.dtype(t).newbyteorder(e); s=dt.itemsize; L=W*s; x0=W//4
print(k,e,big,cn,np.unique(np.diff(so))[:3],flush=True)
ed=np.linspace(0,W//2,N+1).astype(int)
def linha(i):
    r=int((i+.5)*H/N)-1; a=int(so[r])+x0*s; b=int(so[r+J-1])+(x0+W//2)*s
    if so[r+J-1]-so[r]!=(J-1)*L: raise SystemExit('nao contiguo')
    q=le(a,b); m=sum(np.frombuffer(q,dt,W//2,offset=j*L).astype(np.float32) for j in range(J))/J
    return np.add.reduceat(m,ed[:-1])/np.diff(ed)
t0=time.time()
with ThreadPoolExecutor(20) as ex: o=np.stack(list(ex.map(linha,range(N))))
np.save(f'/tmp/w/lua_{k}.npy',o.astype(np.float32)); print(k,o.min(),o.max(),o.mean(),time.time()-t0)
