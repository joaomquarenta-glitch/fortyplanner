// O emblema do Sporting em relevo sobre o tecido de uma camisola, a bater como um coração.
precision highp float; varying vec2 q;
uniform sampler2D emblema, tecido; uniform vec2 tela; uniform vec4 olha;
uniform vec4 lugar;   // centro do emblema, meia altura e carga
uniform float palavras, forte;
uniform vec4 bate;    // força do aperto de agora, segundos desde esta batida e desde a anterior, tamanho da batida
const float FORMA = 1280./1767.; // largura do emblema por altura (sporting.py)

vec3 le(vec2 d){ return texture2D(emblema, d*.5+.5).rgb; }
float dentro(vec2 d){ return step(abs(d.x),1.)*step(abs(d.y),1.); }
// a onda que cada batida manda pelo tecido fora: cresce depressa, alarga e perde-se
float onda(float r, float s){ float c=.62+s*2.1, l=.10+s*.16, x=(r-c)/l; return exp(-x*x)*exp(-s*2.6)*smoothstep(0.,.07,s); }

void main(){
  vec2 e=q*tela, c=lugar.xy; float H=lugar.z, carga=lugar.w, aperto=bate.x;
  vec2 d=(e-c)/H; float r=length(d*vec2(1.06,.92)); vec2 v=d/max(r,.001);
  float o=(onda(r,bate.y)+onda(r,bate.z))*bate.w;

  // ---------- o tecido ----------
  vec2 f=(e-tela*.5-v*o*15.-v*aperto*7.*exp(-r*r*.9))/2880.+.5;
  float fio=texture2D(tecido,f).r, vida=mix(.42,1.,carga);
  // listas largas, tom sobre tom, como as da camisola
  float lista=smoothstep(-.12,.12,sin((e.y-c.y)*3.14159265/212.+1.5708));
  vec3 cor=mix(vec3(.0,.150,.098),vec3(.012,.245,.160),lista);
  float foco=exp(-r*r*.62), luz=(.16+.95*foco)*vida;
  vec3 x=cor*(.34+1.25*fio)*luz*1.5;
  // a luz por trás do emblema acende com a batida e corre pelas malhas com a onda
  float brasa=aperto*exp(-max(r-.55,0.)*2.6); x+=vec3(.05,.62,.36)*(.25+fio)*(brasa*.55+o*.42)*vida;
  x+=vec3(.55,1.,.75)*pow(fio,4.)*(o*.35+brasa*.16)*vida;
  // atrás das palavras o tecido fica na sombra
  x*=1.-.52*smoothstep(palavras-260.,palavras+60.,e.y);

  // ---------- o emblema ----------
  float cresce=1.+aperto*.062; vec2 g=d/cresce/vec2(FORMA,1.);
  // a sombra afasta-se quando ele salta para a frente
  vec2 s=(d-vec2(.006,.030+.022*aperto))/cresce/vec2(FORMA,1.); float sombra=0.;
  for(int i=0;i<8;i++){ float a=float(i)*.7854, w=mod(float(i),2.)<.5 ? .035 : .075; vec2 z=s+vec2(cos(a),sin(a))*w*(1.+aperto); sombra+=texture2D(emblema,z*.5+.5,3.).g*dentro(z); }
  x*=1.-.80*smoothstep(0.,1.,sombra/8.);
  // lê-se em todo o ecrã, com ou sem emblema: só assim o ecrã escolhe bem o tamanho da textura e a beira não deixa risco
  {
    vec3 m=le(g); m.g*=dentro(g); float p=1.6/1280.; vec2 u=g*.5+.5;
    vec2 n2=vec2(texture2D(emblema,u-vec2(p,0.)).b-texture2D(emblema,u+vec2(p,0.)).b, texture2D(emblema,u-vec2(0.,p*FORMA)).b-texture2D(emblema,u+vec2(0.,p*FORMA)).b);
    vec3 n=normalize(vec3(n2*3.4,1.)); vec2 vira=olha.xy*34.; vec3 l=normalize(vec3(-.42+vira.x,-.72+vira.y,.95));
    float cai=max(dot(n,l),0.)/.76, brilho=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),26.);
    // o esmalte: o verde e o branco do clube, com uma faixa de luz que passeia quando se inclina o telemóvel
    float faixa=exp(-pow((g.x*.62+g.y*.78+.30-vira.x*1.8-vira.y*1.2)/.34,2.));
    vec3 verde=vec3(0.,.502,.325), branco=vec3(.965,.985,.972), t=mix(verde,branco,m.r);
    float dia=mix(.84,1.,carga); t*=(.27+.69*cai)*dia*(1.+.16*aperto);
    t+=mix(vec3(.04,.17,.11),vec3(.04),m.r)*faixa*dia+vec3(.9,1.,.94)*brilho*.34*dia;
    t*=1.+(forte-1.)*(.25+.75*aperto)*smoothstep(.55,1.,m.r);
    x=mix(x,t,smoothstep(.0,1.,m.g));
  }
  x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(max(x,0.),1.);
}
