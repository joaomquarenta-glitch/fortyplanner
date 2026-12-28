// O motor do editor de fotografias (js/editor.js): tudo o que mexe em pixéis corre na placa gráfica do aparelho (WebGL2).
// A fotografia nunca é alterada: cada ajuste é um número na receita e a imagem é refeita a partir da original.
//   passo 1  geometria, ajustes (gerais e por máscara), cor, filtro, fundo
//   passo 2  efeitos que precisam da imagem já pronta (grão, vinheta, película, artísticos)
export const NUMS = ['exp', 'con', 'alt', 'som', 'bra', 'pre', 'temp', 'tint', 'sat', 'vib', 'tex', 'cla', 'nev', 'nit', 'rui', 'sua', 'des', 'tom', 'tomk', 'mat'];
export const MAXM = 8; // máscaras ao mesmo tempo
const LADO = 1024; // lado maior das máscaras e do desfoque
const CAMADAS = MAXM + 1; // a última é a do assunto (fundo e desfoque)

const VS = `#version 300 es
out vec2 q; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); q=vec2(p.x,p.y); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const CAB = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D; in vec2 q; out vec4 o;
const vec3 Y=vec3(.2126,.7152,.0722);
float az(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`;

const F1 = CAB + `
uniform sampler2D uSrc,uGuia,uMole,uDesf,uDef,uCurva,uFundo; uniform sampler2DArray uMasc; uniform sampler3D uLut;
uniform mat3 uM; uniform vec4 uV; uniform vec2 uTam; uniform vec4 uG[5],uL[40]; uniform int uN; uniform float uOp[8];
uniform vec4 uHsl[8],uGr[3]; uniform vec3 uAr; uniform float uBal,uPb,uLutK,uTemDef,uTemHsl,uTemGr,uBrilho,uHalo,uAbe; uniform int uDesfM,uFundoM; uniform vec4 uForma,uCorA,uCorB; uniform float uAsp,uVer;
vec3 lin(vec3 c){ return mix(c/12.92,pow((max(c,0.)+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 gam(vec3 c){ c=max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 lab(vec3 c){ vec3 m=pow(max(mat3(.4122214708,.2119034982,.0883024619,.5363325363,.6806995451,.2817188376,.0514459929,.1073969566,.6299787005)*c,0.),vec3(1./3.));
  return mat3(.2104542553,1.9779984951,.0259040371,.7936177850,-2.4285922050,.7827717662,-.0040720468,.4505937099,-.8086757660)*m; }
vec3 rgb(vec3 l){ vec3 m=mat3(1.,1.,1.,.3963377774,-.1055613458,-.0894841775,.2158037573,-.0638541728,-1.2914855480)*l; m=m*m*m;
  return mat3(4.0767416621,-1.2684380046,-.0041960863,-3.3077115913,2.6097574011,-.7034186147,.2309699292,-.3413193965,1.7076147010)*m; }
const float CH[8]=float[8](.51,.96,1.83,2.48,3.40,4.45,5.24,6.02);
float P(float a[20],int i){ return a[i]; }
void main(){
  vec2 s=uV.xy+vec2(q.x,1.-q.y)*uV.zw; vec3 h=uM*vec3(s,1.); vec2 u=h.xy/h.z;
  vec2 b=max(fwidth(u)*.75,vec2(1e-5)); vec2 d2=smoothstep(-1.4*b,vec2(0.),u)*smoothstep(-1.4*b,vec2(0.),1.-u); float dentro=d2.x*d2.y;
  if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) dentro=0.;
  if(dentro<=0.){ o=vec4(0.); return; }
  if(uTemDef>.5) u+=texture(uDef,u).xy;
  vec2 px=max(1./uTam,fwidth(u));
  float a[20]; for(int i=0;i<20;i++) a[i]=uG[i/4][i%4];
  float mk[8]; for(int j=0;j<8;j++) mk[j]=0.;
  for(int j=0;j<uN;j++){ float m=texture(uMasc,vec3(u,float(j))).r*uOp[j]; mk[j]=m; for(int i=0;i<20;i++) if(i!=17&&i!=18) a[i]+=uL[j*5+i/4][i%4]*m; }
  vec3 c=texture(uSrc,u,-.6).rgb;
  if(uAbe>0.){ vec2 r=(u-.5)*uAbe*.012; c.r=texture(uSrc,u-r).r; c.b=texture(uSrc,u+r).b; }
  // ruído, nitidez e pele: vizinhos da fotografia original
  if(a[14]>.001){ vec3 t=vec3(0.); float w=0.; float sg=.02+.1*a[14]; float l0=dot(c,Y);
    for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec3 v=texture(uSrc,u+vec2(x,y)*px*(1.+a[14])).rgb; float dl=(dot(v,Y)-l0)/sg; float k=exp(-float(x*x+y*y)*.18-dl*dl*.5); t+=v*k; w+=k; }
    t/=w; vec3 cr=t-dot(t,Y); float l=mix(l0,dot(t,Y),min(1.,a[14]*1.1)); c=l+mix(c-l0,cr,min(1.,a[14]*2.)); }
  vec3 viz=vec3(0.);
  if(abs(a[13])>.001||a[15]>.001) viz=(texture(uSrc,u+px*vec2(1.,0.)).rgb+texture(uSrc,u-px*vec2(1.,0.)).rgb+texture(uSrc,u+px*vec2(0.,1.)).rgb+texture(uSrc,u-px*vec2(0.,1.)).rgb
    +.7*(texture(uSrc,u+px).rgb+texture(uSrc,u-px).rgb+texture(uSrc,u+px*vec2(1.,-1.)).rgb+texture(uSrc,u+px*vec2(-1.,1.)).rgb))/6.8;
  vec3 fino=c-viz;
  vec4 g=texture(uGuia,u); vec3 mole=texture(uMole,u).rgb;
  if(a[15]>.001){ float l=dot(c,Y),bs=g.z*l+g.w; vec3 lisa=c+(bs-l)*.92; lisa=mix(lisa,dot(lisa,Y)+(mole-dot(mole,Y)),.3)+fino*.45; c=mix(c,lisa,min(1.,a[15])); }
  if(abs(a[13])>.001){ float e=dot(fino,Y); c+=clamp(e*a[13]*2.6,-.16,.16); }
  // desfoque: fundo, círculo ou linha
  float suj=1.; if(uDesfM==1||uFundoM>0) suj=texture(uMasc,vec3(u,8.)).r;
  if(uDesfM>0){ float w; if(uDesfM==1) w=1.-suj; else { vec2 z=(s-uForma.xy)*vec2(uAsp,1.); float r=uDesfM==2?length(z):abs(-z.x*sin(uForma.w)+z.y*cos(uForma.w)); w=smoothstep(uForma.z*.6,uForma.z*1.5,r); }
    c=mix(c,texture(uDesf,u).rgb,smoothstep(.02,.95,w)); }
  if(a[16]>.001) c=mix(c,mole,clamp(a[16]*1.6,0.,1.));
  // luz, em espaço linear
  vec3 l=lin(c)*exp2(a[0]*2.6);
  float te=a[6],ti=a[7]; vec3 gn=vec3(1.+te*.42-ti*-.10,1.-ti*.26+abs(te)*.02,1.-te*.42+ti*.10); gn=max(gn,.05); l*=gn/dot(gn,Y);
  vec3 alto=max(l-.75,0.); l=min(l,.75)+alto/(1.+alto*1.15*step(.0001,a[0])); c=gam(l);
  // tons: a base preserva as arestas, por isso não aparecem halos
  float L=dot(c,Y), B=clamp(g.x*L+g.y,0.,1.2), Bs=g.z*L+g.w; if(a[0]!=0.||te!=0.||ti!=0.) { float r0=dot(texture(uSrc,u,-.6).rgb,Y); B=clamp((g.x*r0+g.y)*(L+.02)/(r0+.02),0.,1.2); Bs=(g.z*r0+g.w)*(L+.02)/(r0+.02); }
  float B1=min(B,1.); float nB=B1; float sb=a[3],hi=a[2];
  nB+=sb*(sb>0.?1.9:.9)*B1*pow(1.-B1,3.4)*1.15; nB+=hi*(hi<0.?1.5:.9)*(1.-nB)*pow(clamp(nB,0.,1.),3.)*1.05;
  float nL=L+(nB-B1); nL+=a[11]*(L-B)*1.15*smoothstep(0.,.25,B1)*smoothstep(1.02,.7,B1); nL+=a[10]*(L-Bs)*1.5;
  nL=max(nL,0.); c=mix(c+(nL-L),c*(nL+.01)/(L+.01),.62);
  if(abs(a[12])>.001){ float n=a[12]; float es=min(min(mole.r,mole.g),mole.b); es=min(es,min(c.r,min(c.g,c.b))+.16); if(n>0.){ float t=1.-n*.78*clamp(es,0.,1.); c=(c-uAr)/t+uAr; float y=dot(c,Y); c=y+(c-y)*(1.+n*.18); } else c=mix(c,uAr*.96,-n*(.25+.5*es)); }
  c+=a[4]*.30*c*c*(a[4]>0.?1.:.8); c+=a[5]*.17*pow(clamp(1.-c,0.,1.),vec3(4.));
  vec3 k=clamp(c,0.,1.); c+=a[1]*.88*(k*k*(3.-2.*k)-k);
  // cor
  c=max(c,0.); float y0=dot(c,Y); float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sa=mx>0.?(mx-mn)/mx:0.;
  float pele=smoothstep(.0,.12,c.r-c.g)*smoothstep(.0,.1,c.g-c.b); c=y0+(c-y0)*max(0.,(1.+a[8])*(1.+a[9]*(1.-sa)*(1.-.55*pele*step(0.,a[9]))*1.25));
  if(uTemHsl>.5||uTemGr>.5||a[19]!=0.){ vec3 t=lab(lin(clamp(c,0.,1.5))); float C=length(t.yz),H=atan(t.z,t.y); if(H<0.) H+=6.2831853;
    if(uTemHsl>.5){ float w=0.; vec3 m=vec3(0.); for(int i=0;i<8;i++){ float d=abs(H-CH[i]); d=min(d,6.2831853-d); float r=exp(-d*d*4.2); m+=uHsl[i].xyz*r; w+=r; } m/=max(w,1e-4); float f=smoothstep(.0,.07,C); H+=m.x*.7*f; C*=max(0.,1.+m.y*f); t.x*=1.+m.z*.42*f; }
    H+=a[19]*3.1415927; t.yz=C*vec2(cos(H),sin(H));
    if(uTemGr>.5){ float x=clamp(t.x+uBal*.25,0.,1.); float ws=pow(1.-x,1.6),wh=pow(x,2.2),wm=clamp(1.-ws-wh,0.,1.)*1.3; t.yz+=uGr[0].xy*ws+uGr[1].xy*wm+uGr[2].xy*wh; t.x+=uGr[0].z*ws*.25*smoothstep(0.,.2,t.x+.1)+uGr[1].z*wm*.22+uGr[2].z*wh*.2; }
    c=gam(rgb(t)); }
  for(int j=0;j<uN;j++){ float kk=uL[j*5+4].z*mk[j]; if(kk>.001){ float tm=uL[j*5+4].y*6.2831853; vec3 t=lab(lin(clamp(c,0.,1.))); float f=.03+.13*smoothstep(0.,.35,t.x)*smoothstep(1.02,.6,t.x); t.yz=mix(t.yz,f*vec2(cos(tm),sin(tm))*1.25,kk*.85); c=gam(rgb(t)); } }
  c=clamp(c,0.,1.);
  c=vec3(texture(uCurva,vec2(c.r*.99902+.00049,.5)).r,texture(uCurva,vec2(c.g*.99902+.00049,.5)).g,texture(uCurva,vec2(c.b*.99902+.00049,.5)).b);
  if(uPb>0.) c=mix(c,vec3(dot(c,vec3(.32,.56,.12))),uPb);
  if(uLutK>0.) c=mix(c,texture(uLut,c*(32./33.)+.5/33.).rgb,uLutK);
  if(uBrilho>0.){ vec3 v=smoothstep(.45,1.,mole)*mole; c=1.-(1.-c)*(1.-v*uBrilho*.75); c=mix(c,1.-(1.-c)*(1.-mole*.35),uBrilho*.35); }
  if(uHalo>0.){ float v=smoothstep(.55,.95,dot(mole,Y)); c=1.-(1.-c)*(1.-vec3(1.,.28,.1)*v*uHalo*.6*(1.-dot(c,Y)*.6)); }
  float al=dentro; c=clamp(c,0.,1.);
  if(uFundoM>0){ float m=smoothstep(.06,.94,suj); if(uFundoM==1) al*=m; else { vec3 f=uFundoM==2?uCorA.rgb:uFundoM==3?mix(uCorA.rgb,uCorB.rgb,smoothstep(0.,1.,s.y)):texture(uFundo,vec2(s.x*uCorA.x+uCorA.z,s.y*uCorA.y+uCorA.w)).rgb; c=mix(f,c,m); } }
  if(uVer>=0.){ float m=texture(uMasc,vec3(u,uVer)).r; c=mix(c,mix(vec3(1.,.18,.3),c,.4),m); }
  o=vec4(c*al,al);
}`;

// Passo 2. uE = número do efeito; uK = força; t = segunda força. As contas são no espaço da fotografia pronta (s).
const F2 = CAB + `
uniform sampler2D uT,uDupla; uniform vec4 uV; uniform vec2 uOut; uniform int uE; uniform float uK,uK2,uVin,uVinM,uGrao,uGraoT,uFuga,uFugaT,uSem,uDuplaK; uniform int uDuplaM; uniform vec3 uC1,uC2; uniform float uAntes;
vec4 le(vec2 s){ vec2 p=(s-uV.xy)/uV.zw; return texture(uT,vec2(p.x,1.-p.y)); }
vec3 lum(vec3 c){ return vec3(dot(c,Y)); }
float rn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+1.),f.x),f.y); }
void main(){
  vec2 s=uV.xy+vec2(q.x,1.-q.y)*uV.zw; vec2 A=vec2(uOut.x/uOut.y,1.); vec2 e=1./uOut; vec4 v=le(s); vec3 c=v.rgb; float m=max(uOut.x,uOut.y);
  if(uE==1){ float n=mix(160.,26.,uK2)*min(A.x,1./A.x+.0)*1.; vec2 z=vec2(uOut.x/m,uOut.y/m)*mix(170.,28.,uK2); v=le((floor(s*z)+.5)/z); c=mix(c,v.rgb,uK); }
  else if(uE==2){ float a=.785,n=mix(230.,70.,uK2); vec2 z=s*uOut/m; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 w=R*z*n; vec2 g=fract(w)-.5; vec2 ce=(transpose(R)*((floor(w)+.5)/n))*m/uOut; float l=dot(le(ce).rgb,Y); float r=sqrt(1.-l)*.72; float aa=fwidth(w.x); float t=smoothstep(r-aa,r+aa,length(g)); c=mix(c,mix(uC2,uC1,t),uK); }
  else if(uE==3){ float d=uK*.02; float b=step(.86,az(vec2(floor(s.y*28.),uSem)))*(az(vec2(floor(s.y*28.),uSem+3.))-.5)*uK*.16; c=vec3(le(s+vec2(b+d,0.)).r,le(s+vec2(b,0.)).g,le(s+vec2(b-d,0.)).b); c*=1.-.12*uK*step(.5,fract(s.y*uOut.y/6.)); }
  else if(uE==4){ vec2 p=(1.+uK2*1.5)*max(vec2(1.),uOut/1600.)/uOut; float gx=0.,gy=0.; for(int i=-1;i<=1;i++){ float w=2.-abs(float(i)); gx+=w*(dot(le(s+p*vec2(1,i)).rgb,Y)-dot(le(s+p*vec2(-1,i)).rgb,Y)); gy+=w*(dot(le(s+p*vec2(i,1)).rgb,Y)-dot(le(s+p*vec2(i,-1)).rgb,Y)); } float g=1.-clamp(length(vec2(gx,gy))*1.7,0.,1.); float l=dot(c,Y); vec2 z=s*uOut/m*900.; float h=smoothstep(.2,.8,.5+.5*sin((z.x+z.y)*1.1)); g*=mix(1.,h*.35+.65,smoothstep(.55,.15,l)); g*=.96+.08*rn(z*2.); c=mix(c,mix(uC2,uC1,g),uK); }
  else if(uE==5){ vec2 p=mix(1.,3.2,uK2)*uOut/m*0.+vec2(m/1500.)*mix(.7,1.8,uK2)/uOut; vec3 M[4]; vec3 S[4]; for(int k=0;k<4;k++){ M[k]=vec3(0.); S[k]=vec3(0.); vec2 g=vec2(k%2==0?-1.:1.,k<2?-1.:1.); for(int y=0;y<=3;y++) for(int x=0;x<=3;x++){ vec3 t=le(s+p*g*vec2(x,y)).rgb; M[k]+=t; S[k]+=t*t; } M[k]/=16.; S[k]=abs(S[k]/16.-M[k]*M[k]); } float mn=1e9; vec3 r=c; for(int k=0;k<4;k++){ float w=S[k].r+S[k].g+S[k].b; if(w<mn){ mn=w; r=M[k]; } } float y=dot(r,Y); c=mix(c,y+(r-y)*1.18,uK); }
  else if(uE==6) c=mix(c,mix(uC2,uC1,smoothstep(.04,.96,dot(c,Y))),uK);
  else if(uE==7){ vec2 d=(s-.5)*uK*.10*(.4+uK2); vec3 t=vec3(0.); for(int i=0;i<8;i++){ float f=float(i)/7.; vec3 w=clamp(1.-abs(f*3.-vec3(.4,1.5,2.6)),0.,1.); t+=le(s-d*(f-.5)*2.).rgb*w; } c=t/vec3(2.2,2.35,2.2)*1.0; }
  else if(uE==8){ vec2 z=s; if(uK2<.34) z.x=.5-abs(z.x-.5); else if(uK2<.67) z.y=.5-abs(z.y-.5); else z=.5-abs(z-.5); v=le(z); c=mix(c,v.rgb,uK); }
  else if(uE==9){ vec2 z=(s-.5)*A; float r=length(z),t=atan(z.y,z.x),n=floor(mix(4.,12.,uK2)),w=6.2831853/n; t=abs(mod(t+w*.5,w)-w*.5); vec2 p=clamp(vec2(cos(t),sin(t))*r/A+.5,0.,1.); v=le(1.-abs(1.-mod(p+.0,2.))); c=mix(c,v.rgb,uK); }
  else if(uE==10){ float j=(rn(vec2(s.y*90.,uSem))-.5)*.008*uK; vec3 t=vec3(le(s+vec2(.004*uK+j,0.)).r,le(s+vec2(j,0.)).g,le(s+vec2(-.005*uK+j,0.)).b); float y=dot(t,Y); vec3 cr=vec3(0.); for(int i=-3;i<=3;i++) cr+=le(s+vec2(float(i)*.004+.004,0.)).rgb; cr/=7.; t=y+(cr-dot(cr,Y))*1.25; t=t*.92+.045; t*=1.-.09*step(.5,fract(s.y*240.)); t+=smoothstep(.985,1.,rn(vec2(s.y*60.,uSem*7.)))*.5*step(.6,rn(vec2(s.x*40.,s.y*300.))); c=mix(c,t,uK); }
  else if(uE==11){ vec3 t=floor(c*mix(8.,3.,uK2)+.5)/mix(8.,3.,uK2); c=mix(c,t,uK); }
  else if(uE==12){ vec2 z=(s-.5)*A; float a=atan(z.y,z.x); vec2 d=normalize(z+1e-5)*length(z)*uK*.14*(.3+uK2); vec3 t=vec3(0.); float j=az(s*uOut); for(int i=0;i<16;i++) t+=le(s-d/A*((float(i)+j)/16.)).rgb; c=t/16.; }
  else if(uE==13){ vec3 t=1.-c; c=mix(c,t,uK); }
  else if(uE==14){ vec3 t=mix(c,vec3(c.r,c.g*.35+c.r*.12,c.b*1.05),.0); float y=dot(c,Y); t=vec3(1.1*c.r+.25*c.g,.28*c.g+.35*c.b,.2*c.g+1.1*c.b); t=mix(vec3(y),t,1.3); vec3 n=smoothstep(.02,.95,t); c=mix(c,n,uK); }
  if(uDuplaK>0.){ vec3 d=texture(uDupla,s).rgb; vec3 r=uDuplaM==0?1.-(1.-c)*(1.-d):uDuplaM==1?c*d:uDuplaM==2?mix(2.*c*d,1.-2.*(1.-c)*(1.-d),step(.5,c)):d; c=mix(c,r,uDuplaK); }
  if(uFuga>0.){ vec2 z=s; float a=uFugaT*6.2831853; vec2 d=vec2(cos(a),sin(a)); float x=dot((z-.5),d)+.5; float n=rn(z*1.7+uFugaT*9.)*.55+.45; float f=smoothstep(.62,1.12,x+n*.32-.12); vec3 t=mix(vec3(1.,.25,.06),vec3(1.,.72,.3),smoothstep(.2,1.,f)); t=mix(t,vec3(.95,.2,.45),.35*rn(z*2.4+4.)); c=1.-(1.-c)*(1.-t*f*uFuga); }
  if(uVin!=0.){ vec2 z=(s-.5)*mix(vec2(1.),A/max(A.x,1.),.35)*2.; float r=length(z)*.72; float w=smoothstep(mix(.25,.75,uVinM),1.12,r); if(uVin<0.) c*=1.+uVin*w*.92; else c=mix(c,vec3(1.),uVin*w*.9); }
  if(uGrao>0.){ vec2 z=s*uOut/m*mix(1500.,520.,uGraoT); float g=(rn(z+uSem)+rn(z*1.9+17.)+az(floor(z*1.3))*.8)/2.8-.5; float y=dot(c,Y); c+=g*uGrao*.42*(.35+.65*(1.-abs(y*2.-1.))); }
  c+=(az(gl_FragCoord.xy+uSem)-.5)/255.;
  o=vec4(clamp(c,0.,1.)*1.,v.a); o.rgb=min(o.rgb,vec3(o.a)); 
}`;
const FLUM = CAB + `uniform sampler2D uT; void main(){ vec3 c=vec3(0.); vec2 e=1./vec2(textureSize(uT,0)); c=textureLod(uT,q,0.).rgb; float l=dot(texture(uT,q).rgb,Y); o=vec4(l,l*l,l,l*l); }`;
const FCOP = CAB + `uniform sampler2D uT; void main(){ o=vec4(texture(uT,q).rgb,1.); }`;
const FBOR = CAB + `uniform sampler2D uT; uniform vec2 uD; uniform float uS; void main(){ vec4 t=vec4(0.); float w=0.; int n=int(ceil(uS*2.6)); for(int i=-n;i<=n;i++){ float k=exp(-float(i*i)/(2.*uS*uS)); t+=texture(uT,q+uD*float(i))*k; w+=k; } o=t/w; }`;
const FAB = CAB + `uniform sampler2D uT,uP; void main(){ vec4 g=texture(uT,q),p=texture(uP,q); float a=max(0.,g.y-g.x*g.x); a=a/(a+.012); float b=max(0.,p.w-p.z*p.z); b=b/(b+.0035); o=vec4(a,g.x*(1.-a),b,p.z*(1.-b)); }`;
// Desfoque de lente: disco em espiral, com as luzes a pesar mais (é o que faz as bolas de luz). O assunto não entra na conta, para não deixar um halo.
const FLEN = CAB + `uniform sampler2D uT; uniform sampler2DArray uMasc; uniform vec2 uR; uniform float uSuj; void main(){ vec3 t=vec3(0.); float w=0.; float j=az(gl_FragCoord.xy)*6.28;
  for(int i=0;i<110;i++){ float r=sqrt((float(i)+.5)/110.),a=float(i)*2.3999632+j*.12; vec2 p=q+vec2(cos(a),sin(a))*r*uR; vec3 c=textureLod(uT,p,1.).rgb; float l=dot(c,Y); float k=1.+pow(l,5.)*7.; if(uSuj>.5) k*=.0008+pow(1.-texture(uMasc,vec3(p,8.)).r,2.); t+=c*c*k; w+=k; } o=vec4(sqrt(t/w),1.); }`;

const liga = (g, fs) => {
  const s = (t, x) => { const h = g.createShader(t); g.shaderSource(h, x); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error('sombreador: ' + g.getShaderInfoLog(h)); return h; };
  const p = g.createProgram(); g.attachShader(p, s(g.VERTEX_SHADER, VS)); g.attachShader(p, s(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('programa: ' + g.getProgramInfoLog(p));
  const u = {}; const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = g.getActiveUniform(p, i).name; u[x.replace('[0]', '')] = g.getUniformLocation(p, x); }
  return { p, u };
};
// ---- Geometria: matrizes 3×3 por colunas, como o WebGL as quer ----
const mul = (a, b) => { const r = new Array(9); for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) r[c * 3 + l] = a[l] * b[c * 3] + a[3 + l] * b[c * 3 + 1] + a[6 + l] * b[c * 3 + 2]; return r; };
const inv = (m) => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / D); };
export const aplica = (m, x, y) => { const w = m[2] * x + m[5] * y + m[8]; return [(m[0] * x + m[3] * y + m[6]) / w, (m[1] * x + m[4] * y + m[7]) / w]; };
export const RETA = [[0, 0], [1, 1]];
/** Uma receita sem nenhum ajuste. */
export const nova = () => ({ v: 1, a: {}, curva: { m: RETA, r: RETA, g: RETA, b: RETA }, hsl: Array.from({ length: 8 }, () => [0, 0, 0]), grad: [[220, 0, 0], [30, 0, 0], [45, 0, 0]], bal: 0, pb: false, filtro: { id: '', k: 100 },
  fx: { id: '', k: 100, k2: 50, c1: '#ffffff', c2: '#101418', vin: 0, vinm: 50, grao: 0, graot: 30, fuga: 0, fugat: 5, brilho: 0, halo: 0, aberra: 0, dupla: false, duplak: 50, duplam: 0, sem: 7 },
  corte: { ...CORTE0 }, masc: [], desf: { modo: '', k: .5, forma: [.5, .5, .25, 0] }, fundo: { modo: '', c1: '#ffffff', c2: '#7aa7ff' }, rosto: {}, puxa: [], apaga: [], camadas: [], moldura: { id: '', k: 40, cor: '#ffffff' } });
export const CORTE0 = { x: 0, y: 0, w: 1, h: 1, q: 0, a: 0, fh: 0, fv: 0, ph: 0, pv: 0 };
/** Da fotografia pronta (0 a 1) para a original (0 a 1). */
export function matriz(c, W, H) {
  const [R, T] = c.q % 2 ? [H, W] : [W, H];
  let m = [c.w * R, 0, 0, 0, c.h * T, 0, (c.x - .5) * R, (c.y - .5) * T, 1];
  if (c.ph || c.pv) m = mul([1, 0, c.ph * .9 / R, 0, 1, c.pv * .9 / T, 0, 0, 1], m);
  const t = -(c.a * Math.PI / 180) - c.q * Math.PI / 2, k = Math.cos(t), s = Math.sin(t);
  m = mul([k, s, 0, -s, k, 0, 0, 0, 1], m);
  return mul([(c.fh ? -1 : 1) / W, 0, 0, 0, (c.fv ? -1 : 1) / H, 0, .5, .5, 1], m);
}
export const inversa = inv;
/** Encolhe o corte à volta do centro até caber dentro da fotografia (rodar e endireitar nunca deixam cantos vazios). */
export function cabe(c, W, H) {
  const bom = (k) => { const w = c.w * k, h = c.h * k, m = matriz({ ...c, x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h }, W, H); return [[0, 0], [1, 0], [0, 1], [1, 1]].every(([x, y]) => { const [a, b] = aplica(m, x, y), z = m[2] * x + m[5] * y + m[8]; return z > 0 && a >= -1e-4 && b >= -1e-4 && a <= 1.0001 && b <= 1.0001; }); };
  if (bom(1)) return c; let a = .05, z = 1; for (let i = 0; i < 24; i++) { const k = (a + z) / 2; if (bom(k)) a = k; else z = k; }
  const w = c.w * a, h = c.h * a; return { ...c, x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h };
}
/** O tamanho da fotografia pronta, em pixéis da original. */
export const medida = (c, W, H) => { const [R, T] = c.q % 2 ? [H, W] : [W, H]; return [Math.max(1, Math.round(c.w * R)), Math.max(1, Math.round(c.h * T))]; };

// Curva suave que passa pelos pontos sem ondular (Fritsch–Carlson).
export function curva(pts, n = 1024) {
  const p = [...pts].sort((a, b) => a[0] - b[0]), N = p.length, out = new Float32Array(n); if (N < 2) return out.map((_, i) => i / (n - 1));
  const d = [], m = []; for (let i = 0; i < N - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-5, p[i + 1][0] - p[i][0]));
  for (let i = 0; i < N; i++) m.push(i === 0 ? d[0] : i === N - 1 ? d[N - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  for (let i = 0; i < N - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  let j = 0; for (let i = 0; i < n; i++) { const x = i / (n - 1); if (x <= p[0][0]) { out[i] = p[0][1]; continue; } if (x >= p[N - 1][0]) { out[i] = p[N - 1][1]; continue; } while (x > p[j + 1][0]) j++; const h = p[j + 1][0] - p[j][0], t = (x - p[j][0]) / h, t2 = t * t, t3 = t2 * t; out[i] = (2 * t3 - 3 * t2 + 1) * p[j][1] + (t3 - 2 * t2 + t) * h * m[j] + (-2 * t3 + 3 * t2) * p[j + 1][1] + (t3 - t2) * h * m[j + 1]; }
  return out.map((v) => Math.min(1, Math.max(0, v)));
}
const cor = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const EFEITOS_N = { pixel: 1, meiotom: 2, falha: 3, desenho: 4, oleo: 5, duas: 6, prisma: 7, espelho: 8, caleido: 9, vhs: 10, cartaz: 11, zoom: 12, negativo: 13, neon: 14 };

export class Motor {
  constructor(tela) {
    this.tela = tela; const g = this.g = tela.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance', desynchronized: false });
    if (!g) throw new Error('sem-webgl'); if (!g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) throw new Error('sem-webgl');
    // As cores do ecrã do telemóvel (P3) quando existe: os vermelhos e verdes vivos não se perdem.
    this.cs = 'srgb'; if (matchMedia('(color-gamut: p3)').matches && 'drawingBufferColorSpace' in g) { g.drawingBufferColorSpace = 'display-p3'; g.unpackColorSpace = 'display-p3'; this.cs = 'display-p3'; }
    this.max = Math.min(g.getParameter(g.MAX_TEXTURE_SIZE), 8192);
    this.p1 = liga(g, F1); this.p2 = liga(g, F2); this.pl = liga(g, FLUM); this.pc = liga(g, FCOP); this.pb = liga(g, FBOR); this.pab = liga(g, FAB); this.pd = liga(g, FLEN);
    g.bindVertexArray(g.createVertexArray()); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    this.f = g.createFramebuffer(); this.t = {}; this.ar = [.95, .95, .95]; this.mu = 0; this.lutDe = null; this.desfDe = '';
    this.t.curva = this.tex(1024, 1, g.RGBA16F, g.RGBA, g.FLOAT, null); this.t.lut = g.createTexture(); this.lut(null);
    const vazia = (n) => { this.t[n] = this.tex(1, 1, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0])); }; ['fundo', 'dupla', 'desf'].forEach(vazia); this.t.def = this.tex(1, 1, g.RG16F, g.RG, g.FLOAT, new Float32Array(2));
  }
  tex(w, h, i, f, t, d, mip) {
    const g = this.g, x = g.createTexture(); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, i, w, h, 0, f, t, d);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); x.w = w; x.h = h; return x;
  }
  alvo(n, w, h, i = this.g.RGBA16F) { const g = this.g, a = this.t[n]; if (a && a.w === w && a.h === h && a.i === i) return a; if (a) g.deleteTexture(a); const x = this.tex(w, h, i, g.RGBA, i === g.RGBA8 ? g.UNSIGNED_BYTE : g.HALF_FLOAT, null); x.i = i; this.t[n] = x; return x; }
  pinta(p, dest, ts, us) {
    const g = this.g; if (dest) { g.bindFramebuffer(g.FRAMEBUFFER, this.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, dest, 0); g.viewport(0, 0, dest.w, dest.h); } else { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.tela.width, this.tela.height); }
    g.useProgram(p.p); let k = 0; for (const [n, t, tipo] of ts) { if (p.u[n] === undefined) continue; g.activeTexture(g.TEXTURE0 + k); g.bindTexture(tipo || g.TEXTURE_2D, t); g.uniform1i(p.u[n], k++); }
    for (const [n, v, m] of us) { const l = p.u[n]; if (l === undefined) continue; if (m === 'i') g.uniform1i(l, v); else if (m === 'm') g.uniformMatrix3fv(l, false, v); else if (m) g['uniform' + m + 'fv'](l, v); else if (typeof v === 'number') g.uniform1f(l, v); else g['uniform' + v.length + 'fv'](l, v); }
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  /** A fotografia de base: uma tela com a original (já com o que se apagou). */
  base(tela) {
    const g = this.g; this.W = tela.width; this.H = tela.height; this.tb = tela; if (this.t.src) g.deleteTexture(this.t.src);
    const x = this.t.src = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, tela); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const af = g.getExtension('EXT_texture_filter_anisotropic'); if (af) g.texParameterf(g.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    const k = 512 / Math.max(this.W, this.H), w = Math.max(1, Math.round(this.W * k)), h = Math.max(1, Math.round(this.H * k));
    const borra = (de, a, s) => { const m = this.alvo('m1', w, h); this.pinta(this.pb, m, [['uT', de]], [['uD', [1 / w, 0]], ['uS', s]]); this.pinta(this.pb, a, [['uT', m]], [['uD', [0, 1 / h]], ['uS', s]]); };
    const l = this.alvo('lum', w, h), gr = this.alvo('gr', w, h), pq = this.alvo('pq', w, h), ab = this.alvo('ab', w, h), gu = this.alvo('guia', w, h), mo = this.alvo('mole', w, h), co = this.alvo('cop', w, h);
    this.pinta(this.pl, l, [['uT', x]], []); borra(l, gr, 13); borra(l, pq, 3.2); this.pinta(this.pab, ab, [['uT', gr], ['uP', pq]], []); borra(ab, gu, 4); this.pinta(this.pc, co, [['uT', x]], []); borra(co, mo, 9);
    // Uma cópia pequena para as contas em JavaScript: histograma, automático e máscaras por cor.
    const kp = Math.min(1, LADO / Math.max(this.W, this.H)); this.mw = Math.max(1, Math.round(this.W * kp)); this.mh = Math.max(1, Math.round(this.H * kp));
    const c = new OffscreenCanvas(this.mw, this.mh).getContext('2d', { willReadFrequently: true, colorSpace: this.cs }); c.drawImage(tela, 0, 0, this.mw, this.mh); this.peq = c.getImageData(0, 0, this.mw, this.mh);
    if (this.t.masc) g.deleteTexture(this.t.masc); const m = this.t.masc = g.createTexture(); g.bindTexture(g.TEXTURE_2D_ARRAY, m); g.texStorage3D(g.TEXTURE_2D_ARRAY, 1, g.R8, this.mw, this.mh, CAMADAS);
    for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D_ARRAY, a, b);
    this.mu++; this.arDe();
  }
  // A cor do nevoeiro: a média do centésimo mais claro (no canal mais escuro).
  arDe() { const d = this.peq.data, h = new Uint32Array(256); for (let i = 0; i < d.length; i += 16) h[Math.min(d[i], d[i + 1], d[i + 2])]++; let n = d.length / 16 * .01, k = 255; while (k > 0 && (n -= h[k]) > 0) k--; let r = 0, g = 0, b = 0, t = 0; for (let i = 0; i < d.length; i += 16) if (Math.min(d[i], d[i + 1], d[i + 2]) >= k) { r += d[i]; g += d[i + 1]; b += d[i + 2]; t++; } this.ar = t ? [r, g, b].map((v) => Math.max(.6, v / t / 255)) : [.95, .95, .95]; }
  /** `dados`: Uint8Array com uma máscara do tamanho mw × mh. `n` = 8 é a do assunto. */
  mascara(n, dados) { const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D_ARRAY, this.t.masc); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, n, this.mw, this.mh, 1, g.RED, g.UNSIGNED_BYTE, dados); if (n === MAXM) this.mu++; }
  lut(d) { const g = this.g; if (d === this.lutDe && d) return; this.lutDe = d; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_3D, this.t.lut); const n = d ? Math.round(Math.cbrt(d.length / 4)) : 1; g.texImage3D(g.TEXTURE_3D, 0, g.RGBA8, n, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, d || new Uint8Array(4)); for (const a of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_3D, a, g.LINEAR); for (const a of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) g.texParameteri(g.TEXTURE_3D, a, g.CLAMP_TO_EDGE); }
  deforma(d, w, h) { const g = this.g; if (this.t.def) g.deleteTexture(this.t.def); this.t.def = this.tex(w, h, g.RG16F, g.RG, g.FLOAT, d); this.temDef = w > 1; }
  imagem(n, tela) { const g = this.g; g.deleteTexture(this.t[n]); const x = this.t[n] = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, tela); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); x.w = tela.width; x.h = tela.height; }
  prepara(R) {
    const g = this.g, k = JSON.stringify(R.curva); if (k !== this.curDe) { this.curDe = k; const cs = [R.curva.m, R.curva.r, R.curva.g, R.curva.b].map((p) => curva(p)), d = new Float32Array(4096); for (let i = 0; i < 1024; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = cs[c + 1][Math.round(cs[0][i] * 1023)]; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.t.curva); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 1024, 1, g.RGBA, g.FLOAT, d); }
    const z = R.desf; if (z.modo && z.k > 0) { const s = z.modo === 'fundo', ch = [s, z.k.toFixed(3), this.mu].join(); if (ch !== this.desfDe) { this.desfDe = ch; const a = this.alvo('desf', this.mw, this.mh, g.RGBA8), r = z.k * z.k * .055 + z.k * .012, m = Math.max(this.mw, this.mh); this.pinta(this.pd, a, [['uT', this.t.src], ['uMasc', this.t.masc, g.TEXTURE_2D_ARRAY]], [['uR', [r * m / this.mw, r * m / this.mh]], ['uSuj', s ? 1 : 0]]); } }
  }
  /** Desenha a receita `R`. `vista` = janela sobre a fotografia pronta; `dest` = textura (sem ela, o ecrã). */
  desenha(R, { vista = [0, 0, 1, 1], corte = R.corte, dest = null, w = this.tela.width, h = this.tela.height, antes = false, ver = -1, intermedio = 't1', fmt } = {}) {
    const g = this.g; if (!this.t.src) return; if (antes) R = { ...nova(), corte }; this.prepara(R); const N = R; const A = this.alvo(intermedio, w, h, fmt || g.RGBA16F);
    const G = new Float32Array(20), L = new Float32Array(160), Op = new Float32Array(8), H = new Float32Array(32), Gr = new Float32Array(12); let hsl = 0, gra = 0, n = 0;
    if (N) {
      NUMS.forEach((k, i) => { G[i] = (R.a[k] || 0) / 100; }); n = Math.min(MAXM, R.masc.length); R.masc.slice(0, MAXM).forEach((m, j) => { Op[j] = m.fora ? 0 : (m.op ?? 100) / 100; NUMS.forEach((k, i) => { L[j * 20 + i] = (m.a[k] || 0) / 100; }); });
      R.hsl.forEach((v, i) => { for (let j = 0; j < 3; j++) { H[i * 4 + j] = v[j] / 100; if (v[j]) hsl = 1; } }); R.grad.forEach(([m, s, l], i) => { const a = m * Math.PI / 180, k = s / 100 * .13; Gr[i * 4] = Math.cos(a) * k; Gr[i * 4 + 1] = Math.sin(a) * k; Gr[i * 4 + 2] = l / 100; if (s || l) gra = 1; });
    }
    const [ow, oh] = medida(corte, this.W, this.H), D = N && R.desf.modo && R.desf.k > 0 ? { fundo: 1, circulo: 2, linha: 3 }[R.desf.modo] : 0, F = N ? { transparente: 1, cor: 2, degrade: 3, foto: 4 }[R.fundo.modo] || 0 : 0;
    let ca = cor(R.fundo.c1 || '#ffffff').concat(1); if (F === 4) { const t = this.t.fundo, q = (ow / oh) / (t.w / t.h), kx = Math.min(1, q), ky = Math.min(1, 1 / q); ca = [kx, ky, (1 - kx) / 2, (1 - ky) / 2]; }
    this.pinta(this.p1, A, [['uSrc', this.t.src], ['uGuia', this.t.guia], ['uMole', this.t.mole], ['uDesf', this.t.desf], ['uDef', this.t.def], ['uCurva', this.t.curva], ['uFundo', this.t.fundo], ['uMasc', this.t.masc, g.TEXTURE_2D_ARRAY], ['uLut', this.t.lut, g.TEXTURE_3D]],
      [['uM', matriz(corte, this.W, this.H), 'm'], ['uV', vista], ['uTam', [this.W, this.H]], ['uG', G, 4], ['uL', L, 4], ['uN', n, 'i'], ['uOp', Op, 1], ['uHsl', H, 4], ['uGr', Gr, 4], ['uAr', this.ar], ['uBal', N ? R.bal / 100 : 0], ['uPb', N && R.pb ? 1 : 0], ['uLutK', N && R.filtro.id && this.lutDe ? R.filtro.k / 100 : 0], ['uTemDef', N && this.temDef ? 1 : 0], ['uTemHsl', hsl], ['uTemGr', gra],
        ['uBrilho', N ? R.fx.brilho / 100 : 0], ['uHalo', N ? R.fx.halo / 100 : 0], ['uAbe', N ? R.fx.aberra / 100 : 0], ['uDesfM', D, 'i'], ['uFundoM', F, 'i'], ['uForma', R.desf.forma || [.5, .5, .25, 0]], ['uCorA', ca], ['uCorB', cor(R.fundo.c2 || '#000000').concat(1)], ['uAsp', ow / oh], ['uVer', ver]]);
    const e = N ? R.fx : null; this.pinta(this.p2, dest, [['uT', A], ['uDupla', this.t.dupla]], [['uV', vista], ['uOut', [ow, oh]], ['uE', e ? EFEITOS_N[e.id] || 0 : 0, 'i'], ['uK', e ? e.k / 100 : 0], ['uK2', e ? e.k2 / 100 : 0], ['uVin', e ? e.vin / 100 : 0], ['uVinM', e ? e.vinm / 100 : .5], ['uGrao', e ? e.grao / 100 : 0], ['uGraoT', e ? e.graot / 100 : .3], ['uFuga', e ? e.fuga / 100 : 0], ['uFugaT', e ? e.fugat / 100 : 0], ['uSem', (e?.sem || 0) % 97], ['uDuplaK', e && e.dupla ? e.duplak / 100 : 0], ['uDuplaM', e ? e.duplam || 0 : 0, 'i'], ['uC1', cor(e?.c1 || '#ffffff')], ['uC2', cor(e?.c2 || '#101418')]]);
  }
  /** Os pixéis da receita numa tela 2D com `w` × `h`. Aos bocados, para caber na memória. */
  async tela2d(R, w, h, op = {}, passo) {
    const g = this.g, c = op.tela || new OffscreenCanvas(w, h), x = c.getContext('2d', { colorSpace: this.cs }); const B = Math.min(2048, this.max); const lixo = [];
    // Os efeitos do passo 2 leem à volta de cada ponto: cada bocado é desenhado com margem.
    const M = R.fx.id || op.margem ? Math.round(Math.max(w, h) * .09) : 0, inteiro = ['espelho', 'caleido', 'zoom', 'prisma', 'falha'].includes(R.fx.id) && w <= this.max && h <= this.max, bw = inteiro ? w : B, bh = inteiro ? h : B;
    for (let y = 0; y < h; y += bh) for (let X = 0; X < w; X += bw) {
      const x0 = Math.max(0, X - M), y0 = Math.max(0, y - M), x1 = Math.min(w, X + bw + M), y1 = Math.min(h, y + bh + M), cw = x1 - x0, ch = y1 - y0;
      const d = this.alvo('exp', cw, ch, g.RGBA8); this.desenha(R, { ...op, vista: [x0 / w, y0 / h, cw / w, ch / h], dest: d, w: cw, h: ch, intermedio: 'exp1', fmt: g.RGBA8 });
      const tw = Math.min(bw, w - X), th = Math.min(bh, h - y), px = new Uint8ClampedArray(tw * th * 4); g.bindFramebuffer(g.FRAMEBUFFER, this.f); g.readPixels(X - x0, ch - (y - y0) - th, tw, th, g.RGBA, g.UNSIGNED_BYTE, px);
      const v = new Uint8ClampedArray(px.length), li = tw * 4; for (let i = 0; i < th; i++) v.set(px.subarray((th - 1 - i) * li, (th - i) * li), i * li); // o WebGL lê de baixo para cima
      if (R.fundo.modo === 'transparente') for (let i = 0; i < v.length; i += 4) { const a = v[i + 3]; if (a && a < 255) { v[i] = v[i] * 255 / a; v[i + 1] = v[i + 1] * 255 / a; v[i + 2] = v[i + 2] * 255 / a; } } else for (let i = 3; i < v.length; i += 4) v[i] = 255;
      x.putImageData(new ImageData(v, tw, th, { colorSpace: this.cs }), X, y); if (passo) { passo((y * w + X * th + tw * th) / (w * h)); await new Promise((r) => setTimeout(r)); }
    }
    for (const n of ['exp', 'exp1']) if (this.t[n]) { g.deleteTexture(this.t[n]); delete this.t[n]; } if (g.getError()) lixo.push(1); if (lixo.length) throw new Error('memoria'); return c;
  }
  fecha() { const g = this.g; for (const t of Object.values(this.t)) if (t) g.deleteTexture(t); this.t = {}; g.getExtension('WEBGL_lose_context')?.loseContext(); this.tb = this.peq = null; }
}
