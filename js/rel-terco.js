// O terço: os mistérios do dia, como se reza e o guia conta a conta (mistérios e dias segundo o Santuário de Fátima).
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { esc, ler, guarda, apaga, abreRef, refTxt, fala, cala, semVoz, toast, hojeK, vozPT } from './rel-comum.js';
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
const CONCEBIDA = 'Ó Maria concebida sem pecado, rogai por nós que recorremos a vós.';
// Cada passo é uma conta: { t: título, x: texto, m: mistério (0-4), c: conta (0-9), k: tipo }
function passos(tipo) {
  const p = [{ t: 'Sinal da Cruz', x: 'Em nome do Pai e do Filho e do Espírito Santo. Amen.', k: 'ini' }, { t: 'Abertura', x: 'V Deus, vinde em nosso auxílio.\nR Senhor, socorrei-nos e salvai-nos.\n' + L('gloria'), k: 'ini' }];
  MISTERIOS[tipo].l.forEach((mi, m) => {
    p.push({ t: `${m + 1}.º mistério`, m, k: 'mist', mi });
    p.push({ t: 'Pai Nosso', x: L('pai'), m, k: 'pai' });
    for (let c = 0; c < 10; c++) p.push({ t: `Ave Maria ${c + 1} de 10`, x: L('ave'), m, c, k: 'ave' });
    p.push({ t: 'Glória', x: L('gloria'), m, k: 'glo' });
    p.push({ t: 'Jaculatórias', x: CONCEBIDA + '\n' + L('jaculatoria'), m, k: 'glo' });
  });
  for (let c = 0; c < 3; c++) p.push({ t: `Ave Maria ${c + 1} de 3`, x: L('ave'), k: 'fim' });
  p.push({ t: 'Salve Rainha', x: L('salve'), k: 'fim' }, { t: 'Sinal da Cruz', x: 'Em nome do Pai e do Filho e do Espírito Santo. Amen.', k: 'fim' });
  return p;
}
const linhasHtml = (x) => x.split('\n').map((l) => { const t = /^[VR] /.test(l) ? l[0] : ''; return `<p class="rl-l${t === 'R' ? ' resp' : ''}">${t ? `<b class="rl-vr">${t}.</b>` : ''}<span>${esc(t ? l.slice(2) : l)}</span></p>`; }).join('');

function anel(p) {
  const N = 10; const feitas = p.k === 'ave' ? p.c + 1 : p.k === 'glo' ? 10 : 0;
  const contas = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI - Math.PI / 2 + Math.PI / N; return `<circle cx="${(100 + 82 * Math.cos(a)).toFixed(1)}" cy="${(100 + 82 * Math.sin(a)).toFixed(1)}" r="${i === feitas - 1 && p.k === 'ave' ? 11 : 8}" class="${i < feitas ? 'on' : ''}${i === feitas - 1 && p.k === 'ave' ? ' agora' : ''}"/>`; }).join('');
  return `<svg class="tc-anel" viewBox="0 0 200 200" aria-hidden="true"><circle class="fio" cx="100" cy="100" r="82"/>${contas}<path class="cz" d="M100 72v56 M82 90h36"/></svg>`;
}

export async function rezaTerco(tipo, de = 0, aoFim) {
  const P = passos(tipo); let i = Math.min(de, P.length - 1); let voz = false; let lock = null; let fechado = false;
  const d = document.createElement('dialog'); d.className = 'tc'; d.setAttribute('aria-label', 'Terço guiado');
  d.innerHTML = `<header class="tc-topo"><button type="button" class="tc-b" data-t="sai" aria-label="Sair e continuar mais tarde">${icon('fechar')}</button><div class="tc-mist" role="group" aria-label="Mistérios">${[0, 1, 2, 3, 4].map((m) => `<button type="button" data-m="${m}" aria-label="Ir para o ${m + 1}.º mistério"><i></i></button>`).join('')}</div><button type="button" class="tc-b" data-t="voz" aria-pressed="false" aria-label="Rezar com voz">${icon('som')}</button></header>
    <div class="tc-meio"></div><footer class="tc-pe"><button type="button" class="btn ghost" data-t="ant">Anterior</button><button type="button" class="btn" data-t="seg">Seguinte</button></footer>`;
  document.body.appendChild(d); d.showModal();
  const meio = d.querySelector('.tc-meio');
  const pede = async () => { try { lock = await navigator.wakeLock?.request('screen'); if (fechado) lock?.release(); } catch (e) { /* sem isto o ecrã pode apagar-se */ } };
  pede(); const vis = () => { if (!document.hidden && !fechado) pede(); }; document.addEventListener('visibilitychange', vis);
  const pinta = () => {
    const p = P[i];
    d.querySelectorAll('[data-m]').forEach((b) => { const m = +b.dataset.m; const f = p.k === 'fim' || (p.m ?? -1) > m; b.className = f ? 'on' : p.m === m ? 'agora' : ''; });
    meio.innerHTML = p.k === 'mist' ? `<div class="tc-cx"><p class="rl-olho">${esc(p.t)}, ${esc(MISTERIOS[tipo].nome)}</p><h2>${esc(p.mi[0])}</h2><p class="rl-corpo">${esc(p.mi[2])}</p><p class="rl-perg">${esc(p.mi[3])}</p><button type="button" class="btn ghost small" data-ref="${p.mi[1]}">${icon('livro')}${esc(refTxt(p.mi[1]))}</button></div>`
      : `<div class="tc-cx">${p.m !== undefined ? anel(p) : ''}<p class="rl-olho">${p.m !== undefined ? esc(MISTERIOS[tipo].l[p.m][0]) : 'Terço'}</p><h2>${esc(p.t)}</h2><div class="rl-oracao">${linhasHtml(p.x)}</div></div>`;
    meio.scrollTop = 0; d.querySelector('[data-t=ant]').disabled = i === 0; d.querySelector('[data-t=seg]').textContent = i === P.length - 1 ? 'Terminar' : 'Seguinte';
    guarda('terco-meio', { tipo, i, dia: hojeK() });
    if (voz) diz();
  };
  const diz = () => { const p = P[i]; const f = p.k === 'mist' ? [p.t, p.mi[0], p.mi[2], p.mi[3]] : p.x.split('\n').map((l) => l.replace(/^[VR] /, '')); fala(f, { rate: 0.86, fim: () => { if (voz && !fechado) vai(1); } }); };
  const vai = async (s) => {
    if (acabou) return; cala(); const n = i + s; if (n < 0) return;
    if (n >= P.length) { acabou = true; const f = await ler('tercos', []); f.push({ d: hojeK(), t: tipo }); await guarda('tercos', f.slice(-800)); await apaga('terco-meio'); vibra('feito'); d.close(); toast('Terço rezado.'); return; }
    i = n; vibra(P[i].k === 'mist' ? 'feito' : 'leve'); pinta();
  };
  let acabou = false;
  d.addEventListener('click', (e) => {
    const r = e.target.closest('[data-ref]'); if (r) { cala(); if (voz) d.querySelector('[data-t=voz]').click(); abreRef(r.dataset.ref); return; }
    const m = e.target.closest('[data-m]'); if (m) { i = P.findIndex((p) => p.k === 'mist' && p.m === +m.dataset.m); cala(); pinta(); return; }
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t === 'sai') d.close(); else if (t === 'ant') vai(-1); else if (t === 'seg') vai(1);
    else if (t === 'voz') { if (!voz && !vozPT()) { semVoz(); return; } voz = !voz; e.target.closest('[data-t]').setAttribute('aria-pressed', voz); if (voz) diz(); else cala(); }
    else if (!t && e.target.closest('.tc-meio') && !getSelection().toString()) vai(1);
  });
  d.addEventListener('keydown', (e) => { if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return; if (['ArrowRight', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); vai(1); } if (e.key === 'ArrowLeft') vai(-1); });
  d.addEventListener('close', () => { fechado = true; cala(); lock?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', vis); d.remove(); if (aoFim) aoFim(acabou); });
  pinta();
}

const COMO = [['Sinal da Cruz e abertura', 'Benze-te, pede a ajuda de Deus e reza um Glória.'], ['Anuncia o mistério', 'Diz qual é e fica uns segundos a imaginar a cena.'], ['Um Pai Nosso', 'Na conta grande, sozinha.'], ['Dez Ave Marias', 'Uma em cada conta. A cabeça pode ficar no mistério enquanto a boca reza.'], ['Glória e jaculatórias', 'Acaba o mistério e passa ao seguinte. São cinco.'], ['No fim', 'Três Ave Marias, a Salve Rainha e o Sinal da Cruz.']];
export async function tabTerco(el, { on, arg }) {
  let sel = misterioDe(); let meio = null; let feitos = [];
  const carrega = async () => { [meio, feitos] = await Promise.all([ler('terco-meio', null), ler('tercos', [])]); if (meio && meio.dia !== hojeK()) meio = null; };
  await carrega();
  const pinta = () => {
    const M = MISTERIOS[sel]; const hoje = sel === misterioDe(); const mes = hojeK().slice(0, 7); const n = feitos.filter((f) => f.d.startsWith(mes)).length;
    el.innerHTML = `<section class="card rl-heroi"><div><p class="rl-olho">${hoje ? 'Hoje rezam-se' : 'Rezam-se a ' + M.dias}</p><h2>${M.nome}</h2><p class="rl-corpo">Também se chamam ${M.outro}. O guia leva cerca de vinte minutos e não deixa o ecrã apagar-se.</p>
        <div class="rl-acoes">${meio && meio.i > 0 ? '<button class="btn" type="button" data-c>Continuar onde fiquei</button><button class="btn ghost" type="button" data-i>Do princípio</button>' : '<button class="btn" type="button" data-i>Rezar agora</button>'}</div></div>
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
  if (arg[0] === 'rezar') { history.replaceState(null, '', '#/religiao/terco'); rezaTerco(sel, 0, fim); }
}
