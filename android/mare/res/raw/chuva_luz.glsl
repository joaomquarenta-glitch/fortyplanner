#extension GL_OES_EGL_image_external : require
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D primeiro, nuvens, raios;
uniform mat4 m;
uniform vec2 tela;
uniform float ha, forte, tempo;
uniform vec4 lugar;  // horizonte, carga, onde começam as palavras, quanto se atenua a chuva nelas
uniform vec4 raio;   // qual, centro, brilho, espelhado
uniform vec2 clarao; // centro, força
// um só vídeo com três filmagens: chuva forte na água, primeiras gotas na água, chuva a cair (deitada)
float F(vec2 e){ return max(ha>.5 ? texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).g : texture2D(primeiro,e).g,0.); }
// deitado, a filmagem repete-se ao lado, com 160 pontos cruzados
float lado(vec2 b, vec2 k, float X){
  if(tela.x<tela.y) return F(b+k*X/1272.);
  float a=mod(X,1112.), t=smoothstep(0.,160.,a); return t>.999?F(b+k*a/1272.):mix(F(b+k*(a+1112.)/1272.),F(b+k*a/1272.),t);
}
float grao(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5; }
float nuvem(float X, float v){
  float s=max(1.05,lugar.x/1010.*1.05);
  return texture2D(nuvens,vec2(.5+(X+22.*sin(tempo*.035)-tela.x*.5)/(max(s*1272.,tela.x*1.04)),1.-clamp(v/(1010.*s),.004,.998))).g;
}
vec3 ceu(float X, float v, float t){ // t: tempestade
  float n=nuvem(X,v), h=exp(-max(v,0.)/300.);
  vec3 forte_=mix(vec3(.022,.026,.066),vec3(.27,.26,.43),n*n)+vec3(.075,.085,.15)*h;
  vec3 calma=mix(vec3(.12,.19,.33),vec3(.42,.53,.70),n)+vec3(.24,.23,.22)*h;
  float x=(X-clarao.x)/620.;
  return mix(calma,forte_,t)+clarao.y*(.10+n*n*1.05+.22*h)*vec3(.74,.66,1.)*(.30+.70*exp(-x*x));
}
float risco(float X, float v){ // o raio filmado
  if(raio.z<.002) return 0.;
  float k=raio.x, w=k<.5?1.:k<1.5?1.:k<2.5?1.12:.66; w*=max(lugar.x,700.);
  vec2 e=vec2((X-raio.y)/w*raio.w+.5,k<1.5?1.-v/w:(lugar.x-v)/w);
  if(e.x<.002||e.x>.998||e.y<.002||e.y>.998) return 0.;
  vec2 z=vec2(mod(k,2.),floor(k/2.)); float r=texture2D(raios,(e+z)*.5).g, b=0.;
  // clarão à volta do raio
  for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 d=vec2(cos(a),sin(a)); b+=texture2D(raios,(clamp(e+d*.011,.002,.998)+z)*.5).g+texture2D(raios,(clamp(e+d*.028,.002,.998)+z)*.5).g*.6; }
  return (r+b*.075)*raio.z;
}
void main(){
  float H=lugar.x, c=lugar.y, X=q.x*tela.x, Y=q.y*tela.y, v=H-Y, t=smoothstep(.12,.85,c);
  vec3 o;
  if(v>0.){
    float r=risco(X,v); o=ceu(X,v,t)+r*mix(vec3(.70,.60,1.),vec3(1.),smoothstep(.2,.9,r))*1.15*(1.+(forte-1.)*r);
  } else {
    float f=-v, y=clamp(f/1772.,.001,.999)*.6963;
    float yb=pow(y/.6963,.72)*.6963; // as gotas junto ao horizonte ficam mais achatadas
    float g=mix(lado(vec2(.501,yb),vec2(.498,0.),X),lado(vec2(.001,y),vec2(.498,0.),X),smoothstep(.22,.55,c))*2.-1.; // relevo da água, à volta de zero
    g*=smoothstep(2772.-1000.+60.,1500.,f)*smoothstep(0.,60.,f);
    float vivo=mix(.75,1.,t)*smoothstep(-.02,.10,c)*(.55+.45*smoothstep(0.,.10,c)), d=g*vivo;
    vec3 r=ceu(X+d*160.,f*.80+d*260.,t);
    float escuro=mix(1.,.30,smoothstep(lugar.z-H-420.,lugar.z-H+260.,f));
    o=r*mix(.80,.62,t)*(1.+d*mix(2.6,3.4,t))*escuro;
    o+=max(d,0.)*mix(vec3(.30,.36,.44),vec3(.26,.27,.40),t)*(.6+.4*escuro);
    float z=(X-clarao.x)/(70.+.34*f); o+=clarao.y*exp(-z*z)*(.10+max(d,0.)*3.2*escuro)*vec3(.80,.74,1.)*(.35+.65*escuro);
    o=max(o,vec3(.010,.014,.030));
  }
  // o véu da chuva esconde a linha do horizonte
  o=mix(o,ceu(X,8.,t)*1.05,exp(-abs(v)/mix(34.,60.,t))*mix(.85,.92,t));
  // chuva a cair: com pouca carga ficam só os riscos mais vivos
  float p=lado(vec2(clamp(Y/2772.,.001,.999),.6975),vec2(0.,.3013),X);
  float a=smoothstep(.10,.95,c), chuva=pow(clamp(p*1.7,0.,1.),mix(5.,1.9,a))*mix(.0,.62,sqrt(a))*(1.-.35*clarao.y);
  o+=chuva*(vec3(.50,.55,.70)+clarao.y*vec3(.8,.75,1.))*mix(1.,.45,smoothstep(lugar.z-260.,lugar.z+60.,Y)*lugar.w);
  o*=1.-.40*step(tela.y,tela.x)*smoothstep(850.,2050.,X); // deitado, o lado das palavras fica mais fundo
  o+=grao(gl_FragCoord.xy)/200.; gl_FragColor=vec4(o,1.);
}
