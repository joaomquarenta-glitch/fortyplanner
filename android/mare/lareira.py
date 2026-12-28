# lareira.py : faz base.npy (o fogo sem chamas, para brasas.webp) e flama.npy (só as chamas, laço de 408 imagens).
# Correr na pasta com 366569606.mov e 336000748.mov (Adobe Stock gratuito). Depois: intermedias.py para 60 imagens por segundo e ffmpeg (HEVC, 14 Mbit/s).
import subprocess, numpy as np
from PIL import Image
L,A=1472,1080
def le(f,vf,fmt,c):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',vf+',format='+fmt,'-fps_mode','passthrough','-f','rawvideo','-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,np.uint8).reshape((-1,A,L)+((3,) if c else ()))
x=le('366569606.mov',f"select='not(mod(n,6))',crop=2944:2160:480:0,scale={L}:{A}:flags=lanczos",'rgb24',1)
print(x.shape)
b=np.empty(x.shape[1:],np.uint8); m=b.copy()
for i in range(0,A,40):
    s=np.sort(x[:,i:i+40],0); b[i:i+40]=s[int(len(s)*.06)]; m[i:i+40]=s[len(s)//2]
np.save('base.npy',b); Image.fromarray(np.concatenate([b,m],1)).resize((1472,540)).save('base.jpg')

L,A,B=1472,1080,864; N,C=408,30
base=np.load('base.npy').astype('f4'); W=np.array([.3,.55,.15],'f4'); bl=(base@W)
def abre(f,vf): return subprocess.Popen(['ffmpeg','-v','error','-i',f,'-vf',vf+',format=rgb24','-fps_mode','passthrough','-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=1<<24).stdout
a=abre('366569606.mov',f'crop=2944:2160:480:0,scale={L}:{A}:flags=lanczos'); b=abre('336000748.mov',f'trim=start_frame=150:end_frame={150+N+C},scale={L}:828:flags=lanczos,pad={L}:{B}:0:0')
out=np.empty((N+C,A+B,L),np.uint8)
for i in range(N+C):
    x=np.frombuffer(a.read(L*A*3),np.uint8).reshape(A,L,3).astype('f4'); y=np.frombuffer(b.read(L*B*3),np.uint8).reshape(B,L,3).astype('f4')
    out[i,:A]=np.clip(x@W-bl-2,0,255); out[i,A:]=np.clip(y@np.array([.55,.35,.10],'f4')-3,0,255)
for i in range(C):
    t=(i+.5)/C; out[i]=(out[i]*t+out[N+i]*(1-t)).astype(np.uint8)
np.save('flama.npy',out[:N]); print(out[:N].mean((1,2))[::40])
Image.fromarray(out[200]).resize((736,972)).save('fl.jpg')
