// Casa: que ingredientes leva cada refeição. Tudo no aparelho, sem internet.
// Junta tudo o que reconhece no nome do prato: «Frango assado com arroz» dá o frango assado e o arroz.
// O que não conhece aprende-se: 'casa-receitas' {<prato simples>: [{t,cat,on}]} guarda o que se escreveu e o que se desmarcou.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';

export const simples = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// A semana das refeições, de segunda a domingo: a chave é 'casa-plano:' + isoSemana(dia).
export function isoSemana(d) { const p = (n) => String(n).padStart(2, '0'), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + p(Math.ceil(((t - y0) / 864e5 + 1) / 7)); }
export const segundaDe = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; };
/** «Costumas comprar»: soma cada artigo que foi para a lista. */
export const somaHabituais = (antes, xs, mais = 1) => { const H = { ...antes }; for (const { t, cat } of xs) { const k = simples(t), x = H[k] || { n: 0 }; H[k] = { ...x, t: x.t || t, cat, n: Math.max(0, (x.n || 0) + mais) }; } return H; };

// Secção das Compras de cada ingrediente.
const SEC = {
  Frescos: 'Alface|Alho|Alho-francês|Batatas|Batata-doce|Beterraba|Brócolos|Cebola|Cenouras|Coentros|Cogumelos|Couve|Couve-flor|Couve-lombarda|Courgette|Espargos|Espinafres|Favas|Feijão-verde|Abóbora|Fruta|Hortelã|Iogurtes|Legumes|Leite|Limão|Manteiga|Manjericão|Mozarela|Natas|Nabo|Ovos|Pão|Pepino|Pimento|Queijo|Queijo parmesão|Queijo fresco|Queijo feta|Rúcula|Salsa|Tomate|Abacate|Massa folhada|Massa de piza|Bechamel|Grelos|Beringela|Banana|Laranja',
  'Talho e peixe': 'Atum fresco|Bacalhau|Bacon|Bifes|Bifes de peru|Peito de frango|Camarão|Carne de porco|Carne de vaca|Carne picada|Chouriço|Costeletas|Dourada|Entrecosto|Farinheira|Fiambre|Frango|Hambúrgueres|Lulas|Mexilhão|Pato|Peixe|Pescada|Peru|Polvo|Presunto|Robalo|Salmão|Salsichas|Sardinhas|Amêijoas|Borrego|Marisco|Morcela|Alheira|Coelho|Choco|Almôndegas|Leitão',
  Mercearia: 'Arroz|Arroz arbóreo|Atum em lata|Cavala em lata|Sardinhas em lata|Azeitonas|Açúcar|Aveia|Batata palha|Canela|Caril|Cuscuz|Ervilhas|Esparguete|Farinha|Feijão|Feijão-frade|Feijão-preto|Folhas de lasanha|Gelatina|Grão|Leite de coco|Lentilhas|Macarrão|Massa|Massa integral|Milho|Molho de soja|Mostarda|Noodles|Pão ralado|Polpa de tomate|Quinoa|Tortilhas|Vinho branco|Vinho tinto|Maionese|Cerveja|Nozes|Tofu|Seitan|Pão de hambúrguer|Broa|Alcaparras|Pickles'
};
const SECCAO = new Map(Object.entries(SEC).flatMap(([c, l]) => l.split('|').map((t) => [simples(t), { t, cat: c }])));
export const ingrediente = (t) => SECCAO.get(simples(t)) || null;

// Pratos com nome próprio. Quem aparece aqui «gasta» as palavras que usou, para «arroz de pato» não pedir dois arrozes nem mais nada.
const PRATOS = [
  ['bacalhau a bras', 'Bacalhau|Batata palha|Ovos|Cebola|Alho|Azeitonas|Salsa'],
  ['bacalhau com natas', 'Bacalhau|Natas|Batatas|Cebola|Leite|Farinha|Queijo'],
  ['bacalhau a gomes de sa', 'Bacalhau|Batatas|Cebola|Ovos|Azeitonas|Salsa'],
  ['bacalhau a lagareiro', 'Bacalhau|Batatas|Alho|Cebola|Azeitonas'],
  ['bacalhau espiritual', 'Bacalhau|Cenouras|Cebola|Pão|Bechamel|Queijo'],
  ['bacalhau com broa', 'Bacalhau|Broa|Batatas|Alho|Coentros'],
  ['(bacalhau cozido|consoada)', 'Bacalhau|Batatas|Couve|Ovos|Cenouras|Alho'],
  ['polvo a lagareiro', 'Polvo|Batatas|Alho|Coentros'],
  ['arroz de pato', 'Pato|Arroz|Chouriço|Cebola|Laranja'],
  ['arroz de marisco', 'Marisco|Camarão|Arroz|Tomate|Cebola|Coentros'],
  ['arroz de polvo', 'Polvo|Arroz|Tomate|Cebola|Coentros'],
  ['arroz de tomate', 'Arroz|Tomate|Cebola|Alho'],
  ['arroz de feijao', 'Arroz|Feijão|Cebola|Alho'],
  ['arroz de frango', 'Frango|Arroz|Cebola|Chouriço|Tomate'],
  ['arroz doce', 'Arroz|Leite|Ovos|Açúcar|Limão|Canela'],
  ['caldo verde', 'Couve|Batatas|Chouriço|Cebola|Alho'],
  ['canja', 'Frango|Arroz|Cebola|Limão|Hortelã'],
  ['sopa de peixe', 'Peixe|Batatas|Tomate|Cebola|Coentros|Massa'],
  ['sopa de feijao', 'Feijão|Couve|Cenouras|Cebola|Massa'],
  ['sopa da pedra', 'Feijão|Chouriço|Morcela|Carne de porco|Batatas|Coentros'],
  ['(sopa|creme) de (cenoura|abobora|legumes)', 'Abóbora|Cenouras|Batatas|Cebola|Courgette'],
  ['sopa', 'Batatas|Cenouras|Cebola|Courgette|Alho-francês'],
  ['cozido( a portuguesa)?', 'Carne de vaca|Carne de porco|Chouriço|Farinheira|Couve|Batatas|Cenouras|Nabo'],
  ['feijoada', 'Feijão|Carne de porco|Chouriço|Couve-lombarda|Cenouras|Cebola|Arroz'],
  ['carne de porco a alentejana', 'Carne de porco|Amêijoas|Batatas|Alho|Coentros|Vinho branco'],
  ['ameijoas a bulhao pato', 'Amêijoas|Alho|Coentros|Limão|Vinho branco'],
  ['jardineira', 'Carne de vaca|Batatas|Cenouras|Ervilhas|Tomate|Cebola'],
  ['empadao', 'Carne picada|Batatas|Leite|Cebola|Polpa de tomate|Ovos'],
  ['rolo de carne', 'Carne picada|Ovos|Pão ralado|Cebola|Bacon'],
  ['(esparguete|massa) (a |com )?bolonhesa|bolonhesa', 'Esparguete|Carne picada|Polpa de tomate|Cebola|Alho|Queijo'],
  ['carbonara', 'Esparguete|Bacon|Ovos|Queijo parmesão'],
  ['lasanha', 'Folhas de lasanha|Carne picada|Bechamel|Polpa de tomate|Cebola|Queijo'],
  ['massa (a |de )?(lavrador|lavradora)|massa a lavrador', 'Macarrão|Feijão|Chouriço|Couve-lombarda|Carne de porco'],
  ['massada de peixe', 'Peixe|Massa|Tomate|Cebola|Coentros|Pimento'],
  ['massa com atum|massa de atum', 'Massa|Atum em lata|Polpa de tomate|Cebola'],
  ['risoto|risotto', 'Arroz arbóreo|Cebola|Queijo parmesão|Manteiga|Vinho branco'],
  ['pizza|piza', 'Massa de piza|Polpa de tomate|Mozarela'],
  ['hamburguer(es)?', 'Hambúrgueres|Pão de hambúrguer|Alface|Tomate|Queijo'],
  ['francesinha', 'Pão|Bifes|Salsichas|Fiambre|Queijo|Cerveja|Polpa de tomate'],
  ['bitoque|bife a casa', 'Bifes|Ovos|Batatas|Arroz|Alho'],
  ['strogonoff|estrogonofe', 'Bifes|Cogumelos|Natas|Cebola|Mostarda|Arroz'],
  ['frango assado', 'Frango|Batatas|Alho|Limão'],
  ['frango a bras', 'Frango|Batata palha|Ovos|Cebola|Azeitonas|Salsa'],
  ['frango com natas', 'Frango|Natas|Cogumelos|Cebola'],
  ['(frango|caril)( de| com)? (caril|frango)', 'Frango|Caril|Leite de coco|Cebola|Arroz'],
  ['caril', 'Caril|Leite de coco|Cebola|Arroz'],
  ['pescada cozida', 'Pescada|Batatas|Feijão-verde|Ovos'],
  ['(salada russa)', 'Batatas|Cenouras|Ervilhas|Feijão-verde|Ovos|Maionese'],
  ['salada (de )?grao', 'Grão|Atum em lata|Cebola|Ovos|Salsa'],
  ['salada (de )?atum', 'Atum em lata|Alface|Tomate|Ovos|Milho'],
  ['salada caesar', 'Alface|Frango|Pão|Queijo parmesão'],
  ['salada grega', 'Tomate|Pepino|Queijo feta|Azeitonas|Cebola'],
  ['salada caprese', 'Tomate|Mozarela|Manjericão'],
  ['salada', 'Alface|Tomate|Pepino|Cebola'],
  ['omelete|omeleta', 'Ovos|Queijo|Fiambre'],
  ['tortilha espanhola|tortilla', 'Ovos|Batatas|Cebola'],
  ['quiche', 'Massa folhada|Ovos|Natas|Queijo|Bacon'],
  ['ratatouille', 'Beringela|Courgette|Tomate|Pimento|Cebola'],
  ['tacos|burritos?|fajitas?', 'Tortilhas|Carne picada|Feijão-preto|Tomate|Alface|Queijo'],
  ['chili( com carne)?', 'Carne picada|Feijão|Polpa de tomate|Pimento|Cebola'],
  ['ervilhas com ovos( escalfados)?', 'Ervilhas|Ovos|Chouriço|Cebola|Polpa de tomate'],
  ['favas( com chourico)?', 'Favas|Chouriço|Cebola|Coentros'],
  ['acorda', 'Pão|Alho|Coentros|Ovos'],
  ['migas', 'Pão|Alho|Carne de porco|Coentros'],
  ['bifes? de peru', 'Bifes de peru'],
  ['bifes? de frango|peitos? de frango', 'Peito de frango'],
  ['(bifes?|posta) de atum|atum (grelhado|fresco|braseado)', 'Atum fresco'],
  ['peixe grelhado', 'Peixe|Batatas|Legumes|Limão'],
  ['caldeirada', 'Peixe|Batatas|Tomate|Pimento|Cebola|Coentros'],
  ['cataplana', 'Marisco|Amêijoas|Peixe|Tomate|Pimento|Cebola|Coentros'],
  ['tosta mista|tostas? mistas?', 'Pão|Queijo|Fiambre|Manteiga'],
  ['panquecas?', 'Ovos|Leite|Farinha'],
  ['almondegas', 'Almôndegas|Polpa de tomate|Cebola'],
  ['alheira', 'Alheira|Ovos|Batatas|Grelos']
].map(([r, l]) => [new RegExp('\\b(' + r + ')\\b', 'g'), l.split('|')]);

// Palavras soltas: o próprio ingrediente, no singular ou no plural.
const OUTROS = { bife: 'Bifes', costeleta: 'Costeletas', batata: 'Batatas', cenoura: 'Cenouras', ovo: 'Ovos', salsicha: 'Salsichas', sardinha: 'Sardinhas', lula: 'Lulas', camaroes: 'Camarão', brocolo: 'Brócolos', cogumelo: 'Cogumelos', espinafre: 'Espinafres', lentilha: 'Lentilhas', espargo: 'Espargos', iogurte: 'Iogurtes', legume: 'Legumes', vegetais: 'Legumes', couscous: 'Cuscuz', puré: 'Batatas', pure: 'Batatas', vitela: 'Carne de vaca', lombo: 'Carne de porco', secretos: 'Carne de porco', grelos: 'Grelos', atum: 'Atum em lata', abacates: 'Abacate' };
const PALAVRAS = new Map([...[...SECCAO].map(([k, x]) => [k, x.t]), ...Object.entries(OUTROS).map(([k, t]) => [simples(k), t])]);
const FRASES = [...PALAVRAS].sort((a, b) => b[0].length - a[0].length).map(([k, t]) => [new RegExp('(^|[^a-z0-9-])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9-])', 'g'), t]);

// Devolve [{t, cat}] do que se reconhece no nome, sem repetições.
export function ingredientesDe(prato) {
  let s = simples(prato).replace(/[’']/g, ' '); const v = [];
  const junta = (t) => { if (!v.includes(t)) v.push(t); };
  for (const [r, l] of PRATOS) if (s.search(r) >= 0) { l.forEach(junta); s = s.replace(r, ' ; '); }
  for (const [r, t] of FRASES) if (s.search(r) >= 0) { junta(t); s = s.replace(r, '$1;'); }
  return v.map((t) => ({ t, cat: ingrediente(t)?.cat || 'Frescos' }));
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// [[secção, artigos]] pela mesma ordem das Compras.
const porSeccao = (xs) => ['Frescos', 'Mercearia', 'Talho e peixe', 'Limpeza', 'Higiene', 'Outros'].map((c) => [c, xs.filter((x) => (x.cat || 'Outros') === c)]).filter(([, l]) => l.length);

// A janela dos ingredientes: tudo marcado, tira-se o que já há em casa e junta-se às Compras de uma vez.
// Na semana inteira os ingredientes vêm pelas secções das Compras, e só os pratos desconhecidos aparecem pelo nome.
// feito(n) corre depois de guardar; contas(lista) diz a casa.js que artigos contar para «Costumas comprar».
export async function abreIngredientes(quando, pratos, { uid, contas, feito, semana = false }) {
  const nomes = [...new Map(pratos.map((t) => [simples(t), t])).values()];
  const [R, L] = await Promise.all([db.get('settings', 'casa-receitas'), db.get('settings', 'casa-compras')]);
  const naLista = new Set((L || []).filter((x) => !x.ok).map((x) => simples(x.t)));
  const on = new Map();
  const G = nomes.map((nome) => ({ k: simples(nome), nome, xs: (R?.[simples(nome)] || ingredientesDe(nome)).map(({ t, cat, on: o }) => { const k = simples(t); on.set(k, (on.get(k) ?? false) || o !== false); return { k, t, cat }; }) }));
  G.forEach((g) => { g.novo = !g.xs.length; });
  const d = document.createElement('dialog'); d.className = 'ig-dialog card cs-dialog cs-ing';
  d.innerHTML = `<form method="dialog"><div><h2>${semana ? 'Compras da semana' : 'Ingredientes'}</h2><p class="hint">${esc(quando)}. Toca no que já tens em casa para o tirar.</p></div><div class="cs-ing-g"></div>
    <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-fechar="1">Cancelar</button><button class="btn" type="submit"></button></div></form>`;
  const vai = () => { const v = new Map(); for (const g of G) for (const x of g.xs) if (on.get(x.k) && !naLista.has(x.k)) v.set(x.k, x); return [...v.values()]; };
  const conta = () => { const n = vai().length, b = d.querySelector('[type=submit]'); b.disabled = !n; b.textContent = n ? `Juntar ${n} às Compras` : 'Juntar às Compras'; };
  const chips = (xs) => `<div class="cs-hab-l">${xs.map((x) => { const ja = naLista.has(x.k); return `<button type="button" data-ing="${esc(x.k)}" aria-pressed="${ja || !!on.get(x.k)}"${ja ? ' disabled' : ''}><i></i><span>${esc(x.t)}${ja ? '<small>já na lista</small>' : ''}</span></button>`; }).join('')}</div>`;
  const draw = () => {
    const visto = new Set(), novos = (g) => g.xs.filter((x) => !visto.has(x.k) && visto.add(x.k));
    const seccoes = semana ? porSeccao(G.filter((g) => !g.novo).flatMap(novos)).map(([c, xs]) => `<section><h3>${esc(c)}</h3>${chips(xs)}</section>`).join('') : '';
    d.querySelector('.cs-ing-g').innerHTML = seccoes + G.map((g, i) => { if (semana && !g.novo) return ''; const xs = novos(g);
      return `<section><h3>${esc(g.nome)}</h3>
        ${xs.length ? chips(xs) : `<p class="hint">${g.xs.length ? 'Os ingredientes já estão em cima.' : 'Ainda não conheço este prato. Escreve o que leva e da próxima vez já aparece.'}</p>`}
        <div class="cs-ing-n"><input data-novo="${i}" maxlength="60" placeholder="Outro ingrediente" aria-label="Outro ingrediente de ${esc(g.nome)}" autocomplete="off" enterkeyhint="done"><button type="button" class="btn ghost small" data-mais="${i}">Juntar</button></div></section>`; }).join('');
    conta();
  };
  const novo = (i) => {
    const el = d.querySelector(`[data-novo="${i}"]`), v = (el?.value || '').split(',').map((x) => x.trim()).filter(Boolean); if (!v.length) return false;
    for (const t of v) { const k = simples(t), c = ingrediente(t); if (!G[i].xs.some((x) => x.k === k)) G[i].xs.push({ k, t: c?.t || t[0].toUpperCase() + t.slice(1), cat: c?.cat || 'Outros' }); on.set(k, true); }
    return true;
  };
  draw(); document.body.append(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); d.querySelector('[type=submit]').focus({ preventScroll: true }); d.scrollTop = 0;
  d.addEventListener('keydown', (e) => { const i = e.target.dataset?.novo; if (e.key !== 'Enter' || i == null) return; e.preventDefault(); if (novo(i)) { draw(); d.querySelector(`[data-novo="${i}"]`).focus(); } });
  d.addEventListener('input', () => { if ([...d.querySelectorAll('[data-novo]')].some((x) => x.value.trim())) d.querySelector('[type=submit]').disabled = false; else conta(); });
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fechar) d.close();
    if (b.dataset.ing) { const k = b.dataset.ing; on.set(k, !on.get(k)); b.setAttribute('aria-pressed', on.get(k)); conta(); vibra(); }
    if (b.dataset.mais) { const i = b.dataset.mais; if (novo(i)) draw(); d.querySelector(`[data-novo="${i}"]`).focus(); }
  });
  d.addEventListener('submit', async (e) => {
    e.preventDefault(); if (d.guarda) return; d.guarda = true; G.forEach((_, i) => novo(i));
    const xs = vai(); d.close();
    const receitas = { ...(await db.get('settings', 'casa-receitas')) };
    for (const g of G) if (g.xs.length) receitas[g.k] = g.xs.map((x) => ({ t: x.t, cat: x.cat, on: !!on.get(x.k) }));
    await db.set('settings', 'casa-receitas', receitas);
    if (xs.length) await comAnular(xs.length === 1 ? '1 artigo junto às Compras' : `${xs.length} artigos juntos às Compras`, async () => {
      const lista = [...((await db.get('settings', 'casa-compras')) || [])];
      for (const x of xs) { const i = lista.findIndex((y) => simples(y.t) === x.k); if (i >= 0) lista[i] = { ...lista[i], ok: false }; else lista.push({ id: uid(), t: x.t, ok: false, cat: x.cat }); }
      await db.set('settings', 'casa-compras', lista); await contas(xs);
    });
    await feito();
  });
}
