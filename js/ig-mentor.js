// Instagram · Mentor: lê os números da conta e diz o que fazer a seguir.
// analisa() faz as contas (sem IA), missoesDaSemana() escolhe 3 tarefas pelo ponto mais fraco,
// LICOES ensina um tema de cada vez (com fonte) e a conversa usa a função planner-mentor (modelos grátis).
// Guardado em store 'instagram': 'cfg:mentor:<segunda>' {missoes, feitas}, 'cfg:mentor-licoes' {feitas},
// 'cfg:mentor-conversa' {msgs}.
import { callFunction } from './sync.js';
import { marcaDe } from './ig-estudio.js';
import { faseDe, rotinaHtml } from './ig-projeto.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const soma = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const entre = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dia = (k) => { const d = fromKey(k); return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}`; };
const diaC = (k) => { const d = fromKey(k); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
const n0 = (v) => Number(v) || 0;
const num = (v, c = 0) => v.toLocaleString('pt-PT', { maximumFractionDigits: c });
const mediana = (xs) => { if (!xs.length) return null; const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;

// ---------- análise ----------
const TEMAS = [
  ['bastidores', 'Bastidores', /bastidor|backstage|credencial/i],
  ['palco', 'Palcos e artistas', /concert|palco|ao vivo|\blive\b|festival|rock in rio|tour|m[uú]sica|stage/i],
  ['natureza', 'Natureza', /natureza|nature|jardim|garden|praia|beach|outono|autumn|[aá]rvore|gaivota|borboleta|p[oô]r do sol|sunset|flores/i],
  ['cidade', 'Cidade', /lisboa|lisbon|\bporto\b|parque das na|cidade|ponte|city/i]
];
const PILAR = { 'Pessoas e bastidores': 'bastidores', Palco: 'palco', Natureza: 'natureza', Cidade: 'cidade' };
export const temaDe = (p) => PILAR[p.pilar] || (TEMAS.find(([, , re]) => re.test(p.caption || '')) || ['outros', 'Outros'])[0];
const nomeTema = (id) => (TEMAS.find((t) => t[0] === id) || [0, 'Outros'])[1];
const inicio = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 40);

export function analisa(posts, contas, today) {
  const pub = posts.filter((p) => p.status === 'Publicado' && p.kind !== 'Story' && p.date <= today)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const cm = pub.filter((p) => p.m && n0(p.m.reach) > 0);
  const alc = (p) => n0(p.m.reach);
  const A = { total: pub.length, comNumeros: cm.length };

  // Alcance: as 10 mais recentes contra as 10 anteriores.
  const rec = cm.slice(-10), ant = cm.slice(-20, -10);
  A.alcance = rec.length ? Math.round(mediana(rec.map(alc))) : null;
  A.alcanceAntes = ant.length >= 5 ? Math.round(mediana(ant.map(alc))) : null;
  A.alcanceVar = A.alcanceAntes ? (A.alcance - A.alcanceAntes) / A.alcanceAntes * 100 : null;

  // Gancho: quantas pessoas saltam o reel nos primeiros 3 segundos (últimos 5 reels com esse dado).
  const reels = cm.filter((p) => p.kind === 'Reel' && p.m.skip != null);
  A.salto = reels.length ? Math.round(media(reels.slice(-5).map((p) => n0(p.m.skip)))) : null;
  A.nReels = Math.min(5, reels.length);
  A.melhorReel = reels.slice().sort((a, b) => a.m.skip - b.m.skip)[0] || null;

  // Valor: guardados e partilhas por cada 1000 pessoas (últimas 20).
  const ult20 = cm.slice(-20), somaAlc = ult20.reduce((s, p) => s + alc(p), 0);
  A.guardados = ult20.reduce((s, p) => s + n0(p.m.saves), 0);
  A.partilhas = ult20.reduce((s, p) => s + n0(p.m.shares), 0);
  A.nValor = ult20.length;
  A.valor = somaAlc ? (A.guardados + A.partilhas) / somaAlc * 1000 : null;

  // Regularidade.
  const ultima = pub[pub.length - 1];
  A.ultima = ultima ? ultima.date : null;
  A.parado = ultima ? entre(ultima.date, today) : null;
  A.porSemana = pub.filter((p) => entre(p.date, today) < 28).length / 4;
  A.ult7 = pub.filter((p) => entre(p.date, today) < 7).length;

  // Seguidores: 28 dias contra os 28 anteriores.
  const sg = contas.filter((c) => c && c.date <= today && n0(c.followers)).sort((a, b) => a.date.localeCompare(b.date));
  const em = (k) => { const x = sg.filter((c) => c.date <= k); return x.length ? x[x.length - 1] : null; };
  if (sg.length) {
    const fim = sg[sg.length - 1], a28 = em(soma(fim.date, -28)), a7 = em(soma(fim.date, -7));
    A.seguidores = n0(fim.followers); A.segData = fim.date;
    A.ganho28 = a28 ? A.seguidores - n0(a28.followers) : null;
    A.ganho7 = a7 ? A.seguidores - n0(a7.followers) : null;
    A.curva = sg.slice(-60).map((c) => n0(c.followers));
    const metas = [100, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 100000];
    A.meta = metas.find((m) => m > A.seguidores) || Math.ceil((A.seguidores + 1) / 100000) * 100000;
    A.metaAntes = metas.filter((m) => m <= A.seguidores).pop() || 0;
    const ritmo = A.ganho28 > 0 ? A.ganho28 / 28 : 0;
    A.diasMeta = ritmo ? Math.ceil((A.meta - A.seguidores) / ritmo) : null;
  }

  // O que resulta: cada publicação contra o normal da altura (5 antes e 5 depois), para a queda geral não enganar.
  const lift = new Map();
  cm.forEach((p, i) => { const viz = cm.slice(Math.max(0, i - 5), i).concat(cm.slice(i + 1, i + 6)).map(alc); if (viz.length >= 4) lift.set(p, alc(p) / mediana(viz)); });
  const grupos = (f, nome) => { const g = {}; lift.forEach((v, p) => { (g[f(p)] = g[f(p)] || []).push(v); }); return Object.entries(g).filter(([, v]) => v.length >= 3).map(([id, v]) => ({ id, nome: nome(id), n: v.length, x: mediana(v) })).sort((a, b) => b.x - a.x); };
  A.temas = grupos(temaDe, nomeTema).filter((t) => t.id !== 'outros');
  A.formatos = grupos((p) => p.kind, (k) => k);
  A.melhorTema = A.temas[0] && A.temas[0].x >= 1.1 ? A.temas[0] : null;
  const doMelhor = A.melhorTema ? pub.filter((p) => temaDe(p) === A.melhorTema.id) : [];
  A.melhorTemaHa = doMelhor.length ? entre(doMelhor[doMelhor.length - 1].date, today) : null;

  // Publicações repetidas (mesma legenda em menos de 10 dias).
  A.repetidas = pub.filter((p, i) => inicio(p.caption).length >= 25 && pub.slice(0, i).some((q) => entre(q.date, p.date) < 10 && inicio(q.caption) === inicio(p.caption))).length;

  A.sinais = sinais(A);
  // Se está parado, isso vem primeiro; de resto, o sinal com a nota mais baixa.
  A.fraco = A.sinais.filter((s) => s.nota != null).sort((a, b) => a.nota - b.nota)[0] || null;
  if (A.parado >= 7) A.fraco = A.sinais.find((s) => s.id === 'ritmo');
  return A;
}

// Nota de 0 a 100 só para desenhar o anel e ordenar; o texto mostra sempre o número verdadeiro.
const limita = (v) => Math.max(4, Math.min(100, Math.round(v)));
function sinais(A) {
  const estado = (n) => (n == null ? 'sem' : n >= 66 ? 'bom' : n >= 36 ? 'medio' : 'fraco');
  const s = [
    { id: 'ritmo', nome: 'Regularidade', valor: num(A.porSemana, 1), un: 'por semana', nota: A.total ? limita((A.parado >= 7 ? 0.35 : 1) * A.porSemana / 3 * 100) : null,
      txt: A.parado == null ? 'Ainda não há publicações.' : A.parado >= 7 ? `Não publicas há ${A.parado} dias. Um bom objetivo são 3 a 5 por semana, sem pausas longas.` : `${plural(A.ult7, 'publicação', 'publicações')} nos últimos 7 dias. O objetivo são 3 a 5 por semana.` },
    { id: 'gancho', nome: 'Primeiros 3 segundos', valor: A.salto == null ? '—' : A.salto + '%', un: 'saltam o reel', nota: A.salto == null ? null : limita((95 - A.salto) / 45 * 100),
      txt: A.salto == null ? 'Aparece quando houver reels com este dado.' : `Média dos últimos ${A.nReels} reels. Abaixo de 50% já é um bom sinal.${A.melhorReel ? ` O teu melhor teve ${Math.round(A.melhorReel.m.skip)}%.` : ''}` },
    { id: 'valor', nome: 'Guardar e partilhar', valor: A.valor == null ? '—' : num(A.valor, 1), un: 'por mil pessoas', nota: A.valor == null ? null : limita(A.valor / 20 * 100),
      txt: A.valor == null ? 'Aparece quando houver números.' : `${plural(A.guardados, 'guardado', 'guardados')} e ${plural(A.partilhas, 'partilha', 'partilhas')} nas últimas ${A.nValor} publicações.` },
    { id: 'alcance', nome: 'Alcance', valor: A.alcance == null ? '—' : num(A.alcance), un: 'pessoas por publicação', nota: A.alcanceVar == null ? null : limita(60 + A.alcanceVar * 0.8),
      txt: A.alcanceVar == null ? 'Preciso de mais publicações para comparar.' : `${A.alcanceVar >= 0 ? 'Mais' : 'Menos'} ${Math.abs(Math.round(A.alcanceVar))}% do que nas 10 publicações anteriores (${num(A.alcanceAntes)}).` }
  ];
  return s.map((x) => ({ ...x, estado: estado(x.nota) }));
}

// ---------- missões ----------
// [tipo, tema, formato, título, gancho, guião, legenda]
const B = [
  { id: 'b2', tipo: 'forte', tema: 'bastidores', kind: 'Reel', t: 'Antes de abrirem as portas', g: 'Isto não se vê da plateia.', s: 'Abre com uma pessoa, em ecrã inteiro.\nPrimeira mudança em menos de 1 segundo.\nO mesmo tempo por foto, até 12 segundos.\nSem ecrã preto e sem introdução.', l: 'Isto não se vê da plateia.\n\n[Que festival foi e o que se passava.]\n\nEstiveste lá?' },
  { id: 'b3', tipo: 'forte', tema: 'bastidores', kind: 'Carrossel', t: 'Uma pessoa dos bastidores', g: 'Sem esta pessoa não havia concerto.', s: 'Slide 1: o retrato, inteiro.\nSlides seguintes: a trabalhar.\nQuem é e o que faz, na legenda.\nPede autorização e convida-a para publicação conjunta.', l: 'Sem esta pessoa não havia concerto.\n\n[Nome e o que faz, em 2 linhas.]\n\nConheces alguém que trabalha nos bastidores?' },
  { id: 'p1', tipo: 'forte', tema: 'palco', kind: 'Carrossel', t: 'Uma noite, um palco', g: 'Há fotos que não se repetem.', s: 'Slide 1: a melhor foto da noite.\nSlides seguintes: só fotos do mesmo concerto.\nA história vai na legenda.\nIdentifica o artista e a sala.', l: 'Há fotos que não se repetem.\n\n[Artista, sala e ano.]\n\nEstiveste neste concerto?' },
  { id: 'l1', tipo: 'forte', tema: 'cidade', kind: 'Carrossel', t: 'O mesmo sítio, duas luzes', g: 'O mesmo sítio. Só mudou a luz.', s: 'Slide 1: a versão mais forte.\nSlide 2: a outra luz, no mesmo enquadramento.\nO local e a hora vão na legenda.\nMarca o local certo.', l: 'O mesmo sítio. Só mudou a luz.\n\n[Local e a que horas foste.]\n\nDe dia ou de noite?' },
  { id: 'n1', tipo: 'forte', tema: 'natureza', kind: 'Carrossel', t: 'Um jardim, com calma', g: 'O que não se vê quando se passa com pressa.', s: 'Slide 1: o detalhe mais nítido.\nTrês a cinco fotos do mesmo sítio.\nO nome do sítio vai na legenda.', l: 'O que não se vê quando se passa com pressa.\n\n[Local.]\n\nJá aqui estiveste?' },
  { id: 'v1', tipo: 'valor', kind: 'Carrossel', t: 'Um passeio para guardar', g: 'Só quem lá esteve sabe onde é isto.', s: 'Cinco sítios, um por slide.\nNa legenda, o nome de cada um, por ordem.\nAcaba a pedir que guardem para o próximo passeio.', l: 'Só quem lá esteve sabe onde é isto.\n\n[Os sítios, por ordem.]\n\nGuarda para o próximo passeio.' },
  { id: 'g1', tipo: 'gancho', kind: 'Reel', t: 'Começa pelo melhor momento', g: 'Este momento ainda me arrepia.', s: 'A foto mais forte primeiro, inteira e nítida.\nDe preferência com uma pessoa ou um rosto.\nPrimeira mudança em menos de 1 segundo.\nAté 12 segundos.', l: 'Este momento ainda me arrepia.\n\n[O que aconteceu, em 2 linhas.]\n\nEstavas lá?' },
  { id: 'g2', tipo: 'gancho', kind: 'Reel', t: 'A resposta só no fim', g: 'Reconheces quem é só pela sombra?', s: 'Começa com uma silhueta nítida.\nDuas pistas, com o mesmo tempo cada uma.\nA resposta no fim.', l: 'Reconheces quem é só pela sombra?\n\nEscreve antes de chegares ao fim.' },
  { id: 'c1', tipo: 'comunidade', kind: 'Carrossel', t: 'Uma publicação a dois', g: 'Há pessoas que o festival nos dá.', s: 'Escolhe fotos com alguém que também usa o Instagram.\nPergunta primeiro se quer publicar em conjunto.\nAo publicar: Identificar pessoas, Convidar colaborador.', l: 'Há pessoas que o festival nos dá.\n\n[Como se conheceram, em 2 linhas.]\n\nQuem conheceste num festival?' },
  { id: 'c2', tipo: 'comunidade', kind: 'Foto', t: 'Uma pergunta fácil de responder', g: 'O melhor concerto da tua vida, numa palavra.', s: 'Uma foto forte de plateia ou de palco.\nUma só pergunta, que se responda em 5 segundos.\nResponde a todos os comentários no próprio dia.', l: 'O melhor concerto da tua vida, numa palavra.\n\nO meu: [artista e ano].' }
];
// As tarefas do projeto do dono da conta (privadas, ver ig-projeto.js) têm prioridade sobre as gerais.
let doProjeto = [];
export const usaProjeto = (d) => { doProjeto = (d && d.missoes) || []; };
const banco = () => (doProjeto.length ? doProjeto : B);
export const brief = (id) => doProjeto.find((b) => b.id === id) || B.find((b) => b.id === id);

// Ao fim do dia, entre as 18:00 e as 21:00.
const HORAS = ['20:00', '19:30', '20:00', '19:30', '19:30', '19:00', '20:00'];
const FERIADO = /-(12-2[45]|12-31|01-01)$/;

// ocupados: dias que já têm uma publicação marcada.
export function missoesDaSemana(A, segunda, today, ocupados = new Set()) {
  const B = banco();
  const sem = Math.floor(entre('2024-01-01', segunda) / 7);
  const roda = (xs) => xs[((sem % xs.length) + xs.length) % xs.length];
  const forte = (t) => B.filter((b) => b.tipo === 'forte' && b.tema === t);
  const tema = A.melhorTema ? A.melhorTema.id : 'bastidores';
  const segundo = A.fraco && A.fraco.id === 'gancho' ? 'gancho' : 'valor';
  const terceiro = segundo === 'valor' && A.salto != null && A.salto > 60 ? 'gancho' : 'comunidade';
  const esc3 = [forte(tema).length ? forte(tema) : B.filter((b) => b.tipo === 'forte'), B.filter((b) => b.tipo === segundo), B.filter((b) => b.tipo === terceiro)].map((xs) => roda(xs));
  let d = soma(today, 1);
  return esc3.map((b) => {
    while (FERIADO.test(d) || ocupados.has(d)) d = soma(d, 1);
    const m = { id: b.id, date: d, time: HORAS[fromKey(d).getDay()] };
    d = soma(d, 2);
    return m;
  });
}
function porque(b, A) {
  if (b.tipo === 'forte') return A.melhorTema && A.melhorTema.id === b.tema
    ? `${A.melhorTema.nome} chegam a ${num(A.melhorTema.x, 1)} vezes mais pessoas do que o teu normal${A.melhorTemaHa > 14 ? `, e não publicas nenhuma há ${A.melhorTemaHa} dias` : ''}.`
    : 'Mostrar o que só tu viste é o que mais te distingue.';
  if (b.tipo === 'valor') return A.valor == null ? 'As pessoas guardam o que querem voltar a ver.' : `Só tiveste ${plural(A.guardados, 'guardado', 'guardados')} e ${plural(A.partilhas, 'partilha', 'partilhas')} em ${A.nValor} publicações. Um lugar ou uma comparação dão motivos para guardar.`;
  if (b.tipo === 'gancho') return A.salto == null ? 'Os primeiros 3 segundos decidem se a pessoa fica.' : `${A.salto}% das pessoas saltam os teus reels nos primeiros 3 segundos.`;
  return 'Quem comenta e quem publica contigo leva-te a pessoas novas.';
}

// ---------- lições (factos confirmados a 21 de dezembro de 2026) ----------
const F = { alg: ['Buffer, guia do algoritmo', 'https://buffer.com/resources/instagram-algorithms/'], freq: ['Buffer, 2,1 milhões de publicações', 'https://buffer.com/resources/how-often-to-post-on-instagram/'], met: ['Metricool, estudo de 2026', 'https://metricool.com/press-release-instagram-study-2026/'], cre: ['Buffer, crescer no Instagram', 'https://buffer.com/resources/grow-on-instagram/'], tes: ['Planoly, reels de teste', 'https://www.planoly.com/blog/how-to-post-a-trial-reel-on-instagram'] };
export const LICOES = [
  { id: 'sinais', sinal: 'alcance', t: 'O que o Instagram valoriza', p: 'O responsável do Instagram, Adam Mosseri, aponta três sinais: tempo a ver, gostos e envios por mensagem. Os envios pesam um pouco mais para chegar a quem ainda não te segue.', e: 'Antes de publicar, responde: a quem é que alguém enviaria isto?', f: F.alg },
  { id: 'gancho', sinal: 'gancho', t: 'Os primeiros 3 segundos', p: 'É aí que a pessoa decide ficar ou saltar. Começa pelo momento mais forte, com uma pessoa ou movimento, e põe a frase no ecrã. Menos de 50% de pessoas a saltar é um bom sinal, segundo uma criadora citada pela Buffer.', e: 'Pega no teu último reel e corta tudo o que vem antes do melhor momento.', f: F.cre },
  { id: 'guardar', sinal: 'valor', t: 'Carrosséis que se guardam', p: 'Em 24 milhões de publicações, os carrosséis tiveram 9 vezes mais guardados do que as fotos simples. E o Instagram pode voltar a mostrar o mesmo carrossel a quem não viu todos os slides.', e: 'Escolhe uma foto que ias publicar sozinha e transforma-a em 5 slides com uma história.', f: F.met },
  { id: 'ritmo', sinal: 'ritmo', t: 'Ritmo que consegues manter', p: 'Nas contas analisadas, quem publicou 3 a 5 vezes por semana cresceu cerca do dobro de quem publicou 1 ou 2. Publicar mais ajuda, mas a qualidade conta mais do que a quantidade.', e: 'Escolhe três dias fixos por semana e prepara as três publicações no mesmo dia.', f: F.freq },
  { id: 'conversa', sinal: 'comunidade', t: 'Perguntas que dão conversa', p: 'As publicações com uma pergunta tiveram 37% mais comentários no estudo da Metricool. E responder aos comentários anda ligado a mais 21% de interação, segundo a Buffer.', e: 'Responde hoje a todos os comentários das últimas 5 publicações.', f: F.met },
  { id: 'procura', sinal: 'alcance', t: 'Ser encontrado na pesquisa', p: 'As hashtags já não aumentam o alcance e o limite são 5. O que ajuda é escrever as palavras certas na legenda e no campo Nome do perfil, como «fotografia de concertos».', e: 'Põe no campo Nome do perfil o que fazes, e não só o teu nome.', f: F.alg },
  { id: 'conjunto', sinal: 'comunidade', t: 'Publicar em conjunto', p: 'Uma publicação conjunta aparece nos dois perfis, por isso os seguidores da outra pessoa também a veem. Funciona melhor com quem fala para um público parecido com o teu.', e: 'Faz uma lista de 5 pessoas que aparecem nas tuas fotos e usam o Instagram.', f: F.cre },
  { id: 'original', sinal: 'alcance', t: 'Original e sem marcas de água', p: 'O Instagram dá prioridade a quem cria. Contas que sobretudo republicam deixam de ser recomendadas a quem não as segue, e vídeos com o logótipo de outra app perdem força.', e: 'Guarda sempre a versão limpa do vídeo antes de o pores noutra app.', f: F.alg },
  { id: 'teste', sinal: 'gancho', t: 'Reels de teste', p: 'Um reel de teste é mostrado primeiro a quem não te segue e não aparece no teu perfil. As contas profissionais públicas podem usá-lo a partir de 200 seguidores.', e: 'Ao partilhar o próximo reel, procura o botão de teste e experimenta dois começos.', f: F.tes }
];

// ---------- ecrã ----------
const anel = (s) => `<svg class="im-anel" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"></circle>${s.nota == null ? '' : `<circle class="v" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${s.nota} 100"></circle>`}</svg>`;
const NOME_EST = { bom: 'Bom', medio: 'A melhorar', fraco: 'Prioridade', sem: 'Sem dados' };
function manchete(A) {
  if (!A.total) return ['Vamos começar.', 'Quando os teus números entrarem, digo-te o que está a resultar e o que fazer a seguir.'];
  if (A.parado >= 7) return ['Está na hora de voltar.', `Não publicas há ${A.parado} dias.${A.melhorTema ? ` Recomeça por ${A.melhorTema.nome.toLowerCase()}, que é o que mais longe chega na tua conta.` : ' Recomeça com o tema que só tu consegues mostrar.'}`];
  const f = A.fraco && A.fraco.id;
  if (f === 'gancho') return ['Agarra-os no primeiro segundo.', `${A.salto}% das pessoas saltam os teus reels logo no início. É o que mais te trava agora.`];
  if (f === 'valor') return ['Dá-lhes motivos para guardar.', `Tens poucos guardados e partilhas: ${A.guardados + A.partilhas} em ${A.nValor} publicações.`];
  if (f === 'alcance') return ['Vamos recuperar o alcance.', `Cada publicação chega a ${num(A.alcance)} pessoas, menos do que antes. Volta ao que já resultou.`];
  return ['Continua, estás no caminho.', 'Mantém o ritmo e repete o que está a resultar.'];
}
export const SUGESTOES = ['O que devo publicar a seguir?', 'Avalia a minha última publicação', 'Escreve 3 ganchos para bastidores', 'Melhora a minha bio'];

const textoHtml = (t) => {
  let html = '', lista = false;
  String(t).split('\n').forEach((l) => {
    const m = l.match(/^\s*(?:[-•]|\d+[.)])\s+(.*)/);
    if (m) { if (!lista) { html += '<ul>'; lista = true; } html += `<li>${esc(m[1])}</li>`; return; }
    if (lista) { html += '</ul>'; lista = false; }
    if (l.trim()) html += /^próximo passo:/i.test(l.trim()) ? `<p class="im-passo">${esc(l.trim())}</p>` : `<p>${esc(l)}</p>`;
  });
  return html + (lista ? '</ul>' : '');
};
export function conversaHtml(msgs, aPensar) {
  return msgs.map((m) => `<div class="im-msg ${m.r === 'u' ? 'eu' : 'ele'}${m.erro ? ' erro' : ''}">${m.r === 'u' ? `<p>${esc(m.t)}</p>` : textoHtml(m.t)}</div>`).join('') + (aPensar ? '<div class="im-msg ele pensa" role="status" aria-label="A pensar"><i></i><i></i><i></i></div>' : '');
}

export function mentorHtml(A, plano, licoes, conversa, dadosDe, aPensar, ctx = {}) {
  const { proj = null, estado = {}, posts = [], today = '' } = ctx, d = proj && proj.d;
  const [tit, sub] = manchete(A);
  const feitas = new Set(plano.feitas || []);
  const ms = plano.missoes.map((m) => ({ ...m, b: brief(m.id) })).filter((m) => m.b);
  const prox = ms.find((m) => !feitas.has(m.id));
  const marc = posts.filter((p) => p.date >= today && p.status !== 'Publicado' && p.status !== 'Ideia' && p.kind !== 'Story');
  const ja = marc[0] && (!prox || marc[0].date <= prox.date) ? marc[0] : null; // o que já está na agenda vem primeiro
  const nomeP = (p) => ((d && d.posts) || []).find((x) => x.id === p.id)?.t || (p.caption || 'Sem legenda').split('\n')[0].slice(0, 60);
  const fase = d && faseDe(d, today);
  const stories = d && /^https:\/\//.test(d.storiesUrl || '') ? d.storiesUrl : '';
  const lf = new Set((licoes && licoes.feitas) || []);
  const porFazer = LICOES.filter((l) => !lf.has(l.id));
  const li = porFazer.find((l) => A.fraco && l.sinal === A.fraco.id) || porFazer[0] || null;
  const pct = A.meta ? Math.round((A.seguidores - A.metaAntes) / (A.meta - A.metaAntes) * 100) : 0;
  const cv = A.curva && A.curva.length > 1 ? (() => { const mn = Math.min(...A.curva), mx = Math.max(...A.curva), r = mx - mn || 1; return A.curva.map((v, i) => `${(i / (A.curva.length - 1) * 100).toFixed(1)},${(36 - (v - mn) / r * 32).toFixed(1)}`).join(' '); })() : '';
  const tmax = Math.max(1.2, ...A.temas.map((t) => t.x), ...A.formatos.map((t) => t.x));
  const barras = (xs) => xs.map((t) => `<li><span>${esc(t.nome)}<small>${plural(t.n, 'publicação', 'publicações')}</small></span><i class="im-b"><i style="--p:${(t.x / tmax * 100).toFixed(1)}%"></i><u style="--p:${(100 / tmax).toFixed(1)}%"></u></i><b>${num(t.x, 1)}×</b></li>`).join('');
  return `<div class="im">
    <section class="im-hero">
      <div class="im-luz" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="im-hero-t"><span class="im-tag">O teu mentor</span><h2>${tit}</h2><p>${sub}</p>
        ${ja ? `<div class="im-prox"><span>Já marcado · ${dia(ja.date)}, ${ja.time}</span><b>${esc(nomeP(ja))}</b><button class="im-btn" data-id="${esc(ja.id)}">Ver a publicação</button></div>` : prox ? `<div class="im-prox"><span>A seguir · ${dia(prox.date)}, ${prox.time}</span><b>${esc(prox.b.t)}</b><button class="im-btn" data-mprep="${prox.id}">Preparar ${prox.b.kind === 'Foto' ? 'a foto' : 'o ' + prox.b.kind.toLowerCase()}</button></div>` : '<div class="im-prox"><span>Esta semana</span><b>Fizeste as três tarefas. Bom trabalho.</b></div>'}
        ${stories ? `<a class="im-hl" href="${esc(stories)}" target="_blank" rel="noopener">Abrir as stories do dia</a>` : ''}</div>
      ${A.seguidores ? `<div class="im-meta"><span>Seguidores</span><strong>${num(A.seguidores)}</strong>${cv ? `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="${cv}"></polyline></svg>` : ''}
        <div class="im-mbar"><i style="--p:${Math.max(3, pct)}%"></i></div><p>${num(A.meta - A.seguidores)} para chegares a ${num(A.meta)}.${A.ganho28 != null ? ` ${A.ganho28 >= 0 ? 'Ganhaste' : 'Perdeste'} ${num(Math.abs(A.ganho28))} em 28 dias.` : ''}${A.diasMeta && A.diasMeta < 400 ? ` A este ritmo, lá para ${diaC(soma(A.segData, A.diasMeta))}. É uma estimativa.` : ''}</p></div>` : ''}
    </section>

    <section class="im-sec"><header><h3>As tuas 3 tarefas da semana</h3><span>${feitas.size ? `${ms.filter((m) => feitas.has(m.id)).length} de ${ms.length} feitas` : 'Escolhidas pelos teus números'}</span></header>
      <div class="im-miss">${ms.map((m, i) => { const ok = feitas.has(m.id); return `<article class="card im-m${ok ? ' ok' : ''}">
        <div class="im-m-top"><span class="im-k k-${m.b.kind}">${m.b.kind}</span><span>${dia(m.date)}, ${m.time}</span></div>
        <h4>${esc(m.b.t)}</h4><p class="im-pq">${esc(porque(m.b, A))}</p>
        <blockquote>${esc(m.b.g)}</blockquote>
        <details><summary>Como se faz</summary><ol>${m.b.s.split('\n').map((x) => `<li>${esc(x)}</li>`).join('')}</ol></details>
        <div class="im-m-b"><button class="btn small" data-mprep="${m.id}">Preparar</button><button class="btn ghost small" data-mfeita="${m.id}" aria-pressed="${ok}">${ok ? 'Feita ✓' : 'Marcar feita'}</button></div></article>`; }).join('')}</div>
      ${d ? '' : '<p class="card im-rot"><b>Todos os dias, 15 minutos:</b> responde aos teus comentários e mensagens e deixa 5 comentários a sério em contas parecidas com a tua.</p>'}
    </section>

    ${d ? `<section class="im-sec im-hoje">${rotinaHtml(d, estado, today)}${fase ? `<article class="card ip-f on"><span class="ip-et">O teu plano</span><h3>${esc(fase.foco)}</h3><p class="ip-sub">${esc(fase.nome)}, até ${diaC(fase.ate)}</p><ul class="ip-l">${fase.itens.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button class="btn ghost small" data-tab="projeto">Ver o projeto</button></article>` : ''}</section>` : ''}

    <section class="im-sec"><header><h3>Como está a conta</h3><span>${dadosDe ? 'Números de ' + new Date(dadosDe).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' }) : 'Com o que está na app'}</span></header>
      <div class="im-sin">${A.sinais.map((s) => `<article class="card im-s ${s.estado}">${anel(s)}<div><span class="im-s-n">${s.nome}</span><strong>${s.valor} <small>${s.un}</small></strong><p>${s.txt}</p><em>${NOME_EST[s.estado]}</em></div></article>`).join('')}</div>
      ${A.temas.length || A.formatos.length ? `<div class="card im-res"><div><h4>Temas</h4><ul>${barras(A.temas)}</ul></div><div><h4>Formatos</h4><ul>${barras(A.formatos)}</ul></div>
        <p class="hint">Quantas vezes o teu alcance normal da mesma altura (o traço é 1×). São ${A.comNumeros} publicações: toma isto como pistas.${A.repetidas ? ` Publicaste ${plural(A.repetidas, 'reel ou foto repetido', 'reels ou fotos repetidos')} em poucos dias: vale mais mudar o começo antes de voltar a publicar.` : ''}</p></div>` : ''}
    </section>

    <div class="im-duo">
      <section class="im-sec im-conv"><header><h3>Pergunta ao mentor</h3>${conversa.length ? '<button class="link-btn" data-mlimpa="1">Limpar</button>' : ''}</header>
        <div class="card im-chat"><div class="im-msgs" id="im-msgs" aria-live="polite">${conversa.length || aPensar ? conversaHtml(conversa, aPensar) : `<p class="im-vazio">Conheço os teus números${d ? ' e o teu projeto' : ''}. Pergunta-me o que quiseres sobre a tua conta.</p>`}</div>
          <div class="im-sug">${SUGESTOES.map((s) => `<button class="chip" data-mperg="${esc(s)}">${esc(s)}</button>`).join('')}</div>
          <div class="im-cx"><input id="im-txt" maxlength="500" placeholder="Escreve a tua pergunta" aria-label="Pergunta ao mentor" autocomplete="off"><button class="im-env" data-menvia="1" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div>
          <p class="hint">A pergunta, a tua bio, um resumo dos números e do teu plano vão para um modelo de IA gratuito. Pode enganar-se.</p></div>
      </section>
      <section class="im-sec"><header><h3>Aprender</h3><span>${lf.size} de ${LICOES.length} lições</span></header>
        ${li ? `<article class="card im-li"><span class="im-tag esc">Lição para agora</span><h4>${li.t}</h4><p>${li.p}</p><p class="im-ex"><b>Experimenta:</b> ${li.e}</p><div class="im-m-b"><button class="btn small" data-mlicao="${li.id}">Já aprendi</button><a href="${li.f[1]}" target="_blank" rel="noopener">${li.f[0]}</a></div></article>` : '<article class="card im-li"><h4>Terminaste as lições todas.</h4><p>Podes voltar a abrir qualquer uma aqui em baixo.</p></article>'}
        <div class="card im-ls">${LICOES.filter((l) => l !== li).map((l) => `<details><summary>${lf.has(l.id) ? '<i aria-label="Aprendida">✓</i>' : '<i></i>'}${l.t}</summary><p>${l.p}</p><p class="im-ex"><b>Experimenta:</b> ${l.e}</p><div class="im-m-b"><button class="btn ghost small" data-mlicao="${l.id}">${lf.has(l.id) ? 'Rever mais tarde' : 'Já aprendi'}</button><a href="${l.f[1]}" target="_blank" rel="noopener">${l.f[0]}</a></div></details>`).join('')}</div>
      </section>
    </div>
  </div>`;
}

// ---------- conversa ----------
// O projeto resumido para a conversa: regras, fase, o que está marcado, ideias e ganchos por usar.
function resumoProjeto(d, estado, posts, today) {
  const f = faseDe(d, today), u = (estado && estado.ganchos) || {};
  const marc = posts.filter((p) => p.date >= today && p.status !== 'Publicado').slice(0, 6);
  return [
    `REGRAS DO PROJETO (mandam mais do que qualquer conselho geral): ${d.regrasIA || ''}`,
    `Objetivo: ${d.objetivo?.ate} seguidores em ${d.objetivo?.prazo}.`, f ? `Fase do plano: ${f.nome}, ${f.foco}: ${f.itens.join('; ')}.` : '',
    marc.length ? 'Já marcado: ' + marc.map((p) => `${p.date} ${p.kind} «${String(p.caption || '').split('\n')[0].slice(0, 50)}»`).join('; ') : 'Nada marcado na agenda.',
    'Ideias dele: ' + (d.ideias || []).filter((x) => !x.falta && x.kind !== 'Story').map((x) => `${x.t} (${x.kind})`).join('; '),
    'Ganchos dele por usar: ' + (d.ganchos || []).filter((x) => !u[x.n]).map((x) => x.t).join(' | ')
  ].filter(Boolean).join('\n').slice(0, 4300);
}
export function resumo(A, posts, marca, plano, proj, estado, today) {
  const M = marcaDe(marca);
  const linha = (p) => { const m = p.m || {}; return `${p.date} ${p.time || ''} ${p.kind}: alcance ${n0(m.reach)}, gostos ${n0(m.likes)}, comentários ${n0(m.comments)}, guardados ${n0(m.saves)}, partilhas ${n0(m.shares)}${m.skip != null ? `, saltam ${Math.round(m.skip)}%` : ''} | ${String(p.caption || '').replace(/\s+/g, ' ').slice(0, 140)}`; };
  const pub = posts.filter((p) => p.status === 'Publicado' && p.kind !== 'Story').sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  const top = pub.filter((p) => p.m).slice().sort((a, b) => n0(b.m.reach) - n0(a.m.reach)).slice(0, 5);
  return [
    proj ? resumoProjeto(proj.d, estado, posts, today) + '\n' : '',
    A.seguidores ? `Seguidores: ${A.seguidores} (em ${A.segData}); variação em 28 dias: ${A.ganho28 ?? 'sem dado'}.` : 'Seguidores: sem dado.',
    ...A.sinais.map((s) => `${s.nome}: ${s.valor} ${s.un}. ${s.txt}`),
    A.temas.length ? 'Temas face ao alcance normal: ' + A.temas.map((t) => `${t.nome} ${num(t.x, 1)}x (${t.n})`).join('; ') : '',
    A.formatos.length ? 'Formatos face ao alcance normal: ' + A.formatos.map((t) => `${t.nome} ${num(t.x, 1)}x (${t.n})`).join('; ') : '',
    'Tarefas desta semana: ' + plano.missoes.map((m) => brief(m.id)).filter(Boolean).map((b) => `${b.kind} «${b.t}»`).join('; '),
    `Bio atual: ${M.bio || 'não está na app'}`, M.tom ? `Tom de voz: ${M.tom}` : '',
    'Últimas publicações (mais recente primeiro):', ...pub.slice(0, 8).map(linha),
    'Publicações com mais alcance:', ...top.map(linha)
  ].filter(Boolean).join('\n').slice(0, 10900);
}
export async function perguntaMentor(q, msgs, dados) {
  try {
    const r = await callFunction('planner-mentor', { q, dados, hist: msgs.filter((m) => !m.erro).slice(-6).map(({ r, t }) => ({ r, t })), hoje: new Date().toLocaleString('pt-PT', { dateStyle: 'full', timeStyle: 'short' }) });
    const t = (r && r.texto || '').trim();
    if (t) return { r: 'a', t };
    return { r: 'a', t: 'Não consegui responder agora. Tenta outra vez.', erro: true };
  } catch (e) {
    const t = e.status === 401 ? 'Para conversarmos, entra primeiro na Sincronização. O resto do mentor funciona sem isso.'
      : e.status === 429 ? 'Já fizeste muitas perguntas por agora. O limite é do modelo gratuito: tenta mais tarde.'
        : e.message === 'Sem ligação à internet.' ? e.message : 'Não consegui responder agora. Tenta daqui a pouco.';
    return { r: 'a', t, erro: true };
  }
}
