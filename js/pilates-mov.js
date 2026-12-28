// Os movimentos: cada exercício é uma lista de passos. d: segundos a mexer, h: segundos parado, r: respiração, t: frase do treinador, m: músculos.
// «lados: true» faz os dois lados em cada repetição; «lados: 'troca'» faz primeiro um lado e depois o outro.
export const MOV = {
  respirar: { passos: [
    { d: 4, h: .5, r: 'in', t: 'Inspira pelo nariz. Sente as costelas a abrir para os lados.' },
    { d: 6, h: .5, r: 'ex', t: 'Expira devagar pela boca. As costelas fecham.', m: { centro: .7 } },
  ] },
  centro: { passos: [
    { d: 4, r: 'in', t: 'Inspira e deixa a barriga solta.' },
    { d: 3, h: 5, r: 'ex', t: 'Expira e recolhe com suavidade o baixo-ventre, como quem aperta um cinto só um furo.', m: { centro: 1, lado: .5 } },
  ] },
  bacia: { passos: [
    { d: 3.5, r: 'in', t: 'Inspira. As costas ficam na curva natural.' },
    { d: 4, h: 1.5, r: 'ex', t: 'Expira e inclina a bacia: as costas encostam de leve ao tapete.', m: { centro: 1, gluteos: .3 } },
  ] },
  calcanhar: { lados: true, passos: [
    { d: 1.5, r: 'in', t: 'Inspira e prepara. A bacia fica quieta.' },
    { d: 4, h: .4, r: 'ex', t: 'Expira e desliza o calcanhar para longe.', m: { centro: 1, coxa: .4 } },
    { d: 3.5, r: 'in', t: 'Inspira e volta, sempre com o calcanhar no chão.' },
  ] },
  arcos: { passos: [
    { d: 2.5, r: 'in', t: 'Braços para o teto. Inspira.' },
    { d: 4, h: .4, r: 'ex', t: 'Expira e leva os braços para trás, só até as costelas ficarem quietas.', m: { centro: .9, ombros: .7 } },
    { d: 3.5, r: 'in', t: 'Inspira e traz os braços de volta ao teto.' },
  ] },
  tornozelos: { passos: [
    { d: 2, h: .3, r: 'ex', t: 'Estica a ponta dos pés.', m: { gemeos: 1 } },
    { d: 2, h: .3, r: 'in', t: 'Puxa os pés para ti.', m: { coxa: .4 } },
  ] },
  sentado: { passos: [
    { d: 3, r: 'ex', t: 'Solta o ar e relaxa.' },
    { d: 4, h: 3, r: 'in', t: 'Inspira e cresce para o teto, como se um fio te puxasse pela cabeça.', m: { costas: .9, centro: .7 } },
  ] },
  omoplatas: { passos: [
    { d: 3, r: 'in', t: 'Inspira. Ombros longe das orelhas.' },
    { d: 3, h: 3, r: 'ex', t: 'Expira e abre os antebraços. As omoplatas aproximam-se e descem.', m: { ombros: 1, costas: .4 } },
  ] },
  marcha: { lados: true, passos: [
    { d: 1.5, r: 'in', t: 'Inspira e cresce.' },
    { d: 2.5, h: .8, r: 'ex', t: 'Expira e levanta um pé do chão, sem inclinar o tronco.', m: { centro: 1, coxa: .7 } },
    { d: 2.2, r: 'in', t: 'Pousa devagar.' },
  ] },
  joelho: { lados: true, passos: [
    { d: 1.2, r: 'in', t: 'Inspira.' },
    { d: 3, h: 2, r: 'ex', t: 'Expira e estica o joelho, com o pé puxado para ti.', m: { coxa: 1 } },
    { d: 3, r: 'in', t: 'Desce sem pressa.' },
  ] },
  dobra: { lados: true, passos: [
    { d: 2, r: 'in', t: 'Inspira. Bacia pesada no tapete.' },
    { d: 3.5, h: .8, r: 'ex', t: 'Expira e levanta a perna até o joelho ficar por cima da anca.', m: { centro: 1, coxa: .4 } },
    { d: 3.5, r: 'in', t: 'Inspira e pousa o pé, sem que as costas se mexam.' },
  ] },
  ponte: { passos: [
    { d: 2, r: 'in', t: 'Inspira. Pés firmes no chão.' },
    { d: 4, h: 2, r: 'ex', t: 'Expira, aperta os glúteos e sobe a bacia até joelhos, ancas e ombros ficarem em linha.', m: { gluteos: 1, posterior: .7, centro: .6 } },
    { d: 4, r: 'in', t: 'Inspira e desce devagar, com as costas direitas.' },
  ] },
  ostra: { lados: 'troca', passos: [
    { d: 1.5, r: 'in', t: 'Inspira. Uma anca por cima da outra.' },
    { d: 3, h: 1, r: 'ex', t: 'Expira e abre o joelho de cima, com os pés juntos.', m: { gluteos: 1, centro: .4 } },
    { d: 3, r: 'in', t: 'Fecha devagar, sem rodar a bacia.' },
  ] },
  lateral: { lados: 'troca', passos: [
    { d: 1.5, r: 'in', t: 'Inspira e alonga a perna de cima.' },
    { d: 3, h: 1, r: 'ex', t: 'Expira e sobe a perna até à altura da anca, pé virado para a frente.', m: { gluteos: 1, lado: .5 } },
    { d: 3, r: 'in', t: 'Desce com controlo.' },
  ] },
  deslizar: { lados: true, passos: [
    { d: 1.5, r: 'in', t: 'Inspira. Costas compridas, como uma mesa.' },
    { d: 3.5, h: 1, r: 'ex', t: 'Expira e desliza um pé para trás pelo tapete.', m: { centro: 1, gluteos: .6 } },
    { d: 3.2, r: 'in', t: 'Inspira e recolhe o joelho.' },
  ] },
  gato: { passos: [
    { d: 4, h: .5, r: 'in', t: 'Inspira e volta às costas direitas.' },
    { d: 4.5, h: .8, r: 'ex', t: 'Expira e arredonda as costas para o teto, com suavidade.', m: { centro: 1, costas: .6 } },
  ] },
  levantar: { passos: [
    { d: 1.6, r: 'in', t: 'Inspira. Pés debaixo dos joelhos.' },
    { d: 1.8, r: 'in', t: 'Inclina o tronco para a frente, a partir das ancas.' },
    { d: 2.4, h: .8, r: 'ex', t: 'Expira, empurra o chão e levanta-te.', m: { coxa: 1, gluteos: .9, centro: .4 } },
    { d: 2.4, r: 'in', t: 'Leva as ancas para trás', m: { coxa: 1, gluteos: .7 } },
    { d: 1.2, r: 'in', t: 'e senta-te devagar.' },
  ] },
  bicos: { passos: [
    { d: 1.2, r: 'in', t: 'Inspira e cresce.' },
    { d: 2.5, h: 1.5, r: 'ex', t: 'Expira e sobe os calcanhares, com o peso nos dedos grandes.', m: { gemeos: 1, gluteos: .4 } },
    { d: 3.2, r: 'in', t: 'Desce devagar, a contar até três.' },
  ] },
  parede: { passos: [
    { d: 3.5, r: 'in', t: 'Inspira. Cotovelos em baixo, costas encostadas.', m: { ombros: .8 } },
    { d: 4, h: .6, r: 'ex', t: 'Expira e desliza os braços pela parede acima, sem levantar as costelas.', m: { ombros: 1, centro: .6, costas: .4 } },
  ] },
  ave: { lados: true, passos: [
    { d: 1.5, r: 'in', t: 'Inspira. Costas compridas.' },
    { d: 3.5, h: 2, r: 'ex', t: 'Expira e estica uma perna para trás e o braço contrário para a frente.', m: { costas: 1, gluteos: .9, centro: .9, ombros: .5 } },
    { d: 3.2, r: 'in', t: 'Inspira e volta sem perder o equilíbrio.' },
  ] },
  inseto: { lados: true, passos: [
    { d: 2, r: 'in', t: 'Inspira. Joelhos por cima das ancas, mãos para o teto.', m: { centro: .7 } },
    { d: 4, h: .5, r: 'ex', t: 'Expira e afasta a perna e o braço contrário, com as costas quietas.', m: { centro: 1, coxa: .5, lado: .5 } },
    { d: 3.2, r: 'in', t: 'Inspira e volta ao meio.', m: { centro: .7 } },
  ] },
  marchaponte: { lados: true, passos: [
    { d: 1.8, r: 'in', t: 'Inspira lá em cima. Bacia nivelada.', m: { gluteos: .9, posterior: .6, centro: .6 } },
    { d: 2.6, h: .8, r: 'ex', t: 'Expira e levanta um pé, sem deixar a anca cair.', m: { gluteos: 1, posterior: .8, centro: 1 } },
    { d: 2.4, r: 'in', t: 'Pousa devagar.', m: { gluteos: .9, posterior: .6, centro: .6 } },
  ] },
  natacao: { lados: true, passos: [
    { d: 1.8, r: 'in', t: 'Inspira. Testa apoiada, pescoço comprido.' },
    { d: 3, h: 1.2, r: 'ex', t: 'Expira e levanta só um pouco a perna e o braço contrário.', m: { costas: 1, gluteos: .9, ombros: .6 } },
    { d: 2.8, r: 'in', t: 'Desce com suavidade.' },
  ] },
  pranchajoelhos: { passos: [
    { d: 4, r: 'in', t: 'Respira. Cotovelos por baixo dos ombros.', m: { centro: 1, ombros: .6 } },
    { d: 5, r: 'ex', t: 'Afasta o chão. Ombros, ancas e joelhos em linha.', m: { centro: 1, lado: .7, ombros: .8 } },
  ] },
  ladojoelhos: { lados: 'troca', passos: [
    { d: 2, r: 'in', t: 'Inspira. Cotovelo por baixo do ombro.' },
    { d: 3, h: 3, r: 'ex', t: 'Expira e levanta a anca, até o corpo ficar em linha.', m: { lado: 1, centro: .7, gluteos: .7, ombros: .5 } },
    { d: 2.8, r: 'in', t: 'Desce devagar.' },
  ] },
  agachamento: { passos: [
    { d: 3, h: .6, r: 'in', t: 'Inspira, leva as ancas para trás e dobra pouco os joelhos.', m: { coxa: 1, gluteos: .8, centro: .5 } },
    { d: 2.8, h: .5, r: 'ex', t: 'Expira, empurra o chão e cresce.', m: { gluteos: 1, coxa: .7 } },
  ] },
  equilibrio: { lados: true, passos: [
    { d: 2, r: 'in', t: 'Inspira e passa o peso para uma perna.' },
    { d: 2, h: 8, r: 'ex', t: 'Levanta o outro pé e fica alto. As mãos só tocam na cadeira.', m: { gluteos: 1, gemeos: .8, centro: .6 } },
    { d: 2, r: 'in', t: 'Pousa o pé.' },
  ] },
  cem: { passos: [
    { d: .5, r: 'in', t: 'Inspira em cinco batidas.', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'in', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', t: 'Expira em cinco batidas.', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
    { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } },
  ] },
  circulos: { lados: true, passos: [
    { d: .62, r: 'in', t: 'Desenha um círculo pequeno com a perna. Inspira na metade', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'in', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'in', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'in', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'in', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'in', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'ex', t: 'e expira na outra. A bacia não se mexe.', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'ex', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'ex', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'ex', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'ex', m: { centro: 1, coxa: .7 } },
    { d: .62, r: 'ex', m: { centro: 1, coxa: .7 } },
  ] },
  estica: { lados: true, passos: [
    { d: 1.6, r: 'in', t: 'Inspira ao meio. Cabeça pousada.', m: { centro: .8 } },
    { d: 2.6, h: .5, r: 'ex', t: 'Expira e estica uma perna em diagonal.', m: { centro: 1, coxa: .6 } },
  ] },
  prancha: { passos: [
    { d: 4, r: 'in', t: 'Respira. Corpo comprido, da cabeça aos calcanhares.', m: { centro: 1, ombros: .6, coxa: .5 } },
    { d: 5, r: 'ex', t: 'Barriga recolhida, glúteos firmes.', m: { centro: 1, lado: .7, gluteos: .7, ombros: .7, coxa: .6 } },
  ] },
  rodar: { lados: true, passos: [
    { d: 2.5, r: 'in', t: 'Inspira e cresce.' },
    { d: 3.5, h: .6, r: 'ex', t: 'Expira e roda o peito, sem mexer a bacia. Só até onde é confortável.', m: { lado: 1, costas: .5 } },
    { d: 3, r: 'in', t: 'Inspira e volta ao centro.' },
  ] },
  posterior: { lados: true, passos: [
    { d: 3, r: 'in', t: 'Inspira, com as mãos atrás da coxa.' },
    { d: 4, h: 14, r: 'ex', t: 'Expira e estica o joelho devagar, até sentir a parte de trás da coxa. Fica e respira.', m: { posterior: 1 } },
  ] },
  crianca: { passos: [
    { d: 2.5, r: 'in', t: 'Inspira de gatas.' },
    { d: 5, h: 14, r: 'ex', t: 'Expira e leva as ancas para trás. Fica e respira para as costas.', m: { costas: .8 } },
  ] },
  isquio: { lados: true, passos: [
    { d: 3, r: 'in', t: 'Inspira e cresce, com uma perna esticada.' },
    { d: 4, h: 14, r: 'ex', t: 'Expira e inclina-te pelas ancas, com as costas direitas. Fica e respira.', m: { posterior: 1 } },
  ] },
};

/** Os passos com a hora a que começam, e a duração de uma repetição (com os dois lados, quando é o caso). */
export function guiao(id) {
  const m = MOV[id]; let passos = m.passos.map((k) => ({ d: k.d, h: k.h || 0, r: k.r || '', t: k.t || '' }));
  if (m.lados === true) passos = passos.concat(passos.map((k) => ({ ...k, lado: 2 })));
  let dur = 0; for (const k of passos) { k.t0 = dur; dur += k.d + k.h; } return { passos, dur };
}
