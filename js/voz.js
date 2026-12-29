// Angel, a assistente de voz (versão grátis): ouve em português de Portugal com o reconhecimento de voz
// do navegador, percebe comandos da app e responde por escrito e em voz (só com voz pt-PT).
// Pensado para, mais tarde, mandar o que não perceber para o Claude (Edge Function).
import { pede, larga, solta } from './ritmo.js';
import { db } from './db.js';
import { callFunction } from './sync.js';
import { holidays } from './feriados.js';
import { startFoco, pauseFoco } from './foco.js';
import { getAspeto, applyAspeto } from './aspeto.js';
import { saveEvento, loadEventos, eventosDoDia, EV_COLORS, LEMBRETES, lembreteLabel, repeteLabel, diasDito } from './eventos.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const SECCOES = {
  inicio: ['inicio', 'Início'], painel: ['inicio', 'Início'], diario: ['diario', 'Diário'], instagram: ['instagram', 'Instagram'],
  trabalho: ['trabalho', 'Trabalho'], tarefas: ['trabalho', 'Trabalho'], familia: ['familia', 'Família'], contactos: ['familia', 'Família'],
  saude: ['saude', 'Saúde'], gold: ['gold', 'Goal 80'], pilates: ['pilates', 'Pilates'], oppo: ['oppo', 'O meu OPPO'], criar: ['criar', 'Criar'], guiao: ['criar', 'Criar'], treinador: ['pilates', 'Pilates'], goal: ['gold', 'Goal 80'], 'gol 80': ['gold', 'Goal 80'], 'golo 80': ['gold', 'Goal 80'], herois: ['herois', 'Heróis'], podcast: ['podcast', 'Podcast'], calendario: ['calendario', 'Calendário'], revisao: ['revisao', 'Revisão'],
  filmes: ['filmes', 'Filmes e séries'], series: ['filmes', 'Filmes e séries'], cinema: ['cinema', 'os filmes em cartaz'],
  personalizar: ['personalizar', 'Personalizar'], livros: ['livros', 'Livros'], biblioteca: ['livros', 'Livros'], dinheiro: ['dinheiro', 'Dinheiro'], financas: ['dinheiro', 'Dinheiro'], despesas: ['dinheiro', 'Dinheiro']
};
const EXEMPLOS = ['O que tenho hoje?', 'Nova tarefa ligar ao contabilista amanhã, prioridade alta', 'Lembra-me de comprar flores na sexta', 'Marca dentista na terça às 15h, lembra-me na véspera e põe leite nas compras', 'Quem são os atores do Titanic?', 'Bebi dois copos de água', 'Começa foco de 25 minutos', 'Qual é o próximo feriado?', 'Abre o calendário'];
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
    [/\s(?:daqui a|dentro de)\s(\d+|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez)\s(dias?|semanas?)(?=[\s,.;!?])/i, (m) => { const q = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()]; return addDays(base, q * (/semana/i.test(m[2]) ? 7 : 1)); }],
    [/\s(?:na\s|para a\s|para\s)?(?:pr[óo]xima\s)?semana que vem(?=[\s,.;!?])|\s(?:para a|na)\s(?:pr[óo]xima\s)?semana(?=[\s,.;!?])/i, () => { let n = (1 - base.getDay() + 7) % 7; if (n === 0) n = 7; return addDays(base, n); }],
    [/\s(?:(?:na|para|no|para a|para o|até|até à|até ao|esta|este|nesta|neste|na próxima|no próximo|na proxima|no proximo|pr[óo]xima|pr[óo]ximo)\s)?(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira|\sfeira)?(?=[\s,.;!?])/i, (m) => {
      const g = { domingo: 0, segunda: 1, terça: 2, terca: 2, quarta: 3, quinta: 4, sexta: 5, sábado: 6, sabado: 6 }[m[1].toLowerCase()];
      let n = (g - base.getDay() + 7) % 7; if (n === 0) n = 7; return addDays(base, n);
    }],
    [/\s(?:(?:no\s|para o\s|até ao\s|a\s)?dia\s|(?:no|a|para|em)\s)?(\d{1,2})(?:\sde\s|\s)(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?=[\s,.;!?])/i, (m) => {
      const day = Number(m[1]); const mon = MESES.indexOf(m[2].toLowerCase().replace('marco', 'março'));
      let d = new Date(base.getFullYear(), mon, day); if (d < addDays(base, 0)) d = new Date(base.getFullYear() + 1, mon, day); return d;
    }],
    [/\s(?:no\s|para o\s|até ao\s|até\s|a\s)?dia\s(\d{1,2})(?=[\s,.;!?])/i, (m) => {
      const day = Number(m[1]);
      let d = new Date(base.getFullYear(), base.getMonth(), day);
      if (d < addDays(base, 0)) d = new Date(base.getFullYear(), base.getMonth() + 1, day);
      return d;
    }]
  ];
  for (const [r, f] of rx) { const m = t.match(r); if (m) { date = f(m); t = t.replace(r, ' '); break; } }
  return { date, rest: t.replace(/\s+,/g, ',').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim() };
}

// Vários dias seguidos: «do dia 3 ao dia 10», «de 3 a 10 de janeiro», «de quinta a domingo», «de amanhã até sábado», «dia 3 durante 5 dias».
// «de segunda a sexta» sozinho continua a querer dizer dias úteis (tiraOpcoes).
const MESRX = 'janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const DIARX = `(hoje|depois de amanh[ãa]|amanh[ãa]|(?:segunda|terça|terca|quarta|quinta|sexta|s[áa]bado|domingo)(?:-feira|\\sfeira)?|(?:dias?\\s)?\\d{1,2}(?:\\s(?:de\\s)?(?:${MESRX}))?)`;
const RXDIAS = [new RegExp(`\\s(?:(?:d[eoa]|desde(?:\\s[oa])?|n[oa]s?)\\s)?${DIARX}\\s(?:até\\s(?:ao\\s|à\\s|a\\s)?|ate\\s(?:ao\\s|a\\s)?|ao\\s|à\\s|a\\s)${DIARX}(?=[\\s,.;!?])`, 'i'), new RegExp(`\\sentre\\s(?:[oa]\\s)?${DIARX}\\se\\s(?:[oa]\\s)?${DIARX}(?=[\\s,.;!?])`, 'i')];
const ate31 = (a, b) => +a > 0 && +a < 32 && +b > 0 && +b < 32;
function tiraDias(original, base = new Date()) {
  const t = ' ' + original + ' ', nada = { de: null, ate: null, rest: original }, arruma = (x) => x.replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
  for (const rx of RXDIAS) {
    const m = t.match(rx); if (!m) continue; let [, a, b] = m; const num = (x) => /\d/.test(x), mes = (x) => new RegExp(MESRX, 'i').test(x), dito = (x) => /^\d+$/.test(x) ? 'dia ' + x : x.replace(/^dias\s/i, 'dia ');
    if ((num(a) || num(b)) && !/dia/i.test(a + b) && !mes(a) && !mes(b) && !(/\bf[ée]rias(?=\s)/i.test(t) && /\sde\s/i.test(m[0]) && ate31(a, b))) continue; // «de 3 a 5 pessoas», «das 10 às 11»
    let prox = null; if (!num(a) && !num(b)) prox = t.match(/\s(?:d[ao]|na|para a|esta|desta)?\s?(?:pr[óo]xima\s)?semana(?:\sque vem)?(?=[\s,.;!?])/i);
    if (/^segunda/i.test(a) && /^sexta/i.test(b) && !prox && !/\bf[ée]rias|viagem|baixa\b/i.test(t)) continue;
    let de, ate; const na = +(a.match(/\d+/) || [])[0], ini = prox && !/\s(esta|desta)\s/i.test(prox[0]) ? addDays(tiraData('semana que vem', base).date, -1) : base;
    if (num(a) && !mes(a) && mes(b)) { ate = tiraData(dito(b), base).date; de = new Date(ate.getFullYear(), ate.getMonth() - (na > ate.getDate() ? 1 : 0), na); }
    else { de = tiraData(dito(a), ini).date; ate = de && tiraData(dito(b), de).date; }
    if (!de || !ate || ate <= de || (ate - de) / 864e5 > 370) continue;
    let rest = t.replace(m[0], ' '); if (prox) rest = rest.replace(prox[0], ' ');
    return { de, ate, rest: arruma(rest) };
  }
  const m = t.match(/\s(?:durante|por)\s(\d+|uma?|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|quinze)\s(dias|semanas?)(?=[\s,.;!?])/i), d = m && tiraData(arruma(t.replace(m[0], ' ').replace(/\sa partir (?=d)/i, ' ').replace(/\sdo (?=dia\s)/i, ' ')), base);
  if (d && d.date) { const n = numero(m[1]) * (/semana/i.test(m[2]) ? 7 : 1); if (n > 1) return { de: d.date, ate: addDays(d.date, n - 1), rest: d.rest }; }
  return nada;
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
  const cons = (await db.resumos('saude')).filter(([kk]) => String(kk).startsWith('consulta:')).map(([, v]) => v).filter((c) => c && c.date === k && !c.done);
  if (cons.length) parts.push(`${plural(cons.length, 'consulta', 'consultas')}, às ${lista(cons.map((c) => c.time))}`);
  const evs = eventosDoDia(await loadEventos(), k);
  const comHora = evs.filter((x) => !x.allDay && x.start); const semHora = evs.filter((x) => x.allDay || !x.start);
  if (comHora.length) parts.push(`na agenda ${lista(comHora.slice(0, 4).map((x) => x.title + ' às ' + x.start + (x.end ? ' até às ' + x.end : '')))}`);
  if (semHora.length) parts.push(`${semHora.length === 1 ? 'o evento' : 'os eventos'} ${lista(semHora.slice(0, 3).map((x) => x.title))}`);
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

// Cada «ler…» percebe a frase sem guardar nada: { resumo, faz } ou { erro }. Assim a mesma leitura serve para fazer logo ou para mostrar antes (vg-varios.js).
function lerTarefa(original) {
  const ate = /\bat[ée]\s(?:ao\s|à\s)?(?:dia|amanh|hoje|segunda|ter|quarta|quinta|sexta|s[áa]bado|domingo|\d)/i.test(original);
  let { date, rest } = tiraData(original.replace(/\bat[ée]\s(?=(?:ao\s|à\s)?(?:dia|amanh|hoje|segunda|ter|quarta|quinta|sexta|s[áa]bado|domingo|\d))/i, ''));
  let priority = 'Média';
  const pm = rest.match(/,?\s*(?:com\s)?prioridade\s(alta|m[ée]dia|baixa)/i);
  if (pm) { priority = { alta: 'Alta', media: 'Média', média: 'Média', baixa: 'Baixa' }[pm[1].toLowerCase()]; rest = rest.replace(pm[0], ' '); }
  if (/\burgente\b/i.test(rest)) { priority = 'Alta'; rest = rest.replace(/,?\s*(é\s)?urgente/i, ' '); }
  const title = cap1(rest.replace(/^[\s,:-]+|[\s,:-]+$/g, '').replace(/\s+/g, ' '));
  if (!title) return { erro: 'Qual é a tarefa? Diz, por exemplo: nova tarefa enviar o orçamento amanhã.' };
  const hoje = keyOf(new Date());
  const t = { id: uid(), created: new Date().toISOString(), updated: new Date().toISOString(), title, tag: '', priority, status: 'todo', assigned: hoje, plan: ate ? hoje : (date ? keyOf(date) : hoje), due: ate && date ? keyOf(date) : null, notes: 'Criada por voz.' };
  const resumo = `Tarefa “${title}” ${ate && date ? 'com prazo até ' + nice(date) : 'para ' + (date ? (keyOf(date) === hoje ? 'hoje' : nice(date)) : 'hoje')}, prioridade ${priority.toLowerCase()}`;
  return { resumo, date, faz: async () => {
    await db.set('trabalho', t.id, t);
    window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['trabalho'] } }));
    return { text: `Feito. ${resumo}.`, go: null };
  } };
}
const faz = async (l) => (l.erro ? { text: l.erro } : l.faz());

function lerPostit(original, dataDef = null) {
  if (tiraDias(original).ate) return lerEvento(original, dataDef);
  const opc = tiraOpcoes(original);
  const { date, rest } = tiraData(opc.rest);
  const text = cap1(rest.replace(/^(de|que)\s/i, '').trim());
  if (!text) return { erro: 'Do que queres que te lembre?' };
  const d = date || dataDef || new Date(); const k = keyOf(d);
  const ev = { title: text.slice(0, 160), date: k, start: '', end: '', allDay: true, remind: opc.remind ?? 0, sound: true, repeat: opc.repeat || 'none', color: EV_COLORS[0], notes: 'Criado pela Angel.' };
  const quando = k === keyOf(new Date()) ? 'hoje' : k === keyOf(addDays(new Date(), 1)) ? 'amanhã' : nice(d);
  const resto = `${ev.remind >= 0 ? ' Aviso-te às 9h' + (ev.remind ? ', ' + lembreteLabel(ev.remind).toLowerCase() : '') + '.' : ''}${ev.repeat !== 'none' ? ' Repete: ' + repeteLabel(ev.repeat).toLowerCase() + '.' : ''}`;
  return { resumo: `Lembrete “${text}”, ${quando}.${resto}`, date: d, faz: async () => {
    await saveEvento(ev);
    window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
    return { text: `Ficou na agenda para ${quando}, o dia inteiro: “${text}”.${resto}` };
  } };
}

// Repetição e lembrete ditos na frase: "todas as semanas", "lembra-me 1 hora antes", "com lembrete de 30 minutos", "sem lembrete".
const DSEM = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
function tiraOpcoes(original) {
  let t = ' ' + original + ' ';
  let repeat = null, remind = null, weekday = null;
  t = t.replace(/\s(?:n[ao]\s|de\s)(?:v[ée]spera|dia (?:antes|anterior))(?=[\s,.;!?])/i, ' 1 dia antes ');
  const sem = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let m = t.match(/\s(todos os dias|diariamente|todos os dias [úu]teis|nos dias [úu]teis|dias [úu]teis|de segunda a sexta|todas as semanas|semanalmente|todos os meses|mensalmente|todos os anos|anualmente|todas as (segunda|ter[çc]a|quarta|quinta|sexta)s?(?:-feiras?)?|todos os (s[áa]bado|domingo)s?)(?=[\s,.;!?])/i);
  if (m) {
    const x = sem(m[1]);
    repeat = /uteis|segunda a sexta/.test(x) ? 'weekdays' : /dias|diariamente/.test(x) ? 'daily' : /semana/.test(x) ? 'weekly' : /mes|mensal/.test(x) ? 'monthly' : /ano|anual/.test(x) ? 'yearly' : 'weekly';
    if (m[2] || m[3]) { weekday = DSEM[sem(m[2] || m[3])]; repeat = 'weekly'; }
    t = t.replace(m[0], ' ');
  }
  if (/\ssem (lembrete|aviso|alarme)(?=[\s,.;!?])/i.test(t)) { remind = -1; t = t.replace(/,?\s(?:e\s)?sem (lembrete|aviso|alarme)/i, ' '); }
  const QTD = '(\\d+|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|dez|quinze|vinte|trinta|quarenta e cinco|meia)';
  const UN = '(minutos?|min|horas?|dias?|semanas?)';
  m = t.match(new RegExp(',?\\s(?:e\\s)?(?:(?:com\\s)?(?:um\\s)?(?:lembrete|aviso|alarme)|avisa-me|avisa me|lembra-me|lembra me)\\s(?:de\\s|com\\s)?' + QTD + '\\s' + UN + '(?:\\s(?:antes|de antecedência))?(?=[\\s,.;!?])', 'i'))
    || t.match(new RegExp(',?\\s(?:e\\s)?(?:com\\s)?' + QTD + '\\s' + UN + '\\s(?:antes|de antecedência)(?=[\\s,.;!?])', 'i'));
  if (m) {
    const q = sem(m[1]); const n = q === 'meia' ? 0.5 : q === 'um' || q === 'uma' ? 1 : (numero(q) || 1);
    const u = sem(m[2]); const mins = Math.round(n * (/^h/.test(u) ? 60 : /^d/.test(u) ? 1440 : /^s/.test(u) ? 10080 : 1));
    remind = LEMBRETES.map((x) => x[0]).filter((v) => v >= 0).reduce((best, v) => Math.abs(v - mins) < Math.abs(best - mins) ? v : best, 60);
    t = t.replace(m[0], ' ');
  }
  return { rest: t.replace(/\s+/g, ' ').trim(), repeat, remind, weekday };
}

// Intervalo de horas: "das 12 às 14", "das 12h às 14h", "entre as 9 e as 10 e meia", "das 3 às 5 da tarde".
const HTOK = '(?=(?:\\d{1,2}|uma|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quinze|dezasseis|dezassete|dezoito|dezanove|vinte|meio)\\b)';
function tiraIntervalo(original) {
  const re = new RegExp('(^|\\s)(?:das|da|entre\\s(?:as|às|a)|entre|desde\\s(?:as|às|a))\\s' + HTOK, 'i');
  if (!re.test(original)) { const h = tiraHora(original); return { start: h.time, end: null, rest: h.rest }; }
  const h1 = tiraHora(original.replace(re, '$1às '));
  if (!h1.time) { const h = tiraHora(original); return { start: h.time, end: null, rest: h.rest }; }
  const r1 = h1.rest.replace(new RegExp('(^|\\s)(?:at[ée]\\s(?:às|as|à|a|ao)|e\\s(?:as|às|a|ao)|a)\\s' + HTOK, 'i'), '$1às ');
  const h2 = tiraHora(r1);
  let start = h1.time, end = h2.time, rest = h2.time ? h2.rest : h1.rest;
  if (end) {
    const [sh, sm] = start.split(':').map(Number); const eh = Number(end.slice(0, 2));
    if (eh >= 12 && sh < 12 && sh + 12 < eh + (Number(end.slice(3)) > sm ? 1 : 0) && sh !== 0) start = pad(sh + 12) + ':' + pad(sm);
    if (end <= start) end = null;
  }
  return { start, end, rest };
}

// Hora dita por palavras ou números: "às 15h", "às 15:30", "às três da tarde", "ao meio-dia", "às 9 e meia".
const HNUM = { uma: 1, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quinze: 15, dezasseis: 16, dezassete: 17, dezoito: 18, dezanove: 19, vinte: 20, 'vinte e uma': 21, 'vinte e duas': 22, 'vinte e tres': 23 };
function tiraHora(original) {
  let t = ' ' + original + ' ';
  const sem = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let m = t.match(/\s(?:ao\s|a\s|à\s|as\s|às\s)?(meio[\s-]dia|meia[\s-]noite)(?=[\s,.;!?])/i);
  if (m) { const time = /dia/i.test(m[1]) ? '12:00' : '00:00'; return { time, rest: t.replace(m[0], ' ').replace(/\s+/g, ' ').trim() }; }
  m = t.match(/\s(?:às|as|a|à|pelas|pela)\s(\d{1,2}|vinte e (?:uma|duas|tr[eê]s)|uma|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quinze|dezasseis|dezassete|dezoito|dezanove|vinte)(?:\s?(?:[:h.]\s?(\d{2})|h(?:oras?)?|horas?))?(?:\s(?:e\s)?(meia|um quarto|quarto|\d{1,2}(?:\sminutos)?))?(?:\s(?:da|de)\s(manh[ãa]|tarde|noite|madrugada))?(?=[\s,.;!?])/i);
  if (!m) m = t.match(/\s(\d{1,2})[:h](\d{2})?(?:\s(?:da|de)\s(manh[ãa]|tarde|noite))?(?=[\s,.;!?])/i) && (() => { const x = t.match(/\s(\d{1,2})[:h](\d{2})?(?:\s(?:da|de)\s(manh[ãa]|tarde|noite))?(?=[\s,.;!?])/i); return [x[0], x[1], x[2], undefined, x[3]]; })();
  if (!m) return { time: null, rest: original.trim() };
  let h = /^\d+$/.test(m[1]) ? Number(m[1]) : HNUM[sem(m[1])];
  let min = m[2] ? Number(m[2]) : 0;
  if (m[3]) { const e = sem(m[3]); min = e === 'meia' ? 30 : /quarto/.test(e) ? 15 : (Number(e.match(/\d+/)?.[0]) || min); }
  const per = m[4] ? sem(m[4]) : '';
  if ((per === 'tarde' || per === 'noite') && h < 12) h += 12;
  if (h > 23 || min > 59 || h == null || Number.isNaN(h)) return { time: null, rest: original.trim() };
  return { time: pad(h) + ':' + pad(min), rest: t.replace(m[0], ' ').replace(/\s+/g, ' ').trim() };
}

// Tira o nome da Angel, saudações e pedidos de cortesia do início ("Angel, podes marcar…" -> "marcar…").
function limpa(o) {
  let t = String(o || '').trim();
  for (let i = 0; i < 4; i++) {
    const before = t;
    t = t.replace(/^(?:ol[áa]|hey|hei|ei|oi|ok|hello)?\s*,?\s*(?:[aâ]n[gj]el[aoes]?|[eé]n[gj]el|angie|anjo)\b\s*[,.!?]*\s*/i, '')
      .replace(/^(?:por favor|se faz favor|olha|ouve|diz-me|diz me|sabes|podes|pode|consegues|consegue|queria|quero que|gostava que|preciso que|preciso de|preciso)\s*,?\s+/i, '')
      .replace(/\s*,?\s*(?:por favor|se faz favor|obrigad[oa])\s*[.!]*$/i, '').trim();
    if (t === before) break;
  }
  return t || String(o || '').trim();
}

const VERBO_AGENDA = /^(?:marca(?:r|-me)?|agenda(?:r)?|regista(?:r)?|adiciona(?:r)?|acrescenta(?:r)?|p[õo]e|p[õo]r|mete(?:r)?|cria(?:r)?|guarda(?:r)?|anota(?:r)?|aponta(?:r)?)\b/i;
const PALAVRA_AGENDA = /\b(agenda|calend[aá]rio|evento|compromisso|reuni[ãa]o|consulta|jantar|almo[cç]o|encontro|marca[cç][ãa]o|entrevista|anivers[aá]rio|festa|viagem|voo|dentista|m[ée]dico|cabeleireiro|ginásio|ginasio)\b/i;

function lerEvento(original, dataDef = null) {
  const v = tiraDias(original), opc = tiraOpcoes(v.rest);
  const d0 = v.ate ? { date: v.de, rest: opc.rest } : tiraData(opc.rest);
  const h0 = tiraIntervalo(d0.rest);
  let title = h0.rest
    .replace(VERBO_AGENDA, ' ')
    .replace(/\b(?:n[ao]s?|para\s[ao]s?|à|a|ao)\s+(?:minha\s|meu\s)?(?:agenda|calend[aá]rio)\b/gi, ' ')
    .replace(/^\s*(?:um|uma)\s+(?:evento|compromisso|lembrete|marca[cç][ãa]o)\b/i, ' ')
    .replace(/^\s*(?:de|do|da|dos|das|que|para|com)\s+/i, ' ')
    .replace(/\s+(?:e|,)\s*$/i, ' ')
    .replace(/\s+/g, ' ').replace(/^[\s,:-]+|[\s,:-]+$/g, '').trim();
  title = title.replace(/^(?:um|uma)\s+/i, '');
  if (!title) return { erro: 'O que queres que marque? Diz, por exemplo: marca dentista amanhã das 15h às 16h.' };
  title = cap1(title);
  let d = d0.date;
  if (!d && opc.weekday != null) { d = new Date(); while (d.getDay() !== opc.weekday) d = addDays(d, 1); }
  const semDia = !d && !dataDef; d = d || dataDef || new Date(); const k = keyOf(d);
  const timed = !!h0.start;
  const ev = { title: title.slice(0, 160), date: k, start: h0.start || '', end: h0.end || '', allDay: !timed, remind: opc.remind ?? (timed ? 60 : 0), sound: true, repeat: opc.repeat || 'none', color: EV_COLORS[0], notes: 'Criado pela Angel.' };
  if (v.ate) { ev.until = keyOf(v.ate); ev.seguido = !timed && !opc.repeat; if (!opc.repeat) ev.repeat = 'daily'; }
  const n = v.ate ? Math.round((v.ate - v.de) / 864e5) + 1 : 1;
  const quando = v.ate ? diasDito(k, ev.until).replace('Do', 'do') : k === keyOf(new Date()) ? 'hoje' : k === keyOf(addDays(new Date(), 1)) ? 'amanhã' : nice(d);
  const horas = timed ? (h0.end ? ` das ${h0.start} às ${h0.end}` : ` às ${h0.start}`) : v.ate ? `, ${n} dias` : ', o dia inteiro';
  const lemb = ev.remind < 0 ? ' Sem lembrete.' : timed ? ` Lembrete ${lembreteLabel(ev.remind).toLowerCase()}, com som.` : ` Aviso-te às 9h${ev.remind ? ', ' + lembreteLabel(ev.remind).toLowerCase() : ''}${ev.seguido ? ', só para o primeiro dia' : ''}.`;
  const rep = ev.repeat !== 'none' && !ev.seguido ? ` Repete: ${repeteLabel(ev.repeat).toLowerCase()}.` : '';
  const hoje = semDia ? ' Como não disseste o dia, ' : '';
  return { resumo: `Agenda: ${title}, ${quando}${horas}.${lemb}${rep}`, date: d, ev, faz: async () => {
    await saveEvento(ev);
    window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
    return { text: `Marquei na agenda: ${title}, ${quando}${horas}.${lemb}${rep}${hoje && hoje + 'ficou para hoje.'}` };
  } };
}

async function lerMovimento(verbo, resto) {
  const { addMov, adivinhaCategoria, eur, DESPESAS, RECEITAS } = await import('./dinheiro.js');
  const kind = /^(recebi|ganhei|entrou|entraram)/i.test(verbo) ? 'receita' : 'despesa';
  let t = (' ' + resto + ' ').replace(/(\d)\s?(?:€|euros?)\s(?:e|com)\s(\d\d)(?=\s(?!€|euros?))/i, '$1,$2 €'); // «12 euros e 50»
  let mm = t.match(/\s(\d+(?:[.,]\d{1,2})?)\s?(?:€|euros?)?(?:\s(?:e|com)\s(\d{1,2})\s?(?:c[eê]ntimos?|cent))?(?=[\s,.;!?])/i);
  let v = null;
  if (mm) { v = Number(mm[1].replace(',', '.')) + (mm[2] ? Number(mm[2]) / 100 : 0); t = t.replace(mm[0], ' '); }
  else { mm = t.match(/\s((?:\w+\s(?:e\s)?){0,3}?\w+)\s(?:euros?|€)/i); const nn = mm ? numero(mm[1]) : null; if (nn) { v = nn; t = t.replace(mm[0], ' '); } }
  if (!v) return null;
  let ontem = 0; t = t.replace(/\s(anteontem|antes de ontem|ontem)(?=[\s,.;!?])/i, (x, w) => { ontem = /ante|antes/i.test(w) ? 2 : 1; return ' '; });
  let { date, rest } = tiraData(t);
  if (ontem) date = addDays(new Date(), -ontem);
  const desc = cap1(rest.replace(/\b(euros?|€)\b/gi, ' ').replace(/^\s*(?:n[oa]s?|em|de|d[oa]s?|com|para|pel[oa]s?|num|numa)\s+/i, '').replace(/^\s*(?:um|uma|o|a|os|as)\s+/i, '').replace(/\s+/g, ' ').trim());
  const cat = adivinhaCategoria(desc, kind);
  const cats = kind === 'receita' ? RECEITAS : DESPESAS;
  const c = cats.find((x) => x[0] === cat);
  const oque = `de ${eur(v)}${desc ? ' em «' + desc + '»' : ''}, na categoria ${c ? c[1] : 'Outros'}`;
  return { resumo: `${kind === 'receita' ? 'Receita' : 'Despesa'} ${oque}${date ? ', ' + nice(date) : ''}`, faz: async () => {
    await addMov({ kind, amount: v, desc, cat, date: date ? keyOf(date) : keyOf(new Date()) });
    window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['dinheiro'] } }));
    return { text: `${kind === 'receita' ? 'Registei a receita' : 'Registei a despesa'} ${oque}.` };
  } };
}
async function dinheiroInfo() {
  const { resumoMes, eur } = await import('./dinheiro.js');
  const r = await resumoMes();
  if (!r.des && !r.rec) return { text: 'Ainda não registaste nada este mês. Diz, por exemplo: «gastei 12 euros no almoço».', go: '#/dinheiro' };
  let t = `Este mês gastaste ${eur(r.des)}`;
  if (r.rec) t += ` e entraram ${eur(r.rec)}, por isso sobram ${eur(r.rec - r.des)}`;
  if (r.orcTot) t += `. Já usaste ${Math.round(r.des / r.orcTot * 100)}% do orçamento`;
  return { text: t + '.' };
}

async function concluirTarefa(txt) {
  const words = norm(txt).split(' ').filter((w) => w.length > 2 && !/^(tarefa|feita|feito|como|marca|conclui|terminei|acabei|esta|ja)$/.test(w));
  if (!words.length) return { text: 'Que tarefa terminaste? Diz, por exemplo: terminei a tarefa enviar faturas.' };
  const open = (await db.all('trabalho')).map(([, v]) => v).filter((t) => t.status !== 'done');
  const scored = open.map((t) => ({ t, s: words.filter((w) => norm(t.title).includes(w)).length })).filter((x) => x.s).sort((a, b) => b.s - a.s);
  if (!scored.length) return { text: 'Não encontrei essa tarefa nas tarefas por fazer.' };
  const t = scored[0].t; t.status = 'done'; t.doneDate = keyOf(new Date()); t.updated = new Date().toISOString();
  await db.set('trabalho', t.id, t);
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['trabalho'] } }));
  return { text: `Boa! Marquei como feita: ${t.title}.` };
}

async function tempo(n, dia) {
  const falta = dia ? Math.round((addDays(dia, 0) - addDays(new Date(), 0)) / 864e5) : /amanha/.test(n) ? 1 : 0, amanha = falta === 1;
  if (falta > 6) return { text: 'Só sei a previsão dos próximos 7 dias.' };
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=Europe%2FLisbon&forecast_days=7');
    const j = await r.json(); const i = falta;
    const TX = { 0: 'céu limpo', 1: 'pouco nublado', 2: 'parcialmente nublado', 3: 'nublado', 45: 'nevoeiro', 48: 'nevoeiro', 51: 'chuvisco', 53: 'chuvisco', 55: 'chuvisco', 61: 'chuva fraca', 63: 'chuva', 65: 'chuva forte', 80: 'aguaceiros', 81: 'aguaceiros', 82: 'aguaceiros fortes', 95: 'trovoada' };
    const c = TX[j.daily.weather_code[i]] || 'tempo variável';
    const chuva = j.daily.precipitation_probability_max[i];
    return { text: `${amanha ? 'Amanhã' : i ? cap1(nice(dia)) : 'Hoje'} em Lisboa: ${c}, entre ${Math.round(j.daily.temperature_2m_min[i])} e ${Math.round(j.daily.temperature_2m_max[i])} graus${chuva != null ? ', ' + chuva + '% de probabilidade de chuva' : ''}.${i ? '' : ' Agora estão ' + Math.round(j.current.temperature_2m) + ' graus.'}` };
  } catch (e) { return { falhou: true, text: 'Não consegui ver o tempo agora. Precisa de internet.' }; }
}

async function livrosInfo(n) {
  const books = (await db.all('livros')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v);
  const y = String(new Date().getFullYear());
  if (/(a ler|estou a ler|leitura atual)/.test(n)) { const a = books.filter((b) => b.status === 'a-ler'); return { text: a.length ? `Estás a ler ${lista(a.map((b) => '«' + b.title + '»'))}.` : 'Não tens nenhum livro em leitura. Escolhe o próximo na Biblioteca.' }; }
  const lidos = books.filter((b) => b.status === 'lido' && (b.end || '').startsWith(y)).length;
  const meta = Number(await db.get('settings', 'livros-meta')) || 12;
  return { text: `Este ano leste ${plural(lidos, 'livro', 'livros')} de ${meta}. ${lidos >= meta ? 'Meta cumprida!' : 'Faltam ' + (meta - lidos) + '.'}` };
}

async function igInfo(n) {
  const all = await db.all('instagram');
  if (/seguidor/.test(n)) { const c = all.filter(([k]) => String(k).startsWith('conta:')).map(([, v]) => v).sort((a, b) => a.date.localeCompare(b.date)); const l = c[c.length - 1]; return { text: l ? `Tens ${Number(l.followers).toLocaleString('pt-PT')} seguidores, segundo o último registo (${fromKey(l.date).getDate()} de ${MESES[fromKey(l.date).getMonth()]}).` : 'Ainda não registaste seguidores. Faz isso no Instagram, separador Números.' }; }
  const hoje = keyOf(new Date());
  const up = all.filter(([k]) => !String(k).includes(':')).map(([, v]) => v).filter((p) => p.date >= hoje && p.status !== 'Publicado').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!up.length) return { text: 'Não tens publicações agendadas.' };
  const p = up[0]; const d = fromKey(p.date);
  return { text: `A próxima publicação é ${p.date === hoje ? 'hoje' : nice(d)}${p.time ? ' às ' + p.time : ''}: ${p.kind || 'publicação'}${p.caption ? ', «' + p.caption.slice(0, 80) + '»' : ''}. Está em ${String(p.status || '').toLowerCase()}.` };
}

const AJUDA = 'Sou a Angel. Diz-me «bom dia» e faço o resumo da manhã. Podes pedir-me: «o que tenho hoje» ou amanhã; «marca dentista amanhã às 15h» na agenda; «nova tarefa enviar faturas na sexta, urgente»; «terminei a tarefa enviar faturas»; «lembra-me de ligar à mãe no dia 20»; «lembra-te que a chave suplente está na gaveta», e mais tarde «onde está a chave suplente»; «hoje pesei 92 vírgula 5»; «quanto tinha de colesterol na última análise»; «o médico disse para repetir a análise daqui a seis meses»; «bebi dois copos de água»; «dormi 7 horas e meia»; «caminhei 20 minutos», e «anula» se me enganar; «começa foco de 25 minutos»; «que tempo vai fazer amanhã»; «próximo feriado»; «próximos aniversários»; «próxima publicação»; «quantos seguidores tenho»; «quantos livros li»; «quem são os atores do Titanic»; «eu sou do Sporting», e depois «quando jogamos» ou «ganhámos»; «qual é a capital da Austrália»; «um restaurante no Chiado» ou «onde posso beber um copo»; «como correu a semana» ou o mês; «gostei do restaurante tal», para o sugerir primeiro; «põe leite e ovos nas compras»; «muda o dentista para quinta às 10h»; «apaga a reunião de amanhã»; «marca férias do dia 3 ao dia 10»; «quando jogamos em hóquei»; ou várias coisas de uma vez, e eu mostro-te antes de fazer; «abre o calendário»; «modo ecrã»; «modo escuro». Para me chamares sem tocar, diz «Olá Angel».';

// «Bom dia»: tempo, agenda, tarefas, aniversários, episódios e contactos, dito de seguida.
export async function resumoManha(agora = new Date()) {
  const nome = (await db.get('settings', 'nome')) || ''; const h = agora.getHours();
  const p = [`${h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'}${nome ? ', ' + nome : ''}! Hoje é ${nice(agora)}.`];
  // Sem internet, ou se demorar, o resumo segue sem o tempo.
  const t = await Promise.race([tempo(''), new Promise((ok) => setTimeout(ok, 5000, null))]); if (t && !t.falhou) p.push(t.text);
  p.push((await resumoDia(agora)).text);
  const fam = (await db.all('familia')).map(([, c]) => c); const perto = [];
  for (let i = 1; i <= 7; i++) { const d = addDays(agora, i); fam.filter((c) => c && c.bMonth === d.getMonth() + 1 && c.bDay === d.getDate()).forEach((c) => perto.push(`${c.name} ${i === 1 ? 'amanhã' : 'a ' + d.getDate() + ' de ' + MESES[d.getMonth()]}`)); }
  if (perto.length) p.push(`${perto.length === 1 ? 'Faz anos' : 'Fazem anos'} ${lista(perto.slice(0, 3))}.`);
  try {
    const { novosEpisodios } = await import('./episodios.js');
    const eps = novosEpisodios((await db.all('cinema')).filter(([c]) => String(c).startsWith('sv:')).map(([, x]) => x), agora).filter((e) => e.k === keyOf(agora));
    if (eps.length) p.push(`Sai hoje episódio novo de ${lista([...new Set(eps.map((e) => e.x.name))].slice(0, 3))}.`);
    const falar = (await (await import('./familia.js')).contactosAtrasados()).slice(0, 2); if (falar.length) p.push(`Está na altura de falares com ${lista(falar.map((x) => x.c.name))}.`);
  } catch (e) { /* o resto do resumo já está feito */ }
  return { text: p.join(' '), go: null };
}

const eTarefa = (o) => o.match(/^(?:cria(?:r)?|adiciona(?:r)?|acrescenta(?:r)?|nova|novo|p[õo]e|mete|regista(?:r)?)\s(?:uma\s|a\s|um\s)?(?:nova\s)?tarefa\s*(?:para\s|de\s|:)?\s*(.*)$/i) || o.match(/^tarefa\s*:?\s*(.+)$/i) || o.match(/^tenho de\s(.+)$/i);
const eAgenda = (o) => (VERBO_AGENDA.test(o) && (PALAVRA_AGENDA.test(norm(o)) || !!tiraIntervalo(o).start || !!tiraData(o).date)) || /^(marca|marcar|agenda|agendar)\b/i.test(o);
const eLembrete = (o) => o.match(/^(?:lembra-me|lembra me|lembrar-me|lembra|lembrete|nota|anota(?:r)?|post-?it|cola(?:r)? um post-?it)\s*(?:de\s|que\s|:)?\s*(.*)$/i);
// O que vg-varios.js precisa para ler uma frase com vários pedidos.
export const LER = { eTarefa, eAgenda, eLembrete, lerTarefa, lerEvento, lerPostit, lerMovimento, tiraData, tiraDias, tiraIntervalo, tiraOpcoes, numero, norm, addDays, nice };

const SABE = [
  [/\b(basquetebol|basquete|basket|hoquei|andebol|voleibol|volei)\b/, './vg-modal.js', 'falaModal'],
  [/\b(joga|jogam|jogou|jogos?|selecao|classificacao|tabela|lugar|pontos|posicao|ficou|resultado|ganhou|perdeu|empatou|venceu|correu|acabou|lidera|frente|primeiro|como (esta|vai|foi)|quanto (esta|vai|foi))\b/, './vg-jogos.js', 'falaJogo'],
  [/\b(at(or|riz)(es)?|act(or|riz)(es)?|elenco|protagonistas?|realizou|dirigiu|realizador|realizadora|filme|serie|telenovela|novela|minisserie|documentario|que ano|quando|dura|demora|duracao|nota|trata|fala|historia|sobre o que)\b/, './vg-filmes.js', 'falaFilme'],
  [/\b(capita(l|is)|habitantes|populacao|pessoas|moeda|dinheiro|linguas?|idiomas?|fala|falam|area|superficie|quadrados|tamanho|fronteiras?|vizinhos|presidente|ministr[oa]|onde|continente|fala-me|conta-me|sabes|informac\w+)\b/, './vg-paises.js', 'falaPais'],
  [/\b(restaurantes?|jantar|almocar|comer|marisqueira|pizzaria|hamburgueria|tascas?|bar|bares|copos?|cerveja|cocktails?|outr[oa]s?|mais)\b/, './vg-sair.js', 'falaSair']
];

/** Responde a uma frase. Se for a continuação da anterior («e amanhã?»), completa-a primeiro. */
export async function responder(frase) {
  const m = await import('./vg-conversa.js'), fl = await import('./vg-falhas.js'), o = limpa(frase);
  const nao = await fl.falaFalhas(o); if (nao) { await (await import('./vg-varios.js')).falaVarios(o, LER); return nao; } // uma pergunta que estivesse por confirmar fica sem efeito
  const f = m.continua(o) || o, r = await responderUma(f);
  m.lembra(f, r); if (r?.privado) return r; fl.lembraFrase(o, r);
  if (r?.unknown && await fl.juntaFalha(o).catch(() => false)) r.text += ' A frase ficou na lista do que não percebi.';
  return r;
}
async function responderUma(frase) {
  let o = limpa(frase);
  let n = norm(o);
  if (!n) return { text: 'Sim? Diz o que precisas. Por exemplo: o que tenho hoje.' };
  OPTS = await calOpts();

  // Um pedido de ajuda nunca vai à IA de fora nem fica escrito em lado nenhum.
  if ((await import('./gold-regras.js')).eCrise(o)) return { text: 'Obrigado por me dizeres isto. O que sentes é importante. Liga agora 1411: é a linha de prevenção do suicídio, é gratuita e atende a qualquer hora. Se estás em perigo neste momento, liga 112.', go: null, privado: true, links: [{ t: 'Ligar 1411', h: 'tel:1411', forte: true }, { t: 'Ligar 112', h: 'tel:112' }] };
  // «O médico disse que…»: vai para o Goal 80, cifrado. Enquanto a pessoa conta, tudo o que diz é para lá.
  const cons = await (await import('./vg-consulta.js')).falaConsulta(o, LER); if (cons) return { ...cons, privado: true };
  // «Quanto tinha de colesterol?»: os valores das análises nunca saem do aparelho.
  const vl = await (await import('./vg-valores.js')).falaValores(o); if (vl) return vl;
  // «Lembra-te que…», «onde está…», «esquece…»: a memória da Angel vem antes de tudo, para isto nunca sair do aparelho.
  const mem = await (await import('./vg-memoria.js')).falaMemoria(o, LER); if (mem?.text) return mem; if (mem) { o = mem.frase; n = norm(o); }
  // Vários pedidos na mesma frase, o «sim» que os confirma e as Compras. Vem primeiro: um «sim» só vale para a pergunta que acabou de ser feita.
  const vr = await (await import('./vg-varios.js')).falaVarios(o, LER); if (vr) return vr;
  const pq = o.match(/^(?:procura|pesquisa|encontra|procurar|pesquisar)(?:\s(?:por|o|a|os|as|pelo|pela))?\s+(.+)$/i);
  if (pq) { const q = pq[1].replace(/[.!?]+$/, ''); setTimeout(() => window.dispatchEvent(new CustomEvent('fp-pesquisa', { detail: q })), 900); return { text: 'A procurar «' + q + '».' }; }
  if (/(\bajuda\b|ajuda-me|o que (e que )?(sabes|consegues|podes) fazer|que (comandos|coisas) (sabes|conheces|percebes)|como (e que )?funcionas|o que fazes|comandos)/.test(n)) return { text: AJUDA };
  if (/^(ola )?bom dia\b/.test(n) && n.split(' ').length <= 4 || /resumo (falado )?da manha/.test(n)) { localStorage.setItem('fp-manha', keyOf(new Date())); return resumoManha(); }
  if (/^(ola|bom dia|boa tarde|boa noite|ei|hey|oi|viva)\b/.test(n) && n.split(' ').length <= 3) {
    const nome = (await db.get('settings', 'nome')) || '';
    const h = new Date().getHours();
    return { text: `${h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'}${nome ? ', ' + nome : ''}! Em que posso ajudar?` };
  }
  if (/(como te chamas|quem es tu|qual e o teu nome)/.test(n)) return { text: 'Chamo-me Angel. Sou a tua assistente no FortyPlanner.' };
  if (/^(obrigad|valeu|fixe|perfeito|esta bem|ok obrigad)/.test(n)) return { text: 'De nada. Estou aqui quando precisares. É só dizeres «Olá Angel».' };
  // Peso, água, sono e caminhada: percebe-se aqui, para nunca ir parar à IA de fora.
  if (/\b(pesei|peso|balanca|agua|dormi|caminhei|andei|passeei|anula|desfaz|engano|enganei-me)\b/.test(n)) { const r = await (await import('./vg-corpo.js')).falaCorpo(o); if (r) return r; }
  if (/\b(gostei|gosto|adorei|adoro|detestei|odiei|favorit[oa]s?|preferid[oa]s?|esquece|apaga|tira|remove|nunca mais|meus (restaurantes|bares|sitios)|nao (me )?(quero|sugiras|recomendes|voltes|digas))\b/.test(n)) { const r = await (await import('./vg-gosto.js')).falaGosto(o); if (r) return r; }
  // «Eu sou do Sporting», «quando jogamos», «a minha equipa»: troca pelo nome do clube e segue.
  let pgs = [o], np = n;
  if (/\b(sou|torco|apoio|sporting|oriental|benfica|porto|braga|equipas?|clubes?|jogamos|ganhamos|perdemos|empatamos|ficamos|estamos|vamos|(nosso|meu) proximo jogo)\b/.test(n)) { const r = await (await import('./vg-clube.js')).falaClube(o); if (r?.text) return r; if (r) { pgs = r.frases; np = norm(pgs[0]); } }
  // Perguntas do dia a dia com fontes certas (a IA às vezes inventa): futebol, filmes e séries, países, sítios para sair.
  for (const [re, f, nome] of SABE) if (re.test(np)) { const fala = (await import(f))[nome], r = pgs.length > 1 ? (await import('./vg-clube.js')).juntaClubes(await Promise.all(pgs.map((x) => fala(x)))) : await fala(pgs[0]); if (r) { HIST.push({ r: 'u', t: o }, { r: 'a', t: r.text }); return r; } }
  if (/(que horas|horas sao)/.test(n)) { const d = new Date(); return { text: `São ${pad(d.getHours())}:${pad(d.getMinutes())}.` }; }
  if (/(que dia e hoje|que data|dia e hoje|em que dia estamos|que dia e amanha)/.test(n)) return { text: /amanha/.test(n) ? `Amanhã é ${nice(addDays(new Date(), 1))}.` : `Hoje é ${nice(new Date())} de ${new Date().getFullYear()}.` };
  if (/(modo ecra|ecra da tv|painel da tv|modo tv)/.test(n)) {
    if (/(sai|fecha|desliga)/.test(n)) { document.querySelector('#ec-x')?.click(); return { text: 'Saí do modo Ecrã.', go: null }; }
    import('./ecra.js').then((m) => m.openEcra());
    return { text: 'Modo Ecrã ligado. Os ecrãs vão rodando sozinhos.', go: null };
  }
  if (/(tempo|chover|chuva|chove|temperatura|calor|frio|graus|meteorologia)/.test(n) && !/(foco|temporizador|minutos de)/.test(n)) { const r = await tempo(n, tiraData(o).date); HIST.push({ r: 'u', t: o }, { r: 'a', t: r.text }); return r; }
  if (/^(?:o )?que (?:e que )?(?:levo|devo levar|tenho de levar|preciso de levar|e preciso levar|hei de levar)\b.*\b(?:consulta|medic[oa]|doutora?)\b|\bperguntas (?:para|a fazer) (?:n?a |ao |n?o )?(?:consulta|medic[oa]|doutora?)\b/.test(n)) return { text: 'Está tudo no Goal 80: as perguntas por fazer e os exames para levar. Vou abrir.', go: '#/gold/levar' };
  if (/feriado/.test(n) && !/(tarefa|lembra|marca)/.test(n)) return { text: proximoFeriado(), go: null };
  if (/(aniversario|faz anos|fazem anos)/.test(n) && !/(tarefa|lembra|marca|agenda)/.test(n)) return { text: await aniversarios() };
  if (/(seguidor|proxima publicacao|proximo post|proxima foto|proximo reel|o que publico)/.test(n)) return igInfo(n);
  if (/(livro|livros|a ler)/.test(n) && /(quantos|li\b|lidos|estou a ler|a ler|meta)/.test(n) && !/(marca|tarefa)/.test(n)) return livrosInfo(n);

  // Revisão: "como correu a semana", "resumo do mês", "abre a revisão da semana passada"
  const rv = n.match(/^(?:(?:abre|mostra|diz|faz|quero ver|ver)(?:-me)? )?(?:a |o )?(?:minha |meu )?(?:revisao|resumo|balanco) (?:da|do|desta|deste) (semana|mes)\b|^como (?:correu|foi|esta a correr) (?:a |o |esta |este )?(?:minha |meu )?(semana|mes)\b/);
  if (rv) { const tipo = rv[1] || rv[2]; const m = await import('./rev-dados.js'); const antes = /passad[ao]|anterior/.test(n); return { text: await m.falaRevisao(tipo, antes), go: antes ? null : '#/revisao/' + tipo }; }

  // Dinheiro: "gastei 12 euros no almoço", "paguei 45,30 de supermercado", "recebi 1200 do salário", "quanto gastei este mês"
  if (/(quanto (e que )?gastei|quanto gastei|gastos do mes|quanto me sobra|como estao as contas|quanto ganhei)/.test(n)) return dinheiroInfo();
  const mv = o.match(/^(gastei|paguei|comprei|recebi|ganhei|entrou|entraram)\b\s*(.*)$/i);
  if (mv && /\d|\b(um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|vinte|trinta|cinquenta|cem)\b/i.test(mv[2])) { const r = await lerMovimento(mv[1], mv[2]); if (r) return faz(r); }

  // Tarefas
  if (/^(terminei|acabei|conclui|ja fiz|fiz)\b|marca(r)? (a tarefa )?.*como feit[ao]|tarefa .*(feita|concluida)/.test(n)) return concluirTarefa(o);
  let m = eTarefa(o);
  if (m) return faz(lerTarefa(m[1]));

  // Agenda: "marca na minha agenda dentista amanhã às 15h", "agenda reunião com o Rui na sexta às 10"
  const temHora = !!tiraIntervalo(o).start;
  if (eAgenda(o)) return faz(lerEvento(o));
  m = eLembrete(o);
  if (m) return faz(tiraIntervalo(m[1]).start ? lerEvento(m[1]) : lerPostit(m[1]));

  if (/(foco|temporizador|pomodoro|concentra)/.test(n)) {
    if (/(pausa|para\b|parar|pare|desliga|stop|acaba)/.test(n)) return { text: pauseFoco() ? 'Foco em pausa. Diz «continua o foco» quando quiseres.' : 'O temporizador não estava a correr.' };
    const min = numero(n.replace(/foco|temporizador|pomodoro/g, ''));
    const mins = startFoco(min && min <= 60 ? min : null);
    return { text: `Bom foco! Temporizador a correr: ${plural(mins, 'minuto', 'minutos')}. Eu aviso quando acabar.`, go: null };
  }
  if (/modo (escuro|noturno|noite)/.test(n)) { applyAspeto({ ...getAspeto(), modo: 'escuro' }); return { text: 'Modo escuro ligado.' }; }
  if (/modo (claro|dia)/.test(n)) { const a = getAspeto(); if (a.estilo === 'nexus' || a.estilo === 'brasa') return { text: 'O estilo ' + (a.estilo === 'nexus' ? 'Nexus' : 'Brasa') + ' só existe em escuro. Muda o estilo no Personalizar.' }; applyAspeto({ ...a, modo: 'claro' }); return { text: 'Modo claro ligado.' }; }
  if (/modo automatico/.test(n)) { applyAspeto({ ...getAspeto(), modo: 'auto' }); return { text: 'O modo segue agora o do aparelho.' }; }

  if (/(o que tenho|que tenho|resumo|agenda|o meu dia|planos|tenho alguma coisa|tenho algo|o que ha|o que se passa)/.test(n)) {
    const dd = tiraData(o).date;
    const d = dd || (/depois de amanha/.test(n) ? addDays(new Date(), 2) : /amanha/.test(n) ? addDays(new Date(), 1) : new Date());
    return resumoDia(d);
  }
  const sec = n.match(/(?:^|\s)(inicio|painel|diario|instagram|trabalho|tarefas|familia|contactos|saude|gold|goal|golo? 80|pilates|treinador|oppo|criar|guiao|herois|podcast|calendario|revisao|filmes|series|cinema|personalizar|livros|biblioteca|dinheiro|financas|despesas)(?:\s|$)/);
  if (sec && (/(abre|abrir|vai|ir|mostra|leva|entra|quero ver|ver)/.test(n) || n.split(' ').length <= 2)) {
    const [r, label] = SECCOES[sec[1]];
    return { text: `A abrir ${label}.`, go: '#/' + r };
  }
  // Uma frase com hora marcada é quase sempre um compromisso: "reunião com o Rui amanhã às 10".
  if (temHora) return faz(lerEvento(o));
  if (/^(estou|vou|tenho|tiro)\b.*\bferias\b|^ferias\b/.test(n) && tiraDias(o).ate) return faz(lerEvento(o.replace(/^.*?f[ée]rias/i, 'Férias')));
  return perguntaIA(/\b(equipas?|clubes?)\b/.test(n) ? await (await import('./vg-clube.js')).nomeiaClube(o) : o);
}

// ---------- quando não sabe: pergunta a um modelo grátis, OpenRouter ou NVIDIA (função planner-angel no Supabase) ----------
const HIST = [];
const naoSei = (o, dica) => ({ text: `Ainda não sei responder a «${o}».${dica ? ' ' + dica : ''} Experimenta: «o que tenho hoje», «marca dentista amanhã às 15h» ou «nova tarefa enviar faturas». Diz «ajuda» para a lista toda.`, unknown: true });

export async function perguntaIA(o) {
  if (localStorage.getItem('fp-voz-ia') === '0') return naoSei(o);
  try {
    const r = await callFunction('planner-angel', { q: o, hist: HIST.slice(-6), hoje: new Date().toLocaleString('pt-PT', { dateStyle: 'full', timeStyle: 'short' }) });
    const texto = (r && r.texto || '').trim();
    if (!texto) return naoSei(o);
    HIST.push({ r: 'u', t: o }, { r: 'a', t: texto });
    while (HIST.length > 12) HIST.shift();
    return { text: texto, ia: true };
  } catch (e) {
    if (e.status === 401) return naoSei(o, 'Para eu pensar com a inteligência grátis, entra primeiro na Sincronização.');
    if (e.status === 503) return naoSei(o, 'Falta guardar a chave grátis do OpenRouter no Supabase.');
    if (e.status === 424) return naoSei(o, 'A chave guardada no Supabase não foi aceite. Cria uma nova e volta a guardá-la.');
    if (e.status === 429) return naoSei(o, 'Já fiz muitas perguntas à inteligência por agora. Tenta daqui a pouco.');
    return naoSei(o, 'Não consegui falar com a inteligência neste momento.');
  }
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

  // Ecrã inteiro ao estilo holograma: esfera de partículas, onda de voz e legendas. Nada mais à vista.
  let rings = '';
  [[46, '0 6 40 14', 60], [41, '120 30', 90], [36, '2 10', 140], [31, '60 8 6 8', 110]].forEach(([r, dash, dur], i) => {
    rings += `<circle cx="50" cy="50" r="${r}" stroke-dasharray="${dash}" style="--d:${dur}s;--dir:${i % 2 ? 'reverse' : 'normal'}"/>`;
  });
  const dlg = document.createElement('dialog');
  dlg.className = 'voz'; dlg.setAttribute('aria-label', 'Angel, assistente de voz');
  dlg.innerHTML = `
    <div class="voz-hud">
      <div class="voz-top">
        <button type="button" class="voz-ico" data-t="kbd" aria-label="Escrever em vez de falar"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1M9 10h1M12 10h1M15 10h1M18 10h0M7 14h10"/></svg></button>
        <button type="button" class="voz-ico" data-t="cfg" aria-label="Definições da Angel"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg></button>
        <span class="spacer"></span>
        <button type="button" class="voz-ico" data-t="close" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="voz-stage">
        <svg class="voz-rings" viewBox="0 0 100 100" aria-hidden="true">${rings}<path d="M50 2v6M50 92v6M2 50h6M92 50h6"/></svg>
        <canvas class="voz-canvas" aria-hidden="true"></canvas>
        <button type="button" class="voz-sphere" aria-label="Carrega para falar com a Angel"><span>ANGEL</span></button>
      </div>
      <p class="voz-heard" id="voz-heard"></p>
      <p class="voz-caption" id="voz-caption" aria-live="polite"></p>
      <nav class="voz-links" id="voz-links" hidden></nav>
      <div class="voz-state"><i></i><span id="voz-st">PRONTA</span><b class="voz-eq" aria-hidden="true">${'<em></em>'.repeat(14)}</b></div>
      <form class="voz-form" autocomplete="off" hidden>
        <input name="q" maxlength="300" placeholder="Escreve à Angel…" aria-label="Escrever à Angel">
        <button class="voz-send" type="submit" aria-label="Enviar">➜</button>
      </form>
      <div class="voz-cfg" hidden>
        <label><input type="checkbox" id="voz-speak"> Responder em voz alta <span id="voz-novoice"></span></label>
        <label><input type="checkbox" id="voz-wake"> Ativar com a voz: «Olá Angel» (com a app aberta e o ecrã ligado)</label>
        <label><input type="checkbox" id="voz-ia"> Quando não souber, perguntar à inteligência grátis</label>
        <button type="button" class="voz-mem" id="voz-mem">Ver o que me pediste para guardar</button>
        <button type="button" class="voz-mem" id="voz-falhas">Ver o que não percebi</button>
        <label id="voz-voice-row">Voz <select id="voz-voice"></select></label>
        <p class="voz-tips">Experimenta: ${EXEMPLOS.slice(0, 4).map((e) => '«' + esc(e) + '»').join(' · ')}</p>
      </div>
    </div>`;
  document.body.appendChild(dlg);

  const $ = (s) => dlg.querySelector(s);
  const hud = $('.voz-hud'); const status = $('#voz-st'); const heard = $('#voz-heard'); const caption = $('#voz-caption');
  const speakBox = $('#voz-speak');
  speakBox.checked = localStorage.getItem('fp-voz-falar') !== '0';
  $('#voz-mem').addEventListener('click', () => { $('.voz-cfg').hidden = true; tratar('o que te pedi para guardar'); });
  $('#voz-falhas').addEventListener('click', async () => { $('.voz-cfg').hidden = true; conversa = false; pedido++; if (listening && rec) { parei = true; rec.stop(); } (await import('./vg-falhas.js')).abreFalhas(); });
  speakBox.addEventListener('change', () => localStorage.setItem('fp-voz-falar', speakBox.checked ? '1' : '0'));
  let state = 'idle';
  const ST = { idle: 'PRONTA', listening: 'A OUVIR', thinking: 'A PENSAR', speaking: 'A FALAR' };
  const setState = (s, msg) => { state = s; hud.dataset.state = s; status.textContent = msg || ST[s]; };
  const sel = $('#voz-voice');
  const paintVoice = () => {
    $('#voz-novoice').textContent = vozPT ? '' : '(este aparelho não tem voz de Portugal; instala-a nas definições de voz do sistema)';
    $('#voz-voice-row').hidden = vozesPT.length < 2;
    sel.innerHTML = vozesPT.map((v) => `<option value="${esc(v.name)}"${v === vozPT ? ' selected' : ''}>${esc(v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*-\s*Portuguese.*$/i, ''))}</option>`).join('');
  };
  sel.addEventListener('change', () => { vozPT = vozesPT.find((v) => v.name === sel.value) || vozPT; localStorage.setItem('fp-voz-voz', vozPT ? vozPT.name : ''); falar('Olá, sou a Angel.'); });
  window.addEventListener('fp-vozes', paintVoice);

  // ---- Legendas: as palavras aparecem à medida que a Angel fala; a atual fica em ciano ----
  let capTimer = 0;
  const legenda = (txt) => {
    clearInterval(capTimer);
    const words = txt.split(/\s+/).filter(Boolean);
    caption.classList.toggle('longa', words.length > 28);
    caption.innerHTML = words.map((w) => `<span>${esc(w)}</span>`).join(' ');
    const spans = [...caption.children];
    let i = 0;
    const show = (n) => { spans.forEach((s, j) => { s.className = j < n ? 'on' : ''; }); if (spans[n - 1]) spans[n - 1].className = 'on now'; };
    return {
      step: (charIndex) => { let c = 0; let n = 0; for (const w of words) { if (c > charIndex) break; c += w.length + 1; n++; } i = Math.max(i, n); show(i); bump(); },
      auto: (ms) => { capTimer = setInterval(() => { i++; show(i); bump(); if (i >= spans.length) clearInterval(capTimer); }, ms); },
      all: () => { clearInterval(capTimer); spans.forEach((s) => { s.className = 'on'; }); }
    };
  };

  // ---- Esfera de partículas + onda (canvas, ao ritmo do ecrã) ----
  const cv = $('.voz-canvas'); const folha = solta(cv); const ctx = folha.getContext('2d');
  const N = 900; const pts = [];
  for (let k = 0; k < N; k++) { const y = 1 - (k / (N - 1)) * 2; const r = Math.sqrt(1 - y * y); const th = k * 2.399963; pts.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
  let amp = 0.08; let ampT = 0.08; let kick = 0; let rot = 0; let raf = 0; let last = 0; let W = 0; let H = 0; let dpr = 1;
  const bump = () => { kick = Math.min(1, kick + 0.55); };
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resize = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; folha.width = Math.round(W * dpr); folha.height = Math.round(H * dpr); };
  const frame = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const base = { idle: 0.06, listening: 0.3, thinking: 0.16, speaking: 0.32 }[state];
    const jitter = state === 'listening' ? Math.random() * 0.35 : 0;
    ampT = base + jitter + kick * 0.5; kick *= Math.pow(0.04, dt);
    amp += (ampT - amp) * Math.min(1, dt * 9);
    rot += dt * (reduce ? 0.05 : (state === 'thinking' ? 1.4 : 0.32 + amp * 0.6));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2; const cy = H / 2; const R = Math.min(W * 0.36, H * 0.34) * (1 + amp * 0.05);
    // brilho
    const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.9);
    g.addColorStop(0, `rgba(90,190,255,${0.32 + amp * 0.35})`); g.addColorStop(0.45, `rgba(40,120,255,${0.12 + amp * 0.15})`); g.addColorStop(1, 'rgba(10,30,80,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // onda horizontal fina que atravessa o globo (espelhada)
    const time = t / 1000;
    const waveY = (x, sgn) => {
      const u = (x - cx) / (W * 0.46); const env = Math.exp(-u * u * 1.6);
      const n = Math.sin(x * 0.05 + time * 7) * 0.55 + Math.sin(x * 0.13 - time * 12) * 0.3 + Math.sin(x * 0.021 + time * 2.6) * 0.45;
      return cy + sgn * (1.5 + Math.abs(n) * R * (0.12 + amp * 0.55)) * env;
    };
    ctx.globalCompositeOperation = 'lighter';
    for (const [lw, al] of [[6, 0.10], [1.4, 0.85]]) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) ctx.lineTo(x, waveY(x, -1));
      for (let x = W; x >= 0; x -= 3) ctx.lineTo(x, waveY(x, 1));
      ctx.closePath();
      ctx.fillStyle = `rgba(70,200,255,${al * 0.35})`; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = `rgba(110,225,255,${al})`; ctx.stroke();
    }
    // globo: corpo luminoso
    const body = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.05, cx, cy, R);
    body.addColorStop(0, `rgba(170,235,255,${0.55 + amp * 0.3})`); body.addColorStop(0.55, 'rgba(50,150,255,0.38)'); body.addColorStop(1, 'rgba(30,110,240,0.55)');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
    // malha (meridianos e paralelos) a rodar
    const ca = Math.cos(rot); const sa = Math.sin(rot); const tilt = 0.38; const ct = Math.cos(tilt); const st = Math.sin(tilt);
    const proj = (X, Y, Z) => { const x = X * ca - Z * sa; const z1 = X * sa + Z * ca; return [cx + x * R, cy + (Y * ct - z1 * st) * R, Y * st + z1 * ct]; };
    ctx.lineWidth = 0.8;
    const seg = (pts3) => { for (let i = 1; i < pts3.length; i++) { const [x1, y1, z1] = pts3[i - 1]; const [x2, y2, z2] = pts3[i]; const d = ((z1 + z2) / 2 + 1) / 2; ctx.strokeStyle = `rgba(190,240,255,${0.06 + d * 0.5})`; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); } };
    for (let m = 0; m < 12; m++) { const ph = m * Math.PI / 6; const arr = []; for (let la = -90; la <= 90; la += 10) { const r = la * Math.PI / 180; arr.push(proj(Math.cos(r) * Math.cos(ph), Math.sin(r), Math.cos(r) * Math.sin(ph))); } seg(arr); }
    for (let la = -60; la <= 60; la += 20) { const r = la * Math.PI / 180; const arr = []; for (let lo = 0; lo <= 360; lo += 12) { const q = lo * Math.PI / 180; arr.push(proj(Math.cos(r) * Math.cos(q), Math.sin(r), Math.cos(r) * Math.sin(q))); } seg(arr); }
    // partículas (rede)
    for (let k = 0; k < N; k++) {
      const pp = pts[k]; const [sx0, sy0, z] = proj(pp[0], pp[1], pp[2]);
      const wob = 1 + amp * 0.05 * Math.sin(k * 1.7 + time * 6);
      const d = (z + 1) / 2;
      const sx = cx + (sx0 - cx) * wob; const sy = cy + (sy0 - cy) * wob;
      const a = 0.08 + d * 0.75; const sz = 0.5 + d * 1.4;
      ctx.fillStyle = `rgba(215,248,255,${a})`;
      ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
    }
    // aro brilhante
    ctx.save(); ctx.shadowColor = 'rgba(90,210,255,0.95)'; ctx.shadowBlur = 24 + amp * 30;
    ctx.lineWidth = 2; ctx.strokeStyle = `rgba(170,240,255,${0.7 + amp * 0.3})`; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke(); ctx.restore();
    // núcleo
    const c2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.55);
    c2.addColorStop(0, `rgba(200,240,255,${0.18 + amp * 0.3})`); c2.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, 6.2832); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    raf = pede(frame);
  };
  const animStart = () => { if (raf) return; resize(); last = 0; raf = pede(frame); };
  const animStop = () => { larga(raf); raf = 0; };
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (dlg.open) resize(); }).observe(cv);
  else window.addEventListener('resize', () => { if (dlg.open) resize(); });

  let rec = null; let listening = false;
  let byWake = false; let autoClose = 0;
  // ---- Ativar com a voz («Olá Angel»): ouve em contínuo só enquanto a app está aberta e visível ----
  const WAKE_RX = /^[\s\S]*?(?:^|[\s,.!?])(?:(?:(?:ol[áa]|ol[ée]|hey|hei|ei|oi|ok|hello|al[ôo])\s*,?\s*)?(?:[aâ]n[gj]el(?:a|e|o|s)?|[eé]n[gj]el|[aâ]nj[ae]l|angie)|(?:ol[áa]|hey|ei|oi|hello)\s*,?\s*anjo)(?=$|[\s,.!?])[\s,.!?]*/i;
  // Ligado de origem (pedido do utilizador): só fica desligado se ele o desligar.
  let wakeOn = !!SR && localStorage.getItem('fp-voz-wake') !== '0';
  let wakeRec = null; let wakeTimer = 0;
  let conversa = false; let silencios = 0; let dorme = false; let parei = false; // conversa: depois de responder, continua a ouvir; dorme: calou-se, à espera de «Olá Angel»
  const wakeStop = () => {
    clearTimeout(wakeTimer);
    if (wakeRec) { const r = wakeRec; wakeRec = null; r.onend = null; r.onerror = null; try { r.abort(); } catch { /* já parado */ } }
    btn.classList.remove('wake');
  };
  const wakeStart = () => {
    if (!wakeOn || wakeRec || listening || (dlg.open && !dorme) || document.hidden) return;
    const r = new SR(); r.lang = 'pt-PT'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 3;
    wakeRec = r;
    let pend = 0;
    r.onstart = () => btn.classList.add('wake');
    const go = (resto) => { clearTimeout(pend); wakeStop(); byWake = true; abrir('wake'); conversa = true; silencios = 0; if (resto) tratar(resto); else setTimeout(ouvir, 300); };
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        let hit = null;
        for (let a = 0; a < res.length && !hit; a++) { const txt = res[a].transcript; const m = txt.match(WAKE_RX); if (m) hit = txt.slice(m[0].length).trim(); }
        if (hit === null) continue;
        if (res.isFinal) { go(hit); return; }
        // Ouviu o nome mas a frase ainda não acabou: espera um pouco pelo resto, senão abre e ouve.
        clearTimeout(pend); pend = setTimeout(() => go(''), 1400);
        return;
      }
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { wakeOn = false; wakeBox.checked = false; }
    };
    r.onend = () => { if (wakeRec !== r) return; wakeRec = null; btn.classList.remove('wake'); if (wakeOn) wakeTimer = setTimeout(wakeStart, 500); };
    try { r.start(); } catch { wakeRec = null; }
  };
  const iaBox = $('#voz-ia');
  iaBox.checked = localStorage.getItem('fp-voz-ia') !== '0';
  iaBox.addEventListener('change', () => localStorage.setItem('fp-voz-ia', iaBox.checked ? '1' : '0'));
  const wakeBox = $('#voz-wake');
  wakeBox.checked = wakeOn; wakeBox.disabled = !SR;
  wakeBox.addEventListener('change', () => { wakeOn = wakeBox.checked; localStorage.setItem('fp-voz-wake', wakeOn ? '1' : '0'); if (!wakeOn) wakeStop(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) wakeStop(); else wakeStart(); });

  // `curto`: o que se mostra, quando a lista completa já está escrita por baixo.
  const falar = (txt, curto) => new Promise((res) => {
    const cap = legenda(curto || txt);
    if (!speakBox.checked || !vozPT || !('speechSynthesis' in window)) {
      setState('speaking'); cap.auto(170);
      return setTimeout(() => { cap.all(); res(); }, Math.min(6000, 170 * (curto || txt).split(/\s+/).length + 300));
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.voice = vozPT; u.lang = vozPT.lang; u.rate = 1.02; u.pitch = FEM.test(vozPT.name + ' ' + vozPT.voiceURI) ? 1 : 1.15;
    let gotBoundary = false;
    u.onboundary = (e) => { if (curto || e.name && e.name !== 'word') return; gotBoundary = true; cap.step(e.charIndex); };
    u.onstart = () => { setTimeout(() => { if (!gotBoundary) cap.auto(330); }, 600); };
    // Alguns telemóveis nunca avisam que a voz acabou: sem esta vigia, a conversa ficava presa.
    let vigia = 0, calada = 0; const acabou = () => { clearInterval(vigia); cap.all(); res(); };
    u.onend = u.onerror = acabou;
    setState('speaking');
    speechSynthesis.speak(u);
    vigia = setInterval(() => { calada = speechSynthesis.speaking || speechSynthesis.pending ? 0 : calada + 1; if (calada >= 3) acabou(); }, 500);
  });

  let pedido = 0, aEspera = false; // aEspera: há uma pergunta por responder, com a lista à vista
  // Ligações da resposta (mapa, fonte dos dados). Com elas à vista, a janela não se fecha sozinha.
  const ICO = { gosto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>' };
  // {t, u} ligação; {t, q} botão que diz a frase q; {passo} linha da lista; b: botões pequenos ao lado.
  const umLink = (x) => {
    const meio = x.h ? `<a href="${esc(x.h)}" data-h${x.forte ? ' class="forte"' : ''}>${esc(x.t)}</a>` : x.passo ? `<span>${esc(x.passo)}</span>` : /^https:\/\//.test(x.u || '') ? `<a href="${esc(x.u)}" target="_blank" rel="noopener"${x.fonte ? ' class="fonte"' : ''}>${esc(x.t)}</a>` : x.q ? `<button type="button" data-q="${esc(x.q)}"${x.forte ? ' class="forte"' : ''}>${esc(x.t)}</button>` : '';
    return x.b ? `<div class="${x.passo ? 'passo' : 'par'}">${meio}${x.b.map((y) => `<button type="button" class="ico" data-q="${esc(y.q)}" aria-label="${esc(y.l)}"${y.on === undefined ? '' : ` aria-pressed="${y.on}"`}>${ICO[y.i]}</button>`).join('')}</div>` : meio;
  };
  const poeLinks = (l) => { const e = $('#voz-links'); e.hidden = !l?.length; e.innerHTML = (l || []).map(umLink).join(''); };
  $('#voz-links').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) tratar(b.dataset.q); else if (e.target.closest('[data-h]')) { conversa = false; setTimeout(() => dlg.close(), 0); } });
  // Só valem sozinhas: «não» e «para» no meio de uma frase querem dizer outra coisa.
  const FIM = /^(?:adeus|ate (?:logo|ja|amanha|a proxima)|xau|tchau|(?:e )?(?:so isso|so|tudo)|(?:e )?mais nada|nada(?: mais)?|(?:preciso|quero)(?: de)? mais nada|chega|ja chega|cala te|fecha|para|boa noite|podes (?:ir|descansar|fechar))$/;
  const acaba = (f) => { const n = norm(f), x = n.replace(/^(?:(?:angel|ok|pronto|esta bem|nao|muito|obrigad[oa]) ?)+/, '').replace(/(?:(?:^| )(?:angel|muito|obrigad[oa]|por (?:hoje|agora)))+$/, '').trim(); return n !== '' && (!x && !/^(?:angel|ok|esta bem)$/.test(n) || FIM.test(x)); };
  const adormece = () => { dorme = true; wakeTimer = setTimeout(wakeStart, 400); };
  const tratar = async (frase) => {
    wakeStop(); dorme = false; clearTimeout(autoClose);
    if (listening && rec) { rec.onend = null; rec.onerror = null; rec.abort(); listening = false; }
    const vez = ++pedido;
    heard.textContent = frase; caption.textContent = ''; poeLinks();
    if (conversa && !aEspera && acaba(frase)) { conversa = false; await falar(/obrigad/i.test(frase) ? 'De nada. Até já!' : 'Até já!'); if (vez === pedido) dlg.close(); return; }
    setState('thinking');
    let r;
    try { r = await responder(frase); } catch (e) { r = { text: 'Algo correu mal: ' + e.message }; }
    if (vez !== pedido) return;
    aEspera = !!r.espera; poeLinks(r.links);
    await falar(r.text, r.curto);
    if (vez !== pedido) return;
    setState('idle');
    if (r.painel) { conversa = false; r.painel(); return; }
    if (r.go) { setTimeout(() => { dlg.close(); location.hash = r.go; }, 600); return; }
    // Quem lhe falou pode continuar a falar, sem tocar em nada: a resposta e as ligações ficam à vista.
    if (conversa && dlg.open && !document.hidden) { setTimeout(() => { if (vez === pedido && dlg.open && !listening) ouvir(true); }, 250); return; }
    if (byWake && !r.links) { clearTimeout(autoClose); autoClose = setTimeout(() => dlg.open && dlg.close(), 8000); }
  };

  const ouvir = (fica) => {
    const seguida = fica === true; fica = seguida || aEspera; if (!seguida) silencios = 0;
    if (!SR) { $('.voz-form').hidden = false; $('.voz-form input').focus(); return; }
    if (listening) { parei = true; rec && rec.stop(); return; }
    if (!seguida) pedido++; // se ela estava a falar, essa resposta acaba aqui
    parei = false; conversa = true; dorme = false; wakeStop(); clearTimeout(autoClose);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    rec = new SR(); rec.lang = 'pt-PT'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let final = '', parcial = '', mudo = true;
    const este = rec;
    rec.onstart = () => { listening = true; setState('listening'); heard.textContent = ''; if (!fica) { caption.textContent = ''; poeLinks(); } };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) final += r[0].transcript; else interim += r[0].transcript; }
      parcial = interim; heard.textContent = final || interim; bump();
    };
    rec.onerror = (e) => {
      listening = false; if (e.error === 'aborted') return;
      if (e.error === 'no-speech' && seguida && !aEspera) return; // trata-se no fim
      mudo = false; conversa = false;
      const msg = { 'not-allowed': 'Preciso de autorização para usar o microfone.', 'no-speech': 'Não ouvi nada. Toca na esfera e fala.', network: 'O reconhecimento de voz precisa de internet.', 'audio-capture': 'Não encontrei microfone.' }[e.error] || 'Não consegui ouvir.';
      setState('idle'); if (fica && e.error === 'no-speech') heard.textContent = 'Toca num botão, ou na esfera para responder.'; else caption.textContent = msg;
    };
    rec.onend = () => {
      if (rec !== este) return; listening = false;
      const dito = (final || parcial).trim(); if (dito) { silencios = 0; tratar(dito); return; }
      if (state === 'listening') setState('idle');
      // Silêncio a meio da conversa: ouve mais uma vez, e depois descansa.
      if (mudo && seguida && !parei && !aEspera && conversa && dlg.open && !silencios++) { ouvir(true); return; }
      conversa = false; if (!dlg.open) return;
      if (seguida && !aEspera) { heard.textContent = ''; status.textContent = wakeOn ? 'DIZ «OLÁ ANGEL» OU TOCA NA ESFERA' : 'TOCA NA ESFERA PARA CONTINUAR'; }
      if (byWake && !aEspera && $('#voz-links').hidden) autoClose = setTimeout(() => dlg.open && dlg.close(), 8000);
      adormece();
    };
    try { rec.start(); } catch { /* já estava a ouvir */ }
  };

  const abrir = (listen) => {
    wakeStop();
    if (!dlg.open) { dlg.showModal(); heard.textContent = ''; caption.textContent = SR ? '' : 'Este navegador não ouve voz. Toca no teclado para escrever.'; setState('idle', wakeOn ? 'DIZ «OLÁ ANGEL» OU TOCA NA ESFERA' : 'TOCA NA ESFERA E FALA'); }
    animStart(); paintVoice();
    if (listen === 'wake') return;
    if (listen && SR) ouvir();
  };
  const fechar = () => {
    clearTimeout(autoClose); clearInterval(capTimer); byWake = false; conversa = false; dorme = false;
    if (rec && listening) { rec.onend = null; rec.abort(); listening = false; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    pedido++; aEspera = false; animStop(); setState('idle'); $('.voz-cfg').hidden = true; $('.voz-form').hidden = true;
    wakeTimer = setTimeout(wakeStart, 600);
  };
  dlg.addEventListener('pointerdown', () => clearTimeout(autoClose));
  dlg.addEventListener('keydown', () => clearTimeout(autoClose));
  setTimeout(wakeStart, 1200);

  btn.addEventListener('click', () => { byWake = false; abrir(true); });
  // Outro sítio da app pede à Angel que diga qualquer coisa (ex.: «Ouvir o resumo da manhã» no Início).
  window.addEventListener('fp-angel', (e) => { byWake = true; abrir('wake'); tratar(e.detail); });
  $('.voz-sphere').addEventListener('click', ouvir);
  dlg.addEventListener('close', fechar);
  dlg.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (!t) return;
    if (t.dataset.t === 'close') dlg.close();
    if (t.dataset.t === 'cfg') { const c = $('.voz-cfg'); c.hidden = !c.hidden; $('.voz-form').hidden = true; }
    if (t.dataset.t === 'kbd') { const f = $('.voz-form'); f.hidden = !f.hidden; $('.voz-cfg').hidden = true; if (!f.hidden) f.q.focus(); }
  });
  $('.voz-form').addEventListener('submit', (e) => { e.preventDefault(); const q = e.target.q.value.trim(); if (q) { e.target.q.value = ''; conversa = false; tratar(q); } });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dlg.open) dlg.close(); else abrir(true); }
  });
}
