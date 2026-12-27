import { comAnular } from './anular.js';
import { db } from './db.js';
import { showLock as lockScreen, isUnlocked, lockNow, LOCK_SVG } from './lock.js';
import { lerNumero, semAcentos } from './tabela.js';
import { imc, metaMinima, energia, marcos, ritmo, diaLeve, animoEmBaixo, proposta, reuniao, paraLevar, eCrise, eAlarme } from './gold-regras.js';
import { EQUIPA, quem, FONTES, FOCOS, MANHAS, LANCHES, ATIVIDADES, EVITAR, ZONAS, PERGUNTAS, CONSULTAS } from './gold-equipa.js';
import { confereExame, confereJunta, emTexto, semNomes, lerFicheiros } from './gold-leitura.js';
import { valoresDe, dataDe, controloDe, prazo } from './gold-valores.js';
import { EXCLUI, REFS, escolhe, prato, semanaDe, semProibidos } from './gold-pratos.js';
import { abreIngredientes, ingrediente, isoSemana, segundaDe, simples, somaHabituais } from './casa-receitas.js';
import { pushOn, schedulePush } from './push.js';
import { MESES, nice, docRow, consultaRow, fichas, paraGuardar } from './saude-fichas.js';

// Gold 80: peso, movimento, comida e ânimo, com uma equipa de especialistas virtuais. Não são médicos e a app diz isso.
// Os registos ficam na loja da Saúde (chaves «gold:…»), por isso estão cifrados no aparelho e atrás do mesmo código.
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], DIAS7 = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const p2 = (n) => String(n).padStart(2, '0'), keyOf = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), hojeK = () => keyOf(new Date());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num2 = (n) => String(Math.round(n * 1000) / 1000).replace('.', ','), num = (n) => String(Math.round(n * 10) / 10).replace('.', ','), dia = (k) => `${Number(k.slice(8))} ${MES[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;
const cara = (e) => `<span class="gd-cara" style="--q:${e.cor}">${svg(e.ic)}</span>`;
const fontes = (ids) => `<p class="gd-f">Fonte: ${ids.map((i) => `<a href="${FONTES[i][1]}" target="_blank" rel="noopener">${esc(FONTES[i][0])}</a>`).join(' · ')}</p>`;
const semana = (k) => Math.floor((Date.parse(k + 'T12:00:00') / 864e5 + 3) / 7);
const ANIMO = [[1, 'Muito em baixo'], [2, 'Em baixo'], [3, 'Assim-assim'], [4, 'Bem'], [5, 'Muito bem']], DORES = [[0, 'Sem dor'], [2, 'Leve'], [5, 'Média'], [8, 'Forte']], ENERGIA = [[1, 'Pouca'], [2, 'Média'], [3, 'Boa']];
const linhas = (primeira = '1411') => `<div class="gd-lin">${[['1411', '1411'], ['808242424', '808 24 24 24'], ['112', '112']].sort((a, b) => (b[0] === primeira) - (a[0] === primeira)).map(([n, t]) => `<a class="btn${n === primeira ? '' : ' ghost'} small" href="tel:${n}">Ligar ${t}</a>`).join('')}</div>`;
const CRISE = 'Obrigado por me dizeres isto. O que sentes é importante, e não tens de passar por este momento sem ninguém.\nLiga agora 1411. É a linha de prevenção do suicídio: é gratuita, atende a qualquer hora e do outro lado está um profissional de saúde mental.\nSe estás em perigo neste momento, liga 112. Se puderes, chama alguém para ao pé de ti.';
const ALARME = 'Isto precisa de ser visto por um médico agora, e não por mim.\nLiga 112 ou vai já às urgências. Se tiveres dúvidas, liga SNS 24, 808 24 24 24. Diz logo que tens a coluna operada, se for o caso.';
const novasPerguntas = () => PERGUNTAS.map((q) => ({ q, r: '' }));

// Quando chega algo do outro aparelho, a app volta a desenhar a secção: o sítio onde se estava fica guardado aqui até trancar.
const inicio = () => ({ tab: 'hoje', esp: '', plano: 'comer', dia: (new Date().getDay() + 6) % 7, pensa: '', editar: false, falhou: '', ler: null, txt: new Map(), vez: null, procura: false, ctrlM: '', abre: '', rasc: '', resp: '', sem: null, vistos: {}, mes: hojeK().slice(0, 7), diaC: '' });
let st = inicio();

export function renderGold(main) {
  let disposed = false; const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  const teardown = () => offs.splice(0).forEach((f) => f());
  const showLock = () => { st = inicio(); return lockScreen(main, on, () => disposed, 'Gold 80', () => { teardown(); showApp(); }); };

  function showApp() {
    let ped = null, LER = null, S = null, ro = null, fila = [], total = 0;
    // Vem do aviso da véspera: abre em Consultas, com o que é para levar em cima.
    let mostraLevar = (location.hash.match(/^#\/?gold\/(levar|disse|pedidos)\b/) || [''])[1]; if (mostraLevar) { st.tab = 'consulta'; st.esp = ''; st.editar = false; history.replaceState(null, '', '#/gold'); }
    if (/^#\/?gold\/progresso\b/.test(location.hash)) { mostraLevar = 'analises'; st.tab = 'progresso'; st.esp = ''; st.editar = false; history.replaceState(null, '', '#/gold'); }
    main.innerHTML = `<div class="gd"><div class="page-head"><div><div class="eyebrow">A tua equipa de saúde</div><h1 class="title">Gold 80</h1><div class="subtitle">Um passo de cada vez, com quem cuida de ti.</div></div>
      <div class="sd-head-actions"><div class="seg" role="tablist" aria-label="Partes do Gold 80" hidden>${[['hoje', 'Hoje'], ['equipa', 'Equipa'], ['plano', 'Plano'], ['progresso', 'Progresso'], ['consulta', 'Consultas'], ['exames', 'Exames']].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</div>
      <button class="icon-btn" id="gd-lock" aria-label="Trancar o Gold 80">${LOCK_SVG}</button></div></div><div id="gd-body"></div></div><div class="toast" id="gd-toast" role="status" aria-live="polite"></div>`;
    const $ = (s) => main.querySelector(s), body = $('#gd-body');
    const toast = (m) => { const t = $('#gd-toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };

    const fx = fichas({ main, on, toast, load: () => load(), aoFechar: (guardou) => { const c = st.ctrlM; st.ctrlM = ''; if (c && guardou) c.startsWith('pedido:') ? db.del('saude', 'gold:' + c).then(() => load()) : tratado(c); if (guardou && fila.length) proximo(); else fila = []; } });

    async function load() {
      let rows; try { rows = await db.all('saude'); } catch (e) { if (e.trancado) return; throw e; }
      if (disposed) return;
      const m = new Map(rows.filter(([k]) => String(k).startsWith('gold:'))), de = (p) => [...m].filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(p.length), v]);
      S = { perfil: m.get('gold:perfil') || null, pesos: de('gold:peso:').map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date)), dias: new Map(de('gold:dia:')), conversas: Object.fromEntries(de('gold:conversa:').map(([k, v]) => [k, v.msgs || []])), leituras: Object.fromEntries(de('gold:leitura:')), junta: m.get('gold:junta') || null, dados: Object.fromEntries(de('gold:dados:')), ctrl: de('gold:controlo:').map(([k, v]) => ({ ...v, date: k.slice(0, 10), id: k.slice(11) })).sort((a, b) => a.date.localeCompare(b.date)), semAviso: m.has('gold:semaviso'), pedidos: de('gold:pedido:').map(([k, v]) => ({ ...v, k, date: k.slice(0, 10) })).sort((a, b) => a.date.localeCompare(b.date)), disse: de('gold:disse:').map(([k, v]) => ({ k, c: k.split(':').slice(0, -1).join(':'), ...v })).sort((a, b) => b.em - a.em), leva: Object.fromEntries(de('gold:leva:').map(([k, v]) => [k, v.ok || []])), ementas: Object.fromEntries(de('gold:ementa:')), casa: Object.fromEntries(await Promise.all([0, 1].map(async (n) => { const w = semanaN(n).w; return [w, (await db.get('settings', 'casa-plano:' + w)) || {}]; }))), valores: rows.map((r) => r[1]).filter((v) => v?.type === 'valor'), perguntas: (m.get('gold:perguntas') || {}).lista || novasPerguntas(),
        consultas: rows.map((r) => r[1]).filter((v) => v?.type === 'consulta').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), docs: rows.map((r) => r[1]).filter((v) => v?.type === 'doc').sort((a, b) => (b.date || '').localeCompare(a.date || '')) };
      if (!ped) { [ped, { LER }] = await Promise.all([import('./vg-pedido.js'), import('./voz.js')]); if (disposed) return; }
      await acertaControlos(); await acertaDisse(); if (disposed) return; paint(); aEspera(); if (st.tab === 'exames') procura();
    }
    // Quem já contou o que o médico disse foi à consulta: fica como feita.
    async function acertaDisse() {
      const cs = new Set(S.disse.map((x) => x.c)); for (const c of S.consultas) if (!c.done && c.date <= hojeK() && cs.has(idC(c))) { try { await db.set('saude', c.id, { ...(await db.get('saude', c.id)), done: true }); c.done = true; } catch (e) { return; } }
    }
    const idC = (c) => (/^consulta:/.test(c.id) ? c.id : 'consulta:' + c.id);
    // O peso que se disse à Angel com o Gold 80 trancado guarda-se agora.
    const aEspera = async () => { const r = await (await import('./vg-corpo.js')).pesoEmEspera().catch(() => null); if (r && !disposed) { await load(); toast(r.text); }
      const v = await (await import('./vg-valores.js')).valorEmEspera().catch(() => null); if (v && !disposed) { st.resp = v.curto || v.text; st.tab = 'progresso'; st.esp = ''; st.editar = false; paint(); } };
    const guarda = async (k, v) => { try { await db.set('saude', 'gold:' + k, { ...v, type: 'gold' }); return true; } catch (e) { toast(e.trancado ? 'Está trancado. Abre outra vez com o código.' : 'Não consegui guardar. O aparelho pode estar sem espaço.'); return false; } };
    const guardaPerfil = async (x) => { if (await guarda('perfil', { ...S.perfil, ...x })) S.perfil = { ...S.perfil, ...x }; };
    const registo = () => S.dias.get(hojeK()) || {}, atual = () => S.pesos.at(-1);
    const temMeta = () => S.perfil && S.pesos.length;

    // ---------- começar ----------
    function formulario() {
      const p = S.perfil || {}, novo = !temMeta(), v = (x) => (x == null ? '' : String(x).replace('.', ','));
      const campo = (n, l, x, extra = '', u = '') => `<label class="gd-c"><span>${l}</span><span class="gd-u"><input name="${n}" value="${esc(v(x))}" inputmode="decimal" autocomplete="off" ${extra}>${u ? `<i>${u}</i>` : ''}</span></label>`;
      return `<form class="card gd-form" id="gd-form" novalidate>
        <header><h2>${novo ? 'Primeiro, deixa-me conhecer-te' : 'Os meus dados'}</h2><p>${novo ? 'Leva um minuto. ' : ''}Fica tudo cifrado no teu aparelho, atrás do teu código, como a Saúde.</p></header>
        <div class="gd-campos">${novo ? campo('kg', 'Peso de hoje', '', 'required', 'kg') : ''}${campo('altura', 'Altura', p.altura, 'required placeholder="Ex.: 175"', 'cm')}${campo('meta', 'Peso que quero ter', p.meta ?? 80, 'required', 'kg')}${campo('nasc', 'Ano em que nasci', p.nasc, 'placeholder="Ex.: 1980" maxlength="4"')}
          <label class="gd-c"><span>Sexo, para a conta das calorias</span><select name="sexo"><option value="">Não dizer</option><option value="m"${p.sexo === 'm' ? ' selected' : ''}>Masculino</option><option value="f"${p.sexo === 'f' ? ' selected' : ''}>Feminino</option></select></label>
          ${campo('limite', 'Peso máximo que posso pegar', p.limite, 'placeholder="Ex.: 10"', 'kg')}${campo('passeio', 'Quanto ando seguido sem dor', p.passeio, 'placeholder="Ex.: 10"', 'min')}</div>
        <fieldset><legend>O que já foi operado ou me limita</legend><div class="gd-chips">${ZONAS.map((z) => `<label class="chip gd-ck"><input type="checkbox" name="zonas" value="${esc(z)}"${(p.zonas || []).includes(z) ? ' checked' : ''}>${esc(z)}</label>`).join('')}</div></fieldset>
        <fieldset><legend>Também conta</legend><div class="gd-chips"><label class="chip gd-ck"><input type="checkbox" name="estatina"${p.estatina ? ' checked' : ''}>Tomo um medicamento para o colesterol</label><label class="chip gd-ck"><input type="checkbox" name="comida"${p.comida ? ' checked' : ''}>Prefiro não ver calorias</label></div></fieldset>
        <p class="hint">Os especialistas daqui são virtuais e trabalham com informação de fontes de saúde. Não são médicos e não substituem os teus. Antes de mexeres mais o corpo, o teu médico tem de dizer que sim.</p>
        <p class="gd-erro" role="alert"></p><div class="gd-lin"><button class="btn" type="submit">${novo ? 'Começar' : 'Guardar'}</button>${novo ? '' : '<button class="btn ghost" type="button" data-g="fecha-form">Voltar</button>'}</div></form>`;
    }
    async function guardaForm(f) {
      const erro = (n, t) => { f.querySelector('.gd-erro').textContent = t; f.elements[n].focus(); return null; };
      const n = (k) => { const s = f.elements[k]?.value.trim(); return s ? lerNumero(s) : null; }, vazio = (k) => !f.elements[k].value.trim();
      const novo = !!f.elements.kg, kg = novo ? n('kg') : atual().kg; let altura = n('altura'); if (altura && altura < 3) altura = Math.round(altura * 100);
      if (novo && !(kg >= 35 && kg <= 300)) return erro('kg', 'Escreve o teu peso em quilos, por exemplo 92,5.');
      if (!(altura >= 120 && altura <= 230)) return erro('altura', 'Escreve a altura em centímetros, por exemplo 175.');
      const meta = n('meta'), min = metaMinima(altura); if (!(meta >= min)) return erro('meta', `Para a tua altura, a meta não deve ser menos de ${min} kg. Abaixo disso já não é saudável.`);
      if (meta > 300) return erro('meta', 'Confirma o peso que queres ter.');
      const nasc = n('nasc'), ano = new Date().getFullYear(); if (!vazio('nasc') && !(Number.isInteger(nasc) && nasc >= ano - 100 && nasc <= ano - 18)) return erro('nasc', 'Confirma o ano em que nasceste. Esta parte é só para adultos.');
      const limite = n('limite'); if (!vazio('limite') && !(limite > 0 && limite <= 100)) return erro('limite', 'Escreve só o número de quilos.');
      const passeio = n('passeio'); if (!vazio('passeio') && !(passeio >= 0 && passeio <= 300)) return erro('passeio', 'Escreve só os minutos, por exemplo 10.');
      const p = S.perfil || {};
      // O plano parte de baixo: nunca mais de 15 minutos no arranque, mesmo que a pessoa já ande mais.
      const x = { altura, meta, nasc, sexo: f.elements.sexo.value, limite, zonas: [...f.querySelectorAll('[name=zonas]:checked')].map((i) => i.value), estatina: f.elements.estatina.checked, comida: f.elements.comida.checked, passeio: passeio == null ? (p.passeio || 5) : novo ? Math.max(5, Math.min(15, Math.round(passeio))) : Math.max(5, Math.min(30, Math.round(passeio))) };
      if (novo) { x.inicio = kg; x.inicioEm = hojeK(); if (!await guarda('peso:' + hojeK(), { kg })) return; S.pesos = S.pesos.filter((q) => q.date !== hojeK()).concat({ date: hojeK(), kg }).sort((a, b) => a.date.localeCompare(b.date)); }
      await guardaPerfil(x); st.editar = false; paint(); if (novo) toast('Está pronto. A tua equipa já cá está.'); else toast('Guardado.'); scrollTo({ top: 0 });
    }

    // ---------- hoje ----------
    function objetivos(d) {
      const p = S.perfil, f = FOCOS[semana(hojeK()) % FOCOS.length], cam = (p.ativ || {}).caminhar;
      const mov = cam === 'sim' ? `Caminhar ${p.passeio || 5} minutos no plano` : 'Levantar-me da cadeira algumas vezes, sem forçar';
      if (diaLeve(d)) return [['psicologia', 'mente', 'Uma coisa pequena que me faça bem'], ['nutricao', 'comer', 'Comer às horas, sem exigir mais nada de mim']];
      return [['nutricao', 'comer', f[0]], ['movimento', 'mov', mov], ['psicologia', 'mente', f[1]], ['coluna', 'coluna', p.limite ? `Não pegar em mais de ${num(p.limite)} kg` : 'Pedir ajuda com os pesos']];
    }
    function heroi() {
      const p = S.perfil, u = atual(), total = p.inicio - p.meta, feito = Math.max(0, p.inicio - u.kg), pct = total > 0 ? Math.min(1, feito / total) : 1, prox = marcos(p.inicio, p.meta, u.kg).find((m) => !m.feito);
      return `<section class="card gd-heroi" aria-label="O meu caminho"><div class="gd-anel"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"></circle>${pct > 0 ? `<circle class="on" cx="60" cy="60" r="52" stroke-dasharray="${(pct * 326.7).toFixed(1)} 326.7"></circle>` : ''}</svg><div><b>${num(u.kg)}</b><span>kg</span></div></div>
        <div class="gd-ht"><h2>${!prox ? 'Chegaste à tua meta.' : feito > 0 ? `Já deixaste ${num(feito)} kg para trás.` : 'O primeiro passo já está dado.'}</h2>
        <p>${prox ? `Próximo marco: <b>${num(prox.kg)} kg</b>. Faltam ${num(u.kg - prox.kg)} kg.` : 'Agora é cuidar do que conquistaste.'}</p><p class="gd-hs">Meta: ${num(p.meta)} kg</p></div></section>`;
    }
    const escolha = (campo, xs, v) => `<div class="gd-esc" role="group">${xs.map(([n, t]) => `<button type="button" class="chip${v === n ? ' on' : ''}" aria-pressed="${v === n}" data-dia="${campo}" data-n="${n}">${t}</button>`).join('')}</div>`;
    function hoje() {
      const d = registo(), leve = diaLeve(d), u = atual(), baixo = animoEmBaixo(S.dias, hojeK()), obj = objetivos(d), pr = proposta(S.perfil, S.dias, hojeK()), ult = Math.round((Date.parse(hojeK()) - Date.parse(u.date)) / 864e5);
      return `${heroi()}<div class="sd-grid">${levar(1)}${disse(true)}
        <section class="card sd-panel gd-ci"><h2 class="card-title">Como estás hoje?</h2>
          <h3>Ânimo</h3>${escolha('animo', ANIMO, d.animo)}<h3>Dor</h3>${escolha('dor', DORES, d.dor)}<h3>Energia</h3>${escolha('energia', ENERGIA, d.energia)}
          ${d.animo <= 2 || baixo ? `<div class="gd-aviso cuida"><b>${baixo ? 'Tens tido muitos dias assim.' : 'Obrigado por dizeres a verdade.'}</b><p>${baixo ? 'Mereces ajuda a sério, de uma pessoa. Fala com o teu médico, ou liga 808 24 24 24 e pede o aconselhamento psicológico.' : 'Um dia em baixo não apaga nada do que já fizeste. Hoje a lista é curta de propósito.'} Se pensares em fazer mal a ti, liga 1411.</p>${linhas()}</div>` : ''}
          ${d.dor >= 7 ? '<div class="gd-aviso alerta"><b>Hoje, descansa do esforço.</b><p>Se a dor é nova, se aparece fraqueza ou dormência, ou se tens dificuldade em urinar, liga 112 ou vai às urgências.</p></div>' : ''}</section>
        <section class="card sd-panel"><h2 class="card-title">${leve ? 'Hoje, basta isto' : 'Pequenos objetivos de hoje'}</h2><div class="gd-obj">${obj.map(([q, id, t]) => `<label class="gd-o"><input type="checkbox" data-feito="${id}"${(d.feitos || []).includes(id) ? ' checked' : ''}>${cara(quem(q))}<span><b>${esc(t)}</b><small>${quem(q).nome}</small></span></label>`).join('')}</div>
          ${pr ? `<div class="gd-aviso"><b>Proposta da fisioterapia</b><p>${pr.txt} Passaria para ${pr.min} minutos.</p><div class="gd-lin"><button class="btn small" data-g="aceita" data-n="${pr.min}">Aceito</button><button class="btn ghost small" data-g="mantem">Fico como estou</button></div></div>` : ''}</section>
        <section class="card sd-panel sd-wide"><div class="sd-panel-head"><h2 class="card-title">Pesagem</h2><span class="hint">Uma vez por semana chega, de manhã. ${ult > 0 ? `Última: ${dia(u.date)}.` : 'A de hoje está guardada.'}</span></div>
          <form class="gd-peso" id="gd-peso" novalidate><label class="gd-c"><span>Peso</span><span class="gd-u"><input name="kg" inputmode="decimal" autocomplete="off" placeholder="${num(u.kg)}"><i>kg</i></span></label><label class="gd-c"><span>Cintura, se quiseres</span><span class="gd-u"><input name="cintura" inputmode="decimal" autocomplete="off"><i>cm</i></span></label><label class="gd-c"><span>Dia</span><input name="date" type="date" value="${hojeK()}" max="${hojeK()}"></label><button class="btn" type="submit">Guardar</button></form>
          <label class="sd-check gd-av"><input type="checkbox" data-avisa${S.semAviso ? '' : ' checked'}><span>Avisar-me uma semana depois da última pesagem. O aviso não fala de peso.</span></label>${!S.semAviso && !pushOn() ? '<div class="gd-lin gd-avl"><span class="hint">Os avisos estão desligados neste aparelho.</span><button class="btn ghost small" data-g="avisos">Ligar</button></div>' : ''}</section></div>`;
    }

    // ---------- equipa ----------
    function equipa() {
      if (st.esp) return conversa(quem(st.esp));
      return `${cartaoExames()}<section class="card sd-panel gd-reu"><h2 class="card-title">A reunião da tua equipa</h2><ul>${reuniao(S, hojeK()).map(([q, t]) => `<li>${cara(quem(q))}<p><b>${quem(q).nome}</b>${esc(t)}</p></li>`).join('')}</ul></section>
        <div class="gd-eq">${EQUIPA.map((e) => `<button class="card gd-e" data-esp="${e.id}">${cara(e)}<b>${e.nome}</b><span>${e.faz}</span></button>`).join('')}</div>
        <p class="hint">São especialistas virtuais, e não pessoas. Servem para te orientar entre consultas. As decisões sobre a tua saúde são do teu médico contigo.</p>`;
    }
    const falaHtml = (m) => `<div class="im-msg ${m.r === 'u' ? 'eu' : 'ele'}">${String(m.t).split('\n').filter((l) => l.trim()).map((l) => `<p>${esc(l.replace(/^\s*[-•*]\s+/, '• '))}</p>`).join('')}${m.linhas ? linhas(m.linhas) : ''}</div>`;
    function conversa(e) {
      const ms = S.conversas[e.id] || [], ia = S.perfil.ia === 'sim';
      return `<div class="gd-ch"><button class="btn ghost small" data-esp="">Voltar à equipa</button><header>${cara(e)}<div><h2>${e.nome}</h2><p>Especialista virtual. ${e.faz}.</p></div></header></div>
        <div class="sd-grid gd-cv"><section class="card sd-panel"><h2 class="card-title">Respostas prontas</h2><div class="gd-qs">${e.qs.map(([q, r, f]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p>${fontes(f)}</details>`).join('')}</div></section>
        <section class="card im-chat" style="--im-b:${e.cor}"><h2 class="card-title">Fala comigo</h2>
          <div class="im-msgs" aria-live="polite">${ms.length ? ms.map(falaHtml).join('') : '<p class="im-vazio">Escreve o que te preocupa. Aqui ninguém te julga.</p>'}${st.pensa === e.id ? '<div class="im-msg ele pensa" role="status" aria-label="A pensar"><i></i><i></i><i></i></div>' : ''}</div>
          ${st.falhou === e.id ? '<div class="gd-aviso"><b>Agora não há nenhum servidor privado livre.</b><p>Podes tentar mais tarde. Ou envio só a tua pergunta e o limite de peso a um servidor gratuito que pode guardar o texto. Não escrevas o teu nome.</p><div class="gd-lin"><button class="btn small" data-g="aberto">Enviar mesmo assim</button><button class="btn ghost small" data-g="repete">Tentar outra vez</button></div></div>' : ''}
          ${ia ? `<form class="im-cx" id="gd-chat"><input name="t" maxlength="600" placeholder="Escreve aqui" aria-label="Mensagem para ${e.nome}" autocomplete="off"><button class="im-env" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>
          <p class="hint">Pode enganar-se. Não decidas nada sobre remédios ou exercício só com isto.${ms.length ? ' <button type="button" class="linkish" data-g="limpa">Apagar a conversa</button>' : ''}</p>`
          : `<div class="gd-aviso"><b>Antes de falarmos</b><p>As tuas perguntas são respondidas por uma IA gratuita, em servidores que não guardam o texto nem aprendem com ele. Vão a pergunta, a tua idade, o IMC, o limite de peso e as zonas operadas. O teu nome não vai. A conversa fica guardada só aqui, cifrada.</p><div class="gd-lin"><button class="btn small" data-g="ia">Concordo</button></div></div>`}</section></div>`;
    }
    // O que se sabe dos exames só vai a quem já aceitou enviá-los.
    const evolucao = () => { const g = new Map(); [...S.valores].sort((a, b) => a.date.localeCompare(b.date)).forEach((v) => { const k = `${v.name} (${v.unit})`; g.set(k, [...(g.get(k) || []), `${num2(v.value)} em ${v.date}`]); }); return [...g].slice(0, 16).map(([k, xs]) => `${k}: ${xs.slice(-4).join('; ')}`).join('\n'); };
    // O que os médicos disseram: só vai com um sim próprio, sem o nome da pessoa nem o dos médicos.
    const nomeC = (id) => { const c = S.consultas.find((x) => idC(x) === id); return c ? `${c.specialty || 'Consulta'}, ${dia(c.date)}` : ''; };
    const ditos = (max) => { const l = [...S.disse.map((x) => `${nomeC(x.c) || dia(keyOf(new Date(x.em)))}: ${x.t}`), ...S.perguntas.filter((x) => x.r).map((x) => `À pergunta «${x.q}» o médico respondeu: ${x.r}`)]; return l.length ? semNomes('O que os médicos já disseram à pessoa (vale mais do que qualquer conselho geral):\n' + l.join('\n'), S.perfil.nome || '').slice(0, max) : ''; };
    function contexto(comExames) {
      const p = S.perfil, u = atual(), d = registo(), at = Object.entries(p.ativ || {}), nome = (id) => (ATIVIDADES.find((a) => a[0] === id) || [])[1];
      return [p.nasc && `Idade: ${new Date().getFullYear() - p.nasc}`, `IMC: ${num(imc(u.kg, p.altura))}`, `Peso ${num(u.kg)} kg, meta ${num(p.meta)} kg`, p.limite && `O médico proibiu pegar em mais de ${num(p.limite)} kg`, p.zonas?.length && `Zonas operadas ou limitadas: ${p.zonas.join(', ')}`, p.estatina && 'Toma um medicamento para o colesterol', p.comida && 'Prefere não falar de calorias',
        at.some((a) => a[1] === 'sim') && `O médico já disse sim a: ${at.filter((a) => a[1] === 'sim').map((a) => nome(a[0])).join('; ')}`, at.some((a) => a[1] === 'nao') && `O médico disse não a: ${at.filter((a) => a[1] === 'nao').map((a) => nome(a[0])).join('; ')}`, !at.some((a) => a[1] === 'sim') && 'Ainda sem autorização do médico para mais exercício', d.animo && `Ânimo hoje: ${d.animo} em 5`, d.dor != null && `Dor hoje: ${d.dor} em 10`, marcadas().length && `Consultas já marcadas: ${marcadas().map((c) => c.specialty).join(', ')}`, p.semConsulta?.length && `Especialidades que tirou do plano: ${p.semConsulta.join(', ')}`,
        p.iaDisse && ditos(1800), comExames && S.ctrl.length && `Controlos pedidos nos relatórios: ${S.ctrl.map((c) => `${tituloDe(c.id)}, até ${c.date}${c.date < hojeK() ? ' (em atraso)' : ''}`).join('; ')}`, comExames && S.valores.length && `Evolução das análises:\n${evolucao()}`].filter(Boolean).join('\n');
    }
    async function pergunta(id, t, { aberto = false, repete = false } = {}) {
      if (st.pensa) return; const ms = S.conversas[id] = S.conversas[id] || [], junta = async (m) => { ms.push(m); while (ms.length > 60) ms.shift(); await guarda('conversa:' + id, { msgs: ms }); };
      // Perigo não espera por uma IA nem sai do aparelho.
      const perigo = eCrise(t) ? { t: CRISE, linhas: '1411' } : eAlarme(t) ? { t: ALARME, linhas: '112' } : null;
      const sy = perigo || await import('./sync.js');
      if (!perigo && !sy.syncState().signedIn) { const c = $('#gd-chat [name=t]'); if (c) c.value = t; toast('Para falar com a equipa, entra primeiro na tua conta.'); (await import('./sync-ui.js')).openSyncDialog(); return; }
      st.falhou = ''; if (!repete) await junta({ r: 'u', t });
      if (perigo) { await junta({ r: 'a', ...perigo }); return paint(1); }
      const eu = st; st.pensa = id; paint(1);
      const acaba = () => { eu.pensa = ''; if (!disposed) paint(1); else if (eu === st && location.hash === '#/gold') window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } })); };
      try {
        const antes = aberto ? [] : ms.slice(0, -1).filter((m) => !m.linhas).slice(-6).map((m) => ({ r: m.r, t: m.t.slice(0, 900) }));
        const r = await sy.callFunction('planner-gold', { quem: id, pergunta: t, antes, contexto: aberto ? (S.perfil.limite ? `O médico proibiu pegar em mais de ${num(S.perfil.limite)} kg` : '') : (contexto(!!S.perfil.iaExames) + (S.perfil.iaExames && lidos().length ? '\n\nO que dizem os exames:\n' + emTexto(lidos(), 4500) : '')).slice(0, 6000), aberto });
        if (!r || !r.texto) throw new Error('vazio'); await junta({ r: 'a', t: r.texto });
      } catch (e) {
        if ([409, 429, 502, 503, 504].includes(e.status)) eu.falhou = id; else if (!disposed) toast(e.status === 401 ? 'A sessão acabou. Entra outra vez na tua conta.' : 'Não consegui responder agora. Vê as respostas prontas, que funcionam sem internet.');
      }
      acaba();
    }

    // ---------- à mesa: almoços e jantares da semana, daqui para as Refeições e as Compras da Casa ----------
    // 'gold:ementa:<semana>' {p: {0..6: {almoco, jantar}} (ids), foi: {'0|almoco': nome}}  foi = o que daqui passou para a Casa
    const semanaN = (n) => { const s = segundaDe(new Date()); s.setDate(s.getDate() + 7 * n); return { s, w: isoSemana(s) }; };
    const gosto = () => ({ nao: S.perfil.naoComo, fora: S.perfil.pratosFora });
    // Ao fim de semana já se pensa na semana seguinte.
    function aSemana() {
      const hj = (new Date().getDay() + 6) % 7, n = st.sem ?? (hj > 4 ? 1 : 0), { s, w } = semanaN(n), g = S.ementas[w] || {}, foi = g.foi || {}, C = S.casa[w] || {}, P = semanaDe(w, g.p, gosto());
      const lugares = DIAS7.map((_, d) => d).filter((d) => n || d >= hj).flatMap((d) => REFS.map((r) => { const k = d + '|' + r, x = prato(P[d][r]), c = (C[d]?.[r] || '').trim(); return { d, r, k, x, c, meu: !!c && c !== foi[k], igual: !!x && c === x.n }; }));
      return { n, s, w, g, foi, C, P, lugares, porPassar: lugares.filter((l) => l.x && !l.meu && !l.igual) };
    }
    function mesa() {
      const A = aSemana(), p = S.perfil, nao = p.naoComo || [], fora = p.pratosFora || [], prontos = A.lugares.some((l) => l.c) && !A.porPassar.length;
      const lugar = (l) => `<div class="gd-ml"><small>${l.r === 'almoco' ? 'Almoço' : 'Jantar'}</small><b>${esc(l.meu ? l.c : l.x?.n || 'Sem ideias com o que não comes')}</b>${l.meu ? '<span class="hint">Escrito por ti na Casa</span>' : l.x ? `<div class="gd-lin"><button class="btn ghost small" data-troca="${l.k}" aria-label="Trocar ${esc(l.x.n)}">Trocar</button><button class="btn ghost small" data-nunca="${l.x.id}" aria-label="Não voltar a propor ${esc(l.x.n)}">Não gosto</button></div>` : ''}</div>`;
      return `<section class="card sd-panel sd-wide gd-mesa"><div class="sd-panel-head"><h2 class="card-title">A tua semana à mesa</h2><div class="gd-esc" role="group" aria-label="Semana">${['Esta semana', 'Próxima semana'].map((t, i) => `<button class="chip${A.n === i ? ' on' : ''}" aria-pressed="${A.n === i}" data-sem="${i}">${t}</button>`).join('')}</div></div>
        <p>A nutrição propõe sobretudo peixe, leguminosas e carne branca, com pouca carne vermelha e sem fritos nem enchidos. Troca o que não te apetecer. Se puderes, começa por uma sopa de legumes.</p>
        <details class="gd-nc"${st.abre === 'nao' ? ' open' : ''}><summary>O que não como${nao.length ? `: ${EXCLUI.filter((x) => nao.includes(x.id)).map((x) => x.n.toLowerCase()).join(', ')}` : ''}</summary><div class="gd-esc" role="group" aria-label="O que não como">${EXCLUI.map((x) => `<button class="chip${nao.includes(x.id) ? ' on' : ''}" aria-pressed="${nao.includes(x.id)}" data-nao="${x.id}">${x.n}</button>`).join('')}</div><p class="hint">Se tens uma alergia, lê sempre os rótulos. Isto só evita os pratos que levam esse ingrediente.</p>${fora.length ? `<button class="btn ghost small" data-g="repoe-pratos">Repor ${fora.length === 1 ? 'o prato que tiraste' : `os ${fora.length} pratos que tiraste`}</button>` : ''}</details>
        <div class="gd-ms">${DIAS7.map((nome, d) => { const ls = A.lugares.filter((l) => l.d === d); if (!ls.length) return ''; const x = new Date(A.s); x.setDate(x.getDate() + d); return `<div class="gd-md"><h3>${nome}<small>${x.getDate()} ${MES[x.getMonth()]}</small></h3>${ls.map(lugar).join('')}</div>`; }).join('')}</div>
        <div class="gd-lin">${prontos ? '<button class="btn" data-g="compras">Juntar ingredientes às Compras</button><span class="hint">Está nas Refeições da Casa.</span>' : `<button class="btn" data-g="mesa"${A.porPassar.length ? '' : ' disabled'}>Pôr nas Refeições da Casa</button><span class="hint">O que já escreveste na Casa fica como está.</span>`}</div></section>`;
    }
    const guardaEmenta = async (w, x) => { const v = { ...S.ementas[w], ...x }; if (!await guarda('ementa:' + w, v)) return false; S.ementas[w] = v; return true; };
    async function trocaPrato(k) {
      const A = aSemana(), [d, r] = k.split('|'), agora = A.P[d][r], v = st.vistos[A.w + k] ||= [];
      if (!v.includes(agora)) v.push(agora);
      let novo = escolhe(A.P, Number(d), r, A.w, gosto(), v); if (v.includes(novo)) { st.vistos[A.w + k] = [agora]; novo = escolhe(A.P, Number(d), r, A.w, gosto(), [agora]); } // já os viu todos: volta ao princípio
      if (!novo || novo === agora) { toast('Não tenho outro prato para aqui.'); return; }
      A.P[d][r] = novo; if (await guardaEmenta(A.w, { p: A.P })) paint(); main.querySelector(`[data-troca="${k}"]`)?.focus({ preventScroll: true });
    }
    async function poeNaCasa() {
      const A = aSemana(), K = 'casa-plano:' + A.w, xs = A.porPassar; if (!xs.length) return;
      await comAnular(xs.length === 1 ? 'Refeição posta na Casa' : `${xs.length} refeições postas na Casa`, async () => {
        const C = { ...(await db.get('settings', K)) }, foi = { ...A.foi }, R = { ...(await db.get('settings', 'casa-receitas')) };
        for (const l of xs) {
          const c = (C[l.d]?.[l.r] || '').trim(); if (c && c !== foi[l.k]) continue; // entretanto escreveu lá outra coisa
          C[l.d] = { ...C[l.d], [l.r]: l.x.n }; foi[l.k] = l.x.n; R[simples(l.x.n)] ||= l.x.ing.map((t) => ({ t, cat: ingrediente(t).cat, on: true }));
        }
        if (!await guardaEmenta(A.w, { p: A.P, foi })) return;
        await db.set('settings', 'casa-receitas', R); await db.set('settings', K, C);
      }, { depois: () => { if (!disposed) load(); } });
      await load(); main.querySelector('[data-g=compras]')?.focus({ preventScroll: true });
    }
    async function asCompras() {
      const A = aSemana(), pratos = A.lugares.map((l) => l.c).filter(Boolean), d0 = A.lugares[0].d;
      await abreIngredientes(d0 === 6 ? 'Domingo' : `De ${DIAS7[d0].toLowerCase()} a domingo`, pratos, { uid: () => crypto.randomUUID(), semana: true, contas: async (xs) => db.set('settings', 'casa-habituais', somaHabituais(await db.get('settings', 'casa-habituais'), xs)), feito: async () => {} });
    }

    // ---------- plano ----------
    function comer() {
      const p = S.perfil, u = atual(), en = !p.comida && energia(p, u.kg, new Date().getFullYear()), f = FOCOS[semana(hojeK()) % FOCOS.length];
      return `<div class="sd-grid"><section class="card sd-panel"><h2 class="card-title">O teu prato</h2><div class="gd-prato"><i aria-hidden="true"></i><ul><li><b>Metade</b> legumes ou salada</li><li><b>Um quarto</b> peixe, carne magra, ovos ou leguminosas</li><li><b>Um quarto</b> arroz, massa, batata ou pão</li></ul></div>${fontes(['prato'])}</section>
        <section class="card sd-panel"><h2 class="card-title">Mudança da semana</h2><p class="gd-g">${esc(f[0])}</p>${en ? `<h3>Energia por dia</h3><p class="gd-g">${en.de} a ${en.ate} kcal</p><p class="hint">É uma conta geral, só para começares a conversa com um nutricionista. Não comas menos do que isto por tua conta.</p>` : p.comida ? '' : '<p class="hint">Com o ano em que nasceste e o sexo, faço também uma conta às calorias.</p>'}${p.estatina ? `<p class="hint">Com o remédio do colesterol, não passes de um ou dois copos pequenos de sumo de toranja por dia.</p>` : ''}</section>
        ${mesa()}
        <section class="card sd-panel sd-wide"><h2 class="card-title">Pequeno-almoço e lanche</h2><div class="gd-esc" role="group" aria-label="Dia">${DIAS7.map((n, i) => `<button class="chip${st.dia === i ? ' on' : ''}" aria-pressed="${st.dia === i}" data-ementa="${i}">${n.slice(0, 3)}</button>`).join('')}</div>
          <dl class="gd-em"><div><dt>Pequeno-almoço</dt><dd>${esc(semProibidos(MANHAS, st.dia, p.naoComo))}</dd></div><div><dt>Lanche</dt><dd>${esc(semProibidos(LANCHES, st.dia, p.naoComo))}</dd></div></dl></section></div>`;
    }
    function mexer() {
      const p = S.perfil, a = p.ativ || {};
      return `<div class="sd-grid"><section class="card sd-panel sd-wide"><h2 class="card-title">O que posso fazer?</h2><p>Só o teu médico ou fisioterapeuta pode dizer. Leva esta lista à consulta e marca aqui a resposta. O plano só cresce com o que tiver um sim.</p>
          <div class="gd-ats">${ATIVIDADES.map(([id, n, d]) => `<div class="gd-at"><div><b>${n}</b><span>${d}</span></div><div class="gd-esc" role="group" aria-label="${n}">${[['', 'Por falar'], ['sim', 'Disse sim'], ['nao', 'Disse não']].map(([v, t]) => `<button class="chip${(a[id] || '') === v ? ' on' : ''}" aria-pressed="${(a[id] || '') === v}" data-ativ="${id}" data-n="${v}">${t}</button>`).join('')}</div></div>`).join('')}</div>${fontes(['oms', 'fusao'])}</section>
        <section class="card sd-panel"><h2 class="card-title">O teu passeio</h2>${a.caminhar === 'sim' ? `<p class="gd-g">${p.passeio || 5} minutos</p><p>No plano, a um ritmo em que consigas conversar. Quando passar uma semana boa, proponho mais 5 minutos.</p>` : a.caminhar === 'nao' ? '<p>O teu médico disse que não. Fica assim até voltares a falar com ele.</p>' : '<p>Continua como já andas no dia a dia, sem forçar. Quando marcares o sim em «Caminhar», faço-te um plano que cresce devagar.</p>'}</section>
        <section class="card sd-panel"><h2 class="card-title">O semáforo da dor</h2><ul class="gd-sem"><li class="verde"><b>0 a 3</b> Podes continuar. Deve passar em menos de uma hora.</li><li class="amarelo"><b>4 a 6</b> Faz menos, ou mais devagar.</li><li class="vermelho"><b>7 a 10</b> Para e fala com quem te segue.</li></ul>${fontes(['dor'])}</section>
        <section class="card sd-panel sd-wide"><h2 class="card-title">Por agora, não</h2><ul class="gd-nao">${p.limite ? `<li>Pegar em mais de ${num(p.limite)} kg, ou levantar carga acima da cabeça</li>` : `<li>${EVITAR[0]}</li>`}${EVITAR.slice(1).map((x) => `<li>${x}</li>`).join('')}</ul>${fontes(['cervical', 'fusao'])}</section></div>`;
    }
    const plano = () => `<div class="seg gd-sub" role="tablist" aria-label="Plano">${[['comer', 'Comer'], ['mexer', 'Mexer']].map(([k, n]) => `<button role="tab" aria-selected="${st.plano === k}" data-plano="${k}">${n}</button>`).join('')}</div>${st.plano === 'comer' ? comer() : mexer()}`;

    // ---------- progresso ----------
    function progresso() {
      const p = S.perfil, u = atual(), rt = ritmo(S.pesos, hojeK()), cs = S.pesos.filter((x) => x.cintura), i = imc(u.kg, p.altura);
      const ms = marcos(p.inicio, p.meta, u.kg), dif = cs.length > 1 ? cs.at(-1).cintura - cs[0].cintura : null;
      return `${st.resp ? `<section class="card sd-panel gd-resp" id="gd-resp" tabindex="-1"><h2 class="card-title">Perguntaste à Angel</h2><p>${esc(st.resp)}</p></section>` : ''}<div class="sd-kpis"><section class="card sd-kpi"><div class="sd-kpi-k">Desde o início</div><div class="sd-kpi-v">${u.kg === p.inicio ? '0' : (u.kg < p.inicio ? '−' : '+') + num(Math.abs(u.kg - p.inicio))} kg</div><div class="sd-kpi-s">Começaste com ${num(p.inicio)} kg</div></section>
        <section class="card sd-kpi"><div class="sd-kpi-k">Ritmo</div><div class="sd-kpi-v">${rt == null ? 'Ainda cedo' : (rt < 0 ? '−' : rt > 0 ? '+' : '') + num(Math.abs(rt)) + ' kg'}</div><div class="sd-kpi-s">${rt == null ? 'Preciso de 3 pesagens em 2 semanas' : rt < -1 ? 'Por semana. É depressa de mais: fala com o médico.' : 'Por semana. O saudável é até 1 kg.'}</div></section>
        <section class="card sd-kpi"><div class="sd-kpi-k">Cintura</div><div class="sd-kpi-v">${cs.length ? num(cs.at(-1).cintura) + ' cm' : 'Por medir'}</div><div class="sd-kpi-s">${dif == null ? 'Às vezes muda antes do peso' : dif === 0 ? 'Igual à primeira medida' : `${dif < 0 ? 'Menos' : 'Mais'} ${num(Math.abs(dif))} cm desde a primeira`}</div></section></div>
        <div class="sd-grid"><section class="card sd-panel sd-wide"><div class="sd-panel-head"><h2 class="card-title">O meu peso</h2><span class="hint">IMC ${num(i)}. Uns quilos a mais ou a menos entre dias são só água.</span></div><div class="vl-g0 gx-ceu" id="gd-graf"></div></section>
        <section class="card sd-panel"><h2 class="card-title">Marcos</h2><ol class="gd-ms">${ms.map((m) => `<li class="${m.feito ? 'ok' : ''}"><i aria-hidden="true">${m.feito ? '✓' : ''}</i><b>${num(m.kg)} kg</b><span>${m.feito ? 'Conseguido' : m === ms.find((x) => !x.feito) ? 'O próximo' : ''}</span></li>`).join('')}</ol></section>
        <section class="card sd-panel"><h2 class="card-title">Pesagens</h2><ul class="gd-ps">${[...S.pesos].reverse().slice(0, 30).map((x) => `<li><span>${dia(x.date)}</span><b>${num(x.kg)} kg${x.cintura ? ` · ${num(x.cintura)} cm` : ''}</b>${S.pesos.length > 1 ? `<button class="icon-btn sm" data-apaga="${x.date}" aria-label="Apagar a pesagem de ${dia(x.date)}">×</button>` : ''}</li>`).join('')}</ul></section></div>
        <section class="gd-an" id="gd-analises" tabindex="-1"><h2 class="card-title">As minhas análises</h2><div id="gd-vals"></div></section>`;
    }
    async function grafico() {
      const el = $('#gd-graf'); if (!el) return; const m = await import('./saude-valores.js'); if (!el.isConnected) return; m.montaValores($('#gd-vals'), S.valores, { onChange: () => { if (!disposed) load(); } });
      const xs = S.pesos.map((x) => ({ value: x.kg, date: x.date })), pinta = () => { const W = Math.floor(el.clientWidth); if (W > 60 && el.w !== W) { el.w = W; el.innerHTML = m.grafico({ xs, u: xs.at(-1), min: null, max: null, name: 'Peso', unit: 'kg', janela: 28 }, W, el.clientHeight); } };
      m.dicas(el, () => ({ xs, unit: 'kg' })); pinta(); ro?.disconnect(); ro = new ResizeObserver(() => requestAnimationFrame(() => { if (el.isConnected) pinta(); })); ro.observe(el);
    }

    // ---------- consulta ----------
    function resumo() {
      const p = S.perfil, u = atual(), ds = [...S.dias].filter(([k]) => k > keyOf(new Date(Date.now() - 30 * 864e5))).map(([, v]) => v), med = (c) => { const xs = ds.filter((d) => d[c] != null).map((d) => d[c]); return xs.length ? num(xs.reduce((a, b) => a + b, 0) / xs.length) : null; }, an = med('animo'), dr = med('dor'), at = Object.entries(p.ativ || {}).filter((a) => a[1]);
      return [`Resumo para a consulta, ${dia(hojeK())}`, `Peso: ${num(u.kg)} kg (${dia(u.date)}). Altura: ${p.altura} cm. IMC: ${num(imc(u.kg, p.altura))}.`, `Início: ${num(p.inicio)} kg em ${dia(p.inicioEm)}. Meta: ${num(p.meta)} kg.`, p.limite && `Limite de peso a pegar: ${num(p.limite)} kg.`, p.zonas?.length && `Zonas operadas ou limitadas: ${p.zonas.join(', ')}.`, p.estatina && 'Toma um medicamento para o colesterol.',
        an && `Ânimo nos últimos 30 dias: média de ${an} em 5.`, dr && `Dor nos últimos 30 dias: média de ${dr} em 10.`, at.length && 'Atividades já faladas: ' + at.map(([k, v]) => `${(ATIVIDADES.find((a) => a[0] === k) || [])[1]} (${v === 'sim' ? 'sim' : 'não'})`).join('; ') + '.', S.docs.length && 'Exames e relatórios que tenho: ' + S.docs.slice(0, 12).map((d) => `${d.title}${d.date ? ` (${dia(d.date)})` : ''}`).join('; ') + '.', S.disse.length && 'O que me disseram nas consultas:\n' + S.disse.slice(0, 12).map((x) => `- ${nomeC(x.c) ? nomeC(x.c) + ': ' : ''}${x.t}`).join('\n'), '', 'Perguntas:', ...S.perguntas.map((x, i) => `${i + 1}. ${x.q}${x.r ? `\n   Resposta: ${x.r}` : ''}`)].filter((x) => x !== false && x != null && x !== undefined).filter((x) => typeof x === 'string').join('\n');
    }
    const marcadas = () => S.consultas.filter((c) => !c.done && c.date >= hojeK());
    function calendario() {
      const [a, m] = st.mes.split('-').map(Number), vazios = (new Date(a, m - 1, 1).getDay() + 6) % 7, n = new Date(a, m, 0).getDate(), k = (d) => st.mes + '-' + p2(d);
      const doDia = st.diaC && S.consultas.filter((c) => c.date === st.diaC), prox = marcadas();
      return `<section class="card sd-panel"><div class="sd-panel-head gd-l1"><h2 class="card-title">${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} de ${a}</h2><button class="icon-btn" data-mes="-1" aria-label="Mês anterior">‹</button><button class="icon-btn" data-mes="1" aria-label="Mês seguinte">›</button></div>
          <div class="gd-cal">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<span aria-hidden="true">${d}</span>`).join('')}${'<i></i>'.repeat(vazios)}${Array.from({ length: n }, (_, i) => i + 1).map((d) => { const q = S.consultas.filter((c) => c.date === k(d)).length, r = [...S.ctrl, ...S.pedidos].some((c) => c.date === k(d)); return `<button data-diac="${k(d)}" class="${k(d) === hojeK() ? 'hoje' : ''}${q || r ? ' tem' : ''}${r ? ' ctrl' : ''}" aria-pressed="${st.diaC === k(d)}" aria-label="${nice(k(d))}${q ? `, ${q === 1 ? '1 consulta' : q + ' consultas'}` : ''}${r ? ', controlo ou pedido do médico' : ''}">${d}</button>`; }).join('')}</div></section>
        <section class="card sd-panel"><div class="sd-panel-head${st.diaC ? '' : ' gd-l1'}"><h2 class="card-title">${st.diaC ? nice(st.diaC) : 'Próximas consultas'}</h2>${st.diaC ? '<button class="btn ghost small" data-diac="">Ver todas</button>' : ''}<button class="btn small" data-nova="">Marcar</button></div>
          <div class="sd-list">${(st.diaC ? doDia : prox).map(consultaRow).join('') || (st.diaC && [...S.ctrl, ...S.pedidos].some((c) => c.date === st.diaC)) ? (st.diaC ? doDia : prox).map(consultaRow).join('') : `<p class="empty small">${st.diaC ? 'Nada marcado neste dia.' : 'Ainda não tens consultas marcadas. Começa pela primeira do plano, aqui em baixo.'}</p>`}</div>
          <p class="hint">Junta-as aqui depois de as marcares. São as mesmas da Saúde e avisam-te antes do dia.</p>${controlos()}${pedidos()}</section>`;
    }
    // Controlos pedidos nos relatórios: aparecem sozinhos no dia em que fazem falta, e saem quando se marca ou se trata.
    function controlos() {
      const xs = S.ctrl.filter((c) => !st.diaC || c.date === st.diaC); if (!xs.length) return '';
      return `<h3>Controlos pedidos nos exames</h3><ul class="gd-ct">${xs.map((c) => `<li><div><b>${esc(tituloDe(c.id))}</b><em class="${c.date < hojeK() ? 'atraso' : ''}">${c.date < hojeK() ? `Era até ${dia(c.date)}. Está em atraso.` : `Até ${dia(c.date)}`}</em><q>${esc(c.frase)}</q></div><div class="gd-lin"><button class="btn small" data-ctrlm="${c.id}">Marcar</button><button class="btn ghost small" data-ctrlok="${c.id}">Já tratei</button></div></li>`).join('')}</ul>`;
    }
    // O que o médico pediu com prazo e a pessoa quis que se avisasse.
    function pedidos() {
      const xs = S.pedidos.filter((c) => !st.diaC || c.date === st.diaC); if (!xs.length) return '';
      return `<div id="gd-pedidos" tabindex="-1"><h3>O que o médico pediu</h3><ul class="gd-ct">${xs.map((c) => `<li><div><em class="${c.date < hojeK() ? 'atraso' : ''}">${c.date < hojeK() ? `Era a ${dia(c.date)}. Está em atraso.` : c.date === hojeK() ? 'É hoje' : `A ${dia(c.date)}`}</em><q>${esc(c.t)}</q></div><div class="gd-lin"><button class="btn small" data-pedm="${esc(c.k)}">Marcar</button><button class="btn ghost small" data-pedok="${esc(c.k)}">Já tratei</button></div></li>`).join('')}</ul></div>`;
    }
    // Uma frase com prazo que ainda não tem aviso: um botão, à mão.
    const porAvisar = (x) => { if (!ped || S.pedidos.some((p) => p.d === x.k.split(':').at(-1))) return null; const q = ped.pedidoDe(x.t, LER, new Date(x.em)); return q && q.k > hojeK() ? q : null; };
    function planoConsultas() {
      const z = S.perfil.zonas || [], sem = S.perfil.semConsulta || [], serve = ([nome, , , zs]) => !zs || zs.some((x) => z.includes(x)), linha = ([nome, para, re]) => {
        const cs = S.consultas.filter((c) => re.test(c.specialty || '')), prox = cs.find((c) => !c.done && c.date >= hojeK()), porVer = cs.find((c) => !c.done && c.date < hojeK()), feita = cs.filter((c) => c.done).at(-1);
        const [cl, txt] = prox ? ['marcada', `Marcada para ${dia(prox.date)}`] : porVer ? ['', `Era a ${dia(porVer.date)}`] : feita ? ['feita', `Feita a ${dia(feita.date)}`] : ['', 'Por marcar'];
        return `<li><div><b>${nome}</b><span>${para}</span></div><em class="${cl}">${txt}</em>${prox ? `<button class="btn ghost small" data-cons="${prox.id}">Ver</button>` : porVer ? `<button class="btn small" data-cons="${porVer.id}">Já foste?</button>` : `<button class="btn${feita ? ' ghost' : ''} small" data-nova="${nome}">${feita ? 'Marcar outra' : 'Juntar data'}</button>`}<button class="icon-btn sm" data-semc="${nome}" aria-label="Tirar ${nome} do plano">×</button></li>`;
      };
      return `<section class="card sd-panel sd-wide"><h2 class="card-title">O plano de consultas</h2><p>Por esta ordem, sem pressa. O teu médico pode mudá-la.</p><ol class="gd-pc">${CONSULTAS.filter((c) => serve(c) && !sem.includes(c[0])).map(linha).join('')}</ol>${CONSULTAS.some((c) => serve(c) && sem.includes(c[0])) ? `<div class="gd-lin gd-fora"><span>Tiraste do plano:</span>${CONSULTAS.filter((c) => serve(c) && sem.includes(c[0])).map(([n]) => `<button class="btn ghost small" data-poec="${n}">Repor ${n}</button>`).join('')}</div>` : ''}
        <label class="gd-c gd-onde"><span>Onde tens as tuas consultas, se quiseres dizer</span><input data-sistema maxlength="80" autocomplete="off" value="${esc(S.perfil.sistema)}" placeholder="Ex.: centro de saúde, hospital, seguro"></label></section>`;
    }
    const noSns = () => !S.perfil.sistema || /\bsns\b|centro de sa[uú]de|\busf\b/i.test(S.perfil.sistema);
    // A próxima consulta: as perguntas por responder e os exames que interessam a essa especialidade, para marcar o que já está na pasta.
    const proxima = (dias) => marcadas().find((c) => (Date.parse(c.date) - Date.parse(hojeK())) / 864e5 <= dias);
    function levar(dias) {
      const c = proxima(dias); if (!c) return '';
      const n = Math.round((Date.parse(c.date) - Date.parse(hojeK())) / 864e5), qs = S.perguntas.filter((x) => !x.r), { sim, outros } = paraLevar(c.specialty, S.docs), ok = new Set(S.leva[c.id] || []);
      const item = (d) => `<label><input type="checkbox" data-leva="${esc(c.id)}" data-lid="${esc(d.id)}"${ok.has(d.id) ? ' checked' : ''}><span><b>${esc(d.title || 'Exame')}</b><small>${esc([d.kind, dataDoc(d) && dia(dataDoc(d))].filter(Boolean).join(' · '))}</small></span></label>`;
      return `<section class="card sd-panel sd-wide gd-lv" id="gd-levar" tabindex="-1"><div class="sd-panel-head"><h2 class="card-title">${n === 0 ? 'Para levar hoje' : n === 1 ? 'Para levar amanhã' : 'Para a próxima consulta'}</h2><button class="btn ghost small" data-cons="${esc(c.id)}">Ver a consulta</button></div>
        <p><b>${esc(c.specialty || 'Consulta')}</b>, ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : dia(c.date)}${c.time ? ` às ${esc(c.time)}` : ''}${c.place ? `, ${esc(c.place)}` : ''}.</p>${c.notes ? `<p class="gd-lvn">${esc(c.notes)}</p>` : ''}
        <h3>Exames</h3>${sim.length ? `<div class="gd-vx">${sim.map(item).join('')}</div>` : `<p class="hint">${S.docs.length ? 'Não vi nenhum que seja mesmo desta especialidade.' : 'Ainda não guardaste exames na app. Leva os que tiveres em papel.'}</p>`}${outros.length ? `<details${outros.some((d) => ok.has(d.id)) ? ' open' : ''}><summary>${outros.length === 1 ? 'O outro exame que tens' : `Os outros ${outros.length} que tens`}</summary><div class="gd-vx">${outros.map(item).join('')}</div></details>` : ''}
        <h3>Perguntas por fazer</h3>${qs.length ? `<ol class="gd-lq">${qs.map((x) => `<li>${esc(x.q)}</li>`).join('')}</ol>` : '<p class="hint">Não tens perguntas por responder.</p>'}
        <div class="gd-lin"><button class="btn small" data-g="copia">Copiar resumo</button><button class="btn ghost small" data-g="imprime">Imprimir</button></div></section>`;
    }
    // Depois da consulta: o que o médico disse. Conta-se aqui ou à Angel.
    const porContar = () => { const de = keyOf(new Date(Date.now() - 21 * 864e5)), hm = new Date().toTimeString().slice(0, 5), cs = new Set(S.disse.map((x) => x.c)); return S.consultas.filter((c) => c.date >= de && (c.date < hojeK() || c.date === hojeK() && (c.time || '') <= hm) && !cs.has(idC(c))).at(-1); };
    const escolheC = (v, extra) => `<select ${extra}><option value="-">Sem consulta</option>${[...S.consultas].reverse().filter((c) => c.date <= hojeK()).slice(0, 20).map((c) => `<option value="${esc(idC(c))}"${idC(c) === v ? ' selected' : ''}>${esc(c.specialty || 'Consulta')}, ${dia(c.date)}</option>`).join('')}</select>`;
    function disse(soPorContar) {
      const c = porContar(); if (soPorContar && !c) return '';
      const tem = S.disse.length || S.perguntas.some((x) => x.r);
      return `<section class="card sd-panel sd-wide gd-ds" id="gd-disse" tabindex="-1"><h2 class="card-title">${c ? `Como correu a consulta${c.specialty ? ` de ${esc(c.specialty)}` : ''}?` : 'O que o médico disse'}</h2>
        <p>${c ? 'Escreve o que te disseram, enquanto te lembras. ' : ''}Também podes dizer à Angel: «o médico disse que…». Ela guarda aqui.</p>
        <form id="gd-df" class="gd-df"><textarea name="t" rows="2" maxlength="2000" required placeholder="O que me disseram" aria-label="O que me disseram">${esc(st.rasc)}</textarea><div class="gd-lin">${escolheC(c ? idC(c) : '-', 'name="c" aria-label="De que consulta"')}<button class="btn small" type="submit">Guardar</button></div></form>
        ${soPorContar ? '' : `${tem && S.perfil.ia && S.perfil.iaDisse === undefined ? '<div class="gd-aviso"><b>A equipa pode contar com isto?</b><p>O que o médico disse passa a ir com as tuas perguntas, para os mesmos servidores que não guardam o texto. Tiro o teu nome e o dos médicos.</p><div class="gd-lin"><button class="btn small" data-g="disse-sim">Sim, pode</button><button class="btn ghost small" data-g="disse-nao">Não</button></div></div>' : ''}
        ${S.disse.length ? `<ul class="gd-dl">${S.disse.map((x) => `<li><div><p>${esc(x.t)}</p>${((q) => (q ? `<button class="btn ghost small" data-pedir="${esc(x.k)}">Avisar-me ${ped.dizDia(q)}</button>` : ''))(porAvisar(x))}${S.consultas.some((q) => q.date <= hojeK()) ? escolheC(x.c, `data-dc="${esc(x.k)}" aria-label="De que consulta"`) : `<small>${dia(keyOf(new Date(x.em)))}</small>`}</div><button class="icon-btn sm" data-tirad="${esc(x.k)}" aria-label="Apagar isto">×</button></li>`).join('')}</ul>` : ''}
        ${tem && S.perfil.ia && S.perfil.iaDisse !== undefined ? `<label class="sd-check"><input type="checkbox" data-iad${S.perfil.iaDisse ? ' checked' : ''}> A equipa conta com isto quando me responde</label>` : ''}`}</section>`;
    }
    const consulta = () => `<div class="sd-grid">${levar(7)}${porContar() ? disse() : ''}${calendario()}${planoConsultas()}${porContar() ? '' : disse()}<section class="card sd-panel sd-wide"><div class="sd-panel-head"><h2 class="card-title">Perguntas para levar</h2><button class="btn small" data-g="copia">Copiar resumo</button><button class="btn ghost small" data-g="imprime">Imprimir</button></div><p>Este é o passo que abre todos os outros. Leva o resumo à consulta e escreve aqui o que ele te disser.</p>
        <div class="gd-pg">${S.perguntas.map((x, i) => `<div><label><b>${esc(x.q)}</b><textarea rows="1" data-resp="${i}" placeholder="O que me disseram" maxlength="1000">${esc(x.r)}</textarea></label><button class="icon-btn sm" data-tira="${i}" aria-label="Tirar esta pergunta">×</button></div>`).join('')}</div>
        <form class="gd-nova" id="gd-nova"><input name="q" maxlength="300" placeholder="Juntar uma pergunta minha" aria-label="Pergunta nova" autocomplete="off"><button class="btn small" type="submit">Juntar</button></form></section>
      ${noSns() ? `<section class="card sd-panel"><h2 class="card-title">O caminho no SNS</h2><ol class="gd-pa"><li>Marca consulta com o teu médico de família.</li><li>Leva o resumo e pede referenciação para a equipa multidisciplinar da obesidade da tua zona.</li><li>Nessa equipa há médico, nutrição, saúde mental e movimento. Está a ser montada em cada região, por isso pergunta o que já existe na tua.</li></ol>${fontes(['sns'])}</section>` : `<section class="card sd-panel"><h2 class="card-title">Quando marcares</h2><ol class="gd-pa"><li>Pergunta se precisas de credencial do médico antes de ires a cada especialidade.</li><li>Pergunta se há consulta de obesidade, com médico e nutrição.</li><li>Leva o resumo e os exames. Se puderes, vê todos os especialistas no mesmo sítio, para lerem o que os outros escreveram.</li></ol></section>`}
      <section class="card sd-panel gd-urg"><h2 class="card-title">Não esperes nestes casos</h2><ul><li>Dormência entre as pernas ou nas nádegas</li><li>Dificuldade em urinar, ou em segurar a urina ou as fezes</li><li>Fraqueza nova nas pernas, nos braços ou nas mãos, ou falta de equilíbrio</li><li>Dor no peito ou falta de ar</li><li>Pensamentos de fazer mal a ti</li></ul>${linhas('112')}${fontes(['cauda', 'medula', 'l1411'])}</section>
      <section class="card sd-panel sd-wide gd-fim"><button class="btn ghost" data-g="editar">Mudar os meus dados</button></section></div>`;

    // ---------- exames ----------
    // A equipa lê: 1) o texto sai dos ficheiros aqui no aparelho; 2) a pessoa vê o que vai ser enviado, já sem o nome;
    // 3) cada exame é lido por si e no fim os cinco especialistas juntam tudo. Só por servidores que não guardam nada.
    const marca = (d) => [d.title, d.date, d.kind, d.notes, ...(d.files || []).map((f) => f.name + f.size)].join('|');
    const leitura = (d) => { const l = S.leituras[d.id]; return l?.r ? l : null; };
    const lidos = () => S.docs.map((doc) => ({ doc, r: leitura(doc)?.r })).filter((x) => x.r);
    const tituloDe = (id) => S.docs.find((d) => d.id === id)?.title || 'Exame';
    const marcaF = (d) => [d.notes, ...(d.files || []).map((f) => f.name + f.size)].join('|');
    const dataDoc = (d) => d.date || S.dados[d.id]?.data || leitura(d)?.r.data || '';
    // Cada exame só se lê uma vez por visita, e um de cada vez: ler uma fotografia ocupa muito o telemóvel.
    async function textoDe(d, diz) {
      const eu = st, m = marcaF(d), antes = eu.vez; let solta; eu.vez = new Promise((ok) => { solta = ok; });
      try {
        await antes; const c = eu.txt.get(d.id); if (c?.m === m) return c;
        const inteiro = await db.get('saude', d.id); let x = { texto: '' };
        if (inteiro?.files?.length) try { x = await lerFicheiros(inteiro.files, diz); } catch (e) { if (!e.vazio || !(d.notes || '').trim()) throw e; }
        x = { ...x, m, notas: d.notes?.trim() ? 'Notas da pessoa: ' + d.notes.trim() : '' }; if (eu !== st) return x; eu.txt.set(d.id, x);
        const t = x.texto + '\n' + (d.notes || ''), v = { xs: valoresDe(t), ctrl: controloDe(t), data: dataDe(t), ocr: !!x.ocr, marca: m }, a = S.dados[d.id], igual = (k) => a && JSON.stringify(a[k]) === JSON.stringify(v[k]);
        if (a?.feito && igual('xs')) v.feito = true; if (a?.semCtrl && igual('ctrl')) v.semCtrl = true;
        if (await guarda('dados:' + d.id, v)) S.dados[d.id] = v; return x;
      } catch (e) {
        if (e.vazio && eu === st) { const v = { xs: [], ctrl: null, data: '', marca: m }; if (await guarda('dados:' + d.id, v)) S.dados[d.id] = v; } throw e;
      } finally { solta(); }
    }
    async function procura() {
      const eu = st, falta = () => S.docs.find((d) => temFichs(d) && S.dados[d.id]?.marca !== marcaF(d)); if (eu.procura || eu.ler || !falta()) return;
      eu.procura = true; redesenha();
      for (let d; eu === st && !disposed && (d = falta());) try { await textoDe(d); if (S.dados[d.id]?.marca !== marcaF(d)) break; } catch (e) { if (!e.vazio) break; }
      eu.procura = false; if (eu !== st || disposed) return; await acertaControlos(); redesenha();
    }
    async function acertaControlos() {
      const quer = new Map(), sei = new Set(); S.docs.forEach((d) => { const da = S.dados[d.id], data = dataDoc(d), c = da?.ctrl || (leitura(d)?.r.pede ? controloDe(leitura(d).r.pede) : null); if (da) sei.add(d.id); if (c && data && !da?.semCtrl) quer.set(prazo(data, c) + ':' + d.id, { frase: c.frase }); });
      const tem = new Set(S.ctrl.map((c) => c.date + ':' + c.id)); let mudou = false;
      for (const c of S.ctrl) { const k = c.date + ':' + c.id; if (!quer.has(k) && sei.has(c.id)) { await db.del('saude', 'gold:controlo:' + k); S.ctrl = S.ctrl.filter((x) => x !== c); mudou = true; } }
      for (const [k, v] of quer) if (!tem.has(k) && await guarda('controlo:' + k, v)) { S.ctrl.push({ ...v, date: k.slice(0, 10), id: k.slice(11) }); mudou = true; }
      if (mudou) { S.ctrl.sort((a, b) => a.date.localeCompare(b.date)); schedulePush(); }
    }
    async function tratado(id) { const v = { ...(S.dados[id] || { xs: [], ctrl: null, data: '' }), semCtrl: true }; if (await guarda('dados:' + id, v)) { S.dados[id] = v; await acertaControlos(); paint(); } }
    async function poeData(id, date) { const v = await db.get('saude', id), l = S.leituras[id]; if (!v) return; const n = { ...v, date, updated: new Date().toISOString() }; await db.set('saude', v.id, n); if (l?.r) await guarda('leitura:' + v.id, { ...l, marca: marca(n) }); }
    const idValor = (d, x) => `valor:${d.id}:${semAcentos(x.name).replace(/[^a-z0-9]+/g, '-')}`;
    const porGuardar = () => S.docs.map((d) => ({ d, da: S.dados[d.id] })).filter(({ da }) => da && !da.feito).map(({ d, da }) => ({ d, da, xs: da.xs.filter((x) => !S.valores.some((v) => v.id === idValor(d, x) || semAcentos(v.name) === semAcentos(x.name) && v.value === x.value && v.date === dataDoc(d))) })).filter((o) => o.xs.length);
    function valoresHtml() {
      const ps = porGuardar(); if (!ps.length) return st.procura && !st.ler ? '<p class="hint gd-proc" role="status">A procurar valores e prazos nos teus exames, aqui no aparelho.</p>' : ''; const ref = (x) => (x.min == null && x.max == null ? '' : `referência ${x.min == null ? 'até ' + num2(x.max) : x.max == null ? 'a partir de ' + num2(x.min) : num2(x.min) + ' a ' + num2(x.max)}`);
      return `<form class="card sd-panel gd-vf" id="gd-vf" novalidate><h2 class="card-title">Encontrei valores nas tuas análises</h2><p>Confirma se estão iguais ao relatório. Depois vês a evolução em Progresso. Foram lidos aqui no aparelho.</p>
        ${ps.map(({ d, da, xs }) => `<fieldset data-de="${d.id}"><legend>${esc(d.title)}</legend>${da.ocr ? '<p class="hint">Lido de uma imagem: vê bem as vírgulas.</p>' : ''}<label class="gd-c"><span>Data das análises</span><input type="date" name="data" value="${dataDoc(d)}" max="${hojeK()}"></label>
          <div class="gd-vx">${xs.map((x) => `<label><input type="checkbox" value="${esc(x.name)}" checked><span><b>${esc(x.name)}</b><small>${ref(x)}</small></span><strong>${num2(x.value)} <i>${esc(x.unit)}</i></strong></label>`).join('')}</div></fieldset>`).join('')}
        <p class="gd-erro" role="alert"></p><div class="gd-lin"><button class="btn" type="submit">Estão certos, guardar</button><button class="btn ghost" type="button" data-g="semvals">Não guardar</button></div></form>`;
    }
    async function guardaValores(f) {
      const fs = [...f.querySelectorAll('fieldset')], er = f.querySelector('.gd-erro'), ps = porGuardar();
      for (const q of fs) { const c = q.querySelector('[name=data]'); if (q.querySelector('.gd-vx :checked') && (!c.value || c.value > hojeK())) { er.textContent = 'Falta a data das análises. Está no relatório, junto da colheita.'; c.focus(); return; } }
      let n = 0;
      for (const q of fs) {
        const o = ps.find((x) => x.d.id === q.dataset.de); if (!o) continue; const date = q.querySelector('[name=data]').value, sim = new Set([...q.querySelectorAll('.gd-vx :checked')].map((c) => c.value));
        for (const x of o.xs) if (sim.has(x.name)) { try { await db.set('saude', idValor(o.d, x), { ...x, id: idValor(o.d, x), type: 'valor', date, created: new Date().toISOString() }); n++; } catch (e) { toast('Não consegui guardar. O aparelho pode estar sem espaço.'); return load(); } }
        await guarda('dados:' + o.d.id, { ...o.da, feito: true }); if (!o.d.date && date) await poeData(o.d.id, date);
      }
      await load(); toast(n ? 'Guardados. Vê a evolução em Progresso.' : 'Não guardei nenhum.');
    }
    const temFichs = (d) => (d.files || []).length || (d.notes || '').trim().length > 30;
    const porLer = () => S.docs.filter((d) => temFichs(d) && S.leituras[d.id]?.marca !== marca(d));
    const juntaVelha = () => S.junta && JSON.stringify(S.junta.docs) !== JSON.stringify(lidos().map((x) => x.doc.id + '|' + S.leituras[x.doc.id].em).sort());
    const ESTADO = { normal: 'Dentro do esperado', atencao: 'Falar na próxima consulta', urgente: 'Não deixar passar' }, QUANDO = { ja: 'Vale a pena já', meses: 'Nos próximos meses', espera: 'Pode esperar' };
    const ul = (t, xs, cl = '') => (xs.length ? `<div class="${cl}"><h3>${t}</h3><ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '');
    const urgentes = () => lidos().flatMap((x) => x.r.achados.filter((a) => a.estado === 'urgente').map((a) => ({ ...a, doc: x.doc })));

    function leituraHtml(d) {
      const l = leitura(d), r = l.r;
      return `<div class="gd-lt"><p>${esc(r.resumo)}</p>${r.data && !d.date ? `<div class="gd-lin"><button class="btn ghost small" data-datar="${d.id}">Guardar a data do exame: ${dia(r.data)}</button></div>` : ''}
        <ul class="gd-ach">${r.achados.map((a) => `<li class="${a.estado}"><em>${ESTADO[a.estado]}</em><b>${esc(a.titulo)}</b><span>${esc(a.explica)}</span>${a.certo ? `<q>${esc(a.frase)}</q>` : '<small>Não encontrei isto tal e qual no relatório. Confirma no original.</small>'}</li>`).join('')}</ul>
        ${r.pede ? `<p><b>O relatório pede:</b> ${esc(r.pede)}</p>` : ''}
        ${l.ocr ? '<p class="hint">Foi lido de uma imagem. Confirma os números no original.</p>' : ''}${l.cortado ? '<p class="hint">É muito comprido: só foi lida a primeira parte.</p>' : ''}${l.falta ? '<p class="hint">Um dos ficheiros deste exame não se conseguiu ler.</p>' : ''}</div>`;
    }
    function juntaHtml() {
      const j = S.junta?.r; if (!j) return ''; const us = urgentes();
      return `<section class="card sd-panel gd-jt"><h2 class="card-title">O que a equipa diz dos teus exames</h2>
        ${us.length ? `<div class="gd-aviso alerta"><b>Isto não deve esperar pela próxima consulta</b>${us.map((a) => `<p>${esc(a.titulo)} (${esc(a.doc.title)}). ${esc(a.explica)}</p>`).join('')}<p>Fala hoje com o teu médico ou liga SNS 24. Podem dizer-te se é mesmo preciso ir a algum lado.</p>${linhas('808242424')}</div>` : ''}
        ${juntaVelha() ? '<div class="gd-aviso"><b>Os teus exames mudaram desde esta reunião.</b><div class="gd-lin"><button class="btn small" data-g="ler">Reunir outra vez</button></div></div>' : ''}
        <p class="gd-res">${esc(j.resumo)}</p><ul class="gd-esps">${j.especialistas.map((e) => `<li>${cara(quem(e.quem))}<p><b>${quem(e.quem).nome}</b>${esc(e.diz)}</p></li>`).join('')}</ul>
        <div class="gd-sn">${ul('O que fazer', j.fazer, 'sim')}${ul('O que não fazer', j.evitar, 'nao')}</div>
        ${j.consultas.length ? `<h3>Que consultas valem o dinheiro</h3><ul class="gd-vc">${j.consultas.map((c) => `<li><div><b>${esc(c.nome)}</b><span>${esc(c.porque)}</span></div><em class="${c.quando}">${QUANDO[c.quando]}</em></li>`).join('')}</ul>` : ''}
        ${ul('Para perguntar ao médico', j.perguntar)}${j.perguntar.some((q) => !S.perguntas.some((x) => x.q === q)) ? '<div class="gd-lin"><button class="btn ghost small" data-g="leva">Juntar às minhas perguntas</button></div>' : ''}
        ${ul('O que falta para aconselhar melhor', j.falta)}
        <p class="hint">Reunião de ${dia(S.junta.em.slice(0, 10))}, sobre ${S.junta.docs.length === 1 ? '1 exame' : S.junta.docs.length + ' exames'}. São especialistas virtuais e podem enganar-se. Não mudes remédios nem comeces exercício só com isto.</p></section>`;
    }
    function lerHtml() {
      const L = st.ler, n = porLer().length;
      if (L?.fase === 'texto' || L?.fase === 'ia') return `<section class="card sd-panel gd-ler" role="status"><h2 class="card-title">${L.fase === 'texto' ? 'A tirar o texto, aqui no aparelho' : 'A equipa está a ler'}</h2><p>${esc(L.msg)}</p><progress max="${L.total}" value="${L.feitos}"></progress><p class="hint">Deixa esta página aberta. O que já estiver lido fica guardado.</p><div class="gd-lin"><button class="btn ghost small" data-g="para">Parar</button></div></section>`;
      if (L?.fase === 'ver') return `<section class="card sd-panel gd-ler"><h2 class="card-title">Vê o que vai ser enviado</h2>
          <p>Tirei o que te identifica. Só vai este texto, com a tua idade, o IMC, o que registaste aqui e as tuas consultas. Os ficheiros não saem do aparelho.</p>
          <label class="gd-c"><span>O teu nome completo, para o tirar dos relatórios</span><input data-meunome maxlength="120" autocomplete="off" value="${esc(S.perfil.nome)}"></label>
          ${L.lidos.map((x) => `<details><summary>${esc(x.doc.title)}${x.ocr ? ' <small>lido de uma imagem</small>' : ''}</summary><textarea data-texto="${x.doc.id}" rows="10" aria-label="Texto de ${esc(x.doc.title)}">${esc(x.limpo)}</textarea></details>`).join('')}
          <details><summary>O que registaste na app</summary><p class="gd-ctx">${esc(contexto(true))}</p></details>
          ${L.maus.length ? `<div class="gd-aviso"><b>Estes não consegui ler:</b><p>${L.maus.map((x) => esc(x.doc.title) + (x.porque === 'senha' ? ' (tem senha)' : '')).join('; ')}. Uma fotografia direita e com luz costuma resolver.</p></div>` : ''}
          ${S.perfil.iaExames ? '' : '<label class="sd-check"><input type="checkbox" id="gd-aceito"> Aceito que este texto seja lido por uma IA gratuita, em servidores que não o guardam nem aprendem com ele</label>'}
          <p class="gd-erro" role="alert"></p><div class="gd-lin"><button class="btn" data-g="envia">Enviar à equipa</button><button class="btn ghost" data-g="para">Agora não</button></div></section>`;
      if (L?.fase === 'falhou') return `<section class="card sd-panel gd-ler"><div class="gd-aviso" role="alert"><b>${esc(L.msg)}</b><p>${L.sub || ''}</p><div class="gd-lin"><button class="btn small" data-g="continua">Tentar outra vez</button>${L.lidos.length ? '<button class="btn ghost small" data-g="claude">Copiar para o Claude</button>' : ''}<button class="btn ghost small" data-g="para">Fechar</button></div></div></section>`;
      if (!n && !(juntaVelha() || lidos().length && !S.junta)) return '';
      return `<section class="card sd-panel gd-ler"><h2 class="card-title">${lidos().length ? n ? (n === 1 ? 'Há 1 exame por ler' : `Há ${n} exames por ler`) : 'Falta juntar tudo' : 'A equipa lê os teus exames'}</h2><p>Explica cada um em palavras simples, junta tudo e diz-te o que fazer, o que evitar e que consultas valem o dinheiro.</p><div class="gd-lin"><button class="btn" data-g="ler">Ler ${n === 1 ? 'o exame' : n ? 'os exames' : 'e juntar tudo'}</button></div></section>`;
    }
    const cartaoExames = () => juntaHtml() || `<section class="card sd-panel gd-ler"><h2 class="card-title">Queres que a equipa veja os teus exames?</h2><p>${S.docs.length ? 'Os cinco especialistas leem tudo o que juntaste e aconselham-te em conjunto.' : 'Junta os relatórios em PDF ou em fotografia. Os cinco especialistas leem tudo e aconselham-te em conjunto.'}</p><div class="gd-lin"><button class="btn" data-tab="exames">Ir para os exames</button></div></section>`;

    const vivo = (L) => st.ler === L; // parou, trancou ou recomeçou: o que ainda vinha a caminho não conta
    const redesenha = () => { if (!disposed) { if (st.tab === 'exames') paint(); } else if (location.hash === '#/gold') window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } })); };
    async function tirarTexto() {
      const alvo = porLer(), L = st.ler = { fase: 'texto', msg: 'A preparar…', total: alvo.length, feitos: 0, lidos: [], maus: [] };
      if (!alvo.length) { L.fase = 'ver'; return S.perfil.iaExames ? enviar() : redesenha(); }
      redesenha();
      for (const d of alvo) {
        const diz = (m) => { if (!vivo(L)) return; L.msg = `${d.title}: ${m}.`; const p = $('.gd-ler[role=status] p'); if (p) p.textContent = L.msg; };
        try {
          const x = await textoDe(d, diz); if (!vivo(L)) return;
          const bruto = [`${d.kind}: ${d.title}${d.date ? `, ${d.date}` : ''}`, x.texto, x.notas].filter(Boolean).join('\n');
          L.lidos.push({ ...x, doc: d, bruto, limpo: semNomes(bruto, S.perfil.nome), marca: marca(d) });
        } catch (e) { if (e.trancado) { st.ler = null; return; } L.maus.push({ doc: d, porque: e.porque || '' }); if (e.vazio) { const v = { falhou: true, marca: marca(d), em: new Date().toISOString() }; if (await guarda('leitura:' + d.id, v)) S.leituras[d.id] = v; } }
        if (!vivo(L)) return; L.feitos++; redesenha();
      }
      await acertaControlos(); if (!vivo(L)) return;
      if (L.lidos.length) L.fase = 'ver'; else Object.assign(L, { fase: 'falhou', msg: 'Não consegui ler nenhum destes ficheiros.', sub: 'Se for uma fotografia, tira-a direita, com luz e de perto. Se for um PDF com senha, guarda uma cópia sem ela.' });
      redesenha();
    }
    async function enviar() {
      const L = st.ler, sy = await import('./sync.js');
      if (!sy.syncState().signedIn) { toast('Para a equipa ler, entra primeiro na tua conta.'); (await import('./sync-ui.js')).openSyncDialog(); return; }
      const fila = L.lidos.filter((x) => !x.feito); Object.assign(L, { fase: 'ia', total: fila.length + 1, feitos: 0, msg: '' });
      const chama = async (b) => { for (let i = 0; ; i++) try { return (await sy.callFunction('planner-gold', b)).leitura; } catch (e) { if (i > 4 || ![429, 502, 504].includes(e.status) || !vivo(L)) throw e; L.msg = `O servidor está cheio. Volto a tentar dentro de um minuto (${i + 1} de 5).`; redesenha(); await new Promise((ok) => setTimeout(ok, 60000)); if (!vivo(L)) throw e; } };
      try {
        for (const x of fila) {
          L.msg = `Exame ${L.feitos + 1} de ${fila.length}: ${x.doc.title}`; redesenha();
          const r = confereExame(await chama({ modo: 'exame', texto: x.limpo }), x.limpo); if (!vivo(L)) return; if (!r.resumo) throw new Error('vazio');
          const v = { r, em: new Date().toISOString(), marca: x.marca, ocr: !!x.ocr, cortado: !!x.cortado, falta: !!x.falta };
          if (!await guarda('leitura:' + x.doc.id, v)) throw new Error('guardar'); S.leituras[x.doc.id] = v; x.feito = true; L.feitos++;
        }
        L.msg = 'Os cinco especialistas estão a juntar tudo.'; redesenha();
        const ls = lidos(), r = confereJunta(await chama({ modo: 'junta', contexto: contexto(true), texto: emTexto(ls) }), EQUIPA.map((e) => e.id)); if (!vivo(L)) return; if (!r.resumo || !r.especialistas.length) throw new Error('vazio');
        const v = { r, em: new Date().toISOString(), docs: ls.map((x) => x.doc.id + '|' + S.leituras[x.doc.id].em).sort() }; if (await guarda('junta', v)) S.junta = v;
        st.ler = null; redesenha(); if (!disposed) toast('A equipa já leu tudo.');
      } catch (e) {
        if (!vivo(L)) return;
        const cheio = [409, 429, 502, 503, 504].includes(e.status);
        Object.assign(L, { fase: 'falhou', msg: cheio ? 'Agora não há nenhum servidor privado livre.' : e.status === 401 ? 'A sessão acabou. Entra outra vez na tua conta.' : 'Não consegui acabar a leitura.', sub: `${cheio ? 'Os teus exames não vão para servidores que guardem o texto, por isso é preciso esperar. Tenta mais tarde. ' : ''}${L.lidos.some((x) => x.feito) ? 'O que já foi lido ficou guardado. ' : ''}Podes também copiar tudo, já sem o teu nome, e colar numa conversa com o Claude. Nesse caso o texto fica guardado nessa conversa.` }); redesenha();
      }
    }
    const docLinha = (d) => { const l = leitura(d); return `<div class="gd-dl">${docRow(d)}${l ? `<details${st.abre === d.id ? ' open' : ''} data-lt="${d.id}"><summary>${l.r.achados.some((a) => a.estado === 'urgente') ? 'Ver o que diz: há um ponto a não deixar passar' : 'Ver o que diz'}</summary>${leituraHtml(d)}</details>` : S.leituras[d.id]?.falhou ? `<p class="hint gd-nl">A equipa não conseguiu ler este. Junta uma fotografia direita e com luz, ou escreve o resultado nas notas.</p>` : ''}</div>`; };
    const exames = () => `${lerHtml()}${valoresHtml()}${juntaHtml()}<section class="card sd-panel gd-ex"><div class="sd-panel-head"><h2 class="card-title">Os meus exames</h2><label class="btn gd-junta">Juntar PDF ou foto<input type="file" id="gd-fich" accept="application/pdf,image/*" multiple class="visually-hidden"></label></div>
        <p>Podes escolher vários de uma vez. Cada PDF fica num relatório, e as fotos escolhidas juntas ficam no mesmo. Vai tudo cifrado e aparece também na Saúde.</p>
        <div class="sd-list">${S.docs.map(docLinha).join('') || '<p class="empty">Ainda não há exames. Começa pelos relatórios das operações e pelas últimas análises: são os que mais ajudam a equipa.</p>'}</div></section>`;
    function junta(list) {
      const fs = paraGuardar(list, toast), fotos = fs.filter((f) => f.mime.startsWith('image/')); if (!fs.length) return;
      fila = fs.filter((f) => !fotos.includes(f)).map((f) => [f]); if (fotos.length) fila.push(fotos); total = fila.length; proximo();
    }
    function proximo() {
      const files = fila.shift(), nome = files[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      fx.openEditor('doc', null, { files, title: files[0].mime.startsWith('image/') ? '' : nome, kind: /an[aá]lise/i.test(nome) ? 'Análises' : /opera|cirurg/i.test(nome) ? 'Operação' : /relat/i.test(nome) ? 'Relatório médico' : 'Exame', semData: true });
      if (total > 1) main.querySelector('#sd-dlg-title').textContent = `Juntar relatório (${total - fila.length} de ${total})`;
    }

    function paint(aoFundo) {
      const seg = $('.page-head .seg'); seg.hidden = !temMeta();
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
      const rasc = $('#gd-chat [name=t]')?.value || '';
      body.innerHTML = !temMeta() || st.editar ? formulario() : { hoje, equipa, plano, progresso, consulta, exames }[st.tab]();
      if (st.tab === 'progresso') grafico();
      const c = $('#gd-chat [name=t]'); if (c && rasc && !aoFundo) c.value = rasc;
      const ms = $('.im-msgs'); if (ms) ms.scrollTop = ms.scrollHeight; if (aoFundo && c && !st.pensa) c.focus({ preventScroll: true });
      body.querySelectorAll('.gd-pg textarea').forEach(cresce);
      if (mostraLevar && (st.tab === 'consulta' || mostraLevar === 'analises' && st.tab === 'progresso')) { const l = $('#gd-' + mostraLevar); mostraLevar = ''; if (l) { l.scrollIntoView({ block: 'start' }); l.focus({ preventScroll: true }); } }
    }
    const cresce = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
    async function mudaDia(x) { const v = { ...registo(), ...x }; S.dias.set(hojeK(), v); await guarda('dia:' + hojeK(), v); paint(); }

    on(main, 'click', async (e) => {
      const t = e.target.closest('button'); if (!t || fx.dlg.contains(t) || !S && t.id !== 'gd-lock') return; const d = t.dataset;
      if (t.id === 'gd-lock') { lockNow(); teardown(); ro?.disconnect(); showLock(); return; }
      if (d.tab) { st.resp = ''; st.tab = d.tab; st.esp = ''; st.editar = false; paint(); if (d.tab === 'exames') procura(); return; }
      if (d.ctrlok) { await tratado(d.ctrlok); toast('Está tratado.'); return; }
      if (d.ctrlm) { const c = S.ctrl.find((x) => x.id === d.ctrlm); st.ctrlM = c.id; fx.openEditor('consulta', null, { date: c.date > hojeK() ? c.date : hojeK(), place: S.perfil.sistema, notes: `Controlo pedido em «${tituloDe(c.id)}»: ${c.frase}` }); return; }
      if (d.esp !== undefined) { st.esp = d.esp; paint(); body.scrollIntoView({ block: 'nearest' }); return; }
      if (d.plano) { st.plano = d.plano; paint(); return; }
      if (d.mes) { const [a, m] = st.mes.split('-').map(Number); st.mes = keyOf(new Date(a, m - 1 + Number(d.mes), 1)).slice(0, 7); st.diaC = ''; paint(); main.querySelector(`[data-mes="${d.mes}"]`)?.focus({ preventScroll: true }); return; }
      if (d.diac !== undefined) { st.diaC = st.diaC === d.diac ? '' : d.diac; paint(); if (d.diac) main.querySelector(`.gd-cal [data-diac="${d.diac}"]`)?.focus({ preventScroll: true }); return; }
      if (d.nova !== undefined) { fx.openEditor('consulta', null, { specialty: d.nova, date: st.diaC || hojeK(), place: S.perfil.sistema }); return; }
      if (d.semc || d.poec) { const s = (S.perfil.semConsulta || []).filter((n) => n !== d.poec); await guardaPerfil({ semConsulta: d.semc ? [...s, d.semc] : s }); paint(); toast(d.semc ? 'Tirada do plano. Podes repor quando quiseres.' : 'Está outra vez no plano.'); return; }
      if (d.cons) { fx.openEditor('consulta', S.consultas.find((c) => c.id === d.cons)); return; }
      if (d.doc) { fx.abreDoc(S.docs.find((x) => x.id === d.doc)); return; }
      if (d.sem) { st.sem = Number(d.sem); paint(); main.querySelector(`[data-sem="${d.sem}"]`)?.focus({ preventScroll: true }); return; }
      if (d.troca) { await trocaPrato(d.troca); return; }
      if (d.nunca) { await comAnular('Não volto a propor este prato', () => guardaPerfil({ pratosFora: [...(S.perfil.pratosFora || []), d.nunca] }), { depois: () => { if (!disposed) load(); } }); paint(); return; }
      if (d.nao) { const v = S.perfil.naoComo || []; st.abre = 'nao'; await guardaPerfil({ naoComo: v.includes(d.nao) ? v.filter((x) => x !== d.nao) : [...v, d.nao] }); paint(); main.querySelector(`[data-nao="${d.nao}"]`)?.focus({ preventScroll: true }); return; }
      if (d.g === 'mesa') { await poeNaCasa(); return; }
      if (d.g === 'compras') { await asCompras(); return; }
      if (d.g === 'repoe-pratos') { st.abre = 'nao'; await guardaPerfil({ pratosFora: [] }); paint(); toast('Voltam a poder aparecer.'); return; }
      if (d.ementa) { st.dia = Number(d.ementa); paint(); return; }
      if (d.dia) { const n = Number(d.n); await mudaDia({ [d.dia]: registo()[d.dia] === n ? null : n }); main.querySelector(`[data-dia="${d.dia}"][data-n="${n}"]`)?.focus({ preventScroll: true }); return; }
      if (d.ativ) { await guardaPerfil({ ativ: { ...S.perfil.ativ, [d.ativ]: d.n }, ...(d.ativ === 'caminhar' && d.n === 'sim' ? { passeioEm: hojeK() } : {}) }); paint(); main.querySelector(`[data-ativ="${d.ativ}"][data-n="${d.n}"]`)?.focus({ preventScroll: true }); return; }
      if (d.apaga) { await comAnular('Pesagem apagada', () => db.del('saude', 'gold:peso:' + d.apaga)); load(); return; }
      if (d.pedm) { const c = S.pedidos.find((x) => x.k === d.pedm); st.ctrlM = 'pedido:' + c.k; fx.openEditor('consulta', null, { date: c.date > hojeK() ? c.date : hojeK(), place: S.perfil.sistema, notes: `O médico pediu: ${c.t}` }); return; }
      if (d.pedok) { await comAnular('Está tratado', () => db.del('saude', 'gold:pedido:' + d.pedok), { depois: () => { if (!disposed) load(); schedulePush(); } }); await load(); schedulePush(); return; }
      if (d.pedir) { const x = S.disse.find((y) => y.k === d.pedir), q = x && porAvisar(x); if (!q) return; try { await ped.guardaPedido(q, x.t, x.k.split(':').at(-1)); } catch (er) { toast('Não consegui guardar. Tenta outra vez.'); return; } await load(); schedulePush(); toast(`Aviso-te ${ped.dizAviso(q)}.${pushOn() ? '' : ' Liga os avisos na Sincronização.'}`); return; }
      if (d.tirad) { const id = d.tirad.split(':').at(-1); await comAnular('Apagado', async () => { await db.del('saude', 'gold:disse:' + d.tirad); for (const p of S.pedidos.filter((y) => y.d === id)) await db.del('saude', 'gold:pedido:' + p.k); }, { depois: () => { if (!disposed) load(); } }); load(); return; }
      if (d.g === 'disse-sim' || d.g === 'disse-nao') { await guardaPerfil({ iaDisse: d.g === 'disse-sim' }); paint(); toast(S.perfil.iaDisse ? 'A equipa passa a contar com isto.' : 'Fica só aqui.'); return; }
      if (d.tira) { const lista = S.perguntas.filter((_, i) => i !== Number(d.tira)); await comAnular('Pergunta tirada', () => guarda('perguntas', { lista })); S.perguntas = lista; paint(); return; }
      if (d.datar) { const l = S.leituras[d.datar]; if (l) { await poeData(d.datar, l.r.data); toast('Data guardada.'); load(); } return; }
      if (d.g === 'ler') { st.tab = 'exames'; if (!st.ler || st.ler.fase === 'falhou') { paint(); tirarTexto(); } return; }
      if (d.g === 'continua') { if (st.ler?.lidos.length) enviar(); else tirarTexto(); return; }
      if (d.g === 'para') { st.ler = null; paint(); procura(); return; }
      if (d.g === 'semvals') { for (const o of porGuardar()) { const v = { ...o.da, feito: true }; if (await guarda('dados:' + o.d.id, v)) S.dados[o.d.id] = v; } paint(); toast('Não guardei. Podes escrevê-los à mão em Progresso.'); return; }
      if (d.g === 'avisos') { (await import('./sync-ui.js')).openSyncDialog(); return; }
      if (d.g === 'envia') {
        const nome = $('[data-meunome]').value.trim(), er = body.querySelector('.gd-ler .gd-erro');
        if (nome.length < 3) { er.textContent = 'Escreve o teu nome, para eu confirmar que não vai em nenhum relatório.'; $('[data-meunome]').focus(); return; }
        if (!S.perfil.iaExames && !$('#gd-aceito').checked) { er.textContent = 'Falta aceitares o envio do texto.'; $('#gd-aceito').focus(); return; }
        await guardaPerfil({ nome, iaExames: true }); st.ler.lidos.forEach((x) => { x.limpo = semNomes(x.limpo, nome); }); enviar(); return;
      }
      if (d.g === 'claude') {
        const t = `Lê estes exames como uma equipa de especialistas (medicina geral, coluna, nutrição, psicologia e fisioterapia). Explica cada um em palavras simples e diz-me o que devo fazer, o que não devo fazer, que consultas valem mesmo a pena e o que perguntar. Apoia-te só no que está escrito, com a data de cada exame, e diz o que não souberes.\n\nO que registei na app:\n${contexto(true)}\n\n${st.ler.lidos.map((x, i) => `EXAME ${i + 1}\n${x.limpo}`).join('\n\n')}${lidos().length ? '\n\nEXAMES JÁ LIDOS\n' + emTexto(lidos()) : ''}`;
        try { await navigator.clipboard.writeText(t); toast('Copiado. Abre o Claude e cola.'); } catch (er) { toast('Não consegui copiar.'); } return;
      }
      if (d.g === 'leva') { S.perguntas = [...S.perguntas, ...S.junta.r.perguntar.filter((q) => !S.perguntas.some((x) => x.q === q)).map((q) => ({ q, r: '' }))]; await guarda('perguntas', { lista: S.perguntas }); paint(); toast('Estão em Consultas, nas perguntas para levar.'); return; }
      if (d.g === 'fecha-form') { st.editar = false; paint(); } else if (d.g === 'editar') { st.editar = true; paint(); body.scrollIntoView({ block: 'nearest' }); }
      else if (d.g === 'aceita') { await guardaPerfil({ passeio: Number(d.n), passeioEm: hojeK() }); paint(); toast('Combinado.'); } else if (d.g === 'mantem') { await guardaPerfil({ passeioEm: hojeK() }); paint(); }
      else if (d.g === 'ia') { await guardaPerfil({ ia: 'sim' }); paint(1); }
      else if (d.g === 'aberto' || d.g === 'repete') { const u = [...(S.conversas[st.esp] || [])].reverse().find((m) => m.r === 'u'); if (u) pergunta(st.esp, u.t, { repete: true, aberto: d.g === 'aberto' }); }
      else if (d.g === 'limpa') { const id = st.esp; await comAnular('Conversa apagada', () => db.del('saude', 'gold:conversa:' + id)); S.conversas[id] = []; st.falhou = ''; paint(); }
      else if (d.g === 'copia') { try { await navigator.clipboard.writeText(resumo()); toast('Copiado. Já podes colar onde quiseres.'); } catch (er) { toast('Não consegui copiar. Usa o botão Imprimir.'); } }
      else if (d.g === 'imprime') { const q = document.createElement('iframe'); q.className = 'gd-imp'; q.setAttribute('aria-hidden', 'true'); document.body.append(q); const w = q.contentWindow; w.document.title = 'Resumo para a consulta'; const pre = w.document.createElement('pre'); pre.style.cssText = 'font:13pt/1.55 Georgia,serif;white-space:pre-wrap;margin:0'; pre.textContent = resumo(); w.document.body.append(pre); w.onafterprint = () => q.remove(); setTimeout(() => w.print(), 60); setTimeout(() => q.remove(), 120000); }
    });
    on(main, 'change', async (e) => {
      const d = e.target.dataset; if (!S || fx.dlg.contains(e.target)) return;
      if (e.target.id === 'gd-fich') { const l = [...e.target.files]; e.target.value = ''; junta(l); return; }
      if (d.meunome !== undefined) { const nome = e.target.value.trim(); await guardaPerfil({ nome }); st.ler?.lidos?.forEach((x) => { x.limpo = semNomes(x.limpo, nome); const a = body.querySelector(`[data-texto="${x.doc.id}"]`); if (a) a.value = x.limpo; }); return; }
      if (d.texto) { const x = st.ler?.lidos?.find((y) => y.doc.id === d.texto); if (x) x.limpo = e.target.value; return; }
      if (d.avisa !== undefined) { S.semAviso = !e.target.checked; if (S.semAviso) await guarda('semaviso', {}); else await db.del('saude', 'gold:semaviso'); schedulePush(); paint(); return; }
      if (d.iad !== undefined) { await guardaPerfil({ iaDisse: e.target.checked }); return; }
      if (d.dc) { const x = S.disse.find((y) => y.k === d.dc), { k, c, ...v } = x; if (await guarda('disse:' + e.target.value + ':' + k.split(':').at(-1), v)) { await db.del('saude', 'gold:disse:' + k); await load(); toast('Mudado.'); } return; }
      if (d.leva) { const f = new Set(S.leva[d.leva] || []); if (e.target.checked) f.add(d.lid); else f.delete(d.lid); S.leva[d.leva] = [...f]; await guarda('leva:' + d.leva, { ok: [...f] }); return; }
      if (d.sistema !== undefined) { await guardaPerfil({ sistema: e.target.value.trim() }); paint(); toast('Guardado.'); return; }
      if (d.feito) { const f = new Set(registo().feitos || []); if (e.target.checked) f.add(d.feito); else f.delete(d.feito); const v = { ...registo(), feitos: [...f] }; S.dias.set(hojeK(), v); await guarda('dia:' + hojeK(), v); if (e.target.checked && objetivos(v).every((o) => f.has(o[1]))) toast('Fizeste tudo por hoje. Orgulha-te.'); }
      if (d.resp !== undefined) { S.perguntas[Number(d.resp)].r = e.target.value.trim(); e.target.defaultValue = e.target.value; await guarda('perguntas', { lista: S.perguntas }); }
    });
    on(main, 'input', (e) => { if (e.target.matches('.gd-pg textarea')) cresce(e.target); if (e.target.matches('#gd-df textarea')) st.rasc = e.target.value; });
    on(main, 'submit', async (e) => {
      e.preventDefault(); const f = e.target; if (fx.dlg.contains(f)) return;
      if (f.id === 'gd-form') return guardaForm(f);
      if (f.id === 'gd-vf') return guardaValores(f);
      if (f.id === 'gd-chat') { const t = f.elements.t.value.trim(); if (t && !st.pensa) { f.elements.t.value = ''; pergunta(st.esp, t); } return; }
      if (f.id === 'gd-df') { const t = f.elements.t.value.trim(); if (!t) return; if (await guarda('disse:' + f.elements.c.value + ':' + Date.now().toString(36), { t, em: Date.now() })) { st.rasc = ''; await load(); toast('Guardado. Está em Consultas.'); schedulePush(); } return; }
      if (f.id === 'gd-nova') { const q = f.elements.q.value.trim(); if (!q) return; S.perguntas = [...S.perguntas, { q, r: '' }]; await guarda('perguntas', { lista: S.perguntas }); paint(); return; }
      if (f.id === 'gd-peso') {
        const kg = lerNumero(f.elements.kg.value), cs = f.elements.cintura.value.trim(), cintura = cs ? lerNumero(cs) : null, date = f.elements.date.value;
        if (!(kg >= 35 && kg <= 300)) { toast('Escreve o peso em quilos, por exemplo 92,5.'); f.elements.kg.focus(); return; }
        if (cs && !(cintura >= 40 && cintura <= 250)) { toast('Escreve a cintura em centímetros.'); f.elements.cintura.focus(); return; }
        if (!date || date > hojeK()) { toast('Escolhe um dia que já tenha passado.'); return; }
        const antes = marcos(S.perfil.inicio, S.perfil.meta, atual().kg).filter((m) => m.feito).length;
        if (!await guarda('peso:' + date, { kg, ...(cintura ? { cintura } : {}) })) return; await load();
        toast(marcos(S.perfil.inicio, S.perfil.meta, atual().kg).filter((m) => m.feito).length > antes ? 'Chegaste a um marco. Que orgulho!' : 'Guardado. Obrigado por apareceres.');
      }
    });
    offs.push(() => ro?.disconnect(), fx.freeUrls);
    load();
  }
  if (isUnlocked()) showApp(); else showLock();
  return () => { disposed = true; teardown(); };
}
