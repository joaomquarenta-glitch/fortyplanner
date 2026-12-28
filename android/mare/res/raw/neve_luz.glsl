// Neve: uma cabana iluminada à noite. Com a carga cheia há tempestade; quando a bateria desce, a neve abranda, o céu abre e aparecem as estrelas.
precision highp float;
varying vec2 q;
uniform sampler2D casa, mapa;
uniform vec2 tela, cai, rumo;  // cai: caminho já feito pela neve; rumo: para onde vai agora, com a pressa que leva
uniform vec4 lugar;            // canto da fotografia, chão da cabana no ecrã, escala, carga
uniform float forte, tempo, palavras, vento;
const vec2 F=vec2(2772.,3704.); const float CHAO=3074.;
vec4 sorte(vec2 p){ vec4 a=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099)); a+=dot(a,a.wzxy+33.33); return fract((a.xxyz+a.yzzw)*a.zywx); }
float liso(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sorte(i).x,sorte(i+vec2(1.,0.)).x,f.x),mix(sorte(i+vec2(0.,1.)).x,sorte(i+vec2(1.,1.)).x,f.x),f.y); }
// uma camada de flocos: longe são pequenos e nítidos, perto são grandes e desfocados; com o vento esticam-se no sentido em que voam
float flocos(vec2 e,float cela,float raio,float mole,float quantos,float semente){
  float perto=cela/150.; vec2 p=(e-cai*perto)/cela; p.x+=semente*.37; float col=floor(p.x); p.y+=sorte(vec2(col,semente)).x*9.;
  vec2 i=vec2(col,floor(p.y)), f=fract(p)-.5; vec4 a=sorte(i+semente*17.3); if(a.x>quantos) return 0.;
  vec2 o=(a.yz-.5)*.46; o.x+=.07*sin(tempo*(.7+a.w)+a.y*6.3)*(1.-min(length(rumo)/900.,1.));
  vec2 d=f-o, u=rumo/max(length(rumo),1.); float l=dot(d,u), estica=1.+min(length(rumo)*.0011,2.4); d-=u*l; float r=raio*(.55+.75*a.w);
  float s=length(vec2(length(d),l/estica))/r; return smoothstep(1.,1.-mole,s)*(.45+.55*a.z)*smoothstep(0.,.12,quantos-a.x+.02);
}
void main(){
  vec2 e=q*tela; float c=lugar.w, z=lugar.z; bool deita=tela.x>tela.y;
  vec2 f=vec2((e.x-lugar.x)/z,CHAO+(e.y-lugar.y)/z), t=clamp(f/F,vec2(.001),vec2(.999));
  vec3 o=max(texture2D(casa,t).rgb,0.), k=texture2D(mapa,t).rgb; float ceu=smoothstep(.08,.92,k.r), luz=k.b*k.b;
  float mau=smoothstep(.12,.85,c), ir=length(rumo);
  // névoa de neve levantada: anda com o vento e enche primeiro o que está longe
  vec2 n=(e-cai*.35)/420.; float nevoa=liso(n)*.55+liso(n*2.3+7.)*.30+liso(n*5.1+3.)*.15;
  float tapa=mau*mix(.10,1.,k.g); tapa=clamp(tapa*(.62+.75*(nevoa-.35)+.14*vento),0.,.97); tapa=mix(tapa,max(tapa,mau*.97),ceu);
  float alto=clamp((CHAO-f.y)/3000.,0.,1.); vec3 ar=mix(vec3(.185,.215,.30),vec3(.075,.095,.155),alto)*(.80+.42*nevoa);
  ar+=vec3(1.,.60,.24)*(luz*.62+.10*exp(-length((f-vec2(950.,2800.))/vec2(1500.,1000.))*1.6)); // a luz das janelas espalha-se na neve do ar
  o=mix(o,ar,tapa); o+=vec3(1.,.62,.26)*luz*(.10+.28*mau)*(1.-tapa);
  // rajadas rentes ao chão
  float chao=smoothstep(CHAO-330.,CHAO-40.,f.y)*(1.-smoothstep(CHAO+260.,CHAO+640.,f.y)); vec2 r=vec2(e.x-cai.x*1.1,e.y*3.2-cai.y*.3)/260.;
  o+=mix(vec3(.30,.33,.42),vec3(.95,.66,.36),smoothstep(1900.,900.,f.x))*chao*pow(liso(r)*.6+liso(r*2.7)*.4,3.)*mau*(.45+.75*vento);
  // a neve que cai, de longe para perto
  float g=.10+.90*pow(c,1.25), s=0.;
  s+=flocos(e,34.,.115,.7,g*.95,1.)*.45; s+=flocos(e,46.,.105,.7,g*.95,2.)*.55; s+=flocos(e,64.,.10,.65,g*.9,3.)*.70; s+=flocos(e,64.,.095,.65,g*g*.9,9.)*.70;
  s+=flocos(e,92.,.092,.6,g*.85,4.)*.85; s+=flocos(e,92.,.085,.6,g*g*.9,8.)*.85; s+=flocos(e,140.,.080,.6,g*.75,5.)*.95; s+=flocos(e,230.,.074,.75,g*.55,6.)*.72; s+=flocos(e,420.,.080,.95,g*.32,7.)*.34;
  vec3 floco=mix(vec3(.62,.70,.88),vec3(1.,.80,.52),clamp(luz*1.6+.55*exp(-length((f-vec2(950.,2850.))/vec2(1300.,700.))*1.5),0.,1.));
  float calma=deita?smoothstep(palavras-450.,palavras+230.,e.x)*(1.-.85*k.b):smoothstep(palavras-330.,palavras+40.,e.y);
  o+=floco*s*(1.-calma*(deita?.86:.93));
  // o sossego por baixo das palavras
  if(deita) o*=1.-calma*.52; else { float L=dot(o,vec3(.35,.5,.15)); o=mix(o,vec3(.036,.050,.098)+L*vec3(.34,.36,.44),smoothstep(palavras-260.,palavras+110.,e.y)); o=mix(o,vec3(.040,.055,.108)*(.75+.7*nevoa),smoothstep(F.y-430.,F.y-30.,f.y)); }
  o*=deita?1.-.62*smoothstep(tela.y-330.,tela.y,e.y):1.; o*=mix(.78,1.,smoothstep(0.,180.,e.y));
  o*=1.+(forte-1.)*smoothstep(.86,1.,min(o.r,o.g));
  o+=(sorte(gl_FragCoord.xy+fract(tempo)*61.).x-.5)/160.; gl_FragColor=vec4(max(o,0.),1.);
}
