#extension GL_OES_EGL_image_external : require
// Neve: uma cabana iluminada à noite. Com a carga cheia há tempestade; quando a bateria desce, a neve abranda, o céu abre e aparecem as estrelas.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform mat4 m; uniform float ha;
uniform sampler2D casa, mapa;
uniform vec2 tela, cai, roda, voa;  // cai: caminho que a neve fez a mais ou a menos do que na filmagem; roda: para que lado o vento a inclina; voa: o caminho da névoa
uniform vec4 lugar;            // canto da fotografia, chão da cabana no ecrã, escala, carga
uniform float forte, tempo, palavras, vento;
const vec2 F=vec2(2772.,3704.); const float CHAO=3074.;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
uniform sampler2D ruido; float liso(vec2 p){ vec2 i=floor(p),f=fract(p); return texture2D(ruido,(i+f*f*(3.-2.*f)+.5)/256.).r; }
// neve verdadeira, filmada; perto é a mesma neve maior, longe é mais miúda. «quantos» apaga primeiro os flocos mais fracos
float neva(vec2 e,float z,vec2 onde,float quantos){
  vec2 p=e-tela*vec2(.5,.3); p=vec2(p.x*roda.x+p.y*roda.y,p.y*roda.x-p.x*roda.y); vec2 u=fract((p/z-cai)/vec2(1024.,1864.)+onde);
  float v=max(texture2D(filme,(m*vec4(u.x,1.-u.y,0.,1.)).xy).g-.012,0.), corta=mix(.42,.0,quantos); return max(v-corta,0.)/(1.-corta);
}
void main(){
  vec2 e=q*tela; float c=lugar.w, z=lugar.z; bool deita=tela.x>tela.y;
  vec2 f=vec2((e.x-lugar.x)/z,CHAO+(e.y-lugar.y)/z), t=clamp(f/F,vec2(.001),vec2(.999));
  vec3 o=max(texture2D(casa,t).rgb,0.), k=texture2D(mapa,t).rgb; float ceu=smoothstep(.08,.92,k.r), luz=k.b*k.b;
  float mau=smoothstep(.12,.85,c);
  // névoa de neve levantada: anda com o vento e enche primeiro o que está longe
  vec2 n=(e-voa*.35)/420.; float nevoa=liso(n)*.55+liso(n*2.3+7.)*.30+liso(n*5.1+3.)*.15;
  float tapa=mau*mix(.10,1.,k.g); tapa=clamp(tapa*(.62+.75*(nevoa-.35)+.14*vento),0.,.97); tapa=mix(tapa,max(tapa,mau*.97),ceu);
  float alto=clamp((CHAO-f.y)/3000.,0.,1.); vec3 ar=mix(vec3(.185,.215,.30),vec3(.075,.095,.155),alto)*(.80+.42*nevoa);
  ar+=vec3(1.,.60,.24)*(luz*.62+.10*exp(-length((f-vec2(950.,2800.))/vec2(1500.,1000.))*1.6)); // a luz das janelas espalha-se na neve do ar
  o=mix(o,ar,tapa); o+=vec3(1.,.62,.26)*luz*(.10+.28*mau)*(1.-tapa);
  // rajadas rentes ao chão
  float chao=smoothstep(CHAO-330.,CHAO-40.,f.y)*(1.-smoothstep(CHAO+260.,CHAO+640.,f.y)); vec2 r=vec2(e.x-voa.x*1.1,e.y*3.2-voa.y*.3)/260.;
  o+=mix(vec3(.30,.33,.42),vec3(.95,.66,.36),smoothstep(1900.,900.,f.x))*chao*pow(liso(r)*.6+liso(r*2.7)*.4,3.)*mau*(.45+.75*vento);
  // a neve que cai, de longe para perto
  float g=clamp(c*1.02+(vento-.35)*.30*c,0.,1.), s=0., a=0.;
  a=neva(e,1.42,vec2(.0),mix(.30,1.,g)); s=a*1.55;
  a=neva(e,.93,vec2(.37,.61),mix(.05,1.,g)); s+=a*1.25*smoothstep(.04,.45,g);
  a=neva(e,.58,vec2(.71,.23),g); s+=a*.95*smoothstep(.30,.80,g)*mix(.35,1.,k.g);
  a=neva(e,2.9,vec2(.13,.83),g); s+=a*.60*smoothstep(.55,1.,g);
  s=(1.-exp(-s*1.5))*ha;
  vec3 floco=mix(vec3(.62,.70,.88),vec3(1.,.80,.52),clamp(luz*1.6+.55*exp(-length((f-vec2(950.,2850.))/vec2(1300.,700.))*1.5),0.,1.));
  float calma=deita?smoothstep(palavras-450.,palavras+230.,e.x)*(1.-.85*k.b):smoothstep(palavras-330.,palavras+40.,e.y);
  o+=floco*s*(1.-calma*(deita?.86:.93));
  // o sossego por baixo das palavras
  if(deita) o*=1.-calma*.52; else { float L=dot(o,vec3(.35,.5,.15)); o=mix(o,vec3(.036,.050,.098)+L*vec3(.34,.36,.44),smoothstep(palavras-260.,palavras+110.,e.y)); o=mix(o,vec3(.040,.055,.108)*(.75+.7*nevoa),smoothstep(F.y-430.,F.y-30.,f.y)); }
  o*=deita?1.-.62*smoothstep(tela.y-330.,tela.y,e.y):1.; o*=mix(.78,1.,smoothstep(0.,180.,e.y));
  o*=1.+(forte-1.)*smoothstep(.86,1.,min(o.r,o.g));
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/160.; gl_FragColor=vec4(max(o,0.),1.);
}
