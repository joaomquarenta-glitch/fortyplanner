// Angel, a assistente de voz (versão grátis): ouve em português de Portugal com o reconhecimento de voz
// do navegador, percebe comandos da app e responde por escrito e em voz (só com voz pt-PT).
// Pensado para, mais tarde, mandar o que não perceber para o Claude (Edge Function).
import { db } from './db.js';
import { holidays } from './calendario.js';
import { startFoco, pauseFoco } from './foco.js';
import { getAspeto, applyAspeto } from './aspeto.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const NOTE_COLORS = ['#ffe58a', '#ffc4d6', '#bfe6ff', '#c9f2d0', '#e3d4ff'];
const SECCOES = {
  inicio: ['inicio', 'Início'], painel: ['inicio', 'Início'], diario: ['diario', 'Diário'], instagram: ['instagram', 'Instagram'],
  trabalho: ['trabalho', 'Trabalho'], tarefas: ['trabalho', 'Trabalho'], familia: ['familia', 'Família'], contactos: ['familia', 'Família'],
  saude: ['saude', 'Saúde'], herois: ['herois', 'Heróis'], podcast: ['podcast', 'Podcast'], calendario: ['calendario', 'Calendário'],
  personalizar: ['personalizar', 'Personalizar']
};
const EXEMPLOS = ['O que tenho hoje?', 'Nova tarefa ligar ao contabilista amanhã, prioridade alta', 'Lembra-me de comprar flores na sexta', 'Começa foco de 25 minutos', 'Qual é o próximo feriado?', 'Abre o calendário'];
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quinze: 15, dezasseis: 16, dezassete: 17, dezoito: 18, dezanove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60 };

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.,!?;:«»"]/g, ' ').replace(/\s+/g, ' ').trim();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const nice = (d) => `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const lista = (xs) => xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// "vinte e cinco" -> 25 ; "45" -> 45
function numero(txt) {
  const m = txt.match(/\d+/); if (m) return Number(m[0]);
  const w = norm(txt).split(' ');
  let tot = 0; let found = false;
  for (const x of w) if (NUM[x] !== undefined) { tot += NUM[x]; found = true; }
  return found ? tot : null;
}

// Tira do texto uma data dita por palavras e devolve { date, rest }.
function tiraData(original, base = new Date()) {
  let t = ' ' + original + ' ';
  let date = null;
  const rx = [
    [/\s(?:para\s|de\s)?depois de amanh[ãa](?=[\s,.;!?])/i, () => addDays(base, 2)],
    [/\s(?:para\s|de\s)?amanh[ãa](?=[\s,.;!?])/i, () => addDays(base, 1)],
    [/\s(?:para\s|de\s)?hoje(?=[\s,.;!?])/i, () => addDays(base, 0)],
    [/\s(?:na|para|no|para a|para o|até)\s(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira)?(?:\sfeira)?(?=[\s,.;!?])/i, (m) => {
      const g = { domingo: 0, segunda: 1, terça: 2, terca: 2, quarta: 3, quinta: 4, sexta: 5, sábado: 6, sabado: 6 }[m[1].toLowerCase()];
      let n = (g - base.getDay() + 7) % 7; if (n === 0) n = 7; return addDays(base, n);
    }],
    [/\s(?:no\s|para o\s|até ao\s)?dia\s(\d{1,2})(?:\sde\s(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?(?=[\s,.;!?])/i, (m) => {
      const day = Number(m[1]);
      let mon = m[2] ? MESES.indexOf(m[2].toLowerCase().replace('marco', 'março')) : base.getMonth();
      let d = new Date(base.getFullYear(), mon, day);
      if (d < addDays(base, 0)) d = m[2] ? new Date(base.getFullYear() + 1, mon, day) : new Date(base.getFullYear(), mon + 1, day);
      return d;
    }]
  ];
  for (const [r, f] of rx) { const m = t.match(r); if (m) { date = f(m); t = t.replace(r, ' '); break; } }
  return { date, rest: t.replace(/\s+,/g, ',').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim() };
}

// ---------- o que a app sabe responder ----------
async function resumoDia(dia) {
  const k = keyOf(dia);
  const hojeK = keyOf(new Date());
  const parts = [];
  const tarefas = (await db.all('trabalho')).map(([, v]) => v).filter((t) => t.status !== 'done');
  const doDia = tarefas.filter((t) => (t.plan || t.due || t.assigned) === k);
  const atrasadas = k === hojeK ? tarefas.filter((t) => t.due && t.due < hojeK) : [];
  if (doDia.length) parts.push(`${plural(doDia.length, 'tarefa', 'tarefas')}: ${lista(doDia.slice(0, 4).map((t) => t.title))}${doDia.length > 4 ? ' e mais' : ''}`);
  if (atrasadas.length) parts.push(`${plural(atrasadas.length, 'tarefa atrasada', 'tarefas atrasadas')}`);
  const posts = (await db.all('instagram')).filter(([kk]) => !String(kk).includes(':')).map(([, v]) => v).filter((p) => p && p.date === k && p.status !== 'Publicado');
  if (posts.length) parts.push(`${plural(posts.length, 'publicação', 'publicações')} no Instagram${posts[0].time ? ', a primeira às ' + posts[0].time : ''}`);
  const fam = (await db.all('familia')).map(([, v]) => v).filter((c) => c && c.bMonth === dia.getMonth() + 1 && c.bDay === dia.getDate());
  if (fam.length) parts.push(`${fam.length === 1 ? 'faz anos' : 'fazem anos'} ${lista(fam.map((c) => c.name))}`);
  const cons = (await db.all('saude')).filter(([kk]) => String(kk).startsWith('consulta:')).map(([, v]) => v).filter((c) => c && c.date === k && !c.done);
  if (cons.length) parts.push(`${plural(cons.length, 'consulta', 'consultas')}, às ${lista(cons.map((c) => c.time))}`);
  const notas = (await db.get('settings', 'cal:' + k)) || [];
  if (notas.length) parts.push(`${plural(notas.length, 'post-it', 'post-its')}: ${lista(notas.slice(0, 3).map((n) => n.text))}`);
  const fer = feriadoDe(dia);
  const quando = k === hojeK ? 'Hoje' : (k === keyOf(addDays(new Date(), 1)) ? 'Amanhã' : cap1(nice(dia)));
  let txt = fer ? `${quando} é feriado: ${fer.name}. ` : '';
  txt += parts.length ? `${quando} tens ${lista(parts)}.` : `${quando} não tens nada marcado.`;
  return { text: txt, go: null };
}

async function calOpts() {
  const [c, l] = await Promise.all([db.get('settings', 'cal-carnaval'), db.get('settings', 'cal-lisboa')]);
  return { carnaval: c !== false, lisboa: l !== false };
}
let OPTS = { carnaval: true, lisboa: true };
const feriadoDe = (d) => holidays(d.getFullYear(), OPTS)[keyOf(d)] || null;

function proximoFeriado() {
  const hoje = addDays(new Date(), 0);
  const all = { ...holidays(hoje.getFullYear(), OPTS), ...holidays(hoje.getFullYear() + 1, OPTS) };
  const k = Object.keys(all).sort().find((x) => x >= keyOf(hoje));
  const d = fromKey(k); const n = Math.round((d - hoje) / 864e5);
  const quando = n === 0 ? 'é hoje' : n === 1 ? 'é amanhã' : `é ${nice(d)}, daqui a ${n} dias`;
  return `O próximo feriado é ${all[k].name}${all[k].kind === 'facultativo' ? ' (facultativo)' : all[k].kind === 'municipal' ? ' (feriado de Lisboa)' : ''}, e ${quando}.`;
}

async function aniversarios() {
  const hoje = addDays(new Date(), 0);
  const prox = (await db.all('familia')).map(([, v]) => v).filter((c) => c && c.bMonth && c.bDay).map((c) => {
    let d = new Date(hoje.getFullYear(), c.bMonth - 1, c.bDay); if (d < hoje) d = new Date(hoje.getFullYear() + 1, c.bMonth - 1, c.bDay);
    return { c, d, n: Math.round((d - hoje) / 864e5) };
  }).sort((a, b) => a.n - b.n).slice(0, 3);
  if (!prox.length) return 'Ainda não tens aniversários na Família.';
  return 'Próximos aniversários: ' + lista(prox.map(({ c, d, n }) => `${c.name} ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'a ' + d.getDate() + ' de ' + MESES[d.getMonth()]}`)) + '.';
}

async function novaTarefa(original) {
  let { date, rest } = tiraData(original);
  let priority = 'Média';
  const pm = rest.match(/,?\s*(?:com\s)?prioridade\s(alta|m[ée]dia|baixa)/i);
  if (pm) { priority = { alta: 'Alta', media: 'Média', média: 'Média', baixa: 'Baixa' }[pm[1].toLowerCase()]; rest = rest.replace(pm[0], ' '); }
  if (/\burgente\b/i.test(rest)) { priority = 'Alta'; rest = rest.replace(/,?\s*(é\s)?urgente/i, ' '); }
  const title = cap1(rest.replace(/^[\s,:-]+|[\s,:-]+$/g, '').replace(/\s+/g, ' '));
  if (!title) return { text: 'Qual é a tarefa? Diz, por exemplo: nova tarefa enviar o orçamento amanhã.' };
  const hoje = keyOf(new Date());
  const t = { id: uid(), created: new Date().toISOString(), updated: new Date().toISOString(), title, tag: '', priority, status: 'todo', assigned: hoje, plan: date ? keyOf(date) : hoje, due: null, notes: 'Criada por voz.' };
  await db.set('trabalho', t.id, t);
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['trabalho'] } }));
  return { text: `Feito. Tarefa “${title}” para ${date ? (keyOf(date) === hoje ? 'hoje' : nice(date)) : 'hoje'}, prioridade ${priority.toLowerCase()}.`, go: null };
}

async function novoPostit(original) {
  const { date, rest } = tiraData(original);
  const text = cap1(rest.replace(/^(de|que)\s/i, '').trim());
  if (!text) return { text: 'O que queres que fique no post-it?' };
  const d = date || new Date(); const k = keyOf(d);
  const list = (await db.get('settings', 'cal:' + k)) || [];
  list.push({ id: uid(), text: text.slice(0, 240), color: NOTE_COLORS[list.length % NOTE_COLORS.length] });
  await db.set('settings', 'cal:' + k, list);
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
  return { text: `Colei um post-it no calendário para ${keyOf(d) === keyOf(new Date()) ? 'hoje' : nice(d)}: “${text}”.` };
}

export async function responder(frase) {
  const o = String(frase || '').trim();
  const n = norm(o);
  if (!n) return { text: 'Não ouvi nada. Tenta outra vez.' };
  OPTS = await calOpts();

  if (/^(ajuda|o que (sabes|consegues|podes) fazer|comandos)/.test(n)) {
    return { text: 'Sou a Angel. Já sei: dizer o que tens hoje ou amanhã, criar tarefas, colar post-its no calendário, começar ou pausar o foco, dizer o próximo feriado e os próximos aniversários, abrir secções e mudar para modo claro ou escuro.', help: true };
  }
  if (/^(ola|bom dia|boa tarde|boa noite|ei|hey)\b/.test(n) && n.split(' ').length <= 3) {
    const nome = (await db.get('settings', 'nome')) || '';
    const h = new Date().getHours();
    return { text: `${h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'}${nome ? ', ' + nome : ''}! Sou a Angel. Em que posso ajudar?` };
  }
  if (/(como te chamas|quem es tu|qual e o teu nome)/.test(n)) return { text: 'Chamo-me Angel. Sou a tua assistente no FortyPlanner.' };
  if (/^(obrigad|valeu|fixe|perfeito)/.test(n)) return { text: 'De nada. Estou aqui quando precisares. É só dizeres «Olá Angel».' };
  if (/que horas/.test(n)) { const d = new Date(); return { text: `São ${d.getHours()}:${pad(d.getMinutes())}.` }; }
  if (/(que dia e hoje|que data|dia e hoje|em que dia estamos)/.test(n)) return { text: `Hoje é ${nice(new Date())} de ${new Date().getFullYear()}.` };
  if (/feriado/.test(n) && !/(tarefa|post|lembra)/.test(n)) return { text: proximoFeriado(), go: null };
  if (/(aniversario|faz anos|fazem anos|anos de)/.test(n) && !/(tarefa|lembra)/.test(n)) return { text: await aniversarios() };

  let m = o.match(/^(?:cria(?:r)?|adiciona(?:r)?|acrescenta(?:r)?|nova|novo|p[õo]e|mete)\s(?:uma\s|a\s)?(?:nova\s)?tarefa\s*(?:para\s|de\s|:)?\s*(.*)$/i) || o.match(/^tarefa\s*:?\s*(.+)$/i);
  if (m) return novaTarefa(m[1]);
  m = o.match(/^(?:lembra-me|lembra me|lembrar-me|lembrete|nota|anota(?:r)?|post-?it|cola(?:r)? um post-?it)\s*(?:de\s|que\s|:)?\s*(.*)$/i);
  if (m) return novoPostit(m[1]);

  if (/(foco|temporizador|pomodoro|concentra)/.test(n)) {
    if (/(pausa|para\b|parar|pare|desliga|stop|acaba)/.test(n)) return { text: pauseFoco() ? 'Foco em pausa. Diz «continua o foco» quando quiseres.' : 'O temporizador não estava a correr.' };
    const min = numero(n.replace(/foco|temporizador|pomodoro/g, ''));
    const mins = startFoco(min && min <= 60 ? min : null);
    return { text: `Bom foco! Temporizador a correr: ${plural(mins, 'minuto', 'minutos')}. Eu aviso quando acabar.`, go: null };
  }
  if (/modo (escuro|noturno|noite)/.test(n)) { applyAspeto({ ...getAspeto(), modo: 'escuro' }); return { text: 'Modo escuro ligado.' }; }
  if (/modo (claro|dia)/.test(n)) { const a = getAspeto(); if (a.estilo === 'nexus') return { text: 'O estilo Nexus só existe em escuro. Muda o estilo no Personalizar.' }; applyAspeto({ ...a, modo: 'claro' }); return { text: 'Modo claro ligado.' }; }
  if (/modo automatico/.test(n)) { applyAspeto({ ...getAspeto(), modo: 'auto' }); return { text: 'O modo segue agora o do aparelho.' }; }

  if (/(o que tenho|que tenho|resumo|agenda|o meu dia|planos)/.test(n)) {
    const d = /depois de amanha/.test(n) ? addDays(new Date(), 2) : /amanha/.test(n) ? addDays(new Date(), 1) : new Date();
    return resumoDia(d);
  }
  const sec = n.match(/(?:^|\s)(inicio|painel|diario|instagram|trabalho|tarefas|familia|contactos|saude|herois|podcast|calendario|personalizar)(?:\s|$)/);
  if (sec && (/(abre|abrir|vai|ir|mostra|leva|entra|quero ver)/.test(n) || n.split(' ').length <= 2)) {
    const [r, label] = SECCOES[sec[1]];
    return { text: `A abrir ${label}.`, go: '#/' + r };
  }
  return { text: 'Ainda não sei fazer isso. Diz «ajuda» para ouvires o que já sei. Quando ligares o Claude, vou conseguir responder a perguntas de tudo.', unknown: true };
}

// ---------- interface ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let vozPT = null;
let vozesPT = [];
const FEM = /raquel|fernanda|helia|h[ée]lia|joana|catarina|in[êe]s|ana\b|female|feminin|mulher|sfs|jfb|-f-|#female/i;
const MASC = /duarte|male\b|masculin|homem|jmn|pmj|-m-/i;
function escolheVoz() {
  if (!('speechSynthesis' in window)) return;
  // Só português de Portugal (nunca pt-BR); de preferência voz feminina e natural.
  vozesPT = speechSynthesis.getVoices().filter((v) => /^pt[-_]PT$/i.test(v.lang));
  const score = (v) => (FEM.test(v.name + ' ' + v.voiceURI) ? 4 : 0) - (MASC.test(v.name + ' ' + v.voiceURI) ? 4 : 0) + (/natural|online|neural|enhanced|premium/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  vozesPT.sort((a, b) => score(b) - score(a));
  const saved = localStorage.getItem('fp-voz-voz');
  vozPT = vozesPT.find((v) => v.name === saved) || vozesPT[0] || null;
  window.dispatchEvent(new Event('fp-vozes'));
}

export function initVoz() {
  if ('speechSynthesis' in window) { escolheVoz(); speechSynthesis.addEventListener?.('voiceschanged', escolheVoz); }
  const btn = document.createElement('button');
  btn.className = 'voz-btn'; btn.type = 'button'; btn.setAttribute('aria-label', 'Falar com a Angel (Ctrl+K)'); btn.title = 'Angel (Ctrl+K)';
  btn.innerHTML = '<span class="voz-mini-orb" aria-hidden="true"></span>';
  document.body.appendChild(btn);

  const dlg = document.createElement('dialog');
  dlg.className = 'voz'; dlg.setAttribute('aria-label', 'Angel, assistente de voz');
  dlg.innerHTML = `
    <button class="icon-btn voz-close" type="button" aria-label="Fechar">✕</button>
    <div class="voz-stage">
      <button class="voz-orb" type="button" aria-label="Carrega para falar" data-state="idle"><i></i><i></i><i></i><i></i><span class="voz-core"></span></button>
      <p class="voz-name">Angel</p>
      <p class="voz-status" aria-live="polite">Carrega na esfera e fala</p>
      <p class="voz-heard" id="voz-heard"></p>
    </div>
    <div class="voz-log" id="voz-log" aria-live="polite"></div>
    <div class="voz-chips">${EXEMPLOS.map((e) => `<button type="button" class="voz-chip">${esc(e)}</button>`).join('')}</div>
    <form class="voz-form" autocomplete="off">
      <input name="q" maxlength="300" placeholder="Ou escreve aqui…" aria-label="Escrever à Angel">
      <button class="btn" type="submit">Enviar</button>
    </form>
    <label class="voz-speak"><input type="checkbox" id="voz-speak"> Responder em voz alta <span id="voz-novoice"></span></label>
    <label class="voz-speak"><input type="checkbox" id="voz-wake"> Ativar com a voz: diz «Olá Angel» (funciona com a app aberta e o ecrã ligado)</label>
    <label class="voz-speak" id="voz-voice-row">Voz da Angel <select id="voz-voice"></select></label>`;
  document.body.appendChild(dlg);

  const $ = (s) => dlg.querySelector(s);
  const orb = $('.voz-orb'); const status = $('.voz-status'); const heard = $('#voz-heard'); const log = $('#voz-log');
  const speakBox = $('#voz-speak');
  speakBox.checked = localStorage.getItem('fp-voz-falar') !== '0';
  speakBox.addEventListener('change', () => localStorage.setItem('fp-voz-falar', speakBox.checked ? '1' : '0'));
  const setState = (s, msg) => { orb.dataset.state = s; if (msg !== undefined) status.textContent = msg; };
  const sel = $('#voz-voice');
  const paintVoice = () => {
    $('#voz-novoice').textContent = vozPT ? '' : '(este aparelho não tem voz de Portugal; instala-a nas definições de voz do sistema)';
    $('#voz-voice-row').hidden = vozesPT.length < 2;
    sel.innerHTML = vozesPT.map((v) => `<option value="${esc(v.name)}"${v === vozPT ? ' selected' : ''}>${esc(v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*-\s*Portuguese.*$/i, ''))}</option>`).join('');
  };
  sel.addEventListener('change', () => { vozPT = vozesPT.find((v) => v.name === sel.value) || vozPT; localStorage.setItem('fp-voz-voz', vozPT ? vozPT.name : ''); falar('Olá, sou a Angel.'); });
  window.addEventListener('fp-vozes', paintVoice);

  let rec = null; let listening = false;
  let byWake = false; let autoClose = 0;
  // ---- Ativar com a voz («Olá Angel»): ouve em contínuo só enquanto a app está aberta e visível ----
  const WAKE_RX = /^[\s\S]*?(?:^|[\s,.!?])(?:(?:(?:ol[áa]|ol[ée]|hey|hei|ei|oi|ok)\s*,?\s*)?(?:[aâ]n[gj]el(?:a|e|s)?|[eé]n[gj]el|angie)|(?:ol[áa]|hey|ei|oi)\s*,?\s*anjo)(?=$|[\s,.!?])[\s,.!?]*/i;
  let wakeOn = !!SR && localStorage.getItem('fp-voz-wake') === '1';
  let wakeRec = null; let wakeTimer = 0;
  const wakeStop = () => {
    clearTimeout(wakeTimer);
    if (wakeRec) { const r = wakeRec; wakeRec = null; r.onend = null; r.onerror = null; try { r.abort(); } catch { /* já parado */ } }
    btn.classList.remove('wake');
  };
  const wakeStart = () => {
    if (!wakeOn || wakeRec || dlg.open || document.hidden) return;
    const r = new SR(); r.lang = 'pt-PT'; r.continuous = true; r.interimResults = false;
    wakeRec = r;
    r.onstart = () => btn.classList.add('wake');
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const txt = e.results[i][0].transcript;
        const m = txt.match(WAKE_RX);
        if (!m) continue;
        const resto = txt.slice(m[0].length).trim();
        wakeStop(); byWake = true;
        abrir('wake');
        if (resto) tratar(resto);
        else { status.textContent = 'Diz…'; setTimeout(ouvir, 350); }
        return;
      }
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { wakeOn = false; localStorage.setItem('fp-voz-wake', '0'); wakeBox.checked = false; }
    };
    r.onend = () => { if (wakeRec !== r) return; wakeRec = null; btn.classList.remove('wake'); if (wakeOn) wakeTimer = setTimeout(wakeStart, 500); };
    try { r.start(); } catch { wakeRec = null; }
  };
  const wakeBox = $('#voz-wake');
  wakeBox.checked = wakeOn; wakeBox.disabled = !SR;
  wakeBox.addEventListener('change', () => { wakeOn = wakeBox.checked; localStorage.setItem('fp-voz-wake', wakeOn ? '1' : '0'); if (!wakeOn) wakeStop(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) wakeStop(); else wakeStart(); });
  if (!SR) { status.textContent = 'Este navegador não ouve voz. Escreve em baixo (no Chrome ou Edge já dá para falar).'; orb.disabled = true; }

  const falar = (txt) => new Promise((res) => {
    if (!speakBox.checked || !vozPT || !('speechSynthesis' in window)) return res();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.voice = vozPT; u.lang = vozPT.lang; u.rate = 1.02; u.pitch = FEM.test(vozPT.name + ' ' + vozPT.voiceURI) ? 1 : 1.15;
    u.onend = u.onerror = () => res();
    setState('speaking', 'A responder…');
    speechSynthesis.speak(u);
  });

  const addLog = (who, txt) => {
    const p = document.createElement('div'); p.className = 'voz-msg ' + who; p.textContent = txt;
    log.appendChild(p); while (log.children.length > 8) log.firstChild.remove(); log.scrollTop = log.scrollHeight;
  };

  const tratar = async (frase) => {
    addLog('me', frase); heard.textContent = '';
    setState('thinking', 'A pensar…');
    let r;
    try { r = await responder(frase); } catch (e) { r = { text: 'Algo correu mal: ' + e.message }; }
    addLog('ai', r.text);
    await falar(r.text);
    setState('idle', SR ? 'Carrega na esfera e fala' : 'Escreve em baixo');
    if (r.go) { setTimeout(() => { dlg.close(); location.hash = r.go; }, 500); return; }
    if (byWake) { clearTimeout(autoClose); autoClose = setTimeout(() => dlg.open && dlg.close(), 8000); }
  };

  const ouvir = () => {
    if (!SR) return;
    if (listening) { rec && rec.stop(); return; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    rec = new SR(); rec.lang = 'pt-PT'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let final = '';
    rec.onstart = () => { listening = true; setState('listening', 'A ouvir…'); };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) final += r[0].transcript; else interim += r[0].transcript; }
      heard.textContent = final || interim;
    };
    rec.onerror = (e) => {
      listening = false;
      const msg = { 'not-allowed': 'Preciso de autorização para usar o microfone. Permite-o no navegador.', 'no-speech': 'Não ouvi nada. Tenta outra vez.', network: 'O reconhecimento de voz precisa de internet.', 'audio-capture': 'Não encontrei microfone.' }[e.error] || 'Não consegui ouvir (' + e.error + ').';
      setState('idle', msg);
    };
    rec.onend = () => { listening = false; if (final.trim()) tratar(final.trim()); else { if (orb.dataset.state === 'listening') setState('idle', 'Carrega na esfera e fala'); if (byWake) { clearTimeout(autoClose); autoClose = setTimeout(() => dlg.open && dlg.close(), 8000); } } };
    try { rec.start(); } catch { /* já estava a ouvir */ }
  };

  const abrir = (listen) => {
    wakeStop();
    if (!dlg.open) dlg.showModal();
    paintVoice();
    if (listen === 'wake') return;
    if (listen && SR) ouvir(); else $('.voz-form input').focus();
  };
  const fechar = () => { clearTimeout(autoClose); byWake = false; if (rec && listening) rec.abort(); if ('speechSynthesis' in window) speechSynthesis.cancel(); setState('idle'); wakeTimer = setTimeout(wakeStart, 600); };
  dlg.addEventListener('pointerdown', () => clearTimeout(autoClose));
  dlg.addEventListener('keydown', () => clearTimeout(autoClose));
  setTimeout(wakeStart, 1200);

  btn.addEventListener('click', () => { byWake = false; abrir(true); });
  orb.addEventListener('click', ouvir);
  $('.voz-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', fechar);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); const c = e.target.closest('.voz-chip'); if (c) tratar(c.textContent); });
  $('.voz-form').addEventListener('submit', (e) => { e.preventDefault(); const q = e.target.q.value.trim(); if (q) { e.target.q.value = ''; tratar(q); } });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dlg.open) dlg.close(); else abrir(true); }
  });
}
