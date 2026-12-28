#extension GL_OES_EGL_image_external : require
// Mar: a filmagem vista de cima, com a areia, a água e a espuma na luz da hora. As ondas vêm sempre de cima, ao alto e ao baixo.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D areia, primeiro, primeiro_deitado;
uniform mat4 m;
uniform vec2 tela;
uniform float sobe, topo, ha, k, vivo, forte; // sobe: quanto da filmagem fica acima do ecrã; topo: onde começam as palavras (deitado, da esquerda para a direita)
uniform vec3 ca, cm, cf;
void main(){
  bool d=tela.x>tela.y; float Y=q.y*tela.y, y=d?(sobe+Y*2160./tela.x)/2336.:(Y+sobe)/2262.; vec2 e=vec2(q.x,min(y,.999));
  vec3 c=ha>.5?max(texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).rgb,0.):d?texture2D(primeiro_deitado,e).rgb:texture2D(primeiro,e).rgb;
  // ao alto, a areia continua para lá da filmagem
  if(!d){ float s=(y*2262.-2036.)/2100.; if(s>1.) s=2.-s; c=mix(c,texture2D(areia,vec2(q.x,clamp(s,0.,1.))).rgb,smoothstep(.9,.995,y)); }
  float L=(c.r+c.g+c.b)/3., a=clamp((c.r-c.b-.055)/.243,0.,1.);
  vec3 chao=clamp(L*.62+.361,0.,.973)*ca, agua=(c*.88+L*.12)*cm; float b=pow(clamp((L-.588)/.353,0.,1.),1.15)*.92;
  agua=mix(vec3(dot(agua,vec3(.2126,.7152,.0722))),agua,1.+.14*vivo); agua=mix(agua,cf*L,b); vec3 o=mix(agua,chao,a)*k;
  // debaixo das palavras brancas a areia fica molhada e a espuma à sombra
  float calma=d?smoothstep(topo-900.,topo+260.,q.x*tela.x):0., baixo=d?smoothstep(tela.y-520.,tela.y,Y):0.;
  o*=1.+(forte-1.)*(1.-a)*(1.-calma)*smoothstep(.74,1.02,dot(o,vec3(.2126,.7152,.0722))); o*=1.-(.24-.2*a)*pow(clamp(1.-Y/420.,0.,1.),1.3);
  float dia=smoothstep(.2,.8,ca.r);
  if(d){ float claro=(1.-(1.-calma)*(1.-.7*baixo))*smoothstep(.25,.85,dot(o,vec3(.3,.59,.11))); o*=1.-vec3(.33,.35,.36)*claro*dia; o*=1.-.10*calma*dia; }
  else o*=1.-vec3(.19,.20,.20)*a*dia*smoothstep(topo-620.,topo+40.,Y);
  o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(o,1.);
}
