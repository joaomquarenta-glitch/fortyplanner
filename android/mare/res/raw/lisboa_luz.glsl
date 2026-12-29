// Lisboa à noite: cada lâmpada da cidade tem a sua altura de se apagar (mapa.r) e o céu tem as estrelas que lá estão mesmo a essa hora.
precision highp float;
varying vec2 q;
uniform vec2 tela;
uniform vec4 lugar;     // canto da fotografia, escala, carga
uniform float palavras, forte, tempo, tem;
uniform vec4 luzinha;   // elétrico: x, y na fotografia, força, metade da largura
uniform vec4 navio;     // x, y na fotografia, força, apito
uniform vec3 sino;      // x, y na fotografia, força
uniform vec4 aviao;     // x, y no ecrã, força, piscar
uniform sampler2D noite, luz, mapa, halo, estrelas; uniform vec2 ceu; // ceu: tamanho da imagem das estrelas
const vec2 F=vec2(2880.,1922.);
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
float acaso(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
uniform sampler2D ruido; float liso(vec2 p){ vec2 i=floor(p),f=fract(p); return texture2D(ruido,(i+f*f*(3.-2.*f)+.5)/256.).r; }
void main(){
  vec2 e=q*tela, f=(e-lugar.xy)/lugar.z, t=clamp(f/F,vec2(.0005),vec2(.9995)); float c=lugar.w; bool d=tela.x>tela.y;
  vec3 m=texture2D(mapa,t).rgb, b=lin(texture2D(noite,t).rgb)/3., l=lin(texture2D(luz,t).rgb)*1.6, h=lin(texture2D(halo,t).rgb)*.5;
  if(f.y<800.&&f.x>840.&&f.x<2400.) m.r=.17; // a ponte e o Cristo Rei apagam-se de uma vez
  float s=f.y<0.?1.:m.b, alto=clamp((770.-f.y)/1100.,0.,1.);
  // o rio treme com a água
  float agua=smoothstep(816.,824.,f.y)*(1.-smoothstep(850.,860.,f.y))*smoothstep(930.,960.,f.x)*(1.-smoothstep(1720.,1800.,f.x));
  b*=1.+agua*(.9*liso(vec2(f.x*.10-tempo*.5,f.y*.9+tempo*.9))-.35);
  // lâmpadas: acesas enquanto a carga passa do seu ponto; as mais distantes cintilam
  float viva=smoothstep(m.r-.012,m.r+.012,c*1.02), longe=1.-smoothstep(760.,1050.,f.y);
  float treme=1.+longe*.30*(liso(vec2(tempo*3.1+m.g*71.,m.g*37.+f.x*.07))-.5)+.05*sin(tempo*1.7+m.g*40.);
  float w0=dot(l,vec3(.45,.45,.1)); l=mix(l,w0*vec3(1.42,1.0,.50),.45)*viva*treme*mix(.8,1.1,c);
  vec3 cidade=b*mix(1.5,.95,c)+l*1.5+h*c*vec3(.55,.40,.30);
  // o elétrico passa entre as casas e a sua luz corre pelas fachadas
  vec2 v=(f-luzinha.xy)/vec2(luzinha.w,luzinha.w*.55); float passa=exp(-dot(v,v))*luzinha.z;
  cidade+=(b*9.+l*.5)*vec3(1.25,.95,.55)*passa;
  // um navio desce o Tejo e apita; na torre da igreja a luz acompanha os sinos
  vec2 j=(f-navio.xy)*vec2(1.,1.3); float nj=length(j); cidade+=navio.z*vec3(1.,.90,.70)*(exp(-nj*nj/2.2)*1.6+exp(-nj/7.)*(.05+.55*navio.w)+exp(-abs(j.x)/2.)*exp(-max(j.y,0.)/10.)*step(0.,j.y)*.18);
  j=f-sino.xy; cidade+=sino.z*(vec3(1.,.72,.38)*exp(-dot(j,j)/900.)*.10+b*vec3(1.3,.9,.5)*7.*exp(-dot(j,j)/2600.));
  // céu: azul fundo, com o clarão da cidade junto ao horizonte
  vec3 a=mix(vec3(.0085,.0150,.0340),vec3(.0016,.0032,.0105),pow(alto,.55)); a+=vec3(.052,.034,.030)*c*exp(-alto*7.)+vec3(.012,.014,.026)*c*exp(-alto*2.2);
  // estrelas verdadeiras (Ceu.java), presas à fotografia: quanto mais carga, mais fracas são as que ainda se veem
  vec2 k=vec2(floor(f.x)+.5,floor(f.y)+.5-800.+ceu.y)/ceu; vec4 z=texture2D(estrelas,k); float dentro=step(0.,k.x)*step(k.x,1.)*step(0.,k.y)*step(k.y,1.);
  float grandeza=z.g*8.-1.5, z1=floor(z.b*255./16.), z2=mod(floor(z.b*255.+.5),16.), ate=1.8+3.3*c; vec3 tinta=mix(vec3(.74,.85,1.),vec3(1.,.74,.48),z1/15.);
  a+=tinta*z.r*z.r*dentro*1.5*(1.-smoothstep(ate-.25,ate+.25,grandeza))*(1.+.22*sin(tempo*(1.3+z2*.17)+z2*2.4))*smoothstep(.0,.22,alto)*(d?1.-smoothstep(palavras-120.,palavras+60.,e.x)*smoothstep(230.,330.,e.y):1.);
  // avião a caminho da Portela
  vec2 w=e-aviao.xy; float r=length(w); a+=aviao.z*(vec3(1.,.96,.88)*(exp(-r*r/9.)*1.2+exp(-r/7.)*.05)+vec3(1.,.12,.08)*exp(-dot(w+vec2(9.,1.),w+vec2(9.,1.))/6.)*.6+aviao.w*vec3(.9,.95,1.)*(exp(-r*r/12.)*2.+exp(-r/11.)*.12));
  // as palavras assentam num pedaço de cidade mais sossegado
  float calma=d?smoothstep(palavras-420.,palavras+40.,e.x):smoothstep(palavras-330.,palavras+40.,e.y); cidade*=mix(1.,d?.17:.24,calma); if(d) cidade*=1.-.72*smoothstep(1030.,1150.,e.y);
  if(!d) cidade*=1.-smoothstep(1640.,1915.,f.y);
  vec3 x=mix(cidade,a,s); x+=l*s*2.;
  x=1.-exp(-x*2.1); x*=1.+(forte*forte-1.)*smoothstep(.6,1.,max(x.r,x.g));
  x=pow(max(x,0.),vec3(1./2.2)); x+=(acaso(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(max(x,0.)*tem,1.);
}
