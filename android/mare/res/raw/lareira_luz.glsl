#extension GL_OES_EGL_image_external : require
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro, brasas, contorno;
uniform mat4 m;
uniform vec2 tela;
uniform float ha, forte, tempo;
uniform vec4 lugar; // canto da filmagem no ecrã, carga, escurecer atrás das palavras a partir desta altura
// um só vídeo com duas filmagens a cinzento: em cima as chamas dos toros, sem os toros; em baixo as chamas altas
// um preto mais escuro do que o preto do vídeo chega negativo, e pow() de um negativo dava pontos azuis no telemóvel
float V(vec2 e){ return max(ha>.5 ? texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).g : texture2D(primeiro,e).g,0.); }
float grao(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5; }
float liso(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(grao(i),grao(i+vec2(1.,0.)),f.x),mix(grao(i+vec2(0.,1.)),grao(i+vec2(1.,1.)),f.x),f.y)+.5; }
float toros(vec2 f){ return V(clamp(vec2(f.x/1472.,f.y/1944.),vec2(.001,.001),vec2(.999,.5535)))*step(0.,f.y)*step(0.,f.x)*step(f.x,1472.); }
vec3 chama(float l){ l=max(l,1e-4); return vec3(1.-exp(-4.2*l),1.-exp(-1.75*pow(l,1.25)),.72*pow(l,1.9)); }
vec3 cena(vec2 f, float c, float bate){
  vec2 e=clamp(f/vec2(1472.,1080.),vec2(.002),vec2(.998));
  vec3 b=texture2D(brasas,e).rgb; b.g=min(b.g,b.r*.9); b.b=min(b.b,b.g*.72); float L=max(dot(b,vec3(.3,.55,.15)),1e-4);
  float beira=smoothstep(0.,240.,f.y)*smoothstep(0.,130.,f.x)*smoothstep(1472.,1300.,f.x);
  // brasas: respiram devagar e ficam mais vermelhas à medida que a carga acaba
  float quente=smoothstep(.10,.34,b.r-b.b), sopro=.62+.75*liso(f/95.+vec2(0.,tempo*.16))*(.6+.8*liso(f/240.-vec2(tempo*.21,0.)));
  vec3 lenha=mix(vec3(L),b,.62)*vec3(.98,.97,1.08)*mix(.20,1.15,smoothstep(0.,.8,c))*bate;
  float fim=1.-smoothstep(.05,.55,c);
  vec3 brasa=mix(b*1.12,vec3(pow(L,.8)*1.25,pow(L,1.5)*.62,pow(L,2.4)*.35),fim*.85)*mix(mix(1.,sopro,.35),sopro,fim)*mix(.74,1.,smoothstep(0.,.3,c));
  vec3 o=mix(lenha,brasa,quente)*beira;
  // chamas dos toros: com menos carga encolhem até só ficar a brasa
  float a=smoothstep(.02,.55,c), l=max(toros(f)-(1.-a)*.42,0.)*mix(.0,1.35,sqrt(a));
  // chamas altas, atrás dos toros
  float alta=smoothstep(.22,1.,c), x=(f.x-745.)/520., topo=828.*mix(.35,1.42,alta)*(1.-.42*min(x*x,1.5)), v=(600.-f.y)/topo;
  float t=0.; if(v>0.&&v<1.&&alta>0.) t=V(vec2(clamp(.5+x*.40,.004,.996),(1080.+828.*(1.-v)-4.)/1944.))*smoothstep(1.,.75,v)*(1.-smoothstep(.75,1.08,abs(x)))*texture2D(contorno,e*step(0.,f.y)).g;
  t*=smoothstep(0.,.35,alta)*mix(.75,1.05,alta);
  float s=l+t*(1.-.5*l); o=o*(1.-.55*min(s,1.))+chama(s)*(1.+(forte-1.)*smoothstep(.45,1.,s));
  // a luz do fogo no ar e na parede do fundo
  vec2 d=(f-vec2(740.,430.))/vec2(760.,820.); o+=vec3(.30,.085,.035)*exp(-dot(d,d)*1.6)*(.10+.62*c*c)*bate;
  return o;
}
void main(){
  vec2 P=q*tela, f=P-lugar.xy; float c=lugar.z, bate=.90+.20*liso(vec2(tempo*3.1,3.))*(1.+.4*c)-.04, chao=1034.;
  vec3 o;
  if(f.y<chao) o=cena(f,c,bate);
  else { // a pedra diante da lareira devolve a luz
    float k=f.y-chao, r=.5+.5*liso(P/vec2(46.,9.)); vec3 z=vec3(0.);
    for(int i=-2;i<=2;i++) z+=cena(vec2(f.x+float(i)*(8.+k*.07),chao-k*.62-abs(float(i))*3.),c,bate);
    float x=(f.x-740.)/(560.+k*.35);
    o=z/5.*.34*r*exp(-k/330.)+vec3(.19,.048,.040)*(.20+.80*c)*bate*exp(-x*x)*exp(-k/430.)*(.8+.4*r);
    o+=vec3(.018,.014,.024); o=mix(z/5.,o,smoothstep(-6.,54.,k)); // a beira da pedra não corta o lume a direito
    o*=mix(1.,.62,smoothstep(lugar.w-60.,lugar.w+160.,P.y));
  }
  o=max(o,vec3(.016,.012,.022));
  o+=grao(gl_FragCoord.xy)/220.; gl_FragColor=vec4(o,1.);
}
