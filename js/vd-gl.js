// A imagem do editor de vídeo, na placa gráfica. O mesmo código desenha o que se vê e o ficheiro final.
import { tabela } from './ed-filtros.js';
export const EFEITOS = [['', 'Nenhum'], ['cassete', 'Cassete'], ['falha', 'Falha'], ['prisma', 'Prisma'], ['sonho', 'Sonho'], ['filme', 'Filme antigo'], ['treme', 'Tremer'], ['pulsa', 'Pulsar'], ['espelho', 'Espelho'], ['caleido', 'Caleidoscópio'], ['pixel', 'Píxeis'], ['luzes', 'Fugas de luz'], ['negativo', 'Negativo']];
export const TRANS = [['', 'Nenhuma'], ['fundir', 'Fundir'], ['preto', 'Pelo preto'], ['branco', 'Pelo branco'], ['desliza', 'Deslizar'], ['sobe', 'Subir'], ['empurra', 'Empurrar'], ['zoom', 'Mergulhar'], ['gira', 'Girar'], ['limpa', 'Cortina'], ['circulo', 'Círculo'], ['mole', 'Desfocar'], ['pixel', 'Píxeis'], ['falha', 'Falha'], ['queima', 'Luz']];
const nE = (id) => Math.max(0, EFEITOS.findIndex((e) => e[0] === id)), nT = (id) => Math.max(0, TRANS.findIndex((e) => e[0] === id));
const VS = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';
const CAB = `#version 300 es
precision highp float;precision highp sampler3D;out vec4 o;uniform vec2 R;uniform float t;
float al(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+1.),f.x),f.y);}
`;
const FS = CAB + `uniform sampler2D T;uniform sampler3D L;uniform mat3 M;uniform vec2 S;uniform int fx,fundo;uniform float fk,nit,vin,gra,op,raio,temL,solto,mip;uniform vec4 ck;uniform float ckS;
const vec3 Y=vec3(.2126,.7152,.0722);
vec3 mole(vec2 u){float s=R.x/R.y,q=S.x/S.y;vec2 k=q>s?vec2(s/q,1):vec2(1,q/s);u=(u-.5)*k*.92+.5;vec3 c=vec3(0);float w=0.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){float g=exp(-float(i*i+j*j)*.28);c+=g*textureLod(T,clamp(u+vec2(i,j)*.028,.01,.99),mip).rgb;w+=g;}return c/w*.62;}
vec4 le(vec2 p){vec2 u=(M*vec3(p,1)).xy;vec2 e=.75*vec2(length(vec2(M[0][0],M[1][0])),length(vec2(M[0][1],M[1][1])));vec2 b=smoothstep(-e,e,u)*smoothstep(-e,e,1.-u);float d=b.x*b.y;
 vec4 c=texture(T,clamp(u,vec2(.0005),vec2(.9995)));if(nit>0.){vec2 h=1.2/S;vec3 v=texture(T,u+vec2(h.x,0)).rgb+texture(T,u-vec2(h.x,0)).rgb+texture(T,u+vec2(0,h.y)).rgb+texture(T,u-vec2(0,h.y)).rgb;c.rgb=clamp(c.rgb+(c.rgb-v*.25)*nit*1.6,0.,1.);}
 if(solto>.5){if(raio>0.){vec2 q=abs((u-.5)*S)-(S*.5-raio*min(S.x,S.y));float z=length(max(q,0.))-raio*min(S.x,S.y);d*=1.-smoothstep(-1.,1.,z*e.x*S.x/ (e.x*S.x+.0001)/max(e.x*S.x,.5));}return vec4(c.rgb,c.a*d);}
 vec3 f=fundo==1&&d<1.?mole(p/R):fundo==2?vec3(1):vec3(0);return vec4(mix(f,c.rgb,d*c.a),1);}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),c0=p;float m=min(R.x,R.y);vec2 q=(p-.5*R)/m;vec4 c;float n24=floor(t*24.);
 if(fx==1){float l=floor(p.y/m*240.);p.x+=(al(vec2(l,n24))-.5)*fk*m*.006+sin(p.y/m*9.+t*3.)*fk*m*.002;float z=fract(t*.13);p.x+=smoothstep(.03,0.,abs(p.y/R.y-z))*fk*m*.05;float s=fk*m*.006;c=le(p);c.r=le(p+vec2(s,0)).r;c.b=le(p-vec2(s,0)).b;c.rgb=mix(c.rgb,vec3(dot(c.rgb,Y)),.25*fk);c.rgb*=1.-.13*fk*step(.5,fract(p.y/m*270.));c.rgb+=(al(p+n24)-.5)*.12*fk;}
 else if(fx==2){float g=floor(t*9.),f=step(.45,al(vec2(g,3.)));float l=floor(p.y/m*(6.+14.*al(vec2(g,1.))));float d=(al(vec2(l,g))-.5)*step(.62,al(vec2(l,g+7.)))*f*fk*m*.22;p.x+=d;float s=f*fk*m*.018;c=le(p);c.r=le(p+vec2(s,0)).r;c.b=le(p-vec2(s,0)).b;}
 else if(fx==3){vec2 s=q*fk*m*.055;c=le(p);c.r=le(p-s).r;c.b=le(p+s).b;}
 else if(fx==4){c=le(p);vec3 b=vec3(0);for(int i=0;i<12;i++){float a=float(i)*2.4,r=sqrt(float(i)+.5)*.011*m;b+=le(p+vec2(cos(a),sin(a))*r).rgb;}b/=12.;c.rgb=mix(c.rgb,1.-(1.-c.rgb)*(1.-b*b*.9),fk);}
 else if(fx==5){p+=(vec2(al(vec2(n24,1.)),al(vec2(n24,2.)))-.5)*fk*m*.006;c=le(p);float y=dot(c.rgb,Y);c.rgb=mix(c.rgb,vec3(y)*vec3(1.04,1.,.92),.85*fk);c.rgb*=1.+(al(vec2(n24,5.))-.5)*.16*fk;c.rgb+=(al(floor(c0/m*700.)+n24)-.5)*.16*fk;float x=al(vec2(floor(n24/3.),9.));c.rgb+=smoothstep(.0012,0.,abs(c0.x/R.x-x))*.3*fk*step(.4,al(vec2(n24,8.)));c.rgb*=1.-smoothstep(.45,1.,length(q))*fk*.7;}
 else if(fx==6){vec2 s=vec2(ru(vec2(t*13.,1.)),ru(vec2(t*13.,9.)))-.5;p=(p-.5*R)/(1.+.05*fk)+.5*R+s*fk*m*.06;c=le(p);}
 else if(fx==7){float b=pow(.5+.5*cos(t*6.2832*1.6),6.);p=(p-.5*R)/(1.+.13*fk*b)+.5*R;c=le(p);c.rgb*=1.+.18*b*fk;}
 else if(fx==8){p.x=p.x>R.x*.5?R.x-p.x:p.x;c=le(p);}
 else if(fx==9){float a=atan(q.y,q.x)+t*.12,k=6.2832/(4.+floor(fk*8.));a=abs(mod(a,k)-k*.5);p=vec2(cos(a),sin(a))*length(q)*m+.5*R;c=le(p);}
 else if(fx==10){float s=m*(.004+.05*fk);p=(floor(p/s)+.5)*s;c=le(p);}
 else if(fx==11){c=le(p);vec2 g=c0/m;float a=smoothstep(.35,.95,ru(g*1.3+vec2(t*.5,-t*.2))),b=smoothstep(.4,1.,ru(g*1.1+vec2(-t*.4,t*.3)+7.));vec3 f=a*vec3(1.,.36,.12)+b*vec3(.95,.12,.42);f*=smoothstep(.1,.75,length(q));c.rgb=1.-(1.-c.rgb)*(1.-clamp(f*fk*1.2,0.,1.));}
 else c=le(p); if(fx==12)c.rgb=mix(c.rgb,1.-c.rgb,fk);
 if(ck.a>0.){vec3 k=ck.rgb;vec2 a=vec2(dot(c.rgb,vec3(-.1687,-.3313,.5)),dot(c.rgb,vec3(.5,-.4187,-.0813))),b=vec2(dot(k,vec3(-.1687,-.3313,.5)),dot(k,vec3(.5,-.4187,-.0813)));float d=distance(a,b),z=smoothstep(ck.a*.45,ck.a*.45+ckS*.25+.01,d);vec2 h=normalize(b+1e-5);float x=max(0.,dot(a,h))*(1.-smoothstep(ck.a*.45,ck.a*.45+.35,d));a-=h*x;float y=dot(c.rgb,vec3(.299,.587,.114));c.rgb=clamp(vec3(y+1.402*a.y,y-.344*a.x-.714*a.y,y+1.772*a.x),0.,1.);c.a*=z;}
 if(temL>.5)c.rgb=texture(L,clamp(c.rgb,0.,1.)*(32./33.)+.5/33.).rgb;
 if(vin!=0.){float v=smoothstep(.25,1.05,length((c0/R-.5)*vec2(1.25)));c.rgb=vin>0.?c.rgb*(1.-v*vin*.85):mix(c.rgb,vec3(1),-vin*v*.8);}
 if(gra>0.){float y=dot(c.rgb,Y);c.rgb+=(al(floor(c0/m*900.)+floor(t*24.)*1.7)-.5)*gra*.26*(1.-y*.6);}
 c.rgb+=(al(c0+.37)-.5)/255.;c.a*=op;o=vec4(clamp(c.rgb,0.,1.)*c.a,c.a);}`;
const FT = CAB + `uniform sampler2D A,B;uniform float k;uniform int id;
vec3 a(vec2 u){return texture(A,vec2(u.x,1.-u.y)).rgb;}vec3 b(vec2 u){return texture(B,vec2(u.x,1.-u.y)).rgb;}
bool d(vec2 u){return all(greaterThanEqual(u,vec2(0)))&&all(lessThanEqual(u,vec2(1)));}
vec2 es(vec2 u){return 1.-abs(1.-mod(u,2.));}
void main(){vec2 u=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R;float e=k*k*(3.-2.*k),z=k<.5?4.*k*k*k:1.-pow(-2.*k+2.,3.)/2.,s=sin(k*3.14159);vec3 c;float m=min(R.x,R.y);vec2 q=(u-.5)*R/m;
 if(id==1)c=mix(a(u),b(u),e);
 else if(id==2)c=k<.5?a(u)*(1.-e*2.):b(u)*(e*2.-1.);
 else if(id==3)c=k<.5?mix(a(u),vec3(1),e*2.):mix(b(u),vec3(1),2.-e*2.);
 else if(id==4){float x=u.x-1.+z;c=x>=0.?b(vec2(x,u.y)):a(vec2(u.x+z*.3,u.y))*(1.-.4*z);}
 else if(id==5){float y=u.y-1.+z;c=y>=0.?b(vec2(u.x,y)):a(vec2(u.x,u.y+z*.3))*(1.-.4*z);}
 else if(id==6){float l=s*.05;c=vec3(0);for(int i=0;i<9;i++){vec2 v=u+vec2(z+(float(i)/8.-.5)*l,0);c+=v.x<1.?a(v):b(v-vec2(1,0));}c/=9.;}
 else if(id==7){c=vec3(0);for(int i=0;i<12;i++){float r=1.-s*.16*float(i)/11.;vec2 w=(u-.5)*r;c+=z<.5?a(w/(1.+z*2.4)+.5):b(w*(1.-(1.-z)*.7)+.5);}c/=12.;}
 else if(id==8){c=vec3(0);float g=z<.5?z*1.6:(z-1.)*1.6;for(int i=0;i<10;i++){float h=g+(float(i)/9.-.5)*s*.22;mat2 r=mat2(cos(h),-sin(h),sin(h),cos(h));vec2 w=es(r*q*(1.-s*.25)*m/R+.5);c+=z<.5?a(w):b(w);}c/=10.;}
 else if(id==9){float x=smoothstep(-.02,.02,z*1.06-.03-u.x);c=mix(a(u),b(u),x);}
 else if(id==10){float r=z*1.05*length(R/m)*.5;c=mix(b(u),a(u),smoothstep(r-.012,r+.012,length(q)+(z<=0.?1.:0.)));}
 else if(id==11){c=vec3(0);for(int i=0;i<20;i++){float g=float(i)*2.4,r=sqrt(float(i))*.018*s;vec2 w=es(u+vec2(cos(g),sin(g))*r*m/R);c+=mix(a(w),b(w),e);}c/=20.;}
 else if(id==12){float g=m*(.002+.09*s);vec2 w=(floor(u*R/g)+.5)*g/R;c=k<.5?a(w):b(w);}
 else if(id==13){float g=floor(k*14.),l=floor(u.y*18.);float x=(al(vec2(l,g))-.5)*s*.35*step(.4,al(vec2(l,g+3.)));vec2 w=es(u+vec2(x,0)),v=vec2(.03*s,0);bool f=al(vec2(l,g+9.))<e;c=f?vec3(b(es(w+v)).r,b(w).g,b(es(w-v)).b):vec3(a(es(w+v)).r,a(w).g,a(es(w-v)).b);}
 else if(id==14){float f=ru(q*1.6+vec2(k*2.,0))*.5+.5;float g=smoothstep(0.,1.,s)*f;c=mix(a(u),b(u),smoothstep(.35,.65,k));c=1.-(1.-c)*(1.-clamp(vec3(1.5,.75,.36)*g*g*1.5,0.,1.));}
 else c=a(u);o=vec4(c,1);}`;
const FC = '#version 300 es\nprecision highp float;out vec4 o;uniform sampler2D T;uniform vec2 R;uniform float vira;void main(){vec2 u=gl_FragCoord.xy/R;if(vira>.5)u.y=1.-u.y;o=texture(T,u);}';

// ---------- a cor de um pedaço, numa tabela ----------
const cores = new Map();
export const AJ = ['exp', 'con', 'alt', 'som', 'bra', 'pre', 'temp', 'tint', 'sat', 'vib', 'des'];
/** Junta os ajustes e o filtro numa só tabela de 33³ cores. null = não há nada para mudar. */
export function corDe(a, fil, propria) {
  if (!AJ.some((n) => a[n]) && !fil.id) return null; const ch = JSON.stringify([AJ.map((n) => a[n] || 0), fil.id, fil.k]); if (cores.has(ch)) return cores.get(ch);
  const F = fil.id ? propria || tabela(fil.id) : null, n = 33, o = new Uint8Array(n * n * n * 4), v = (k) => (a[k] || 0) / 100, g = 2 ** (v('exp') * 2.2), con = v('con'), alt = v('alt') * .5, som = v('som') * .5, bra = 1 / (1 - v('bra') * .3), pre = -v('pre') * .16, te = v('temp'), ti = v('tint'), sat = 1 + v('sat'), vib = v('vib'), des = v('des') * .5, fk = fil.k / 100; let i = 0; const c = [0, 0, 0];
  for (let B = 0; B < n; B++) for (let G = 0; G < n; G++) for (let Rr = 0; Rr < n; Rr++) {
    c[0] = Rr / 32; c[1] = G / 32; c[2] = B / 32; for (let q = 0; q < 3; q++) { let x = c[q]; x = x * g / (1 + x * (g - 1)); x = (x - pre) / (1 - pre) * bra; c[q] = x; }
    let y = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; if (te || ti) { const r = 1 + te * .26 + ti * .09, gg = 1 - ti * .16, b = 1 - te * .34 + ti * .09, z = (.2126 * r * c[0] + .7152 * gg * c[1] + .0722 * b * c[2]) || 1, k = z ? y / z : 1; c[0] *= r * k; c[1] *= gg * k; c[2] *= b * k; }
    const yy = Math.min(1, Math.max(0, y)); let m = 0; if (alt) m += alt * yy * yy * (1 - yy) * 2.6 + alt * .12 * yy ** 3; if (som) m += som * yy * (1 - yy) ** 2 * 3; if (con) m += con * yy * (1 - yy) * (2 * yy - 1) * 1.6; const f = yy > .001 ? Math.max(0, (yy + m) / yy) : 1; for (let q = 0; q < 3; q++) c[q] *= f; y = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
    let s = sat; if (vib) { const mx = Math.max(...c), mn = Math.min(...c), z = mx > 0 ? (mx - mn) / mx : 0; s *= 1 + vib * (1 - z); } for (let q = 0; q < 3; q++) { let x = y + (c[q] - y) * s; if (des) x = x * (1 - des * .55) + des * .2; c[q] = Math.min(1, Math.max(0, x)); }
    if (F) { const p = c.map((x) => x * 32), l = p.map((x) => Math.min(31, x | 0)), d = p.map((x, q) => x - l[q]); for (let q = 0; q < 3; q++) { let z = 0; for (let e = 0; e < 8; e++) z += F[(((l[2] + (e >> 2)) * 33 + l[1] + (e >> 1 & 1)) * 33 + l[0] + (e & 1)) * 4 + q] * (e & 1 ? d[0] : 1 - d[0]) * (e >> 1 & 1 ? d[1] : 1 - d[1]) * (e >> 2 ? d[2] : 1 - d[2]); o[i + q] = (c[q] * (1 - fk) + z / 255 * fk) * 255 + .5; } } else for (let q = 0; q < 3; q++) o[i + q] = c[q] * 255 + .5; o[i + 3] = 255; i += 4;
  }
  if (cores.size > 40) cores.delete(cores.keys().next().value); cores.set(ch, o); return o;
}

/** Dos píxeis do filme para a imagem: cobre, cabe ou solto (por cima), com zoom, posição e rotação. `e` = correção da estabilização [x, y, rotação, zoom]. */
export function matrizDe(q, W, H, w, h, e) {
  const s = q.modo === 'cobre' ? Math.max(W / w, H / h) : q.modo === 'solto' ? Math.min(W, H) / Math.min(w, h) : Math.min(W / w, H / h), z = s * q.z * (e ? e[3] : 1), r = q.r + (e ? e[2] : 0), c = Math.cos(r) / z, n = Math.sin(r) / z, cx = W * (.5 + q.x) + (e ? e[0] * w * s * q.z : 0), cy = H * (.5 + q.y) + (e ? e[1] * h * s * q.z : 0), f = q.esp ? -1 : 1;
  // u = f·(c·dx + n·dy)/w + .5 ; v = (−n·dx + c·dy)/h + .5
  return new Float32Array([f * c / w, -n / h, 0, f * n / w, c / h, 0, .5 - f * (c * cx + n * cy) / w, .5 - (-n * cx + c * cy) / h, 1]);
}

export class Cena {
  constructor(tela) {
    this.tela = tela; const g = this.g = tela.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g) throw new Error('gl'); const faz = (f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(x)); g.attachShader(p, x); } g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.pc = faz(FS); this.pt = faz(FT); this.pf = faz(FC); g.bindVertexArray(g.createVertexArray()); this.tex = new Map(); this.luts = new Map(); this.fb = {}; g.pixelStorei(g.UNPACK_ALIGNMENT, 1); this.max = Math.min(8192, g.getParameter(g.MAX_TEXTURE_SIZE));
  }
  tam(w, h) { if (this.tela.width !== w || this.tela.height !== h) { this.tela.width = w; this.tela.height = h; } }
  alvo(n) { const g = this.g, w = this.tela.width, h = this.tela.height; let f = this.fb[n]; if (f && f.w === w && f.h === h) return f; if (f) { g.deleteTexture(f.t); g.deleteFramebuffer(f.f); } f = { w, h, t: g.createTexture(), f: g.createFramebuffer() }; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, f.t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, f.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, f.t, 0); return (this.fb[n] = f); }
  /** Põe a imagem `s` na placa gráfica. `v` igual ao da última vez = já lá está. */
  leva(id, s, w, h, v, mips) {
    const g = this.g; let x = this.tex.get(id); if (!x) { x = { t: g.createTexture(), v: null }; this.tex.set(id, x); } x.uso = performance.now(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t);
    if (v == null || x.v !== v || x.w !== w || x.h !== h) { try { if (x.w === w && x.h === h) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, s); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s); } catch (e) { return x.w ? x : null; } x.w = w; x.h = h; x.v = v; x.m = false; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); }
    const k = Math.min(w / this.tela.width, h / this.tela.height) > 1.6; mips ||= k; if (mips && !x.m) { g.generateMipmap(g.TEXTURE_2D); x.m = true; } g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, x.m ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); return x;
  }
  lut(d) { const g = this.g; let t = this.luts.get(d); if (!t) { if (this.luts.size > 14) { const [k, v] = this.luts.entries().next().value; g.deleteTexture(v); this.luts.delete(k); } t = g.createTexture(); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA8, 33, 33, 33, 0, g.RGBA, g.UNSIGNED_BYTE, d); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_R, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_3D, k, v); this.luts.set(d, t); } return t; }
  /** Um pedaço: { id, s, w, h, v, q, a, fil, fx, ck, op, raio, e, lut } no alvo dado. */
  pedaco(c, dest, t, fundo) {
    const g = this.g, W = this.tela.width, H = this.tela.height, { p, u } = this.pc, solto = c.q.modo === 'solto', x = this.leva(c.id, c.s, c.w, c.h, c.v, !solto && fundo === 'mole'); if (!x) return;
    g.bindFramebuffer(g.FRAMEBUFFER, dest); g.viewport(0, 0, W, H); g.useProgram(p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t); const l = corDe(c.a, c.fil, c.lut); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, l ? this.lut(l) : null);
    g.uniform1i(u.T, 0); g.uniform1i(u.L, 1); g.uniform2f(u.R, W, H); g.uniform2f(u.S, c.w, c.h); g.uniform1f(u.t, t % 600); g.uniformMatrix3fv(u.M, false, matrizDe(c.q, W, H, c.w, c.h, c.e)); g.uniform1i(u.fx, nE(c.fx.id)); g.uniform1f(u.fk, c.fx.k / 100); g.uniform1i(u.fundo, fundo === 'mole' ? 1 : fundo === 'branco' ? 2 : 0); g.uniform1f(u.nit, (c.a.nit || 0) / 100); g.uniform1f(u.vin, (c.a.vin || 0) / 100); g.uniform1f(u.gra, (c.a.gra || 0) / 100); g.uniform1f(u.op, (c.op ?? 100) / 100); g.uniform1f(u.raio, (c.raio || 0) / 200); g.uniform1f(u.temL, l ? 1 : 0); g.uniform1f(u.solto, solto ? 1 : 0); g.uniform1f(u.mip, Math.max(0, Math.log2(Math.min(c.w, c.h) / 48))); const k = c.ck; g.uniform4f(u.ck, k ? k.c[0] : 0, k ? k.c[1] : 0, k ? k.c[2] : 0, k ? Math.max(.02, k.t / 100) : 0); g.uniform1f(u.ckS, k ? k.s / 100 : 0);
    if (solto) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); } g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND);
  }
  /** Uma imagem inteira. plano = { a, b, tr, k, pips, fundo, cima } */
  desenha(pl, t) {
    const g = this.g, W = this.tela.width, H = this.tela.height; if (g.isContextLost()) return;
    if (pl.a && pl.b && pl.tr) { const A = this.alvo('a'), B = this.alvo('b'); for (const [c, f] of [[pl.a, A], [pl.b, B]]) { g.bindFramebuffer(g.FRAMEBUFFER, f.f); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); this.pedaco(c, f.f, t, pl.fundo); } const { p, u } = this.pt; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.useProgram(p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, A.t); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, B.t); g.uniform1i(u.A, 0); g.uniform1i(u.B, 2); g.uniform2f(u.R, W, H); if (u.t) g.uniform1f(u.t, t); g.uniform1f(u.k, pl.k); g.uniform1i(u.id, nT(pl.tr)); g.drawArrays(g.TRIANGLES, 0, 3); }
    else { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); const c = pl.a || pl.b; if (c) this.pedaco(c, null, t, pl.fundo); }
    for (const c of pl.pips || []) this.pedaco(c, null, t, 'preto');
    if (pl.cima) { const x = this.leva('cima', pl.cima, pl.cima.width, pl.cima.height, null); if (x) { const { p, u } = this.pf; g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t); g.uniform1i(u.T, 0); g.uniform2f(u.R, W, H); g.uniform1f(u.vira, 1); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); } }
  }
  esquece(vivos) { for (const [k, x] of this.tex) if (!vivos.has(k)) { this.g.deleteTexture(x.t); this.tex.delete(k); } }
  fecha() { this.tex.clear(); this.luts.clear(); this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
}
