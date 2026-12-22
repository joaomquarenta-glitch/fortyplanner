from fit import *
from PIL import Image,ImageDraw
rng=np.random.default_rng(3); fold=rng.integers(0,4,len(L)); W={}
def th(k):
    y=Y[:,k]; cv=np.full(len(L),np.nan)
    for f in range(4):
        t=(~val)&(y>=0)&(fold!=f); h=(~val)&(fold==f); w=fit(X[t],y[t],3e-4); cv[h]=X[h]@w[:-1]+w[-1]
    t=(~val)&(y>=0); return fit(X[t],y[t],3e-4),np.quantile(cv[(~val)&(y==0)],.999 if cs[k]=='retratos' else .998 if k else .9985)
if __name__=='__main__':
  for k,c in enumerate(cs): W[c]=th(k)
  pickle.dump(W,open('W.pkl','wb'))
else: W=pickle.load(open('W.pkl','rb'))
def folha(idx,nome,S,n=10):
    a=150; im=Image.new('RGB',(n*a,((len(idx)+n-1)//n)*(a+12)),'white'); d=ImageDraw.Draw(im)
    for j,i in enumerate(idx):
        t=Image.open(f'oi/{L[i]}.jpg'); t.thumbnail((a-4,a-4)); im.paste(t,(j%n*a,j//n*(a+12))); d.text((j%n*a,j//n*(a+12)+a-2),f'{S[i]:.1f}',fill='black')
    im.save(nome)
Sc={c:X@W[c][0][:-1]+W[c][0][-1]-W[c][1] for c in cs}
if __name__=="__main__":
  S=Sc['animais']; y=Y[:,0]
  fp=np.where(val&(y==0)&(S>=0))[0]; am=np.where(val&(y<0)&(S>=0))[0]; p=val&(y==1); print('reais',p.sum(),'rec',(S[p]>=0).mean(),'fp',len(fp),'de',(val&(y==0)).sum(),W['animais'][1]); folha(np.r_[fp,am][:60],'/tmp/a1.png',S)
  r=[]
  for c in cs[1:]:
      k=cs.index(c); r+=list(np.where(val&(Y[:,k]==0)&(Sc[c]>=0))[0][:10]); print(c,len(np.where(val&(Y[:,k]==0)&(Sc[c]>=0))[0]))
  print(len(r)); folha(r,'/tmp/a2.png',S)
  