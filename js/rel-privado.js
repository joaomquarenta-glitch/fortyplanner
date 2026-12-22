// O meu espaço: exame de consciência e intenções. Fica atrás do mesmo código do Diário e da Saúde e segue cifrado para a conta.
import { comAnular } from './anular.js';
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { lockNow } from './lock.js';
import { db } from './db.js';
import { esc, guarda, apaga, toast, hojeK, dataTxt, maiuscula } from './rel-comum.js';
import { oracao, linhas } from './rel-oracoes-txt.js';

const EXAME = [
  ['Com Deus', ['Rezei nestes dias ou só me lembrei de Deus quando precisei?', 'Faltei à missa de domingo sem um motivo sério?', 'Usei o nome de Deus sem respeito?', 'Escondi a minha fé por vergonha?', 'Desconfiei de Deus ou procurei apoio em superstições?']],
  ['Com os outros', ['Tratei mal alguém em casa, com palavras ou com silêncio?', 'Cuidei dos meus pais e da minha família?', 'Guardei rancor ou recusei perdoar?', 'Menti, fiz intriga ou falei mal de alguém?', 'Fiquei com algo que não era meu ou deixei dívidas por pagar?', 'Fui injusto no trabalho ou fiz o mínimo de propósito?', 'Vi alguém a precisar e passei ao lado?', 'Usei as pessoas para meu proveito, também no amor?']],
  ['Comigo', ['Fiz mal ao meu corpo com excessos?', 'Deixei-me levar pela preguiça, pela inveja ou pelo orgulho?', 'Vi ou alimentei coisas que me diminuem?', 'Gastei tempo e dinheiro sem pensar em ninguém?', 'Agradeci o que tenho?']]
];
const PASSOS = [['Preparar', 'Fica em silêncio, pede luz ao Espírito Santo e olha para a tua vida desde a última confissão.'], ['Arrepender-se', 'Pede perdão por amor a Deus e decide mudar. É o mais importante.'], ['Confessar', 'Diz ao sacerdote há quanto tempo foi a última vez e conta os pecados de forma clara, concreta, breve e completa. Os graves dizem-se todos.'], ['Rezar e cumprir', 'Reza o ato de contrição, recebe a absolvição e cumpre a penitência que te for dada.']];

export async function tabPrivado(el, { on, repinta }) {
  // Aqui um erro não pode passar por «vazio»: guardar a seguir apagava o que lá está.
  const ler = (k, def) => db.get('settings', 'rel:' + k).then((v) => v ?? def);
  let ex, conf, ints;
  try { [ex, conf, ints] = await Promise.all([ler('priv:exame', { m: [], n: '' }), ler('priv:confissoes', []), ler('priv:intencoes', [])]); }
  catch (e) { el.innerHTML = '<p class="rl-vazio">O teu espaço está guardado, mas não abriu. Tranca e abre outra vez com o teu código.</p>'; return () => {}; }
  let aba = 'conf'; let t = null;
  const gExame = () => { clearTimeout(t); t = setTimeout(() => { t = null; guarda('priv:exame', ex); }, 400); };
  const ult = () => conf[conf.length - 1];
  const ha = (d) => { const n = Math.round((Date.parse(hojeK()) - Date.parse(d)) / 864e5); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };
  const confissao = () => `<div class="rl-duas largo"><section class="card rl-exame"><p class="rl-olho">Exame de consciência</p><h2>Preparar a confissão</h2><p class="rl-corpo">Lê devagar e marca o que quiseres levar. Só tu vês isto e podes apagar tudo no fim.</p>
      ${EXAME.map(([g, l], a) => `<h3>${g}</h3>${l.map((q, b) => `<label class="rl-chk"><input type="checkbox" data-e="${a}.${b}" ${ex.m.includes(a + '.' + b) ? 'checked' : ''}><span>${q}</span></label>`).join('')}`).join('')}
      <label class="rl-notas">Com as tuas palavras<textarea class="rl-campo" rows="4" data-n maxlength="4000">${esc(ex.n)}</textarea></label>
      <div class="rl-acoes"><button type="button" class="btn ghost small" data-limpa>Apagar tudo</button><button type="button" class="btn small" data-feito>Já me confessei</button></div><p class="hint">«Já me confessei» guarda só a data e apaga o que marcaste e escreveste.</p></section>
    <div class="rl-col"><section class="card rl-santo"><p class="rl-olho">Última confissão</p><h2>${ult() ? maiuscula(ha(ult())) : 'Sem registo'}</h2><p class="hint">${ult() ? maiuscula(dataTxt(ult())) + ' de ' + ult().slice(0, 4) : 'Quando te confessares, a data fica aqui.'}</p></section>
      <section class="card rl-lista"><h2 class="rl-h in">Como se faz</h2>${PASSOS.map((p, i) => `<div class="rl-fila"><i>${i + 1}</i><span><b>${p[0]}</b><small>${p[1]}</small></span></div>`).join('')}</section>
      <section class="card rl-santo"><p class="rl-olho">Ato de contrição</p><div class="rl-oracao">${linhas(oracao('contricao')).map(([, l]) => `<p class="rl-l"><span>${esc(l)}</span></p>`).join('')}</div></section></div></div>`;
  const fila = (x) => `<div class="rl-fila"><label class="rl-chk"><input type="checkbox" data-i="${x.id}" ${x.ok ? 'checked' : ''}><span><b>${esc(x.t)}</b><small>${x.ok ? 'Agradecida ' + ha(x.ok) : 'Desde ' + dataTxt(x.d, false)}</small></span></label><button type="button" class="icon-btn sm" data-x="${x.id}" aria-label="Apagar intenção">${icon('fechar')}</button></div>`;
  const intencoes = () => { const a = ints.filter((x) => !x.ok), b = ints.filter((x) => x.ok); return `<form class="rl-linha rl-nova"><input class="rl-campo" name="t" maxlength="140" placeholder="Por quem ou por quê queres rezar?" aria-label="Nova intenção"><button class="btn">Juntar</button></form>
      <div class="rl-duas"><section class="card rl-lista"><h2 class="rl-h in">A rezar por</h2>${a.map(fila).join('') || '<p class="rl-vazio">Ainda não há intenções. Escreve a primeira.</p>'}</section><section class="card rl-lista"><h2 class="rl-h in">Para agradecer</h2>${b.map(fila).join('') || '<p class="rl-vazio">Quando uma intenção for ouvida, marca-a e ela passa para aqui.</p>'}</section></div>`; };
  const pinta = () => { el.innerHTML = `<div class="rl-linha"><div class="seg rl-seg2" role="radiogroup" aria-label="O meu espaço"><button type="button" role="radio" data-aba="conf" aria-checked="${aba === 'conf'}">Confissão</button><button type="button" role="radio" data-aba="int" aria-checked="${aba === 'int'}">Intenções</button></div><button type="button" class="btn ghost small" data-tranca>${icon('cadeado')}Trancar</button></div>${aba === 'conf' ? confissao() : intencoes()}`; };
  const limpa = async () => { clearTimeout(t); t = null; ex = { m: [], n: '' }; await apaga('priv:exame'); };
  pinta();
  on(el, 'input', (e) => { if (e.target.matches('[data-n]')) { ex.n = e.target.value; gExame(); } });
  on(el, 'change', async (e) => {
    const { e: q, i } = e.target.dataset;
    if (q) { ex.m = e.target.checked ? [...ex.m, q] : ex.m.filter((x) => x !== q); gExame(); }
    if (i) { const x = ints.find((y) => y.id === i); x.ok = e.target.checked ? hojeK() : ''; await guarda('priv:intencoes', ints); vibra('leve'); pinta(); }
  });
  on(el, 'submit', async (e) => { e.preventDefault(); const v = e.target.t.value.trim(); if (!v) return; ints = [...ints, { id: Date.now().toString(36), t: v, d: hojeK(), ok: '' }]; await guarda('priv:intencoes', ints); vibra('feito'); pinta(); el.querySelector('.rl-nova input').focus(); });
  let certeza = 0;
  on(el, 'click', async (e) => {
    const g = (s) => e.target.closest(s); let x;
    if ((x = g('[data-aba]'))) { aba = x.dataset.aba; pinta(); } else if (g('[data-tranca]')) { if (t) { clearTimeout(t); await guarda('priv:exame', ex); } lockNow(); repinta(); }
    else if ((x = g('[data-limpa]'))) { if (Date.now() - certeza > 4000) { certeza = Date.now(); x.textContent = 'Toca outra vez para apagar'; return; } certeza = 0; if (t) { clearTimeout(t); t = null; await guarda('priv:exame', ex); } await comAnular('Apagado', limpa); pinta(); }
    else if (g('[data-feito]')) { await limpa(); if (ult() !== hojeK()) conf = [...conf, hojeK()].slice(-200); await guarda('priv:confissoes', conf); vibra('feito'); pinta(); toast('Data guardada e exame apagado.'); }
    else if ((x = g('[data-x]'))) { ints = ints.filter((y) => y.id !== x.dataset.x); await comAnular('Intenção apagada', () => guarda('priv:intencoes', ints)); pinta(); }
  });
  return () => { if (t) { clearTimeout(t); guarda('priv:exame', ex); } };
}
