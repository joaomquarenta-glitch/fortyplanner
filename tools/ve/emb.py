import sys,os,numpy as np,time
from clip import *
L=[x for x in open('oi.txt').read().split() if os.path.exists(f'oi/{x}.jpg')]; mod=sys.argv[1]; t=time.time()
X=imgs([f'oi/{x}.jpg' for x in L],mod); np.savez(sys.argv[2],X=X,L=np.array(L)); 
c=sorted(os.listdir('coco')); np.savez(sys.argv[2]+'c',X=imgs(['coco/'+x for x in c],mod),L=np.array(c)); print(X.shape,time.time()-t)
