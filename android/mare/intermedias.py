# intermedias.py ficheiro.npy k n : interpola o pedaço k de n para o dobro das imagens (laço fechado), cinzento, sem perdas -> <ficheiro>.k.mkv
import sys, subprocess, numpy as np
f,k,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); x=np.load(f,mmap_mode='r'); N,A,L=x.shape
a,b=N*k//n,N*(k+1)//n; P=4
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','gray','-s',f'{L}x{A}','-r','30','-i','-','-vf',f'format=yuv420p,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,trim=start_frame={2*P}:end_frame={2*P+2*(b-a)},setpts=PTS-STARTPTS,format=gray','-frames:v',str(2*(b-a)),'-threads','2','-c:v','ffv1','-level','3',f'{f}.{k}.mkv'],stdin=subprocess.PIPE)
for i in range(a-P,b+P): p.stdin.write(np.asarray(x[i%N]).tobytes())
p.stdin.close(); p.wait(); print(k,b-a)
