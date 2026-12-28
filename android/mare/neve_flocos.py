"""Neve que cai: flocos verdadeiros da filmagem 312663706 (Adobe Stock, gratuita), sobre preto, ao alto e a 60 imagens por segundo.
  python3 neve_flocos.py A B > fl/A.raw      imagens A a B (0 a 900, de 50 em 50), com as que faltam entre as 24 filmadas
  python3 neve_flocos.py laco > neve.raw     840 imagens de 1024x1864 em laço, que também se repetem para os lados e para baixo
Lê neve3.mov na pasta onde corre."""
import glob
import cv2,numpy as np,subprocess,sys
cv2.setNumThreads(1)
W,H=1920,1080
def le(ss,n): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(max(ss/ (24000/1001)-.002,0)),'-i','neve3.mov','-frames:v',str(n),'-vf','format=gray','-f','rawvideo','-'],capture_output=True).stdout,'u1').reshape(-1,H,W)
try: bg=np.load('bg3.npy')
except Exception:
    f=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','neve3.mov','-vf','select=not(mod(n\\,14)),format=gray','-fps_mode','passthrough','-f','rawvideo','-'],capture_output=True).stdout,'u1').reshape(-1,H,W);bg=np.percentile(f,30,axis=0).astype('f4');bg=cv2.GaussianBlur(bg,(0,0),6);np.save('bg3.npy',bg)
limpa=lambda f:np.clip(f.astype('f4')-bg-7,0,None)
def meio(A,B,al):
    # escolhe em cada sítio o andamento que junta melhor os flocos das duas imagens
    sA,sB=[cv2.resize(x,(W//2,H//2),interpolation=cv2.INTER_AREA) for x in(A,B)];best=np.full((H//2,W//2),-1e9,'f4');ch=np.zeros((H//2,W//2),'i4');vs=[(x,y) for x in range(8,28,1) for y in range(6,24,1)]
    for j,(vx,vy) in enumerate(vs):
        ta=np.float32([[1,0,-al*vx],[0,1,-al*vy]]);tb=np.float32([[1,0,(1-al)*vx],[0,1,(1-al)*vy]])
        a=cv2.warpAffine(sA,ta,(W//2,H//2),flags=cv2.WARP_INVERSE_MAP|1);b=cv2.warpAffine(sB,tb,(W//2,H//2),flags=cv2.WARP_INVERSE_MAP|1)
        c=cv2.blur(cv2.min(a,b)-.6*cv2.absdiff(a,b),(9,9));m=c>best;best[m]=c[m];ch[m]=j
    v=np.array(vs,'f4')[ch]*2;v=cv2.resize(cv2.medianBlur(v[...,0],3),(W,H),interpolation=cv2.INTER_NEAREST),cv2.resize(cv2.medianBlur(v[...,1],3),(W,H),interpolation=cv2.INTER_NEAREST)
    X,Y=np.meshgrid(np.arange(W,dtype='f4'),np.arange(H,dtype='f4'))
    return (1-al)*cv2.remap(A,X-al*v[0],Y-al*v[1],1)+al*cv2.remap(B,X+(1-al)*v[0],Y+(1-al)*v[1],1)
def rebate(f,W=1024,H=1864):
    f=f.astype('f4')
    for ax,n in((1,W),(0,H)):
        M=f.shape[ax]-n;r=np.sin((np.arange(M,dtype='f4')+.5)/M*np.pi/2)**2;r=r[None,:] if ax else r[:,None]
        a=f[:,:M] if ax else f[:M];b=f[:,n:] if ax else f[n:];g=(f[:,:n] if ax else f[:n]).copy();j=a*r+b*(1-r)
        if ax:g[:,:M]=j
        else:g[:M]=j
        f=g
    return f
if sys.argv[1]=='laco':
    N,C=840,60;fs=[np.memmap(x,'u1','r').reshape(-1,1920,1080) for x in sorted(glob.glob('fl/*.raw'))];q=lambda i:fs[i//50][i%50]
    for i in range(C,N+C):
        f=q(i).astype('f4')
        if i>=N:v=(i-N+1)/(C+1);f=f*(1-v)+q(i-N)*v
        sys.stdout.buffer.write((rebate(f)+.5).clip(0,255).astype('u1').tobytes())
    sys.exit()
a0,b0=int(sys.argv[1]),int(sys.argv[2]);i0=int(a0/2.5);F=le(i0,int(b0/2.5)+3-i0)
for t in range(a0,b0):
    x=t/2.5;i=int(x);al=x-i;A=limpa(F[i-i0]);f=A if al<.01 else meio(A,limpa(F[i-i0+1]),al)
    sys.stdout.buffer.write((f*1.6).clip(0,255).astype('u1').T.tobytes())
