// O terço: os mistérios do dia, como se reza e o guia conta a conta (mistérios e dias segundo o Santuário de Fátima).
import { icon } from './icones.js';
import { esc, ler, guarda, apaga, abreRef, refTxt, toast, hojeK } from './rel-comum.js';
import { tocador } from './rel-play.js';
import { oracao } from './rel-oracoes-txt.js';

export const MISTERIOS = {
  gozosos: { nome: 'Mistérios da Alegria', outro: 'Gozosos', dias: 'segunda-feira e sábado', l: [
    ['A anunciação do Anjo a Nossa Senhora', 'Lc 1,26-38', 'Maria não percebe tudo e, mesmo assim, diz que sim.', 'Pede a graça de confiar.'], ['A visitação de Nossa Senhora a Santa Isabel', 'Lc 1,39-56', 'Com Jesus dentro de si, Maria vai depressa ajudar a prima.', 'Pede olhos para ver quem precisa de ti.'], ['O nascimento de Jesus em Belém', 'Lc 2,1-20', 'Deus chega pequeno, pobre e sem lugar.', 'Pede um coração simples.'], ['A apresentação do Menino Jesus no Templo', 'Lc 2,22-38', 'Simeão esperou a vida inteira e reconhece a luz.', 'Pede paciência para esperar por Deus.'], ['O encontro do Menino Jesus no Templo entre os Doutores', 'Lc 2,41-50', 'Maria e José procuram Jesus três dias, aflitos.', 'Pede para o voltar a encontrar quando te perdes.']] },
  dolorosos: { nome: 'Mistérios da Dor', outro: 'Dolorosos', dias: 'terça-feira e sexta-feira', l: [
    ['A agonia de Jesus no Jardim das Oliveiras', 'Mt 26,36-46', 'Jesus tem medo e reza. Os amigos adormecem.', 'Reza por quem está sozinho esta noite.'], ['A flagelação de Jesus', 'Mt 27,24-26', 'Sofre no corpo a violência dos outros.', 'Reza pelas vítimas de violência.'], ['A coroação de espinhos', 'Mt 27,27-31', 'Fazem troça dele e Ele não responde com ódio.', 'Pede mansidão.'], ['Jesus a caminho do Calvário e o encontro com sua Mãe', 'Lc 23,26-32', 'Leva a cruz, cai e é ajudado.', 'Pede força para o que te custa.'], ['A crucificação e morte de Jesus', 'Jo 19,17-30', 'Dá a vida até ao fim e dá-nos a sua Mãe.', 'Fica uns segundos em silêncio.']] },
  gloriosos: { nome: 'Mistérios da Glória', outro: 'Gloriosos', dias: 'domingo e quarta-feira', l: [
    ['A ressurreição de Jesus', 'Mt 28,1-10', 'O túmulo está vazio. «Não tenhais medo.»', 'Pede uma alegria que dure.'], ['A ascensão de Jesus ao Céu', 'At 1,6-11', 'Jesus volta ao Pai e confia-nos a missão.', 'Pede coragem para falar dele com a vida.'], ['A descida do Espírito Santo sobre Nossa Senhora e os Apóstolos', 'At 1,12-14;2,1-4', 'Gente com medo passa a ter coragem.', 'Pede ao Espírito Santo o que te falta.'], ['A assunção de Nossa Senhora', 'Lc 1,48-49', 'Maria está já junto de Deus, de corpo e alma.', 'Pede para viver com os olhos no Céu.'], ['A coroação de Nossa Senhora como Rainha dos Anjos e dos Santos', 'Ap 12,1-17', 'A mais humilde é a maior.', 'Entrega-lhe a tua família.']] },
  luminosos: { nome: 'Mistérios da Luz', outro: 'Luminosos', dias: 'quinta-feira', l: [
    ['O batismo de Jesus no Rio Jordão', 'Mt 3,13-17', 'O Pai diz: este é o meu Filho amado.', 'Agradece o teu Batismo.'], ['A revelação de Jesus nas Bodas de Caná', 'Jo 2,1-11', 'Maria repara no que falta e diz: fazei o que Ele vos disser.', 'Diz a Maria o que te falta.'], ['O anúncio do Reino de Deus com o convite à conversão', 'Mc 1,14-15', 'O tempo é agora.', 'Escolhe uma coisa pequena para mudar.'], ['A transfiguração do Senhor', 'Lc 9,28-36', 'Por um momento, os amigos veem quem Jesus é.', 'Pede luz para os dias escuros.'], ['A instituição da Eucaristia', 'Lc 22,14-20', 'Jesus fica connosco no pão.', 'Agradece a missa.']] }
};
const DIA = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];
export const misterioDe = (d = new Date()) => DIA[d.getDay()];

const L = (id) => oracao(id).t.replace(/^\* .*\n?/gm, '');
// Em comunidade, quem guia começa cada oração e todos a acabam. É o costume nas paróquias, não uma regra escrita.
const divide = (t, corte) => { const i = t.indexOf(corte); return [['G', t.slice(0, i).trim()], ['R', t.slice(i)]]; };
const PAI = divide(L('pai'), 'O pão nosso'); const AVE = divide(L('ave'), 'Santa Maria'); const GLORIA = divide(L('gloria'), 'Como era');
const CRUZ = [['G', 'Em nome do Pai e do Filho e do Espírito Santo.'], ['R', 'Amen.']];
const SALVE = (() => { const l = L('salve').split('\n'); const v = l.filter((x) => /^[VR] /.test(x)); return [['R', l.filter((x) => !/^[VR] /.test(x)).join('\n')], ...v.map((x) => [x[0] === 'V' ? 'G' : 'R', x.slice(2)])]; })();
const ORD = ['Primeiro', 'Segundo', 'Terceiro', 'Quarto', 'Quinto'];
// Cada passo é uma conta: m é o mistério (0-4; -1 antes, 5 no fim), c a conta (0-9), k o tipo.
function passos(tipo) {
  const M = MISTERIOS[tipo]; const p = []; const mais = (t, linhas, m, k, c) => { const x = { t, linhas, m, k, c, olho: M.l[m]?.[0] || 'Terço' }; if (M.l[m]) x.topo = anel(x); p.push(x); return x; };
  mais('Sinal da Cruz', CRUZ, -1, 'ini'); mais('Abertura', [['G', 'Deus, vinde em nosso auxílio.'], ['R', 'Senhor, socorrei-nos e salvai-nos.'], ...GLORIA], -1, 'ini');
  M.l.forEach((mi, m) => {
    const a = mais(mi[0], [['G', `${ORD[m]} mistério: ${mi[0]}.`], ['N', mi[2]], ['N', mi[3]], ['S', 4]], m, 'mist');
    a.olho = M.nome; a.topo = ''; a.pe = `<button type="button" class="btn ghost small" data-ref="${mi[1]}">${icon('livro')}${esc(refTxt(mi[1]))}</button>`;
    mais('Pai Nosso', PAI, m, 'pai');
    for (let c = 0; c < 10; c++) mais(`Ave Maria ${c + 1} de 10`, AVE, m, 'ave', c);
    mais('Glória', GLORIA, m, 'glo');
    mais('Jaculatórias', [['G', 'Ó Maria concebida sem pecado,'], ['R', 'rogai por nós que recorremos a vós.'], ['R', L('jaculatoria')]], m, 'glo');
  });
  for (let c = 0; c < 3; c++) mais(`Ave Maria ${c + 1} de 3`, AVE, 5, 'fim');
  mais('Salve Rainha', SALVE, 5, 'fim'); mais('Sinal da Cruz', CRUZ, 5, 'fim');
  return p;
}

function anel(p) {
  const N = 10; const feitas = p.k === 'ave' ? p.c + 1 : p.k === 'glo' ? 10 : 0;
  const contas = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI - Math.PI / 2 + Math.PI / N; return `<circle cx="${(100 + 82 * Math.cos(a)).toFixed(1)}" cy="${(100 + 82 * Math.sin(a)).toFixed(1)}" r="${i === feitas - 1 && p.k === 'ave' ? 11 : 8}" class="${i < feitas ? 'on' : ''}${i === feitas - 1 && p.k === 'ave' ? ' agora' : ''}"/>`; }).join('');
  return `<svg class="tc-anel" viewBox="0 0 200 200" aria-hidden="true"><circle class="fio" cx="100" cy="100" r="82"/>${contas}<path class="cz" d="M100 72v56 M82 90h36"/></svg>`;
}

export function rezaTerco(tipo, de = 0, aoFechar, toca = true) {
  return tocador({ nome: 'Terço guiado', partes: MISTERIOS[tipo].l.map((x) => x[0]), passos: passos(tipo), de, toca, aoFechar,
    aoMudar: (i) => guarda('terco-meio', { tipo, i, dia: hojeK() }),
    aoTerminar: async () => { const f = await ler('tercos', []); f.push({ d: hojeK(), t: tipo }); await guarda('tercos', f.slice(-800)); await apaga('terco-meio'); toast('Terço rezado.'); } });
}

const COMO = [['Sinal da Cruz e abertura', 'Benze-te, pede a ajuda de Deus e reza um Glória.'], ['Anuncia o mistério', 'Diz qual é e fica uns segundos a imaginar a cena.'], ['Um Pai Nosso', 'Na conta grande, sozinha. Em grupo, quem guia reza até «assim na terra como no Céu» e todos continuam.'], ['Dez Ave Marias', 'Uma em cada conta. Quem guia reza a primeira metade e todos respondem «Santa Maria». A cabeça pode ficar no mistério enquanto a boca reza.'], ['Glória e jaculatórias', 'Acaba o mistério e passa ao seguinte. São cinco.'], ['No fim', 'Três Ave Marias, a Salve Rainha e o Sinal da Cruz.']];
export async function tabTerco(el, { on, arg }) {
  let sel = misterioDe(); let meio = null; let feitos = [];
  const carrega = async () => { [meio, feitos] = await Promise.all([ler('terco-meio', null), ler('tercos', [])]); if (meio && meio.dia !== hojeK()) meio = null; };
  await carrega();
  const pinta = () => {
    const M = MISTERIOS[sel]; const hoje = sel === misterioDe(); const mes = hojeK().slice(0, 7); const n = feitos.filter((f) => f.d.startsWith(mes)).length;
    el.innerHTML = `<section class="card rl-heroi"><div><p class="rl-olho">${hoje ? 'Hoje rezam-se' : 'Rezam-se a ' + M.dias}</p><h2>${M.nome}</h2><p class="rl-corpo">Também se chamam ${M.outro}. Carrega uma vez e o terço anda sozinho até ao fim, com pausa quando quiseres.</p>
        <div class="rl-acoes">${meio && meio.i > 0 ? `<button class="btn" type="button" data-c>${icon('play')}Continuar onde fiquei</button><button class="btn ghost" type="button" data-i>Do princípio</button>` : `<button class="btn" type="button" data-i>${icon('play')}Rezar agora</button>`}</div></div>
        <div class="rl-num"><b>${n}</b><span>${n === 1 ? 'terço este mês' : 'terços este mês'}</span></div></section>
      <div class="seg rl-seg2" role="radiogroup" aria-label="Mistérios">${Object.entries(MISTERIOS).map(([k, v]) => `<button type="button" role="radio" data-s="${k}" aria-checked="${k === sel}">${v.outro}</button>`).join('')}</div>
      <div class="rl-lista card">${M.l.map((x, i) => `<button type="button" class="rl-fila" data-ref="${x[1]}"><i>${i + 1}</i><span><b>${esc(x[0])}</b><small>${esc(x[2])}</small></span><em>${esc(refTxt(x[1]))}</em></button>`).join('')}</div>
      <section class="rl-sec"><h2 class="rl-h">Como se reza</h2><ol class="card rl-lista rl-como">${COMO.map((c, i) => `<li class="rl-fila"><i>${i + 1}</i><span><b>${c[0]}</b><small>${c[1]}</small></span></li>`).join('')}</ol></section>`;
  };
  pinta();
  const fim = async () => { await carrega(); if (el.isConnected) pinta(); };
  on(el, 'click', (e) => {
    const s = e.target.closest('[data-s]'); if (s) { sel = s.dataset.s; pinta(); return; }
    const r = e.target.closest('[data-ref]'); if (r) { abreRef(r.dataset.ref); return; }
    if (e.target.closest('[data-c]')) rezaTerco(meio.tipo, meio.i, fim); else if (e.target.closest('[data-i]')) rezaTerco(sel, 0, fim);
  });
  if (arg[0] === 'rezar') { history.replaceState(null, '', '#/religiao/terco'); rezaTerco(sel, 0, fim, false); }
}
