#extension GL_OES_EGL_image_external : require
// Cascata: três quedas de água verdadeiras, uma para cada caudal. A água nunca se corta: vê-se como foi filmada.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro, rocha, ruido;
uniform mat4 m;
uniform vec2 tela, F;     // o ecrã e o tamanho da filmagem
uniform vec4 lugar;       // canto da filmagem no ecrã, escala, onde começam as palavras
uniform vec3 queda;       // no ecrã: meio e altura do fundo da queda, e largura da névoa
uniform float ha, foto, forte, tempo, qual, carga, luz;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float liso(vec2 p){ vec2 i=floor(p),f=fract(p); return texture2D(ruido,(i+f*f*(3.-2.*f)+.5)/256.).r; }
void main(){
  vec2 e=q*tela; bool d=tela.x>tela.y; vec2 g=(e-lugar.xy)/lugar.z, f=g;
  if(f.x>F.x) f.x=2.*F.x-f.x; if(f.x<0.) f.x=-f.x; if(f.y>F.y) f.y=2.*F.y-f.y; if(f.y<0.) f.y=-f.y;
  vec2 t=clamp(f/F,vec2(.001),vec2(.999));
  vec3 o=mix(texture2D(primeiro,t).rgb,max(texture2D(filme,(m*vec4(t.x,1.-t.y,0.,1.)).xy).rgb,0.),ha*(1.-foto));
  // deitada, a parede da queda do meio continua para a direita com a pedra e o musgo de mais acima
  if(d&&qual>.5&&qual<1.5) o=mix(o,texture2D(rocha,clamp((g-vec2(400.,700.))/F,vec2(.001),vec2(.999))).rgb,smoothstep(1300.,1430.,g.x));
  float L=dot(o,vec3(.3,.55,.15));
  // a rocha cor de ferro do fio dos Açores passa a ardósia, e a água fica branca
  if(qual>1.5){ o=mix(o,L*vec3(.93,1.,1.05),smoothstep(-.01,.07,o.r-o.g)); o*=.90; }
  if(qual>.5&&qual<1.5) o=pow(o,vec3(d?.80:.90));
  // a névoa que sobe de onde a água cai
  vec2 n=(e-queda.xy)/vec2(queda.z,queda.z*.8); float v=(liso(e/vec2(210.,170.)+vec2(tempo*.10,tempo*.22))*.6+liso(e/vec2(90.,80.)+vec2(-tempo*.13,tempo*.4))*.4)*exp(-dot(n,n)*1.5);
  o=mix(o,vec3(.78,.87,.90),v*(qual<.5?.42:qual<1.5?.30:.16));
  // onde a filmagem acaba por baixo, a água perde-se no escuro em vez de se repetir ao contrário
  o*=1.-.93*smoothstep(F.y-190.,F.y-10.,g.y);
  // as palavras brancas ficam no escuro da floresta
  float p=lugar.w, calma=d?smoothstep(p-420.,p+80.,e.x)*.86:smoothstep(p-150.,p+230.,e.y)*.88, baixo=d?smoothstep(tela.y-330.,tela.y-40.,e.y)*.62:0.; calma=1.-(1.-calma)*(1.-baixo);
  L=dot(o,vec3(.3,.55,.15)); o=mix(o,vec3(.010,.018,.020)+min(L,.5)*vec3(.16,.21,.21),calma);
  o*=mix(d?.80:.66,1.,smoothstep(0.,d?120.:260.,e.y))*mix(.88,1.,carga)*luz;
  o*=1.+(forte-1.)*smoothstep(.72,.98,min(o.r,o.g))*(1.-calma);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/200.; gl_FragColor=vec4(max(o,0.),1.);
}
