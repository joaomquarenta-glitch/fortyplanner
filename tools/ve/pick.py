import pickle,random,collections
from cats import *
pos,neg,sp=pickle.load(open('lab.pkl','rb')); random.seed(11)
allL=set(l for v in pos.values() for l in v); print('faltam',{c:sorted((P|A)-allL)[:12] for c,(P,A) in C.items()},sorted(HARD-allL))
Q={'test':(1300,45,5000),'validation':(300,12,2500)}; sel={}
for s,(np_,nh,nr) in Q.items():
    ids=[i for i in pos if sp[i]==s]; random.shuffle(ids); ch=set(ids[:nr])
    by=collections.defaultdict(list)
    for i in ids:
        for l in pos[i]: by[l].append(i)
    for c,(P,A) in C.items():
        k=0; ls=[by[l] for l in P if by[l]]; t=0; got=set()
        while len(got)<np_ and t<400:
            for l in ls:
                if t<len(l): got.add(l[t])
                if len(got)>=np_: break
            t+=1
        ch|=got
    for l in HARD: ch|=set(by[l][:nh])
    sel[s]=ch; print(s,len(ch))
open('oi.txt','w').write('\n'.join(f'{s}/{i}' for s in sel for i in sorted(sel[s])))
