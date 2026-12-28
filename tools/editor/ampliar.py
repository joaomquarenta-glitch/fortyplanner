import torch, torch.nn as nn
class SR(nn.Module):
    def __init__(s,n=32,f=64,u=4):
        super().__init__(); s.u=u; s.body=nn.ModuleList([nn.Conv2d(3,f,3,1,1),nn.PReLU(f)])
        for _ in range(n): s.body.append(nn.Conv2d(f,f,3,1,1)); s.body.append(nn.PReLU(f))
        s.body.append(nn.Conv2d(f,3*u*u,3,1,1)); s.up=nn.PixelShuffle(u)
    def forward(s,x):
        o=x
        for l in s.body: o=l(o)
        return s.up(o)+nn.functional.interpolate(x,scale_factor=s.u,mode='nearest')
for nome in ['realesr-general-x4v3','realesr-general-wdn-x4v3']:
    m=SR(); m.load_state_dict(torch.load(nome+'.pth',map_location='cpu',weights_only=True)['params']); m.eval()
    torch.onnx.export(m,torch.rand(1,3,64,64),nome+'.onnx',input_names=['x'],output_names=['y'],opset_version=17,dynamic_axes={'x':{0:'n',2:'h',3:'w'},'y':{0:'n',2:'H',3:'W'}})
j=torch.jit.load('migan_traced.pt',map_location='cpu').eval()
x=torch.rand(1,4,512,512)
with torch.no_grad(): print(j(x).shape)
torch.onnx.export(j,x,'migan.onnx',input_names=['x'],output_names=['y'],opset_version=17)
