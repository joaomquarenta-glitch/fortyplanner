#extension GL_OES_EGL_image_external : require
// Mar: a filmagem vista de cima, com a areia, a água e a espuma na luz da hora. As ondas vêm sempre de cima, ao alto e ao baixo.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D areia, base, primeiro, primeiro_deitado; // areia: uma praia lisa fotografada de cima, em cor relativa (.5 = a cor média); base: a cor da areia do filme, sem ondas
uniform mat4 m;
uniform vec2 tela;
uniform float sobe, topo, ha, k, vivo, forte; // sobe: quanto da filmagem fica acima do ecrã; topo: onde começam as palavras (deitado, da esquerda para a direita)
uniform vec3 ca, cm, cf;
void main(){
  bool d=tela.x>tela.y; float Y=q.y*tela.y, y=d?(sobe+Y*2160./tela.x)/2336.:(Y+sobe)/2262.; vec2 e=vec2(q.x,min(y,.999));
  vec3 c=ha>.5?max(texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).rgb,0.):d?texture2D(primeiro_deitado,e).rgb:texture2D(primeiro,e).rgb;
  float L=(c.r+c.g+c.b)/3., a=clamp((c.r-c.b-.055)/.243,0.,1.);
  vec3 chao=clamp(L*.62+.361,0.,.973)*ca, agua=(c*.88+L*.12)*cm; float b=pow(clamp((L-.588)/.353,0.,1.),1.15)*.92;
  agua=mix(vec3(dot(agua,vec3(.2126,.7152,.0722))),agua,1.+.14*vivo); agua=mix(agua,cf*L,b); vec3 o=mix(agua,chao,a)*k;
  // a areia seca ou molhada, onde não há água por cima, é a fotografia de uma praia verdadeira; a espuma fina deixa ver o relevo por baixo
  float dia=smoothstep(.2,.8,ca.r), U=q.x*tela.x, V=d?sobe*tela.x/2160.+Y:Y+sobe; U=abs(mod(U+1272.,2544.)-1272.); V-=d?500.:860.; if(V>3600.) V=7200.-V;
  float palavra=d?smoothstep(topo-200.,topo+200.,q.x*tela.x):smoothstep(topo-200.,topo+100.,Y); vec3 g=mix(texture2D(areia,vec2(U/1272.,clamp(V/3600.,0.,1.))).rgb*1.992,vec3(1.),.35*palavra); g*=pow(dot(g,vec3(.30,.55,.15)),1.5*(1.-dia)); // de noite os tons largos precisam de mais força
  vec3 B=mix(texture2D(base,e).rgb,vec3(.829,.735,.555),d?0.:smoothstep(.86,1.3,y)); vec3 D=abs(c-B);
  float puro=max(1.-smoothstep(.055,.14,max(D.r,max(D.g,D.b))),d?0.:smoothstep(.95,.985,y));
  vec3 terra=clamp((B.r+B.g+B.b)*.2067+.361,0.,.973)*ca*g*k;
  o=mix(o*mix(vec3(1.),g,.5*a),terra,puro); a=max(a,puro);
  // debaixo das palavras brancas a areia fica molhada e a espuma à sombra
  float calma=d?smoothstep(topo-900.,topo+260.,q.x*tela.x):0., baixo=d?smoothstep(tela.y-520.,tela.y,Y):0.;
  o*=1.+(forte-1.)*(1.-a)*(1.-calma)*smoothstep(.74,1.02,dot(o,vec3(.2126,.7152,.0722))); o*=1.-(.24-.2*a)*pow(clamp(1.-Y/420.,0.,1.),1.3);
  if(d){ float claro=(1.-(1.-calma)*(1.-.7*baixo))*smoothstep(.25,.85,dot(o,vec3(.3,.59,.11))); o*=1.-vec3(.33,.35,.36)*claro*dia; o*=1.-.10*calma*dia; }
  else o*=1.-vec3(.19,.20,.20)*a*dia*smoothstep(topo-620.,topo+40.,Y);
  o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(o,1.);
}
