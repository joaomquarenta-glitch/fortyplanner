#extension GL_OES_EGL_image_external : require
// Medusas: a filmagem dá a claridade de cada uma; a cor vai do azul fundo ao branco frio, como a luz delas dentro de água.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 palavras;  // onde começam, luz, se as há, deitado
uniform float ha, forte, tempo, carga;
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 e=q*tela, t; bool d=palavras.w>.5; float larga=max(tela.x,tela.y*.5625)*1.015, alta=larga/.5625;
  t=d?vec2((e.x-tela.x*.5)/larga+.5,(e.y-tela.y*.5)/alta+.30):(e-tela*.5)/vec2(larga,alta)+.5; t=clamp(t,.002,.998);
  float L=mix(texture2D(primeiro,t).g,max(texture2D(filme,(m*vec4(t.x,1.-t.y,0.,1.)).xy).g,0.),ha);
  // a luz corre devagar pelo cardume, e com pouca carga só as mais acesas se vêem
  float corre=.5+.5*sin(tempo*.62831853+t.y*5.+t.x*2.), x=pow(max(L,.0005),mix(1.75,1.,carga))*mix(.66,1.,carga); x*=1.+(.05+.13*(1.-carga))*(corre-.5)*2.;
  float x2=x*x; vec3 o=x*mix(vec3(.10,.40,.92),vec3(.26,.56,1.),carga)+x2*x*mix(vec3(.42,.38,.10),vec3(.62,.40,.02),carga)+vec3(.004,.012,.034);
  float calma=palavras.z*(d?smoothstep(palavras.x-420.,palavras.x+120.,e.x)*.66:smoothstep(palavras.x-300.,palavras.x+120.,e.y)*.60); o*=1.-calma;
  o*=mix(.55,1.,smoothstep(0.,d?80.:200.,e.y)); if(d) o*=1.-.45*palavras.z*smoothstep(tela.y-300.,tela.y-40.,e.y);
  o*=palavras.y*(1.+(forte-1.)*smoothstep(.55,.95,x)*(1.-calma));
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/200.; gl_FragColor=vec4(max(o,0.),1.);
}
