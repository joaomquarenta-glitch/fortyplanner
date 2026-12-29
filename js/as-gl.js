// O céu desenhado na placa gráfica: cor do céu pela altura do Sol, Via Láctea, 5000 estrelas verdadeiras, a Lua com a fase certa e o mar a refletir tudo.
import { R, GAL } from './as-conta.js';
const lim = (v, a, b) => Math.min(b, Math.max(a, v)), mistura = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// altura do Sol, cor no alto, cor no horizonte, cor do brilho do lado do Sol, força do brilho
const CORES = [[-18, [3, 5, 14], [9, 13, 30], [18, 22, 50], 0], [-12, [7, 13, 36], [24, 34, 76], [70, 66, 116], .35], [-6, [20, 40, 94], [92, 98, 150], [255, 138, 96], .75], [-1, [44, 82, 152], [190, 162, 176], [255, 150, 82], 1], [4, [58, 110, 190], [206, 200, 206], [255, 190, 120], .8], [12, [52, 118, 208], [180, 208, 236], [255, 240, 214], .4], [50, [32, 96, 196], [158, 198, 236], [255, 252, 244], .28]];
export function luz(alt) { let i = 0; while (i < CORES.length - 2 && alt > CORES[i + 1][0]) i++; const a = CORES[i], b = CORES[i + 1], k = lim((alt - a[0]) / (b[0] - a[0]), 0, 1); return { alto: mistura(a[1], b[1], k), hor: mistura(a[2], b[2], k), brilho: mistura(a[3], b[3], k), f: a[4] + (b[4] - a[4]) * k }; }
const dir = (alt, az) => [Math.cos(alt * R) * Math.sin(az * R), Math.cos(alt * R) * Math.cos(az * R), Math.sin(alt * R)];

const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform vec3 fr,di,ci,so,lu,lx,ly,lz,cA,cH,cB; uniform vec2 tg; uniform float oy,fB,noite,via,til,tam,t,ar; uniform mat3 mg; uniform sampler2D tl,vl; uniform vec3 pl;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
vec3 galaxia(vec3 d){ vec3 g=mg*d; float b=asin(clamp(g.z,-1.,1.)); if(abs(b)>.78) return vec3(0.); vec2 q=vec2(.5-atan(g.y,g.x)/6.2831853,.5+b/1.5707963); vec3 c=textureLod(vl,q,0.).rgb; return c*c*1.7; }
vec4 ceu(vec3 d,float agua){
  float a=max(d.z,0.); vec3 c=mix(cH,cA,1.-pow(1.-a,3.2)); float q=max(dot(normalize(vec3(d.xy,.0001)),normalize(vec3(so.xy,.0001))),0.);
  c=mix(c,cB,fB*pow(q,3.)*exp(-a*5.5)*.85); float cs=dot(d,so); c+=cB*fB*(pow(max(cs,0.),90.)*.5+pow(max(cs,0.),900.)*.9); if(so.z>-.02) c=mix(c,vec3(1.,.98,.93),smoothstep(.99996,.99998,cs)*smoothstep(-.012,.0,d.z));
  float cl=dot(d,lu),lv=smoothstep(-.03,.03,lu.z); c+=vec3(.62,.72,1.)*lv*til*noite*(.028+.1*pow(max(cl,0.),14.)+.13*pow(max(cl,0.),1400.));
  float al=0.; if(via>.002){ vec3 g=galaxia(d)*via*smoothstep(0.,.32,d.z+.02); c+=g*(agua>0.?.55:1.); al=clamp(max(g.x,g.z)*1.1,0.,1.); }
  if(cl>.99&&agua<.5){ vec3 e=d-lu*cl; vec2 m=vec2(dot(e,lx),dot(e,ly))/tam; float r=dot(m,m); if(r<1.){ float z=sqrt(1.-r); vec3 n=vec3(m,z); float dl=smoothstep(-.03,.22,dot(n,lz)); vec2 w=vec2(m.x*pl.x-m.y*pl.y,m.x*pl.y+m.y*pl.x); float la=asin(clamp(w.y,-1.,1.)),lo=asin(clamp(w.x/max(cos(la),.001),-1.,1.)); float tx=texture(tl,vec2(.5+lo/6.2832,.5-la/3.14159)).r; float bo=smoothstep(1.,.93,r); vec3 cm=vec3(1.,.985,.95)*(.22+1.05*tx)*dl+vec3(.03,.04,.065)*tx*noite; c=mix(c,max(cm,c),bo*lv); al=max(al,bo*max(dl,.25)); } }
  return vec4(c,al); }
void main(){
  vec3 d=normalize(fr+di*v.x*tg.x+ci*(v.y-oy)*tg.y); if(ar>.5){ vec4 c=ceu(d,0.); float a=c.a*step(0.,d.z)*.92; o=vec4(c.rgb*a,a); return; }
  vec4 c; float az=atan(d.x,d.y); vec3 rz=vec3(cos(az),sin(az),0.); float mo=(.006+.03*pow(fb(rz*2.6+3.),2.)*2.+.012*fb(rz*11.))*smoothstep(.1,.5,fb(rz*1.3+20.));
  if(d.z>=0.){ c=ceu(d,0.); if(d.z<mo){ vec3 s=mix(cH,cA,.55)*.34; s=mix(s,cH,.18+.3*smoothstep(mo,0.,d.z)); c.rgb=mix(c.rgb,s,smoothstep(mo,mo-.0016,d.z)); } }
  else { float k=1./max(-d.z,.004); vec2 w=d.xy*k; float lo=smoothstep(140.,8.,k); float a1=n3(vec3(w*2.2,t*.5))-.5,a2=n3(vec3(w*vec2(7.,8.)+3.,t*.9))-.5,a3=n3(vec3(w.yx*21.,t*1.4))-.5; vec3 n=normalize(vec3((a1*.09+a2*.07*lo+a3*.05*lo*lo)*vec2(1.,1.3),1.)); vec3 r=reflect(d,n); r.z=abs(r.z)+.004; r=normalize(r); float f=.06+.94*pow(1.-clamp(dot(-d,n),0.,1.),4.5); vec4 q=ceu(r,1.); vec3 fu=mix(cA,cH,.2)*.3; c.rgb=mix(fu,q.rgb*.92,f); float br=pow(max(dot(r,so),0.),260.)*step(-.01,so.z)*fB*2.4+pow(max(dot(r,lu),0.),420.)*step(0.,lu.z)*til*noite*1.3; c.rgb+=mix(vec3(.85,.9,1.),cB,step(-.01,so.z))*br*f*1.6; if(-d.z<.012) c.rgb=mix(mix(cH,cA,.2)*.86,c.rgb,smoothstep(0.,.012,-d.z)*.7+.3); }
  c.rgb+=(h3(vec3(gl_FragCoord.xy,1.))-.5)/255.; o=vec4(c.rgb,1.); }`;
// A Via Láctea desenha-se uma só vez, para uma imagem à volta do céu todo: depois é só ler.
const FV = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
void main(){ float l=-v.x*3.14159265,b=v.y*.78539816,al=abs(l); vec3 g=vec3(cos(b)*cos(l),cos(b)*sin(l),sin(b)); float nu=fb(g*5.),fi=fb(g*13.+4.);
  float nucleo=exp(-al*al/.16), larg=.105+.1*nucleo+.03*(nu-.5); float bw=b+.035*(fb(g*3.+7.)-.5); float faixa=exp(-pow(bw/larg,2.))*(.34+.5*exp(-al*al/1.1)+.55*nucleo)*(.45+1.1*nu);
  float veia=fb(g*7.+vec3(2.,5.,1.)); vec3 dq=g+.16*vec3(fb(g*4.+1.),fb(g*4.+5.),fb(g*4.+9.)); float po=fb(dq*9.+vec3(2.,5.,1.)),pf=fb(dq*24.); float eixo=.03+.11*(fb(g*2.6+3.)-.5)+.05*(po-.5); float fenda=exp(-pow((bw-eixo)/(.028+.05*po),2.))*smoothstep(2.3,.4,al); float nv=smoothstep(.36,.66,po*.72+pf*.34)*exp(-pow(bw/(larg*1.2),2.)); faixa*=1.-clamp(.78*fenda*smoothstep(.25,.6,po+.25*pf)+.6*nv*fenda+.3*nv,0.,.74); faixa*=.66+.62*fi;
  float grao=pow(h3(floor(g*420.)),34.)*faixa*1.; vec3 c=mix(vec3(.5,.63,1.),vec3(.97,.9,1.),clamp(nucleo*1.1+.25*nu,0.,1.)); vec3 ro=vec3(1.,.4,.78)*smoothstep(.66,.8,fb(g*17.+11.))*faixa*.55;
  o=vec4(sqrt(max(c*faixa+ro+grao,0.)/1.7),1.); }`;
const VE = `#version 300 es
in vec3 e; in vec2 b; uniform mat3 m; uniform vec3 fr,di,ci,cx; uniform vec2 tg; uniform float oy,lm,dpr,t,mar,zo; out vec4 c; out float fo;
void main(){ vec3 d=m*e; if(mar>.5) d.z=-d.z; float z=dot(d,fr); gl_Position=vec4(dot(d,di)/tg.x,dot(d,ci)/tg.y+oy*z,0.,z); float ex=clamp(d.z*(mar>.5?-1.:1.)*4.+.12,0.,1.); float k=lm-b.x-(1.-ex)*1.6; if(z<=0.||k<=0.||(mar<.5&&d.z<.004)||(mar>.5&&d.z>-.03)){ gl_Position=vec4(2.,2.,2.,1.); }
  float ci2=.86+.14*sin(t*(3.+fract(b.x*91.7)*5.)+b.x*700.)*(1.4-ex); float s=1.5+pow(2.512,(3.4-b.x)*.42)*1.25; gl_PointSize=max(2.,min(s,13.)*dpr*zo); fo=min(1.,.24+k*.3)*ci2*(mar>.5?.3:1.);
  float q=b.y; c=vec4(q<.0?vec3(.68,.8,1.):q<.5?mix(vec3(.74,.84,1.),vec3(1.,.98,.95),q*2.):mix(vec3(1.,.98,.95),vec3(1.,.77,.6),clamp((q-.5)/1.1,0.,1.)),1.); }`;
const FE = `#version 300 es
precision highp float; in vec4 c; in float fo; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=(exp(-r*r*7.)+.22*exp(-r*r*1.8))*smoothstep(1.,.7,r)*fo*1.25; o=vec4(c.rgb*a,a); }`;

export async function ceuGL(tela, base) {
  const gl = tela.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('sem WebGL');
  const prog = (a, b, at) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const A = prog(VS, FS, ['p']), B = prog(VE, FE, ['e', 'b']), va = gl.createVertexArray(), ve = gl.createVertexArray(), buf = (d) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); };
  gl.bindVertexArray(va); buf(new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const [eb, im] = await Promise.all([fetch(base + 'estrelas.bin').then((r) => { if (!r.ok) throw new Error('estrelas'); return r.arrayBuffer(); }), fetch(base + 'lua.webp').then((r) => r.blob()).then((b) => createImageBitmap(b))]);
  const n = eb.byteLength / 6, D = new DataView(eb), f = new Float32Array(n * 5); for (let i = 0; i < n; i++) { const ra = D.getUint16(i * 6, true) / 65536 * 360 * R, de = D.getInt16(i * 6 + 2, true) / 32767 * 90 * R; f.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de), D.getUint8(i * 6 + 4) / 25 - 2, D.getUint8(i * 6 + 5) / 100 - .4], i * 5); }
  gl.bindVertexArray(ve); buf(f); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindVertexArray(null);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  const vt = gl.createTexture(), fb = gl.createFramebuffer(), G = prog(VS, FV, ['p']), vw = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, vw, vw / 4); for (const [k, x] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'REPEAT'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[x]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, vt, 0); gl.viewport(0, 0, vw, vw / 4); gl.useProgram(G.p); gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.useProgram(A.p); gl.uniform1i(A.u.tl, 0); gl.uniform1i(A.u.vl, 1); gl.activeTexture(gl.TEXTURE0);
  const roda = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; // linhas para colunas
  return {
    /** `v` = { fr, di, ci } a base da vista, `tg` = tangentes de meio campo, `c` = { sol, lua, m } */
    pinta({ fr, di, ci, tg, oy = 0, sol, lua, m, t, ar = false, W, H, dpr }) {
      const w = Math.round(W * dpr), h = Math.round(H * dpr); if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; } gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); if (ar) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      const L = luz(sol.alt), noite = lim((-sol.alt - 3) / 9, 0, 1), luar = lua.alt > 0 ? lua.ilum * lim(lua.alt / 20, .15, 1) : 0, escuro = lim((-sol.alt - 11) / 6, 0, 1), via = ar ? .85 : escuro * (.62 - .56 * Math.min(1, luar * 1.5)), u = A.u, k3 = (c) => c.map((x) => x / 255), mq = lua.tam / 2 * R, zn = dir(lua.alt, lua.az), up = [-Math.sin(lua.alt * R) * Math.sin(lua.az * R), -Math.sin(lua.alt * R) * Math.cos(lua.az * R), Math.cos(lua.alt * R)], rt = [Math.cos(lua.az * R), -Math.sin(lua.az * R), 0], i = Math.acos(lim(2 * lua.ilum - 1, -1, 1)), lb = lua.limbo * R, pn = lua.polo * R;
      gl.useProgram(A.p); gl.bindVertexArray(va); const V = (n, x) => gl.uniform3fv(u[n], x), F = (n, x) => gl.uniform1f(u[n], x); V('fr', fr); V('di', di); V('ci', ci); V('so', dir(sol.alt, sol.az)); V('lu', zn); V('lx', rt); V('ly', up); V('lz', [Math.sin(i) * Math.sin(lb), Math.sin(i) * Math.cos(lb), Math.cos(i)]); V('cA', k3(L.alto)); V('cH', k3(L.hor)); V('cB', k3(L.brilho)); V('pl', [Math.cos(pn), Math.sin(pn), 0]);
      gl.uniform2fv(u.tg, tg); F('oy', oy); F('fB', L.f); F('noite', noite); F('via', via); F('til', lua.ilum); F('tam', Math.sin(mq)); F('t', t % 600); F('ar', ar ? 1 : 0);
      const g = [0, 1, 2].flatMap((a) => [0, 1, 2].map((b) => GAL[a * 3] * m[b * 3] + GAL[a * 3 + 1] * m[b * 3 + 1] + GAL[a * 3 + 2] * m[b * 3 + 2])); gl.uniformMatrix3fv(u.mg, false, roda(g)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const lm = ar ? 4.6 : 6.6 - 4.2 * Math.min(1, luar * .75) * (luar > .1 ? 1 : luar * 10) - Math.max(0, sol.alt + 17) * .52; if (lm > -1.5) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(B.p); gl.bindVertexArray(ve); const q = B.u; gl.uniformMatrix3fv(q.m, false, roda(m)); gl.uniform3fv(q.fr, fr); gl.uniform3fv(q.di, di); gl.uniform3fv(q.ci, ci); gl.uniform2fv(q.tg, tg); gl.uniform1f(q.oy, oy); gl.uniform1f(q.lm, lm); gl.uniform1f(q.dpr, dpr); gl.uniform1f(q.t, t % 600); gl.uniform1f(q.zo, lim(.8 / tg[1], .9, 1.7)); gl.uniform1f(q.mar, 0); gl.drawArrays(gl.POINTS, 0, n); if (!ar) { gl.uniform1f(q.mar, 1); gl.drawArrays(gl.POINTS, 0, Math.min(n, 160)); } }
    },
    fim() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}
export { dir };
