import csv,collections,pickle
N={r['LabelName']:r['DisplayName'] for r in csv.DictReader(open('cls.csv'))}
pos=collections.defaultdict(set); neg=collections.defaultdict(set); sp={}
for f,s in(('vl.csv','validation'),('tl.csv','test')):
    for r in csv.reader(open(f)):
        if r[0]=='ImageID': continue
        sp[r[0]]=s; (pos if float(r[3])>.5 else neg)[r[0]].add(N.get(r[2],r[2]))
pickle.dump((dict(pos),dict(neg),sp),open('lab.pkl','wb'))
c=collections.Counter(l for v in pos.values() for l in v); print(len(sp)); 
print(', '.join(f'{l}:{n}' for l,n in c.most_common(900)))
