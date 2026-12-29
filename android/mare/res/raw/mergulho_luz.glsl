#extension GL_OES_EGL_image_external : require
// Fundo do mar: quatro filmagens, uma por profundidade. A água tira primeiro o vermelho, depois o verde, e no fim só fica o azul.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro;
uniform mat4 m;
uniform vec2 tela, escala;
uniform vec4 palavras;  // onde começam, luz, se as há, deitado
uniform float ha, foto, forte, tempo, fundura, peixe;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 e=q*tela, v=clamp(q*escala,.001,.999); bool d=palavras.w>.5;
  vec3 o=mix(texture2D(primeiro,v).rgb,max(texture2D(filme,(m*vec4(v.x,1.-v.y,0.,1.)).xy).rgb,0.),ha*(1.-foto));
  o=pow(o,vec3(2.2)); float claro=smoothstep(.35,.95,min(o.g,o.b));
  // cada filmagem no tom da sua profundidade; dentro dela, desce-se mais um pouco à medida que a carga gasta
  float f=fract(min(fundura,.999)*4.);
  if(peixe<.5) o=pow(o*vec3(.62,1.06,1.42),vec3(1.12))*1.25;
  else if(peixe<1.5) o*=vec3(.90,.97,1.04);
  else if(peixe<2.5) o*=vec3(.46,.80,.95);
  else o*=vec3(.30,.36,.62);
  o*=exp(-f*vec3(.45,.24,.12));
  o*=mix(d?.60:.55,1.,smoothstep(0.,d?80.:190.,e.y));
  float calma=palavras.z*(d?smoothstep(palavras.x-420.,palavras.x+140.,e.x)*.74:smoothstep(palavras.x-300.,palavras.x+160.,e.y)*.50); o*=1.-calma;
  if(d) o*=1.-.5*palavras.z*smoothstep(tela.y-300.,tela.y-40.,e.y);
  o=pow(max(o*palavras.y,0.),vec3(1./2.2));
  o*=1.+(forte-1.)*claro*(1.-calma)*(peixe<1.5?1.:.25);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/200.; gl_FragColor=vec4(max(o,0.),1.);
}
