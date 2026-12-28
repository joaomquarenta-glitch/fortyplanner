#extension GL_OES_EGL_image_external : require
// Fundo do mar: a superfície filmada por baixo. A água tira primeiro o vermelho, depois o verde, e no fim só fica o azul.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;     // no ecrã: x do sol, topo da filmagem, largura, altura
uniform vec4 palavras;  // onde começam, luz, se as há, deitado
uniform float ha, forte, tempo, fundura;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 e=q*tela; bool d=palavras.w>.5; vec2 t;
  // para os lados a água abre-se cada vez mais, para uma só filmagem encher o ecrã deitado
  float x=e.x-lugar.x, a=1./lugar.z; t.x=.54+(d&&x>0.?a*x/(1.+x*.00058):a*x); t.y=(e.y-lugar.y)/lugar.w;
  float b=clamp(t.y,.004,.985); vec2 v=vec2(abs(1.-abs(1.-clamp(t.x,-.5,1.5))),b); v.x=clamp(v.x,.002,.998);
  vec3 o=mix(texture2D(primeiro,v).rgb,max(texture2D(filme,(m*vec4(v.x,1.-v.y,0.,1.)).xy).rgb,0.),ha);
  // onde a filmagem acaba, continua o azul fundo
  o=mix(o,vec3(.050,.115,.245),smoothstep(.80,.97,t.y));
  o=pow(o,vec3(2.2)); float sol=smoothstep(.55,.95,min(o.g,o.b));
  // cada metro de água por cima come um bocado da luz
  float f=fundura*1.15+max(t.y-.35,0.)*(.35+fundura*.5); vec3 come=exp(-f*vec3(3.0,1.25,.62))*mix(1.,.80,fundura);
  // o sol, que a câmara deixou todo branco, ganha um centro e um halo, e atravessa melhor a água do que o resto
  vec2 r=vec2((t.x-.54)*.5648,t.y-.20); float centro=exp(-dot(r,r)*95.); come=mix(come,sqrt(come)*vec3(.62,.96,1.),sol*centro*.85); o*=come*mix(1.,.62+.38*centro,sol*min(fundura*2.5,1.));
  o+=vec3(.0004,.0022,.0085)*fundura;
  o*=mix(d?.55:.50,1.,smoothstep(0.,d?80.:190.,e.y));
  float calma=palavras.z*(d?smoothstep(palavras.x-420.,palavras.x+140.,e.x)*.80:smoothstep(palavras.x-260.,palavras.x+160.,e.y)*.45); o*=1.-calma;
  if(d) o*=1.-.55*palavras.z*smoothstep(tela.y-300.,tela.y-40.,e.y);
  o=pow(max(o*palavras.y,0.),vec3(1./2.2));
  o*=1.+(forte-1.)*sol*(1.-calma)*(1.-.75*fundura);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/200.; gl_FragColor=vec4(max(o,0.),1.);
}
