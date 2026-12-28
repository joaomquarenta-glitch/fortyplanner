# laco.py lista L A imagens cruza crf saida [filtro] : junta as partes, cruza o fim com o princípio e codifica em HEVC de 10 bits
import sys,subprocess,numpy as np,cv2
cv2.setNumThreads(2); l,L,A,V,C,crf,o=sys.argv[1],*map(int,sys.argv[2:6]),sys.argv[6],sys.argv[7]
p=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-f','concat','-safe','0','-i',l,'-vf','format=gbrp10le,format=rgb48le','-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=1<<26)
s=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{L}x{A}','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p10le','-c:v','libx265','-preset','veryfast','-crf',crf,'-x265-params','log-level=error:keyint=240:min-keyint=30:aq-mode=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited','-tag:v','hvc1','-movflags','+faststart',o],stdin=subprocess.PIPE)
n=L*A*6; le=lambda: np.frombuffer(p.stdout.read(n),'<u2').reshape(A,L,3)
ini=[le().copy() for _ in range(C)]          # as primeiras C imagens guardam-se para o fim
for k in range(V-C): s.stdin.write(le().tobytes())
for k in range(C):                            # o fim desfaz-se no princípio
    w=(k+1)/(C+1); w=w*w*(3-2*w); s.stdin.write(cv2.addWeighted(le(),1-w,ini[k],w,0).tobytes())
s.stdin.close(); s.wait(); p.kill(); print('feito',o)
