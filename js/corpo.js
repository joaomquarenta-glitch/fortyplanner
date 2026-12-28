import { db } from './db.js';
import { comAnular } from './anular.js';
import { vibra } from './toque.js';
import { eCrise, eAlarme } from './gold-regras.js';
import { esc, nice, svg, ICON } from './saude-fichas.js';
import { som, somOn, mudaSom } from './corpo-som.js';
import { MONTAGENS, EXERCICIO, EVITAR, PROBLEMAS, ESTADOS, leCorpo, limpaOp, limpaLimites, lePedido, propostas, novoId } from './corpo-dados.js';
import { VERSAO, FORA, leRelatorio, juntaTudo } from './corpo-ler.js';
import { conselhos, conselhosTexto, FONTES_C, resumoObra } from './corpo-conselhos.js';
import { EQUIPA, quem, FONTES as FE, respostas, explica, opiniao, perguntas } from './corpo-equipa.js';

// Saúde > Corpo: o corpo em 3D, as operações, os limites e os especialistas virtuais. Não são médicos, e o ecrã diz isso.
// O desenho (js/corpo-cena.js e lib/corpo) só se carrega aqui.
const ZONAS = [['cervical', 'Pescoço (cervical)'], ['dorsal', 'Meio das costas (dorsal)'], ['lombar', 'Fundo das costas (lombar)'], ['cabeca', 'Cabeça'], ['peito', 'Peito e coração'], ['barriga', 'Barriga'], ['ombro-d', 'Ombro direito'], ['ombro-e', 'Ombro esquerdo'], ['cotovelo-d', 'Cotovelo direito'], ['cotovelo-e', 'Cotovelo esquerdo'], ['mao-d', 'Mão ou punho direito'], ['mao-e', 'Mão ou punho esquerdo'], ['anca-d', 'Anca direita'], ['anca-e', 'Anca esquerda'], ['joelho-d', 'Joelho direito'], ['joelho-e', 'Joelho esquerdo'], ['pe-d', 'Pé ou tornozelo direito'], ['pe-e', 'Pé ou tornozelo esquerdo']];
const NOME = Object.fromEntries(ZONAS), FONTES = { ...FE, ...FONTES_C };
const PARES = { ombro: 'Ombro', cotovelo: 'Cotovelo', mao: 'Mão ou punho', anca: 'Anca', joelho: 'Joelho', pe: 'Pé ou tornozelo' }, MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const quandoTxt = (q) => (!q ? '' : q.length === 4 ? q : q.length === 7 ? `${MESES[+q.slice(5) - 1]} de ${q.slice(0, 4)}` : nice(q)), hojeK = () => new Date().toLocaleDateString('sv');
const NIVEIS = { cervical: ['C2-C3', 'C3-C4', 'C4-C5', 'C5-C6', 'C6-C7', 'C7-T1'], lombar: ['L1-L2', 'L2-L3', 'L3-L4', 'L4-L5', 'L5-S1'] }, EXEMPLO = { cervical: ['C5-C6'], lombar: ['L4-L5'] };
const CAMADAS = [['pele', 'Pele'], ['musculos', 'Músculos'], ['orgaos', 'Órgãos'], ['ossos', 'Ossos']];
const IC = { som: 'M5 9.5h3l4-3.5v12l-4-3.5H5z M15.5 9a4 4 0 0 1 0 6 M18 6.5a8 8 0 0 1 0 11', mudo: 'M5 9.5h3l4-3.5v12l-4-3.5H5z M16 10l4 4 M20 10l-4 4', cheio: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5', sair: 'M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5', x: 'M6 6l12 12 M18 6L6 18', volta: 'M15 5l-7 7 7 7' };
const kg = (n) => String(n).replace('.', ','), dica = '<p class="hint">';
const fontes = (ids) => (ids.length ? `<p class="gd-f">Fonte: ${ids.map((i) => `<a href="${FONTES[i][1]}" target="_blank" rel="noopener">${esc(FONTES[i][0])}</a>`).join(' · ')}</p>` : '');
const cara = (e) => `<span class="gd-cara" style="--q:${e.cor}">${svg(e.ic)}</span>`;
const ligar = (ns) => `<div class="gd-lin">${ns.map(([n, t], i) => `<a class="btn${i ? ' ghost' : ''} small" href="tel:${n}">Ligar ${t}</a>`).join('')}</div>`;
const CRISE = 'Obrigado por me dizeres isto. Não tens de passar por este momento sozinho.\nLiga agora 1411. É gratuito e atende a qualquer hora. Se estás em perigo, liga 112.', ALARME = 'Isto precisa de ser visto por um médico agora, e não por mim.\nLiga 112 ou vai já às urgências, e diz logo que foste operado e onde.';
const LINHAS = { crise: [['1411', '1411'], ['112', '112']], alarme: [['112', '112'], ['808242424', '808 24 24 24']] };

// Fica fora da função: quando chega algo do outro aparelho, a secção é desenhada outra vez e volta-se ao mesmo sítio.
const V = { zona: '', camada: 'pele', esp: '' };

export function montaCorpo(caixa, { main, toast, abreDoc, pedido }) {
  let D = null, cena = null, fim = false, pensa = '', falhou = '', aLer = false, lendo = null; const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';
  const raiz = document.createElement('div'); raiz.className = 'cp gd';
  raiz.innerHTML = `<section class="cp-palco" aria-label="O teu corpo em 3D"><div class="cp-cena"></div>
      <div class="cp-topo"><div class="cp-camadas" role="group" aria-label="O que se vê">${CAMADAS.map(([k, n]) => `<button data-cp="camada" data-v="${k}">${n}</button>`).join('')}</div><div class="cp-bots"><button data-cp="som"></button><button data-cp="cheio"></button></div></div>
      <div class="cp-carrega" role="status"><i></i><span>A preparar o corpo…</span></div><p class="cp-dica"></p><aside class="cp-ficha" aria-live="polite" hidden></aside></section><div class="cp-baixo"></div>`;
  caixa.innerHTML = ''; caixa.append(raiz);
  const dlg = document.createElement('dialog'); dlg.className = 'ig-dialog card sd-dialog cp-dlg'; dlg.setAttribute('aria-labelledby', 'cp-dlg-t'); main.append(dlg);
  const $ = (s) => raiz.querySelector(s), palco = $('.cp-palco'), ficha = $('.cp-ficha'), baixo = $('.cp-baixo');

  const opDe = (z) => D.todas.find((o) => o.zona === z), noSitio = (z) => D.R.achados.filter((a) => a.zonas.includes(z)), obrasDe = (z) => D.R.obras.filter((o) => o.zonas.includes(z)), espinha = (z) => !!NIVEIS[z];
  const cenaDe = (o) => o && { tipo: ['caixa', 'placa', 'parafusos'].includes(o.montagem) ? o.montagem : 'nada', cilindro: /cilindro|caixa|cage/i.test(o.material || ''), niveis: o.niveis?.length ? o.niveis : (EXEMPLO[o.zona] || []) };
  // Sem operação, mostram-se as vértebras de que o relatório fala.
  const cenaZona = (z) => { const o = opDe(z), n = [...new Set(noSitio(z).filter((a) => !a.antes).flatMap((a) => a.niveis))]; return o ? cenaDe(o) : noSitio(z).length ? { tipo: 'nada', niveis: n } : null; };
  /** Junta as operações da ficha com as que se leram nos relatórios. A ficha manda; o que lhe falta vem do relatório. */
  function comLidas(n) {
    n.R = juntaTudo(n.docs.filter((d) => n.lidos[d.id]?.r).map((d) => ({ doc: d, r: n.lidos[d.id].r })), n.acertos); n.todas = n.ops.map((o) => { const l = n.R.obras.find((x) => x.zonas.includes(o.zona) && x.niveis.length); return !o.niveis?.length && l && espinha(o.zona) ? { ...o, niveis: l.niveis, nivelLido: l } : o; });
    for (const l of n.R.obras) for (const z of l.zonas) if (NOME[z] && !n.todas.some((o) => o.zona === z)) n.todas.push({ zona: z, titulo: resumoObra(l), data: l.quando?.length === 10 ? l.quando : '', quando: l.quando, problema: l.problema || n.R.achados.filter((a) => a.antes && a.zonas.includes(z)).map((a) => a.nome).join(', '), feito: '', material: l.montagem === 'parafusos' && l.caixa ? 'Cilindro entre as vértebras, barras e parafusos' : MONTAGENS.find((m) => m[0] === l.montagem)?.[2] || '', montagem: l.montagem || 'nada', niveis: l.niveis, estado: '', lida: l });
    return n;
  }
  const principal = () => D.todas.find((o) => espinha(o.zona)) || D.todas[0], zonaTexto = () => (V.zona && opDe(V.zona) ? V.zona : principal()?.zona) || 'geral';
  const guarda = async (k, v) => { try { await db.set('saude', k, v); return true; } catch (e) { toast(e.trancado ? 'Está trancado. Abre outra vez com o código.' : 'Não consegui guardar. O aparelho pode estar sem espaço.'); return false; } };

  // ---------- ao lado da zona ----------
  function textoFicha(z) {
    const o = opDe(z), L = D.limites;
    if (!o && noSitio(z).length) return `<header><div><small>Lido nos teus relatórios</small><h2>${NOME[z]}</h2></div><button class="cp-x" data-cp="fecha" aria-label="Fechar">${svg(IC.x)}</button></header>${doSitio(z)}<div class="gd-lin"><button class="btn small" data-cp="posso">O que posso fazer</button><button class="btn ghost small" data-cp="nova" data-z="${z}">Registar operação aqui</button></div>`;
    if (!o) return `<header><h2>${NOME[z]}</h2><button class="cp-x" data-cp="fecha" aria-label="Fechar">${svg(IC.x)}</button></header><p>Não há nenhuma operação registada aqui.</p><div class="gd-lin"><button class="btn small" data-cp="nova" data-z="${z}">Registar operação aqui</button></div>`;
    const x = explica(o), exemplo = espinha(z) && !o.niveis?.length && o.montagem !== 'nada';
    const bloco = (t, v) => (v ? `<div><dt>${t}</dt><dd>${esc(v).replace(/\n/g, '<br>')}</dd></div>` : '');
    return `<header><div><small>${NOME[z]}${o.data || o.quando ? ` · ${quandoTxt(o.data || o.quando)}` : ''}</small><h2>${esc(o.titulo || 'Operação')}</h2></div><button class="cp-x" data-cp="fecha" aria-label="Fechar">${svg(IC.x)}</button></header>
      ${o.lida ? '<p class="cp-nota">Li isto num relatório teu. Confirma se está certo.</p>' : ''}<dl>${bloco('O problema que tinhas', o.problema || (o.lida ? '' : 'Por escrever. Toca em Editar.'))}${bloco('Como ficaste', o.estado || (o.lida ? '' : 'Por escrever. Toca em Editar.'))}${bloco('O que foi feito', o.feito || x?.t)}${bloco('O que lá ficou', o.material)}${L?.pesoMax ? bloco('O teu limite', `${kg(L.pesoMax)} kg, no máximo${L.quem ? ` (${L.quem})` : ''}`) : ''}</dl>
      ${exemplo ? `<p class="cp-nota">O nível está por confirmar. Desenhei em ${EXEMPLO[z][0]}, só como exemplo. Vem escrito no relatório da operação.</p>` : ''}
      ${o.nivelLido ? `<p class="cp-nota">O nível, ${o.niveis.join(' e ')}, vem do relatório «${esc(o.nivelLido.de[0].titulo)}».</p>` : ''}${doSitio(z)}
      ${o.lida ? `<div class="gd-lin"><button class="btn small" data-cp="certo" data-z="${z}">Está certo</button><button class="btn ghost small" data-cp="corrige" data-z="${z}">Corrigir</button><button class="btn ghost small" data-cp="tira" data-k="${esc(o.lida.k)}">Não é isto</button></div>` : ''}
      <div class="gd-lin"><button class="btn${o.lida ? ' ghost' : ''} small" data-cp="ouvir">Ouvir</button><button class="btn ghost small" data-cp="medicos">Falar com os médicos</button>${o.lida ? '' : `<button class="btn ghost small" data-cp="edita" data-k="${esc(o.k)}">Editar</button>`}</div>`;
  }
  const deOnde = (d) => `<button class="cp-rel" data-cp="doc" data-id="${esc(d.doc)}">${esc(d.titulo)}${d.data ? `, ${nice(d.data)}` : ', sem data'}</button>`;
  /** Tudo o que os relatórios dizem desta zona, do mais recente para o mais antigo, com a frase de cada um. */
  function doSitio(z) {
    const xs = [...obrasDe(z).map((o) => ({ n: resumoObra(o), niv: o.niveis, k: o.k, de: o.de, dia: o.quando, obra: 1 })), ...noSitio(z).map((a) => ({ n: a.nome, niv: a.niveis, k: a.k, de: a.de, antes: a.antes }))].sort((a, b) => (b.de[0].data || '').localeCompare(a.de[0].data || '')); if (!xs.length) return '';
    return `<div class="cp-lidos"><h3>O que dizem os relatórios</h3>${xs.map((x) => `<details><summary><b>${esc(x.n)}</b><span>${[x.niv.join(', '), x.obra ? (x.dia ? `feita em ${quandoTxt(x.dia)}` : 'operação') : x.antes ? 'antes da operação' : x.de[0].data ? `em ${nice(x.de[0].data)}` : ''].filter(Boolean).join(' · ')}</span></summary>${x.de.slice(0, 4).map((d) => `<blockquote>«${esc(d.frase)}»${deOnde(d)}</blockquote>`).join('')}<button class="linkish" data-cp="tira" data-k="${esc(x.k)}">Isto não está certo</button></details>`).join('')}</div>`;
  }
  const largo = () => palco.clientWidth > 760;
  function mostraFicha(z) {
    ficha.hidden = !z; palco.classList.toggle('aberto', !!z); if (z) { ficha.innerHTML = textoFicha(z); ficha.scrollTop = 0; }
    if (cena) { const w = largo(); cena.centro(z && w ? Math.min(.2, 190 / palco.clientWidth) : 0, z && !w ? Math.min(.27, (ficha.offsetHeight + 12) / 2 / palco.clientHeight) : 0); }
    $('.cp-dica').hidden = !!z;
  }
  async function abre(z, { calado = false } = {}) {
    cala(); if (V.zona === z && !ficha.hidden && !calado) return; V.zona = z; const o = opDe(z); mostraFicha(z);
    if (!calado) { som(o ? 'abre' : 'toque'); vibra(o ? [12, 40, 8, 40, 18] : 'toque'); }
    if (V.camada !== 'pele' && V.camada !== 'ossos') { V.camada = 'pele'; cena?.modo('pele'); botoes(); }
    try { await cena?.foca(z, cenaZona(z)); } catch (e) { if (!fim) toast('Não consegui carregar os ossos. Confirma a internet e tenta outra vez.'); }
    if (!fim && !calado) pintaBaixo();
  }
  function fecha() { cala(); if (!V.zona) return; V.zona = ''; som('fecha'); vibra('leve'); mostraFicha(''); cena?.volta(); }

  // ---------- ouvir ----------
  const cala = () => { if (aLer) { aLer = false; speechSynthesis.cancel(); const b = ficha.querySelector('[data-cp=ouvir]'); if (b) b.textContent = 'Ouvir'; } };
  function ouvir() {
    if (aLer) return cala(); if (!('speechSynthesis' in window)) return toast('Este aparelho não consegue ler em voz alta.');
    const v = speechSynthesis.getVoices().filter((x) => /^pt[-_]PT/i.test(x.lang)), u = new SpeechSynthesisUtterance([ficha.querySelector('h2').textContent, ...[...ficha.querySelectorAll('dl > div')].map((d) => d.children[0].textContent + ': ' + d.children[1].textContent)].join('. '));
    u.lang = 'pt-PT'; u.rate = .97; const boa = v.find((x) => /raquel|joana|catarina|in[eê]s|female|google/i.test(x.name)) || v[0]; if (boa) u.voice = boa; u.onend = u.onerror = cala; aLer = true; ficha.querySelector('[data-cp=ouvir]').textContent = 'Parar'; speechSynthesis.cancel(); speechSynthesis.speak(u);
  }

  // ---------- por baixo do corpo ----------
  function limitesHtml() {
    const L = D.limites; if (!L) return `<section class="card sd-panel"><h2 class="card-title">As minhas limitações</h2><p>Aponta o que o médico te disse: o peso, o exercício e o que deves evitar. O Pilates também respeita isto.</p><div class="gd-lin"><button class="btn" data-cp="limites">Apontar limites</button></div></section>`;
    const ex = EXERCICIO.find(([k]) => k === L.exercicio), ev = EVITAR.filter(([k]) => L.evitar?.includes(k));
    return `<section class="card sd-panel cp-lim"><div class="sd-panel-head"><h2 class="card-title">As minhas limitações</h2><button class="btn ghost small" data-cp="limites">Editar</button></div>
      <div class="cp-num">${L.pesoMax ? `<div><b>${kg(L.pesoMax)} kg</b><span>é o máximo a pegar</span></div>` : ''}${ex ? `<div><b>${ex[1]}</b><span>${L.autorizado ? 'autorizado' : 'por agora'}</span></div>` : ''}</div>
      ${L.quem || L.data ? `<p>Quem o disse: ${esc(L.quem || 'o médico')}${L.data ? `, em ${nice(L.data)}` : ''}. Vale até essa pessoa o mudar.</p>` : ''}${ev.length ? `<p>A evitar: ${ev.map(([, t]) => t.toLowerCase()).join(', ')}.</p>` : ''}</section>`;
  }
  function opsHtml() {
    const ps = propostas(D);
    return `<section class="card sd-panel"><div class="sd-panel-head"><h2 class="card-title">As minhas operações</h2><button class="btn ghost small" data-cp="nova" aria-label="Registar operação">Registar</button></div>
      ${D.todas.length ? `<div class="sd-list">${D.todas.map((o) => `<button class="sd-doc" data-cp="abre" data-z="${o.zona}"><span class="sd-doc-ic k-operacao">${svg(ICON.heart)}</span><span class="sd-doc-text"><b>${esc(o.titulo || 'Operação')}</b><span>${NOME[o.zona]}${o.niveis?.length ? ' · ' + o.niveis.join(', ') : ''}${o.data || o.quando ? ' · ' + quandoTxt(o.data || o.quando) : ''}${o.lida ? ' · por confirmar' : ''}</span></span></button>`).join('')}</div>` : '<p>Toca numa zona do corpo ou no botão para registares a primeira.</p>'}
      ${ps.map((p, i) => `<div class="gd-aviso"><b>${NOME[p.zona] || PARES[p.zona]}</b><p>Está no Goal 80 como zona operada ou limitada. Queres marcar no corpo?</p><div class="gd-lin"><button class="btn small" data-cp="proposta" data-i="${i}">Marcar no corpo</button></div></div>`).join('')}</section>`;
  }
  // ---------- ler os relatórios ----------
  const marca = (d) => [VERSAO, d.title, d.date, d.kind, d.notes, ...(d.files || []).map((f) => f.name + f.size)].join('|');
  const conta = (d) => !FORA.includes(d.kind) && ((d.files || []).length || (d.notes || '').trim().length > 10), porLer = () => D.docs.filter((d) => conta(d) && D.lidos[d.id]?.marca !== marca(d));
  async function leTudo() {
    if (lendo || fim || !D) return; const xs = porLer(); if (!xs.length) return; const antes = D.R.obras.length + D.R.achados.length; lendo = { n: 0, de: xs.length, nome: '', passo: '' }; pintaLeitura(); let parou = false;
    for (const d of xs) {
      if (fim) break; lendo.n++; lendo.nome = d.title || d.kind; lendo.passo = ''; pintaLeitura(); const v = { type: 'corpo', marca: marca(d), em: hojeK() };
      try {
        const cheio = await db.get('saude', d.id); if (!cheio) continue; let texto = cheio.notes || '';
        if ((cheio.files || []).length) try { const { lerFicheiros } = await import('./gold-leitura.js'), x = await lerFicheiros(cheio.files, (p) => { if (lendo) { lendo.passo = p; pintaLeitura(); } }); texto += '\n' + x.texto; v.fraca = x.ocr && x.pior < 65; v.cortado = x.cortado || x.falta; } catch (e) { if (!e.vazio && !navigator.onLine) continue; v.erro = true; }
        v.r = leRelatorio(texto, d, hojeK());
      } catch (e) { if (e.trancado) { parou = true; break; } v.erro = true; }
      if (fim) break; if (!await guarda('corpo:leitura:' + d.id, v)) { parou = true; break; } D.lidos[d.id] = v;
    }
    lendo = null; if (fim) return; comLidas(D); pintaBaixo(); pontos(); if (V.zona && !ficha.hidden) ficha.innerHTML = textoFicha(V.zona);
    const n = D.R.obras.length + D.R.achados.length; if (!parou && n > antes) { som('abre'); vibra([12, 40, 8, 40, 18]); toast(`Li os teus relatórios e marquei no corpo o que encontrei.`); }
  }
  const lendoHtml = () => `<i style="--p:${Math.round((lendo.n - .5) / lendo.de * 100)}%"></i><b>A ler os teus relatórios, ${lendo.n} de ${lendo.de}</b><span>${esc(lendo.nome)}${lendo.passo ? '. ' + esc(lendo.passo) : ''}. Fica tudo neste aparelho.</span>`;
  function pintaLeitura() { const e = baixo.querySelector('.cp-lendo'); if (e && lendo) { e.hidden = false; e.innerHTML = lendoHtml(); } }
  function relatoriosHtml() {
    const ds = D.docs.filter(conta), lidos = ds.filter((d) => D.lidos[d.id]?.r), maus = ds.filter((d) => D.lidos[d.id]?.erro), fracos = ds.filter((d) => D.lidos[d.id] && !D.lidos[d.id].erro && (D.lidos[d.id].fraca || D.lidos[d.id].cortado)), cab = '<div class="sd-panel-head"><h2 class="card-title">O teu corpo, por datas</h2>';
    if (!ds.length) return `<section class="card sd-panel sd-wide cp-dat">${cab}</div><p>Ainda não há relatórios na Saúde neste aparelho. Junta os teus PDF em Relatórios: leio-os aqui, marco no corpo o que já fizeste e digo-te o que podes e não podes.</p><div class="gd-lin"><button class="btn" data-tab="docs">Juntar relatórios</button></div></section>`;
    const linha = [...D.ops.filter((o) => !obrasDe(o.zona).length).map((o) => ({ d: o.data, dq: o.data ? nice(o.data) : 'Data por apontar', t: o.titulo || 'Operação', z: [o.zona], niv: o.niveis || [], de: [], obra: 1 })), ...D.R.obras.map((o) => ({ d: o.quando || o.de[0].data, dq: o.quando ? quandoTxt(o.quando) : `Antes de ${o.de[0].data ? nice(o.de.at(-1).data || o.de[0].data) : 'data por saber'}`, t: resumoObra(o), z: o.zonas, niv: o.niveis, de: o.de, obra: 1 })), ...D.R.achados.map((a) => ({ d: a.de[0].data, dq: a.de[0].data ? nice(a.de[0].data) : 'Sem data', t: a.nome, z: a.zonas, niv: a.niveis, de: a.de, antes: a.antes }))].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
    const datas = ds.filter((d) => D.lidos[d.id]?.r?.dataFicha);
    return `<section class="card sd-panel sd-wide cp-dat">${cab}<span class="hint">${lidos.length} de ${ds.length} relatórios lidos</span></div><div class="cp-lendo" role="status"${lendo ? '' : ' hidden'}>${lendo ? lendoHtml() : ''}</div>
      ${D.R.semLado.map((z) => `<div class="gd-aviso"><b>${PARES[z]}: de que lado?</b><p>O relatório não diz o lado. Escolhe, para eu o marcar no corpo.</p><div class="gd-lin"><button class="btn small" data-cp="lado" data-z="${z}" data-l="d">Direito</button><button class="btn small" data-cp="lado" data-z="${z}" data-l="e">Esquerdo</button></div></div>`).join('')}
      ${linha.length ? `<ol class="cp-tempo">${linha.map((x) => `<li class="${x.obra ? 'obra' : x.antes ? 'antes' : ''}"><time>${x.dq}</time><div><button class="cp-ir" data-cp="abre" data-z="${x.z[0]}"${NOME[x.z[0]] ? '' : ' disabled'}><b>${esc(x.t)}</b><span>${x.z.map((z) => NOME[z] || PARES[z]).join(' e ')}${x.niv.length ? ' · ' + x.niv.join(', ') : ''}${x.antes ? ' · antes da operação' : ''}</span></button>${x.de.length ? `<p>«${esc(x.de[0].frase)}»</p>` : ''}${x.de.slice(0, 3).map(deOnde).join('')}</div></li>`).join('')}</ol>` : lendo ? '' : '<p>Li os relatórios e não encontrei neles nenhuma operação nem problema que saiba marcar. Podes registar à mão em «As minhas operações».</p>'}
      ${datas.length ? `<div class="gd-aviso"><b>Datas que não batem certo</b>${datas.map((d) => `<p>${esc(d.title || d.kind)}: guardaste ${nice(D.lidos[d.id].r.dataFicha)}, mas o relatório diz ${nice(D.lidos[d.id].r.data)}. Usei a do relatório.</p>`).join('')}</div>` : ''}
      ${maus.length || fracos.length ? `<div class="gd-aviso"><b>Lê tu estes</b>${maus.map((d) => `<p>Não consegui ler: ${deOnde({ doc: d.id, titulo: d.title || d.kind, data: d.date })}</p>`).join('')}${fracos.map((d) => `<p>Li só uma parte, ou com pouca nitidez: ${deOnde({ doc: d.id, titulo: d.title || d.kind, data: d.date })}</p>`).join('')}</div>` : ''}
      ${dica}A leitura é automática e pode falhar. Confere sempre com o relatório.${D.R.fora ? ` <button type="button" class="linkish" data-cp="repoe">Repor o que tiraste (${D.R.fora})</button>` : ''}</p></section>`;
  }
  const osConselhos = () => conselhos({ R: D.R, ops: D.ops, L: D.limites, hoje: hojeK() });
  function possoHtml() {
    const c = osConselhos(), item = (x) => `<li><p>${esc(x.t)}</p>${x.nota ? `<em>${esc(x.nota)}</em>` : ''}${x.quem ? `<small>Segundo ${esc(x.quem.charAt(0).toLowerCase() + x.quem.slice(1))}</small>` : ''}${x.cita ? deOnde(x.de[0]) : x.de?.length ? `<small>Por causa de: ${x.de.map(deOnde).join(' ')}</small>` : ''}${fontes(x.f || [])}</li>`, col = (k, t, ic) => `<div class="cp-c ${k}"><h3>${svg(ic)}${t}</h3>${c[k].length ? `<ul>${c[k].map(item).join('')}</ul>` : '<p>Nada apontado.</p>'}</div>`;
    return `<section class="card sd-panel sd-wide" id="cp-posso"><div class="sd-panel-head"><h2 class="card-title">O que posso e não posso fazer</h2><button class="btn ghost small" data-cp="copiaposso">Copiar para o médico</button></div><p>Primeiro vale o que o teu médico te disse, depois o que está nos relatórios e só no fim as regras gerais. Confirma sempre com ele.</p>
      <div class="cp-tres">${col('nao', 'Não posso', 'M6 6l12 12 M18 6L6 18')}${col('cuidado', 'Com cuidado', 'M12 4L3 20h18z M12 10v4 M12 17v.5')}${col('sim', 'Posso', 'M5 12.5l4.5 4.5L19 7.5')}</div>${D.limites ? '' : '<div class="gd-aviso"><b>Falta o mais importante</b><p>Aponta o limite que o teu cirurgião te deu. Manda em tudo o resto.</p><div class="gd-lin"><button class="btn small" data-cp="limites">Apontar limites</button></div></div>'}</section>`;
  }
  function opiniaoHtml() {
    const z = zonaTexto(), L = D.limites, X = L?.outro;
    return `<section class="card sd-panel sd-wide cp-opi"><h2 class="card-title">${X?.diz ? 'Dois médicos, duas opiniões' : 'A nossa opinião'}</h2>
      ${X?.diz ? `<div class="cp-duas"><div><small>${esc(L.quem || 'Quem te operou')}</small><p>${L.pesoMax ? `Só podes pegar em ${kg(L.pesoMax)} kg. ` : ''}${L.exercicio ? (EXERCICIO.find(([k]) => k === L.exercicio)[1] + '.') : ''}</p></div><div><small>${esc(X.quem || 'Outro médico')}</small><p>${esc(X.diz)}</p></div></div>` : ''}
      <div class="cp-arts">${opiniao(z).map(([t, p, f]) => `<article><h3>${t}</h3><p>${p}</p>${fontes(f)}</article>`).join('')}</div>
      <details class="cp-perg"><summary>Perguntas para levares a quem te operou</summary><ol>${perguntas(z).map((q) => `<li>${q}</li>`).join('')}</ol><div class="gd-lin"><button class="btn ghost small" data-cp="copia">Copiar as perguntas</button></div></details></section>`;
  }
  const fala = (m) => `<div class="im-msg ${m.r === 'u' ? 'eu' : 'ele'}">${String(m.t).split('\n').filter((l) => l.trim()).map((l) => `<p>${esc(l.replace(/^\s*[-•*]\s+/, '• '))}</p>`).join('')}${LINHAS[m.linhas] ? ligar(LINHAS[m.linhas]) : ''}</div>`;
  function equipaHtml() {
    const e = V.esp && quem(V.esp), z = zonaTexto(), op = opDe(z);
    if (!e) return `<section class="card sd-panel sd-wide" id="cp-equipa"><h2 class="card-title">Os teus médicos especialistas</h2><p>São virtuais e não substituem o teu médico. Confirma sempre com ele antes de mudares alguma coisa.</p><div class="cp-eq">${EQUIPA.map((x) => `<button class="gd-e" data-cp="esp" data-e="${x.id}">${cara(x)}<b>${x.nome}</b><span>${x.faz}</span></button>`).join('')}</div></section>`;
    const ms = D.conversas[e.id] || [], x = e.id === 'neurocirurgia' && op && explica(op), qs = [...(x ? [['O que me fizeram?', x.t, x.f]] : []), ...respostas(e.id, z)];
    return `<section class="card sd-panel sd-wide" id="cp-equipa"><div class="gd-ch"><button class="btn ghost small" data-cp="esp" data-e="">Voltar aos especialistas</button><header>${cara(e)}<div><h2>${e.nome}</h2><p>Especialista virtual. ${e.faz}.</p></div></header></div>
      <div class="cp-cv"><div class="gd-qs">${qs.map(([q, r, f], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}</summary><p>${esc(r)}</p>${fontes(f)}</details>`).join('')}</div>
      <div class="cp-chat" style="--im-b:${e.cor}">${ms.length || pensa === e.id ? `<div class="im-msgs" aria-live="polite">${ms.map(fala).join('')}${pensa === e.id ? '<div class="im-msg ele pensa" role="status" aria-label="A pensar"><i></i><i></i><i></i></div>' : ''}</div>` : ''}
        ${falhou === e.id ? '<div class="gd-aviso"><b>Agora não há nenhum servidor privado livre.</b><p>A tua pergunta ficou guardada aqui. Tenta outra vez daqui a pouco.</p><div class="gd-lin"><button class="btn small" data-cp="repete">Tentar outra vez</button></div></div>' : ''}
        ${D.ia && !ms.length && !pensa ? '<div class="gd-lin"><button class="btn ghost small" data-cp="ja">Com os meus relatórios, o que posso e não posso fazer?</button></div>' : ''}
        ${D.ia ? `<form class="im-cx"><input name="t" maxlength="600" placeholder="Pergunta a este especialista" aria-label="Pergunta para ${e.nome}" autocomplete="off"><button class="im-env" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>${dica}Pode enganar-se. Confirma com o teu médico.${ms.length ? ' <button type="button" class="linkish" data-cp="limpa">Apagar a conversa</button>' : ''}</p>`
          : '<div class="gd-aviso"><b>Queres fazer perguntas tuas?</b><p>Quem responde é uma IA gratuita, em servidores que não guardam o texto nem aprendem com ele. Vão a pergunta, as operações, os teus limites e as frases dos relatórios que marquei no corpo, sem o teu nome nem o dos médicos. Os PDF nunca saem do aparelho.</p><div class="gd-lin"><button class="btn small" data-cp="ia">Concordo</button></div></div>'}</div></div></section>`;
  }
  function pintaBaixo() {
    const c = baixo.querySelector('.im-cx input')?.value || '', foco = document.activeElement?.closest?.('.im-cx') && baixo.contains(document.activeElement);
    baixo.innerHTML = `<div class="sd-grid">${possoHtml()}${relatoriosHtml()}${limitesHtml()}${opsHtml()}${equipaHtml()}${opiniaoHtml()}</div><p class="hint cp-cred">Modelo do corpo: BodyParts3D, © The Database Center for Life Science, CC BY 4.0, adaptado. É um corpo de referência, não é o teu exame.</p>`;
    const i = baixo.querySelector('.im-cx input'); if (i) { i.value = c; if (foco) i.focus({ preventScroll: true }); } const ms = baixo.querySelector('.im-msgs'); if (ms) ms.scrollTop = ms.scrollHeight;
  }
  function botoes() {
    raiz.querySelectorAll('[data-cp=camada]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === V.camada)));
    const s = $('[data-cp=som]'), c = $('[data-cp=cheio]'), f = palco.classList.contains('cheio'); s.innerHTML = svg(somOn() ? IC.som : IC.mudo); s.setAttribute('aria-label', somOn() ? 'Desligar o som' : 'Ligar o som'); c.innerHTML = svg(f ? IC.sair : IC.cheio); c.setAttribute('aria-label', f ? 'Sair do ecrã inteiro' : 'Ecrã inteiro');
  }
  function pontos() {
    if (!cena) return;
const ops = [...new Set(D.todas.map((o) => o.zona))], outros = [...new Set(D.R.achados.filter((a) => !a.antes).flatMap((a) => a.zonas))].filter((z) => NOME[z] && !ops.includes(z));
    cena.pontos([...ops, ...outros].map((z) => { const el = document.createElement('button'), o = opDe(z); el.className = 'cp-ponto' + (o ? '' : ' achado'); el.dataset.cp = 'abre'; el.dataset.z = z; el.setAttribute('aria-label', `${NOME[z]}: ${o ? o.titulo || 'operação' : noSitio(z).map((a) => a.nome).join(', ')}`); el.innerHTML = '<i></i>'; return { zona: z, el }; }));
    $('.cp-dica').innerHTML = outros.length ? `${ops.length ? '<i class="op"></i>Operado ' : ''}<i class="ac"></i>${ops.length ? 'A ter em conta' : 'O que os relatórios dizem. Toca num ponto.'}` : ops.length ? 'Toca no ponto a brilhar. Arrasta para rodar.' : 'Toca onde foste operado. Arrasta para rodar.';
  }

  // ---------- fichas ----------
  const chips = (nome, xs, sel, um) => `<div class="gd-esc" role="group">${xs.map(([k, t]) => `<label class="chip cp-chip"><input type="${um ? 'radio' : 'checkbox'}" name="${nome}" value="${esc(k)}"${sel.includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const junta = (campo, xs) => `<div class="gd-esc cp-junta">${xs.map((t) => `<button type="button" class="chip" data-junta="${campo}">${t}</button>`).join('')}</div>`;
  const rodape = (apaga) => `<div class="ig-dlg-actions">${apaga ? '<button type="button" class="btn danger" data-d="apaga">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-d="fecha">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`;
  let depois = null;
  function editaOp(o, k = '', aSeguir = null) {
    depois = null; const z = NOME[o.zona] ? o.zona : o.zona ? '' : 'cervical'; // «joelho» sem lado: escolhe a pessoa
    dlg.innerHTML = `<form method="dialog" class="gd"><h2 id="cp-dlg-t">${k ? 'Editar operação' : 'Registar operação'}</h2>
      <div class="row2"><label>Zona<select name="zona" required>${z ? '' : `<option value="">${PARES[o.zona]}: escolhe o lado</option>`}${ZONAS.map(([v, n]) => `<option value="${v}"${v === z ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>Data, se souberes<input type="date" name="data" value="${esc(o.data)}"></label></div>
      <label>Nome da operação<input name="titulo" maxlength="120" required value="${esc(o.titulo)}" placeholder="Ex.: Operação ao joelho"></label>
      <label>O problema que tinhas<textarea name="problema" rows="2" maxlength="600">${esc(o.problema)}</textarea></label>${junta('problema', PROBLEMAS)}
      <div class="cp-esp"><b>O que lá ficou</b>${chips('montagem', MONTAGENS, [o.montagem || 'nada'], true)}<div class="cp-niv"></div></div>
      <label>Material, se souberes o nome<input name="material" maxlength="200" value="${esc(o.material)}"></label>
      <label>O que foi feito, se quiseres acrescentar<textarea name="feito" rows="2" maxlength="600">${esc(o.feito)}</textarea></label>
      <label>Como ficaste<textarea name="estado" rows="2" maxlength="600">${esc(o.estado)}</textarea></label>${junta('estado', ESTADOS)}${rodape(!!k)}</form>`;
    const f = dlg.firstChild, el = f.elements;
    const niv = (sel) => { const e = espinha(el.zona.value); f.querySelector('.cp-niv').innerHTML = e ? `<b>Entre que vértebras?</b>${chips('niveis', NIVEIS[el.zona.value].map((n) => [n, n]), sel)}${dica}Vem no relatório da operação. Se não souberes, deixa em branco.</p>` : ''; f.querySelectorAll('[name=montagem]').forEach((r) => { r.closest('label').hidden = !e && ['caixa', 'placa', 'parafusos'].includes(r.value); }); if (!e && ['caixa', 'placa', 'parafusos'].includes(el.montagem.value)) el.montagem.value = 'nada'; };
    niv(o.niveis || []); el.zona.addEventListener('change', () => niv([]));
    f.querySelectorAll('[name=montagem]').forEach((r) => r.addEventListener('change', () => { const auto = MONTAGENS.map((m) => m[2]); if (!el.material.value || auto.includes(el.material.value)) el.material.value = MONTAGENS.find((m) => m[0] === r.value)[2]; }));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const d = new FormData(f), v = limpaOp({ ...Object.fromEntries(d), niveis: d.getAll('niveis') }, NOME); if (!v) return;
      if (!await guarda(k || novoId(), { ...v, em: new Date().toISOString() })) return; vibra('feito'); depois = aSeguir; dlg.close(); await atualiza(); if (fim) return; toast('Guardado, cifrado no aparelho.'); if (depois) { depois(); depois = null; } else { V.zona = ''; abre(v.zona); }
    });
    dlg.querySelector('[data-d=apaga]')?.addEventListener('click', async () => { dlg.close(); fecha(); await comAnular('Operação apagada', () => db.del('saude', k)); atualiza(); });
    dlg.showModal(); if (!k) dlg.scrollTop = 0;
  }
  function editaLimites(L) {
    dlg.innerHTML = `<form method="dialog" class="gd"><h2 id="cp-dlg-t">As minhas limitações</h2>
      <div class="row2"><label>Peso máximo a pegar, em kg<input name="pesoMax" inputmode="decimal" autocomplete="off" value="${L.pesoMax ? kg(L.pesoMax) : ''}"></label><label>Quando o disse<input type="date" name="data" value="${esc(L.data)}"></label></div>
      <label>Quem o disse<input name="quem" maxlength="80" value="${esc(L.quem)}" placeholder="Ex.: o cirurgião que me operou"></label>
      <div class="cp-esp"><b>Exercício</b>${chips('exercicio', EXERCICIO, [L.exercicio], true)}</div>
      <div class="cp-esp"><b>A evitar</b>${chips('evitar', EVITAR, L.evitar || [])}</div>
      <div class="cp-esp"><b>Outro médico disse uma coisa diferente?</b><label>Quem<input name="oq" maxlength="80" value="${esc(L.outro?.quem)}" placeholder="Ex.: o médico de família"></label><label>O que disse<textarea name="od" rows="2" maxlength="400">${esc(L.outro?.diz)}</textarea></label></div>
      <label class="sd-check"><input type="checkbox" name="autorizado"${L.autorizado ? ' checked' : ''}><span>Quem me operou autorizou este exercício. O Pilates só avança com isto marcado.</span></label>${rodape(false)}</form>`;
    const f = dlg.firstChild; f.addEventListener('submit', async (e) => {
      e.preventDefault(); const d = new FormData(f), x = Object.fromEntries(d), sim = d.has('autorizado'), v = limpaLimites({ ...L, ...x, evitar: d.getAll('evitar'), outro: { quem: x.oq, diz: x.od }, autorizado: sim, autorizadoPor: sim ? x.quem : '', autorizadoEm: sim ? L.autorizadoEm || new Date().toLocaleDateString('sv') : '' });
      if (x.pesoMax && !v.pesoMax) { toast('O peso tem de ser um número, em kg.'); f.elements.pesoMax.focus(); return; }
      if (!await guarda('corpo:limites', v)) return; vibra('feito'); dlg.close(); await atualiza(); toast('Guardado, cifrado no aparelho.');
    });
    dlg.showModal();
  }
  const noDlg = (e) => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.d === 'fecha') dlg.close();
    if (b.dataset.junta) { const t = dlg.querySelector(`[name=${b.dataset.junta}]`), v = t.value.trim(); if (!v.toLowerCase().includes(b.textContent.toLowerCase())) t.value = v ? `${v}${/[.,;]$/.test(v) ? '' : ','} ${b.textContent.toLowerCase()}` : b.textContent; vibra('leve'); }
  };
  dlg.addEventListener('click', noDlg);

  // ---------- conversa ----------
  const semMedicos = (t, nomes) => nomes.filter((n) => n && n.length > 2).reduce((s, n) => s.split(n).join('o médico'), String(t || ''));
  async function contexto(e) {
    const L = D.limites, nomes = [L?.quem, L?.outro?.quem], { semNomes } = await import('./gold-leitura.js');
    return semNomes(semMedicos([`Nesta conversa respondes como especialista virtual de ${e.nome.toLowerCase()}. Falas da operação, de como a pessoa ficou e das limitações. Dizes sempre que se confirma com quem operou.`,
      ...D.todas.map((o) => `Operação${o.lida ? ' (lida num relatório, por confirmar)' : ''}: ${o.titulo} (${NOME[o.zona]}${o.niveis?.length ? ', ' + o.niveis.join(', ') : ''})${o.data || o.quando ? `, em ${o.data || o.quando}` : ''}. Problema: ${o.problema || 'não registado'}. Ficou: ${o.material || 'sem material registado'}. ${o.feito} Como ficou: ${o.estado || 'não registado'}`),
      L?.pesoMax && `Quem operou proibiu pegar em mais de ${kg(L.pesoMax)} kg`, L?.exercicio && `Exercício, segundo quem operou: ${EXERCICIO.find(([k]) => k === L.exercicio)[1]}${L.autorizado ? ' (autorizado)' : ''}`, L?.evitar?.length && `A evitar: ${EVITAR.filter(([k]) => L.evitar.includes(k)).map(([, t]) => t).join(', ')}`, L?.outro?.diz && `Outro médico disse: ${L.outro.diz}`,
      D.R.achados.length && `Escrito nos relatórios: ${D.R.achados.slice(0, 12).map((a) => `${a.nome}${a.niveis.length ? ' ' + a.niveis.join(', ') : ''} (${a.zonas.map((z) => NOME[z] || PARES[z]).join(', ')}, relatório de ${a.de[0].data || 'data desconhecida'}${a.antes ? ', antes da operação' : ''}): «${a.de[0].frase.slice(0, 160)}»`).join(' ')}`,
      `O que a app já diz à pessoa:\n${conselhosTexto(osConselhos()).slice(0, 1800)}`,
      `O que as fontes lidas dizem: ${opiniao(zonaTexto()).map((x) => x[1]).join(' ')}`].filter(Boolean).join('\n'), nomes), D.perfil?.nome || '').slice(0, 6000);
  }
  async function pergunta(id, t, repete = false) {
    if (pensa) return; const e = quem(id), ms = D.conversas[id] ||= [], poe = async (m) => { ms.push(m); while (ms.length > 60) ms.shift(); await guarda('corpo:conversa:' + id, { type: 'corpo', msgs: ms }); };
    const perigo = eCrise(t) ? { t: CRISE, linhas: 'crise' } : eAlarme(t) ? { t: ALARME, linhas: 'alarme' } : null, limpa = () => { const i = baixo.querySelector('.im-cx input'); if (i) i.value = ''; };
    if (perigo) { limpa(); await poe({ r: 'u', t }); await poe({ r: 'a', ...perigo }); return pintaBaixo(); } // o perigo não espera pela IA nem sai do aparelho
    const sy = await import('./sync.js'); if (!sy.syncState().signedIn) { toast('Para falar com a equipa, entra primeiro na tua conta.'); (await import('./sync-ui.js')).openSyncDialog(); return; }
    falhou = ''; limpa(); if (!repete) await poe({ r: 'u', t }); pensa = id; pintaBaixo();
    try {
      const antes = ms.slice(0, -1).filter((m) => !m.linhas).slice(-6).map((m) => ({ r: m.r, t: m.t.slice(0, 900) }));
      const r = await sy.callFunction('planner-gold', { quem: e.ia, pergunta: t, antes, contexto: await contexto(e), aberto: false }); if (!r?.texto) throw new Error('vazio'); await poe({ r: 'a', t: r.texto }); if (!fim) { som('toque'); vibra('leve'); }
    } catch (er) { if ([409, 429, 502, 503, 504].includes(er.status)) falhou = id; else if (!fim) { falhou = id; toast(er.status === 401 ? 'A sessão acabou. Entra outra vez na tua conta.' : 'Não consegui responder agora. As respostas ao lado funcionam sem internet.'); } }
    pensa = ''; if (!fim) pintaBaixo();
  }

  // ---------- toques ----------
  async function cheio(s) {
    palco.classList.toggle('cheio', s); botoes(); cena?.livre(s);
    try { if (s) await palco.requestFullscreen?.({ navigationUI: 'hide' }); else if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) { /* fica só a ocupar a janela */ }
    mostraFicha(V.zona);
  }
  const saiu = () => { if (!document.fullscreenElement && palco.classList.contains('cheio')) cheio(false); }, tecla = (e) => { if (e.key !== 'Escape' || dlg.open) return; if (palco.classList.contains('cheio')) cheio(false); else fecha(); };
  document.addEventListener('fullscreenchange', saiu); document.addEventListener('keydown', tecla);
  raiz.addEventListener('submit', (e) => { const f = e.target.closest('.im-cx'); if (!f) return; e.preventDefault(); const t = f.elements.t.value.trim(); if (t) pergunta(V.esp, t); });
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cp]'); if (!b || !D) return; const d = b.dataset;
    if (d.cp === 'camada') {
      if (d.v === V.camada || !cena) return; if (V.zona && d.v !== 'pele') { V.zona = ''; mostraFicha(''); cena.volta(); } V.camada = d.v; botoes(); som('scanner'); vibra([8, 60, 8, 60, 8]);
      palco.classList.add('espera'); try { await cena.modo(d.v); } catch (er) { V.camada = cena.camada; botoes(); toast('Não consegui carregar esta camada. Confirma a internet.'); } palco.classList.remove('espera');
    } else if (d.cp === 'som') { mudaSom(); botoes(); som('toque'); } else if (d.cp === 'cheio') cheio(!palco.classList.contains('cheio'));
    else if (d.cp === 'fecha') fecha(); else if (d.cp === 'ouvir') ouvir();
    else if (d.cp === 'abre') { const o = palco.contains(b); if (!o) palco.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); abre(d.z); }
    else if (d.cp === 'nova') editaOp({ zona: d.z || '' }); else if (d.cp === 'edita') { const o = D.todas.find((x) => x.k === d.k); if (o) editaOp(o, o.k); }
    else if (d.cp === 'corrige') { const o = opDe(d.z); if (o) editaOp(o); }
    else if (d.cp === 'certo') { const o = opDe(d.z), v = o && limpaOp(o, NOME); if (v && await guarda(novoId(), { ...v, em: new Date().toISOString() })) { vibra('feito'); som('toque'); await atualiza(); toast('Confirmado e guardado.'); } }
    else if (d.cp === 'tira') { if (await acerta({ fora: [...new Set([...(D.acertos.fora || []), d.k])] })) toast('Tirei. Podes repor em «O teu corpo, por datas».'); }
    else if (d.cp === 'repoe') acerta({ fora: [] }); else if (d.cp === 'lado') acerta({ lado: { ...D.acertos.lado, [d.z]: `${d.z}-${d.l}` } });
    else if (d.cp === 'doc') { if (palco.classList.contains('cheio')) await cheio(false); abreDoc(d.id); }
    else if (d.cp === 'posso') { if (palco.classList.contains('cheio')) await cheio(false); $('#cp-posso').scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); }
    else if (d.cp === 'ja') pergunta(V.esp, b.textContent);
    else if (d.cp === 'copiaposso') { try { await navigator.clipboard.writeText(conselhosTexto(osConselhos())); toast('Copiado. Cola numa mensagem ou numa nota.'); } catch (er) { toast('Não consegui copiar.'); } }
    else if (d.cp === 'proposta') editaOp(propostas(D)[d.i]); else if (d.cp === 'limites') editaLimites(D.limites || {});
    else if (d.cp === 'medicos') { if (palco.classList.contains('cheio')) await cheio(false); $('#cp-equipa').scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); }
    else if (d.cp === 'esp') { V.esp = d.e; falhou = ''; pintaBaixo(); $('#cp-equipa').scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'nearest' }); }
    else if (d.cp === 'ia') { if (await guarda('corpo:ia', { type: 'corpo', v: 2, em: new Date().toISOString() })) { D.ia = true; pintaBaixo(); } }
    else if (d.cp === 'repete') { const u = [...(D.conversas[V.esp] || [])].reverse().find((m) => m.r === 'u'); if (u) pergunta(V.esp, u.t, true); }
    else if (d.cp === 'limpa') { const id = V.esp; await comAnular('Conversa apagada', () => db.del('saude', 'corpo:conversa:' + id), { depois: () => atualiza() }); D.conversas[id] = []; pintaBaixo(); }
    else if (d.cp === 'copia') { const t = perguntas(zonaTexto()).map((q, i) => `${i + 1}. ${q}`).join('\n'); try { await navigator.clipboard.writeText(t); toast('Perguntas copiadas.'); } catch (er) { toast('Não consegui copiar.'); } }
  });

  async function acerta(x) {
    if (!await guarda('corpo:acertos', { ...D.acertos, ...x, type: 'corpo' })) return false; vibra('leve'); await atualiza();
    if (V.zona && !opDe(V.zona) && !noSitio(V.zona).length) fecha(); else if (V.zona) { mostraFicha(V.zona); cena?.foca(V.zona, cenaZona(V.zona)).catch(() => {}); } return true;
  }
  async function atualiza() {
    let n; try { n = await leCorpo(); } catch (e) { if (e.trancado) return; throw e; } if (fim) return; D = comLidas(n);
    if (V.zona && !ficha.hidden) { ficha.innerHTML = textoFicha(V.zona); } pintaBaixo(); pontos(); leTudo();
  }
  async function arranca() {
    botoes(); await atualiza(); if (fim || !D) return;
    const p = pedido ? lePedido(pedido, NOME) : null; pedido = '';
    if (p) { const lim = () => p.limites && editaLimites({ ...p.limites, ...(D.limites || {}) }); const ja = p.op && D.ops.find((o) => o.zona === p.op.zona); if (p.op) editaOp(ja || p.op, ja?.k || '', lim); else lim(); }
    try {
      const { criaCorpo } = await import('./corpo-cena.js'); if (fim) return;
      const c = await criaCorpo($('.cp-cena'), { calmo, aoTocar: (z) => { if (!V.zona || z !== V.zona) abre(z); } }); if (fim) return c.fim();
      cena = c; $('.cp-cena').addEventListener('cp-perdeu', semDesenho); palco.classList.add('pronto'); pontos(); mostraFicha(V.zona); if (palco.classList.contains('cheio')) cena.livre(true);
      if (V.camada !== 'pele') cena.modo(V.camada).catch(() => {}); if (V.zona) abre(V.zona, { calado: true });
    } catch (e) { console.warn('Corpo em 3D:', e.message); if (!fim) semDesenho(); }
  }
  function semDesenho() { palco.classList.add('sem'); $('.cp-carrega').innerHTML = `<span>Não consegui mostrar o corpo em 3D. Escolhe a zona aqui.</span><div class="gd-esc">${ZONAS.map(([k, n]) => `<button class="chip" data-cp="abre" data-z="${k}">${n}</button>`).join('')}</div>`; }
  arranca();
  return { atualiza, get cena() { return cena; }, fim() { if (fim) return; fim = true; cala(); document.removeEventListener('fullscreenchange', saiu); document.removeEventListener('keydown', tecla); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); cena?.fim(); cena = null; if (dlg.open) dlg.close(); dlg.remove(); raiz.remove(); } };
}
