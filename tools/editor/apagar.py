import torch, torch.nn as nn, torch.nn.functional as F, math, numpy as np
N=64; M=N//2+1
n=torch.arange(N).float(); k=torch.arange(M).float()
def cs(a,b): t=2*math.pi*torch.outer(a,b)/N; return torch.cos(t)/math.sqrt(N),torch.sin(t)/math.sqrt(N)
Ch,Sh=cs(n,n); Cw,Sw=cs(n,k)  # w: N x M
peso=torch.full((M,),2.); peso[0]=1; peso[-1]=1
class FU(nn.Module):
    def __init__(s,c):
        super().__init__(); s.conv_layer=nn.Conv2d(2*c,2*c,1,bias=False); s.bn=nn.BatchNorm2d(2*c); s.c=c
        for a,b in dict(Ch=Ch,Sh=Sh,Cw=Cw,Sw=Sw,Cwi=(Cw*peso).T.contiguous(),Swi=(Sw*peso).T.contiguous()).items(): s.register_buffer(a,b.clone(),persistent=False)
    def forward(s,x):
        a=x@s.Cw; b=x@s.Sw                         # linhas: a - i b
        re=s.Ch@a-s.Sh@b; im=-(s.Sh@a)-(s.Ch@b)
        z=torch.stack([re,im],2).reshape(1,2*s.c,N,M)
        z=F.relu(s.bn(s.conv_layer(z))).reshape(1,s.c,2,N,M); re=z[:,:,0]; im=z[:,:,1]
        a=s.Ch@re-s.Sh@im; b=s.Sh@re+s.Ch@im       # inversa nas colunas
        return a@s.Cwi-b@s.Swi
class ST(nn.Module):
    def __init__(s,i,o):
        super().__init__(); s.conv1=nn.Sequential(nn.Conv2d(i,o//2,1,bias=False),nn.BatchNorm2d(o//2),nn.ReLU()); s.fu=FU(o//2); s.conv2=nn.Conv2d(o//2,o,1,bias=False)
    def forward(s,x): x=s.conv1(x); return s.conv2(x+s.fu(x))
class FFC(nn.Module):
    def __init__(s,il,ig,ol,og,k,st,p):
        super().__init__(); c=lambda i,o: nn.Conv2d(i,o,k,st,p,bias=False,padding_mode='reflect' if p else 'zeros')
        if il and ol: s.convl2l=c(il,ol)
        if il and og: s.convl2g=c(il,og)
        if ig and ol: s.convg2l=c(ig,ol)
        if ig and og: s.convg2g=ST(ig,og)
class B(nn.Module):
    def __init__(s,il,ig,ol,og,k,st,p):
        super().__init__(); s.ffc=FFC(il,ig,ol,og,k,st,p); s.g=(ig,og); s.bn_l=nn.BatchNorm2d(ol)
        if og: s.bn_g=nn.BatchNorm2d(og)
    def forward(s,l,g=None):
        f=s.ffc; ol=f.convl2l(l); og=None
        if s.g[1]: og=f.convl2g(l)
        if s.g[0]: ol=ol+f.convg2l(g); og=og+f.convg2g(g)
        return F.relu(s.bn_l(ol)), (F.relu(s.bn_g(og)) if s.g[1] else None)
class R(nn.Module):
    def __init__(s): super().__init__(); s.conv1=B(128,384,128,384,3,1,1); s.conv2=B(128,384,128,384,3,1,1)
    def forward(s,l,g): a,b=s.conv1(l,g); a,b=s.conv2(a,b); return l+a,g+b
class L(nn.Module):
    def __init__(s):
        super().__init__(); I=nn.Identity
        s.model=nn.ModuleList([I(),B(4,0,64,0,7,1,0),B(64,0,128,0,3,2,1),B(128,0,256,0,3,2,1),B(256,0,128,384,3,2,1)]+[R() for _ in range(18)]+[I()]+sum([[nn.ConvTranspose2d(a,a//2,3,2,1,1),nn.BatchNorm2d(a//2),I()] for a in (512,256,128)],[])+[I(),nn.Conv2d(64,3,7)])
    def forward(s,x):
        m=s.model; l=F.pad(x,(3,)*4,mode='reflect'); g=None
        for i in range(1,5): l,g=m[i](l,g) if i>1 else m[i](l)
        for i in range(5,23): l,g=m[i](l,g)
        x=torch.cat([l,g],1)
        for i in (24,27,30): x=F.relu(m[i+1](m[i](x)))
        return torch.sigmoid(m[34](F.pad(x,(3,)*4,mode='reflect')))
j=torch.jit.load('big-lama.pt',map_location='cpu').eval()
sd={k[10:]:v for k,v in j.state_dict().items() if k.startswith('generator.')}
net=L().eval(); r=net.load_state_dict(sd,strict=False); print('faltam',r.missing_keys[:5],'a mais',r.unexpected_keys[:5])
x=torch.rand(1,3,512,512); m=torch.zeros(1,1,512,512); m[:,:,100:200,150:300]=1
with torch.no_grad():
    y=net(torch.cat([x*(1-m),m],1)); y0=j(x,m); print('erro',((y*m+x*(1-m))-y0).abs().max())
torch.onnx.export(net,torch.cat([x*(1-m),m],1),'lama.onnx',input_names=['x'],output_names=['y'],opset_version=17)
