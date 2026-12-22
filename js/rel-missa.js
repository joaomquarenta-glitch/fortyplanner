// Aprender a missa: passo a passo, com o que respondes, a posição do corpo e o porquê. As explicações são próprias.
// O Missal Romano é da Conferência Episcopal Portuguesa: aqui ficam só as respostas curtas do povo; o Glória e o Credo
// completos vêm da conta de quem usa a app (tabela privada) e o texto oficial abre por ligação.
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { esc, ler, guarda } from './rel-comum.js';
import { falas, tocador } from './rel-play.js';
import { oracao, linhas } from './rel-oracoes-txt.js';

const OFICIAL = 'https://www.liturgia.pt/ordinario/ordinario.pdf';
const CRED = '* Podes dizer o Credo dos Apóstolos quando a comunidade o usa.\n' + oracao('credo').t;
// [parte, título, posição, o que acontece, [[quem, texto]], porquê]. Quem: V sacerdote, L leitor, R todos, * indicação.
export const PASSOS = [
['Ritos iniciais', 'Entrada', 'de pé', 'O sacerdote entra enquanto se canta. Beija o altar, que representa Cristo.', [], 'Chega uns minutos antes e senta-te em silêncio. Já és parte da celebração.'],
['Ritos iniciais', 'Sinal da Cruz e saudação', 'de pé', 'O sacerdote faz o Sinal da Cruz e saúda todos.', [['V', 'Em nome do Pai, e do Filho e do Espírito Santo.'], ['R', 'Amen.'], ['V', 'O Senhor esteja convosco.'], ['R', 'Ele está no meio de nós.'], ['*', 'Noutra forma de saudação, a resposta é:'], ['R', 'Bendito seja Deus, que nos reuniu no amor de Cristo.']], 'Não estamos ali por nós. É Deus que nos junta.'],
['Ritos iniciais', 'Ato penitencial', 'de pé', 'Há um momento de silêncio para pensar no que correu mal. Depois reza-se a confissão geral ou outra fórmula.', [...linhas(oracao('confesso')).map(([t, l]) => [t || 'R', l]), ['*', 'Outra forma que podes ouvir:'], ['V', 'Tende compaixão de nós, Senhor.'], ['R', 'Porque somos pecadores.'], ['V', 'Manifestai, Senhor, a vossa misericórdia.'], ['R', 'E dai-nos a vossa salvação.']], 'Começamos pela verdade: precisamos de perdão. Os pecados graves pedem a confissão.'],
['Ritos iniciais', 'Senhor, tende piedade', 'de pé', 'Um pedido antigo, também chamado Kyrie. Repetes o que ouves.', [['V', 'Senhor, tende piedade de nós.'], ['R', 'Senhor, tende piedade de nós.'], ['V', 'Cristo, tende piedade de nós.'], ['R', 'Cristo, tende piedade de nós.'], ['V', 'Senhor, tende piedade de nós.'], ['R', 'Senhor, tende piedade de nós.']], 'É um pedido e também um louvor a Cristo.'],
['Ritos iniciais', 'Glória', 'de pé', 'Hino de louvor, cantado ou rezado aos domingos e nas festas. Não se diz no Advento nem na Quaresma.', [['PRIV', 'gloria', 'Glória a Deus nas alturas']], 'Começa com o canto dos anjos na noite de Natal.'],
['Ritos iniciais', 'Oração coleta', 'de pé', 'O sacerdote diz «Oremos», faz silêncio e reza em nome de todos.', [['R', 'Amen.']], 'Aproveita o silêncio para juntar o teu pedido ao dos outros.'],
['Liturgia da Palavra', 'Primeira leitura e salmo', 'sentado', 'Quase sempre do Antigo Testamento. Depois canta-se um salmo e repete-se o refrão.', [['L', 'Palavra do Senhor.'], ['R', 'Graças a Deus.']], 'É Deus que fala ao seu povo. As leituras de hoje estão no separador Hoje.'],
['Liturgia da Palavra', 'Segunda leitura', 'sentado', 'Aos domingos e festas grandes, uma carta dos Apóstolos.', [['L', 'Palavra do Senhor.'], ['R', 'Graças a Deus.']], 'Mostra como viviam as primeiras comunidades.'],
['Liturgia da Palavra', 'Evangelho', 'de pé', 'Canta-se o Aleluia (na Quaresma, outra aclamação). Fazem-se três cruzes pequenas: na testa, na boca e no peito.', [['V', 'O Senhor esteja convosco.'], ['R', 'Ele está no meio de nós.'], ['V', 'Evangelho de Nosso Senhor Jesus Cristo segundo…'], ['R', 'Glória a Vós, Senhor.'], ['*', 'No fim:'], ['V', 'Palavra da salvação.'], ['R', 'Glória a Vós, Senhor.']], 'Ficamos de pé porque é o próprio Jesus que fala. As cruzes pedem que a Palavra esteja no pensamento, na boca e no coração.'],
['Liturgia da Palavra', 'Homilia', 'sentado', 'O sacerdote explica as leituras.', [], 'Leva contigo só uma frase.'],
['Liturgia da Palavra', 'Credo', 'de pé', 'Aos domingos e nas festas grandes dizemos juntos em que acreditamos. Faz-se uma inclinação nas palavras sobre Jesus se ter feito homem.', [['PRIV', 'credo', 'Creio em um só Deus'], ['MAIS', 'Credo dos Apóstolos', CRED]], 'É a mesma fé há muitos séculos.'],
['Liturgia da Palavra', 'Oração dos fiéis', 'de pé', 'Pede-se pela Igreja, pelo mundo, por quem sofre e pela comunidade. A resposta é dita no momento.', [['*', 'Repete a resposta que o leitor indicar.']], 'Junta em silêncio os nomes que trazes contigo.'],
['Liturgia eucarística', 'Preparação dos dons', 'sentado', 'Levam-se ao altar o pão e o vinho. Faz-se o ofertório.', [['R', 'Bendito seja Deus para sempre.']], 'Põe também no altar a tua semana.'],
['Liturgia eucarística', 'Orai, irmãos', 'de pé', 'O sacerdote pede que rezemos com ele e todos se levantam.', [['V', 'Orai, irmãos, para que o meu e vosso sacrifício seja aceite por Deus Pai todo-poderoso.'], ['R', 'Receba o Senhor por tuas mãos este sacrifício, para glória do seu nome, para nosso bem e de toda a santa Igreja.']], 'A oferta é de todos, não só de quem está no altar.'],
['Liturgia eucarística', 'Prefácio e Santo', 'de pé', 'Começa a grande oração da missa com um diálogo e um cântico.', [['V', 'O Senhor esteja convosco.'], ['R', 'Ele está no meio de nós.'], ['V', 'Corações ao alto.'], ['R', 'O nosso coração está em Deus.'], ['V', 'Dêmos graças ao Senhor nosso Deus.'], ['R', 'É nosso dever, é nossa salvação.'], ['R', 'Santo, Santo, Santo, Senhor Deus do universo. O céu e a terra proclamam a vossa glória. Hossana nas alturas. Bendito O que vem em nome do Senhor. Hossana nas alturas.']], '«Eucaristia» quer dizer ação de graças. Cantamos com os anjos.'],
['Liturgia eucarística', 'Consagração', 'de joelhos', 'O sacerdote pede o Espírito Santo e repete as palavras de Jesus na Última Ceia. Mostra a hóstia e depois o cálice. Quem não puder ajoelhar-se fica de pé e inclina-se.', [['V', 'Mistério da fé.'], ['R', 'Anunciamos, Senhor, a vossa morte, proclamamos a vossa ressurreição. Vinde, Senhor Jesus!']], 'É o centro da missa. A Igreja acredita que o pão e o vinho se tornam o Corpo e o Sangue de Cristo. Quando a hóstia se levanta podes dizer baixinho: meu Senhor e meu Deus.'],
['Liturgia eucarística', 'O grande Amen', 'de pé', 'O sacerdote levanta o pão e o cálice e dá glória ao Pai, por Cristo.', [['R', 'Amen.']], 'É o Amen mais importante da missa. Diz-se com força.'],
['Rito da comunhão', 'Pai Nosso', 'de pé', 'Rezamos juntos a oração que Jesus ensinou. Na missa não se diz Amen no fim, porque a oração continua.', [['R', oracao('pai').t.replace(' Amen.', '')], ['*', 'O sacerdote continua e no fim todos dizem:'], ['R', 'Vosso é o reino e o poder e a glória para sempre.']], 'Pedimos o pão e o perdão antes de comungar.'],
['Rito da comunhão', 'Sinal da paz', 'de pé', 'O sacerdote deseja a paz e cumprimentam-se os que estão perto.', [['V', 'A paz do Senhor esteja sempre convosco.'], ['R', 'O amor de Cristo nos uniu.']], 'Fazer as pazes antes de comungar é um pedido de Jesus.'],
['Rito da comunhão', 'Cordeiro de Deus', 'de pé', 'Enquanto se parte o pão, canta-se ou reza-se.', [['R', 'Cordeiro de Deus, que tirais o pecado do mundo, tende piedade de nós.'], ['R', 'Cordeiro de Deus, que tirais o pecado do mundo, tende piedade de nós.'], ['R', 'Cordeiro de Deus, que tirais o pecado do mundo, dai-nos a paz.'], ['*', 'O sacerdote mostra a hóstia e todos dizem:'], ['R', 'Senhor, eu não sou digno de que entreis em minha morada, mas dizei uma palavra e serei salvo.']], 'São as palavras do centurião que pediu a Jesus a cura do servo.'],
['Rito da comunhão', 'Comunhão', 'em procissão', 'Vais em fila até ao altar. Podes receber na boca ou na mão: a esquerda por cima da direita. Comunga logo ali, antes de voltar.', [['V', 'O Corpo de Cristo.'], ['R', 'Amen.']], 'Comunga quem fez a primeira comunhão, não tem consciência de pecado grave por confessar e guardou uma hora de jejum. Se não vais comungar, fica no lugar e faz a comunhão espiritual.'],
['Rito da comunhão', 'Silêncio', 'sentado ou de joelhos', 'Depois da comunhão há um tempo de silêncio e uma oração final.', [['R', 'Amen.']], 'É o melhor momento para falar com Jesus com as tuas palavras.'],
['Ritos finais', 'Bênção e envio', 'de pé', 'O sacerdote abençoa todos. Fazes o Sinal da Cruz.', [['V', 'O Senhor esteja convosco.'], ['R', 'Ele está no meio de nós.'], ['V', 'Abençoe-vos Deus todo-poderoso, Pai, Filho e Espírito Santo.'], ['R', 'Amen.'], ['V', 'Ide em paz e o Senhor vos acompanhe.'], ['R', 'Graças a Deus.']], '«Missa» vem de «envio». A missa continua na tua semana.']
];
const CORES = [['G', 'Verde', 'Tempo Comum: os dias normais.'], ['R', 'Roxo', 'Advento e Quaresma: preparar o coração. Também nas missas pelos defuntos.'], ['B', 'Branco', 'Natal, Páscoa e festas de Jesus, de Nossa Senhora e dos santos.'], ['V', 'Vermelho', 'Paixão, Pentecostes e mártires: o sangue e o fogo.'], ['P', 'Rosa', 'Dois domingos de alegria, a meio do Advento e da Quaresma.']];
const COISAS = [['Altar', 'A mesa do sacrifício e da refeição.'], ['Ambão', 'O lugar onde se leem as leituras.'], ['Sacrário', 'O pequeno cofre onde fica Jesus na Eucaristia. A luz acesa ao lado avisa que Ele está ali. Ao passar, faz-se a genuflexão.'], ['Cálice e patena', 'O copo do vinho e o prato do pão.'], ['Água benta', 'À entrada. Benzes-te com ela para recordar o Batismo.']];

// Textos longos do Missal: vivem na conta (Supabase, só o próprio lê). Guardam-se no aparelho depois da primeira vez.
export async function textosMissa() {
  const g = await ler('missa-textos', null); if (g?.gloria) return g;
  try {
    const { syncApi, syncState } = await import('./sync.js'); if (!syncState().signedIn) return null;
    const r = await syncApi('/rest/v1/planner_textos?k=eq.missa&select=v'); const v = Array.isArray(r) ? r[0]?.v : null;
    if (v?.gloria) { await guarda('missa-textos', v); return v; }
  } catch (e) { /* fica a ligação oficial */ }
  return null;
}
const semTexto = `<p class="hint">O texto completo aparece aqui quando entras na tua conta. Também o podes ler no <a href="${OFICIAL}" target="_blank" rel="noopener">texto oficial da missa</a>.</p>`;
// As falas de um passo. Sem conta, o Glória fica só com o começo e o Credo passa a ser o dos Apóstolos, que é livre.
const linhasDe = (p, priv) => p[4].flatMap((x) => {
  if (x[0] === 'MAIS') return [];
  if (x[0] !== 'PRIV') return [x];
  return priv?.[x[1]] ? [['R', priv[x[1]]]] : x[1] === 'credo' ? [['*', 'Credo dos Apóstolos:'], ['R', oracao('credo').t]] : [['R', x[2] + '…']];
});
const falta = (p, priv) => p[4].some((x) => x[0] === 'PRIV' && !priv?.[x[1]]);
const PARTES = [...new Set(PASSOS.map((p) => p[0]))];
function dizeres(p, priv) {
  const mais = p[4].filter((x) => x[0] === 'MAIS' && priv?.credo).map((x) => `<details class="rl-mais"><summary>${esc(x[1])}</summary>${falas([['*', x[2].split('\n')[0].slice(2)], ['R', x[2].split('\n').slice(1).join('\n')]]).html}</details>`).join('');
  return falas(linhasDe(p, priv)).html + (falta(p, priv) ? semTexto : '') + mais;
}
export function tocaMissa(priv, de, aoMudar, aoFechar) {
  return tocador({ nome: 'Missa seguida', partes: PARTES, de, toca: true, aoMudar, aoFechar,
    passos: PASSOS.map((p) => ({ t: p[1], m: PARTES.indexOf(p[0]), olho: p[0], topo: `<p class="rl-pos">${esc(p[2])}</p>`, linhas: [['N', p[3]], ...linhasDe(p, priv), ['S', 1]], pe: (falta(p, priv) ? semTexto : '') + `<div class="rl-nota"><p><b>Repara.</b> ${esc(p[5])}</p></div>` })) });
}
// Pares «ouves / respondes» para o treino, sem repetidos.
const PARES = (() => { const s = new Set(); const o = []; PASSOS.forEach((p) => p[4].forEach((x, i) => { const y = p[4][i + 1]; if ('VL'.includes(x[0]) && y?.[0] === 'R' && x[1] !== y[1] && !s.has(x[1])) { s.add(x[1]); o.push([x[1], y[1], p[1]]); } })); return o; })();

let passo = 0; // fica no mesmo sítio quando a secção se volta a desenhar
export async function tabMissa(el, { on, arg }) {
  let modo = arg[0] === 'treino' ? 'treino' : 'passos'; let i = passo; let priv = null; let fila = []; let certo = 0; let mostra = false;
  const baralha = () => { fila = PARES.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); certo = 0; mostra = false; i = 0; };
  const cab = () => `<div class="rl-linha"><div class="seg rl-seg2" role="radiogroup" aria-label="Como aprender"><button type="button" role="radio" data-modo="passos" aria-checked="${modo === 'passos'}">Passo a passo</button><button type="button" role="radio" data-modo="treino" aria-checked="${modo === 'treino'}">Treinar respostas</button><button type="button" role="radio" data-modo="saber" aria-checked="${modo === 'saber'}">Bom saber</button></div>${modo === 'passos' ? `<button class="btn" type="button" data-toca>${icon('play')}${i ? 'Continuar a missa' : 'Ver a missa seguida'}</button>` : ''}</div>`;
  const passos = () => {
    const p = PASSOS[i]; let parte = '';
    return `<div class="rl-missa"><nav class="card rl-indice" aria-label="Partes da missa">${PASSOS.map((x, k) => `${x[0] !== parte ? `<h3>${parte = x[0]}</h3>` : ''}<button type="button" data-i="${k}" aria-current="${k === i}">${esc(x[1])}</button>`).join('')}</nav>
      <article class="card rl-passo"><p class="rl-olho">${esc(p[0])}, ${i + 1} de ${PASSOS.length}</p><h2>${esc(p[1])}</h2><p class="rl-pos">${esc(p[2])}</p><p class="rl-corpo">${esc(p[3])}</p>
        ${p[4].length ? `<div class="rl-oracao">${dizeres(p, priv)}</div>` : ''}<div class="rl-nota"><p><b>Repara.</b> ${esc(p[5])}</p></div>
        <div class="rl-acoes"><button class="btn ghost small" type="button" data-p="-1" ${i ? '' : 'disabled'}>Anterior</button><button class="btn small" type="button" data-p="1" ${i < PASSOS.length - 1 ? '' : 'disabled'}>Seguinte</button></div></article></div>
      <p class="hint">As explicações são desta app. O texto completo e oficial está em <a href="${OFICIAL}" target="_blank" rel="noopener">liturgia.pt</a>.</p>`;
  };
  const treino = () => (i >= fila.length ? `<section class="card rl-treino"><p class="rl-olho">Treino acabado</p><h2>${certo} de ${fila.length}</h2><p class="rl-corpo">${certo === fila.length ? 'Já respondes a tudo.' : 'Repete amanhã. Em poucos dias sai sem pensar.'}</p><div class="rl-acoes"><button class="btn" type="button" data-de>Outra vez</button></div></section>`
    : `<section class="card rl-treino"><p class="rl-olho">${esc(fila[i][2])}, ${i + 1} de ${fila.length}</p><p class="hint">Ouves:</p><h2>«${esc(fila[i][0])}»</h2><p class="hint">E tu respondes:</p>${mostra ? `<p class="rl-resposta">${esc(fila[i][1])}</p>` : '<p class="rl-resposta tapada">Diz em voz alta e depois confirma</p>'}
      <div class="rl-acoes">${mostra ? '<button class="btn ghost" type="button" data-s="0">Ainda não</button><button class="btn" type="button" data-s="1">Sabia</button>' : '<button class="btn" type="button" data-ver>Mostrar resposta</button>'}</div></section>`);
  const saber = () => `<div class="rl-duas"><section class="card rl-lista"><h2 class="rl-h in">As cores</h2>${CORES.map((c) => `<div class="rl-fila"><i class="rl-cor c-${c[0]}"></i><span><b>${c[1]}</b><small>${c[2]}</small></span></div>`).join('')}</section><section class="card rl-lista"><h2 class="rl-h in">O que vês na igreja</h2>${COISAS.map((c) => `<div class="rl-fila"><span><b>${c[0]}</b><small>${c[1]}</small></span></div>`).join('')}</section></div>`;
  const pinta = () => { el.innerHTML = cab() + (modo === 'passos' ? passos() : modo === 'treino' ? treino() : saber()); };
  if (modo === 'treino') baralha();
  pinta(); textosMissa().then((v) => { priv = v; if (v && el.isConnected && modo === 'passos') pinta(); });
  on(el, 'click', (e) => {
    const m = e.target.closest('[data-modo]'); if (m) { modo = m.dataset.modo; i = modo === 'passos' ? passo : 0; if (modo === 'treino') baralha(); pinta(); return; }
    const ir = (n) => { i = passo = n; vibra('leve'); pinta(); const c = el.querySelector('.rl-passo'); if (c && c.getBoundingClientRect().top < 0) c.scrollIntoView({ block: 'start' }); el.querySelector('[aria-current=true]')?.parentElement.scrollTo({ top: el.querySelector('[aria-current=true]').offsetTop - 120 }); };
    const k = e.target.closest('[data-i]'); if (k) { ir(+k.dataset.i); el.querySelector('.rl-passo').scrollIntoView({ block: 'nearest' }); return; }
    const p = e.target.closest('[data-p]'); if (p) { ir(i + +p.dataset.p); return; }
    if (e.target.closest('[data-toca]')) { tocaMissa(priv, i, (n) => { passo = n; }, (fim) => { if (fim) passo = 0; i = passo; if (el.isConnected && modo === 'passos') pinta(); }); return; }
    if (e.target.closest('[data-ver]')) { mostra = true; pinta(); return; }
    if (e.target.closest('[data-de]')) { baralha(); pinta(); return; }
    const s = e.target.closest('[data-s]'); if (s) { certo += +s.dataset.s; i++; mostra = false; vibra('leve'); pinta(); }
  });
}
