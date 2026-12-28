# fogo_festa.py n crf : junta as partes de cada festa (0 a 3) e codifica em HEVC de 10 bits.
# Na pasta F: B.txt e C.txt (listas do ffmpeg com as filmagens já a 60 imagens/s, de fogo_sessenta.py), placa.npy (a água sem festa) e centro.npy (o centro do estouro de C).
import os,sys,subprocess,numpy as np,cv2
cv2.setNumThreads(2); n,crf=int(sys.argv[1]),sys.argv[2]; L,A,V=1560,2774,1452; F=os.environ.get('PASTA','.')+'/'
class Le:
    def __init__(s,l,W,H,ini):
        s.W,s.H=W,H; s.p=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-f','concat','-safe','0','-i',F+l,'-vf',f"trim=start_frame={ini},setpts=PTS-STARTPTS,format=gbrp10le,format=rgb48le",'-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=1<<26)
    def __call__(s):
        b=s.p.stdout.read(s.W*s.H*6); return np.frombuffer(b,'<u2').reshape(s.H,s.W,3) if len(b)==s.W*s.H*6 else None
def B(ini): return Le('B.txt',L,A,ini)
def screen(a,b): return cv2.addWeighted(a,1,cv2.multiply(b,cv2.bitwise_not(a),scale=1/65535),1,0)
def apaga(k,total,dura): # 1 até faltarem «dura» imagens, depois desce
    f=total-k; return 1 if f>=dura else float(np.sin(np.pi/2*max(0,f)/dura)**2)
# (leitor, imagens que tem, entra na volta, espelho, escala da luz)
if n==0: ev=[(lambda:Le('C.txt',3072,1728,0),366,126,0,.80,.55,.30),(lambda:Le('C.txt',3072,1728,0),366,500,1,.42,.30,.42),(lambda:Le('C.txt',3072,1728,0),366,852,1,.62,.36,.24),(lambda:Le('C.txt',3072,1728,0),366,1180,0,.36,.70,.38)]
elif n==1: ev=[(lambda:B(852),684,0,0),(lambda:B(852),684,726,1)]
elif n==2: ev=[(lambda:B(0),1536,0,0)]
else: ev=[(lambda:B(0),1536,0,0),(lambda:B(0),1536,726,1)]
if n==0: placa=np.load(F+'placa.npy')
o=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{L}x{A}','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p10le','-c:v','libx265','-preset','veryfast','-crf',crf,'-x265-params','log-level=error:keyint=240:min-keyint=30:aq-mode=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited','-tag:v','hvc1','-movflags','+faststart',F+f'f{n}.mp4'],stdin=subprocess.PIPE)
def poe(x,e): # estouro da outra filmagem na tela do filme
    _,_,_,esp,z,cx,cy=e; M=np.float32([[z,0,cx*L-z*CX],[0,z,cy*A-z*CY]]); return cv2.warpAffine(x,M,(L,A),flags=cv2.INTER_AREA)
if n==0: CX,CY=np.load(F+'centro.npy')
ativos=[]
for e in ev: # o que passa do fim da volta entra no princípio
    ativos.append([e,None,0])
    if e[2]+e[1]>V: ativos.append([(e[0],e[1],e[2]-V)+tuple(e[3:]),None,0])
for k in range(V):
    q=placa.copy() if n==0 else np.zeros((A,L,3),'u2')
    for a in ativos:
        e=a[0]; i=k-e[2]
        if not 0<=i<e[1]: continue
        if a[1] is None:
            a[1]=e[0]()
            for _ in range(i): a[1]()
        x=a[1]()
        if x is None: continue
        if n==0: x=poe(x,e)
        if e[3]: x=x[:,::-1].copy() if n else x
        w=apaga(i,e[1],84 if n!=1 else 80)
        if w<1: x=(x*w).astype('u2')
        q=screen(q,x)
    o.stdin.write(q.tobytes())
o.stdin.close(); o.wait(); print('feito',n)
