// Um filme pequeno, já com planos, planta e quadro, para se perceber o que cada parte faz.
import { deFountain, cenas } from './gu-texto.js';
import { planoNovo } from './gu-planos.js';
const T = `Title: O último elétrico

INT. CAFÉ NA GRAÇA - NOITE

Chove. As cadeiras já estão em cima das mesas, menos duas. LUÍSA, 60 anos, fecha a caixa. TOMÁS, 25, tem a mochila molhada ao colo.

LUÍSA
O 28 já não passa hoje.

TOMÁS
(a olhar para a rua)
Passa sempre mais um.

Luísa pousa um café à frente dele. Não o cobra.

LUÍSA
Quem é que vem nesse elétrico?

Ele não responde. Lá fora, uma luz amarela dobra a esquina.

EXT. RUA DA GRAÇA - NOITE

O elétrico pára. As portas abrem. Não sai ninguém.

TOMÁS
Eu disse-lhe que esperava.

LUÍSA
E esperaste. Agora entra tu.

Tomás sobe. O elétrico arranca e deixa a rua às escuras.

> FIM <
`;
export function exemplo(base) {
  const r = deFountain(T), [a, b] = cenas(r.b), p = [planoNovo(a.id, { tam: 'Geral', lente: 24, min: 25, desc: 'O café quase vazio, com a chuva na montra.', som: 'Luz só do balcão.' }), planoNovo(a.id, { tam: 'Aproximado', lente: 70, ang: 'Por cima do ombro', desc: 'Luísa, por cima do ombro do Tomás.', min: 20 }), planoNovo(a.id, { tam: 'Aproximado', lente: 70, desc: 'Tomás a olhar para a rua.', min: 20 }), planoNovo(a.id, { tam: 'Detalhe', lente: 140, desc: 'A chávena a pousar na mesa.', min: 10 }), planoNovo(b.id, { tam: 'Geral', lente: 24, mov: 'Panorâmica', desc: 'O elétrico chega e as portas abrem.', min: 40, som: 'Filmar às 23:40, passa o último.' }), planoNovo(b.id, { tam: 'Inteiro', lente: 47, mov: 'Acompanha', desc: 'Tomás sobe e o elétrico arranca.', min: 30 })];
  const o = (k, x, y, rr, m = {}) => ({ id: Math.random().toString(36).slice(2, 9), k, x, y, r: rr, ...m }), H = Math.PI / 2;
  const q = (k, x, y, w, m) => ({ id: Math.random().toString(36).slice(2, 9), k, x, y, w, ...m }), i = [q('titulo', 0, 0, 480, { t: 'O último elétrico' }), q('nota', 0, 80, 220, { t: 'A cidade à noite tem duas luzes: o amarelo do elétrico e o azul da chuva.', cor: '#a9dcff' }), q('nota', 260, 80, 220, { t: 'Quem devia vir nunca aparece. Só percebemos no fim.', cor: '#ffe07a' }), q('lista', 0, 250, 220, { t: 'Precisamos de', l: [{ t: 'Café emprestado até à meia-noite', f: true }, { t: 'Mochila molhada', f: false }, { t: 'Autorização para a rua', f: false }] }), q('cor', 260, 250, 220, { c: ['#0e1626', '#2b4a80', '#6f8cc4', '#ffd54a', '#f3f3f5'] })];
  return { ...base, ...r, planos: p, dias: [{ data: '', ini: '20:00', ordem: [], pausas: [] }], q: { i, l: [{ a: i[1].id, b: i[2].id }], d: [] },
    plantas: { [a.id]: { f: '2,39:1', o: [o('parede', 0, -2.9, 0, { w: 6.4 }), o('parede', -3.2, 0, H, { w: 5.8 }), o('janela', -3.2, .3, H, { w: 1.8 }), o('porta', -1.9, -2.9, 0), o('balcao', 1.4, -1.9, Math.PI, { w: 2.8 }), o('redonda', -.9, .3, 0), o('cadeira', -1.5, .3, -H), o('pessoa', -1.45, .3, H, { n: 'TOMÁS', cor: '#5ad1ff', sentado: true }), o('pessoa', 1.2, -1.2, -1.9, { n: 'LUÍSA', cor: '#ffd54a', para: { x: -.1, y: .1, r: -H } }), o('luz', 2.6, .6, -1.1), o('camara', 1.9, 2.3, -.72, { lente: 24, alt: 1.5, plano: p[0].id }), o('camara', -2.4, .95, 1.25, { lente: 70, alt: 1.4, plano: p[1].id })] } } };
}
