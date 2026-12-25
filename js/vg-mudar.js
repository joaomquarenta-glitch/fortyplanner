// Angel: mudar e apagar compromissos e tarefas por voz. Tudo percebido no aparelho, nada sai daqui.
//   «muda o dentista para quinta às 10h», «adia a reunião uma hora», «prolonga as férias até dia 12», «apaga a reunião de amanhã»
// Aqui só se lê a frase e se descobre do que se fala. Quem pergunta, espera pelo «sim» e sabe desfazer é o vg-varios.js.
import { db } from './db.js';
import { delEvento, diasDito, emBloco, keyOf, loadEventos, occursOn, saveEvento } from './eventos.js';

const APAGA = /^(?:apaga(?:r)?|cancela(?:r)?|desmarca(?:r)?|elimina(?:r)?|remove(?:r)?|anula(?:r)?|tira(?:r)?|retira(?:r)?|esquece)(?:-me)?\s+(.+)$/i;
const MUDA = /^(muda(?:r)?|altera(?:r)?|passa(?:r)?|remarca(?:r)?|reagenda(?:r)?|troca(?:r)?|move(?:r)?|p[õo]e|adia(?:r)?|atrasa(?:r)?|antecipa(?:r)?|adianta(?:r)?|prolonga(?:r)?|estende(?:r)?|encurta(?:r)?)(?:-me)?\s+(.+)$/i;
// Coisas da app que também se «mudam» ou «apagam», mas que não são da agenda.
const OUTRAS = /\b(modo|tema|estilo|cor|voz|lista|compras|restaurantes?|bar|bares|livros?|filmes?|series?|despesas?|receitas?|fotos?|fotografias?|musica|foco|temporizador|luz|luzes|peso|agua|sono|ultimo|ultima|isso|isto|diario|post|publicacao)\b/;
const DAAGENDA = /\b(agenda|calendario|eventos?|compromissos?|marcac(?:ao|oes)|lembretes?|tarefas?|reuni(?:ao|oes)|consultas?|jantar|almoco|encontro|dentista|medico|ferias|viagem|entrevista|festa|voo)\b/;
const VAZIAS = /^(o|a|os|as|um|uma|de|do|da|dos|das|no|na|nos|nas|em|com|para|que|e|ao|meu|minha|meus|minhas|agenda|calendario|evento|eventos|compromisso|compromissos|marcacao|marcacoes|lembrete|lembretes|tarefa|tarefas|tudo|todos|todas|so|dia|hora|horas|esse|essa|este|esta|vez|vezes|sempre|quando|tenho|coisa|coisas|ate|proximo|proxima)$/;
const pad = (n) => String(n).padStart(2, '0');
const deK = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const mais = (k, n) => { const d = deK(k); d.setDate(d.getDate() + n); return keyOf(d); };
const dif = (a, b) => Math.round((deK(b) - deK(a)) / 864e5);
const min = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = (n) => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const quando = (k, L) => { const h = keyOf(new Date()); return k === h ? 'hoje' : k === mais(h, 1) ? 'amanhã' : k === mais(h, -1) ? 'ontem' : L.nice(deK(k)); };
const comHora = (e) => !e.allDay && !!e.start;
const horas = (e) => (comHora(e) ? (e.end ? ` das ${e.start} às ${e.end}` : ` às ${e.start}`) : '');
const dito = (e, k, L) => `${e.title}, ${emBloco(e) ? diasDito(e.date, e.until).replace('Do', 'do') : quando(k, L) + horas(e)}`;

// ---------- de que compromisso se fala ----------
function alvo(txt, L) {
  let t = ' ' + txt.replace(/[.!?]+$/, '') + ' ', k = null, sem = null;
  const serie = /\s(todas? as vezes|sempre|tod[oa]s? [oa]s (?!dias?\s)\S+|de vez|a s[ée]rie|daqui (?:para|em) (?:a frente|diante)|para sempre)\s/i.test(t), tudo = /^\s(tudo|todos os (?:compromissos|eventos)|os (?:compromissos|eventos)|a agenda)\s/i.test(t);
  const so = /\s(s[óo] (?:desta vez|esta vez|esse dia|este dia|nesse dia|hoje|amanh[ãa]))\s/i.test(t); t = t.replace(/\s(?:n?esta|desta|para a|da pr[óo]xima) semana(?=\s)/gi, ' ').replace(/\s(?:s[óo]\s)?(?:desta|esta) vez\s|\sde vez\s|\ssempre\s/gi, ' ');
  if (/\sontem\s/i.test(t)) { k = mais(keyOf(new Date()), -1); t = t.replace(/\s(?:de\s)?ontem\s/i, ' '); }
  const v = L.tiraDias(t.trim()); if (v.ate) { k = keyOf(v.de); t = v.rest; } else if (!k) { const d = L.tiraData(t.trim().replace(/\b(?:d[ao]|n[ao]s?)\s+(?=(?:pr[óo]xim[ao]\s+)?(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo|dia\s\d))/i, '')); if (d.date) { k = keyOf(d.date); sem = /\b(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)\b/i.test(t) && !/\b\d+ de |\bdia \d/i.test(t); t = d.rest; } }
  const h = L.tiraIntervalo(t.trim()); t = h.rest;
  return { k, sem, hora: h.start, serie, so, tudo, n: L.norm(t), ps: L.norm(t).split(/[\s-]+/).filter((x) => x && !VAZIAS.test(x)) };
}
// «médica» e «médico», «reunião» e «reuniões»: conta o início da palavra.
const raiz = (w) => (w.length > 5 ? w.slice(0, Math.max(4, w.length - 2)) : w.length > 3 ? w.replace(/[aeos]$/, '') : w);
const bate = (titulo, ps, L) => { const t = L.norm(titulo).split(/[\s-]+/); return ps.every((p) => t.some((x) => x === p || x.startsWith(raiz(p)))); };

/** Os compromissos de que se fala: [{e, k}], com k o dia (o próximo, se não se disse). */
async function acha(a, L) {
  const hoje = keyOf(new Date()), evs = await loadEventos();
  let l = a.tudo && a.k ? evs : a.ps.length ? evs.filter((e) => bate(e.title, a.ps, L)) : a.k || a.hora ? evs : [];
  if (a.hora) { const g = l.filter((e) => e.start === a.hora || comHora(e) && min(a.hora) < 720 && min(e.start) === min(a.hora) + 720); l = g; }
  const prox = (e, ini) => { if (emBloco(e)) return e.until >= ini ? e.date : null; for (let i = 0, k = e.date > ini ? e.date : ini; i < 400; i++, k = mais(k, 1)) if (occursOn(e, k)) return k; return null; };
  if (a.k) {
    const r = l.filter((e) => occursOn(e, a.k)).map((e) => ({ e, k: emBloco(e) ? e.date : a.k })).sort((x, y) => (x.e.start || '').localeCompare(y.e.start || '')); if (r.length || !a.sem || !a.ps.length) return r;
    const dw = deK(a.k).getDay(); return l.map((e) => ({ e, k: prox(e, hoje) })).filter((x) => x.k && deK(x.k).getDay() === dw).sort((x, y) => x.k.localeCompare(y.k)); // «o dentista de terça», daqui a três semanas
  }
  return l.map((e) => ({ e, k: prox(e, hoje) })).filter((x) => x.k).sort((x, y) => (x.k + (x.e.start || '')).localeCompare(y.k + (y.e.start || '')));
}
const achaTarefas = async (a, L) => (a.ps.length ? (await db.all('trabalho')).map(([, t]) => t).filter((t) => t && t.title && t.status !== 'done' && bate(t.title, a.ps, L) && (!a.k || (t.due || t.plan || t.assigned) === a.k)) : []);

// ---------- apagar ----------
const repete = (e) => e.repeat && e.repeat !== 'none' && !emBloco(e);
const avisa = () => { window.dispatchEvent(new CustomEvent('fp-eventos')); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } })); };
const acabaAntes = async (e, k) => (k <= e.date ? delEvento(e.id) : saveEvento({ ...e, until: mais(k, -1) })); // o que já passou fica na agenda
function apagaUm({ e, k }, serie, L) {
  if (repete(e) && serie) return { resumo: `Apagar ${e.title}, de ${quando(k, L)} em diante`, feito: `apaguei ${e.title}, de ${quando(k, L)} em diante.`, faz: async () => { await acabaAntes(e, k); avisa(); return { text: 'Está apagado.' }; } };
  const um = repete(e);
  return { resumo: `Apagar ${dito(e, k, L)}${um ? '. Só esse dia, os outros ficam' : ''}`, feito: `apaguei ${dito(e, k, L)}.`, faz: async () => { if (um) await saveEvento({ ...e, skip: [...(e.skip || []), k] }); else await delEvento(e.id); avisa(); return { text: 'Está apagado.' }; } };
}
const serieOuDia = (texto, x, passo, L) => ({ text: texto, nao: 'Não', escolha: [{ t: `Só ${quando(x.k, L)}`, segue: async () => ({ passos: [passo(false)] }) }, { t: 'Esse dia e os seguintes', segue: async () => { const p = passo(true); return p.erro ? { text: p.erro } : { passos: [p] }; } }] });
const qualDeles = (texto, l, segue, L) => ({ text: texto, escolha: l.slice(0, 5).map((x) => ({ t: cap(dito(x.e, x.k, L)), segue: () => segue(x) })) });

// ---------- mudar ----------
/** Lê para onde vai: {data, k, start, end, de, ate, passo} ou null. */
function destino(txt, L) {
  const t = txt.replace(/[.!?]+$/, '').replace(/^(?:a|o)s?\s+(?=pr[óo]xim|dia\b|semana|meio)/i, '').trim(); let m;
  if (/^(?:a\s)?(?:pr[óo]xima semana|semana que vem|semana seguinte|semana a seguir)$/i.test(t)) return { dias: 7 };
  if (/^(?:o\s)?(?:dia seguinte|dia a seguir)$/i.test(t)) return { dias: 1 };
  if (/^(?:o\s)?(?:pr[óo]ximo m[êe]s|m[êe]s que vem|m[êe]s seguinte)$/i.test(t)) return null;
  m = t.match(/^(?:mais\s)?(\d+|meia|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|dez|quinze|vinte|trinta|quarenta e cinco)\s(minutos?|min|horas?|dias?|semanas?)(?:\se\s(meia))?(?:\s(mais (?:tarde|cedo)|depois|antes))?$/i);
  if (m) {
    const n = /^meia$/i.test(m[1]) ? 0.5 : L.numero(m[1]), s = /cedo|antes/i.test(m[4] || '') ? -1 : 1, u = m[2].toLowerCase();
    return /^d/.test(u) ? { dias: n * s, rel: true, dito: !!m[4] } : /^s/.test(u) ? { dias: n * 7 * s, rel: true, dito: !!m[4] } : { mins: Math.round((n + (m[3] ? 0.5 : 0)) * (/^h/.test(u) ? 60 : 1)) * s, rel: true, dito: !!m[4] };
  }
  if (/^(?:o\s)?dia (?:todo|inteiro)$/i.test(t)) return { inteiro: true };
  const v = L.tiraDias(t); if (v.ate && !/\p{L}/u.test(v.rest)) return { de: keyOf(v.de), ate: keyOf(v.ate) };
  const d = L.tiraData(/^\d{1,2}$/.test(t) ? 'dia ' + t : t), h = L.tiraIntervalo(d.rest.replace(/^(\d{1,2}(?:[:h]\d{0,2})?|meio[\s-]dia)(?=$|\s)/i, (x) => 'às ' + x)); if (!d.date && !h.start) return null;
  if (h.rest.replace(/\b(?:para|[oa]s?|das?|do|n[ao]|e|às?|pr[óo]xim[ao]|mesma hora|à mesma hora)\b|[\s,àá]/gi, '')) return null;
  const sem = /\b(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)\b/i.test(t) && !/\bdia \d|\d de |pr[óo]xim|\besta\b/i.test(t);
  return { k: d.date ? keyOf(d.date) : null, sem, start: h.start, end: h.end };
}
function novo({ e, k }, p) {
  const n = { ...e }, dur = comHora(e) && e.end ? min(e.end) - min(e.start) : 0; let kn = k;
  if (p.ate) { n.date = kn = p.de; n.until = p.ate; if (!emBloco(e)) { n.repeat = 'daily'; n.seguido = !comHora(e); } return { n, k: kn }; }
  if (p.inteiro) { Object.assign(n, { start: '', end: '', allDay: true, remind: Number(e.remind) >= 0 ? 0 : -1 }); return { n, k }; }
  if (p.dias) kn = mais(k, p.dias);
  if (p.k) { kn = p.k; if (p.sem && dif(keyOf(new Date()), k) > 6) kn = mais(k, (deK(p.k).getDay() + 6) % 7 - (deK(k).getDay() + 6) % 7); } // «para quinta» de um compromisso distante: a quinta dessa semana
  if (p.mins) { if (!comHora(e)) return { erro: `${e.title} é o dia inteiro. Diz-me a hora, por exemplo «para as 15h».` }; const s = min(e.start) + p.mins; if (s < 0 || s + dur >= 1440) return { erro: 'Assim passava para outro dia. Diz-me o dia e a hora.' }; n.start = hhmm(s); if (dur) n.end = hhmm(s + dur); }
  if (p.start) { n.start = p.start; n.end = p.end || (dur && min(p.start) + dur < 1440 ? hhmm(min(p.start) + dur) : ''); if (!comHora(e) && Number(e.remind) === 0) n.remind = 60; n.allDay = false; if (emBloco(e)) n.seguido = false; }
  const d = dif(k, kn); if (d) { n.date = mais(e.date, repete(e) ? 0 : d); if (emBloco(e)) n.until = mais(e.until, d); }
  return { n, k: kn };
}
async function mudaUm(x, p, serie, L) {
  const { e, k } = x, r = novo(x, p); if (r.erro) return r;
  const { n, k: kn } = r, igual = kn === k && n.start === e.start && n.end === e.end && (n.until || '') === (e.until || '') && !!n.allDay === !!e.allDay; if (igual) return { erro: `${dito(e, k, L)}: já está assim.` };
  const fim = { ...n, id: undefined, created: undefined, skip: [] }; let faz;
  if (repete(e) && serie) {
    if (kn !== k && /^(daily|weekdays)$/.test(e.repeat)) return { erro: `${e.title} repete-se todos os dias. Assim só dá para mudar a hora.` };
    const d = dif(k, kn), resto = { ...fim, date: kn, until: e.until ? mais(e.until, d) : e.until, skip: (e.skip || []).filter((s) => s >= k).map((s) => mais(s, d)) };
    faz = async () => { if (k <= e.date) await saveEvento({ ...resto, id: e.id, created: e.created }); else { await acabaAntes(e, k); await saveEvento(resto); } avisa(); return { text: 'Está mudado.' }; };
  } else if (repete(e)) faz = async () => { await saveEvento({ ...e, skip: [...(e.skip || []), k] }); await saveEvento({ ...fim, date: kn, repeat: 'none', until: '' }); avisa(); return { text: 'Está mudado.' }; };
  else faz = async () => { await saveEvento({ ...n, skip: [] }); avisa(); return { text: 'Está mudado.' }; };
  const para = n.until && (emBloco(n) || p.ate) ? diasDito(n.date, n.until).replace('Do', 'do') : quando(kn, L) + horas(n) + (comHora(e) && !comHora(n) ? ', o dia inteiro' : '');
  // Avisa se a essa hora já houver outra coisa.
  let choca = ''; if (comHora(n)) { const a = min(n.start), b = n.end ? min(n.end) : a + 30, o = (await loadEventos()).find((y) => y.id !== e.id && comHora(y) && occursOn(y, kn) && min(y.start) < b && (y.end ? min(y.end) : min(y.start) + 30) > a); if (o) choca = `. Atenção: a essa hora tens ${o.title}`; }
  const passou = kn < keyOf(new Date()) ? '. Atenção: esse dia já passou' : '', q = repete(e) ? (serie ? '. Esse dia e os seguintes' : '. Só esse dia, os outros ficam') : '';
  return { resumo: `${dito(e, k, L)}, passa para ${para}${q}${choca}${passou}`, feito: `${e.title} passou para ${para}${choca}.`, date: deK(kn), faz };
}
function mudaTarefa(t, p, L) {
  const era = t.due || t.plan || t.assigned || keyOf(new Date()), k = p.k || (p.dias ? mais(era, p.dias) : null); if (!k) return { erro: 'As tarefas têm dia, mas não têm hora. Diz-me o dia.' };
  const n = { ...t, updated: new Date().toISOString() }; if (t.due) { n.due = k; if (!t.plan || t.plan > k) n.plan = k; } else n.plan = k;
  return { resumo: `Tarefa “${t.title}”, ${t.due ? 'prazo' : 'dia'}: passa de ${quando(era, L)} para ${quando(k, L)}`, feito: `a tarefa “${t.title}” passou para ${quando(k, L)}.`, date: deK(k), faz: async () => { await db.set('trabalho', t.id, n); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['trabalho'] } })); return { text: 'Está mudado.' }; } };
}
const apagaTarefa = (t) => ({ resumo: `Apagar a tarefa “${t.title}”`, feito: `apaguei a tarefa “${t.title}”.`, faz: async () => { await db.del('trabalho', t.id); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['trabalho'] } })); return { text: 'Está apagada.' }; } });

// ---------- a frase ----------
const naoHa = (a, n) => ({ text: a.k && !a.ps.length ? 'Nesse dia não encontrei nada na agenda.' : `Não encontrei isso ${/\btarefa\b/.test(n) ? 'nas tarefas por fazer' : 'na agenda'}${a.k ? ' nesse dia' : ''}. Diz-me o nome como lá está.${/\bconsultas?\b/.test(n) ? ' As consultas guardadas na Saúde mudam-se lá.' : ''}` });

/** {passos}, {text, escolha}, {text} ou null se a frase não for para mudar nem apagar. */
export async function lerMudar(o, L) {
  o = o.replace(/^quero\s+/i, ''); const n = L.norm(o); let m = o.match(APAGA);
  if (m) {
    if (/^(?:tudo|isso|isto|o último|a última)$/i.test(m[1].trim())) return null;
    const a = alvo(m[1], L), tarefa = /\btarefas?\b/.test(n), forte = DAAGENDA.test(n) || !!a.k && a.ps.length > 0; if (!a.ps.length && !a.k && !a.hora) return forte && /^(?:tira|retira|esquece)/i.test(o) ? null : forte && /\b(agenda|calendario|evento|compromisso|tarefa|lembrete)\b/.test(n) ? { text: 'Qual? Diz-me o nome, por exemplo «apaga a reunião de amanhã».' } : null;
    if (OUTRAS.test(n) && !DAAGENDA.test(n) && !a.k) return null;
    const l = tarefa ? [] : await acha(a, L), ts = l.length ? [] : await achaTarefas(a, L);
    if (ts.length) return ts.length === 1 ? { passos: [apagaTarefa(ts[0])] } : { text: 'Qual das tarefas queres apagar?', nao: 'Nenhuma', escolha: ts.slice(0, 5).map((t) => ({ t: t.title, segue: async () => ({ passos: [apagaTarefa(t)] }) })) };
    if (!l.length) return forte ? naoHa(a, n) : null;
    if (a.tudo || a.k && !a.ps.length && /\b(compromissos|eventos)\b/.test(n)) return { passos: l.map((x) => apagaUm(x, false, L)) };
    const um = async (x) => (repete(x.e) && !a.serie && !a.so && !a.k ? serieOuDia(`${x.e.title} repete-se. O que apago?`, x, (s) => apagaUm(x, s, L), L) : { passos: [apagaUm(x, a.serie, L)] });
    return l.length === 1 ? um(l[0]) : qualDeles('Qual queres apagar?', l, um, L);
  }
  m = o.match(MUDA); if (!m) return null;
  const v = m[1].toLowerCase(), cedo = /^(antecipa|adianta)/.test(v), rel = /^(adia|atrasa|antecipa|adianta)/.test(v), estica = /^(prolonga|estende|encurta)/.test(v), poe = /^p/.test(v) && !/^passa/.test(v); let resto = m[2], q, p = null, nome = null, cauda = '';
  if (OUTRAS.test(n) && !DAAGENDA.test(n)) return null;
  if ((q = resto.match(/^o (?:nome|t[ií]tulo) d[aoe]s?\s+(.+?)\s+para\s+(.+)$/i))) { nome = q[2].replace(/[.!?]+$/, ''); resto = q[1]; }
  else {
    resto = resto.replace(/^(?:a hora|o dia|a data|as horas|o hor[áa]rio)\s+d(?=[aoe]s?\s)/i, 'd');
    if (estica) { q = resto.match(/^(.+?)\s+(?:at[ée]|para)\s+(?:ao\s|à\s|a\s|o\s)?(.+)$/i); const d = q && destino(q[2], L); if (!d || !d.k) return null; p = { fim: d.k }; resto = q[1]; }
    else {
      const fim = resto.match(/\s*,?\s+(sempre|(?:em |de )?todas as vezes|s[óo] (?:desta|esta) vez|(?:de|a partir de) agora em diante|daqui (?:para|em) (?:a frente|diante))[.!?]*$/i); if (fim) { resto = resto.slice(0, fim.index); cauda = /s[óo]/i.test(fim[1]) ? ' só desta vez' : ' sempre'; }
      // O destino é o que vem depois do último «para» que se perceba como dia ou hora.
      for (const c of [...resto.matchAll(/\s+(?:para|pra|pro)\s+/gi)].reverse()) { const d = destino(resto.slice(c.index + c[0].length), L); if (d) { p = d; resto = resto.slice(0, c.index); break; } }
      if (!p && rel) { q = resto.match(/^(.+?)\s+(?:por\s+|em\s+)?((?:mais\s)?(?:\S+|quarenta e cinco)\s(?:minutos?|min|horas?|dias?|semanas?)(?:\se\smeia)?)[.!?]*$/i); if (q && (p = destino(q[2], L))) resto = q[1]; }
      if (p?.rel && cedo && !p.dito) { if (p.dias) p.dias = -p.dias; if (p.mins) p.mins = -p.mins; }
    }
  }
  if (!p && !nome) {
    // Não se percebeu o dia nem a hora: pergunta, em vez de deixar passar (senão «muda… às 14h» ficava marcado como um compromisso novo).
    if (poe) return null; const a = alvo(resto.split(/\s+(?:para|pra|pro|com|por)\s+/i)[0], L), l = await acha(a, L);
    return l.length && a.ps.length ? { text: `Para quando? Diz-me o dia ou a hora na mesma frase, por exemplo «muda o dentista para quinta às 10h».` } : null;
  }
  if (poe && !(await acha(alvo(resto, L), L)).length) return null; // «põe leite para amanhã» não é uma mudança
  const a = alvo(resto + cauda, L), tarefa = /\btarefa\b/.test(n); if (!a.ps.length && !a.k && !a.hora) return null;
  const l = tarefa ? [] : await acha(a, L), ts = l.length ? [] : await achaTarefas(a, L);
  const passo = (x) => (x.erro ? { text: x.erro } : { passos: [x] });
  if (ts.length && !nome && !p.fim) return ts.length === 1 ? passo(mudaTarefa(ts[0], p, L)) : { text: 'Qual das tarefas?', nao: 'Nenhuma', escolha: ts.slice(0, 5).map((t) => ({ t: t.title, segue: async () => passo(mudaTarefa(t, p, L)) })) };
  if (!l.length) return DAAGENDA.test(n) || !poe && (p?.k || p?.start || p?.rel) ? naoHa(a, n) : null;
  const um = async (x) => {
    if (nome) return { passos: [{ resumo: `${dito(x.e, x.k, L)}, passa a chamar-se “${cap(nome)}”`, feito: `passou a chamar-se “${cap(nome)}”.`, faz: async () => { await saveEvento({ ...x.e, title: cap(nome).slice(0, 160) }); avisa(); return { text: 'Está mudado.' }; } }] };
    if (p.fim) { if (repete(x.e)) return { text: `${x.e.title} repete-se. Muda o último dia na agenda.` }; if (p.fim <= x.e.date) return { text: 'Esse dia é antes do começo.' }; return passo(await mudaUm(x, { de: x.e.date, ate: p.fim }, false, L)); }
    if (repete(x.e) && !a.serie && !a.so && !a.k && !p.ate) {
      const [so, todos] = [await mudaUm(x, p, false, L), await mudaUm(x, p, true, L)]; if (so.erro) return { text: so.erro }; if (todos.erro) return { passos: [so] };
      return serieOuDia(`${x.e.title} repete-se. ${so.feito.replace(/^.*? passou/, 'Passa').replace(/\.$/, '')}: só esse dia, ou também os seguintes?`, x, (s) => (s ? todos : so), L);
    }
    return passo(await mudaUm(x, p, a.serie, L));
  };
  return l.length === 1 ? um(l[0]) : qualDeles('Qual queres mudar?', l, um, L);
}
