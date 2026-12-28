#extension GL_OES_EGL_image_external : require
// Vulcão filmado: a filmagem cresce e encolhe à volta da cratera, com as margens a desfazerem-se no escuro.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;     // cratera no ecrã, altura da filmagem, força
uniform vec4 palavras;  // onde começam, luz, se as há, deitado
uniform float ha, forte, tempo;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 e=q*tela; float s=lugar.z, c=(lugar.w-.3)/.7;
  vec2 t=(e-lugar.xy)/vec2(s*.5625,s)+vec2(.53,.722), v=clamp(t,vec2(.001),vec2(.999));
  vec3 o=max(texture2D(filme,(m*vec4(v.x,1.-v.y,0.,1.)).xy).rgb,0.)*ha;
  o=max(o-.012*(1.-c),0.);
  // a câmara puxou a lava para o cor de rosa: volta a ser cor de lava, e só o mais quente fica quase branco
  o=vec3(o.r,min(o.g+o.r*pow(o.r,1.2)*.17,1.),o.b*mix(.30,.62,smoothstep(.45,.9,o.g)));
  // só se desfazem as margens que o ecrã mostra
  float meio=s*.5625, esq=lugar.x-.53*meio, dir=lugar.x+.47*meio, cima=lugar.y-.722*s;
  float lados=mix(1.,smoothstep(0.,.16,t.x),smoothstep(-20.,60.,esq))*mix(1.,smoothstep(0.,.16,1.-t.x),smoothstep(-20.,60.,tela.x-dir));
  o*=lados*mix(1.,smoothstep(0.,.22,t.y),smoothstep(-40.,120.,cima))*smoothstep(0.,.12,1.-t.y)*step(0.,t.x)*step(t.x,1.)*step(0.,t.y)*step(t.y,1.);
  // o clarão da lava no fumo e no céu à volta, a tremer devagar
  vec2 g=(e-lugar.xy+vec2(0.,s*.22))/vec2(s*.42,s*.48);
  o+=(1.-o)*vec3(.085,.020,.006)*exp(-dot(g,g))*(.35+.65*c)*(.92+.08*sin(tempo*1.7)*sin(tempo*2.9+1.));
  float calma=palavras.z*(palavras.w>.5?smoothstep(palavras.x-260.,palavras.x+240.,e.x)*.6:smoothstep(palavras.x-120.,palavras.x+160.,e.y)*.6);
  o*=(1.-calma)*(.70+.30*c)*palavras.y*mix(.75,1.,smoothstep(0.,palavras.w>.5?90.:210.,e.y));
  float L=max(o.r,max(o.g,o.b)); o*=1.+(forte-1.)*smoothstep(.62,1.,L)*(1.-calma);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/255.; gl_FragColor=vec4(max(o,0.),1.);
}
