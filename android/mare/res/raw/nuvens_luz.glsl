#extension GL_OES_EGL_image_external : require
// Mar de nuvens: uma filmagem verdadeira, do sol da tarde até ao anoitecer. A carga é a hora do dia.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;   // canto e escala da filmagem no ecrã, onde começam as palavras
uniform float ha, foto, forte, tempo, luz;
const vec2 F=vec2(1600.,3048.);
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 e=q*tela; bool d=tela.x>tela.y; vec2 t=clamp((e-lugar.xy)/lugar.z/F,vec2(.001),vec2(.999)); float palavras=lugar.w;
  vec3 o=mix(texture2D(primeiro,t).rgb,max(texture2D(filme,(m*vec4(t.x,1.-t.y,0.,1.)).xy).rgb,0.),ha*(1.-foto));
  // as palavras brancas ficam sobre azul de noite, e a rocha continua a ver-se por baixo
  float calma=d?smoothstep(palavras-620.,palavras+260.,e.x)*.90:smoothstep(palavras-430.,palavras+150.,e.y)*.93, baixo=d?smoothstep(tela.y-420.,tela.y,e.y)*.55:0.; calma=1.-(1.-calma)*(1.-baixo);
  float L=dot(o,vec3(.3,.55,.15)); o=mix(o,vec3(.035,.055,.120)+L*vec3(.27,.31,.43),calma);
  o*=mix(d?.86:.74,1.,smoothstep(0.,d?120.:300.,e.y))*luz;
  o*=1.+(forte-1.)*smoothstep(.80,1.,min(o.r,min(o.g,o.b)))*(1.-calma);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/160.; gl_FragColor=vec4(max(o,0.),1.);
}
