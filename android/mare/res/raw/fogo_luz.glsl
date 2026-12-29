#extension GL_OES_EGL_image_external : require
// Fogo de artifício filmado, no ecrã todo. O que se vê em baixo é a água verdadeira da filmagem: aqui não se inventa nada.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform mat4 m;
uniform vec2 tela;
uniform vec2 escala;    // que parte da filmagem cabe no ecrã
uniform vec4 palavras;  // onde começam, luz, se as há, clarão do estouro
uniform float ha, forte, tempo;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 e=q*tela; bool d=tela.x>tela.y;
  vec2 t=vec2(.5+(q.x-.5)*escala.x,q.y*escala.y); t=clamp(t,vec2(.001),vec2(.999));
  vec3 o=max(texture2D(filme,(m*vec4(t.x,1.-t.y,0.,1.)).xy).rgb,0.)*ha;
  o*=1.+.10*palavras.w;
  // por baixo das palavras a festa fica mais escura, para as letras brancas se lerem
  float calma=palavras.z*(d?smoothstep(palavras.x-260.,palavras.x+240.,e.x)*.52:smoothstep(palavras.x-300.,palavras.x+160.,e.y)*.46);
  o*=1.-calma; o*=mix(.72,1.,smoothstep(0.,d?90.:210.,e.y))*palavras.y;
  float L=max(o.r,max(o.g,o.b)); o*=1.+(forte-1.)*smoothstep(.62,1.,L)*(1.-calma);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/255.; gl_FragColor=vec4(max(o,0.),1.);
}
