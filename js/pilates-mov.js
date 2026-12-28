// Os movimentos: cada exercício é uma lista de passos (segundos, respiração, frase do treinador, posição).
// Medidas em metros e graus. De costas, de lado e de gatas a cabeça fica para -z.
const DUAS = (f) => ({ L: f(1), R: f(-1) });
const pernas = (f) => { const d = DUAS(f); return { pL: d.L, pR: d.R }; };
const bracos = (f) => { const d = DUAS(f); return { bL: d.L, bR: d.R }; };

// ---------- posições de partida ----------
const PE_CHAO = (s, z = .42) => ({ ik: [s * .125, .075, z], jo: [0, 1, .15], pd: [s * .06, 0, 1], pu: [0, 1, 0] });
const MAO_LADO = (s) => ({ ik: [s * .29, .040, -.03], fd: [s * .08, 0, 1], pn: [0, -1, 0], co: [s, .05, 0] });
const COSTAS = { p: [0, .1, 0], pe: 4, cab: 6, ...pernas((s) => PE_CHAO(s)), ...bracos(MAO_LADO) }; // de costas, joelhos dobrados
const MESA = (s) => ({ ik: [s * .115, .55, .43], jo: [0, 1, -.2], pd: [0, .25, 1], pu: [0, 1, -.25] }); // perna no ar, joelho a 90 graus
const ALM = { t: 'almofada', p: [0, 0, -.70], w: .42, h: .035, d: .26 };
const GATAS = { p: [0, .5, 0], pe: -4, cab: -8, ...pernas(() => ({ f: 90, a: 1, r: 0, j: 90, p: 72 })), ...bracos((s) => ({ ik: [-s * .19, .034, -.53], fd: [-s * .05, 0, -1], pn: [0, -1, 0], co: [-s * .8, 0, .7] })) };
const LADO = { p: [0, .16, 0], sl: -4, cl: 12, pp: { a: 0, r: 0, p: 10 }, pL: { f: 45, j: 85 }, pR: { f: 45, j: 85 },
  bR: { f: 165, a: 4, c: 8, m: 0, g: 30 }, bL: { ik: [-.27, .055, -.36], fd: [-.3, 0, -1], pn: [0, -1, 0], co: [0, 1, .5] } };
const DE_PE = { p: [0, .93, 0], ...pernas((s) => ({ ik: [s * .115, .075, 0], jo: [s * .1, 0, 1], pd: [s * .1, 0, 1] })), ...bracos(() => ({ f: 3, a: 9, c: 10, m: 10 })) };
const SENTADO = { p: [0, .56, -.04], ...pernas((s) => ({ ik: [s * .13, .075, .37], jo: [0, 1, 1], pd: [s * .08, 0, 1] })), ...bracos((s) => ({ ik: [s * .15, .60, .24], fd: [-s * .1, -.12, 1], pn: [0, -1, 0], co: [s * .8, -.4, -.6] })) };
const CADEIRA = { t: 'cadeira', p: [0, 0, 0] };
const PRONO = { p: [0, .1, 0], pe: -7, cab: 2, pp: { f: -1, a: 5, r: 4, j: 3, p: 62 }, ...bracos((s) => ({ ik: [-s * .30, .05, -.80], fd: [-s * .02, 0, -1], pn: [0, -1, 0], co: [-s, 0, .3] })) };

const camDeitado = { az: 62, el: 20, alvo: [0, .22, -.05], raio: .98 };
const camGatas = { az: 66, el: 14, alvo: [0, .30, -.08], raio: .86 };
const camPe = { az: 42, el: 8, alvo: [0, .86, 0], raio: 1.0 };
const camSentado = { az: 48, el: 10, alvo: [0, .66, .06], raio: .82 };

export const MOV = {
  // ---------- 1. Despertar ----------
  respirar: { base: 'supino', cam: camDeitado, coisas: [ALM], ini: { ...COSTAS, ...bracos((s) => ({ ik: [s * .235, .205, -.235], fd: [-s * .85, .10, -.35], pn: [-s * .25, -1, 0], co: [s, -.15, .15], g: 34 })) },
    passos: [{ d: 4, h: .5, r: 'in', t: 'Inspira pelo nariz. Sente as costelas a abrir para os lados.' }, { d: 6, h: .5, r: 'ex', t: 'Expira devagar pela boca. As costelas fecham.', m: { centro: .7 } }] },
  centro: { base: 'supino', cam: camDeitado, coisas: [ALM], ini: { ...COSTAS, ...bracos((s) => ({ ik: [s * .235, .185, -.05], fd: [-s * .9, .02, .10], pn: [0, -1, 0], co: [s, -.1, -.2], g: 34 })) },
    passos: [{ d: 4, r: 'in', t: 'Inspira e deixa a barriga solta.' }, { d: 3, h: 5, r: 'ex', t: 'Expira e recolhe com suavidade o baixo-ventre, como quem aperta um cinto só um furo.', m: { centro: 1, lado: .5 } }] },
  bacia: { base: 'supino', cam: camDeitado, coisas: [ALM], ini: COSTAS,
    passos: [{ d: 3.5, r: 'in', t: 'Inspira. As costas ficam na curva natural.', p: { rx: 3, lo: -4 } }, { d: 4, h: 1.5, r: 'ex', t: 'Expira e inclina a bacia: as costas encostam de leve ao tapete.', p: { rx: -9, lo: 9 }, m: { centro: 1, gluteos: .3 } }] },
  calcanhar: { base: 'supino', lados: true, cam: camDeitado, coisas: [ALM], ini: COSTAS,
    passos: [{ d: 1.5, r: 'in', t: 'Inspira e prepara. A bacia fica quieta.' }, { d: 4, h: .4, r: 'ex', t: 'Expira e desliza o calcanhar para longe.', p: { pL: { ik: [.135, .078, .860], pd: [.06, .55, .8], pu: [0, .8, -.55] } }, m: { centro: 1, coxa: .4 } }, { d: 3.5, r: 'in', t: 'Inspira e volta, sempre com o calcanhar no chão.' }] },
  arcos: { base: 'supino', cam: { ...camDeitado, alvo: [0, .28, -.12], raio: 1.02 }, coisas: [ALM], ini: { ...COSTAS, ...bracos(() => ({ f: 86, a: 2, r: 0, c: 4, m: 20, g: 18 })) },
    passos: [{ d: 2.5, r: 'in', t: 'Braços para o teto. Inspira.' }, { d: 4, h: .4, r: 'ex', t: 'Expira e leva os braços para trás, só até as costelas ficarem quietas.', p: bracos(() => ({ f: 150, a: 6 })), m: { centro: .9, ombros: .7 } }, { d: 3.5, r: 'in', t: 'Inspira e traz os braços de volta ao teto.' }] },
  tornozelos: { base: 'supino', cam: { ...camDeitado, az: 58, alvo: [0, .2, .1], raio: 1.05 }, coisas: [ALM], ini: { ...COSTAS, ...pernas(() => ({ f: 4, a: 5, r: 8, j: 3, p: 36 })) },
    passos: [{ d: 2, h: .3, r: 'ex', t: 'Estica a ponta dos pés.', p: {}, m: { gemeos: 1 } }, { d: 2, h: .3, r: 'in', t: 'Puxa os pés para ti.', p: pernas(() => ({ p: -14 })), m: { coxa: .4 } }] },
  sentado: { base: 'pe', ap: 'bacia', alto: .452, tapete: false, cam: camSentado, coisas: [CADEIRA], ini: { ...SENTADO, to: 14, pe: 10, cab: 4, rx: 6 },
    passos: [{ d: 3, r: 'ex', t: 'Solta o ar e relaxa.' }, { d: 4, h: 3, r: 'in', t: 'Inspira e cresce para o teto, como se um fio te puxasse pela cabeça.', p: { to: -3, pe: -2, cab: 3, rx: 0 }, m: { costas: .9, centro: .7 } }] },
  omoplatas: { base: 'pe', ap: 'bacia', alto: .452, tapete: false, cam: { ...camSentado, az: 150, el: 12 }, coisas: [{ t: 'banco' }], ini: { ...SENTADO, ...bracos(() => ({ f: 22, a: 14, r: 0, c: 88, m: 0, g: 40 })) },
    passos: [{ d: 3, r: 'in', t: 'Inspira. Ombros longe das orelhas.' }, { d: 3, h: 3, r: 'ex', t: 'Expira e abre os antebraços. As omoplatas aproximam-se e descem.', p: { to: -4, ...bracos(() => ({ f: 4, a: 16, r: 48, o: -4 })) }, m: { ombros: 1, costas: .4 } }] },
  marcha: { base: 'pe', ap: 'bacia', alto: .452, lados: true, tapete: false, cam: camSentado, coisas: [CADEIRA], ini: SENTADO,
    passos: [{ d: 1.5, r: 'in', t: 'Inspira e cresce.' }, { d: 2.5, h: .8, r: 'ex', t: 'Expira e levanta um pé do chão, sem inclinar o tronco.', p: { pL: { ik: [.13, .23, .38] } }, m: { centro: 1, coxa: .7 } }, { d: 2.2, r: 'in', t: 'Pousa devagar.' }] },
  joelho: { base: 'pe', ap: 'bacia', alto: .452, lados: true, tapete: false, cam: { ...camSentado, alvo: [0, .62, .2], raio: .88 }, coisas: [CADEIRA], ini: SENTADO,
    passos: [{ d: 1.2, r: 'in', t: 'Inspira.' }, { d: 3, h: 2, r: 'ex', t: 'Expira e estica o joelho, com o pé puxado para ti.', p: { pL: { ik: [.13, .46, .79], jo: [0, 1, .3], pd: [.05, 1, .15], pu: [0, .15, -1] } }, m: { coxa: 1 } }, { d: 3, r: 'in', t: 'Desce sem pressa.' }] },

  // ---------- 2. Controlo ----------
  dobra: { base: 'supino', lados: true, cam: camDeitado, coisas: [ALM], ini: COSTAS,
    passos: [{ d: 2, r: 'in', t: 'Inspira. Bacia pesada no tapete.' }, { d: 3.5, h: .8, r: 'ex', t: 'Expira e levanta a perna até o joelho ficar por cima da anca.', p: { pL: MESA(1) }, m: { centro: 1, coxa: .4 } }, { d: 3.5, r: 'in', t: 'Inspira e pousa o pé, sem que as costas se mexam.' }] },
  ponte: { base: 'supino', ap: 'omoplatas', cam: { ...camDeitado, alvo: [0, .26, -.05] }, coisas: [], ini: { ...COSTAS },
    passos: [{ d: 2, r: 'in', t: 'Inspira. Pés firmes no chão.' }, { d: 4, h: 2, r: 'ex', t: 'Expira, aperta os glúteos e sobe a bacia até joelhos, ancas e ombros ficarem em linha.', p: { p: [0, .3, -.045], rx: -27, lo: 2, to: 8, pe: 14, cab: 4 }, m: { gluteos: 1, posterior: .7, centro: .6 } }, { d: 4, r: 'in', t: 'Inspira e desce devagar, com as costas direitas.' }] },
  ostra: { base: 'lado', ap: ['bacia', 'joelhoR'], lados: 'troca', cam: { az: -58, el: 22, alvo: [0, .2, -.1], raio: .98 }, coisas: [{ t: 'almofada', p: [0, 0, -.72], w: .3, h: .11, d: .26 }], ini: LADO,
    passos: [{ d: 1.5, r: 'in', t: 'Inspira. Uma anca por cima da outra.' }, { d: 3, h: 1, r: 'ex', t: 'Expira e abre o joelho de cima, com os pés juntos.', p: { pL: { f: 45, a: 27, r: 30, j: 85 } }, m: { gluteos: 1, centro: .4 } }, { d: 3, r: 'in', t: 'Fecha devagar, sem rodar a bacia.' }] },
  lateral: { base: 'lado', ap: ['bacia', 'joelhoR'], lados: 'troca', cam: { az: -58, el: 22, alvo: [0, .22, .02], raio: 1.06 }, coisas: [{ t: 'almofada', p: [0, 0, -.72], w: .3, h: .11, d: .26 }], ini: { ...LADO, pL: { f: -2, j: 2, a: -3, p: 0 } },
    passos: [{ d: 1.5, r: 'in', t: 'Inspira e alonga a perna de cima.' }, { d: 3, h: 1, r: 'ex', t: 'Expira e sobe a perna até à altura da anca, pé virado para a frente.', p: { pL: { a: 24 } }, m: { gluteos: 1, lado: .5 } }, { d: 3, r: 'in', t: 'Desce com controlo.' }] },
  deslizar: { base: 'quatro', ap: 'joelhoR', lados: true, cam: { ...camGatas, alvo: [0, .30, .05], raio: .98 }, ini: { ...GATAS, pL: { ik: [-.118, .062, .45], jo: [0, -1, -.6], pd: [0, -.05, 1], pu: [0, -1, 0], d: 0 } },
    passos: [{ d: 1.5, r: 'in', t: 'Inspira. Costas compridas, como uma mesa.' }, { d: 3.5, h: 1, r: 'ex', t: 'Expira e desliza um pé para trás pelo tapete.', p: { pL: { ik: [-.118, .150, .775], pd: [0, -1, .08], pu: [0, -.08, -1], d: 55 } }, m: { centro: 1, gluteos: .6 } }, { d: 3.2, r: 'in', t: 'Inspira e recolhe o joelho.' }] },
  gato: { base: 'quatro', ap: 'joelhos', cam: camGatas, ini: GATAS,
    passos: [{ d: 4, h: .5, r: 'in', t: 'Inspira e volta às costas direitas.', p: {} }, { d: 4.5, h: .8, r: 'ex', t: 'Expira e arredonda as costas para o teto, com suavidade.', p: { rx: -9, lo: 17, to: 20, pe: 10, cab: 4, ...pernas(() => ({ f: 81, j: 90 })) }, m: { centro: 1, costas: .6 } }] },
  levantar: { base: 'pe', ap: null, tapete: false, cam: { az: 58, el: 8, alvo: [0, .80, .12], raio: 1.02 }, coisas: [CADEIRA], ini: { ...SENTADO, p: [0, .565, .02], ...pernas((s) => ({ ik: [s * .14, .075, .27], jo: [s * .1, 1, 1], pd: [s * .1, 0, 1] })), ...bracos(() => ({ f: 78, a: 4, c: 10, m: 60, g: 20 })) },
    passos: [{ d: 1.6, r: 'in', t: 'Inspira. Pés debaixo dos joelhos.' }, { d: 1.8, r: 'in', t: 'Inclina o tronco para a frente, a partir das ancas.', p: { rx: 34, pe: -10, p: [0, .58, .06], ...bracos(() => ({ f: 100 })) } }, { d: 2.4, h: .8, r: 'ex', t: 'Expira, empurra o chão e levanta-te.', p: { p: [0, .925, .27], rx: 0, ...bracos(() => ({ f: 10, a: 8 })) }, m: { coxa: 1, gluteos: .9, centro: .4 } }, { d: 2.4, r: 'in', t: 'Leva as ancas para trás', p: { p: [0, .62, .045], rx: 34, pe: -10, ...bracos(() => ({ f: 100 })) }, m: { coxa: 1, gluteos: .7 } }, { d: 1.2, r: 'in', t: 'e senta-te devagar.' }] },
  bicos: { base: 'pe', ap: null, tapete: false, cam: { ...camPe, az: 55, alvo: [0, .84, .15], raio: 1.02 }, coisas: [{ t: 'cadeira', p: [0, 0, .71] }], ini: { ...DE_PE, p: [0, .925, 0], ...bracos((s) => ({ ik: [s * .165, .938, .385], fd: [-s * .1, -.12, 1], pn: [0, -1, -.2], co: [s * .5, -.7, -.5], g: 40 })) },
    passos: [{ d: 1.2, r: 'in', t: 'Inspira e cresce.' }, { d: 2.5, h: 1.5, r: 'ex', t: 'Expira e sobe os calcanhares, com o peso nos dedos grandes.', p: { p: [0, 1.0, .035], ...pernas((s) => ({ ik: [s * .115, .155, .045], pd: [s * .1, -.62, .78], pu: [0, .78, .62], d: 38 })) }, m: { gemeos: 1, gluteos: .4 } }, { d: 3.2, r: 'in', t: 'Desce devagar, a contar até três.' }] },
  parede: { base: 'pe', ap: null, tapete: false, cam: { az: 36, el: 8, alvo: [0, .94, 0], raio: 1.12 }, coisas: [{ t: 'parede', p: [0, 0, -.165] }], ini: { ...DE_PE, p: [0, .905, 0], ...pernas((s) => ({ ik: [s * .13, .075, .14], jo: [s * .1, 0, 1], pd: [s * .1, 0, 1] })), ...bracos((s) => ({ ik: [s * .40, 1.52, -.075], fd: [s * .05, 1, 0], pn: [0, 0, 1], co: [s * .6, -1, -.1], g: 24 })) },
    passos: [{ d: 3.5, r: 'in', t: 'Inspira. Cotovelos em baixo, costas encostadas.', m: { ombros: .8 } }, { d: 4, h: .6, r: 'ex', t: 'Expira e desliza os braços pela parede acima, sem levantar as costelas.', p: bracos((s) => ({ ik: [s * .30, 1.83, -.075] })), m: { ombros: 1, centro: .6, costas: .4 } }] },

  // ---------- 3. Força ----------
  ave: { base: 'quatro', ap: 'joelhoR', lados: true, cam: { ...camGatas, alvo: [0, .34, -.08], raio: 1.05 }, ini: GATAS,
    passos: [{ d: 1.5, r: 'in', t: 'Inspira. Costas compridas.' }, { d: 3.5, h: 2, r: 'ex', t: 'Expira e estica uma perna para trás e o braço contrário para a frente.', p: { pL: { f: 3, j: 2, p: 38 }, bR: { ik: [.20, .53, -.98], fd: [0, .02, -1], pn: [-1, 0, 0], co: [.6, -.5, .2] } }, m: { costas: 1, gluteos: .9, centro: .9, ombros: .5 } }, { d: 3.2, r: 'in', t: 'Inspira e volta sem perder o equilíbrio.' }] },
  inseto: { base: 'supino', lados: true, cam: { ...camDeitado, alvo: [0, .3, -.02], raio: 1.05 }, coisas: [], ini: { ...COSTAS, ...pernas(MESA), ...bracos(() => ({ f: 88, a: 0, c: 4, m: 20, g: 18 })) },
    passos: [{ d: 2, r: 'in', t: 'Inspira. Joelhos por cima das ancas, mãos para o teto.', m: { centro: .7 } }, { d: 4, h: .5, r: 'ex', t: 'Expira e afasta a perna e o braço contrário, com as costas quietas.', p: { pL: { ik: [.13, .26, .80], jo: [0, 1, .1], pd: [0, .45, 1], pu: [0, 1, -.45] }, bR: { f: 152, a: 4 } }, m: { centro: 1, coxa: .5, lado: .5 } }, { d: 3.2, r: 'in', t: 'Inspira e volta ao meio.', m: { centro: .7 } }] },
  marchaponte: { base: 'supino', ap: 'omoplatas', lados: true, cam: { ...camDeitado, alvo: [0, .28, -.02] }, ini: { ...COSTAS, p: [0, .3, -.045], rx: -27, lo: 2, to: 8, pe: 14, cab: 4 },
    passos: [{ d: 1.8, r: 'in', t: 'Inspira lá em cima. Bacia nivelada.', m: { gluteos: .9, posterior: .6, centro: .6 } }, { d: 2.6, h: .8, r: 'ex', t: 'Expira e levanta um pé, sem deixar a anca cair.', p: { pL: { ik: [.12, .42, .34], pd: [0, .1, 1] } }, m: { gluteos: 1, posterior: .8, centro: 1 } }, { d: 2.4, r: 'in', t: 'Pousa devagar.', m: { gluteos: .9, posterior: .6, centro: .6 } }] },
  natacao: { base: 'prono', ap: ['bacia', 'costas'], lados: true, cam: { az: 62, el: 16, alvo: [0, .12, -.08], raio: 1.12 }, coisas: [{ t: 'almofada', p: [0, 0, -.69], w: .24, h: .02, d: .15 }], ini: PRONO,
    passos: [{ d: 1.8, r: 'in', t: 'Inspira. Testa apoiada, pescoço comprido.' }, { d: 3, h: 1.2, r: 'ex', t: 'Expira e levanta só um pouco a perna e o braço contrário.', p: { pL: { f: -9 }, bR: { ik: [.29, .17, -.80] } }, m: { costas: 1, gluteos: .9, ombros: .6 } }, { d: 2.8, r: 'in', t: 'Desce com suavidade.' }] },
  pranchajoelhos: { base: 'prono', ap: null, cam: { az: 66, el: 12, alvo: [0, .22, -.08], raio: .95 }, ini: { p: [0, .172, 0], rx: -16, lo: 2, pe: 2, cab: -2, ...pernas(() => ({ f: 0, a: 3, r: 0, j: 38, p: 50 })), ...bracos((s) => ({ ik: [-s * .16, .045, -.75], fd: [0, 0, -1], pn: [0, -1, 0], co: [-s * .15, -1, .1] })) },
    passos: [{ d: 4, r: 'in', t: 'Respira. Cotovelos por baixo dos ombros.', m: { centro: 1, ombros: .6 } }, { d: 5, r: 'ex', t: 'Afasta o chão. Ombros, ancas e joelhos em linha.', p: { to: 2 }, m: { centro: 1, lado: .7, ombros: .8 } }] },
  ladojoelhos: { base: 'lado', ap: null, lados: 'troca', cam: { az: -60, el: 14, alvo: [0, .24, -.12], raio: .92 }, ini: { ...LADO, p: [0, .225, 0], rz: -4, sl: -28, cl: 8, pL: { f: 8, j: 82 }, pR: { f: 8, j: 82 }, bR: { ik: [-.25, .045, -.46], fd: [-1, 0, -.1], pn: [0, -1, 0], co: [.2, -1, 0] }, bL: { f: 2, a: 4, c: 8, m: 0 } },
    passos: [{ d: 2, r: 'in', t: 'Inspira. Cotovelo por baixo do ombro.' }, { d: 3, h: 3, r: 'ex', t: 'Expira e levanta a anca, até o corpo ficar em linha.', p: { p: [0, .355, 0], rz: -20, sl: -4, cl: 2 }, m: { lado: 1, centro: .7, gluteos: .7, ombros: .5 } }, { d: 2.8, r: 'in', t: 'Desce devagar.' }] },
  agachamento: { base: 'pe', ap: null, cam: { ...camPe, az: 52 }, ini: { ...DE_PE, p: [0, .925, 0], ...pernas((s) => ({ ik: [s * .15, .075, 0], jo: [s * .25, 0, 1], pd: [s * .22, 0, 1] })), ...bracos(() => ({ f: 12, a: 8 })) },
    passos: [{ d: 3, h: .6, r: 'in', t: 'Inspira, leva as ancas para trás e dobra pouco os joelhos.', p: { p: [0, .80, -.12], rx: 26, pe: -8, cab: -4, ...bracos(() => ({ f: 92, a: 4, c: 8, m: 60 })) }, m: { coxa: 1, gluteos: .8, centro: .5 } }, { d: 2.8, h: .5, r: 'ex', t: 'Expira, empurra o chão e cresce.', m: { gluteos: 1, coxa: .7 } }] },
  equilibrio: { base: 'pe', ap: null, lados: true, tapete: false, cam: { ...camPe, az: 46, alvo: [0, .84, .15], raio: 1.02 }, coisas: [{ t: 'cadeira', p: [0, 0, .71] }], ini: { ...DE_PE, p: [0, .93, 0], ...bracos((s) => ({ ik: [s * .165, .938, .385], fd: [-s * .1, -.12, 1], pn: [0, -1, -.2], co: [s * .5, -.7, -.5], g: 40 })) },
    passos: [{ d: 2, r: 'in', t: 'Inspira e passa o peso para uma perna.', p: { p: [-.07, .93, 0] } }, { d: 2, h: 8, r: 'ex', t: 'Levanta o outro pé e fica alto. As mãos só tocam na cadeira.', p: { p: [-.095, .93, 0], pL: { ik: [.10, .26, -.10], pd: [.1, -.35, 1], pu: [0, 1, .35] } }, m: { gluteos: 1, gemeos: .8, centro: .6 } }, { d: 2, r: 'in', t: 'Pousa o pé.' }] },

  // ---------- 4. Fluidez ----------
  cem: { base: 'supino', cam: { ...camDeitado, alvo: [0, .28, 0] }, coisas: [ALM], ini: { ...COSTAS, ...pernas(MESA), ...bracos(() => ({ f: 4, a: 15, c: 2, m: 80, g: 12 })) },
    passos: [...[0, 1, 2, 3, 4].flatMap((i) => [{ d: .5, r: 'in', t: i ? '' : 'Inspira em cinco batidas.', p: bracos(() => ({ f: 17 })), m: { centro: 1, ombros: .4 } }, { d: .5, r: 'in', m: { centro: 1, ombros: .4 } }]), ...[0, 1, 2, 3, 4].flatMap((i) => [{ d: .5, r: 'ex', t: i ? '' : 'Expira em cinco batidas.', p: bracos(() => ({ f: 17 })), m: { centro: 1, ombros: .4 } }, { d: .5, r: 'ex', m: { centro: 1, ombros: .4 } }])] },
  circulos: { base: 'supino', lados: true, cam: { ...camDeitado, alvo: [0, .38, .05], raio: 1.05 }, coisas: [ALM], ini: { ...COSTAS, pL: { f: 72, a: 2, r: 0, j: 14, p: 25 } },
    passos: [...Array.from({ length: 12 }, (_, i) => { const a = (i + 1) / 12 * Math.PI * 2; return { d: .62, s: 1, r: i < 6 ? 'in' : 'ex', t: i === 0 ? 'Desenha um círculo pequeno com a perna. Inspira na metade' : i === 6 ? 'e expira na outra. A bacia não se mexe.' : '', p: { pL: { f: 72 - 12 * (1 - Math.cos(a)) / 1.4, a: 2 + 13 * Math.sin(a) } }, m: { centro: 1, coxa: .7 } }; })] },
  estica: { base: 'supino', lados: true, cam: { ...camDeitado, alvo: [0, .3, .05], raio: 1.05 }, coisas: [ALM], ini: { ...COSTAS, ...pernas(MESA), bL: { ik: [.17, .56, -.02], fd: [-.3, .25, 1], pn: [-.5, -.7, 0], co: [1, -.3, 0], g: 36 }, bR: { ik: [-.17, .56, -.02], fd: [.3, .25, 1], pn: [.5, -.7, 0], co: [-1, -.3, 0], g: 36 } },
    passos: [{ d: 1.6, r: 'in', t: 'Inspira ao meio. Cabeça pousada.', m: { centro: .8 } }, { d: 2.6, h: .5, r: 'ex', t: 'Expira e estica uma perna em diagonal.', p: { pL: { ik: [.12, .60, .71], jo: [0, 1, 0], pd: [0, .2, 1], pu: [0, 1, -.2] }, pR: { ik: [-.115, .58, .36] } }, m: { centro: 1, coxa: .6 } }] },
  prancha: { base: 'prono', ap: null, cam: { az: 66, el: 10, alvo: [0, .24, .0], raio: 1.1 }, ini: { p: [0, .245, 0], rx: -7, lo: 1, pe: 0, cab: -2, ...pernas((s) => ({ ik: [-s * .11, .158, .850], jo: [0, -1, 0], pd: [0, -1, -.12], pu: [0, .12, -1], d: 62 })), ...bracos((s) => ({ ik: [-s * .16, .045, -.77], fd: [0, 0, -1], pn: [0, -1, 0], co: [-s * .15, -1, .1] })) },
    passos: [{ d: 4, r: 'in', t: 'Respira. Corpo comprido, da cabeça aos calcanhares.', m: { centro: 1, ombros: .6, coxa: .5 } }, { d: 5, r: 'ex', t: 'Barriga recolhida, glúteos firmes.', p: { to: 2 }, m: { centro: 1, lado: .7, gluteos: .7, ombros: .7, coxa: .6 } }] },
  rodar: { base: 'pe', ap: 'bacia', alto: .452, lados: true, tapete: false, cam: { ...camSentado, az: 24, el: 16 }, coisas: [CADEIRA], ini: { ...SENTADO, ...bracos((s) => ({ f: s > 0 ? 62 : 54, a: 6, r: -78, c: 98, m: 80, g: 28 })) },
    passos: [{ d: 2.5, r: 'in', t: 'Inspira e cresce.' }, { d: 3.5, h: .6, r: 'ex', t: 'Expira e roda o peito, sem mexer a bacia. Só até onde é confortável.', p: { tw: 26, cr: 8 }, m: { lado: 1, costas: .5 } }, { d: 3, r: 'in', t: 'Inspira e volta ao centro.' }] },

  // ---------- alongar ----------
  posterior: { base: 'supino', lados: true, cam: { ...camDeitado, alvo: [0, .36, 0], raio: 1.02 }, coisas: [ALM], ini: { ...COSTAS, pL: { f: 78, a: 0, r: 0, j: 42, p: 4 }, bL: { ik: [.15, .40, -.07], fd: [-.75, .1, .6], pn: [-.4, .5, -.7], co: [1, -.4, -.3], g: 44 }, bR: { ik: [.03, .37, -.08], fd: [.75, .1, .6], pn: [.4, .5, -.7], co: [-1, -.4, -.3], g: 44 } },
    passos: [{ d: 3, r: 'in', t: 'Inspira, com as mãos atrás da coxa.' }, { d: 4, h: 14, r: 'ex', t: 'Expira e estica o joelho devagar, até sentir a parte de trás da coxa. Fica e respira.', p: { pL: { j: 14 } }, m: { posterior: 1 } }] },
  crianca: { base: 'quatro', ap: 'joelhos', cam: { ...camGatas, alvo: [0, .2, -.05] }, ini: GATAS,
    passos: [{ d: 2.5, r: 'in', t: 'Inspira de gatas.' }, { d: 5, h: 14, r: 'ex', t: 'Expira e leva as ancas para trás. Fica e respira para as costas.', p: { p: [0, .25, .33], rx: 2, lo: 6, to: 8, pe: -2, cab: -4, ...pernas(() => ({ f: 142, a: 12, j: 140, p: 74 })) }, m: { costas: .8 } }] },
  isquio: { base: 'pe', ap: 'bacia', alto: .452, lados: true, tapete: false, cam: { ...camSentado, az: 60, alvo: [0, .6, .2], raio: .9 }, coisas: [CADEIRA], ini: { ...SENTADO, pL: { ik: [.13, .062, .80], jo: [0, 1, 0], pd: [.05, .9, .35], pu: [0, .35, -.9] } },
    passos: [{ d: 3, r: 'in', t: 'Inspira e cresce, com uma perna esticada.' }, { d: 4, h: 14, r: 'ex', t: 'Expira e inclina-te pelas ancas, com as costas direitas. Fica e respira.', p: { rx: 20, pe: -4, ...bracos((s) => ({ ik: [s * .15, .60, .36] })) }, m: { posterior: 1 } }] },
};
