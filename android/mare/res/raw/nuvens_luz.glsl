#extension GL_OES_EGL_image_external : require
// Mar de nuvens: cada ponto da serra tem uma altitude; o que fica abaixo do nível das nuvens desaparece nelas. A carga é o nível.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro, serra, altura;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;     // canto esquerdo da fotografia, altura do horizonte no ecrã, escala, carga
uniform float ha, forte, tempo, palavras;
uniform vec2 vento;     // força da rajada, e o caminho que as rajadas já fizeram
const vec2 F=vec2(2978.,2341.); const float H=678.7;
float acaso(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float liso(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(acaso(i),acaso(i+vec2(1.,0.)),f.x),mix(acaso(i+vec2(0.,1.)),acaso(i+vec2(1.,1.)),f.x),f.y); }
float V(vec2 e){ e=clamp(e,vec2(.001),vec2(.999)); return max(ha>.5?texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).g:texture2D(primeiro,e).g,0.); }
void main(){
  vec2 e=q*tela; float c=lugar.w, z=lugar.z; bool d=tela.x>tela.y;
  vec2 f=vec2((e.x-lugar.x)/z,H+(e.y-lugar.y)/z), t=clamp(f/F,vec2(.001),vec2(.999));
  // por cima da fotografia o céu continua, cada vez mais azul
  float alto=max(-f.y,0.); vec3 o=texture2D(serra,vec2(t.x,max(t.y,.012))).rgb; vec2 k=texture2D(altura,t).rg;
  float azul=smoothstep(520.,-900.,f.y); o=mix(o,mix(o*vec3(.62,.74,.98),vec3(.17,.26,.50),smoothstep(100.,900.,alto)),azul*k.g);
  // o nível das nuvens: cheio, só os cumes ficam de fora; vazio, sobra névoa nos vales mais fundos
  float y=e.y-lugar.y, prof=max(y,0.)/z, nivel=mix(-.02,.80,pow(c,.8));
  float g=mix(1.35,1.,c), px=(e.x-tela.x*.5)*g; vec2 u=d?vec2(.5+px/2772.*.96/g,.012+.97*(1.-exp(-prof*g/1000.))):vec2(.36+px/2500.,.012+.97*(1.-exp(-prof*g/1150.)));
  u.x+=.006*sin(tempo*.021);
  float n=V(u); if(!d) n=mix(n,V(vec2(.62-px/2500.,.27+max(prof-800.,0.)/1568.*.70)),smoothstep(.46,.66,u.y)); float brisa=liso(vec2(f.x/210.-tempo*.05-vento.y*.16,f.y/70.))*.55+liso(vec2(f.x/75.-tempo*.09-vento.y*.30,f.y/40.+tempo*.03))*.3+liso(vec2(f.x/27.-tempo*.12-vento.y*.45,f.y/16.+tempo*.05))*.15;
  // a beira das nuvens sobe e desce contra a rocha
  float s=nivel-k.r+(n-.42)*.16+(brisa-.5)*(.19+.07*vento.x)+vento.x*.035, dentro=max(smoothstep(-.045,.05,s)*(1.-k.g),smoothstep(F.y-560.,F.y-120.,f.y+(brisa-.5)*260.));
  // a luz do sol, que está à direita e baixo, doura os cimos das nuvens; as covas ficam na sombra azul do anoitecer
  float cima=smoothstep(.12,.80,n), sol=exp(-pow(abs(f.x-2920.)/1900.,2.)), longe=exp(-prof/150.);
  vec3 nuvem=mix(vec3(.25,.31,.47),mix(vec3(.86,.72,.72),vec3(1.,.83,.63),sol),cima); nuvem=mix(nuvem,mix(vec3(.80,.74,.76),vec3(1.,.83,.62),sol),longe*.75);
  // névoa fina que passa à frente das rochas perto das nuvens
  float veu=smoothstep(-.20,.02,s)*(1.-k.g)*(.25+.75*brisa)*(.55+.30*vento.x); o=mix(o,mix(vec3(.62,.64,.74),vec3(.98,.80,.64),sol),veu*(1.-dentro)); o=mix(o,nuvem,dentro);
  // a noite chega de baixo: as palavras brancas ficam sobre azul
  float calma=d?smoothstep(palavras-700.,palavras+250.,e.x)*.95:smoothstep(palavras-620.,palavras+160.,e.y), baixo=d?smoothstep(tela.y-420.,tela.y,e.y)*.55:0.; calma=1.-(1.-calma)*(1.-baixo);
  float L=dot(o,vec3(.3,.55,.15)); o=mix(o,d?o*vec3(.34,.41,.60)*(1.-.45*exp(-length(f-vec2(F.x,140.))/260.)):vec3(.05,.08,.17)+L*vec3(.27,.31,.43),calma*(d?1.:.94));
  o*=mix(.80,1.,smoothstep(0.,200.,e.y));
  o*=1.+(forte-1.)*smoothstep(.80,1.,min(o.r,o.g))*(1.-calma);
  o+=(acaso(gl_FragCoord.xy+fract(tempo)*61.)-.5)/200.; gl_FragColor=vec4(o,1.);
}
