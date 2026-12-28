#extension GL_OES_EGL_image_external : require
// Aurora boreal: a noite é uma fotografia sem aurora; a aurora é o filme, e com menos carga assenta no horizonte até ser um fio.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro, ceu, estrelas;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;     // canto esquerdo da filmagem, altura do horizonte no ecrã, escala, carga
uniform float ha, forte, tempo, palavras, achata; // achata: quanto o céu se encolhe na vertical para caber mais
const vec2 F=vec2(1296.,2304.); const float H=2050.;
float acaso(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 V(vec2 f){ vec2 e=clamp(f/F,vec2(.002),vec2(.998)); return ha>.5?max(texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).rgb,0.):texture2D(primeiro,e).rgb; }
void main(){
  vec2 e=q*tela; float c=lugar.w, z=lugar.z, y=lugar.y-e.y; bool d=tela.x>tela.y;
  vec2 f=vec2((e.x-lugar.x)/z,H-(y>0.?y/(z*achata):y/z)); vec4 b=texture2D(ceu,clamp(f/F,vec2(.001),vec2(.999))); float s=b.a, alto=max(H-f.y,0.);
  float cresce=smoothstep(0.,1.,c), S=mix(.075,1.,pow(c,.95)), k=alto/S;
  // a aurora do filme, descida até ao horizonte; o cimo desfaz-se para não se ver onde a filmagem acaba
  float onda=1.+.20*sin(f.x*.0052+tempo*.045+1.)+.10*sin(f.x*.0121-tempo*.07);
  vec3 a=V(vec2(f.x,y>0.?H-k:f.y)); a=max(a-.012,0.)*mix(1.,1.-smoothstep(H*.22,H*.94,k*onda),1.-c*c*c)*(1.-smoothstep(H*.96,H*1.10,k));
  a*=mix(.62,1.,cresce); if(y<=0.) a*=mix(.25,1.,cresce);
  // as cores que a máquina apaga nas partes mais claras: verde vivo em baixo, violeta nos raios altos
  float l=dot(a,vec3(.3,.55,.15)); a=max(mix(vec3(l),a,1.55),0.);
  float cima=smoothstep(500.,1750.,k)*c, raio=1.-smoothstep(.22,.62,l); a=mix(a,l*vec3(1.05,.62,1.75),cima*(.22+.38*raio)*step(0.,y));
  // a noite: azul fundo, mais escura e mais estrelada quando a aurora se vai
  vec3 n=b.rgb; float w=dot(n,vec3(.3,.55,.15)); n=mix(mix(vec3(w),n,.8)*mix(.55,1.,c),w*vec3(.40,.72,1.42)*mix(.62,.85,c),s);
  vec3 t=texture2D(estrelas,clamp(f/F,vec2(.001),vec2(.999))).rgb*s; float g=max(t.r,max(t.g,t.b));
  t=mix(vec3(g),t,.55)*(1.+.40*sin(tempo*2.1+acaso(floor(f/7.))*40.)*smoothstep(.05,.35,g))*mix(1.7,1.05,c)*(1.-.75*smoothstep(.10,.6,l));
  float calma=d?smoothstep(palavras-420.,palavras+60.,e.x):smoothstep(palavras-260.,palavras+60.,e.y);
  t*=1.-(d?.85*calma*smoothstep(170.,300.,e.y):calma);
  vec3 o=n+a+t; o*=1.+(forte-1.)*smoothstep(.62,.95,max(o.r,o.g));
  o*=mix(1.,d?.42:.55,calma);
  // junto às palavras a praia perde-se no escuro
  o=mix(o,vec3(.008,.014,.020)+vec3(.006,.040,.034)*mix(.35,1.,c)*(d?0.:exp(-max(-y-120.,0.)/620.)),d?.75*smoothstep(1090.,1230.,e.y):smoothstep(2140.,2296.,f.y));
  o=max(o,vec3(.006,.010,.016)); o+=(acaso(gl_FragCoord.xy+fract(tempo)*61.)-.5)/110.;
  gl_FragColor=vec4(max(o,0.),1.);
}
