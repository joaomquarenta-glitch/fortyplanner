import { pede, larga, solta as soltaTela } from './ritmo.js';
import * as T from '../lib/corpo/three.js';

// O corpo humano em 3D. As malhas vêm de uma ressonância real (BodyParts3D, CC BY 4.0) e são feitas por tools/corpo/.
// Uma camada = um só desenho por imagem, para acompanhar ecrãs de 120 e 144 Hz. Esta parte não sabe nada da pessoa:
// recebe zonas e peças, e diz onde se tocou.
export const ZONAS3D = {
  cabeca: { n: 'Cabeça', c: [0, 1.545, .07], r: .1, d: .62, az: 28 },
  cervical: { n: 'Pescoço (cervical)', c: [0, 1.412, .08], r: .05, d: .42, az: 52 },
  peito: { n: 'Peito e coração', c: [.012, 1.24, .13], r: .1, d: .7, az: 12 },
  dorsal: { n: 'Meio das costas (dorsal)', c: [0, 1.23, .035], r: .1, d: .75, az: 156 },
  barriga: { n: 'Barriga', c: [0, 1.02, .13], r: .1, d: .75, az: 12 },
  lombar: { n: 'Fundo das costas (lombar)', c: [0, .965, .065], r: .092, d: .62, az: 158 },
  'ombro-d': { n: 'Ombro direito', c: [-.165, 1.33, .06], r: .075, d: .55, az: -28 },
  'ombro-e': { n: 'Ombro esquerdo', c: [.165, 1.33, .06], r: .075, d: .55, az: 28 },
  'cotovelo-d': { n: 'Cotovelo direito', c: [-.225, 1.055, .06], r: .062, d: .5, az: -25 },
  'cotovelo-e': { n: 'Cotovelo esquerdo', c: [.225, 1.055, .06], r: .062, d: .5, az: 25 },
  'mao-d': { n: 'Mão ou punho direito', c: [-.262, .79, .115], r: .075, d: .5, az: -14 },
  'mao-e': { n: 'Mão ou punho esquerdo', c: [.262, .79, .115], r: .075, d: .5, az: 14 },
  'anca-d': { n: 'Anca direita', c: [-.098, .815, .075], r: .078, d: .6, az: -28 },
  'anca-e': { n: 'Anca esquerda', c: [.098, .815, .075], r: .078, d: .6, az: 28 },
  'joelho-d': { n: 'Joelho direito', c: [-.083, .41, .08], r: .075, d: .55, az: -24 },
  'joelho-e': { n: 'Joelho esquerdo', c: [.083, .41, .08], r: .075, d: .55, az: 24 },
  'pe-d': { n: 'Pé ou tornozelo direito', c: [-.085, .045, .09], r: .09, d: .55, az: -46 },
  'pe-e': { n: 'Pé ou tornozelo esquerdo', c: [.085, .045, .09], r: .09, d: .55, az: 46 }
};
export const ORDEM = ['cabeca', 'cervical', 'peito', 'dorsal', 'barriga', 'lombar', 'ombro-d', 'ombro-e', 'cotovelo-d', 'cotovelo-e', 'mao-d', 'mao-e', 'anca-d', 'anca-e', 'joelho-d', 'joelho-e', 'pe-d', 'pe-e'];

// Níveis da coluna: nome → disco e vértebras (nomes das peças no ficheiro dos ossos)
const NC = ['axis', 'third cervical vertebra', 'fourth cervical vertebra', 'fifth cervical vertebra', 'sixth cervical vertebra', 'seventh cervical vertebra', 'first thoracic vertebra'];
const NL = ['first lumbar vertebra', 'second lumbar vertebra', 'third lumbar vertebra', 'fourth lumbar vertebra', 'fifth lumbar vertebra', 'sacrum'];
const nivel = (l, i, a, b) => [`${a}-${b}`, { disco: 'intervertebral disk of ' + l[i], de: l[i], ate: l[i + 1], a, b }];
export const NIVEIS = {
  cervical: Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => nivel(NC, i, 'C' + (i + 2), i === 5 ? 'T1' : 'C' + (i + 3)))),
  lombar: Object.fromEntries([0, 1, 2, 3, 4].map((i) => nivel(NL, i, 'L' + (i + 1), i === 4 ? 'S1' : 'L' + (i + 2))))
};
// Ossos que se acendem nas outras zonas
const ACENDE = {
  joelho: /femur|patella|tibia/, ombro: /humerus|scapula|clavicle/, anca: /femur|hip bone/, cotovelo: /humerus|radius|ulna/, mao: /radius|scaphoid|lunate|triquetral|capitate|hamate|trapez|metacarpal/,
  pe: /talus|calcaneus|navicular|cuneiform|cuboid|metatarsal/, dorsal: /thoracic vertebra$/, peito: /sternum|manubrium/, cabeca: /frontal|parietal|temporal bone|occipital/
};

let pecasCache = {};
async function camada(nome) {
  if (pecasCache[nome]) return pecasCache[nome];
  return (pecasCache[nome] = (async () => {
    const r = await fetch(new URL(`../img/corpo/${nome}.bin`, import.meta.url)); if (!r.ok) throw new Error('camada ' + r.status);
    let b = new Uint8Array(await r.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    await T.MeshoptDecoder.ready;
    const h = new DataView(b.buffer).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + h))), a = 4 + h;
    const v = new Uint8Array(j.n * 12), x = new Uint8Array(j.i * 4);
    T.MeshoptDecoder.decodeVertexBuffer(v, j.n, 12, b.subarray(a, a + j.v)); T.MeshoptDecoder.decodeIndexBuffer(x, j.i, 4, b.subarray(a + j.v, a + j.v + j.x));
    const v16 = new Uint16Array(v.buffer), pos = new Uint16Array(j.n * 3), pc = new Uint16Array(j.n), nor = new Int8Array(j.n * 4), i8 = new Int8Array(v.buffer);
    for (let i = 0; i < j.n; i++) { const q = i * 6, w = i * 12; pos[i * 3] = v16[q]; pos[i * 3 + 1] = v16[q + 1]; pos[i * 3 + 2] = v16[q + 2]; pc[i] = v16[q + 3]; nor[i * 4] = i8[w + 8]; nor[i * 4 + 1] = i8[w + 9]; nor[i * 4 + 2] = i8[w + 10]; nor[i * 4 + 3] = v[w + 11] >> 1; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3, true)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('peca', new T.BufferAttribute(pc, 1, false)); g.setIndex(new T.BufferAttribute(new Uint32Array(x.buffer), 1));
    g.computeBoundingSphere();
    return { g, lo: j.lo, es: j.es, pecas: j.pecas.map(([nome, ...c]) => ({ nome, min: new T.Vector3(c[0], c[1], c[2]), max: new T.Vector3(c[3], c[4], c[5]), c: new T.Vector3((c[0] + c[3]) / 2, (c[1] + c[4]) / 2, (c[2] + c[5]) / 2) })) };
  })().catch((e) => { delete pecasCache[nome]; throw e; }));
}

// ---------- cores de cada peça ----------
const COR = {
  ossos: (n) => (/(thyro|omo|sterno|mylo|stylo|genio)hyoid/.test(n) ? '#a8322f' : /disk/.test(n) ? '#8fb9cf' : /cartilage/.test(n) ? '#b9cfd6' : /tooth/.test(n) ? '#f7f4ea' : '#e6dcc6'),
  musculos: (n) => (/tendon|aponeurosis|linea alba|iliotibial|retinaculum|membrane/.test(n) ? '#e3d3c4' : ['#a8322f', '#b23a34', '#9c2b2b', '#ad3530'][n.length % 4]),
  orgaos: (n) => (/lung/.test(n) ? '#e39a97' : /liver/.test(n) ? '#8a2f2c' : /heart/.test(n) ? '#c22f38' : /stomach/.test(n) ? '#dd8f86' : /kidney/.test(n) ? '#94352f' : /spleen/.test(n) ? '#6f2a45' : /gallbladder/.test(n) ? '#5f9b52' : /colon|appendix|rectum/.test(n) ? '#d59a86' : /ileum|jejunum|duoden/.test(n) ? '#e6ab98' : /pancreas/.test(n) ? '#e5bd80' : /bladder/.test(n) ? '#e2c07b' : /aorta|pulmonary vein/.test(n) ? '#d8323c' : /cava|pulmonary artery/.test(n) ? '#3f63c9' : /trachea|bronchus/.test(n) ? '#c8dbe2' : '#d8a596')
};
function paleta(pecas, f) {
  const n = 512, d = new Uint8Array(n * 4), c = new T.Color();
  pecas.forEach((p, i) => { c.set(f(p.nome)); d[i * 4] = c.r * 255; d[i * 4 + 1] = c.g * 255; d[i * 4 + 2] = c.b * 255; d[i * 4 + 3] = 0; });
  const t = new T.DataTexture(d, n, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
}

const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float r3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// Respiração: o peito sobe 2 mm, a barriga acompanha. Igual em todas as camadas, para nada se atravessar.
const VERT = `
attribute float peca; uniform float uAr; uniform vec3 uLo; uniform float uEs; varying vec3 vL; varying float vP; varying float vAO; varying vec3 vNo;
vec3 respira(vec3 p){ float a=exp(-pow((p.y-1.24)/.11,2.))*smoothstep(.0,.16,p.z)*(1.-smoothstep(.13,.2,abs(p.x))); float b=exp(-pow((p.y-1.05)/.08,2.))*smoothstep(.06,.17,p.z)*(1.-smoothstep(.1,.16,abs(p.x))); return vec3(0.,a*.0016,a*.0026+b*.0018)*uAr; }`;
const CORTE = `
uniform vec3 uFoco; uniform vec3 uOlho; uniform float uLonge; uniform float uRaio; uniform float uCorte; uniform float uT; uniform vec3 uLuz; varying vec3 vL; varying float vP; varying float vAO; varying vec3 vNo;
`;

function injeta(mat, U, { frag = '', cor = '', corte = '', brilho = '', norma = '', defs = '' }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <begin_vertex>', 'vL=position*uEs+uLo; vP=peca; vNo=objectNormal; vec3 transformed=position+respira(vL)/uEs;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(normal.xyz);');
    // O quarto valor da normal traz a sombra já calculada nas dobras (oclusão)
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 sombra;\nvoid main() { vAO=sombra.w;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CORTE + RUIDO + defs)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + corte)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + cor)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + norma)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + brilho)
      .replace('#include <opaque_fragment>', frag + '\n#include <opaque_fragment>');
  };
  return mat;
}
// O raio X é uma lente redonda virada sempre para quem olha: abre a pele à frente da zona e acompanha a rotação.
// A linha do scanner abre tudo o que fica acima dela. As duas bordas ficam a brilhar.
const LENTE = `float fO=(r3(vL*150.)-.5)*.0016; vec3 fV=vL-uFoco; float fF=dot(fV,uOlho); float fE=length(fV-uOlho*fF)/max(.2,1.-fF/uLonge)+fO-uRaio; if(fF<-.26) fE=9.; float fC=uCorte-vL.y+fO*3.;`;
const ABRE = LENTE + ' if(fE<0.||fC<0.) discard;';
const BORDA = `float bo=(exp(-max(fE,0.)*900.)*1.5+exp(-max(fE,0.)*150.)*.28)*step(.002,uRaio)+(exp(-max(fC,0.)*500.)*1.4+exp(-max(fC,0.)*60.)*.3)*step(uCorte,1.72)*step(-.02,uCorte); totalEmissiveRadiance+=uLuz*bo;`;

const suave = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const grau = Math.PI / 180;

export async function criaCorpo(caixa, { calmo = false, aoTocar = () => {}, aoMudar = () => {} } = {}) {
  const tela = document.createElement('canvas'); tela.className = 'cp-tela'; caixa.prepend(tela); const folha = soltaTela(tela);
  const R = new T.WebGLRenderer({ canvas: folha, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .05, 12);
  const lixo = []; const guarda = (x) => { lixo.push(x); return x; };

  // ---------- luz de estúdio ----------
  const est = new T.Scene(), foco = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); est.add(m); };
  est.add(new T.Mesh(new T.SphereGeometry(9, 32, 16), new T.MeshBasicMaterial({ color: '#0b1524', side: T.BackSide })));
  foco('#fff1e0', 9, 3.2, 4.6, 3.4, 3, 3.6); foco('#5fb6ff', 9, 1.3, 6, -5.4, .6, -2.6); foco('#bfe0ff', 3, 3, 4, -4, 1.4, 3.6); foco('#ffd7b8', 5, 1, 5, 5.2, .5, -3.4); foco('#dfeaff', 3.4, 6, 3, 0, 6.5, 0);
  const pm = new T.PMREMGenerator(R), amb = guarda(pm.fromScene(est, .03)); cena.environment = amb.texture; cena.environmentIntensity = .62; pm.dispose();
  const sol = new T.DirectionalLight('#fff0df', 2.1); sol.position.set(1.5, 2.9, 2.4); sol.target.position.set(0, .85, .05); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -.62, right: .62, top: .98, bottom: -.98, near: .5, far: 6 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .004; sol.shadow.radius = 5;
  const contra = new T.DirectionalLight('#69bcff', 1.9); contra.position.set(-2.4, 1.6, -2.3);
  cena.add(sol, sol.target, contra);

  // ---------- estado partilhado pelos desenhos ----------
  const luz = new T.Color('#58d6ff');
  const U = { uAr: { value: 0 }, uFoco: { value: new T.Vector3(0, 1.4, .08) }, uOlho: { value: new T.Vector3(0, 0, 1) }, uLonge: { value: 1 }, uRaio: { value: 0 }, uCorte: { value: 2 }, uT: { value: 0 }, uLuz: { value: luz }, uLo: { value: new T.Vector3() }, uEs: { value: 1 } };
  const corpo = new T.Group(); cena.add(corpo);
  const monta = (c, mat, { sombra = false, recebe = false, ordem = 0 } = {}) => {
    const m = new T.Mesh(c.g, mat); if (!c.g.getAttribute('sombra')) c.g.setAttribute('sombra', c.g.getAttribute('normal'));
    m.scale.setScalar(c.es); m.position.set(...c.lo); m.frustumCulled = false; m.castShadow = sombra; m.receiveShadow = recebe; m.renderOrder = ordem; m.updateMatrixWorld(); corpo.add(m); lixo.push(mat); return m;
  };

  const [pele, cara] = await Promise.all([camada('pele'), camada('cara')]);
  U.uLo.value.set(...pele.lo); U.uEs.value = pele.es;
  const relevo = (f, k) => `{ vec3 q=vL*${f}.; float e=.35; float a=r3(q); vec3 gr=vec3(r3(q+vec3(e,0,0))-a,r3(q+vec3(0,e,0))-a,r3(q+vec3(0,0,e))-a); normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*${k}); }`;
  const mPele = injeta(new T.MeshPhysicalMaterial({ color: '#c98d6d', roughness: .56, sheen: .55, sheenRoughness: .55, sheenColor: new T.Color('#ff9d7c'), specularIntensity: .55 }), U, {
    corte: ABRE,
    cor: `float ma=r3(vL*26.)*.5+r3(vL*70.)*.3+r3(vL*210.)*.2; diffuseColor.rgb*=mix(vec3(.93,.9,.88),vec3(1.05,1.03,1.02),ma);
      float ver=max(max(exp(-pow(distance(vL,vec3(sign(vL.x)*.043,1.505,.185))/.022,2.)),exp(-pow(distance(vL,vec3(0.,1.497,.222))/.014,2.))*.8),smoothstep(.83,.76,vL.y)*smoothstep(.2,.23,abs(vL.x))*.7); ver=max(ver,smoothstep(.055,.0,vL.y)*.45);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.13,.8,.76),ver*.6);
      float bo_=1.-smoothstep(.5,1.,length((vL-vec3(0.,1.4665,.2))/vec3(.025,.0085,.045))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.2,.17),bo_*.55);
      float ma2=1.-smoothstep(.55,1.,length((vL-vec3(sign(vL.x)*.108,1.222,.17))/vec3(.0125,.0115,.05))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.2,.15),ma2*.55);
      float bar=smoothstep(1.49,1.445,vL.y)*smoothstep(1.425,1.445,vL.y)*smoothstep(.1,.16,vL.z)*(1.-bo_); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.82,.86),bar*.5);
      diffuseColor.rgb*=pow(vec3(clamp(vAO*2.,0.,1.)),vec3(.62,1.05,1.2));`,
    norma: relevo(900, '.16') + relevo(260, '.1'), brilho: BORDA + ' totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.028,.018);'
  });
  const mCara = injeta(new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: .6, sheen: .3, sheenRoughness: .5, sheenColor: new T.Color('#5a6b86') }), U, {
    corte: ABRE + ' if(uRaio>.002&&!gl_FrontFacing) discard;',
    cor: `float eC=step(vP,1.5), eO=step(1.5,vP)*step(vP,2.5), eP=step(2.5,vP);
      vec3 cab=mix(vec3(.018,.016,.017),vec3(.05,.045,.045),r3(vL*vec3(900.,160.,900.))); 
      vec3 od=normalize(vL-vec3(sign(vL.x)*.0312,1.5275,.1585)); float ang=length(od.xy-vec2(0.,-.02)); vec3 olho=mix(vec3(.82,.8,.78),mix(vec3(.10,.055,.03),vec3(.26,.15,.08),r3(od*42.)),1.-smoothstep(.40,.45,ang)); olho=mix(olho,vec3(.006),1.-smoothstep(.17,.2,ang)); 
      vec3 pan=vec3(.035,.055,.10)*(.86+.28*r3(vL*1500.)); pan=mix(pan,pan*1.9,smoothstep(.9445,.9455,vL.y)*(1.-smoothstep(.9635,.9645,vL.y))*.55);
      diffuseColor.rgb=cab*eC+olho*eO+pan*eP; diffuseColor.rgb*=clamp(vAO*2.1,.12,1.);`,
    norma: `if(vP>2.5) ${relevo(1300, '.22')} else if(vP<1.5) ${relevo(420, '.5')}`,
    brilho: `roughnessFactor=mix(roughnessFactor,.08,step(1.5,vP)*step(vP,2.5)); roughnessFactor=mix(roughnessFactor,.86,step(2.5,vP));` + BORDA
  });
  mCara.side = T.DoubleSide;
  const peleM = monta(pele, mPele, { sombra: true, recebe: true }), caraM = monta(cara, mCara, { sombra: true, recebe: true });

  // Fantasma: só o contorno da pele, como vidro, dentro da zona aberta
  const fant = (cor, k) => { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, uniforms: { ...U, uCor: { value: new T.Color(cor) }, uK: { value: k }, uTudo: { value: 0 } },
    vertexShader: VERT + 'varying vec3 vNv; varying vec3 vV; void main(){ vL=position*uEs+uLo; vP=peca; vAO=1.; vNo=normal; vec4 mv=modelViewMatrix*vec4(position+respira(vL)/uEs,1.); vNv=normalize(normalMatrix*normal.xyz); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: CORTE + RUIDO + 'uniform vec3 uCor; uniform float uK; uniform float uTudo; varying vec3 vNv; varying vec3 vV; void main(){ vec3 fV=vL-uFoco; float fF=dot(fV,uOlho); float d=length(fV-uOlho*fF)/max(.2,1.-fF/uLonge); float dentro=max((1.-smoothstep(uRaio*.97,uRaio,d))*step(.001,uRaio)*step(-.26,fF),smoothstep(uCorte-.01,uCorte+.02,vL.y)); dentro=max(dentro,uTudo); if(dentro<.01) discard; float f=pow(1.-abs(dot(normalize(vNv),normalize(vV))),2.6); float li=.5+.5*sin(vL.y*900.-uT*2.4); gl_FragColor=vec4(uCor*(f*(.85+.15*li)+.018)*uK*dentro,1.); #include <colorspace_fragment>\n}'.replace('#include', '\n#include') }); return m; };
  const mFant = fant('#4fc3ff', .75), fantM = monta(pele, mFant, { ordem: 5 }); const mFantC = fant('#4fc3ff', .75); mFantC.fragmentShader = mFantC.fragmentShader.replace('void main(){', 'void main(){ if(vP<2.5||(abs(vL.x)<.03&&vL.y<.775)) discard;'); monta(cara, mFantC, { ordem: 5 }); const mFantOsso = fant('#8fd0ff', .5);

  // ---------- camadas de dentro ----------
  const cam3 = {}; // nome → { m, tex, dados }
  async function dentro(nome) {
    if (cam3[nome]) return cam3[nome];
    return (cam3[nome] = (async () => {
      const c = await camada(nome), tex = guarda(paleta(c.pecas, COR[nome]));
      const mat = injeta(new T.MeshPhysicalMaterial({ roughness: nome === 'ossos' ? .52 : nome === 'musculos' ? .46 : .34, clearcoat: nome === 'orgaos' ? .55 : nome === 'musculos' ? .22 : .1, clearcoatRoughness: .35, sheen: .2, sheenColor: new T.Color(nome === 'ossos' ? '#ffe9c4' : '#ff8f7f') }), { ...U, uTex: { value: tex } }, {
        defs: 'uniform sampler2D uTex;',
        corte: 'vec4 tp=texture2D(uTex,vec2((floor(vP+.5)+.5)/512.,.5)); if(tp.a>.9) discard;' + (nome === 'ossos' ? '' : ` ${LENTE} if(fE<0.) discard;`),
        cor: `diffuseColor.rgb=tp.rgb*tp.rgb; ` + (nome === 'ossos' ? `diffuseColor.rgb*=mix(.86,1.06,r3(vL*160.)*.6+r3(vL*520.)*.4);` : nome === 'musculos' ? `diffuseColor.rgb*=mix(.74,1.2,r3(vL*vec3(950.,120.,950.))*.65+r3(vL*60.)*.35);` : `diffuseColor.rgb*=mix(.82,1.12,r3(vL*110.));`) + ' diffuseColor.rgb*=pow(vec3(clamp(vAO*2.2+.06,0.,1.)),vec3(.7,.95,1.05)); if(tp.a>.4) diffuseColor.rgb=mix(diffuseColor.rgb,uLuz*.75,.34);',
        norma: nome === 'ossos' ? relevo(700, '.18') : nome === 'musculos' ? `{ vec3 q=vL*vec3(1100.,130.,1100.); float a=r3(q); vec3 gr=vec3(r3(q+vec3(.4,0,0))-a,0.,r3(q+vec3(0,0,.4))-a); normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*.42); }` : relevo(420, '.14'),
        brilho: (nome === 'ossos' ? 'float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2); if(tp.a>.4) totalEmissiveRadiance+=uLuz*(.05+.5*fr)*(.78+.22*sin(uT*2.6));' : 'totalEmissiveRadiance+=uLuz*exp(-max(fE,0.)*700.)*step(.002,uRaio);')
      });
      const m = monta(c, mat); m.visible = false;
      return { m, tex, c, acha: (n) => c.pecas.findIndex((p) => p.nome === n) };
    })().catch((e) => { delete cam3[nome]; throw e; }));
  }
  const FITA = /(thyro|omo|sterno|mylo|stylo|genio)hyoid/; // músculos finos do pescoço: só com a camada dos músculos
  const pinta = (L, f) => { const d = L.tex.image.data; L.c.pecas.forEach((p, i) => { d[i * 4 + 3] = FITA.test(p.nome) && (zonaAberta || modoAt !== 'musculos') ? 255 : f(p.nome, i); }); L.tex.needsUpdate = true; acorda(); };

  // ---------- plataforma e poeira de luz ----------
  const chao = new T.Mesh(guarda(new T.CircleGeometry(.62, 96)), guarda(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, uLuz: U.uLuz }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u; uniform float uT; uniform vec3 uLuz; void main(){ float d=length(u),a=atan(u.y,u.x); float s=exp(-pow(length(u*vec2(1.,1.25)-vec2(0.,-.1))/.34,2.))*.62; float an=exp(-pow((d-.72)/.006,2.))+.45*exp(-pow((d-.9)/.004,2.))+.5*exp(-pow((d-.62)/.012,2.))*step(.55,fract(a*9.55)); float on=exp(-pow((d-fract(uT*.09)*.95)/.03,2.))*.22*(1.-d); vec3 c=uLuz*(an*.6+on+.05*(1.-d)); float al=clamp(s+an*.5+on+.04,0.,1.)*smoothstep(1.,.86,d); gl_FragColor=vec4(c,al); }' })));
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, -.016, .06); cena.add(chao);
  const NP = 150, pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) { const a = Math.random() * 6.283, r = .35 + Math.random() * .6; pp.set([Math.cos(a) * r, Math.random() * 1.8, Math.sin(a) * r], i * 3); }
  const gp = guarda(new T.BufferGeometry()); gp.setAttribute('position', new T.BufferAttribute(pp, 3));
  const poeira = new T.Points(gp, guarda(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: U.uT, uLuz: U.uLuz, uPx: { value: 1 } }, vertexShader: 'uniform float uT,uPx; varying float a; void main(){ vec3 p=position; p.y=mod(p.y+uT*.018*(1.+fract(p.x*9.)),1.8); a=.25+.75*pow(.5+.5*sin(uT*.8+p.x*40.),2.); vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=uPx*(5./-m.z); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform vec3 uLuz; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uLuz*a*.5*smoothstep(.5,.0,d),1.); }' })));
  poeira.frustumCulled = false; if (!calmo) cena.add(poeira);

  // ---------- peças de metal da operação ----------
  const titanio = guarda(new T.MeshPhysicalMaterial({ color: '#b9c4d2', metalness: 1, roughness: .27, clearcoat: .35, clearcoatRoughness: .2, envMapIntensity: 2.3, emissive: '#0d2b3c', emissiveIntensity: .8 }));
  const parafuso = guarda(new T.MeshPhysicalMaterial({ color: '#e8c56c', metalness: .9, roughness: .34, envMapIntensity: 2.4, emissive: '#3a2a08', emissiveIntensity: .9 }));
  let metal = null, rotulos = [];
  const limpaMetal = () => { if (metal) { metal.traverse((o) => o.geometry?.dispose()); corpo.remove(metal); metal = null; } rotulos = []; };
  const eixo = new T.Vector3(0, 1, 0);
  function placa(larg, alt, esp) { // chapa com cantos redondos, janelas ao meio e a curva da coluna
    const s = new T.Shape(), w = larg / 2, h = alt / 2, r = larg * .28; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const n = Math.max(1, Math.round((alt - larg) / .011)); for (let i = 0; i < n; i++) { const p = new T.Path(), y = (i - (n - 1) / 2) * (alt - larg * .9) / n; p.absellipse(0, y, larg * .17, Math.min(.0034, (alt - larg) / n * .3), 0, 6.283); s.holes.push(p); }
    const g = new T.ExtrudeGeometry(s, { depth: esp, bevelEnabled: true, bevelThickness: .0004, bevelSize: .0004, bevelSegments: 3, curveSegments: 20 }), a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - (a.getX(i) / w) ** 2 * .0011); g.computeVertexNormals(); return g;
  }
  function parafusoG(c, r) { // haste com rosca
    const g = new T.Group(), rosca = new T.CylinderGeometry(r, r * .45, c, 20, 90, false), a = rosca.getAttribute('position'); for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), an = Math.atan2(z, x), k = 1 + .2 * Math.sin(y * 2 * Math.PI / (r * .95) + an); a.setX(i, x * k); a.setZ(i, z * k); } rosca.computeVertexNormals(); g.add(new T.Mesh(rosca, parafuso)); return g;
  }
  const entre = (o, a, b) => { o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(eixo, b.clone().sub(a).normalize()); };
  function poeMetal(L, zona, niveis, tipo, cilindro) {
    limpaMetal(); const N = NIVEIS[zona]; if (!N || !niveis.length) return;
    const nomes = Object.keys(N), P = (n) => L.c.pecas[L.acha(n)], quais = nomes.filter((n) => niveis.includes(n)); if (!quais.length) return;
    metal = new T.Group();
    const dados = quais.map((n) => { const i = nomes.indexOf(n), d = P(N[n].disco), viz = [P(N[nomes[i - 1]]?.disco), P(N[nomes[i + 1]]?.disco)]; const a = viz[0]?.c || d.c, b = viz[1]?.c || (zona === 'cervical' ? P('intervertebral disk of first thoracic vertebra').c : new T.Vector3(0, d.c.y - .03, d.c.z - .02)); const up = a.clone().sub(b).setX(0).normalize(), fr = new T.Vector3(0, -up.z, up.y).normalize(); return { n, d, up, fr, tam: d.max.clone().sub(d.min), pa: a.distanceTo(d.c), pb: b.distanceTo(d.c) }; });
    const caixaG = cilindro; // só com «nada» ficam os nomes das vértebras
    if (caixaG) for (const x of dados) { // o cilindro (caixa) no lugar do disco
      const rx = x.tam.x * .29, h = zona === 'cervical' ? .0074 : .0112, rz = Math.min(rx, x.tam.z * .4), g = new T.Group(), dentes = 5;
      const s = new T.Shape(); s.absellipse(0, 0, rx, rz, 0, 6.283); const f = new T.Path(); f.absellipse(0, 0, rx * .56, rz * .56, 0, 6.283); s.holes.push(f);
      for (let i = 0; i < dentes; i++) { const q = i % 2 ? .93 : 1, m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: h / dentes, bevelEnabled: false, curveSegments: 40 }), titanio); m.scale.set(q, q, 1); m.rotation.x = -Math.PI / 2; m.position.y = -h / 2 + i * h / dentes; g.add(m); }
      g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), x.up, x.fr)); g.position.copy(x.d.c); metal.add(g);
      if (rotulos.length < 1) rotulos.push({ t: 'Cilindro', p: x.d.c.clone().addScaledVector(x.fr, rz * .6).add(new T.Vector3(rx, 0, 0)) });
    }
    const p1 = dados[0], p2 = dados.at(-1);
    if (tipo === 'placa') {
      const frente = (x) => x.d.c.clone().addScaledVector(x.fr, x.tam.z * .5 + .0012), a = frente(p1).addScaledVector(p1.up, p1.pa * .56), b = frente(p2).addScaledVector(p2.up, -p2.pb * .56), up = a.clone().sub(b).normalize(), fr = new T.Vector3(0, -up.z, up.y).normalize(), larg = zona === 'cervical' ? .0165 : .027, alt = a.distanceTo(b) + .004, base = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), up, fr);
      const m = new T.Mesh(placa(larg, alt, .0021), titanio); m.quaternion.setFromRotationMatrix(base); m.position.copy(a).add(b).multiplyScalar(.5); metal.add(m); rotulos.push({ t: 'Placa', p: a.clone().addScaledVector(fr, .002).add(new T.Vector3(larg / 2, 0, 0)) });
      const pts = [a.clone().addScaledVector(up, -.0035), b.clone().addScaledVector(up, .0035)]; for (let i = 0; i + 1 < dados.length; i++) pts.push(frente(dados[i]).add(frente(dados[i + 1])).multiplyScalar(.5));
      for (const q of pts) for (const s of [-1, 1]) { const c = zona === 'cervical' ? .0135 : .024, e = q.clone().addScaledVector(fr, .0022).add(new T.Vector3(s * larg * .27, 0, 0)), d = fr.clone().multiplyScalar(-1).add(new T.Vector3(-s * .12, 0, 0)).normalize(), g = parafusoG(c, .0017), ca = new T.Mesh(new T.CylinderGeometry(.0027, .0021, .0013, 24), parafuso); entre(g, e.clone().addScaledVector(d, c), e); entre(ca, e.clone().addScaledVector(d, .0004), e.clone().addScaledVector(d, -.0009)); metal.add(g, ca); }
    }
    if (tipo === 'parafusos') { // parafusos por trás e duas barras
      const vs = [...new Set(quais.flatMap((n) => [N[n].de, N[n].ate]))], k = zona === 'lombar' ? { x: .021, pr: .042, r: .0031 } : { x: .017, pr: .013, r: .0017 }, ent = [];
      for (const v of vs) { const p = P(v), sac = v === 'sacrum', y = sac ? p.max.y - .012 : p.c.y + (zona === 'lombar' ? .004 : 0), z = sac ? p.max.z - .058 : zona === 'lombar' ? p.min.z + .036 : p.min.z + .024; for (const s of [-1, 1]) { const e = new T.Vector3(s * (k.x + (sac ? .004 : 0)), y, z), d = new T.Vector3(-s * .2, sac ? -.28 : -.04, 1).normalize(), g = parafusoG(k.pr, k.r); entre(g, e.clone().addScaledVector(d, k.pr), e); const ca = new T.Mesh(new T.CylinderGeometry(k.r * 1.75, k.r * 1.75, k.r * 3, 24), titanio); entre(ca, e, e.clone().addScaledVector(d, -k.r * 3)); metal.add(g, ca); (ent[s < 0 ? 0 : 1] ||= []).push(e.clone().addScaledVector(d, -k.r * 2.2)); } }
      for (const l of ent) { l.sort((a, b) => b.y - a.y); const a = l[0], b = l.at(-1), di = a.clone().sub(b).normalize().multiplyScalar(k.r * 2.4), m = new T.Mesh(new T.CylinderGeometry(k.r * .9, k.r * .9, a.distanceTo(b) + k.r * 4.8, 24), titanio); entre(m, b.clone().sub(di), a.clone().add(di)); metal.add(m); }
      rotulos.push({ t: 'Barras', p: ent[1][0].clone() }, { t: 'Parafusos', p: ent[1].at(-1).clone() });
    }
    if (dados.length) { const x = dados[0], y = dados.at(-1); rotulos.push({ t: N[x.n].a, osso: 1, p: x.d.c.clone().addScaledVector(x.up, x.pa * .5).add(new T.Vector3(x.tam.x * .55, 0, 0)) }, { t: N[y.n].b, osso: 1, p: y.d.c.clone().addScaledVector(y.up, -y.pb * .5).add(new T.Vector3(y.tam.x * .55, 0, 0)) }); }
    corpo.add(metal);
  }

  // ---------- câmara: roda com o dedo, com inércia, à velocidade do ecrã ----------
  const alvo0 = new T.Vector3(0, .83, .05), V = { az: calmo ? 18 : -38, el: 3, d: 3.95, alvo: alvo0.clone() }, vel = { az: 0, el: 0 }; let ida = null, larg = 1, alt = 1, longe = 3.95, parado = 0, zonaAberta = '', modoAt = 'pele';const lado = { x: { value: 0 }, y: { value: 0 } };
  const cheio = () => { const a = larg / alt, f = 27 * grau / 2; return Math.max(1.8 / 2 / Math.tan(f) * alt / Math.max(alt * .7, alt - 118), .84 / 2 / Math.tan(f) / a); };
  const vaiPara = (p, ms = 1300) => { const d = ((p.az - V.az) % 360 + 540) % 360 - 180; ida = { de: { ...V, alvo: V.alvo.clone() }, para: { ...p, az: V.az + d }, t: 0, ms: calmo ? 1 : ms }; vel.az = vel.el = 0; acorda(); };
  const anim = []; // [quem, de, para, ms, t, fim]
  const leva = (o, para, ms, fim) => { const i = anim.findIndex((a) => a.o === o); if (i >= 0) anim.splice(i, 1); anim.push({ o, de: o.value, para, ms: calmo ? 1 : ms, t: 0, fim }); acorda(); };

  function mede() {
    const r = caixa.getBoundingClientRect(); if (!r.width || !r.height) return; larg = r.width; alt = r.height; cam.aspect = larg / alt; longe = cheio(); if (!zonaAberta && !ida) V.d = longe; R.setPixelRatio(px); R.setSize(larg, alt, false); poeira.material.uniforms.uPx.value = px; cam.updateProjectionMatrix(); acorda();
  }
  let px = Math.min(devicePixelRatio || 1, 3); { const r = caixa.getBoundingClientRect(), t = r.width * r.height; if (t * px * px > 5.2e6) px = Math.max(1, Math.sqrt(5.2e6 / t)); }

  // Mede a cadência do ecrã e, se o aparelho não a acompanhar, baixa um pouco a resolução em vez de perder fluidez.
  const cad = { ult: 0, ds: [], hz: 60, mau: 0 };
  function ritmo(dt) { if (dt > 100 || dt < 2) return; cad.ds.push(dt); if (cad.ds.length < 50) return; const o = cad.ds.slice().sort((a, b) => a - b), melhor = o[4], meio = o[25]; cad.hz = Math.max(cad.hz, Math.round(1000 / melhor)); cad.ds.length = 0; cad.mau = meio > 1000 / Math.min(cad.hz, 144) * 1.45 ? cad.mau + 1 : 0; if (cad.mau >= 2 && px > 1) { px = Math.max(1, px * .82); cad.mau = 0; mede(); } }

  let raf = 0, morto = false, avista = true, t0 = performance.now(), quadros = 0;
  const acorda = () => { if (!raf && !morto && avista && !document.hidden) { cad.ult = 0; raf = pede(passo); } };
  function passo(agora) {
    raf = 0; if (morto || !avista || document.hidden) return; const dt = cad.ult ? Math.min(agora - cad.ult, 60) : 8; if (cad.ult) ritmo(agora - cad.ult); cad.ult = agora; quadros++;
    U.uT.value = (agora - t0) / 1000; U.uAr.value = calmo ? 0 : .5 - .5 * Math.cos(U.uT.value * 1.45);
    for (let i = anim.length - 1; i >= 0; i--) { const a = anim[i]; a.t += dt; const k = Math.min(1, a.t / a.ms); a.o.value = a.de + (a.para - a.de) * suave(k); if (k >= 1) { anim.splice(i, 1); a.fim?.(); } }
    if (ida) { ida.t += dt; const k = suave(Math.min(1, ida.t / ida.ms)), a = ida.de, b = ida.para; V.az = a.az + (b.az - a.az) * k; V.el = a.el + (b.el - a.el) * k; V.d = a.d + (b.d - a.d) * k; V.alvo.lerpVectors(a.alvo, b.alvo, k); if (ida.t >= ida.ms) { ida = null; aoMudar(); } }
    else if (!dedos.size) { const at = Math.exp(-dt / 320); V.az += vel.az * dt; V.el += vel.el * dt; vel.az *= at; vel.el *= at; parado += dt; if (!calmo && parado > 2600) { const k = Math.min(1, (parado - 2600) / 2000); V.az += (zonaAberta ? Math.cos(U.uT.value * .5) * .0035 : .0065) * dt * k; } }
    V.el = Math.max(-28, Math.min(62, V.el));
    const a = V.az * grau, e = V.el * grau; cam.position.set(V.alvo.x + V.d * Math.sin(a) * Math.cos(e), V.alvo.y + V.d * Math.sin(e), V.alvo.z + V.d * Math.cos(a) * Math.cos(e)); cam.lookAt(V.alvo); cam.setViewOffset(larg, alt, lado.x.value * larg, lado.y.value * alt, larg, alt); U.uOlho.value.copy(cam.position).sub(U.uFoco.value); U.uLonge.value = U.uOlho.value.length(); U.uOlho.value.normalize();
    R.render(cena, cam); marca();
    if (!calmo || ida || anim.length || dedos.size || Math.abs(vel.az) > .001) raf = pede(passo);
  }

  // ---------- pontos e nomes por cima do desenho ----------
  let pontos = []; const pv = new T.Vector3(), nv = new T.Vector3();
  const poe = (el, p, esc) => { pv.copy(p).project(cam); const x = (pv.x * .5 + .5) * larg, y = (-pv.y * .5 + .5) * alt; el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; el.style.opacity = esc; el.style.pointerEvents = esc > .4 ? '' : 'none'; };
  function marca() {
    for (const q of pontos) { nv.copy(cam.position).sub(q.p).normalize(); const f = q.n ? Math.max(0, Math.min(1, (nv.dot(q.n) + .25) * 3)) : 1; poe(q.el, q.p, zonaAberta ? 0 : .25 + f * .75); }
    const abre = Math.min(1, U.uRaio.value / .05) * (ida ? 0 : 1); for (const q of nomes) poe(q.el, q.p, modoAt === 'pele' || modoAt === 'ossos' ? abre : 0);
    if (nomes.length > 1) { for (const os of [true, false]) { const v = nomes.filter((q) => q.osso === os).map((q) => ({ q, m: q.el.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/) })).filter((x) => x.m).sort((a, b) => a.m[2] - b.m[2]); let ant = -99; v.forEach(({ q, m }) => { const y = Math.max(+m[2], ant + 30); ant = y; q.el.style.setProperty('--dy', (y - m[2]).toFixed(1) + 'px'); }); } }
  }
  let nomes = [];
  const camadaH = document.createElement('div'); camadaH.className = 'cp-sobre'; caixa.append(camadaH);
  function poeNomes() { nomes.forEach((q) => q.el.remove()); nomes = rotulos.map((r) => { const el = document.createElement('span'); el.className = 'cp-nome' + (r.osso ? ' osso' : ''); el.innerHTML = '<i></i><b></b>'; el.querySelector('b').textContent = r.t; camadaH.append(el); return { el, p: r.p, osso: !!r.osso }; }); }

  // ---------- dedos e rato ----------
  const dedos = new Map(); let pinca = 0, andou = 0, ultimo = 0, livre = false;
  const raio = new T.Raycaster();
  function onde(x, y) {
    const r = tela.getBoundingClientRect(); raio.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), cam);
    const h = [raio.intersectObject(peleM, false)[0], raio.intersectObject(caraM, false)[0]].filter(Boolean).sort((a, b) => a.distance - b.distance)[0]; if (!h) return '';
    if (h.object === peleM) return ORDEM[pele.g.getAttribute('peca').getX(h.face.a)];
    let m = '', md = 9; for (const k of ORDEM) { const c = ZONAS3D[k].c, d = Math.hypot(h.point.x - c[0], h.point.y - c[1], (h.point.z - c[2]) * 1.4); if (d < md) { md = d; m = k; } } return m;
  }
  const L = (el, ev, f, o) => { el.addEventListener(ev, f, o); lixo.push({ dispose: () => el.removeEventListener(ev, f, o) }); };
  L(tela, 'pointerdown', (e) => { dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp }); if (e.isPrimary) andou = 0; vel.az = vel.el = 0; parado = 0; ida = ida && zonaAberta ? ida : null; if (e.pointerType === 'mouse' || livre) tela.setPointerCapture(e.pointerId); acorda(); });
  L(tela, 'pointermove', (e) => {
    const p = dedos.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, dt = Math.max(4, e.timeStamp - p.t); andou += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY; p.t = e.timeStamp; parado = 0;
    if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinca) V.d = Math.max(.24, Math.min(longe * 1.15, V.d * pinca / d)); pinca = d; }
    else { if (ida) ida = null; const k = .36; V.az -= dx * k; vel.az = vel.az * .6 - dx * k / dt * .4; if (e.pointerType === 'mouse' || livre) { V.el += dy * .22; vel.el = vel.el * .6 + dy * .22 / dt * .4; } } acorda();
  });
  const solta = (e) => {
    const p = dedos.get(e.pointerId); if (!p) return; dedos.delete(e.pointerId); pinca = 0; if (e.timeStamp - p.t > 90) vel.az = vel.el = 0;
    if (e.type === 'pointerup' && andou < 9 && !dedos.size) { const z = onde(e.clientX, e.clientY); if (e.timeStamp - ultimo < 300 && !z) api.volta(); ultimo = e.timeStamp; if (z) aoTocar(z); }
  };
  L(tela, 'pointerup', solta); L(tela, 'pointercancel', solta);
  L(tela, 'wheel', (e) => { if (!e.ctrlKey && !livre && !zonaAberta) return; e.preventDefault(); V.d = Math.max(.24, Math.min(longe * 1.15, V.d * Math.exp(e.deltaY * .0012))); parado = 0; acorda(); }, { passive: false });
  L(document, 'visibilitychange', () => { if (document.hidden) { larga(raf); raf = 0; } else acorda(); });
  L(folha, 'webglcontextlost', (e) => { e.preventDefault(); morto = true; caixa.dispatchEvent(new CustomEvent('cp-perdeu')); });
  const ro = new ResizeObserver(mede); ro.observe(caixa); const io = new IntersectionObserver(([x]) => { avista = x.isIntersecting; if (avista) acorda(); }); io.observe(caixa);

  // ---------- o que a secção pode pedir ----------
  const api = {
    /** Abre a zona: a câmara chega-se, a pele abre-se e aparecem os ossos. `op`: { niveis, tipo } */
    async foca(z, op = null) {
      const Z = ZONAS3D[z]; if (!Z || morto) return; const os = await dentro('ossos'); if (morto) return;
      const troca = zonaAberta && zonaAberta !== z, tipo = op?.tipo || 'nada', cilindro = tipo === 'caixa' || tipo === 'placa' || (tipo === 'parafusos' && !!op.cilindro), nv_ = op?.niveis || [];
      zonaAberta = z; const N = NIVEIS[z], quais = N ? nv_.filter((n) => N[n]) : [], sel = new Set(quais.flatMap((n) => [N[n].de, N[n].ate])), base = z.split('-')[0], lado = z.endsWith('-d') ? 'right' : z.endsWith('-e') ? 'left' : '', C = new T.Vector3(...Z.c), semDisco = new Set(cilindro ? quais.map((n) => N[n].disco) : []);
      const faz = () => {
        poeMetal(os, z, quais, tipo, cilindro); poeNomes();
        if (quais.length) { const m = quais.map((n) => os.c.pecas[os.acha(N[n].disco)].c); C.set(0, 0, 0); m.forEach((c) => C.add(c)); C.multiplyScalar(1 / m.length); if (z === 'lombar') C.z -= .02; }
        pinta(os, (n) => (semDisco.has(n) ? 255 : op && (sel.has(n) || (!N && ACENDE[base]?.test(n) && (!lado || n.includes(lado)) && !/finger|toe/.test(n))) ? 128 : 0));
        U.uFoco.value.copy(C); os.m.visible = true; const ex = Math.max(0, quais.length - 1) * (z === 'lombar' ? .017 : .008);
        leva(U.uRaio, Z.r + ex, 1100); const az = z === 'lombar' && tipo === 'placa' ? 40 : z === 'cervical' && tipo === 'parafusos' ? 140 : Z.az;
        vaiPara({ az, el: z === 'cervical' ? 6 : 9, d: (Z.d + ex * 3) * Math.max(1, .78 / (larg / alt)), alvo: C.clone() }, 1500); aoMudar();
      };
      if (troca) leva(U.uRaio, 0, 260, faz); else faz();
    },
    volta() { if (!zonaAberta) { vaiPara({ az: 0, el: 3, d: longe, alvo: alvo0 }, 900); return; } zonaAberta = ''; nomes.forEach((q) => q.el.remove()); nomes = []; leva(U.uRaio, 0, 700, () => { if (zonaAberta) return; limpaMetal(); if (modoAt === 'pele' && cam3.ossos) cam3.ossos.then((o) => { if (!zonaAberta && modoAt === 'pele') o.m.visible = false; }); }); if (cam3.ossos) cam3.ossos.then((o) => pinta(o, () => 0)); vaiPara({ az: 0, el: 3, d: longe, alvo: alvo0 }, 1200); aoMudar(); },
    /** 'pele' | 'musculos' | 'orgaos' | 'ossos', com a linha do scanner a passar pelo corpo */
    async modo(m) {
      if (m === modoAt || morto) return; const novo = m === 'pele' ? null : await dentro(m), os = await dentro('ossos'); if (morto) return; const era = modoAt; modoAt = m;
      const mostra = () => { peleM.visible = caraM.visible = modoAt === 'pele' || U.uCorte.value > 0; acorda(); if (!zonaAberta) pinta(os, () => 0); for (const k of ['ossos', 'musculos', 'orgaos']) if (cam3[k]) cam3[k].then((x) => { x.m.visible = modoAt === k || (k === 'ossos' && (!!zonaAberta || modoAt === 'musculos')); x.m.material.visible = true; }); mFantOsso.uniforms.uTudo.value = modoAt === 'orgaos' ? 1 : 0; if (!osF && modoAt === 'orgaos') osF = monta(os.c, mFantOsso, { ordem: 4 }); if (osF) osF.visible = modoAt === 'orgaos'; };
      if (m === 'pele') { peleM.visible = caraM.visible = true; leva(U.uCorte, 1.75, 1500, () => { if (modoAt === 'pele') { U.uCorte.value = 2; mostra(); } }); }
      else if (era === 'pele') { U.uCorte.value = 1.75; mostra(); if (novo) novo.m.visible = true; leva(U.uCorte, -.06, 1700, () => { if (modoAt !== 'pele') mostra(); }); }
      else { U.uCorte.value = -.06; mostra(); }
      aoMudar();
    },
    /** Pontos a pulsar nas zonas operadas. [{ zona, el }] */
    pontos(l) { pontos.forEach((q) => q.el.remove()); pontos = l.map(({ zona, el }) => { const Z = ZONAS3D[zona], tras = zona === 'lombar' || zona === 'dorsal', n = new T.Vector3(Z.c[0] * 2.4, 0, tras ? -.4 : .4).normalize(); camadaH.append(el); return { el, p: new T.Vector3(Z.c[0], Z.c[1], tras ? .0 : Z.c[2] + .05), n }; }); acorda(); },
    livre(s) { livre = s; tela.style.touchAction = s ? 'none' : 'pan-y'; mede(); },
    /** Encosta o corpo a um lado para deixar espaço ao texto: frações da largura e da altura. */
    centro(x, y) { leva(lado.x, x, 700); leva(lado.y, y, 700); },
    roda(g) { vaiPara({ ...V, az: V.az + g, alvo: V.alvo.clone() }, 700); },
    zoom(k) { vaiPara({ ...V, d: Math.max(.24, Math.min(longe * 1.15, V.d * k)), alvo: V.alvo.clone() }, 350); },
    get zona() { return zonaAberta; }, get camada() { return modoAt; }, get info() { return { hz: cad.hz, px, quadros, tri: R.info.render.triangles, desenhos: R.info.render.calls }; },
    onde, fim() { morto = true; larga(raf); ro.disconnect(); io.disconnect(); limpaMetal(); lixo.forEach((x) => x.dispose?.()); est.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); Object.values(pecasCache).forEach((p) => p.then((c) => c.g.dispose()).catch(() => {})); pecasCache = {}; R.dispose(); R.forceContextLoss(); tela.remove(); camadaH.remove(); }
  };
  let osF = null;
  tela.style.touchAction = 'pan-y'; mede(); R.shadowMap.needsUpdate = true;
  if (!calmo) { vaiPara({ az: 0, el: 3, d: longe, alvo: alvo0 }, 2200); U.uCorte.value = 2; } else { V.az = 0; }
  dentro('ossos').catch(() => {});
  return api;
}
