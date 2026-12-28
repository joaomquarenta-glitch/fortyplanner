#extension GL_OES_EGL_image_external : require
// Cascata: onde a água corre há uma rocha por trás; com menos carga os fios secam de fora para dentro até sobrar um.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro, rocha, mapa;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;     // canto esquerdo da filmagem, altura do lago no ecrã, escala, carga
uniform float ha, forte, tempo, palavras, achata; // achata: quanto a parede se encolhe na vertical para caber inteira
const vec2 F=vec2(1440.,2560.); const float P=2341.;
float acaso(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float liso(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(acaso(i),acaso(i+vec2(1.,0.)),f.x),mix(acaso(i+vec2(0.,1.)),acaso(i+vec2(1.,1.)),f.x),f.y); }
vec3 V(vec2 e){ return ha>.5?max(texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).rgb,0.):texture2D(primeiro,e).rgb; }
void main(){
  vec2 e=q*tela; float c=lugar.w, z=lugar.z, y=lugar.y-e.y; bool d=tela.x>tela.y;
  vec2 f=vec2((e.x-lugar.x)/z,P-(y>0.?y/(z*achata):y/z)); vec2 g=f;
  if(f.x>F.x) f.x=2.*F.x-f.x; if(f.y>F.y) f.y=2.*F.y-f.y;
  vec2 t=clamp(f/F,vec2(.001),vec2(.999)); vec3 v=V(t), r=texture2D(rocha,t).rgb; vec2 k=texture2D(mapa,t).rg;
  // cada fio corre enquanto a carga passa do seu ponto; a beira desfaz-se em gotas que descem
  float lago=smoothstep(2300.,2355.,f.y), clara=dot(v,vec3(.3,.55,.15));
  float gota=mix(liso(vec2(f.x*.10,f.y*.010-tempo*2.3))+.5*liso(vec2(f.x*.27,f.y*.022-tempo*4.4)),liso(f*vec2(.035,.11)+vec2(tempo*.5,-tempo*.7))+.5*liso(f*vec2(.10,.26)-vec2(tempo*.8,tempo*.4)),lago);
  float s=k.r-((gota-.75)*.22+(clara-.62)*.16)*smoothstep(.01,.16,k.r), sobra=c*1.04+.014-s, corre=smoothstep(-.03-.16*k.r,.05+.20*k.r,sobra);
  // perto de secar já não é um lençol: são fios, com a rocha a ver-se por entre eles
  float fios=liso(vec2(f.x*.42+3.*liso(vec2(f.x*.02,f.y*.011)),f.y*.0045-tempo*1.7))*.65+liso(vec2(f.x*.95,f.y*.009-tempo*2.9))*.35; fios=mix(smoothstep(.22,.70,fios),1.,lago*.6);
  corre*=mix((.25+.75*fios)*mix(.76,.96,c),1.,smoothstep(.02,.26+.12*(1.-c),sobra)); vec3 o=mix(v,mix(r,v,corre),k.g);
  // caudal enorme: a água das duas quedas engrossa e junta-se
  float cheia=smoothstep(.45,1.,c); vec2 u=clamp((f+vec2(26.,-70.))/F,vec2(.001),vec2(.999)); vec3 w=max(V(u)-texture2D(rocha,u).rgb,0.)*texture2D(mapa,u).g;
  vec3 mais=(max(v-r,0.)*.55+w*.55)*k.g*cheia; o=1.-(1.-o)*(1.-min(mais,.9));
  // deitado, a parede continua para a direita com a pedra e o musgo de mais acima
  if(d) o=mix(o,texture2D(rocha,clamp((g-vec2(400.,700.))/F,vec2(.001),vec2(.999))).rgb,smoothstep(1300.,1430.,g.x));
  o*=mix(vec3(.80,.90,1.02),vec3(1.),.45+.55*c);
  o=pow(max(o,0.),vec3(d?.80:.90));
  // a névoa que sobe do lago
  vec2 n=(f-vec2(670.,2300.))/vec2(620.,560.); float nevoa=(liso(f/vec2(210.,170.)+vec2(tempo*.10,tempo*.22))*.6+liso(f/vec2(90.,80.)+vec2(-tempo*.13,tempo*.4))*.4)*exp(-dot(n,n)*1.5)*c*c;
  o=mix(o,vec3(.80,.88,.90),nevoa*.62);
  // o lago perde-se no escuro, por baixo das palavras
  float l=max(-y-60.,0.); o*=exp(-l/(d?170.:330.))*(1.-smoothstep(110.,330.,l)); o+=vec3(.012,.022,.026)*smoothstep(0.,200.,l);
  float calma=d?smoothstep(palavras-420.,palavras+60.,e.x):smoothstep(palavras-240.,palavras+40.,e.y); o*=mix(1.,d?.62:.42,calma);
  o*=mix(.62,1.,smoothstep(0.,230.,e.y));
  o*=1.+(forte-1.)*smoothstep(.72,.98,min(o.r,o.g))*k.g;
  o=max(o,vec3(.010,.014,.016)); o+=(acaso(gl_FragCoord.xy+fract(tempo)*61.)-.5)/200.;
  gl_FragColor=vec4(o,1.);
}
