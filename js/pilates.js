import { comAnular } from './anular.js';
import { db } from './db.js';
import { isUnlocked, showLock as lockScreen, lockNow, LOCK_SVG } from './lock.js';
import { grafico } from './grafico.js';
import { pushOn, schedulePush } from './push.js';
import { soma } from './gold-regras.js';
import { EX, FASES, CUIDADOS, ALARMES, AGRAVA, OBJ, FONTES } from './pilates-dados.js';
import { MOV } from './pilates-mov.js';
import { acharNoExame, fazPlano, fazAula, fora, modoHoje, proximo, semana, proximoDia, diaSem, entre, normaCadeira, retrato, repsDe, ciclo, DIAS, MINUTOS } from './pilates-regras.js';
import { vibra } from './toque.js';

// Pilates Clínico: um treinador virtual que lê os exames da Saúde, faz perguntas, monta o plano, dá a aula e acompanha.
// Não é fisioterapeuta nem médico, e a app diz isso. Os registos ficam na loja da Saúde (chaves «pilates:…»): cifrados e
// atrás do mesmo código. Os exames leem-se só aqui, no aparelho: nada sai para fora.
const VERSAO_LEITURA = 1;
const p2 = (n) => String(n).padStart(2, '0'), hojeK = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], dia = (k) => (k ? `${Number(k.slice(8))} ${MES[Number(k.slice(5, 7)) - 1]}${k.slice(0, 4) === hojeK().slice(0, 4) ? '' : ' ' + k.slice(0, 4)}` : 'sem data');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), lista = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1));
const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;
const PLAY = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z"></path></svg>';
const fonte = (...ids) => `<p class="gd-f">Fonte: ${ids.map((i) => `<a href="${FONTES[i][1]}" target="_blank" rel="noopener">${esc(FONTES[i][0])}</a>`).join(' · ')}</p>`;
const foto = (id) => `<img src="img/pilates/ex-${id}.webp" alt="" loading="lazy" decoding="async" width="480" height="384">`;
const minutos = (aula) => Math.max(1, Math.round(aula.reduce((s, a) => s + a.seg, 0) / 60));
const quantas = (a) => { const m = MOV[a.id], e = EX[a.id]; if (e.papel === 'along') return `${Math.round(m.passos.at(-1).h + m.passos.at(-1).d)} segundos${m.lados ? ' de cada lado' : ''}`; return `${a.series > 1 ? a.series + ' séries de ' : ''}${a.reps} ${a.reps === 1 ? 'vez' : 'vezes'}${m.lados ? ' de cada lado' : ''}`; };
const ligar = (n) => `<a class="btn small" href="tel:${n === 112 ? '112' : '808242424'}">Ligar ${n === 112 ? '112' : '808 24 24 24'}</a>`;
const DORES = Array.from({ length: 11 }, (_, i) => i), nomeDor = (n) => (n === 0 ? 'Sem dor' : n <= 3 ? 'Leve' : n <= 6 ? 'Média' : 'Forte');
const TIPOS_FORA = ['Receita', 'Vacina'];

// Vídeos reais, só onde o movimento é mesmo este. [nome em img/real, o que muda em relação ao que se pede]
const REAIS = { ponte: ['pil-ponte', 'O mesmo movimento, feito por uma pessoa. Faz ao teu ritmo.'], gato: ['pil-gato', 'O mesmo movimento, feito por uma pessoa. A tua curva pode ser bem mais pequena.'], ave: ['pil-ave', 'Aqui sobe só a perna. Tu esticas também o braço do outro lado.'], respirar: ['pil-respirar', 'Repara na calma: o peito mexe, os ombros não.'], agachamento: ['pilates', 'Ele desce muito. Tu desces só um palmo.'] };

// ---------- as perguntas ----------
const ONDE = [['pescoco', 'Pescoço'], ['dorsal', 'Meio das costas'], ['lombar', 'Fundo das costas'], ['ombro', 'Ombro'], ['anca', 'Anca'], ['joelho', 'Joelho'], ['pe', 'Pé ou calcanhar'], ['mao', 'Mão ou punho'], ['nada', 'Não me dói nada']];
const QS = [
  { id: 'alarme', t: 'Tens agora algum destes sinais?', s: 'É a primeira coisa que um bom treinador pergunta.', varios: true, op: [...ALARMES.map(([k, n]) => [k, n]), ['nada', 'Nenhum destes']], so: 'nada', precisa: true },
  { id: 'zonas', t: 'Onde te dói, mesmo que seja pouco?', s: 'Podes escolher mais do que um sítio.', varios: true, op: ONDE, so: 'nada', precisa: true },
  { id: 'dor', t: 'Quanto te dói hoje?', s: '0 é sem dor. 10 é a pior dor que imaginas.', escala: true, precisa: true, se: (r) => !(r.zonas || []).includes('nada') },
  { id: 'agrava', t: 'O que te piora a dor?', s: 'O treinador evita estes movimentos.', varios: true, op: [...AGRAVA, ['nada', 'Nada em especial']], so: 'nada', se: (r) => !(r.zonas || []).includes('nada') },
  { id: 'operado', t: 'Já foste operado à coluna, a uma anca, a um joelho ou à barriga?', s: 'Conta a operação mais recente.', op: [['nao', 'Nunca'], ['s6', 'Há menos de 6 semanas'], ['s12', 'Entre 6 e 12 semanas'], ['m12', 'Entre 3 meses e 1 ano'], ['a1', 'Há mais de 1 ano']], precisa: true },
  { id: 'onde', t: 'Onde foi a operação?', s: 'Podes escolher mais do que uma.', varios: true, op: [['pescoco', 'Pescoço'], ['lombar', 'Fundo das costas'], ['anca', 'Anca'], ['joelho', 'Joelho'], ['barriga', 'Barriga'], ['outra', 'Outra']], precisa: true, se: (r) => r.operado && r.operado !== 'nao' },
  { id: 'tem', t: 'Algum médico já te falou nisto?', s: 'O que já li nos teus exames vem marcado. Corrige à vontade.', varios: true, cuidados: true, op: Object.entries(CUIDADOS).filter(([k]) => k !== 'medula').map(([k, v]) => [k, v.nome]).concat([['nada', 'Nada disto']]), so: 'nada' },
  { id: 'medico', t: 'O teu médico disse que podes fazer exercício?', s: 'Se foste operado, conta o que disse quem te operou.', op: [['sim', 'Sim, posso'], ['alguns', 'Só alguns exercícios'], ['nsei', 'Ainda não perguntei'], ['dif', 'Dois médicos dizem coisas diferentes'], ['nao', 'Disse para não fazer']], precisa: true },
  { id: 'chao', t: 'Consegues deitar-te no chão e levantar-te?', s: 'Há aulas completas só com uma cadeira.', op: [['sim', 'Sim, sem problema'], ['apoio', 'Sim, com apoio'], ['nao', 'Não, prefiro a cadeira']], precisa: true },
  { id: 'ajoelha', t: 'Podes estar de joelhos e apoiar as mãos no chão?', s: 'Alguns exercícios fazem-se de gatas.', op: [['sim', 'Sim'], ['joelhos', 'Os joelhos não deixam'], ['maos', 'As mãos ou os punhos não deixam'], ['nenhum', 'Nenhum dos dois']], precisa: true, se: (r) => r.chao !== 'nao' },
  { id: 'exp', t: 'Já fizeste Pilates?', s: 'Só para acertar o ponto de partida.', op: [['nunca', 'Nunca'], ['pouco', 'Algumas aulas'], ['regular', 'Faço ou fiz com regularidade']], precisa: true },
  { id: 'obj', t: 'O que queres ganhar com isto?', s: 'Escolhe o que te importa mais.', varios: true, op: OBJ, precisa: true },
  { id: 'pode', t: 'Em que dias tens tempo?', s: 'Eu escolho os melhores de entre estes, com descanso pelo meio.', varios: true, num: true, op: DIAS.map((d, i) => [i, cap(d)]), precisa: true },
  { id: 'hora', t: 'A que horas te dá mais jeito?', s: 'Uma hora certa ajuda a não falhar.', op: [['08:00', 'De manhã cedo'], ['11:00', 'A meio da manhã'], ['15:00', 'De tarde'], ['18:30', 'Ao fim da tarde'], ['21:00', 'À noite']], precisa: true },
];

const inicio = () => ({ tab: 'hoje', ex: '', q: -1, resp: null, ci: { dor: null, energia: 2 }, lendo: null, fim: null, fase: 0, teste: '' });
let st = inicio();

export function renderPilates(main) {
  let disposed = false, cena = null, cenaId = '', S = null, relogio = 0; const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  const teardown = () => { offs.splice(0).forEach((f) => f()); fechaCena(); clearInterval(relogio); };
  const showLock = () => { st = inicio(); return lockScreen(main, on, () => disposed, 'Pilates', () => { teardown(); showApp(); }); };
  function fechaCena() { cena?.destroi(); cena = null; cenaId = ''; }

  function showApp() {
    main.innerHTML = `<div class="gd pl"><div class="page-head"><div><div class="eyebrow">O teu treinador de Pilates Clínico</div><h1 class="title">Pilates</h1><div class="subtitle">Um plano feito para o teu corpo, com calma e sem dor.</div></div>
      <div class="sd-head-actions"><div class="seg" role="tablist" aria-label="Partes do Pilates" hidden>${[['hoje', 'Hoje'], ['plano', 'Plano'], ['exercicios', 'Exercícios'], ['evolucao', 'Evolução'], ['corpo', 'O meu corpo']].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</div>
      <button class="icon-btn" id="pl-lock" aria-label="Trancar o Pilates">${LOCK_SVG}</button></div></div><div id="gd-body" class="pl-body"></div></div><div class="toast" id="pl-toast" role="status" aria-live="polite"></div>`;
    const $ = (s) => main.querySelector(s), body = $('#gd-body');
    const toast = (m) => { const t = $('#pl-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };
    const guarda = async (k, v) => { try { await db.set('saude', 'pilates:' + k, { ...v, type: 'pilates' }); return true; } catch (e) { toast(e.trancado ? 'Está trancado. Abre outra vez com o código.' : 'Não consegui guardar. O aparelho pode estar sem espaço.'); return false; } };
    const guardaPerfil = async (x) => { const n = { ...S.perfil, ...x }; if (!await guarda('perfil', n)) return false; S.perfil = n; monta(); await avisos(); return true; };

    async function load() {
      let rows, nome = ''; try { nome = (await db.get('settings', 'nome')) || ''; rows = await db.all('saude'); } catch (e) { if (e.trancado) return; throw e; } if (disposed) return;
      const m = new Map(rows), de = (p) => rows.filter(([k]) => String(k).startsWith(p)).map(([k, v]) => [String(k).slice(p.length), v]);
      S = { nome, corpo: { limites: m.get('corpo:limites') || null, ops: de('corpo:op:').map((x) => x[1]) }, perfil: m.get('pilates:perfil') || null, sessoes: de('pilates:sessao:').map(([id, v]) => ({ ...v, id })).sort((a, b) => a.id.localeCompare(b.id)), lidos: Object.fromEntries(de('pilates:exame:')), testes: de('pilates:teste:').map(([date, v]) => ({ ...v, date })).sort((a, b) => a.date.localeCompare(b.date)), gold: m.get('gold:perfil') || null,
        docs: rows.map((r) => r[1]).filter((v) => v?.type === 'doc').sort((a, b) => (b.date || '').localeCompare(a.date || '')) };
      monta(); paint(); leTudo();
    }
    const exames = () => S.docs.filter((d) => S.lidos[d.id]?.achados?.length).map((d) => ({ doc: d.id, titulo: d.title || d.kind, data: d.date, achados: S.lidos[d.id].achados }));
    const monta = () => { S.plano = S.perfil ? fazPlano(S.perfil, exames(), S.corpo) : null; };
    const aulaDe = (modo = 'normal', n = S.sessoes.length) => fazAula(S.perfil, S.plano, { n, modo, hoje: hojeK() });

    // ---------- ler os exames ----------
    const marca = (d) => [VERSAO_LEITURA, d.title, d.date, d.kind, d.notes, ...(d.files || []).map((f) => f.name + f.size)].join('|');
    const conta = (d) => !TIPOS_FORA.includes(d.kind) && ((d.files || []).length || (d.notes || '').trim().length > 10);
    const porLer = () => S.docs.filter((d) => conta(d) && S.lidos[d.id]?.marca !== marca(d));
    async function leTudo() {
      if (st.lendo || disposed) return; const xs = porLer(); if (!xs.length) return; st.lendo = { n: 0, de: xs.length, nome: '' }; const antes = S.plano?.ids.join(); pintaLeitura();
      for (const d of xs) {
        if (disposed) break; st.lendo.n++; st.lendo.nome = d.title || d.kind; pintaLeitura(); let v = { marca: marca(d), lidoEm: hojeK(), achados: [] };
        try {
          const cheio = await db.get('saude', d.id); if (!cheio) continue; let texto = (cheio.notes || '') + '\n';
          if ((cheio.files || []).length) { try { const { lerFicheiros } = await import('./gold-leitura.js'); const r = await lerFicheiros(cheio.files, (p) => { st.lendo && (st.lendo.passo = p); pintaLeitura(); }); texto += r.texto; v.fraca = r.ocr && r.pior < 65; v.cortado = r.cortado || r.falta; } catch (e) { if (!e.vazio && !navigator.onLine) continue; v.erro = true; } }
          v.achados = acharNoExame(texto, d.title || '');
        } catch (e) { if (e.trancado) break; v.erro = true; }
        if (disposed) break; if (!await guarda('exame:' + d.id, v)) break; S.lidos[d.id] = v;
      }
      st.lendo = null; if (disposed) return; monta(); if (S.perfil && antes !== S.plano.ids.join()) toast('Li os teus exames e acertei o plano.'); if (st.q < 0 && !document.querySelector('.pl-ov')) paint(); else pintaLeitura();
    }
    function pintaLeitura() { const e = $('#pl-lendo'); if (!e) return; const l = st.lendo; e.hidden = !l; if (l) e.innerHTML = `<div class="pl-lx"><i></i></div><div><b>A ler os teus exames, ${l.n} de ${l.de}</b><p>${esc(l.nome)}${l.passo ? '. ' + esc(l.passo) : ''}. Fica tudo neste aparelho.</p></div>`; }
    const leitura = () => '<section class="card pl-lendo" id="pl-lendo" role="status" hidden></section>';

    // ---------- o treinador em 3D dentro da página ----------
    async function mostraCena(id, el, opc = {}) {
      fechaCena(); if (!el) return; cenaId = id; const caixa = el; caixa.innerHTML = `<canvas aria-label="O treinador a mostrar: ${esc(EX[id].nome)}. Roda com o dedo." role="img"></canvas>`;
      try { const { criaCena } = await import('./pilates-cena.js'); if (disposed || cenaId !== id || !caixa.isConnected) return; const c = await criaCena(caixa.querySelector('canvas'), { escuro: opc.escuro ?? /escuro|dark|noturno|brasa/.test(document.documentElement.dataset.theme || ''), alta: (navigator.deviceMemory || 8) >= 4 }); if (disposed || cenaId !== id || !caixa.isConnected) { c.destroi(); return; } cena = c; c.exercicio({ mov: MOV[id], musc: {} }, { suave: false }); caixa.classList.add('ve'); c.aoPasso(opc.passo || (() => {})); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) c.anda(true); }
      catch (e) { if (cenaId === id) { caixa.innerHTML = foto(id); caixa.classList.add('ve'); } }
    }

    // ---------- conhecer ----------
    const visiveis = (r) => QS.filter((q) => !q.se || q.se(r));
    function comeco() {
      const n = S.docs.filter(conta).length;
      return `${leitura()}<section class="card pl-ola"><div class="pl-cena" id="pl-cena"></div><div class="pl-ola-t"><h2>Olá${S.nome ? ', ' + esc(S.nome.split(' ')[0]) : ''}. Sou o teu treinador virtual.</h2><p>Vou conhecer o teu corpo antes de te pedir seja o que for. ${n ? `Já estou a ler ${n === 1 ? 'o exame que tens' : `os ${n} exames que tens`} na Saúde.` : 'Ainda não há exames na Saúde. Quando os juntares, leio-os e acerto o plano.'}</p>
        <ol class="pl-passos"><li><b>Leio os exames</b><span>À procura do que muda o teu treino.</span></li><li><b>Faço-te perguntas</b><span>Leva dois minutos.</span></li><li><b>Dou-te o plano</b><span>Dias, duração e exercícios, explicados um a um.</span></li><li><b>Acompanho-te</b><span>Conforme respondes, o plano muda.</span></li></ol>
        <div class="gd-lin"><button class="btn" data-a="perguntas">Começar as perguntas</button></div><p class="hint">Não sou médico nem fisioterapeuta. Sigo regras prudentes, tiradas de fontes de saúde. Quem decide sobre a tua saúde és tu, com os teus médicos.</p></div></section>`;
    }
    function abrePerguntas() {
      const p = S.perfil || {}, g = S.gold || {}; const dos = [...new Set(exames().flatMap((e) => e.achados.map((a) => a.id)))].filter((i) => i !== 'medula');
      const z = { 'Pescoço (cervical)': 'pescoco', 'Fundo das costas (lombar)': 'lombar', Ombro: 'ombro', Joelho: 'joelho', Anca: 'anca', 'Pé ou calcanhar': 'pe', 'Mão ou punho': 'mao' };
      st.resp = S.perfil ? { ...p, alarme: undefined, tem: [...new Set([...(p.tem || []), ...dos.filter((i) => !(p.naoTem || []).includes(i))])], ajoelha: p.ajoelhaR, pode: p.pode } : { zonas: (g.zonas || []).map((x) => z[x]).filter(Boolean), tem: dos, pode: [0, 1, 2, 3, 4, 5, 6] }; st.q = 0; fechaCena(); paint(); topoQ();
    }
    // No telemóvel, a pergunta fica logo à vista, sem o topo da página pelo meio.
    const topoQ = () => { const c = body.querySelector('.pl-q'); scrollTo({ top: c && innerWidth < 860 ? c.getBoundingClientRect().top + scrollY - 84 : 0, behavior: 'instant' }); };
    function pergunta() {
      const r = st.resp, xs = visiveis(r), q = xs[st.q], v = r[q.id], tem = (k) => (q.varios ? (v || []).includes(k) : v === k), li = new Set(exames().flatMap((e) => e.achados.map((a) => a.id))), n = q.varios ? (v || []).length : v != null;
      return `${leitura()}<section class="card pl-q"><div class="pl-qb" role="progressbar" aria-valuemin="1" aria-valuemax="${xs.length}" aria-valuenow="${st.q + 1}" aria-label="Pergunta ${st.q + 1} de ${xs.length}"><i style="transform:scaleX(${(st.q + 1) / xs.length})"></i></div>
        <header><p class="pl-qn">${st.q + 1} de ${xs.length}</p><h2 tabindex="-1">${q.t}</h2><p>${q.s}</p></header>
        ${q.escala ? `<div class="pl-esc" role="group" aria-label="Dor de 0 a 10">${DORES.map((d) => `<button type="button" class="d${d <= 3 ? 1 : d <= 6 ? 2 : 3}${v === d ? ' on' : ''}" aria-pressed="${v === d}" data-r="${d}">${d}</button>`).join('')}</div><p class="pl-escn">${v == null ? '&nbsp;' : nomeDor(v)}</p>`
          : `<div class="pl-ops${q.op.length > 8 ? ' duas' : ''}" role="group">${q.op.map(([k, t]) => `<button type="button" class="pl-op1${tem(k) ? ' on' : ''}" aria-pressed="${tem(k)}" data-r="${k}"><span>${esc(t)}${q.cuidados && li.has(k) ? '<small>Está nos teus exames</small>' : ''}</span><i>${svg('M5 12.5l4.5 4.5L19 7.5')}</i></button>`).join('')}</div>`}
        <div class="gd-lin pl-qf"><button class="btn ghost" data-a="qante">${st.q ? 'Anterior' : 'Fechar'}</button><button class="btn" data-a="qprox"${q.precisa && !n ? ' disabled' : ''}>${st.q === xs.length - 1 ? 'Fazer o meu plano' : 'Seguinte'}</button></div></section>`;
    }
    function responde(k) {
      const r = st.resp, q = visiveis(r)[st.q]; let v = q.escala || q.num ? Number(k) : k; vibra('leve');
      if (q.varios) { let l = [...(r[q.id] || [])]; l = l.includes(v) ? l.filter((x) => x !== v) : v === q.so ? [v] : [...l.filter((x) => x !== q.so), v]; r[q.id] = l; } else r[q.id] = v;
      const y = scrollY; paint(); scrollTo({ top: y }); body.querySelector(`[data-r="${CSS.escape(String(k))}"]`)?.focus({ preventScroll: true }); if (!q.varios && !q.escala) { const at = st.q; setTimeout(() => { if (!disposed && st.q === at && r[q.id] === v) adianta(); }, 340); }
    }
    async function adianta() {
      const xs = visiveis(st.resp), q = xs[st.q], v = st.resp[q.id]; if (q.precisa && (q.varios ? !(v || []).length : v == null)) return;
      if (q.id === 'alarme' && !v.includes('nada')) { st.q = -2; paint(); topoQ(); return; }
      if (st.q < xs.length - 1) { st.q++; paint(); topoQ(); body.querySelector('.pl-q h2')?.focus({ preventScroll: true }); return; }
      const r = st.resp, dos = new Set(exames().flatMap((e) => e.achados.map((a) => a.id))), tem = (r.tem || []).filter((x) => x !== 'nada'); const aj = r.chao === 'nao' ? 'nenhum' : r.ajoelha;
      const nada = (r.zonas || []).includes('nada'); const n = { ...S.perfil, ...r, ajoelhaR: r.ajoelha, ajoelha: ['joelhos', 'nenhum'].includes(aj) ? 'nao' : 'sim', maos: ['maos', 'nenhum'].includes(aj) ? 'nao' : 'sim', dor: nada ? 0 : r.dor ?? 0, zonas: (r.zonas || []).filter((x) => x !== 'nada'), agrava: nada ? [] : (r.agrava || []).filter((x) => x !== 'nada'),
        tem: [...new Set([...tem, ...(r.operado !== 'nao' ? (r.onde || []).map((o) => ({ anca: 'anca', joelho: 'joelho', barriga: 'barriga' }[o])).filter(Boolean) : []), ...(r.zonas || []).map((o) => ({ ombro: 'ombro', joelho: 'joelho', anca: 'anca', pe: 'pe', mao: 'punho' }[o])).filter(Boolean)])], naoTem: [...dos].filter((i) => i !== 'medula' && !tem.includes(i)), respondido: hojeK(), vezes: S.perfil?.vezes || 3 };
      delete n.alarme; delete n.type; if (!S.perfil) n.criado = hojeK(); S.perfil = n; monta(); n.nivel = S.plano.nivel; if (!n.nivelEm) n.nivelEm = hojeK();
      st.q = -1; st.resp = null; if (!await guardaPerfil(n)) return; st.tab = 'plano'; st.novo = true; paint(); scrollTo({ top: 0 }); vibra('feito');
    }
    function paraJa() {
      const xs = ALARMES.filter(([k]) => (st.resp?.alarme || []).includes(k)), n = xs.some((x) => x[2] === 112) ? 112 : 808;
      return `<section class="card pl-q pl-alerta" role="alert"><header><h2>Hoje não treinamos. Isto tem de ser visto.</h2><p>${n === 112 ? 'Liga 112 ou vai já às urgências. Diz exatamente o que sentes e as operações que já fizeste.' : 'Liga SNS 24. Um enfermeiro diz-te o que fazer e se deves ir às urgências.'}</p></header><ul>${xs.map((x) => `<li>${x[1]}</li>`).join('')}</ul>
        <div class="gd-lin">${ligar(n)}${n === 112 ? ligar(808) : ''}<button class="btn ghost" data-a="qante">Enganei-me, voltar</button></div>${fonte('cauda')}</section>`;
    }

    // ---------- hoje ----------
    // O que levar à consulta: cada exercício em poucas palavras, para quem operou dizer quais pode fazer. As respostas marcam-se aqui.
    const ONDE_E = { chao: 'Deitado de costas', lado: 'Deitado de lado', barriga: 'De barriga para baixo', gatas: 'De gatas', cadeira: 'Sentado numa cadeira', pe: 'De pé' };
    const daLista = () => Object.keys(EX).filter((id) => EX[id].nivel <= 2 && EX[id].papel !== 'ar' && !['dobrar', 'esticar', 'rodar', 'pescoco', 'esforco', 'ombros'].some((m) => (EX[id].pede || []).includes(m)));
    const PERGUNTAS = ['Posso fazer Pilates Clínico em casa, sem pesos e sem mexer o pescoço?', 'Que movimentos nunca devo fazer?', 'Qual é o peso máximo que posso levantar? É para sempre ou só por uns tempos?', 'Posso levantar os braços acima da cabeça? E apoiar o corpo nas mãos?', 'Preciso de um exame novo antes de começar?', 'Que sinais me devem fazer parar?'];
    function paraMedico() {
      const p = S.perfil; if (p.medico === 'sim' && !S.corpo.limites) return ''; const a = p.autorizados || [];
      return `<details class="card sd-panel pl-dia pl-med"${S.plano.teto === 0 || p.medico === 'alguns' ? ' open' : ''}><summary><h2 class="card-title">A lista para levares ao teu médico</h2><span>${a.length ? `${a.length} ${a.length === 1 ? 'autorizado' : 'autorizados'}` : ''}</span></summary><div class="pl-ml"><p>São os exercícios mais suaves que tenho, todos sem pesos. Mostra-lha e marca só os que ele autorizar: o plano fica feito com esses.</p>
        <h3>Perguntas para lhe fazeres</h3><ol class="pl-como">${PERGUNTAS.map((x) => `<li>${x}</li>`).join('')}</ol><h3>Exercícios</h3><ul class="pl-aut">${daLista().map((id) => { const v = a.includes(id); return `<li><button class="pl-av" data-ex="${id}" aria-label="Ver ${EX[id].nome}">${foto(id)}</button><div><b>${EX[id].nome}</b><span>${ONDE_E[EX[id].onde]}. ${EX[id].porque}</span></div><button class="chip${v ? ' on' : ''}" aria-pressed="${v}" data-aut="${id}">${v ? 'Autorizou' : 'Marcar'}</button></li>`; }).join('')}</ul>
        <div class="gd-lin"><button class="btn" data-a="levar">${navigator.share ? 'Partilhar a lista' : 'Copiar a lista'}</button></div></div></details>`;
    }
    async function levar() {
      const t = 'Perguntas para o médico sobre Pilates Clínico\n\n' + PERGUNTAS.map((x, i) => `${i + 1}. ${x}`).join('\n') + '\n\nExercícios que gostava de fazer, sem pesos. Quais autoriza?\n\n' + daLista().map((id) => `[  ] ${EX[id].nome}. ${ONDE_E[EX[id].onde]}. ${MOV[id].passos.map((k) => k.t).filter(Boolean).join(' ')}`).join('\n\n');
      try { if (navigator.share) await navigator.share({ title: 'Perguntas para o médico', text: t }); else { await navigator.clipboard.writeText(t); toast('Lista copiada.'); } } catch (e) { if (e.name !== 'AbortError') toast('Não consegui. Tenta outra vez.'); }
    }
    const cartaz = (id) => `<div class="pl-cena" id="pl-cena" data-ex="${id}">${foto(id)}</div>`;
    const fila = (aula) => `<ol class="pl-fila">${aula.map((a) => `<li><button data-ex="${a.id}">${foto(a.id)}<span><b>${EX[a.id].nome}</b><small>${quantas(a)}</small></span></button></li>`).join('')}</ol>`;
    function faixa() {
      const w = semana(S.plano, S.sessoes, hojeK()); return `<div class="pl-sem" role="list" aria-label="A minha semana">${w.dias.map((d) => `<div role="listitem" class="${d.feito ? 'feito' : d.previsto ? 'previsto' : ''}${d.date === hojeK() ? ' hoje' : ''}"><span>${cap(DIAS[d.i]).slice(0, 3)}</span><i>${d.feito ? svg('M5 12.5l4.5 4.5L19 7.5') : ''}</i><small class="sr-only">${d.feito ? 'aula feita' : d.previsto ? 'dia de aula' : 'descanso'}</small></div>`).join('')}</div>`;
    }
    function hoje() {
      const k = hojeK(), p = S.perfil, pl = S.plano, previsto = pl.dias.includes(diaSem(k)), feita = S.sessoes.filter((s) => s.date === k).at(-1), ult = S.sessoes.at(-1), ci = st.ci, mh = ci.dor == null ? null : modoHoje(ci), modo = mh?.modo || 'normal', aula = aulaDe(modo), px = proximoDia(pl, S.sessoes, k), pr = proximo(p, pl, S.sessoes, k), w = semana(pl, S.sessoes, k);
      if (st.fim) return resumo();
      if (pl.teto === 0) return `${leitura()}<section class="card pl-q"><header><h2>Por agora, só respirar.</h2><p>${esc(pl.razao)} Respirar com calma continua a ser teu, desde que não te doa.</p></header><div class="gd-lin"><button class="btn" data-a="aula" data-modo="respirar">${PLAY}Respirar com o treinador</button><button class="btn ghost" data-a="alarme">Tenho um sintoma estranho</button></div></section>${paraMedico()}`;
      const mostra = aula.find((a) => EX[a.id].papel !== 'ar')?.id || aula[0]?.id; const titulo = feita ? 'Aula de hoje feita. Muito bem.' : previsto ? 'Hoje é dia de aula.' : 'Hoje descansas.';
      return `${leitura()}<section class="card pl-heroi">${cartaz(mostra)}<div class="pl-ht"><p class="pl-fs">Fase ${pl.nivel} · ${FASES[pl.nivel - 1].nome}</p><h2>${titulo}</h2>
          <p>${feita ? `Fizeste ${Math.max(1, Math.round((feita.seg || 0) / 60))} minutos. ${px ? `A próxima é ${px === soma(k, 1) ? 'amanhã' : DIAS[diaSem(px)]}.` : ''}` : previsto ? `${minutos(aula)} minutos, ${aula.length} exercícios. Eu mostro, conto e digo quando respirar.` : `O corpo fica mais forte no descanso. ${px ? `A próxima aula é ${px === soma(k, 1) ? 'amanhã' : DIAS[diaSem(px)]}${p.hora ? `, às ${p.hora}` : ''}.` : ''}`}</p>
          ${faixa()}<p class="pl-seg">${w.feitas} de ${pl.vezes} aulas esta semana${w.seguidas > 1 ? ` · ${w.seguidas} semanas seguidas` : ''}</p></div></section>
        ${ult && ult.date < k && !ult.depois && entre(ult.date, k) <= 4 ? `<section class="card sd-panel"><h2 class="card-title">Como ficaste no dia a seguir à última aula?</h2><div class="gd-esc">${[['melhor', 'Melhor'], ['igual', 'Igual'], ['pior', 'Pior']].map(([v, t]) => `<button class="chip" data-depois="${v}" data-id="${esc(ult.id)}">${t}</button>`).join('')}</div></section>` : ''}
        ${S.corpo.limites && !S.corpo.limites.autorizado && p.medico === 'sim' ? '<section class="card gd-aviso cuida"><b>Os limites de quem te operou continuam a valer.</b><p>Estão guardados na Saúde. Quando ele os mudar, atualiza-os lá.</p></section>' : ''}
        ${pr ? `<section class="card sd-panel pl-prop"><h2 class="card-title">${{ subir: 'Estás pronto para subir', mais: 'Vamos a mais um bocadinho?', recuar: 'Vamos com mais calma', menos: 'Vamos com mais calma', medico: 'Falta só uma coisa' }[pr.faz]}</h2><p>${pr.txt}</p><div class="gd-lin">${pr.faz === 'medico' ? '<button class="btn" data-a="simmedico">O médico disse que sim</button>' : `<button class="btn" data-a="aceita">${pr.faz === 'subir' ? `Passar à fase ${pr.nivel}` : pr.faz === 'recuar' ? `Voltar à fase ${pr.nivel}` : pr.faz === 'mais' ? 'Juntar uma' : 'Fazer menos'}</button><button class="btn ghost" data-a="mantem">Fico como estou</button>`}</div></section>` : ''}
        <section class="card sd-panel pl-ci"><h2 class="card-title">${feita ? 'Queres fazer outra vez?' : 'Antes de começar'}</h2><h3>Quanto te dói agora?</h3>${escala('dor', ci.dor)}
          <h3>Como está a energia?</h3><div class="gd-esc" role="group">${[[1, 'Pouca'], [2, 'Normal'], [3, 'Boa']].map(([n, t]) => `<button class="chip${ci.energia === n ? ' on' : ''}" aria-pressed="${ci.energia === n}" data-energia="${n}">${t}</button>`).join('')}</div>
          ${mh ? `<div class="pl-luz ${mh.cor}" role="status"><i></i><p>${mh.txt}</p></div>` : ''}
          <div class="gd-lin"><button class="btn pl-ir" data-a="aula" data-modo="${modo}"${ci.dor == null ? ' disabled' : ''}>${PLAY}${modo === 'respirar' ? 'Respirar' : `Começar, ${minutos(aula)} min`}</button><button class="btn ghost" data-a="alarme">Tenho um sintoma estranho</button></div>${ci.dor == null ? '<p class="hint">Diz-me primeiro quanto te dói, para eu acertar a aula.</p>' : ''}</section>
        <section class="card sd-panel"><h2 class="card-title">O que vais fazer</h2>${fila(aula)}</section>`;
    }
    const escala = (campo, v) => `<div class="pl-esc" role="group" aria-label="De 0 a 10">${DORES.map((d) => `<button type="button" class="d${d <= 3 ? 1 : d <= 6 ? 2 : 3}${v === d ? ' on' : ''}" aria-pressed="${v === d}" data-${campo}="${d}">${d}</button>`).join('')}</div>`;

    async function comecaAula(modo) {
      const aula = aulaDe(modo); if (!aula.length) return; fechaCena(); const { abreAula } = await import('./pilates-aula.js'), ini = st.ci.dor; main.dataset.ocupado = '1';
      const r = await abreAula(aula, { titulo: 'Aula de Pilates' }); delete main.dataset.ocupado; if (disposed || !r) return;
      if (r.seg < 45 && !r.feitos.length) { paint(); return; } st.fim = { aula, modo, ini, r, fim: null, esforco: null, doeu: [] }; paint(); scrollTo({ top: 0 });
    }
    function resumo() {
      const f = st.fim, m = Math.max(1, Math.round(f.r.seg / 60)); return `<section class="card pl-q pl-fim"><header><h2 tabindex="-1">${f.r.completa ? 'Aula completa. Orgulho em ti.' : 'O que fizeste conta.'}</h2><p>${m} ${m === 1 ? 'minuto' : 'minutos'}, ${f.r.feitos.length} ${f.r.feitos.length === 1 ? 'exercício' : 'exercícios'}. Diz-me como ficaste, para eu acertar a próxima.</p></header>
        <h3>Quanto te dói agora?</h3>${escala('fdor', f.fim)}<h3>Foi difícil?</h3><div class="gd-esc" role="group">${[[2, 'Muito fácil'], [4, 'Fácil'], [6, 'Na medida'], [8, 'Difícil'], [10, 'Demais']].map(([n, t]) => `<button class="chip${f.esforco === n ? ' on' : ''}" aria-pressed="${f.esforco === n}" data-esforco="${n}">${t}</button>`).join('')}</div>
        <h3>Algum exercício te doeu?</h3><div class="gd-esc" role="group">${f.aula.filter((a) => EX[a.id].papel !== 'ar').map((a) => `<button class="chip${f.doeu.includes(a.id) ? ' on' : ''}" aria-pressed="${f.doeu.includes(a.id)}" data-doeu="${a.id}">${EX[a.id].nome}</button>`).join('')}</div>${f.doeu.length ? '<p class="hint">Tiro-os do plano durante três semanas e ponho outros no lugar.</p>' : ''}
        ${f.fim >= 7 ? '<div class="gd-aviso alerta"><b>Isto é dor a mais.</b><p>Descansa. Se for uma dor nova, ou se tiveres fraqueza, dormência ou dificuldade em urinar, liga 112.</p></div>' : ''}
        <div class="gd-lin"><button class="btn" data-a="guardasessao"${f.fim == null || f.esforco == null ? ' disabled' : ''}>Guardar</button></div></section>`;
    }
    async function guardaSessao() {
      const f = st.fim, d = new Date(), id = hojeK() + 'T' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
      if (!await guarda('sessao:' + id, { date: hojeK(), modo: f.modo, nivel: S.plano.nivel, ini: f.ini, fim: f.fim, esforco: f.esforco, doeu: f.doeu, seg: f.r.seg, completa: f.r.completa, feitos: f.r.feitos })) return;
      if (f.doeu.length) await guardaPerfil({ doeu: { ...(S.perfil.doeu || {}), ...Object.fromEntries(f.doeu.map((x) => [x, hojeK()])) } });
      st.fim = null; st.ci = { dor: null, energia: 2 }; await load(); toast(f.ini != null && f.fim < f.ini ? 'Guardado. Saíste com menos dor do que entraste.' : 'Guardado.'); scrollTo({ top: 0 });
    }

    // ---------- plano ----------
    function plano() {
      const p = S.perfil, pl = S.plano, F = FASES[Math.max(0, pl.nivel - 1)], fo = Object.keys(EX).filter((id) => EX[id].nivel <= Math.max(2, pl.teto)).map((id) => [id, fora(id, pl, p, hojeK())]).filter(([, r]) => r && !/sim do teu médico/.test(r)), por = new Map(); fo.forEach(([id, r]) => por.set(r, [...(por.get(r) || []), EX[id].nome]));
      if (pl.teto === 0) return `<section class="card pl-q"><header><h2>O plano espera pelo teu médico.</h2><p>${esc(pl.razao)}</p></header><div class="gd-lin"><button class="btn ghost" data-tab-ir="corpo">Ver o que li nos exames</button></div></section>${paraMedico()}`;
      const nd = pl.dias.length;
      return `${leitura()}<section class="card pl-plano"><div class="pl-pt">${st.novo ? '<p class="pl-fs">O teu plano está pronto</p>' : `<p class="pl-fs">Fase ${pl.nivel} de 4 · ${F.nome}</p>`}<h2>${nd} ${nd === 1 ? 'aula' : 'aulas'} por semana, ${pl.min} minutos cada.</h2><p>${cap(lista(pl.dias.map((d) => DIAS[d])))}${p.hora ? `, às ${p.hora}` : ''}. ${F.txt}</p></div>
          <dl class="pl-nums"><div><dt>Dias</dt><dd>${nd}</dd></div><div><dt>Minutos</dt><dd>${pl.min}</dd></div><div><dt>Fase</dt><dd>${pl.nivel}</dd></div></dl></section>
        <section class="card sd-panel"><h2 class="card-title">Porque é que é assim</h2><ul class="pl-pq"><li>${pl.razao ? esc(pl.razao) : `Começas na fase ${pl.nivel} porque ${p.exp === 'regular' ? 'já conheces o Pilates' : 'é aí que se constrói uma base segura'}.`}</li><li>Com um dia de descanso entre aulas, o corpo recupera e a dor não acumula.</li>${pl.min <= 15 ? '<li>Aulas curtas no início: vale mais fazer pouco e sempre do que muito e parar.</li>' : ''}${pl.ids.filter((i) => CUIDADOS[i]).slice(0, 5).map((i) => `<li><b>${CUIDADOS[i].nome}.</b> ${CUIDADOS[i].txt}</li>`).join('')}</ul>
          <p class="hint">Nos estudos sobre dor lombar, resultaram melhor programas com 1 a 2 ou mais aulas por semana, com menos de 60 minutos. Não há uma dose certa provada para todos.</p>${fonte(...new Set(['dose', 'revisao', ...pl.ids.map((i) => CUIDADOS[i]?.fonte).filter(Boolean)]))}</section>
        ${pl.dias.map((d, i) => { const n = S.sessoes.length + i, a = aulaDe('normal', n); return `<details class="card sd-panel pl-dia"${i ? '' : ' open'}><summary><h2 class="card-title">${cap(DIAS[d])}</h2><span>${minutos(a)} minutos, ${a.length} exercícios</span></summary>${fila(a)}</details>`; }).join('')}
        ${por.size ? `<section class="card sd-panel"><h2 class="card-title">O que deixei de fora, e porquê</h2><ul class="pl-fora">${[...por].map(([r, xs]) => `<li><b>${esc(r)}</b><span>${esc(lista(xs))}</span></li>`).join('')}</ul></section>` : ''}
        <section class="card sd-panel"><h2 class="card-title">Acertar o plano</h2><h3>Aulas por semana</h3><div class="gd-esc" role="group">${[2, 3, 4, 5].map((n) => `<button class="chip${pl.vezes === n ? ' on' : ''}" aria-pressed="${pl.vezes === n}" data-vezes="${n}">${n}</button>`).join('')}</div>
          <h3>Duração</h3><div class="gd-esc" role="group">${[10, 15, 20, 25, 35, 45].map((n) => `<button class="chip${pl.min === n ? ' on' : ''}" aria-pressed="${pl.min === n}" data-min="${n}">${n} min</button>`).join('')}</div>
          <h3>Dias em que posso</h3><div class="gd-esc" role="group">${DIAS.map((n, i) => { const v = (p.pode || []).includes(i); return `<button class="chip${v ? ' on' : ''}" aria-pressed="${v}" data-pode="${i}">${cap(n)}</button>`; }).join('')}</div>
          <label class="gd-c pl-hora"><span>Hora da aula</span><input type="time" id="pl-hora" value="${esc(p.hora || '')}"></label>
          <label class="sd-check gd-av"><input type="checkbox" id="pl-avisa"${p.avisa ? ' checked' : ''}><span>Avisar-me nos dias de aula. O aviso não diz porque treinas.</span></label>${p.avisa && !pushOn() ? '<div class="gd-lin"><span class="hint">Os avisos estão desligados neste aparelho.</span><a class="btn ghost small" href="#/personalizar">Ligar</a></div>' : ''}</section>
        <section class="card sd-panel"><h2 class="card-title">As quatro fases</h2><ol class="pl-fases">${FASES.map((f) => `<li class="${f.n < pl.nivel ? 'passou' : f.n === pl.nivel ? 'aqui' : f.n > pl.teto ? 'fecha' : ''}"><i>${f.n}</i><div><b>${f.nome}</b><span>${f.txt}</span></div></li>`).join('')}</ol><p class="hint">Sobes ao fim de duas semanas e seis aulas com pouca dor. Se piorares, descemos. As duas coisas são treinar bem.</p></section>`;
    }
    // O aviso usa só a hora e os dias, que ficam no nome da chave: assim funciona com a Saúde trancada.
    async function avisos() {
      try { const ks = (await db.chaves('saude')).filter((k) => String(k).startsWith('pilates:aviso:')), p = S.perfil, quer = p?.avisa && S.plano.teto > 0 && S.plano.dias.length ? 'pilates:aviso:' + (p.hora || '18:30').replace(':', '') + '-' + S.plano.dias.join('') : ''; for (const k of ks) if (k !== quer) await db.del('saude', k); if (quer && !ks.includes(quer)) await db.set('saude', quer, { type: 'pilates' }); if (ks.length || quer) schedulePush?.(); } catch (e) { /* sem avisos */ }
    }

    // ---------- exercícios ----------
    function exercicios() {
      if (st.ex) return ficha(st.ex); const pl = S.plano, p = S.perfil;
      return `<div class="gd-esc" role="group" aria-label="Fase">${[[0, 'Todos'], ...FASES.map((f) => [f.n, f.nome])].map(([n, t]) => `<button class="chip${st.fase === n ? ' on' : ''}" data-fase="${n}" aria-pressed="${st.fase === n}">${t}</button>`).join('')}</div>
        ${FASES.filter((f) => !st.fase || f.n === st.fase).map((f) => `<section class="pl-gr"><h2 class="gd-g">${f.nome}</h2><p class="hint">${f.txt}</p><div class="pl-grelha">${Object.entries(EX).filter(([, e]) => e.nivel === f.n).map(([id, e]) => { const r = fora(id, pl, p, hojeK()); return `<button class="card pl-ex${r ? ' nao' : ''}" data-ex="${id}">${foto(id)}<span><b>${e.nome}</b><small>${r ? esc(r) : { chao: 'No chão', lado: 'Deitado de lado', barriga: 'De barriga para baixo', gatas: 'De gatas', cadeira: 'Na cadeira', pe: 'De pé' }[e.onde]}</small></span></button>`; }).join('')}</div></section>`).join('')}`;
    }
    const MUSC = { centro: 'Centro', lado: 'Cintura', costas: 'Costas', gluteos: 'Glúteos', coxa: 'Frente da coxa', posterior: 'Trás da coxa', gemeos: 'Gémeos', ombros: 'Ombros' };
    function ficha(id) {
      const e = EX[id], m = MOV[id], pl = S.plano, r = pl ? fora(id, pl, S.perfil, hojeK()) : '', forca = {}; m.passos.forEach((k) => Object.entries(k.m || {}).forEach(([n, v]) => { forca[n] = Math.max(forca[n] || 0, v); })); const mus = Object.entries(forca).filter(([, v]) => v >= .5).sort((a, b) => b[1] - a[1]).map(([n]) => MUSC[n]); const doeu = !!S.perfil?.doeu?.[id] && entre(S.perfil.doeu[id], hojeK()) < 21;
      const reps = pl ? repsDe(id, pl) : e.reps, passos = m.passos.map((k, i) => [k, i]).filter(([k]) => k.t);
      return `<div><button class="btn ghost small" data-a="lista">Todos os exercícios</button></div><section class="card pl-ficha"><div class="pl-palco"><div class="pl-cena" id="pl-cena" data-ex="${id}">${foto(id)}</div><div class="pl-vistas" role="group" aria-label="Ângulo">${[['tres', 'De esguelha'], ['lado', 'De lado'], ['frente', 'De frente'], ['cima', 'De cima']].map(([k, n]) => `<button data-vista="${k}">${n}</button>`).join('')}<button data-a="devagar" aria-pressed="false">Devagar</button><button data-a="musculos" aria-pressed="true">Músculos</button></div></div>
        <div class="pl-ft"><h2 tabindex="-1">${e.nome}</h2><p class="pl-porque">${e.porque}</p>${r ? `<div class="gd-aviso cuida"><b>Não está no teu plano.</b><p>${esc(r)}.</p></div>` : ''}<p class="pl-dose"><b>${quantas({ id, reps, series: 1 })}</b>${mus.length ? `<span>Trabalha: ${lista(mus.map((x) => x.toLowerCase()))}</span>` : ''}</p>
          ${REAIS[id] ? `<figure class="pl-real"><video src="img/real/${REAIS[id][0]}.mp4" poster="img/real/${REAIS[id][0]}.webp" muted loop playsinline preload="none" width="1280" height="720" tabindex="-1" aria-label="Uma pessoa a fazer: ${esc(e.nome)}"></video><figcaption>${REAIS[id][1]}</figcaption></figure>` : ''}<h3>Como se faz</h3><ol class="pl-como">${passos.map(([k, i]) => `<li data-passo="${i}">${esc(k.t)}</li>`).join('')}</ol><h3>O que não fazer</h3><ul class="gd-nao">${e.erros.map((x) => `<li>${x}</li>`).join('')}</ul><h3>Se custar</h3><p>${e.facil}</p>${id === 'crianca' || id === 'gato' ? '<p class="hint">Com osteoporose ou a coluna operada, a curva para a frente pede cuidado. Se for o teu caso, o plano já conta com isso.</p>' + fonte('ossos') : ''}
          <div class="gd-lin">${r ? '' : `<button class="btn" data-a="so" data-id="${id}">${PLAY}Fazer só este</button>`}<button class="btn ghost" data-a="ouvir">Ouvir a explicação</button><button class="btn ghost" data-a="doeu" data-id="${id}">${doeu ? 'Já não me dói' : 'Este dói-me'}</button></div></div></section>`;
    }

    // ---------- evolução ----------
    function evolucao() {
      const xs = S.sessoes, k = hojeK(), g = S.gold || {}, idade = g.nasc ? Number(k.slice(0, 4)) - g.nasc : 0, norma = normaCadeira(g.sexo, idade), T = S.testes, sim = S.perfil.medico === 'sim' && !S.plano.sai.has('esforco') && S.plano.teto > 0;
      const testes = `<section class="card sd-panel"><h2 class="card-title">Dois testes, uma vez por mês</h2>${sim ? `<p>Mostram o que a balança não mostra. Faz sempre com alguém por perto e uma parede à mão.</p><div class="pl-testes"><div><h3>Levantar da cadeira</h3><p>Quantas vezes te levantas em 30 segundos, com os braços cruzados.</p><p class="pl-cr" id="pl-cr-cad" aria-live="off">30</p><div class="gd-lin"><button class="btn small" data-a="tcad">Começar</button></div><form data-teste="cadeira" class="pl-tf"><label class="gd-c"><span>Quantas vezes</span><input name="v" inputmode="numeric" autocomplete="off"></label><button class="btn ghost small">Guardar</button></form>${norma ? `<p class="hint">Para a tua idade, menos de ${norma} fica abaixo da média.</p>${fonte('cadeira')}` : '<p class="hint">Compara-te só contigo.</p>'}</div>
        <div><h3>Equilíbrio numa perna</h3><p>Quantos segundos aguentas, ao pé de uma parede. Para aos 45.</p><p class="pl-cr" id="pl-cr-eq" aria-live="off">0</p><div class="gd-lin"><button class="btn small" data-a="teq">Começar</button></div><form data-teste="equil" class="pl-tf"><label class="gd-c"><span>Segundos</span><input name="v" inputmode="numeric" autocomplete="off"></label><button class="btn ghost small">Guardar</button></form></div></div>
        ${T.length > 1 ? ['cadeira', 'equil'].map((q) => { const l = T.filter((t) => t[q] != null); return l.length > 1 ? grafico({ tipo: 'linha', nome: q === 'cadeira' ? 'Levantar da cadeira' : 'Equilíbrio numa perna', rot: l.map((t) => dia(t.date)), un: q === 'cadeira' ? 'vezes' : 's', series: [{ n: q === 'cadeira' ? 'Vezes' : 'Segundos', v: l.map((t) => t[q]), cor: '#4f7cff' }] }) : ''; }).join('') : ''}` : '<p>Abrem quando tiveres o sim do teu médico para fazer exercício. Até lá, a melhor medida é saíres da aula com menos dor.</p>'}</section>`;
      if (!xs.length) return `<section class="card pl-q"><header><h2>Aqui vais ver-te a melhorar.</h2><p>Depois da primeira aula começo a mostrar a dor antes e depois, os minutos e a fase em que estás.</p></header><div class="gd-lin"><button class="btn" data-tab-ir="hoje">Ir para a aula</button></div></section>${testes}`;
      const u = xs.filter((s) => s.fim != null).slice(-20), media = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), alivio = media(u.filter((s) => s.ini != null).map((s) => s.ini - s.fim)), w = semana(S.plano, xs, k), min = Math.round(xs.reduce((s, x) => s + (x.seg || 0), 0) / 60);
      const seg = soma(k, -diaSem(k)), sems = Array.from({ length: 8 }, (_, i) => soma(seg, -7 * (7 - i))), porS = sems.map((a) => Math.round(xs.filter((s) => s.date >= a && s.date <= soma(a, 6)).reduce((s, x) => s + (x.seg || 0), 0) / 60)); const n1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
      return `<div class="sd-kpis pl-kpis"><div class="card"><span>Aulas</span><b>${xs.length}</b></div><div class="card"><span>Minutos</span><b>${min}</b></div><div class="card"><span>Semanas seguidas</span><b>${w.seguidas}</b></div><div class="card"><span>Alívio por aula</span><b>${alivio > 0.05 ? '−' + n1(alivio) : n1(Math.abs(alivio))}</b></div></div>
        <section class="card sd-panel"><h2 class="card-title">A dor, antes e depois de cada aula</h2>${u.length > 1 ? grafico({ tipo: 'linha', nome: 'Dor de 0 a 10', rot: u.map((s) => dia(s.date)), un: '', zero: true, series: [{ n: 'Antes', v: u.map((s) => s.ini ?? null), cor: '#ff9c7a', antes: true }, { n: 'Depois', v: u.map((s) => s.fim), cor: '#4f7cff' }] }) : `<p>Entraste com ${u[0]?.ini ?? '?'} e saíste com ${u[0]?.fim ?? '?'}. Com a segunda aula aparece o gráfico.</p>`}</section>
        <section class="card sd-panel"><h2 class="card-title">Minutos por semana</h2>${grafico({ tipo: 'barras', nome: 'Minutos por semana', rot: sems.map((a) => dia(a)), un: 'min', zero: true, series: [{ n: 'Minutos', v: porS, cor: '#6f7dd2' }] })}</section>${testes}
        <section class="card sd-panel"><h2 class="card-title">As minhas aulas</h2><ul class="pl-hist">${xs.slice(-30).reverse().map((s) => `<li><div><b>${dia(s.date)}</b><span>${Math.max(1, Math.round((s.seg || 0) / 60))} min · fase ${s.nivel}${s.ini != null ? ` · dor ${s.ini} para ${s.fim}` : ''}${s.depois ? ` · ${s.depois} no dia seguinte` : ''}</span></div><button class="icon-btn" data-apaga="${esc(s.id)}" aria-label="Apagar a aula de ${dia(s.date)}">${svg('M5 7h14 M10 7V5h4v2 M7 7l1 12h8l1-12')}</button></li>`).join('')}</ul></section>`;
    }

    // ---------- o meu corpo ----------
    function corpo() {
      const p = S.perfil, pl = S.plano, xs = pl.ids.filter((i) => CUIDADOS[i]), docs = S.docs.filter(conta), n = docs.filter((d) => S.lidos[d.id]).length;
      return `${leitura()}<section class="card sd-panel"><h2 class="card-title">O que sei do teu corpo</h2><p>${xs.length ? 'Cada ponto muda os exercícios que te dou. Se algum estiver errado, diz-me.' : 'Até agora não encontrei nada que limite o treino.'}</p>
          ${xs.length ? `<ul class="pl-sei">${xs.map((i) => { const c = CUIDADOS[i], de = pl.de[i] || []; return `<li${c.serio ? ' class="serio"' : ''}><b>${c.nome}</b><p>${c.txt}</p>${de.slice(0, 2).map((x) => `<blockquote>«${esc(x.frase)}»<cite>${esc(x.titulo)}, ${dia(x.data)}</cite></blockquote>`).join('')}${de.length ? '' : '<small>Foste tu que me disseste.</small>'}<div class="gd-lin"><button class="btn ghost small" data-nao="${i}">Isto não é assim</button></div></li>`; }).join('')}</ul>` : ''}
          ${(p.naoTem || []).length ? `<p class="hint">Disseste que não tens: ${esc(lista(p.naoTem.filter((i) => CUIDADOS[i]).map((i) => CUIDADOS[i].nome.toLowerCase())))}. <button class="pl-lk" data-a="repor">Voltar a contar com isto</button></p>` : ''}</section>
        <section class="card sd-panel"><div class="sd-panel-head"><h2 class="card-title">Os exames que li</h2><span class="hint">${n} de ${docs.length}</span></div>${docs.length ? `<ul class="pl-docs">${docs.map((d) => { const l = S.lidos[d.id]; return `<li><div><b>${esc(d.title || d.kind)}</b><span>${dia(d.date)}</span></div><em class="${!l ? '' : l.erro ? 'mau' : l.achados.length ? 'tem' : 'ok'}">${!l ? 'Por ler' : l.erro ? 'Não consegui ler' : l.achados.length ? `${l.achados.length} ${l.achados.length === 1 ? 'ponto' : 'pontos'} para o treino` : 'Nada que mude o treino'}${l?.fraca ? ' · letra difícil, confirma' : ''}</em></li>`; }).join('')}</ul>` : '<p>Ainda não há exames na Saúde. Junta os relatórios em PDF ou em fotografia e eu leio-os aqui, no teu aparelho.</p>'}
          <div class="gd-lin"><a class="btn" href="#/saude">Juntar um exame na Saúde</a>${docs.length ? '<button class="btn ghost" data-a="reler">Ler tudo outra vez</button>' : ''}</div><p class="hint">Leio à procura de palavras que mudam o treino, como hérnia, fixação ou osteoporose. Posso falhar. Um relatório é sempre para o teu médico explicar.</p></section>
        ${paraMedico()}<section class="card sd-panel"><h2 class="card-title">O sim do teu médico</h2><p>${{ sim: 'Disseste-me que podes fazer exercício. As fases abrem conforme evoluis.', nao: 'O médico pediu para não fazeres exercício. Fico à espera.', dif: 'Tens duas opiniões. Vale a de quem te operou, até ele a mudar.', alguns: (p.autorizados || []).length ? 'Só entram os exercícios que marcaste como autorizados na lista de cima.' : 'Marca na lista de cima os exercícios que ele autorizou.', nsei: 'Ainda não tenho. Pergunta-lhe: «Posso fazer Pilates Clínico? Há movimentos que devo evitar?»' }[p.medico] || ''}</p><div class="gd-esc" role="group">${[['sim', 'Disse que sim'], ['alguns', 'Só alguns'], ['nsei', 'Ainda não perguntei'], ['dif', 'Opiniões diferentes'], ['nao', 'Disse que não']].map(([v, t]) => `<button class="chip${p.medico === v ? ' on' : ''}" aria-pressed="${p.medico === v}" data-medico="${v}">${t}</button>`).join('')}</div></section>
        <section class="card sd-panel"><h2 class="card-title">As minhas respostas</h2><p>Respondeste em ${dia(p.respondido)}. Se alguma coisa mudou, faz as perguntas outra vez: o plano acerta-se.</p><div class="gd-lin"><button class="btn ghost" data-a="perguntas">Refazer as perguntas</button><a class="btn ghost" href="#/gold">Falar com a equipa do Goal 80</a></div></section>`;
    }

    // ---------- desenhar ----------
    function paint() {
      if (disposed || !S) return; const tl = $('.seg[role=tablist]'); fechaCena(); clearInterval(relogio);
      if (st.q === -2) { tl.hidden = true; body.innerHTML = paraJa(); return; } if (st.q >= 0 && st.resp) { tl.hidden = true; body.innerHTML = pergunta(); pintaLeitura(); return; }
      if (!S.perfil) { tl.hidden = true; body.innerHTML = comeco(); pintaLeitura(); mostraCena('respirar', $('#pl-cena')); return; }
      tl.hidden = false; tl.querySelectorAll('button').forEach((b) => { const v = b.dataset.tab === st.tab; b.setAttribute('aria-selected', v); b.classList.toggle('active', v); b.classList.toggle('on', v); });
      body.innerHTML = { hoje, plano, exercicios, evolucao, corpo }[st.tab](); pintaLeitura(); st.novo = false;
      body.querySelectorAll('.pl-real video').forEach((v) => { if (matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) v.controls = true; else { v.muted = true; v.play().catch(() => { v.controls = true; }); } });
      const c = $('#pl-cena'); if (c) mostraCena(c.dataset.ex, c, { passo: (n) => { body.querySelectorAll('.pl-como li').forEach((l) => l.classList.toggle('on', Number(l.dataset.passo) === n || (Number(l.dataset.passo) < n && !body.querySelector(`.pl-como [data-passo="${n}"]`) && Number(l.dataset.passo) === Math.max(...[...body.querySelectorAll('.pl-como li')].map((x) => Number(x.dataset.passo)).filter((x) => x <= n))))); } });
    }
    const muda = (tab) => { st.tab = tab; st.ex = ''; paint(); scrollTo({ top: 0 }); };
    function cronometro(sel, de, ate, aoFim) { clearInterval(relogio); const e = $(sel), t0 = Date.now(), passo = ate > de ? 1 : -1; vibra('toque'); e.classList.add('on'); relogio = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), v = de + passo * s; if (!e.isConnected) { clearInterval(relogio); return; } e.textContent = passo > 0 ? Math.min(v, ate) : Math.max(v, ate); if (passo > 0 ? v >= ate : v <= ate) { clearInterval(relogio); e.classList.remove('on'); vibra('feito'); aoFim?.(); } }, 100); }

    on(body, 'click', async (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, p = S.perfil;
      if (d.r != null) { responde(d.r); return; } if (d.tabIr) { muda(d.tabIr); return; } if (d.ex) { st.tab = 'exercicios'; st.ex = d.ex; st.volta = scrollY; paint(); scrollTo({ top: 0 }); $('.pl-ficha h2')?.focus({ preventScroll: true }); return; }
      const fica = () => { const y = scrollY; paint(); scrollTo({ top: y }); };
      if (d.dor != null && !st.fim) { st.ci.dor = Number(d.dor); vibra('leve'); fica(); return; } if (d.energia) { st.ci.energia = Number(d.energia); fica(); return; }
      if (d.fdor != null) { st.fim.fim = Number(d.fdor); vibra('leve'); fica(); return; } if (d.esforco) { st.fim.esforco = Number(d.esforco); fica(); return; } if (d.doeu) { const l = st.fim.doeu; st.fim.doeu = l.includes(d.doeu) ? l.filter((x) => x !== d.doeu) : [...l, d.doeu]; fica(); return; }
      if (d.depois) { const s = S.sessoes.find((x) => x.id === d.id); if (s) { const { id, ...v } = s; if (await guarda('sessao:' + id, { ...v, depois: d.depois })) { s.depois = d.depois; fica(); toast(d.depois === 'pior' ? 'Obrigado. Conto com isso na próxima.' : 'Boa, obrigado.'); } } return; }
      if (d.fase != null) { st.fase = Number(d.fase); fica(); return; } if (d.vista) { cena?.vista(d.vista); return; }
      if (d.vezes) { if (await guardaPerfil({ vezes: Number(d.vezes) })) fica(); return; } if (d.min) { if (await guardaPerfil({ min: Number(d.min) })) fica(); return; }
      if (d.pode != null) { const i = Number(d.pode), l = (p.pode || []).includes(i) ? p.pode.filter((x) => x !== i) : [...(p.pode || []), i]; if (!l.length) { toast('Preciso de pelo menos um dia.'); return; } if (await guardaPerfil({ pode: l })) fica(); return; }
      if (d.medico) { if (['sim', 'alguns'].includes(d.medico) && S.plano.serio && !confirm('Foi o médico que te operou, ou que te segue por isto, que disse que sim?')) return; if (await guardaPerfil({ medico: d.medico })) { fica(); toast('Guardado. O plano já está acertado.'); } return; }
      if (d.aut) { const l = (p.autorizados || []).includes(d.aut) ? p.autorizados.filter((x) => x !== d.aut) : [...(p.autorizados || []), d.aut]; if (!(p.autorizados || []).length && p.medico !== 'alguns' && !confirm('Foi o médico que te operou, ou que te segue por isto, que autorizou este exercício?')) return; if (await guardaPerfil({ autorizados: l, medico: l.length ? 'alguns' : p.medico === 'alguns' ? 'nsei' : p.medico })) { const y = b.getBoundingClientRect().top; st.tab = 'corpo'; paint(); const m = body.querySelector(`[data-aut="${d.aut}"]`); if (m) { scrollBy({ top: m.getBoundingClientRect().top - y, behavior: 'instant' }); m.focus({ preventScroll: true }); } } return; }
      if (d.nao) { const nome = CUIDADOS[d.nao].nome; if (d.nao === 'medula' && !confirm('Isto está escrito no teu exame e é importante. O médico disse-te que já não se aplica?')) return; if (await guardaPerfil({ tem: (p.tem || []).filter((x) => x !== d.nao), naoTem: [...new Set([...(p.naoTem || []), d.nao])] })) { fica(); toast(nome + ': deixei de contar com isto.'); } return; }
      if (d.apaga) { await comAnular('Aula apagada', () => db.del('saude', 'pilates:sessao:' + d.apaga)); load(); return; }
      const a = d.a; if (a === 'perguntas') abrePerguntas(); else if (a === 'qprox') adianta(); else if (a === 'qante') { if (st.q === -2) st.q = 0; else if (st.q > 0) st.q--; else { st.q = -1; st.resp = null; } if (st.soAlarme) { st.soAlarme = false; st.q = -1; st.resp = null; } paint(); topoQ(); }
      else if (a === 'aula') comecaAula(d.modo); else if (a === 'alarme') { st.resp = { ...p, alarme: [] }; st.soAlarme = true; st.q = 0; pintaAlarme(); } else if (a === 'guardasessao') guardaSessao();
      else if (a === 'aceita') { const pr = proximo(p, S.plano, S.sessoes, hojeK()); if (!pr) return; if (await guardaPerfil(pr.nivel ? { nivel: pr.nivel, nivelEm: hojeK(), reps: 0, repsEm: '', min: pr.faz === 'subir' ? Math.max(p.min || 0, MINUTOS[pr.nivel]) : p.min } : { reps: pr.reps, repsEm: hojeK() })) { vibra('feito'); fica(); toast('Feito. O plano já mudou.'); } }
      else if (a === 'mantem') { if (await guardaPerfil({ nivelEm: hojeK(), repsEm: hojeK() })) fica(); } else if (a === 'simmedico') { if (await guardaPerfil({ medico: 'sim' })) { fica(); toast('Boa notícia. Já posso abrir a fase seguinte.'); } }
      else if (a === 'lista') { st.ex = ''; paint(); scrollTo({ top: st.volta || 0 }); } else if (a === 'devagar') { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); cena?.vel(v ? .5 : 1); } else if (a === 'musculos') { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); cena?.musculos(v); }
      else if (a === 'ouvir') { const { diz, temVoz } = await import('./pilates-voz.js'); if (!temVoz()) { toast('Este aparelho não tem uma voz em português de Portugal.'); return; } const x = EX[st.ex]; diz(`${x.nome}. ${x.porque} ${MOV[st.ex].passos.map((k) => k.t).filter(Boolean).join(' ')} Atenção: evita ${lista(x.erros.map((t) => t.charAt(0).toLowerCase() + t.slice(1)))}.`); }
      else if (a === 'doeu') { const l = { ...(p.doeu || {}) }; const tinha = l[d.id] && entre(l[d.id], hojeK()) < 21; if (tinha) delete l[d.id]; else l[d.id] = hojeK(); if (await guardaPerfil({ doeu: l })) { fica(); toast(tinha ? 'Voltou ao plano.' : 'Sai do plano durante três semanas.'); } }
      else if (a === 'so') { fechaCena(); body.querySelector('.pl-real video')?.pause(); const { abreAula } = await import('./pilates-aula.js'); main.dataset.ocupado = '1'; const reps = repsDe(d.id, S.plano); await abreAula([{ id: d.id, reps, series: 1, seg: Math.round(ciclo(d.id) * reps) }], { titulo: EX[d.id].nome }); delete main.dataset.ocupado; if (!disposed) paint(); }
      else if (a === 'levar') levar(); else if (a === 'repor') { if (await guardaPerfil({ naoTem: [] })) fica(); } else if (a === 'reler') { if (st.lendo) return; S.lidos = {}; leTudo(); } else if (a === 'tcad') cronometro('#pl-cr-cad', 30, 0); else if (a === 'teq') cronometro('#pl-cr-eq', 0, 45);
    });
    // «Tenho um sintoma estranho»: só a primeira pergunta, e volta para a aula se não for nada.
    function pintaAlarme() { fechaCena(); paint(); scrollTo({ top: 0 }); const b = $('[data-a=qprox]'); if (b) b.textContent = 'Ver o que fazer'; }
    on(body, 'click', (e) => { if (!st.soAlarme) return; const b = $('[data-a=qprox]'); if (b) b.textContent = 'Ver o que fazer'; if (e.target.closest('[data-a=qprox]') && (st.resp?.alarme || []).includes('nada')) { e.stopImmediatePropagation(); st.soAlarme = false; st.q = -1; st.resp = null; paint(); toast('Boa. Podemos continuar.'); } }, true);
    on(body, 'change', async (e) => { if (e.target.id === 'pl-hora' && /^\d\d:\d\d$/.test(e.target.value)) { if (await guardaPerfil({ hora: e.target.value })) toast('Hora guardada.'); } if (e.target.id === 'pl-avisa') { if (await guardaPerfil({ avisa: e.target.checked })) { const y = scrollY; paint(); scrollTo({ top: y }); } } });
    on(body, 'submit', async (e) => { const f = e.target.closest('[data-teste]'); if (!f) return; e.preventDefault(); const v = Number(String(f.elements.v.value).replace(',', '.')); if (!(v >= 0 && v <= 200) || f.elements.v.value.trim() === '') { toast('Escreve só o número.'); return; } const k = hojeK(), a = S.testes.find((t) => t.date === k) || {}; const { date, ...r } = a; if (await guarda('teste:' + k, { ...r, [f.dataset.teste]: Math.round(v) })) { toast('Guardado.'); load(); } });
    on($('.seg[role=tablist]'), 'click', (e) => { const b = e.target.closest('[data-tab]'); if (b) muda(b.dataset.tab); });
    on($('#pl-lock'), 'click', () => { lockNow(); teardown(); showLock(); });
    load();
  }
  if (isUnlocked()) showApp(); else showLock();
  return () => { disposed = true; teardown(); import('./pilates-aula.js').then((m) => m.fechaAula()).catch(() => {}); };
}
