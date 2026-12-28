// Saúde · preencher a ficha de um relatório a partir do texto do PDF: tipo, data, título, hospital, médico, conclusão e valores.
// Corre no aparelho, sem IA. O que não se tem a certeza fica vazio ou assinalado: um dado errado é pior do que um que falta.
import { semAcentos } from './tabela.js';
import { valoresDe } from './gold-valores.js';

const EXAME = /\b(?:ressonancia(?: magnetica)?|tomografia(?: computorizada| axial)?|\btac\b|ecografia|ultrassonografia|radiografia|\brx\b|raio ?-?x|eletrocardiograma|electrocardiograma|\becg\b|ecocardiograma|prova de esforco|holter|mapa de 24|colonoscopia|endoscopia|mamografia|densitometria|osteodensitometria|espirometria|provas? (?:de )?funcao respiratoria|polissonografia|estudo do sono|eletromiografia|electromiografia|eletroencefalograma|audiograma|doppler|cintigrafia|biopsia|anatomia patologica|exame (?:histologico|citologico|oftalmologico)|angio-?(?:tc|rm)|\bpet\b)/;
const TIPOS = [
  ['Vacina', /\b(?:boletim (?:individual )?de (?:saude e )?vacina|registo de vacina|certificado (?:digital )?(?:de |covid)[a-z ]*vacina|plano nacional de vacinacao|vacinacao)/],
  ['Receita', /\b(?:receita (?:medica|eletronica|electronica|sem papel|n)|guia de tratamento|codigo de (?:dispensa|acesso e dispensa))/],
  ['Operação', /\b(?:relatorio (?:cirurgico|operatorio|da (?:cirurgia|operacao))|protocolo (?:operatorio|cirurgico)|nota operatoria|descricao cirurgica|registo operatorio)/],
  ['Análises', /\b(?:analises (?:clinicas|ao sangue|laboratoriais)|boletim (?:analitico|de analises|de resultados)|patologia clinica|hemograma|bioquimica|relatorio analitico|resultados? laboratoria)/],
  ['Exame', EXAME],
  ['Relatório médico', /\b(?:relatorio (?:medico|clinico|de (?:consulta|alta|urgencia))|nota de alta|carta de alta|informacao clinica|resumo de alta|declaracao medica|atestado medico|episodio de urgencia)/]
];
const liso = (s) => semAcentos(String(s)).replace(/\s+/g, ' ').trim();
const SIGLAS = /^(?:TAC|TC|RM|RX|ECG|EEG|EMG|PET|CUF|SNS|ULS|USF|UCSP|HPV|MAPA|EPE|SA|S\.A\.|E\.P\.E\.|COVID-19|LDL|HDL|TSH|PSA|II|III|IV|VI?|L\d|C\d|D\d|T\d)$/i;
const MIUDAS = /^(?:d[aeo]s?|e|a|o|as|os|em|n[ao]s?|com|sem|por|para|ao|à)$/i;
// Tudo em maiúsculas lê-se mal: «RESSONÂNCIA AO JOELHO» fica «Ressonância ao joelho»; um nome fica «Hospital da Luz».
const gritado = (s) => { const l = s.replace(/[^\p{L}]/gu, ''); return l.length > 3 && l === l.toLocaleUpperCase('pt'); };
const frase = (s) => { if (!gritado(s)) return s; const t = s.split(' ').map((p) => (SIGLAS.test(p) ? p : p.toLocaleLowerCase('pt'))).join(' '); return t.charAt(0).toLocaleUpperCase('pt') + t.slice(1); };
const proprio = (s) => (gritado(s) ? s.split(' ').map((p, i) => (SIGLAS.test(p) ? p : i && MIUDAS.test(p) ? p.toLocaleLowerCase('pt') : p.toLocaleLowerCase('pt').replace(/(^|[-.'])(\p{L})/gu, (t, a, b) => a + b.toLocaleUpperCase('pt')))).join(' ') : s);

// ---------- data ----------
const MES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const DATA = /\b(?:(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})|(\d{1,2})(?:º|\.º)?(?: de |[ -/])(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?: de |[ -/])(\d{4}))\b/g;
const pad = (n) => String(n).padStart(2, '0');
const valida = (a, m, d) => { const x = new Date(a, m - 1, d); return m > 0 && x.getMonth() === m - 1 && x.getDate() === d && a > 1950 && x <= new Date() ? `${a}-${pad(m)}-${pad(d)}` : ''; };
/** {data, certa}. «certa» só quando a data vem com o seu nome escrito (colheita, exame, relatório…). */
export function dataDoRelatorio(texto) {
  const ls = String(texto).normalize('NFC').split('\n').map(liso), xs = [];
  ls.forEach((l, i) => {
    for (const m of l.matchAll(DATA)) {
      const k = m[1] ? valida(+m[1], +m[2], +m[3]) : m[4] ? valida(+m[6], +m[5], +m[4]) : valida(+m[9], MES[m[8]], +m[7]); if (!k) continue;
      let antes = l.slice(0, m.index); const outra = [...antes.matchAll(DATA)].at(-1); if (outra) antes = antes.slice(outra.index + outra[0].length);
      const c = (/[a-z]/.test(antes) ? antes : `${ls[i - 1] || ''} ${antes}`).slice(-60);
      if (/\bnasc|\bd\. ?n\b|\bdn\b|validade|valid[ao] ate|expira|anterior|comparad|proxim|marcad/.test(c)) continue;
      const p = /colheita|colhid|realiza|efetuad|efectuad|data d[aoe] (?:exame|estudo|cirurgia|intervencao|consulta|vacina)|administrad/.test(c) ? 4 : /relatorio|emissao|emitid|prescri|receita|\balta\b|entrada|admissao|validad|assinad|requisicao/.test(c) ? 3 : /\bdata\b|\bem\b|lisboa,|porto,/.test(c) ? 2 : 1;
      xs.push({ k, p });
    }
  });
  if (!xs.length) return { data: '', certa: false };
  const alto = Math.max(...xs.map((x) => x.p)), ks = [...new Set(xs.filter((x) => x.p === alto).map((x) => x.k))].sort();
  return { data: alto === 4 ? ks[0] : ks.at(-1), certa: alto >= 3 && ks.length === 1 || alto === 4 && new Set(xs.filter((x) => x.p === 4).map((x) => x.k)).size === 1 };
}

// ---------- hospital e médico ----------
const CASA = /\b(?:hospital|clinica (?!geral)|cuf\b|centro hospitalar|centro clinico|centro de saude|centro medico|laboratorio|unilabs|joaquim chaves|germano de sousa|synlab|affidea|lusiadas|trofa saude|unidade (?:local de saude|de saude)|\buls\b|\busf\b|\bucsp\b|instituto|fundacao|maternidade|sams\b)/;
function sitio(linhas) {
  const topo = linhas.slice(0, 18), fim = linhas.slice(18).slice(-10);
  for (const l of [...topo, ...fim]) for (const p of l.split(/ {3,}|\s[|·•]\s/)) {
    const t = p.replace(/^\s*(?:local(?: de (?:realiza[cç][aã]o|prescri[cç][aã]o))?|entidade|institui[cç][aã]o|unidade|hospital ou cl[ií]nica)\s*:\s*/i, '').replace(/\s+/g, ' ').trim(), s = liso(t), i = s.search(CASA);
    if (i < 0 || i > 22 || /[.;:]\s\S|\b(?:foi|recorre|refere|enviad|encaminhad|realizad|doente|utente|nome|medic[oa] )\b/.test(s) || /:/.test(s)) continue;
    const c = t.split(/\s[-–—]\s|,|\s(?:Rua|Av\.|Avenida|Tel\.?|Telefone|NIF|www)\b/i)[0].trim(); if (c.length > 3 && c.length < 70 && c.split(' ').length < 10) return proprio(c);
  }
  return '';
}
const DR = "(?:(?:Dr|DR|Dra|DRA|Prof|PROF)\\b\\.?(?:ª|\\(a\\))? *)", NOME = "\\p{Lu}[\\p{L}'-]+(?: (?:d[aeo]s?|e|D[AEO]S?|E|\\p{Lu}\\.|\\p{Lu}[\\p{L}'-]+)){1,6}";
const SO_NOME = new RegExp(`^(${DR}*${NOME})`, 'u'), COM_DR = new RegExp(`(?:^|[\\s(:,])(${DR}+${NOME})`, 'u');
// Primeiro quem fez e assina o relatório; só depois quem o pediu.
const ASSINA = /^(?:medic[oa] (?:responsavel|relatora?|radiologista|executante|assistente|especialista)|cirurgi[ao]o?(?: principal)?|relatado por|validado por|assinado por|elaborado por)$/, PEDIU = /^(?:medic[oa](?: (?:prescritora?|requisitante|de familia))?|prescritora?|requisitante|requisitado por|responsavel)$/;
function medico(linhas) {
  const limpa = (n) => proprio(n.replace(/\s+(?:d[aeo]s?|e)$/i, '').replace(/[\s.,-]+$/, '').trim()), ps = linhas.flatMap((l) => l.trim().split(/ {3,}/));
  for (const r of [ASSINA, PEDIU]) for (let i = 0; i < ps.length; i++) {
    const m = ps[i].match(/^([^:]{4,40}):\s*(.*)$/); if (!m || !r.test(liso(m[1]))) continue;
    const n = (m[2] || ps[i + 1] || '').trim().match(SO_NOME); if (n) return limpa(n[1]);
  }
  for (const p of ps) { const m = p.match(COM_DR); if (m) return limpa(m[1]); }
  return '';
}

// ---------- conclusão ----------
const FECHO = /^(?:o medico|a medica|medic[oa]\b|dr\b|dra\b|validad|assinad|data\b|pagina|pag\.|nota:|tecnic|cedula|\(?documento|este relatorio|com os melhores|elaborad|relatado por|rua\b|tel)/;
function conclusao(linhas) {
  const i = linhas.findIndex((l) => /^\s*(?:conclus(?:ao|oes)|impressao(?: diagnostica)?|em conclusao|em resumo|sintese|diagnostico(?: (?:de alta|final|principal))?|interpretacao)\s*(?::|$)/.test(liso(l))); if (i < 0) return '';
  const out = [linhas[i].replace(/^[^:]*(?::|$)\s*/, '').trim()];
  for (const l of linhas.slice(i + 1)) { const s = liso(l); if (!s) { if (out.join('').length) break; continue; } if (FECHO.test(s) || /^[\p{Lu} ]{4,40}:?$/u.test(l.trim())) break; out.push(l.trim()); if (out.join(' ').length > 700) break; }
  return out.filter(Boolean).join('\n').replace(/ {2,}/g, ' ').slice(0, 800).trim();
}
const REMEDIO = /\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|ml|ui)\b.*\b(?:comprimid|capsul|saqueta|xarope|solucao|creme|pomada|ampola|gotas|suspensao|inalador|injet|adesivo|embalagem)/;

// ---------- a ficha ----------
/** {kind, date, title, place, doctor, notes, xs, duvidas:['date'|'title'|'kind']} */
export function fichaDe(texto, ficheiro = '') {
  const t = String(texto).normalize('NFC').replace(/\u00a0/g, ' '), linhas = t.split('\n'), curtas = linhas.map((l, i) => ({ l: l.trim(), s: liso(l), i })).filter((x) => x.s && x.s.length < 100 && !/[.;]$/.test(x.s) && !/^(?:requisi|informacao clinica|motivo|indicacao|historia|antecedentes)/.test(x.s));
  const xs = valoresDe(t), duvidas = [];
  // O tipo está quase sempre num título, no alto da folha. Só se não houver título é que se procura no resto do texto.
  let kind = '', tit = null; const alto = curtas.slice(0, 22);
  for (const x of alto) { const k = TIPOS.find(([, r]) => r.test(x.s)); if (k && !(CASA.test(x.s) && !/^(?:relatorio|boletim|receita)/.test(x.s))) { kind = k[0]; tit = x; break; } }
  if (kind !== 'Análises' && kind !== 'Receita' && xs.length >= 3) { kind = 'Análises'; tit = null; }
  // «Relatório médico» por cima de «Ressonância ao joelho»: o segundo diz mais.
  if (kind === 'Relatório médico') { const e = alto.find((x) => x.i > tit.i && x.i <= tit.i + 8 && x.s.length < 70 && EXAME.test(x.s) && x.s.search(EXAME) < 12); if (e) { kind = 'Exame'; tit = e; } }
  if (!kind) { const s = liso(t); kind = (TIPOS.find(([k, r]) => k !== 'Exame' && r.test(s)) || (EXAME.test(s) ? ['Exame'] : xs.length ? ['Análises'] : ['Outro']))[0]; duvidas.push('kind'); }
  const nomeF = ficheiro.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_+]+/g, ' ').replace(/\s*\(\d+\)$/, '').replace(/\s+/g, ' ').trim(), nomeBom = /\p{L}{4,}/u.test(nomeF) && !/^(?:scan|digitaliza|documento?|file|ficheiro|image|img|download|whatsapp|captura|screenshot|relat[oó]rio$)/i.test(nomeF);
  let title = '';
  if (kind === 'Exame' && tit) { title = frase((tit.l.split(/ {3,}/).find((p) => EXAME.test(liso(p))) || tit.l).replace(/^(?:relat[oó]rio (?:d[aeo]s? )?|exame(?: realizado)?\s*:\s*|estudo\s*:\s*|tipo de exame\s*:\s*)/i, '').replace(/[\s:.-]+$/, '')); title = title.charAt(0).toLocaleUpperCase('pt') + title.slice(1); if (title.length > 90) title = title.slice(0, 88).replace(/\s\S*$/, '') + '…'; }
  else if (kind === 'Análises') title = /\burina\b/.test(liso(t)) && !xs.length ? 'Análises à urina' : 'Análises clínicas';
  else if (tit) title = frase(tit.l.split(/ {3,}/)[0]).replace(/\s*(?:\bn\.?\s?[º°]|:).*$/i, '').slice(0, 90);
  if (title.length < 3) { title = nomeBom ? nomeF.charAt(0).toLocaleUpperCase('pt') + nomeF.slice(1) : kind === 'Outro' ? 'Relatório' : kind; duvidas.push('title'); }
  const { data, certa } = dataDoRelatorio(t); if (!certa) duvidas.push('date');
  let notes = conclusao(linhas); notes = notes.charAt(0).toLocaleUpperCase('pt') + notes.slice(1);
  if (kind === 'Receita') { const r = linhas.filter((l) => REMEDIO.test(liso(l))).slice(0, 8).map((l) => l.trim().replace(/ {2,}/g, ' ')); if (r.length) notes = r.join('\n'); }
  return { kind, date: data, title, place: sitio(linhas), doctor: medico(linhas), notes, xs, duvidas };
}
