// O treinador em 3D: lê o corpo (img/pilates/corpo.bin), põe-no em qualquer posição e desenha-o.
// A parte das posições é só contas: corre também nos testes, sem ecrã.
import * as T from '../lib/pilates/three.js';

const { Vector3, Quaternion, Matrix4 } = T;
const RAD = Math.PI / 180;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const v3 = (a) => new Vector3(a[0], a[1], a[2]);
const eixo = (e, g) => new Quaternion().setFromAxisAngle(e, g * RAD);
const quat = (x, y, z) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
// base ortonormal: y é «para cima» no osso, x é o eixo da dobradiça
const baseYX = (y, x) => { y = y.clone().normalize(); const z = x.clone().cross(y).normalize(); return quat(y.clone().cross(z), y, z); };
const baseYZ = (y, z) => { y = y.clone().normalize(); const x = y.clone().cross(z).normalize(); return quat(x, y, x.clone().cross(y)); };

export const BASES = {
  pe: new Quaternion(),
  supino: eixo(X, -90), // de costas, cabeça para -z, pés para +z
  prono: eixo(Y, 180).multiply(eixo(X, 90)), // de barriga para baixo, cabeça para -z
  quatro: eixo(Y, 180).multiply(eixo(X, 90)), // de gatas, cabeça para -z
  lado: eixo(X, -90).multiply(eixo(Y, -90)), // deitado sobre o lado direito, cabeça para -z, de frente para -x
};

const PADRAO = {
  p: [0, .93, 0], rx: 0, ry: 0, rz: 0, lo: 0, to: 0, sl: 0, tw: 0, pe: 0, cab: 0, cr: 0, cl: 0,
};
const PERNA = { f: 0, a: 3, r: 5, j: 0, p: 0, d: 0 };
const BRACO = { f: 4, a: 10, r: 0, c: 10, m: 0, w: 0, o: 0, g: 28 };

export function lerCorpo(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const base = 4 + n; const L = { pos: Int16Array, nor: Int8Array, ossos: Uint8Array, pesos: Uint8Array, tri: Uint16Array, musc: Uint8Array, uv: Uint16Array, pisca: Int16Array, forca: Uint8Array };
  for (const p of Object.values(c.partes)) for (const k in L) if (p[k]) p[k] = new L[k](buf, base + p[k][0], p[k][1]);
  c.ix = Object.fromEntries(c.ossos.map((o, i) => [o, i]));
  return c;
}

/** Esqueleto: recebe uma posição (graus e pontos no chão) e devolve o lugar e a rotação de cada osso. */
export class Esqueleto {
  constructor(corpo) {
    this.c = corpo; const { ix } = corpo;
    this.cab = corpo.cab.map(v3); this.fim = corpo.fim.map(v3);
    this.pos = corpo.ossos.map(() => new Vector3()); this.rot = corpo.ossos.map(() => new Quaternion());
    this.b = {}; // base de descanso de cada osso, invertida
    const D = (a, b) => this.cab[ix[b]].clone().sub(this.cab[ix[a]]).normalize();
    for (const s of ['l', 'r']) {
      const cx = D(`thigh_${s}`, `calf_${s}`), pn = D(`calf_${s}`, `foot_${s}`), up = D(`upperarm_${s}`, `lowerarm_${s}`), lo = D(`lowerarm_${s}`, `hand_${s}`);
      const yz = (d) => { const y = d.clone().negate(); const z = Z.clone().addScaledVector(y, -Z.dot(y)); return baseYZ(y, z); };
      this.b[`thigh_${s}`] = yz(cx); this.b[`calf_${s}`] = yz(pn);
      const pe = D(`foot_${s}`, `ball_${s}`); this.b[`foot_${s}`] = baseYZ(Y, new Vector3(pe.x, 0, pe.z).normalize());
      const h = lo.clone().cross(up).normalize();
      this.b[`upperarm_${s}`] = baseYX(up.clone().negate(), h); this.b[`lowerarm_${s}`] = baseYX(lo.clone().negate(), h);
      const dd = D(`hand_${s}`, `middle_01_${s}`).negate(), pol = D(`pinky_01_${s}`, `index_01_${s}`); pol.addScaledVector(dd, -pol.dot(dd)).normalize();
      this.b[`hand_${s}`] = baseYZ(dd, pol);
      this.b[`eixoB_${s}`] = lo; this.b[`eixoU_${s}`] = up; this.b[`eixoC_${s}`] = cx;
    }
    for (const k in this.b) if (this.b[k] instanceof Quaternion) this.b[k + 'i'] = this.b[k].clone().invert();
    this.comp = { coxa: this.dist('thigh_l', 'calf_l'), perna: this.dist('calf_l', 'foot_l'), braco: this.dist('upperarm_l', 'lowerarm_l'), ante: this.dist('lowerarm_l', 'hand_l') };
  }
  dist(a, b) { return this.cab[this.c.ix[a]].distanceTo(this.cab[this.c.ix[b]]); }
  // lugar de um osso filho, a partir do pai já colocado
  filho(pai, osso, rot) {
    const { ix } = this.c, i = ix[osso], p = ix[pai];
    this.pos[i].copy(this.cab[i]).sub(this.cab[p]).applyQuaternion(this.rot[p]).add(this.pos[p]); if (rot) this.rot[i].copy(rot); return this.pos[i];
  }
  // só a parte da rotação que não é torção em volta de «ax»
  static semTorcao(q, ax, parte = 0) {
    const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; const tw = new Quaternion(ax.x * d, ax.y * d, ax.z * d, q.w).normalize();
    if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w);
    const resto = q.clone().multiply(tw.clone().invert()); return parte ? resto.multiply(new Quaternion().slerp(tw, parte)) : resto;
  }
  static torcao(q, ax) {
    const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; const tw = new Quaternion(ax.x * d, ax.y * d, ax.z * d, q.w).normalize();
    if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); return tw;
  }
  ik(raiz, alvo, polo, l1, l2) {
    const d = alvo.clone().sub(raiz); const L = Math.min(Math.max(d.length(), Math.abs(l1 - l2) + .01), l1 + l2 - .0015); d.normalize();
    const a = Math.acos((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)), k = Math.PI - Math.acos((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2));
    const z = polo.clone().addScaledVector(d, -polo.dot(d)).normalize(); return { linha: baseYZ(d.clone().negate(), z), a: a / RAD, k: k / RAD };
  }
  por(P, base = 'pe') {
    const { ix } = this.c; const q = { ...PADRAO, ...P };
    const R = this.rot, set = (o, r) => R[ix[o]].copy(r);
    const pel = eixo(Y, q.ry).multiply(BASES[base]).multiply(eixo(X, q.rx)).multiply(eixo(Z, q.rz));
    this.pos[ix.pelvis].copy(v3(q.p)); set('pelvis', pel);
    const gira = (pai, fx, sl, tw) => pai.clone().multiply(eixo(X, fx)).multiply(eixo(Z, sl)).multiply(eixo(Y, tw));
    const s1 = gira(pel, q.lo * .6, q.sl * .3, q.tw * .15), s2 = gira(s1, q.lo * .4 + q.to * .4, q.sl * .35, q.tw * .35), s3 = gira(s2, q.to * .6, q.sl * .35, q.tw * .5);
    this.filho('pelvis', 'spine_01', s1); this.filho('spine_01', 'spine_02', s2); this.filho('spine_02', 'spine_03', s3);
    const nk = gira(s3, q.pe, q.cl * .5, q.cr * .4), hd = gira(nk, q.cab, q.cl * .5, q.cr * .6);
    this.filho('spine_03', 'neck_01', nk); this.filho('neck_01', 'head', hd);
    for (const s of ['l', 'r']) { this.perna(s, { ...PERNA, ...(q.pp || {}), ...(s === 'l' ? q.pL : q.pR) }, pel); this.braco(s, { ...BRACO, ...(q.bb || {}), ...(s === 'l' ? q.bL : q.bR) }, s3); }
    return this;
  }
  perna(s, q, pel) {
    const sg = s === 'l' ? 1 : -1, B = this.b, n = (o) => `${o}_${s}`;
    let cx, pn; const o = this.filho('pelvis', n('thigh'));
    if (q.ik) {
      const k = this.ik(o, v3(q.ik), v3(q.jo || [0, 0, 1]), this.comp.coxa, this.comp.perna);
      cx = k.linha.clone().multiply(eixo(X, -k.a)); pn = cx.clone().multiply(eixo(X, k.k));
    } else {
      cx = pel.clone().multiply(eixo(X, -q.f)).multiply(eixo(Z, sg * q.a)).multiply(eixo(Y, sg * q.r)); pn = cx.clone().multiply(eixo(X, q.j));
    }
    let pe = pn.clone().multiply(eixo(X, q.p)).multiply(eixo(Y, sg * 6));
    if (q.pd) { const z = v3(q.pd).normalize(), u = v3(q.pu || [0, 1, 0]); u.addScaledVector(z, -u.dot(z)).normalize(); pe = baseYZ(u, z); }
    const Rc = cx.clone().multiply(B[n('thigh') + 'i']);
    this.rot[this.c.ix[n('thigh')]].copy(Rc);
    const rel = pel.clone().invert().multiply(Rc); this.filho('pelvis', n('thigh0'), pel.clone().multiply(Esqueleto.semTorcao(rel, B[`eixoC_${s}`], .25)));
    this.filho(n('thigh'), n('calf'), pn.clone().multiply(B[n('calf') + 'i']));
    this.filho(n('calf'), n('foot'), pe.clone().multiply(B[n('foot') + 'i']));
    this.filho(n('foot'), n('ball'), this.rot[this.c.ix[n('foot')]].clone().multiply(eixo(X, -q.d)));
  }
  braco(s, q, tor) {
    const sg = s === 'l' ? 1 : -1, B = this.b, n = (o) => `${o}_${s}`, ix = this.c.ix;
    // a omoplata acompanha o braço quando ele sobe
    const dir = (() => { if (q.ik) { return v3(q.ik).sub(this.pos[ix.spine_03].clone().add(new Vector3(sg * .17, .12, 0).applyQuaternion(tor))).normalize().applyQuaternion(tor.clone().invert()); }
      return new Vector3(0, -1, 0).applyQuaternion(eixo(X, -q.f).multiply(eixo(Z, sg * q.a))); })();
    const sobe = Math.max(0, Math.acos(Math.max(-1, Math.min(1, -dir.y))) / RAD - 50);
    const cl = tor.clone().multiply(eixo(Z, sg * (sobe * .24 + q.o))).multiply(eixo(Y, -sg * Math.max(0, dir.z) * 14 * (q.ik ? .6 : 1)));
    this.filho('spine_03', n('clavicle'), cl); const o = this.filho(n('clavicle'), n('upperarm'));
    let up, lo;
    if (q.ik) {
      const k = this.ik(o, v3(q.ik), v3(q.co || [0, 0, -1]).negate(), this.comp.braco, this.comp.ante);
      up = k.linha.clone().multiply(eixo(X, k.a)); lo = up.clone().multiply(eixo(X, -k.k));
    } else { up = tor.clone().multiply(eixo(X, -q.f)).multiply(eixo(Z, sg * q.a)).multiply(eixo(Y, sg * q.r)); lo = up.clone().multiply(eixo(X, -q.c)); }
    const Ru = up.clone().multiply(B[n('upperarm') + 'i']); this.rot[ix[n('upperarm')]].copy(Ru);
    const rel = cl.clone().invert().multiply(Ru); this.filho(n('clavicle'), n('upperarm0'), cl.clone().multiply(Esqueleto.semTorcao(rel, B[`eixoU_${s}`], .3)));
    const Rl = lo.clone().multiply(B[n('lowerarm') + 'i']); this.filho(n('upperarm'), n('lowerarm'), Rl);
    let ha; // mão: dedos para «fd» e palma para «pn», ou ângulos em relação ao antebraço
    if (q.fd) {
      const y = v3(q.fd).normalize().negate(), pal = v3(q.pn || [0, -1, 0]); pal.addScaledVector(y, -pal.dot(y)).normalize();
      const x = pal.clone().multiplyScalar(-sg); ha = quat(x, y, x.clone().cross(y));
    } else ha = lo.clone().multiply(eixo(Y, -sg * q.m)).multiply(eixo(Z, sg * q.w));
    const Rh = ha.clone().multiply(B[n('hand') + 'i']);
    const rh = Rl.clone().invert().multiply(Rh); this.filho(n('lowerarm'), n('lowerarm1'), Rl.clone().multiply(Esqueleto.torcao(rh, B[`eixoB_${s}`])));
    this.pos[ix[n('lowerarm1')]].copy(this.pos[ix[n('lowerarm')]]); this.filho(n('lowerarm'), n('hand'), Rh);
    // dedos: «g» é quanto fecham
    const cu = v3([0, 0, 0]);
    for (const d of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
      let pai = n('hand'), rr = Rh.clone();
      for (let i = 1; i < 4; i++) {
        const os = `${d}_0${i}_${s}`, a = this.cab[ix[os]], b = this.fim[ix[os]]; cu.copy(b).sub(a).normalize();
        const nor = X.clone().applyQuaternion(B[n('hand')]).multiplyScalar(-sg); // para onde olha a palma, em descanso
        const ax = cu.clone().cross(nor).normalize(); const quanto = d === 'thumb' ? 0 : (q.g - 28) * (i === 1 ? .7 : 1);
        rr = rr.clone().multiply(new Quaternion().setFromAxisAngle(ax, quanto * RAD)); this.filho(pai, os, rr); pai = os;
      }
    }
  }
  /** Ponto da malha já na posição (para medir contactos com o chão). */
  ponto(parte, i, out = new Vector3()) {
    const p = this.c.partes[parte], a = new Vector3(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]).divideScalar(16000); out.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = p.pesos[i * 4 + k]; if (!w) continue; const o = p.ossos[i * 4 + k]; out.addScaledVector(a.clone().sub(this.cab[o]).applyQuaternion(this.rot[o]).add(this.pos[o]), w / 255); }
    return out;
  }
}

/** Junta uma posição de partida com o que muda em cada passo. */
export function junta(a, b) {
  const o = { ...a };
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? { ...(a?.[k] || {}), ...b[k] } : b[k];
  return o;
}
const CHEIA = (P) => { const q = { ...PADRAO, ...P }; q.pL = { ...PERNA, ...q.pp, ...q.pL }; q.pR = { ...PERNA, ...q.pp, ...q.pR }; q.bL = { ...BRACO, ...q.bb, ...q.bL }; q.bR = { ...BRACO, ...q.bb, ...q.bR }; delete q.pp; delete q.bb; return q; };
export function mistura(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => v + (b[i] - v) * t);
  if (a && b && typeof a === 'object') { const o = {}; for (const k in { ...a, ...b }) o[k] = a[k] === undefined ? b[k] : b[k] === undefined ? a[k] : mistura(a[k], b[k], t); return o; }
  return t < .5 ? a : b;
}
/** A mesma posição, trocada da esquerda para a direita. */
export function espelha(P) {
  const m = (l) => { const o = { ...l }; for (const k of ['ik', 'jo', 'co', 'fd', 'pn', 'pd', 'pu']) if (o[k]) o[k] = [-o[k][0], o[k][1], o[k][2]]; return o; };
  const q = CHEIA(P); return { ...q, p: [-q.p[0], q.p[1], q.p[2]], ry: -q.ry, rz: -q.rz, sl: -q.sl, tw: -q.tw, cr: -q.cr, cl: -q.cl, pL: m(q.pR), pR: m(q.pL), bL: m(q.bR), bR: m(q.bL) };
}

const GRUPOS = {
  costas: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'], omoplatas: ['spine_03', 'clavicle_l', 'clavicle_r'], cabeca: ['head'],
  joelhos: ['thigh_l', 'thigh_r', 'calf_l', 'calf_r'], joelhoL: ['thigh_l', 'calf_l'], joelhoR: ['thigh_r', 'calf_r'],
  peL: ['foot_l', 'ball_l'], peR: ['foot_r', 'ball_r'], pes: ['foot_l', 'ball_l', 'foot_r', 'ball_r'], maoL: ['hand_l'], maoR: ['hand_r'],
  anteL: ['lowerarm_l', 'lowerarm1_l'], anteR: ['lowerarm_r', 'lowerarm1_r'], bracoL: ['upperarm_l', 'upperarm0_l'], bracoR: ['upperarm_r', 'upperarm0_r'], bacia: ['pelvis', 'thigh0_l', 'thigh0_r'],
};
/** Altura mais baixa de cada zona do corpo, na posição atual. */
export function alturas(esq, quais = Object.keys(GRUPOS)) {
  const c = esq.c; if (!esq.am) {
    esq.am = {}; for (const g in GRUPOS) {
      const os = new Set(GRUPOS[g].map((o) => c.ix[o])); const l = [];
      for (const parte of ['pele', 'camisola', 'calcas']) { const p = c.partes[parte]; for (let i = 0; i < p.n; i++) if (os.has(p.ossos[i * 4])) l.push([parte, i]); }
      const passo = Math.max(1, Math.floor(l.length / 260)); esq.am[g] = l.filter((_, i) => i % passo === 0);
    }
  }
  const o = {}, v = new Vector3(); for (const g of quais) { let m = 9; for (const [p, i] of esq.am[g]) m = Math.min(m, esq.ponto(p, i, v).y); o[g] = m; } return o;
}

/** Prepara um exercício: completa os passos, assenta o corpo no chão e faz o lado contrário. */
export function preparar(esq, mov) {
  if (mov.pronto) return mov.pronto;
  const base = mov.base || 'pe'; const faz = (P, ap) => {
    const q = CHEIA(P); if (ap === null) return q;
    for (let i = 0; i < 3; i++) { esq.por(q, base); const h = Math.min(...Object.values(alturas(esq, [].concat(ap)))); q.p = [q.p[0], q.p[1] - h + (mov.alto || 0), q.p[2]]; if (Math.abs(h) < .001) break; }
    return q;
  };
  const ap0 = mov.ap === undefined ? 'costas' : mov.ap; let passos = mov.passos.map((k) => ({ d: k.d, h: k.h || 0, r: k.r || '', t: k.t || '', m: k.m, s: k.s, ap: k.ap === undefined ? ap0 : k.ap, P: junta(mov.ini, k.p || {}) }));
  passos.forEach((k) => { k.P = faz(k.P, k.ap); });
  if (mov.lados === true) passos = passos.concat(passos.map((k) => ({ ...k, P: espelha(k.P), lado: 2, ap: k.ap && [].concat(k.ap).map((a) => a.replace(/[LR]$/, (l) => (l === 'L' ? 'R' : 'L'))) })));
  // a meio do caminho o corpo também tem de tocar no chão: mede e corrige em cinco pontos
  passos.forEach((k, i) => { const a = passos[(i + passos.length - 1) % passos.length]; if (!k.ap || !a.ap || k.d < 1) return;
    k.corr = [0, ...[1, 2, 3, 4, 5].map((j) => { esq.por(mistura(a.P, k.P, j / 6), base); return (mov.alto || 0) - Math.min(...Object.values(alturas(esq, [].concat(k.ap)))); }), 0]; });
  let t = 0; for (const k of passos) { k.t0 = t; t += k.d + k.h; } mov.pronto = { base, passos, dur: t, porLado: mov.lados === true ? t / 2 : t }; return mov.pronto;
}
const macio = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Posição do corpo no segundo «t» do exercício (repete sem fim). */
export function posicaoEm(pr, t) {
  t = ((t % pr.dur) + pr.dur) % pr.dur; const n = pr.passos.length; let i = n - 1; while (i > 0 && pr.passos[i].t0 > t) i--;
  const k = pr.passos[i], a = pr.passos[(i + n - 1) % n], x = k.d ? (t - k.t0) / k.d : 1; if (x >= 1) return { passo: i, k, x: 1, P: k.P };
  const y = k.s ? x : macio(x), P = mistura(a.P, k.P, y); if (k.corr) { const z = y * 6, n0 = Math.floor(z); P.p = [P.p[0], P.p[1] + k.corr[n0] + (k.corr[n0 + 1] - k.corr[n0]) * (z - n0), P.p[2]]; } return { passo: i, k, x, P };
}
