// Desenha o treinador em 3D: luz, roupa, músculos a acender, tapete e a câmara que roda com o dedo.
import * as T from '../lib/pilates/three.js';
import { lerCorpo, Esqueleto, preparar, posicaoEm, mistura, junta } from './pilates-corpo.js';

const RAD = Math.PI / 180;
export const VISTAS = { frente: [0, 8], lado: [90, 8], cima: [60, 58], tres: [48, 20] };
let dados; // o corpo só se vai buscar uma vez
const carrega = () => (dados ||= Promise.all([
  fetch('./img/pilates/corpo.bin').then((r) => { if (!r.ok) throw new Error('corpo'); return r.arrayBuffer(); }).then(lerCorpo),
  new T.TextureLoader().loadAsync('./img/pilates/pele.webp'),
]).catch((e) => { dados = null; throw e; }));

const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

function pinta(mat, u, { pregas = 0, casca = 0, pele = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 m0;attribute vec4 m1;uniform vec4 uM0;uniform vec4 uM1;uniform float uResp;varying float vM;varying vec3 vR;
${casca ? 'attribute float forca;uniform float uCasca;varying float vF;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vR=position;vM=clamp(dot(m0,uM0)+dot(m1,uM1),0.,1.);
float rb=smoothstep(.98,1.12,position.y)*(1.-smoothstep(1.34,1.48,position.y))*(1.-smoothstep(.15,.21,abs(position.x)));
transformed+=objectNormal*uResp*rb*(.35+.65*max(0.,normal.z+.25));
${casca ? 'vF=forca;transformed+=(objectNormal+vec3(0.,-.25,-.55)*uCasca)*uCasca*.0105*(.35+.65*forca);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uCorM;uniform float uPulso;varying float vM;varying vec3 vR;${casca ? 'uniform float uCasca;varying float vF;' : ''}${RUIDO}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${pregas ? `{vec3 q=vR*vec3(13.,8.,13.);float a=n3(q+n3(q*1.7)*1.6),b=n3(vR*vec3(520.));vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
float hh=a*${pregas.toFixed(4)}+b*.00018;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(dt)*normal-g);}` : ''}`)
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
${casca ? `{vec3 q=vR*vec3(1250.,620.,620.);float af=clamp(length(fwidth(q))*.55,0.,1.);float f=mix(n3(q),.62-.25*uCasca,af);float lim=.16+.66*uCasca+(1.-vF)*.45;if(uCasca>.02&&f<lim*.86)discard;if(vF<=.02)discard;
float gr=(1.-smoothstep(.0,.075,vR.y-1.66))*.55;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.36,.39),gr*mix(smoothstep(.35,.75,n3(q*.7+9.)),.45,af));diffuseColor.rgb*=.55+.6*uCasca;}` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2);
${pele ? 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.20,.055,.03)*fr;' : ''}
float k=smoothstep(.12,.85,vM)*uPulso;totalEmissiveRadiance+=uCorM*k*(.34+fr*.9);diffuseColor.rgb=mix(diffuseColor.rgb,uCorM*vec3(1.,.62,.5),k*.78);}`);
  };
  mat.customProgramCacheKey = () => `pil${pregas}${casca}${pele}`; return mat;
}

function geometria(p) {
  const g = new T.BufferGeometry(), n = p.n, A = (nome, arr, t, norma) => g.setAttribute(nome, new T.BufferAttribute(arr, t, norma));
  const pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = p.pos[i] / 16000;
  const m0 = new Uint8Array(n * 4), m1 = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { m0[i * 4 + k] = p.musc[i * 8 + k]; m1[i * 4 + k] = p.musc[i * 8 + 4 + k]; }
  A('position', pos, 3); A('normal', p.nor, 3, true); A('skinIndex', p.ossos, 4); A('skinWeight', p.pesos, 4, true); A('m0', m0, 4, true); A('m1', m1, 4, true);
  if (p.uv) A('uv', p.uv, 2, true); if (p.forca) A('forca', p.forca, 1, true);
  if (p.pisca) { const d = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) d[i] = p.pisca[i] / 160000; g.morphAttributes.position = [new T.BufferAttribute(d, 3)]; g.morphTargetsRelative = true; }
  g.setIndex(new T.BufferAttribute(p.tri, 1)); return g;
}

const caixa = (w, h, d, r) => { const s = new T.Shape(), x = w / 2 - r, y = d / 2 - r; s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.absarc(x, -y, r, -Math.PI / 2, 0); s.lineTo(w / 2, y); s.absarc(x, y, r, 0, Math.PI / 2); s.lineTo(-x, d / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -y); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  const e = Math.min(.004, h / 3), g = new T.ExtrudeGeometry(s, { depth: h - 2 * e, bevelSize: e, bevelThickness: e, bevelSegments: 3, curveSegments: 14 }); g.rotateX(-Math.PI / 2); g.translate(0, e, 0); return g; };

/** Cria o treinador dentro de um <canvas>. Devolve os comandos. */
export async function criaCena(canvas, { escuro = false, alta = true } = {}) {
  const [corpo, tex] = await carrega();
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = escuro ? 1.0 : 1.14; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0, 0);
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 30);
  const pm = new T.PMREMGenerator(r), amb = pm.fromScene(new T.RoomEnvironment(), .05); cena.environment = amb.texture; cena.environmentIntensity = escuro ? .38 : .55; pm.dispose();
  const sol = new T.DirectionalLight('#fff1e2', escuro ? 2.1 : 2.5); sol.position.set(1.5, 3.4, 1.3); sol.castShadow = true; sol.shadow.mapSize.set(alta ? 2048 : 1024, alta ? 2048 : 1024);
  Object.assign(sol.shadow.camera, { left: -1.5, right: 1.5, top: 1.6, bottom: -1.5, near: .5, far: 7 }); sol.shadow.radius = 5; sol.shadow.bias = -.0004; sol.shadow.normalBias = .012; cena.add(sol, sol.target);
  const contra = new T.DirectionalLight('#a9c4ff', escuro ? 1.7 : 1.2); contra.position.set(-2.2, 1.7, -2); cena.add(contra);
  tex.colorSpace = T.SRGBColorSpace; tex.flipY = true; tex.anisotropy = 8; tex.needsUpdate = true;

  // ossos todos ao mesmo nível: cada um recebe já o seu lugar final
  const ossos = corpo.ossos.map((n) => { const b = new T.Bone(); b.name = n; return b; }), grupo = new T.Group(); ossos.forEach((b) => grupo.add(b)); cena.add(grupo);
  const inv = corpo.cab.map((c) => new T.Matrix4().makeTranslation(-c[0], -c[1], -c[2])), esqT = new T.Skeleton(ossos, inv), esq = new Esqueleto(corpo);
  const u = { uM0: { value: [0, 0, 0, 0] }, uM1: { value: [0, 0, 0, 0] }, uResp: { value: 0 }, uCorM: { value: new T.Color('#ff7a3c') }, uPulso: { value: 1 } };
  const peca = (nome, mat, sombra = true) => { const m = new T.SkinnedMesh((geos[nome] ||= geometria(corpo.partes[nome])), mat); m.frustumCulled = false; m.castShadow = sombra; m.receiveShadow = true; m.bind(esqT, new T.Matrix4()); grupo.add(m); return m; };
  const geos = {};
  const pele = peca('pele', pinta(new T.MeshPhysicalMaterial({ map: tex, roughness: .56, clearcoat: .12, clearcoatRoughness: .5, specularIntensity: .6 }), u, { pele: true }));
  peca('camisola', pinta(new T.MeshStandardMaterial({ color: '#eef1f8', roughness: .86, side: T.DoubleSide }), u, { pregas: .0085 }));
  peca('calcas', pinta(new T.MeshStandardMaterial({ color: '#39446e', roughness: .84, side: T.DoubleSide }), u, { pregas: .0075 }));
  const CAM = alta ? 12 : 7; for (let i = 0; i < CAM; i++) peca('cabelo', pinta(new T.MeshStandardMaterial({ color: '#3d3c44', roughness: .8 }), { ...u, uCasca: { value: i / (CAM - 1) } }, { casca: 1 }), i === 0);

  // tapete e chão
  const matT = new T.MeshStandardMaterial({ color: escuro ? '#5663b8' : '#6f7dd2', roughness: .93 }); const tapete = new T.Mesh(caixa(.74, .012, 1.95, .045), matT); tapete.position.y = -.013; tapete.receiveShadow = true; cena.add(tapete);
  const chao = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ opacity: escuro ? .42 : .22 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -.0135; chao.receiveShadow = true; cena.add(chao);
  const coisas = new T.Group(); cena.add(coisas);
  const poeCoisas = (lista = []) => {
    coisas.children.slice().forEach((m) => { coisas.remove(m); m.traverse?.((x) => x.geometry?.dispose()); });
    const M = (g, cor, ro = .7, x = {}) => { const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: cor, roughness: ro, ...x })); m.castShadow = m.receiveShadow = true; return m; };
    for (const c of lista) {
      let g;
      if (c.t === 'cadeira') { g = new T.Group(); const s = M(caixa(.46, .05, .44, .05), '#f3f1fb'); s.position.y = .405; g.add(s); const e = M(caixa(.44, .035, .34, .05), '#f3f1fb'); e.rotation.x = Math.PI / 2 - .10; e.position.set(0, .74, -.225); g.add(e);
        for (const [x, z] of [[-.18, .17], [.18, .17], [-.18, -.18], [.18, -.18]]) { const p = M(new T.CylinderGeometry(.014, .011, z < 0 ? .84 : .41, 14), '#aab3d2', .35, { metalness: .6 }); p.position.set(x, z < 0 ? .42 : .205, z); g.add(p); } }
      if (c.t === 'banco') { g = new T.Group(); const s = M(new T.CylinderGeometry(.21, .21, .05, 48), '#f3f1fb'); s.position.y = .43; g.add(s); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, p = M(new T.CylinderGeometry(.014, .011, .42, 14), '#aab3d2', .35, { metalness: .6 }); p.position.set(Math.cos(a) * .16, .205, Math.sin(a) * .16); g.add(p); } }
      if (c.t === 'parede') { g = M(new T.BoxGeometry(2.1, 2.15, .04), escuro ? '#4c5690' : '#dfe4fa', .95, { transparent: true, opacity: .9 }); g.position.y = 1.06; g = new T.Group().add(g); }
      if (c.t === 'almofada') { g = M(caixa(c.w || .40, c.h || .06, c.d || .28, .05), '#fbe9e4', .95); }
      if (c.t === 'bola') { g = M(new T.SphereGeometry(c.raio || .11, 40, 28), '#ff9c7a', .45); g.position.y = c.raio || .11; g = new T.Group().add(g); }
      if (!g) continue; g.position.set(...(c.p || [0, 0, 0]).map((v, i) => v + (i === 1 ? g.position.y : 0))); if (c.ry) g.rotation.y = c.ry * RAD; coisas.add(g);
    }
  };

  // ---------- câmara ----------
  const c = { az: 48, el: 20, zo: 1, az1: 48, el1: 20, zo1: 1, alvo: new T.Vector3(0, .4, 0), alvo1: new T.Vector3(0, .4, 0), raio: 1.05, raio1: 1.05, tocou: 0 };
  const enquadra = () => { const as = cam.aspect, f = cam.fov * RAD / 2; const h = Math.min(f, Math.atan(Math.tan(f) * as * 1.12)); return c.raio / Math.sin(h) * c.zo; };
  const olha = (ja) => { const k = ja ? 1 : .09; c.az += (c.az1 - c.az) * k; c.el += (c.el1 - c.el) * k; c.zo += (c.zo1 - c.zo) * k; c.raio += (c.raio1 - c.raio) * k * .6; c.alvo.lerp(c.alvo1, k * .6);
    const d = enquadra(), a = c.az * RAD, e = c.el * RAD; cam.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(c.alvo); cam.lookAt(c.alvo); };
  const dedos = new Map(); let sep = 0;
  const baixo = (e) => { dedos.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId); sep = 0; };
  const mexe = (e) => { const a = dedos.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]);
    if (dedos.size === 1) { c.az1 -= dx * .45 * (virado ? -1 : 1); c.el1 = Math.max(2, Math.min(84, c.el1 + dy * .32)); c.tocou = performance.now(); }
    else { const [p, q] = [...dedos.values()], s = Math.hypot(p[0] - q[0], p[1] - q[1]); if (sep) c.zo1 = Math.max(.45, Math.min(1.6, c.zo1 * sep / s)); sep = s; } pede(); };
  const cimaD = (e) => { dedos.delete(e.pointerId); sep = 0; };
  const roda = (e) => { if (!e.ctrlKey) return; e.preventDefault(); c.zo1 = Math.max(.45, Math.min(1.6, c.zo1 * (1 + e.deltaY * .002))); pede(); };
  canvas.addEventListener('pointerdown', baixo); canvas.addEventListener('pointermove', mexe); canvas.addEventListener('pointerup', cimaD); canvas.addEventListener('pointercancel', cimaD); canvas.addEventListener('wheel', roda, { passive: false });

  // ---------- movimento ----------
  let mov = null, pr = null, t = 0, anda = false, vel = 1, ult = 0, quadro = 0, vivo = true, pisca = 0, proxPisca = 2, intens = 1, musc = {}, antes = null, troca = 1, aoPasso = null, passoAnt = -1, viz = true, onde = null, virado = false;
  const mAtual = new Array(8).fill(0);
  const aplica = (dt) => {
    let P, k;
    if (pr) { const e = posicaoEm(pr, t); P = e.P; k = e.k; onde = e; if (e.passo !== passoAnt) { passoAnt = e.passo; aoPasso?.(e.passo, e.k); } } else P = {};
    if (troca < 1 && antes) { troca = Math.min(1, troca + dt / .9); const x = troca * troca * (3 - 2 * troca); P = mistura(antes, P, x); }
    esq.por(P, pr?.base || 'pe'); for (let i = 0; i < ossos.length; i++) { ossos[i].position.copy(esq.pos[i]); ossos[i].quaternion.copy(esq.rot[i]); }
    const alvoM = k?.m || musc; corpo.musc.forEach((n, i) => { mAtual[i] += (((alvoM[n] || 0) * intens) - mAtual[i]) * Math.min(1, dt * 4 + (dt === 0 ? 1 : 0)); });
    u.uM0.value = mAtual.slice(0, 4); u.uM1.value = mAtual.slice(4);
    // respiração: enche ao inspirar, esvazia ao expirar
    const alvoR = k?.r === 'in' ? .011 : k?.r === 'ex' ? -.004 : Math.sin(performance.now() / 1300) * .003 + .002; u.uResp.value += (alvoR - u.uResp.value) * Math.min(1, dt * 1.6);
    proxPisca -= dt; if (proxPisca < 0) { pisca = 1; proxPisca = 2.4 + Math.random() * 3.4; } if (pisca > 0) pisca = Math.max(0, pisca - dt / .17); pele.morphTargetInfluences[0] = pisca > 0 ? Math.sin(pisca * Math.PI) : 0;
    u.uPulso.value = .82 + .18 * Math.sin(performance.now() / 420);
  };
  const desenha = () => { olha(); r.render(cena, cam); };
  const laco = (agora) => { quadro = 0; if (!vivo) return; const dt = Math.min(.05, ult ? (agora - ult) / 1000 : 0); ult = agora; if (anda) t += dt * vel; aplica(dt); desenha(); if (viz && !document.hidden) quadro = requestAnimationFrame(laco); else ult = 0; };
  function pede() { if (!quadro && vivo && viz) quadro = requestAnimationFrame(laco); }
  const mede = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(devicePixelRatio || 1, alta ? 2.25 : 1.5)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pede(); };
  const ro = new ResizeObserver(mede); ro.observe(canvas); mede();
  const io = new IntersectionObserver((l) => { viz = l[l.length - 1].isIntersecting; if (viz) pede(); }); io.observe(canvas);
  const volta = () => { ult = 0; pede(); }; document.addEventListener('visibilitychange', volta);

  const api = {
    esq, corpo,
    exercicio(ex, { suave = true } = {}) {
      const base0 = pr?.base; antes = suave && pr && onde && base0 === (ex.mov.base || 'pe') ? onde.P : null; troca = antes ? 0 : 1;
      mov = ex.mov; pr = preparar(esq, mov); t = 0; passoAnt = -1; musc = ex.musc || {}; poeCoisas(mov.coisas); tapete.visible = mov.tapete !== false; tapete.position.z = mov.tz ?? 0; tapete.rotation.y = 0;
      const ca = mov.cam || {}; c.alvo1.set(...(ca.alvo || [0, .3, 0])); c.raio1 = ca.raio || 1.05; api.vista(ca.az ?? 48, ca.el ?? 20); if (!suave || !onde) { c.alvo.copy(c.alvo1); c.raio = c.raio1; c.az = c.az1; c.el = c.el1; } pede(); return pr;
    },
    vista(az, el) { if (typeof az === 'string') { const v = VISTAS[az]; const b = mov?.cam?.frente ?? 0; [az, el] = [v[0] + b, v[1]]; } while (az - c.az > 180) az -= 360; while (az - c.az < -180) az += 360; c.az1 = az; c.el1 = el; c.zo1 = 1; pede(); },
    gira(g) { c.az1 += g; pede(); },
    anda(v = true) { anda = v; ult = 0; pede(); }, aAndar: () => anda, vel(v) { vel = v; }, irPara(s) { if (s === 0) passoAnt = -1; t = s; pede(); }, segundo: () => t,
    /** Mostra o exercício para o lado contrário, como num espelho. */
    espelho(v) { virado = !!v; canvas.style.transform = v ? 'scaleX(-1)' : ''; },
    musculos(v) { intens = v ? 1 : 0; pede(); }, aoPasso(f) { aoPasso = f; }, estado: () => onde,
    foto(s, w, h) { if (w) { r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } if (s != null) t = s; troca = 1; aplica(0); olha(true); r.render(cena, cam); },
    fps: () => r.info.render,
    destroi() { vivo = false; cancelAnimationFrame(quadro); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', volta); Object.values(geos).forEach((g) => g.dispose()); cena.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); esqT.dispose(); amb.dispose(); r.dispose(); r.forceContextLoss?.(); },
  };
  return api;
}
export { preparar, posicaoEm, junta };
