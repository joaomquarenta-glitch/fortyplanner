// Hoje: dia litúrgico, leituras da missa, santo do dia, Advento e Quaresma, próximas festas e lembretes.
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { esc, ler, guarda, abreRef, refTxt, nomeRef, dataTxt, maiuscula, hojeK, janela, capTxt } from './rel-comum.js';
import { diaLiturgico, leiturasDe, proximas, moveis, iso, COR_NOME } from './rel-calendario.js';
import { MISTERIOS, misterioDe } from './rel-terco.js';
import { planoAtual } from './rel-biblia.js';
import { TIPOS, iniciaLembretes, guardaLembretes } from './rel-lembretes.js';

let LEITURAS = null;
const leituras = () => LEITURAS || (LEITURAS = fetch('data/leituras.json').then((r) => { if (!r.ok) throw new Error('leituras'); return r.json(); }).catch((e) => { LEITURAS = null; throw e; }));
const soma = (k, n) => { const [y, m, d] = k.split('-').map(Number); return hojeK(new Date(y, m - 1, d + n)); };
const entre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

const ADVENTO = [['Esperança', 'Vigiar: o que esperas de Deus este ano?'], ['Paz', 'Preparar o caminho: com quem precisas de fazer as pazes?'], ['Alegria', 'Alegrar-se: quem precisa de uma visita tua?'], ['Amor', 'Acolher: que lugar tem Jesus na tua casa?']];
const PROPOSITOS = { advento: ['Rezar cinco minutos por dia', 'Ler São Lucas até ao Natal', 'Montar o presépio em família', 'Dar algo a quem precisa', 'Fazer uma boa confissão'], quaresma: ['Rezar a Via-Sacra às sextas-feiras', 'Desligar o telemóvel à refeição', 'Dar em esmola o que poupares', 'Ler um capítulo do Evangelho por dia', 'Fazer uma boa confissão'] };

function epoca(o) {
  const y = +o.data.slice(0, 4), M = moveis(y);
  if (o.tempo === 'advento') {
    const falta = entre(o.data, `${y}-12-25`); const a = ADVENTO[o.semana - 1];
    return { id: 'advento-' + y, tipo: 'advento', t: falta === 1 ? 'Amanhã é Natal' : `Faltam ${falta} dias para o Natal`, s: `Semana ${o.semana} do Advento: ${a[0].toLowerCase()}`, x: a[1],
      des: `<div class="rl-coroa" role="img" aria-label="Coroa do Advento com ${o.semana} de 4 velas acesas">${[1, 2, 3, 4].map((n) => `<i class="${n <= o.semana ? 'on' : ''}${n === 3 ? ' rosa' : ''}"></i>`).join('')}</div>` };
  }
  if (['quaresma', 'santa', 'triduo'].includes(o.tempo)) {
    const falta = entre(o.data, iso(M.pascoa)); const tot = entre(iso(M.cinzas), iso(M.pascoa));
    const jejum = o.data === iso(M.cinzas) || o.data === iso(M.sexta);
    return { id: 'quaresma-' + y, tipo: 'quaresma', t: falta === 1 ? 'Amanhã é Páscoa' : `Faltam ${falta} dias para a Páscoa`, s: 'Oração, jejum e esmola', x: jejum ? 'Hoje é dia de jejum e abstinência: uma só refeição completa e sem carne, para quem tem idade e saúde.' : 'A Quaresma prepara a Páscoa. Escolhe um propósito pequeno e cumpre-o todos os dias.',
      des: `<div class="rl-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${tot - falta}"><i style="scale:${(tot - falta) / tot} 1"></i></div>` };
  }
  return null;
}

export async function tabHoje(el, { on, arg, vai }) {
  let k = /^\d{4}-\d\d-\d\d$/.test(arg[0] || '') ? arg[0] : hojeK(); let L = null; let props = await ler('propositos', {}); const plano = await planoAtual(); const lemb = await iniciaLembretes();
  try { L = await leituras(); } catch (e) { L = null; }
  const pinta = () => {
    const o = diaLiturgico(k), hoje = k === hojeK(); const r = L ? leiturasDe(o, L) : null; const ep = epoca(o); const [y, m, d] = k.split('-');
    const lt = r ? [['Procissão de Ramos', r.ramos], ['Primeira leitura', r.l1], [r.salmo.startsWith('Sl ') ? 'Salmo' : 'Cântico', r.salmo], ['Segunda leitura', r.l2], ['Evangelho', r.ev]].filter((x) => x[1]) : [];
    const mk = misterioDe(new Date(+y, m - 1, +d)); const pr = ep && props[ep.id];
    const extra = o.nome !== o.ferial ? o.ferial : '';
    el.innerHTML = `<div class="rl-linha rl-dia"><button type="button" class="icon-btn" data-d="-1" aria-label="Dia anterior">‹</button><b>${maiuscula(dataTxt(k))}</b><button type="button" class="icon-btn" data-d="1" aria-label="Dia seguinte">›</button>${hoje ? '' : '<button type="button" class="btn ghost small" data-hoje>Hoje</button>'}</div>
      <div class="rl-duas largo">
      <section class="card rl-lit c-${o.cor}"><p class="rl-olho"><i class="rl-cor c-${o.cor}"></i>${esc(o.grau)}, cor ${COR_NOME[o.cor].toLowerCase()}</p><h2>${esc(o.nome)}</h2>${o.titulo ? `<p class="rl-corpo">${esc(maiuscula(o.titulo))}</p>` : ''}<p class="hint">${[extra, o.tempoNome, o.domingo ? `Ano ${o.ciclo}` : ''].filter(Boolean).map(esc).join(', ')}</p>
        <h3>Leituras da missa</h3>${lt.length ? `<div class="rl-lista solta">${lt.map((x) => `<button type="button" class="rl-fila" data-ref="${esc(x[1])}" data-t="${x[0]}"><span><b>${x[0]}</b><small>${esc(nomeRef(x[1]))}</small></span><em>${esc(refTxt(x[1]))}</em></button>`).join('')}</div>${r.vigilia ? '<p class="hint">Hoje a noite tem a Vigília Pascal, com várias leituras.</p>' : ''}` : '<p class="hint">As leituras não abriram. Verifica a ligação à internet.</p>'}
        <p class="hint">Aqui lês a passagem na tradução antiga. O texto que ouves na missa está em <a href="https://liturgia.pt/liturgiadiaria/dia.php?data=${k}" target="_blank" rel="noopener">liturgia.pt</a>.</p></section>
      <div class="rl-col">
        ${o.santos.length ? `<section class="card rl-santo"><p class="rl-olho">${o.santos.length > 1 ? 'Santos do dia' : 'Santo do dia'}</p>${o.santos.map((s) => `<div><h2>${esc(s.nome)}</h2>${s.titulo ? `<p class="hint">${esc(s.titulo)}</p>` : ''}<p class="rl-corpo">${esc(s.bio)}</p></div>`).join('')}</section>`
          : `<section class="card rl-santo"><p class="rl-olho">Santo do dia</p><p class="rl-corpo">Hoje o calendário de Portugal não tem santo próprio.</p><a class="btn ghost small" href="https://www.vaticannews.va/pt/santo-do-dia.html" target="_blank" rel="noopener">Ver no Vatican News</a></section>`}
        ${ep ? `<section class="card rl-epoca"><p class="rl-olho">${esc(ep.s)}</p><h2>${ep.t}</h2>${ep.des}<p class="rl-corpo">${ep.x}</p>${pr ? `<div class="rl-prop"><p><b>O teu propósito.</b> ${esc(pr.t)}</p><div class="rl-acoes"><button type="button" class="btn small" data-cumpri ${pr.dias?.includes(k) ? 'disabled' : ''}>${pr.dias?.includes(k) ? 'Cumprido hoje' : 'Cumpri hoje'}</button><button type="button" class="btn ghost small" data-prop>Mudar</button></div><p class="hint">${(pr.dias || []).length} ${(pr.dias || []).length === 1 ? 'dia cumprido' : 'dias cumpridos'}</p></div>` : '<button type="button" class="btn ghost small" data-prop>Escolher um propósito</button>'}</section>` : ''}
      </div></div>
      <section class="rl-sec"><h2 class="rl-h">Rezar ${hoje ? 'hoje' : 'neste dia'}</h2><div class="rl-grelha">
        <button type="button" class="card rl-item" data-vai="terco"><b>Terço</b><span>${MISTERIOS[mk].nome}</span></button>
        <button type="button" class="card rl-item" data-vai="oracoes/angelus"><b>${o.tempo === 'pascoa' ? 'Regina Caeli' : 'Angelus'}</b><span>Ao meio-dia</span></button>
        <button type="button" class="card rl-item" data-vai="oracoes/${new Date().getHours() < 15 ? 'manha' : 'noite'}"><b>${new Date().getHours() < 15 ? 'Oração da manhã' : 'Oração da noite'}</b><span>Uns minutos com calma</span></button>
        <button type="button" class="card rl-item" data-vai="${plano?.prox ? 'biblia/' + plano.prox.replace(' ', '/') : 'biblia/explicada'}"><b>${plano?.prox ? 'Leitura de hoje' : 'Começar a Bíblia'}</b><span>${plano?.prox ? esc(capTxt(...plano.prox.split(' ').map((x, i) => (i ? +x : x)))) : 'Escolhe um plano'}</span></button></div></section>
      <div class="rl-duas"><section class="card rl-lista"><h2 class="rl-h in">Próximas datas</h2>${proximas(k, 6).map((p) => `<button type="button" class="rl-fila" data-k="${p.data}"><span><b>${esc(p.nome)}</b><small>${maiuscula(dataTxt(p.data))}</small></span><em>${p.falta}</em></button>`).join('')}</section>
      <section class="card rl-lista"><h2 class="rl-h in">Lembretes</h2>${TIPOS.map((t) => `<div class="rl-fila"><label class="rl-sw"><input type="checkbox" role="switch" data-lon="${t[0]}" ${lemb[t[0]]?.on ? 'checked' : ''}><span><b>${t[1]}</b><small>${t[2]}</small></span></label><input type="time" data-lh="${t[0]}" value="${lemb[t[0]]?.h || t[3]}" aria-label="Hora: ${t[1]}"></div>`).join('')}<p class="hint rl-pe">Tocam como os outros avisos da app. Com a app fechada, precisam dos avisos ligados na Sincronização.</p></section></div>`;
  };
  pinta();
  const escolhe = () => {
    const ep = epoca(diaLiturgico(k)); const d = janela(`<p class="rl-olho">${ep.tipo === 'advento' ? 'Advento' : 'Quaresma'}</p><h2>Um propósito</h2><p class="rl-corpo">Escolhe um só e pequeno. Vale mais cumprir pouco do que prometer muito.</p><div class="rl-escolhas">${PROPOSITOS[ep.tipo].map((p) => `<button type="button" class="btn ghost" data-pp="${esc(p)}">${p}</button>`).join('')}</div><form><label>Ou escreve o teu<input type="text" maxlength="90" name="p"></label><div class="rl-acoes"><button class="btn small">Guardar</button></div></form>`);
    const poe = async (t) => { props = { ...props, [ep.id]: { t, dias: props[ep.id]?.dias || [] } }; await guarda('propositos', props); d.close(); if (el.isConnected) pinta(); };
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-pp]'); if (b) poe(b.dataset.pp); });
    d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const t = e.target.p.value.trim(); if (t) poe(t); });
  };
  on(el, 'click', async (e) => {
    const g = (s) => e.target.closest(s); let x;
    if ((x = g('[data-d]'))) { k = soma(k, +x.dataset.d); vibra('leve'); pinta(); } else if (g('[data-hoje]')) { k = hojeK(); pinta(); }
    else if ((x = g('[data-k]'))) { k = x.dataset.k; pinta(); scrollTo({ top: 0 }); } else if ((x = g('[data-ref]'))) abreRef(x.dataset.ref, x.dataset.t);
    else if ((x = g('[data-vai]'))) vai(x.dataset.vai); else if (g('[data-prop]')) escolhe();
    else if (g('[data-cumpri]')) { const id = epoca(diaLiturgico(k)).id; const p = props[id]; p.dias = [...new Set([...(p.dias || []), k])]; await guarda('propositos', props); vibra('feito'); pinta(); }
  });
  on(el, 'change', async (e) => {
    const { lon, lh } = e.target.dataset; if (lon) lemb[lon] = { ...lemb[lon], on: e.target.checked }; else if (lh && e.target.value) lemb[lh] = { ...lemb[lh], h: e.target.value }; else return;
    await guardaLembretes(lemb); vibra('leve');
  });
}
