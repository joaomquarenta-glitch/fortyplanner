import { FONTES as F } from './gold-equipa.js';

// Os médicos especialistas virtuais do corpo. Texto fixo, escrito a partir das fontes (lidas a 28 de dezembro de 2026):
// funciona sem internet. Nada aqui é sobre uma pessoa: o repositório é público, e o que é pessoal vem das fichas cifradas.
export const FONTES = {
  rjah: ['Hospital ortopédico RJAH (NHS), fusão cervical', 'https://www.rjah.nhs.uk/media/o3sbu1wz/acdf-print-friendly.pdf'],
  devon: F.cervical, oms: F.oms, medula: F.medula, cauda: F.cauda, fusao: F.fusao, dor: F.dor,
  uclh: ['Hospital UCLH (NHS), operação à cervical', 'https://uclh.nhs.uk/patients-and-visitors/patient-information-pages/multi-level-anterior-cervical-discectomy'],
  limites: ['Inquérito a cirurgiões, limites depois da fusão cervical (2020)', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7466012/'],
  delphi: ['Consenso de 34 cirurgiões, voltar ao desporto (Spine, 2026)', 'https://pubmed.ncbi.nlm.nih.gov/40838273/'],
  atletas: ['Revisão, atletas depois da fusão cervical (2021)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8404767/'],
  vizinho: ['Revisão, desgaste nos discos vizinhos (2016)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5058869/'],
  treino: ['Ensaio, exercício ao pescoço depois da cirurgia (2023)', 'https://www.nature.com/articles/s41598-023-31005-z'],
  lomb: ['Revisão, restrições depois da cirurgia lombar (2025)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12775608/']
};

export const EQUIPA = [
  { id: 'neurocirurgia', ia: 'coluna', nome: 'Neurocirurgia', faz: 'Explica a operação e o que lá ficou', cor: '#2563d9', ic: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1.5 5.5A3.2 3.2 0 0 0 7 18a3 3 0 0 0 5 1.5V5.5A2.6 2.6 0 0 0 9 4z M15 4a3 3 0 0 1 3 3 3 3 0 0 1 1.5 5.5A3.2 3.2 0 0 1 17 18a3 3 0 0 1-5 1.5 M12 5.5A2.6 2.6 0 0 1 15 4' },
  { id: 'coluna', ia: 'coluna', nome: 'Ortopedia', faz: 'Ossos, união e limites de carga', cor: '#6d4aff', ic: 'M9 3h6v3H9z M9 8h6v3H9z M9 13h6v3H9z M9 18h6v3H9z M7 4.5h2 M15 4.5h2 M7 9.5h2 M15 9.5h2 M7 14.5h2 M15 14.5h2' },
  { id: 'neurologia', ia: 'coluna', nome: 'Neurologia', faz: 'Nervos, força e sinais de alarme', cor: '#0d7f92', ic: 'M12 3v5 M12 8l-5 4 M12 8l5 4 M7 12v4 M17 12v4 M7 16l-3 4 M7 16l3 4 M17 16l-3 4 M17 16l3 4' },
  { id: 'desporto', ia: 'movimento', nome: 'Medicina desportiva', faz: 'O que os estudos dizem do exercício', cor: '#b4500b', ic: 'M4 9v6 M7 7v10 M17 7v10 M20 9v6 M7 12h10' },
  { id: 'fisioterapia', ia: 'movimento', nome: 'Fisioterapia', faz: 'O dia a dia, com segurança', cor: '#12875f', ic: 'M13 5.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z M11 21l2-6-3-3 1-5 4 3 3 1 M10 12l-1 4-4 4 M11 7L7.5 9 7 12' }
];
export const quem = (id) => EQUIPA.find((e) => e.id === id) || EQUIPA[0];

const PESO = 'O que vale é o limite que o teu médico te deu. Um garrafão de 5 litros pesa cerca de 5 kg. Divide as compras, usa um carrinho e pede ajuda.';
const Q = {
  cervical: {
    neurocirurgia: [
      ['Para que servem o cilindro e a placa?', 'O cilindro, a que os médicos chamam caixa, ocupa o lugar do disco que foi tirado e mantém a distância entre as vértebras. A placa, presa com parafusos, segura tudo enquanto o osso cresce e as une. O objetivo é que as duas vértebras passem a ser uma só.', ['rjah']],
      ['Posso voltar a ter uma hérnia?', 'O disco que foi tirado não volta. O risco está nos discos ao lado, que podem gastar-se com os anos. Numa revisão de vários estudos, cerca de 13 em cada 100 pessoas tiveram queixas por causa deles e cerca de 6 em cada 100 voltaram a ser operadas. Um hospital inglês fala em 20 a 25 em cada 100 com queixas ao fim de dez anos. Esses estudos não dizem que foi o exercício a causá-lo.', ['vizinho', 'uclh']]],
    coluna: [
      ['Porque é que há um limite de peso?', 'Para proteger a união do osso e os discos ao lado. O número muda muito de médico para médico: num inquérito a cirurgiões, 9 de 10 davam um limite a seguir à operação, em média 10 kg, entre 5 e 15. Os autores dizem que há pouca prova científica por trás destes números. ' + PESO, ['limites']],
      ['Como sei se o osso já uniu?', 'Só se vê num exame, e quem operou é que o sabe ler. É uma das perguntas mais importantes, porque um limite que servia para proteger a união pode deixar de ser preciso, ou não.', ['limites']]],
    neurologia: [
      ['Que sinais não podem esperar?', 'Mãos desajeitadas, fraqueza nova nos braços ou nas pernas, falta de equilíbrio, dificuldade em urinar ou em segurar as fezes, ou dormência entre as pernas. Liga 112 ou vai já às urgências.', ['medula']],
      ['Ficou-me dormência ou formigueiro. O que faço?', 'Aponta onde é, quando aparece e se está igual, melhor ou pior. Se está igual há muito tempo, leva a nota à próxima consulta. Se é novo ou está a piorar, fala com quem te operou sem esperar.', ['medula']]],
    desporto: [
      ['Quem é operado à cervical nunca mais faz exercício?', 'Essa não é a regra geral nos estudos que lemos. Num consenso de 34 cirurgiões, houve acordo em deixar voltar atletas ao desporto, mesmo de impacto, depois de uma fusão num só nível. Em muitos outros casos não houve acordo. São atletas, e por isso não se pode passar isto diretamente para outra pessoa.', ['delphi', 'atletas']],
      ['O exercício provoca novas hérnias?', 'Não encontrámos nenhum estudo que prove que o exercício moderado as causa depois de uma fusão. Também não encontrámos nenhum que prove que é inofensivo. Com vários níveis operados há muito poucos dados.', ['vizinho', 'atletas']]],
    fisioterapia: [
      ['O que posso fazer já?', 'O que o teu médico já autorizou, e mais nada de novo. O folheto do hospital RJAH diz que caminhar é a melhor atividade depois desta operação, e que o resto se combina primeiro com o cirurgião. Se caminhar também te foi proibido, pergunta porquê.', ['rjah']],
      ['O que protege o pescoço no dia a dia?', 'Ecrã à altura dos olhos, telemóvel levantado, pausas curtas e nada de cargas acima da cabeça. Os hospitais pedem para não correr, saltar nem fazer desportos de contacto até o cirurgião dizer que sim.', ['devon']]]
  },
  lombar: {
    neurocirurgia: [
      ['Posso voltar a ter uma hérnia?', 'Pode acontecer, no mesmo sítio se o disco não foi todo tirado, ou nos discos ao lado. O teu risco depende do que foi feito e de como estão os outros discos, e isso vê-se nos teus exames.', []]],
    coluna: [
      ['Porque é que há um limite de peso?', 'Para proteger a zona operada. Uma revisão de 2025 sobre restrições depois da cirurgia lombar encontrou só 4 estudos, com pouca certeza, e não chegou a uma conclusão. ' + PESO, ['lomb']]],
    neurologia: [
      ['Que sinais não podem esperar?', 'Dormência entre as pernas ou nas nádegas, dificuldade em urinar ou em segurar as fezes, ou fraqueza nova nas pernas. Liga 112 ou vai já às urgências.', ['cauda']]],
    desporto: [
      ['Posso fazer exercício?', 'A OMS recomenda movimento também a quem tem doenças crónicas ou limitações. O tipo, a quantidade e a altura certa dependem da tua operação, e quem te operou tem de dizer que sim.', ['oms']]],
    fisioterapia: [
      ['O que protege as costas no dia a dia?', 'Dobra os joelhos e não as costas, chega a carga ao corpo e vira-te com os pés em vez de rodar o tronco. ' + PESO, []]]
  },
  geral: {
    neurocirurgia: [['O que devo guardar desta operação?', 'O relatório da operação, o nome do material que ficou no corpo e a data. Junta tudo em Relatórios: serve para qualquer médico que te veja a seguir.', []]],
    coluna: [['E o meu limite de peso?', PESO, []]],
    neurologia: [['Que sinais não podem esperar?', 'Fraqueza nova, dormência entre as pernas, dificuldade em urinar, dor no peito ou falta de ar. Liga 112 ou vai já às urgências.', ['cauda']]],
    desporto: [['Posso fazer exercício?', 'A OMS recomenda movimento também a quem tem doenças crónicas ou limitações. O que muda é a escolha, e essa faz-se com quem te operou.', ['oms']]],
    fisioterapia: [['E se me doer?', 'Até 3 em 10, podes continuar o que já te foi autorizado. De 4 a 6, faz menos. A partir de 7, ou se for uma dor nova, para e fala com o médico.', ['dor']]]
  }
};
export const respostas = (id, zona) => (Q[zona] || Q.geral)[id] || Q.geral[id];

/** O que foi feito, em palavras simples, a partir da ficha. */
export function explica(op) {
  const n = op.niveis?.length ? ` em ${op.niveis.join(' e ')}` : '';
  if (op.zona === 'cervical' && ['caixa', 'placa'].includes(op.montagem)) return { t: `Pela frente do pescoço, tirou-se o disco que estava a apertar${n}. No lugar dele ficou um cilindro${op.montagem === 'placa' ? ', e uma placa com parafusos segura as vértebras' : ''}. Os médicos chamam-lhe discectomia e fusão cervical anterior. Essa parte do pescoço deixa de dobrar, e o resto continua a mexer.`, f: ['rjah'] };
  if (op.montagem === 'parafusos') return { t: `As vértebras${n} foram presas por trás, com parafusos ligados por barras, para se unirem numa só. Essa parte deixa de dobrar, e o resto continua a mexer.`, f: ['fusao'] };
  if (op.zona === 'lombar' && op.montagem !== 'nada') return { t: `Entre as vértebras${n} ficou um cilindro no lugar do disco, para elas se unirem numa só.`, f: ['fusao'] };
  return null;
}

export const OPINIAO = {
  cervical: [
    ['Enquanto não houver nova consulta', 'Cumpre o limite de quem te operou. Essa pessoa viu os teus exames e o teu pescoço por dentro. Não comeces nenhum exercício novo só com base nisto.', []],
    ['O que nos parece', 'Proibir todo o exercício para sempre não é a regra geral no que lemos. O segundo médico pode ter razão em dizer que algum é possível. Mas quem deve dizer qual é quem te operou, ou outro especialista em coluna.', ['delphi', 'atletas', 'limites']],
    ['Porque é que o cirurgião pode ter razão', 'Há motivos fortes para um limite apertado: vários níveis operados, osso que ainda não uniu, medula que sofreu, discos ao lado já gastos, material solto ou osso fraco. A pergunta que resolve isto é: qual destes é o teu caso?', ['vizinho', 'atletas']],
    ['O que não se sabe', 'Os inquéritos são pequenos, os estudos de desporto são em atletas, e num ensaio com exercício ao pescoço os resultados nos nervos foram iguais aos dos cuidados habituais. Ninguém te pode prometer risco zero, nem a mexer nem parado.', ['limites', 'treino']]],
  geral: [
    ['Enquanto não houver nova consulta', 'Vale o limite de quem te operou. Não comeces nada novo só com base nisto.', []],
    ['O que nos parece', 'Ter sido operado não quer dizer ficar parado para sempre: a OMS recomenda movimento também a quem tem limitações. Mas qual, quanto e quando, só quem conhece a tua operação pode dizer.', ['oms']],
    ['Quando dois médicos discordam', 'Pergunta a cada um a razão, e não só a resposta. Dá mais peso a quem operou ou a quem é da especialidade.', []]]
};
export const opiniao = (zona) => OPINIAO[zona] || OPINIAO.geral;
export const PERGUNTAS = {
  cervical: ['O osso já uniu por completo? Em que exame se vê?', 'Como estão os discos ao lado do que foi operado?', 'A medula ficou com alguma lesão?', 'O limite de peso é para sempre, ou pode ser revisto? Porquê este número?', 'Posso caminhar? E bicicleta parada, ou exercícios leves com fisioterapeuta?', 'O que nunca devo fazer, por causa do meu caso em particular?'],
  geral: ['O meu limite de peso é para sempre, ou pode ser revisto?', 'Que exercício posso fazer, e a partir de quando?', 'O que nunca devo fazer, por causa do meu caso em particular?', 'Preciso de algum exame de controlo?']
};
export const perguntas = (zona) => PERGUNTAS[zona] || PERGUNTAS.geral;
