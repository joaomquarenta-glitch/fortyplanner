#extension GL_OES_EGL_image_external : require
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D areia, primeiro, nuvens;
uniform mat4 m;
uniform vec2 tela;
uniform float ha, forte, tempo;
uniform vec3 lugar; // horizonte, altura do sol acima dele, carga
float dobra(float x){ x=mod(x,2.); return x>1.?2.-x:x; } // deitado, a filmagem repete-se ao espelho
// cinco horas do dia, de cima para o horizonte: cores medidas nas filmagens
vec3 rampa(vec3 a, vec3 b, vec3 d, vec3 e, float t){ return t<.33 ? mix(a,b,smoothstep(0.,.33,t)) : t<.66 ? mix(b,d,smoothstep(.33,.66,t)) : mix(d,e,smoothstep(.66,1.,t)); }
float grao(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5; }
void main(){
  float H=lugar.x, h=lugar.y, c=lugar.z, X=q.x*tela.x, Y=q.y*tela.y, v=H-Y, x_=dobra(X/1272.), longe=step(tela.y,tela.x)*smoothstep(960.,1500.,X);
  // quanto pesa cada hora: dia, dourado, laranja, coral, fim
  float p0=smoothstep(.70,1.,c), p1=smoothstep(.45,.70,c), p2=smoothstep(.22,.45,c), p3=smoothstep(.03,.22,c);
  float dia=p0, claro=p1, fim=1.-p2, noite=1.-p3;
  float t=clamp(1.-v/1150.,0.,1.);
  vec3 ceu=rampa(vec3(.17,.15,.33),vec3(.36,.19,.40),vec3(.70,.24,.34),vec3(.93,.36,.20),t);
  ceu=mix(ceu,rampa(vec3(.62,.33,.50),vec3(.86,.38,.42),vec3(.97,.43,.33),vec3(.98,.50,.30),t),p3);
  ceu=mix(ceu,rampa(vec3(1.,.66,.30),vec3(1.,.57,.27),vec3(.97,.48,.28),vec3(.86,.44,.32),t),p2);
  ceu=mix(ceu,rampa(vec3(.99,.80,.50),vec3(1.,.80,.48),vec3(1.,.76,.44),vec3(.98,.70,.42),t),p1);
  ceu=mix(ceu,rampa(vec3(.22,.46,.78),vec3(.40,.60,.83),vec3(.68,.75,.81),vec3(.95,.84,.66),t),p0);
  ceu+=vec3(.09,.0,.06)*4.*p0*(1.-p0); // entre o azul e o dourado passa por um rosa leve
  vec2 d=vec2(X-684.,v-h); float r=length(d), R=93.;
  vec3 halo=mix(mix(vec3(1.,.80,.30),vec3(1.,.93,.74),dia),vec3(1.,.44,.13),fim);
  float g=.95*exp(-max(r-R,0.)/62.)+.62*exp(-max(r-R,0.)/(230.+190.*dia))*(1.-.35*fim);
  ceu=mix(ceu,halo,clamp(g,0.,1.)); ceu+=halo*.35*exp(-max(r-R,0.)/28.)*(1.-.6*fim);
  // nuvens finas, fotografadas, a passar muito devagar: brancas de dia, acesas por baixo ao pôr do sol
  float alem=1.-exp(-max(v,0.)/900.); float n=texture2D(nuvens,vec2(X/mix(3000.,2100.,alem)+.06+mod(tempo*.0011,2.),1.-clamp(v/1500.,.004,.996))).g;
  n*=smoothstep(8.,130.,v)*(1.-.75*exp(-max(r-R,0.)/70.));
  float ao=exp(-r/620.); vec3 acesa=mix(mix(vec3(1.,.86,.66),vec3(1.),dia),mix(vec3(.74,.27,.50),vec3(1.,.74,.44),clamp(ao*1.7,0.,1.)),fim);
  acesa=mix(acesa,mix(vec3(.40,.22,.47),vec3(1.,.56,.40),clamp(ao*1.8,0.,1.)),noite);
  ceu=mix(ceu,acesa,n*mix(mix(.55,.62,dia),mix(.70,.66,noite),fim));
  float disco=1.-smoothstep(R-2.5,R+2.5,r), baixo=clamp((d.y+R)/(2.*R),0.,1.);
  vec3 cor=mix(mix(vec3(1.,1.,.88),vec3(1.),dia),mix(vec3(1.,.56,.17),vec3(1.,.90,.42),baixo),fim);
  ceu=mix(ceu,cor*(1.+(forte-1.)*(1.-.6*fim)),disco);
  // mar filmado
  float fy=Y-H+15.; vec2 e=vec2(clamp(x_,.001,.999),clamp(fy/832.,.001,.999));
  vec3 f=ha>.5 ? max(texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).rgb,0.) : texture2D(primeiro,e).rgb; float L=dot(f,vec3(.3,.55,.15));
  f=mix(f,(L<.30?L:.30+(L-.30)*.30)*mix(f/max(L,.05),vec3(1.32,.84,.94),.8),longe); L=dot(f,vec3(.3,.55,.15)); // só há um caminho de luz, o que está debaixo do sol
  float brilho=smoothstep(.52,.9,L)*step(0.,fy), perto=exp(-pow(abs(X-684.)/(210.+.32*max(fy,0.)),2.));
  vec3 agua=f;
  agua=mix(agua,mix(mix(f*vec3(1.05,.98,1.12),L*vec3(.98,.80,.90),.35),vec3(1.,.96,.80)*(.5+.55*L),brilho),claro);
  agua=mix(agua,mix(L*vec3(.62,.93,1.22)*.98,vec3(1.,.97,.88)*(.55+.55*L),brilho),dia);
  vec3 tarde=mix(L*vec3(.72,.40,.52)+vec3(.02,.0,.04),vec3(1.,.44,.17)*(.12+1.05*pow(L,2.6)),brilho*perto);
  tarde*=mix(1.,.72,noite); agua=mix(agua,tarde,fim);
  agua*=1.+(forte-1.)*brilho*smoothstep(.8,1.,L)*(1.-fim);
  float s=(fy-740.)/2100.; vec3 a=texture2D(areia,vec2(x_,clamp(s>1.?2.-s:s,0.,1.))).rgb; float la=dot(a,vec3(.33));
  float gr=clamp((la-.72)*3.2+.72,.2,1.3);
  vec3 tom=mix(mix(mix(vec3(.17,.13,.27),vec3(.25,.17,.34),p3),vec3(.25,.20,.36),p2),vec3(.27,.26,.42),p1); tom=mix(tom,vec3(.27,.33,.44),p0);
  // areia molhada: devolve um pouco da cor do céu junto à água
  float molha=exp(-max(fy-740.,0.)/330.)*(.35+.65*exp(-pow(abs(X-684.)/430.,2.)));
  vec3 chao=gr*tom*(.95-.45*smoothstep(760.,1850.,fy))+mix(halo,vec3(.80,.50,.95),.55)*molha*.26*gr;
  agua=mix(agua,chao,smoothstep(735.,830.,fy));
  vec3 o=mix(agua,ceu,smoothstep(-1.,1.,v));
  o*=1.-vec3(.46,.42,.32)*step(tela.y,tela.x)*smoothstep(850.,2050.,X); // deitado, o lado das palavras fica mais fundo
  o+=grao(gl_FragCoord.xy)/200.; gl_FragColor=vec4(o,1.);
}
