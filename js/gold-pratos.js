// Gold 80 · almoços e jantares da semana. Tudo no aparelho, sem IA nem internet.
// Pratos do dia a dia, sem fritos nem enchidos: metade legumes, um quarto de proteína e um quarto de arroz, massa, batata ou pão.
// A mesma semana dá sempre a mesma proposta, e cada troca escolhe o prato que melhor equilibra o resto.
import { simples } from './casa-receitas.js';

// [id, nome, refeições (a = almoço, j = jantar), tipo, ingredientes com o nome das Compras]
export const PRATOS = [
  ['dourada', 'Dourada grelhada com batata cozida e brócolos', 'aj', 'peixe', 'Dourada|Batatas|Brócolos|Limão'],
  ['robalo', 'Robalo no forno com tomate, cebola e batata-doce', 'aj', 'peixe', 'Robalo|Tomate|Cebola|Batata-doce'],
  ['bacalhau-grao', 'Bacalhau cozido com couve, grão e ovo', 'a', 'peixe', 'Bacalhau|Couve|Grão|Ovos|Alho'],
  ['bacalhau-grelos', 'Bacalhau no forno com grelos e batata', 'a', 'peixe', 'Bacalhau|Grelos|Batatas|Alho|Cebola'],
  ['pescada-ovo', 'Pescada cozida com ovo, cenoura e feijão-verde', 'j', 'peixe', 'Pescada|Ovos|Cenouras|Feijão-verde'],
  ['pescada-tomate', 'Pescada estufada em tomate com arroz e ervilhas', 'aj', 'peixe', 'Pescada|Tomate|Cebola|Arroz|Ervilhas'],
  ['salmao', 'Salmão no forno com espargos e quinoa', 'aj', 'peixe', 'Salmão|Espargos|Quinoa|Limão'],
  ['sardinha', 'Sardinhas em conserva com salada e batata-doce', 'j', 'peixe', 'Sardinhas em lata|Alface|Tomate|Pepino|Batata-doce'],
  ['cavala', 'Salada de cavala com feijão-frade, tomate e cebola', 'aj', 'peixe', 'Cavala em lata|Feijão-frade|Tomate|Cebola|Salsa'],
  ['atum-grao', 'Salada de grão com atum, ovo cozido e pimento', 'aj', 'peixe', 'Grão|Atum em lata|Ovos|Pimento|Cebola'],
  ['atum-massa', 'Massa integral com atum, tomate e courgette', 'a', 'peixe', 'Massa integral|Atum em lata|Tomate|Courgette|Cebola'],
  ['sopa-peixe', 'Sopa de peixe com tomate, massa e coentros', 'j', 'peixe', 'Peixe|Tomate|Cebola|Cenouras|Massa|Coentros'],
  ['lulas', 'Lulas grelhadas com salada e batata cozida', 'aj', 'peixe', 'Lulas|Batatas|Alface|Tomate|Limão'],
  ['camarao', 'Camarão salteado com legumes e arroz', 'aj', 'peixe', 'Camarão|Courgette|Pimento|Cenouras|Arroz|Alho'],
  ['polvo', 'Polvo cozido com batata e couve', 'a', 'peixe', 'Polvo|Batatas|Couve|Alho'],
  ['frango-feijao-verde', 'Frango estufado com arroz e feijão-verde', 'a', 'branca', 'Frango|Arroz|Feijão-verde|Tomate|Cebola'],
  ['frango-assado', 'Frango assado sem pele, com arroz e salada', 'a', 'branca', 'Frango|Arroz|Alface|Tomate|Limão'],
  ['peru-massa', 'Bife de peru com massa integral e salada', 'a', 'branca', 'Bifes de peru|Massa integral|Alface|Tomate|Pepino'],
  ['peru-legumes', 'Bife de peru grelhado com legumes salteados', 'j', 'branca', 'Bifes de peru|Courgette|Cenouras|Brócolos|Alho'],
  ['frango-caril', 'Frango com caril, iogurte, couve-flor e arroz', 'a', 'branca', 'Peito de frango|Caril|Iogurtes|Couve-flor|Cebola|Arroz'],
  ['canja', 'Canja de frango com arroz, cenoura e hortelã', 'j', 'branca', 'Frango|Arroz|Cenouras|Cebola|Hortelã'],
  ['frango-abacate', 'Salada de frango com abacate, milho e tomate', 'aj', 'branca', 'Peito de frango|Abacate|Milho|Tomate|Alface'],
  ['frango-cogumelos', 'Peito de frango com cogumelos e espinafres', 'j', 'branca', 'Peito de frango|Cogumelos|Espinafres|Alho'],
  ['coelho', 'Coelho estufado com cenoura e batata', 'a', 'branca', 'Coelho|Cenouras|Batatas|Cebola|Tomate'],
  ['espetadas', 'Espetadas de peru com pimento e cuscuz', 'aj', 'branca', 'Bifes de peru|Pimento|Cebola|Cuscuz|Tomate'],
  ['feijoada', 'Feijoada de legumes com arroz', 'a', 'leguminosas', 'Feijão|Couve-lombarda|Cenouras|Cebola|Tomate|Arroz'],
  ['lentilhas', 'Lentilhas estufadas com cenoura e espinafres', 'aj', 'leguminosas', 'Lentilhas|Cenouras|Espinafres|Cebola|Tomate'],
  ['grao-abobora', 'Grão salteado com espinafres e abóbora', 'aj', 'leguminosas', 'Grão|Espinafres|Abóbora|Cebola|Alho'],
  ['caril-grao', 'Caril de grão com couve-flor e arroz', 'a', 'leguminosas', 'Grão|Caril|Couve-flor|Tomate|Cebola|Arroz'],
  ['sopa-feijao', 'Sopa de feijão com couve e uma fatia de pão', 'j', 'leguminosas', 'Feijão|Couve|Cenouras|Cebola|Pão'],
  ['creme-lentilhas', 'Creme de lentilhas e abóbora com salada de tomate', 'j', 'leguminosas', 'Lentilhas|Abóbora|Cebola|Tomate|Alface'],
  ['tacos', 'Tacos de feijão-preto com abacate e tomate', 'aj', 'leguminosas', 'Tortilhas|Feijão-preto|Abacate|Tomate|Alface'],
  ['ervilhas', 'Ervilhas estufadas com ovos escalfados', 'aj', 'ovos', 'Ervilhas|Ovos|Cebola|Tomate|Cenouras'],
  ['omelete', 'Omelete de cogumelos e espinafres com salada', 'j', 'ovos', 'Ovos|Cogumelos|Espinafres|Alface|Tomate'],
  ['ovos-tomate', 'Ovos em molho de tomate com pimento e pão', 'j', 'ovos', 'Ovos|Tomate|Pimento|Cebola|Pão'],
  ['omelete-forno', 'Omelete no forno com courgette e batata', 'aj', 'ovos', 'Ovos|Courgette|Batatas|Cebola'],
  ['vaca', 'Bife de vaca grelhado com brócolos e arroz', 'a', 'vermelha', 'Bifes|Brócolos|Arroz|Alho'],
  ['jardineira', 'Jardineira de vaca com ervilhas e cenoura', 'a', 'vermelha', 'Carne de vaca|Batatas|Ervilhas|Cenouras|Tomate|Cebola']
].map(([id, n, ref, tipo, l]) => ({ id, n, ref, tipo, ing: l.split('|') }));
const POR_ID = new Map(PRATOS.map((x) => [x.id, x]));
export const prato = (id) => POR_ID.get(id) || null;

// O que não se come: [id, nome, ingredientes, como se reconhece no texto dos pequenos-almoços e lanches]
export const EXCLUI = [
  ['carne', 'Carne', 'Frango|Peito de frango|Bifes de peru|Coelho|Bifes|Carne de vaca', /$^/],
  ['peixe', 'Peixe', 'Dourada|Robalo|Bacalhau|Pescada|Salmão|Sardinhas em lata|Cavala em lata|Atum em lata|Peixe', /atum/],
  ['marisco', 'Marisco, lulas e polvo', 'Lulas|Camarão|Polvo', /$^/],
  ['ovos', 'Ovos', 'Ovos|Massa', /ovo|panqueca/],
  ['leite', 'Leite e queijo', 'Iogurtes|Pão|Tortilhas', /iogurte|queijo|papas|panqueca|pao/],
  ['gluten', 'Glúten', 'Massa|Massa integral|Pão|Cuscuz|Tortilhas|Caril', /pao|tosta|aveia|panqueca/],
  ['secos', 'Frutos secos', 'Pão|Caril', /noz|amendoa|pao/]
].map(([id, n, l, re]) => ({ id, n, ing: new Set(l.split('|')), re }));
const proibe = (nao) => EXCLUI.filter((x) => (nao || []).includes(x.id));

/** Pode aparecer: serve para a refeição, não leva nada do que a pessoa não come e não foi tirado. */
export const serve = (x, ref, { nao, fora } = {}) => !!x && x.ref.includes(ref[0]) && !(fora || []).includes(x.id) && !proibe(nao).some((e) => x.ing.some((i) => e.ing.has(i)));

/** O texto do dia, ou o seguinte que sirva. Sem nenhum, uma frase que serve a todos. */
export function semProibidos(lista, dia, nao) {
  const p = proibe(nao); for (let i = 0; i < lista.length; i++) { const t = lista[(dia + i) % lista.length]; if (!p.some((e) => e.re.test(simples(t)))) return t; }
  return 'Fruta fresca com o que costumas comer sem te fazer mal';
}

// Quantas vezes por semana, no máximo, antes de se preferir outra coisa.
const MAX = { peixe: 5, branca: 4, leguminosas: 3, ovos: 2, vermelha: 1 };
const acaso = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export const REFS = ['almoco', 'jantar'];

/** O melhor prato para um lugar, olhando ao que já está na semana P {0..6: {almoco, jantar}} (ids). */
export function escolhe(P, dia, ref, semana, gosto, menos = []) {
  const todos = [], tipos = {}; let mesmo = '';
  for (let d = 0; d < 7; d++) for (const r of REFS) { const x = d === dia && r === ref ? null : prato(P[d]?.[r]); if (!x) continue; todos.push(x.id); tipos[x.tipo] = (tipos[x.tipo] || 0) + 1; if (d === dia) mesmo = x.tipo; }
  const perto = [P[dia - 1]?.[ref], P[dia + 1]?.[ref]].map((i) => prato(i)?.tipo);
  const nota = (x) => (todos.includes(x.id) ? 100 : 0) + (x.tipo === mesmo ? 20 : 0) + (perto.includes(x.tipo) ? 6 : 0) + 15 * Math.max(0, (tipos[x.tipo] || 0) + 1 - MAX[x.tipo]) + 2 * (tipos[x.tipo] || 0) + 8 * acaso(semana + x.id);
  const servem = PRATOS.filter((x) => serve(x, ref, gosto)), novos = servem.filter((x) => !menos.includes(x.id));
  return (novos.length ? novos : servem).map((x) => [nota(x), x.id]).sort((a, b) => a[0] - b[0])[0]?.[1] || '';
}
/** A semana completa: fica o que já estava escolhido e ainda serve, e o resto enche-se. */
export function semanaDe(semana, guardada, gosto) {
  const P = {}; for (let d = 0; d < 7; d++) { P[d] = {}; for (const r of REFS) { const id = guardada?.[d]?.[r]; if (serve(prato(id), r, gosto)) P[d][r] = id; } }
  for (let d = 0; d < 7; d++) for (const r of REFS) if (!P[d][r]) P[d][r] = escolhe(P, d, r, semana, gosto);
  return P;
}
