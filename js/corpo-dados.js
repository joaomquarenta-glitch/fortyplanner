import { db } from './db.js';

// As operações e os limites do corpo. Ficam na loja da Saúde (cifradas e atrás do código):
//   corpo:op:<id>   { type: 'corpo', zona, titulo, data, problema, feito, material, montagem, niveis, estado, em }
//   corpo:limites   { type: 'corpo', pesoMax, exercicio, quem, data, evitar, outro: { quem, diz }, autorizado, autorizadoPor, autorizadoEm }
//   corpo:leitura:<id do relatório> { marca, erro, r } o que se leu em cada relatório (js/corpo-ler.js)   corpo:acertos { lado, fora } o que a pessoa corrigiu
// O Pilates também lê estas chaves. «autorizado» só passa a true quando a pessoa marca que quem operou disse que sim.
export const MONTAGENS = [['nada', 'Nada', ''], ['caixa', 'Cilindro (caixa) entre as vértebras', 'Cilindro entre as vértebras'], ['placa', 'Cilindro e placa com parafusos, à frente', 'Cilindro entre as vértebras, placa (barra) e parafusos'], ['parafusos', 'Barras e parafusos, atrás', 'Barras e parafusos'], ['outro', 'Outro material', '']];
export const EXERCICIO = [['nao', 'Nenhum exercício'], ['so-caminhar', 'Só caminhar'], ['com-limites', 'Algum, com limites'], ['sim', 'Sem restrições']];
export const EVITAR = [['dobrar', 'Dobrar as costas'], ['esticar', 'Esticar para trás'], ['rodar', 'Rodar o tronco'], ['pescoco', 'Forçar o pescoço'], ['bracoCima', 'Braços acima da cabeça'], ['punhos', 'Apoiar os punhos'], ['ombros', 'Forçar os ombros'], ['esforco', 'Esforços'], ['joelhos', 'Dobrar os joelhos'], ['anca', 'Forçar a anca'], ['barriga', 'Forçar a barriga']];
export const PROBLEMAS = ['Hérnia discal', 'Nervo apertado', 'Medula apertada', 'Desgaste do disco', 'Fratura', 'Rotura'];
export const ESTADOS = ['Sem dor', 'Dor às vezes', 'Dor todos os dias', 'Formigueiro ou dormência', 'Menos força', 'Mexe menos'];

const txt = (v, n = 600) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, n);
const diaOk = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v)) ? v : '');
const um = (v, l) => (l.some(([k]) => k === v) ? v : '');
export const peso = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return v !== '' && v != null && n > 0 && n <= 200 ? Math.round(n * 10) / 10 : null; };
/** Deixa passar só o que é esperado: também serve para o que vem num endereço. */
export function limpaOp(o, zonas) {
  if (!o || !zonas[o.zona]) return null; const m = um(o.montagem, MONTAGENS) || 'nada';
  return { type: 'corpo', zona: o.zona, titulo: txt(o.titulo, 120), data: diaOk(o.data), problema: txt(o.problema), feito: txt(o.feito), material: txt(o.material, 200), montagem: m, niveis: (Array.isArray(o.niveis) ? o.niveis : []).filter((n) => /^[CLT]\d-[CLST]\d$/.test(n)).slice(0, 6), estado: txt(o.estado) };
}
export function limpaLimites(l = {}) {
  return { type: 'corpo', pesoMax: peso(l.pesoMax), exercicio: um(l.exercicio, EXERCICIO) || null, quem: txt(l.quem, 80), data: diaOk(l.data), evitar: (Array.isArray(l.evitar) ? l.evitar : []).filter((x) => EVITAR.some(([k]) => k === x)), outro: { quem: txt(l.outro?.quem, 80), diz: txt(l.outro?.diz, 400) }, autorizado: l.autorizado === true, autorizadoPor: txt(l.autorizadoPor, 80), autorizadoEm: diaOk(l.autorizadoEm) };
}
/** O endereço «#/saude/corpo?…» traz a ficha em base64url. Nada se guarda sem a pessoa confirmar. */
export function lePedido(s, zonas) {
  try { const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); return { op: limpaOp(j.op, zonas), limites: j.limites ? limpaLimites({ ...j.limites, autorizado: false }) : null }; } catch (e) { return null; }
}

export async function leCorpo() {
  const m = new Map(await db.all('saude')), de = (p) => [...m].filter(([k]) => String(k).startsWith(p));
  return { ops: de('corpo:op:').map(([k, v]) => ({ ...v, k })).sort((a, b) => (b.data || '').localeCompare(a.data || '')), limites: m.get('corpo:limites') || null, ia: m.get('corpo:ia')?.v === 2, conversas: Object.fromEntries(de('corpo:conversa:').map(([k, v]) => [k.slice(15), v.msgs || []])), perfil: m.get('gold:perfil') || null, docs: [...m.values()].filter((v) => v?.type === 'doc').sort((a, b) => (b.date || '').localeCompare(a.date || '')), lidos: Object.fromEntries(de('corpo:leitura:').map(([k, v]) => [k.slice(14), v])), acertos: m.get('corpo:acertos') || {} };
}
const ZONA_DE = [[/cervic|pescoco/, 'cervical'], [/lomb|fundo das costas/, 'lombar'], [/dorsal|toracic/, 'dorsal'], [/cardi|coracao/, 'peito'], [/barriga|hernia (inguinal|umbilical)|apendic|vesicula|abdom/, 'barriga']], PARES = [[/ombro/, 'ombro'], [/joelho|menisc/, 'joelho'], [/anca|quadril/, 'anca'], [/cotovelo/, 'cotovelo'], [/punho|\bmao\b|carpic/, 'mao'], [/tornozelo|calcanhar|\bpe\b|halux/, 'pe']];
export function zonaDe(t) {
  const s = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), z = ZONA_DE.find(([r]) => r.test(s)); if (z) return z[1];
  const p = PARES.find(([r]) => r.test(s)); return p ? p[1] + (/esquerd/.test(s) ? '-e' : /direit/.test(s) ? '-d' : '') : '';
}
/** As zonas do Goal 80 que ainda não estão no corpo. */
export function propostas(D) {
  const tem = new Set([...D.todas.map((o) => o.zona), ...D.R.achados.flatMap((a) => a.zonas)]);
  return [...new Set((D.perfil?.zonas || []).map(zonaDe))].filter((z) => z && !tem.has(z) && ![...tem].some((t) => t.startsWith(z + '-'))).map((z) => ({ zona: z }));
}
export const novoId = () => 'corpo:op:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
