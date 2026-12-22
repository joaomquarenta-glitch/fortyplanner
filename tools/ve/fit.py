import numpy as np,pickle,json,sys
from cats import *
pos,neg,sp=pickle.load(open('lab.pkl','rb'))
d=np.load('q8.npz'); X=np.clip(np.round(d['X']*400),-127,127).astype(np.float32)/127; L=d['L']
val=np.array([x.startswith('validation') for x in L]); ids=[x.split('/')[1] for x in L]
Y=np.array([rot(pos[i],0) for i in ids]); cs=list(C)
hard=np.array([bool(pos[i]&(ART|HARD)) for i in ids])
def fit(X,y,l2=2e-3,it=400):
    n=len(y); w=np.zeros(X.shape[1]+1); A=np.c_[X,np.ones(n)]; pw=np.where(y==1,.5/max(1,(y==1).sum()),.5/(y==0).sum())
    # L-BFGS simples via scipy? Newton com matriz 513x513
    for _ in range(25):
        p=1/(1+np.exp(-A@w)); g=A.T@(pw*(p-y))+l2*np.r_[w[:-1],0]; H=(A*(pw*p*(1-p))[:,None]).T@A+np.diag(np.r_[np.full(X.shape[1],l2),1e-9]); s=np.linalg.solve(H,g); w-=s
        if np.abs(s).max()<1e-5: break
    return w
def ap(s,y): o=np.argsort(-s); y=y[o]; return (np.cumsum(y)/np.arange(1,len(y)+1))[y==1].mean()
import os
if __name__=='__main__':
    for l2 in (1e-4,3e-4,1e-3,3e-3):
        r=[]
        for k,c in enumerate(cs):
            t=(~val)&(Y[:,k]>=0); v=val&(Y[:,k]>=0); w=fit(X[t],Y[t,k],l2); s=X[v]@w[:-1]+w[-1]; r.append(f'{c} {ap(s,Y[v,k]):.3f}')
        print(l2,r)
