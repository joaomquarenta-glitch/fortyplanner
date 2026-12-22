import pickle,json,numpy as np
W=pickle.load(open('W.pkl','rb'))
json.dump({'categorias':[{'id':c,'b':round(float(w[-1]-t),4),'w':[round(float(x)/127,5) for x in w[:-1]]} for c,(w,t) in W.items()]},open('../../ve/categorias.json','w'),separators=(',',':'))
