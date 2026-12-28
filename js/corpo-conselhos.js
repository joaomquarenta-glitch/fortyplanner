// Saúde > Corpo · o que posso, com que devo ter cuidado e o que não posso. Regras fixas, sem IA. A ordem de quem manda:
// 1.º o limite que o médico deu e está na ficha, 2.º o que está escrito nos relatórios, 3.º o que as fontes dizem.
// Uma regra geral nunca autoriza nada que um médico tenha proibido.
import { EVITAR } from './corpo-dados.js';
import { FONTES as PF } from './pilates-dados.js';

export const FONTES_C = { ossos: PF.ossos, neutra: PF.neutra };
const kg = (n) => String(n).replace('.', ',');
const HA = (d, hoje) => { const a = Math.floor((Date.parse(hoje) - Date.parse(d.length === 4 ? d + '-07-01' : d.length === 7 ? d + '-15' : d)) / 31557600000); return a; };
export const velho = (d, hoje) => (d && HA(d, hoje) >= 3 ? HA(d, hoje) : 0);

// Por cada coisa encontrada: [coluna, texto, fonte]. Só o que as fontes desta secção já dizem, ou prudência simples.
const REGRA = {
  fusaoC: [['nao', 'Correr, saltar e desportos de contacto, até quem te operou dizer que sim.', 'devon'], ['nao', 'Cargas acima da cabeça.', 'devon'], ['cuidado', 'Muito tempo a olhar para baixo. Sobe o ecrã e o telemóvel, e faz pausas curtas.', 'devon']],
  fusaoL: [['nao', 'Dobrar e rodar as costas com peso nas mãos.', 'neutra'], ['nao', 'Correr, saltar e desportos de contacto, até quem te operou dizer que sim.', 'fusao'], ['cuidado', 'Apanhar coisas do chão: dobra os joelhos, chega a carga ao corpo e vira-te com os pés.', 'fusao']],
  coluna: [['cuidado', 'Dobrar, rodar ou arquear a zona operada. Movimentos pequenos, até o médico dizer mais.', 'fusao']],
  medula: [['nao', 'Começar qualquer exercício novo sem o neurocirurgião ver este relatório.', 'medula'], ['cuidado', 'Está atento a mãos desajeitadas, pernas a falhar ou falta de equilíbrio. Se for novo ou piorar, vai às urgências.', 'medula']],
  hernia: [['cuidado', 'Dobrar e rodar com peso. Se a dor descer pelo braço ou pela perna, para.', '']],
  raiz: [['cuidado', 'Está atento a formigueiro ou falta de força no braço ou na perna. Se for novo ou piorar, fala com o médico sem esperar.', 'medula']],
  estenose: [['cuidado', 'Arquear o pescoço ou as costas para trás, que costuma apertar mais.', '']],
  listese: [['cuidado', 'Arquear e rodar as costas.', '']],
  ossos: [['cuidado', 'Dobrar e rodar as costas com força. Atenção também às quedas.', 'ossos']],
  desgaste: [['cuidado', 'Muito tempo na mesma posição. O desgaste é comum com a idade, e mudar de posição costuma aliviar a rigidez.', '']],
  ombro: [['cuidado', 'Braços acima da cabeça e peso apoiado no ombro.', '']], joelho: [['cuidado', 'Ajoelhar, agachar a fundo e descer escadas com peso.', '']], anca: [['cuidado', 'Movimentos largos da anca e ficar muito tempo sentado em bancos baixos.', '']], punho: [['cuidado', 'Apoiar o peso do corpo nas mãos e repetir muito o mesmo gesto.', '']], pe: [['cuidado', 'Andar descalço em chão duro e ficar muito tempo em pé.', '']],
  coracao: [['cuidado', 'Esforços em que prendes a respiração. Pergunta ao médico que esforço podes fazer.', '']], barriga: [['cuidado', 'Pegar em pesos e fazer força com a barriga.', '']], protese: [['cuidado', 'Movimentos muito largos na articulação com prótese. Os que são proibidos dependem da operação.', '']]
};
const tituloObra = { fusao: 'Fixação de vértebras', disco: 'Operação à coluna' };
/**
 * R: o que juntaTudo devolve. ops: as operações da ficha. L: os limites.
 * → { sim: [], cuidado: [], nao: [] }, cada linha { t, quem, f, de: [{doc,titulo,data,frase}], prop }
 */
export function conselhos({ R, ops = [], L = null, hoje }) {
  const out = { sim: [], cuidado: [], nao: [] }, ja = new Set();
  const poe = (c, t, x = {}) => { const k = c + t; if (ja.has(k)) { const a = out[c].find((y) => y.t === t); if (x.de) a.de = [...(a.de || []), ...x.de].slice(0, 2); return; } ja.add(k); out[c].push({ t, ...x }); };
  const quem = L?.quem || 'O teu médico', ex = L?.exercicio, parado = ex === 'nao' || ex === 'so-caminhar';
  // 1. A ficha
  if (L?.pesoMax) { poe('nao', `Pegar em mais de ${kg(L.pesoMax)} kg.`, { quem }); poe('sim', `Pegar até ${kg(L.pesoMax)} kg, junto ao corpo.`, { quem }); }
  if (ex === 'nao') poe('nao', 'Começar exercício físico, mesmo leve, sem voltares a falar com quem te operou.', { quem });
  if (ex === 'so-caminhar') { poe('nao', 'Outro exercício além de caminhar.', { quem }); poe('sim', 'Caminhar, ao teu ritmo.', { quem }); }
  if (ex === 'com-limites') poe('cuidado', 'O exercício que o médico te autorizou, dentro dos limites que ele deu.', { quem });
  if (ex === 'sim') poe('sim', 'Exercício, porque o médico disse que não tens restrições.', { quem });
  for (const [k, t] of EVITAR) if (L?.evitar?.includes(k)) poe('nao', t + '.', { quem });
  const dias = (x, y) => (Date.parse(y) - Date.parse(x)) / 864e5, logo = (d) => d.data && dias(d.data, hoje) > 120 && R.obras.some((o) => o.quando?.length === 10 && dias(o.quando, d.data) >= 0 && dias(o.quando, d.data) < 60);
  // 2. Os relatórios, tal e qual. Um «pode» que choque com a ficha não passa para o lado do sim.
  for (const d of R.disse) { const a = velho(d.data, hoje); poe(d.tipo === 'sim' && parado ? 'cuidado' : d.tipo, `«${d.frase}»`, { cita: true, k: d.k, de: [d], nota: d.tipo !== 'nao' && parado ? 'Está escrito que sim, mas o limite de quem te operou é mais apertado. Confirma antes.' : logo(d) ? 'Foi escrito logo a seguir à operação. Pergunta se ainda vale.' : a ? `Foi escrito há ${a} anos. Confirma se ainda vale.` : '' }); }
  // 3. O que se encontrou
  const tem = new Map(), junta = (id, de) => tem.set(id, [...(tem.get(id) || []), ...(de || [])]);
  for (const o of [...ops.map((o) => ({ ...o, zonas: [o.zona], id: ['caixa', 'placa', 'parafusos'].includes(o.montagem) ? 'fusao' : 'disco', de: [] })), ...R.obras]) { const z = o.zonas[0]; if (o.id === 'protese') junta('protese', o.de); if (!['cervical', 'dorsal', 'lombar'].includes(z) || !['fusao', 'disco', 'geral'].includes(o.id)) continue; junta(o.id === 'fusao' ? (z === 'cervical' ? 'fusaoC' : 'fusaoL') : 'coluna', o.de); }
  for (const a of R.achados) if (!a.antes && REGRA[a.id]) junta(a.id, a.de);
  for (const id of Object.keys(REGRA)) if (tem.has(id)) for (const [c, t, f] of REGRA[id]) poe(c, t, { f: f ? [f] : [], de: tem.get(id).slice(0, 1), geral: true });
  // 4. O que quase sempre se pode
  const col = tem.has('fusaoC') || tem.has('fusaoL') || tem.has('coluna'), medula = tem.has('medula');
  poe('sim', 'Mudar de posição muitas vezes e fazer pausas curtas.', { geral: true });
  if (ex === 'nao') poe('cuidado', 'Caminhar. ' + (tem.has('fusaoC') ? 'Um hospital inglês diz que é a melhor atividade depois desta operação, mas o teu cirurgião proibiu-te o exercício.' : 'Costuma ser o primeiro passo, mas proibiram-te o exercício.') + ' Pergunta-lhe se caminhar conta.', { f: tem.has('fusaoC') ? ['rjah'] : [], geral: true });
  else if (!ex) poe(medula || col ? 'cuidado' : 'sim', medula || col ? 'Caminhar, ao teu ritmo. Confirma com quem te operou o resto do exercício.' : 'Mexer-te todos os dias. A OMS recomenda movimento também a quem tem doenças crónicas ou limitações.', { f: [col && !medula ? (tem.has('fusaoC') ? 'rjah' : 'fusao') : 'oms'], geral: true });
  poe('sim', 'Se tiveres dor até 3 em 10, continuar o que já te foi autorizado. De 4 a 6, faz menos. A partir de 7, para e fala com o médico.', { f: ['dor'], geral: true });
  return out;
}
/** Em texto, para copiar ou para os especialistas virtuais. */
export function conselhosTexto(c) { const l = (t, xs) => (xs.length ? `${t}\n${xs.map((x) => `- ${x.t}${x.quem ? ` (${x.quem})` : x.cita ? ` (${x.de[0].titulo}${x.de[0].data ? ', ' + x.de[0].data : ''})` : ''}`).join('\n')}` : ''); return [l('NÃO POSSO', c.nao), l('COM CUIDADO', c.cuidado), l('POSSO', c.sim)].filter(Boolean).join('\n\n'); }
export const resumoObra = (o) => tituloObra[o.id] || o.nome;
