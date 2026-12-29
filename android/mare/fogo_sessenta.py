# fogo_sessenta.py entrada largura altura t0 t1 saida : 60 imagens/s por fluxo ótico, 10 bits, quase sem perdas. t0,t1 em segundos do filme. CORTE=l:a:x:y corta antes de mudar o tamanho
import os,sys,subprocess,numpy as np,cv2
from fractions import Fraction
cv2.setNumThreads(1)
f,L,A,t0,t1,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),float(sys.argv[5]),sys.argv[6]
fps=Fraction(subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=r_frame_rate','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip().strip(','))
i0=int(t0*fps); a=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-ss',str(float(max(0,i0-.4)/fps)),'-i',f,'-an','-vf',(f"crop={os.environ['CORTE']}," if os.environ.get('CORTE') else '')+f'scale={L}:{A}:flags=lanczos,format=gbrp10le,format=rgb48le','-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=1<<26)
s=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{L}x{A}','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv444p10le','-c:v','libx264','-preset','ultrafast','-qp','6','-threads','2',o],stdin=subprocess.PIPE)
n=L*A*6
def le():
    b=a.stdout.read(n); return np.frombuffer(b,'<u2').reshape(A,L,3) if len(b)==n else None
P=4; dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(0); dis.setPatchSize(12); dis.setPatchStride(4)
def peq(x):
    g=cv2.resize(x,(L//P,A//P),interpolation=cv2.INTER_AREA).max(2).astype('f4')/65535
    return (np.clip(cv2.GaussianBlur(g,(0,0),1.0)**.6*1.6,0,1)*255).astype('u1')
X,Y=np.meshgrid(np.arange(L,dtype='f4'),np.arange(A,dtype='f4'))
def grande(v): return cv2.resize(cv2.GaussianBlur(v,(0,0),2),(L,A),interpolation=cv2.INTER_LINEAR)*P
x=le(); y=le(); i=i0; feito=None; px,py=peq(x),peq(y)
for k in range(round(t0*60),round(t1*60)):
    p=k/60*float(fps)
    while p>=i+1-1e-9:
        x,px=y,py; y=le(); i+=1
        if y is None: y=x
        py=peq(y); feito=None
    w=p-i
    if w<.02: r=x
    elif w>.98: r=y
    else:
        if feito is None: feito=grande(dis.calc(px,py,None)),grande(dis.calc(py,px,None))
        ab,ba=feito
        u=cv2.remap(x,X-ab[...,0]*w,Y-ab[...,1]*w,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        v=cv2.remap(y,X-ba[...,0]*(1-w),Y-ba[...,1]*(1-w),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        r=cv2.addWeighted(u,1-w,v,w,0)
    s.stdin.write(r.tobytes())
s.stdin.close(); s.wait(); a.kill(); print(o,k)
