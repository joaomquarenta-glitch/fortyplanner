#extension GL_OES_EGL_image_external : require
// Fogo de artifício filmado. A água por baixo é um espelho com ondas da própria filmagem.
precision highp float;
varying vec2 q;
uniform samplerExternalOES filme;
uniform sampler2D ruido;
uniform mat4 m;
uniform vec2 tela;
uniform vec4 lugar;     // canto e escala da filmagem, altura da linha de água
uniform vec4 palavras;  // onde começam, luz, se as há, clarão do estouro
uniform float ha, forte, tempo;
const vec2 F=vec2(1560.,2774.);
float liso(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture2D(ruido,(i+f+.5)/256.).r; }
float acaso(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
vec3 ceu(vec2 e){
  vec2 t=(e-lugar.xy)/lugar.z/F; t.x=abs(mod(t.x+1.,2.)-1.); // para lá da margem, o céu continua ao espelho
  float dentro=smoothstep(0.,.004,t.y)*step(t.y,1.); t=clamp(t,vec2(.001),vec2(.999));
  return max(texture2D(filme,(m*vec4(t.x,1.-t.y,0.,1.)).xy).rgb,0.)*dentro*ha;
}
void main(){
  vec2 e=q*tela; bool d=tela.x>tela.y; float agua=lugar.w; vec3 o;
  if(e.y<agua) o=ceu(e);
  else {
    // quanto mais perto de quem vê, maiores as ondas e mais comprido o reflexo
    float p=(e.y-agua)/(tela.y-agua), g=mix(.09,.012,sqrt(p)), v=tempo*.9;
    float a=liso(vec2(e.x*g*.35+v*.6,(e.y-agua)*g*1.6-v*2.2))-.5, b=liso(vec2(e.x*g*.9-v*.8+31.,(e.y-agua)*g*3.6-v*3.1+7.))-.5, onda=a*.7+b*.3;
    float alto=agua-(e.y-agua)*(d?5.2:3.4)-6.; vec2 r=vec2(e.x+onda*(10.+70.*p),alto+onda*(60.+520.*p)); r.y=min(r.y,agua-4.);
    vec3 s=ceu(r)*.40+ceu(r+vec2(0.,-46.-90.*p))*.32+ceu(r+vec2(0.,52.+80.*p))*.28;
    o=s*(.62-.20*p)*(.72+1.1*max(onda+.12,0.))+vec3(.006,.009,.018);
  }
  o*=1.+.10*palavras.w;
  // por baixo das palavras a festa fica mais escura, para as letras brancas se lerem
  float calma=palavras.z*(d?smoothstep(palavras.x-260.,palavras.x+240.,e.x)*.52:smoothstep(palavras.x-300.,palavras.x+160.,e.y)*.46);
  o*=1.-calma; o*=mix(.72,1.,smoothstep(0.,d?90.:210.,e.y))*palavras.y;
  float L=max(o.r,max(o.g,o.b)); o*=1.+(forte-1.)*smoothstep(.62,1.,L)*(1.-calma);
  o+=(acaso(gl_FragCoord.xy+floor(fract(tempo)*61.))-.5)/255.; gl_FragColor=vec4(max(o,0.),1.);
}
