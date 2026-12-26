// Gold 80 · contas e regras, sem ecrã. Nada aqui é um diagnóstico: são limites prudentes para a app nunca
// propor mais do que as fontes aconselham (ver FONTES em gold-equipa.js). Os dados da pessoa vêm sempre de fora.
import { semAcentos } from './tabela.js';

const DIA = 864e5, T = (k) => Date.parse(k + 'T12:00:00');
export const soma = (k, n) => { const d = new Date(T(k) + n * DIA); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const entre = (a, b) => Math.round((T(b) - T(a)) / DIA);
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n) => Math.round(n * 10) / 10;

export const imc = (kg, cm) => kg / (cm / 100) ** 2;
/** O peso mais baixo que a app aceita como meta (IMC 18,5). */
export const metaMinima = (cm) => Math.ceil(18.5 * (cm / 100) ** 2);

// Energia por dia, como ponto de partida para a conversa com um nutricionista: Mifflin-St Jeor, vida pouco ativa,
// menos cerca de 500 kcal. Nunca abaixo de 1500: as dietas muito baixas são só com acompanhamento especializado (NICE).
export const MIN_KCAL = 1500;
export function energia(p, kg, ano) {
  if (!p.sexo || !p.nasc || !p.altura || !kg) return null;
  const gasto = (10 * kg + 6.25 * p.altura - 5 * (ano - p.nasc) + (p.sexo === 'm' ? 5 : -161)) * 1.3;
  if (gasto < MIN_KCAL + 100) return null; // corpo pequeno: esta conta já não serve, só com um nutricionista
  const a = (n) => Math.round(n / 50) * 50, de = Math.max(MIN_KCAL, a(kg > p.meta ? gasto - 500 : gasto) - 50);
  return { gasto: a(gasto), de, ate: de + 150 };
}

/** Marcos de 5 em 5% do peso de partida, até à meta. */
export function marcos(inicio, meta, atual) {
  const xs = [];
  for (let i = 1; i < 20; i++) { const kg = r1(inicio * (1 - i * 0.05)); if (kg <= meta + 0.8) break; xs.push(kg); }
  if (inicio > meta) xs.push(meta);
  return xs.map((kg) => ({ kg, feito: atual <= kg }));
}

/** Quilos por semana nas últimas 4 semanas (reta pelos pontos). Precisa de 3 pesagens em pelo menos 2 semanas. */
export function ritmo(pesos, hoje) {
  const xs = pesos.filter((p) => entre(p.date, hoje) <= 28 && p.date <= hoje); if (xs.length < 3 || entre(xs[0].date, xs.at(-1).date) < 14) return null;
  const x = xs.map((p) => entre(xs[0].date, p.date)), y = xs.map((p) => p.kg), mx = media(x), my = media(y);
  return Math.round(x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0) * 70) / 10;
}

// ---------- os dias ----------
/** dias: Map data → registo. Devolve os últimos n dias que têm alguma coisa. */
export const ultimos = (dias, hoje, n) => Array.from({ length: n }, (_, i) => dias.get(soma(hoje, -i))).filter(Boolean);
export const DOR = (n) => (n == null ? '' : n <= 3 ? 'verde' : n <= 6 ? 'amarelo' : 'vermelho');
/** Um dia mau pede pouco: ânimo muito em baixo ou dor forte. */
export const diaLeve = (d) => !!d && ((d.animo != null && d.animo <= 2) || (d.dor != null && d.dor >= 7));
/** Ânimo em baixo na maior parte de duas semanas: é altura de falar com alguém. */
export function animoEmBaixo(dias, hoje) {
  const xs = ultimos(dias, hoje, 14).filter((d) => d.animo != null);
  return xs.length >= 7 && xs.filter((d) => d.animo <= 2).length / xs.length >= 0.6;
}

// Passeio: só cresce com o sim do médico, com regularidade e com pouca dor. 5 minutos de cada vez, uma vez por semana, até 30.
export function proposta(p, dias, hoje) {
  const min = p.passeio || 5, xs = ultimos(dias, hoje, 7), dor = media(xs.filter((d) => d.dor != null).map((d) => d.dor)), pior = Math.max(0, ...xs.map((d) => d.dor || 0));
  if (p.passeioEm && entre(p.passeioEm, hoje) < 7) return null;
  if (dor != null && (dor >= 5 || pior >= 8) && min > 5) return { min: min - 5, txt: 'A dor subiu esta semana. Proponho recuar um pouco.' };
  if ((p.ativ || {}).caminhar !== 'sim') return null;
  if (min < 30 && xs.filter((d) => (d.feitos || []).includes('mov')).length >= 4 && dor != null && dor <= 3 && pior <= 6) return { min: min + 5, txt: 'Caminhaste em 4 dias ou mais e com pouca dor. Queres juntar 5 minutos?' };
  return null;
}

// ---------- o que nunca espera por uma resposta da IA ----------
const CRISE = /suicid|matar-?\s?me|me matar|me mato|acabar com (tudo|a minha vida|a vida|isto tudo|o sofrimento)|(nao|n) (quero|queria|me apetece) (mais )?(viver|ca estar|acordar|continuar ca)|(quero|queria|me apetece|vontade de|preferia|penso em|pensar em|mais valia) (morrer|desaparecer|estar morto|estar morta)|fazer(-me)? mal a mim|fazer-me mal|magoar-me|cortar-me|nao vale a pena (viver|continuar(?! (a|com|o|na|no)\b))|(nao|n) aguento mais (isto|viver|nada)|por fim a (minha )?vida|sem vontade de viver|melhor sem mim|tirar a (minha )?(propria )?vida/;
const ALARME = /dor (muito forte |forte |no lado esquerdo )?(no|do) peito|aperto no peito|falta de ar|nao consigo (urinar|fazer xixi|fazer chichi|respirar|mexer|segurar)|(perdi|perder|perco|descontrolo) (o controlo )?d?a?s? ?(urina|fezes|xixi)|(dormente|dormencia|formigueiro)[^.]{0,30}(entre as pernas|virilha|genita|nadegas|rabo|anus)|(entre as pernas|genitais|nadegas)[^.]{0,25}(dormente|formigueiro|sem sensibilidade)|perdi (a )?forca|sem forca n[ao]s? (perna|pernas|braco|bracos|mao|maos)|urina (escura|castanha|vermelha)|desmai/;
export const eCrise = (t) => CRISE.test(semAcentos(t).replace(/morrer de (fome|rir|calor|frio|sono|saudades|vergonha|tedio)/g, ''));
export const eAlarme = (t) => ALARME.test(semAcentos(t));

const kg1 = (n) => String(r1(n)).replace('.', ',');
/** A reunião da equipa: uma frase de cada especialista, tirada só do que está registado. [[especialista, frase], …] */
export function reuniao(S, hoje) {
  const { perfil: p, pesos, dias } = S, u = pesos.at(-1), rt = ritmo(pesos, hoje), xs = ultimos(dias, hoje, 7), out = [];
  const prox = marcos(p.inicio, p.meta, u.kg).find((m) => !m.feito);
  if (rt != null && rt < -1) out.push(['medicina', `Estás a perder cerca de ${kg1(-rt)} kg por semana. É depressa de mais. Come um pouco mais e fala com o teu médico, sobretudo se não o fizeste de propósito.`]);
  else if (!prox) out.push(['medicina', 'Chegaste à tua meta. Agora o trabalho é ficar aqui, com calma. Parabéns.']);
  else if (entre(u.date, hoje) > 10) out.push(['medicina', 'Já lá vão mais de 10 dias desde a última pesagem. Quando te apetecer, pesa-te de manhã. É só um número para nos orientar.']);
  else out.push(['medicina', `O próximo marco são ${kg1(prox.kg)} kg. Faltam ${kg1(u.kg - prox.kg)} kg, e não há pressa.`]);
  const dores = xs.filter((d) => d.dor != null).map((d) => d.dor), dor = media(dores);
  out.push(['coluna', dor == null ? 'Diz-me como está a dor em cada dia, para eu perceber o que te faz bem.' : dor > 6 ? 'A dor tem estado forte. Descansa do que a provoca e marca consulta com quem te segue.' : dor > 3 ? 'A dor anda a meio da escala. Faz menos de cada vez e mais devagar.' : 'A dor tem estado controlada. Continua a respeitar os teus limites.']);
  const c = xs.filter((d) => (d.feitos || []).includes('comer')).length;
  out.push(['nutricao', c >= 4 ? `Cumpriste o objetivo da comida em ${c} dos últimos 7 dias. É assim que se muda.` : 'Esta semana, uma mudança só: o objetivo que está em «Hoje». O resto pode esperar.']);
  const a = xs.filter((d) => d.animo != null), an = media(a.map((d) => d.animo));
  out.push(['psicologia', animoEmBaixo(dias, hoje) ? 'Tens tido muitos dias em baixo. Não tens de aguentar isto sem ajuda: fala com o teu médico ou liga 808 24 24 24.' : an == null ? 'Conta-me como te sentes. Os dias maus também contam, e não estragam nada.' : an <= 2.4 ? 'A semana foi pesada. Baixamos a fasquia: uma coisa pequena por dia chega.' : an >= 3.6 ? 'Tens andado melhor. Repara no que te fez bem e repete.' : 'Há dias assim-assim, e está tudo certo. Aparecer já conta.']);
  const m = xs.filter((d) => (d.feitos || []).includes('mov')).length;
  out.push(['movimento', (p.ativ || {}).caminhar === 'sim' ? (m ? `Mexeste-te em ${m} dos últimos 7 dias. ` : 'Começa por um passeio curto. ') + 'A regularidade vale mais do que a distância.' : 'Antes de aumentarmos o movimento, preciso do sim do teu médico. As perguntas estão prontas em «Consulta».']);
  return out;
}

// ---------- o que levar a uma consulta ----------
const LEVA = [
  [/cardio/i, /cora[cç]|card[ií]|\becg\b|electro|eletro|\beco|holter|esfor[cç]o|press[aã]o|tens[aã]o|\bmapa\b|colest|carot|doppler/i],
  [/neurocir|coluna|neurolog/i, /coluna|resson|\brmn?\b|\btac\b|tomograf|cervic|lomb|dorsal|medul|electromio|eletromio|\bemg\b|h[eé]rnia|disco/i],
  [/endocrin|nutri|obesidade/i, /tir[oó]id|glic|hemoglobina|insulin|colest|hormon|vitamina|abdom/i],
  [/ortop/i, /raio|\brx\b|radiog|resson|\btac\b|ecograf|joelho|ombro|anca|p[eé]\b|calcan|m[aã]o|punho/i],
  [/pneumo|sono/i, /sono|polissono|apneia|t[oó]rax|espiro|respirat/i],
  [/gastro/i, /endosc|colonosc|abdom|f[ií]gad|hep[aá]t/i],
  [/urolog/i, /pr[oó]stat|\bpsa\b|renal|rins|bexiga|urina/i],
  [/oftalm/i, /olho|vis[aã]o|retina|ocular/i],
  [/dermat/i, /pele|bi[oó]psia/i]
];
const GERAL = /geral|fam[ií]lia|assistente|medicina interna/i;
/** Os exames mais úteis para esta especialidade, e os outros. `docs` do mais recente para o mais antigo. */
export function paraLevar(especialidade, docs) {
  const e = String(especialidade || ''), re = LEVA.find(([x]) => x.test(e))?.[1], sai = new Set(); let analises = 0;
  for (const d of docs) {
    if (['Receita', 'Vacina'].includes(d.kind)) continue; const t = [d.title, d.notes, ...(d.files || []).map((f) => f.name)].join(' ');
    if (d.kind === 'Análises' && !analises++ || re?.test(t) || GERAL.test(e) && d.kind !== 'Análises' && sai.size < 6) sai.add(d);
  }
  return { sim: docs.filter((d) => sai.has(d)), outros: docs.filter((d) => !sai.has(d)) };
}
