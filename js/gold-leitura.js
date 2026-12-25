// Gold 80 · ler os exames. O texto dos PDF e das fotografias tira-se aqui, no aparelho (lib/pdf e lib/ocr), e só depois
// de tirar o nome e os números da pessoa é que segue para os especialistas virtuais. O ficheiro nunca sai do aparelho.
import { semAcentos } from './tabela.js';

const LIB = new URL('../lib/', import.meta.url).href, MAX_PAG = 20;
export const MAX_TXT = 30000;
const uma = (f) => { let p; return () => (p ||= f().catch((e) => { p = null; throw e; })); };
const pdfjs = uma(async () => { const m = await import(LIB + 'pdf/pdf.js'); m.GlobalWorkerOptions.workerSrc = LIB + 'pdf/pdf.worker.js'; return m; });

// Reconhecimento de letras em português. Um só leitor para todas as páginas; fecha-se no fim, porque ocupa memória.
function leitorDeFotos() {
  const abre = uma(async () => { const T = await import(LIB + 'ocr/tesseract.js'), m = T.default || T; return m.createWorker('por', 1, { workerPath: LIB + 'ocr/worker.js', corePath: LIB + 'ocr/tesseract-core-simd-lstm.wasm.js', langPath: LIB + 'ocr', workerBlobURL: false }); });
  let aberto = false;
  return { pronto: abre, le: async (img) => { aberto = true; const { data } = await (await abre()).recognize(img, { rotateAuto: true }); return { t: data.text || '', c: data.confidence || 0 }; }, fecha: async () => { if (aberto) try { await (await abre()).terminate(); } catch (e) { /* não chegou a abrir */ } } };
}
async function daFoto(blob) {
  const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }), f = Math.min(2, Math.max(0.2, 2400 / Math.max(b.width, b.height))), c = document.createElement('canvas');
  c.width = Math.round(b.width * f); c.height = Math.round(b.height * f); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
}
// Um PDF traz pedaços de texto com posição: junta-se por linhas, da esquerda para a direita, para cada valor ficar ao lado do seu nome.
export function linhasDe(items) {
  const xs = items.filter((i) => i.str?.trim()).map((i) => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], h: Math.abs(i.transform[3]) || i.height || 10, w: i.width || 0 })).sort((a, b) => b.y - a.y || a.x - b.x), ls = [];
  for (const i of xs) { const l = ls.at(-1); if (l && Math.abs(l.y - i.y) < Math.max(2.5, Math.min(l.h, i.h) * 0.45)) l.xs.push(i); else ls.push({ y: i.y, h: i.h, xs: [i] }); }
  return ls.map((l) => { let fim = null; return l.xs.sort((a, b) => a.x - b.x).map((i) => { const g = fim == null ? '' : i.x - fim > l.h * 1.2 ? '   ' : i.x - fim > l.h * 0.12 ? ' ' : ''; fim = i.x + i.w; return g + i.s; }).join(''); }).join('\n');
}
/** Texto de todos os ficheiros de um exame: {texto, ocr, pior (confiança 0 a 100), cortado}. Lança {vazio} se não se ler nada. */
export async function lerFicheiros(files, passo = () => {}) {
  const fotos = leitorDeFotos(), partes = []; let ocr = false, pior = 100, cortado = false, falhou = '';
  const foto = async (img) => { const r = await fotos.le(img); ocr = true; if (r.t.trim()) pior = Math.min(pior, r.c); return r.t; };
  try {
    for (const f of files) {
      if (/^image\//.test(f.mime)) { passo('A ler uma fotografia'); await fotos.pronto(); try { partes.push(await foto(await daFoto(f.blob))); } catch (e) { falhou = 'foto'; } continue; }
      if (f.mime !== 'application/pdf' && !/\.pdf$/i.test(f.name || '')) { falhou = 'tipo'; continue; }
      const m = await pdfjs(); let tarefa, doc; // sem o leitor (sem internet) não se culpa o ficheiro
      try { tarefa = m.getDocument({ data: new Uint8Array(await f.blob.arrayBuffer()), wasmUrl: LIB + 'pdf/wasm/', isEvalSupported: false, useSystemFonts: true }); doc = await tarefa.promise; } catch (e) { falhou = e?.name === 'PasswordException' ? 'senha' : 'pdf'; tarefa?.destroy(); continue; }
      try {
        if (doc.numPages > MAX_PAG) cortado = true;
        for (let n = 1; n <= Math.min(doc.numPages, MAX_PAG); n++) {
          passo(doc.numPages > 1 ? `A ler a página ${n} de ${doc.numPages}` : 'A ler o relatório');
          const pg = await doc.getPage(n); let t = linhasDe((await pg.getTextContent()).items);
          if (t.replace(/\s/g, '').length < 60) { // página digitalizada: é uma fotografia dentro do PDF
            const v = pg.getViewport({ scale: 1 }), c = document.createElement('canvas'), w = pg.getViewport({ scale: Math.min(3, 2400 / Math.max(v.width, v.height)) }); c.width = w.width; c.height = w.height;
            await pg.render({ canvas: c, viewport: w }).promise; const o = await foto(c); if (o.trim().length > t.length) t = o; c.width = c.height = 0;
          }
          partes.push(t); pg.cleanup();
        }
      } catch (e) { falhou = 'pdf'; } finally { tarefa.destroy(); }
    }
  } finally { await fotos.fecha(); }
  let texto = partes.join('\n\n').replace(/[ \t]{4,}/g, '   ').replace(/\n{3,}/g, '\n\n').trim();
  if (texto.replace(/[^\p{L}]/gu, '').length < 20) throw Object.assign(new Error('Não consegui ler'), { vazio: true, porque: falhou });
  if (texto.length > MAX_TXT) { texto = texto.slice(0, MAX_TXT); cortado = true; }
  return { texto, ocr, pior: Math.round(pior), cortado, falta: !!falhou };
}

// ---------- tirar quem é ----------
const ROTULO = /(^|[\s|])((?:nome(?: (?:do|da|completo|social))?(?: ?(?:utente|doente|paciente|cliente))?|utente|doente|paciente|cliente|benefici[aá]rio|titular|morada|resid[eê]ncia|c[oó]digo postal|localidade|data (?:de )?nasc(?:imento|\.)?|d\. ?nasc\.?|nascid[oa] (?:a|em)|telefone|telem[oó]vel|tel\.?|tlm\.?|contacto|e-?mail|nif|contribuinte|niss|sns|n\.? ?[ºo°]? ?(?:de |do )?(?:utente|benefici[aá]rio|processo|cliente|cart[aã]o|sns|identifica[cç][aã]o|contribuinte|epis[oó]dio|requisi[cç][aã]o|pedido|exame|inscri[cç][aã]o)|processo|epis[oó]dio|requisi[cç][aã]o|cart[aã]o de cidad[aã]o|cc|bi|m[eé]dico(?: \w+)?|m[eé]dic[oa] (?:requisitante|respons[aá]vel|prescritor)|requisitante|prescritor|validado por|assinado por|t[eé]cnico|c[eé]dula(?: profissional)?|o\.? ?m\.?) ?(?::|n\.?[ºo°]))[^\n]*/gim;
const TIRADO = '[tirado]';
/** Tira o nome da pessoa, os contactos, as moradas, os números e os nomes de quem assina. O que se vê é o que se envia. */
export function semNomes(texto, nome = '') {
  let t = String(texto).normalize('NFC');
  // Rótulo sozinho: o nome vem na linha de baixo. Só conta se parecer mesmo um nome, para não apagar o que o exame diz.
  t = t.replace(/^([ \t]*(?:nome(?: completo| do (?:utente|doente))?|utente|doente|paciente|benefici[aá]rio)[ \t]*:?[ \t]*\n\s*)(\p{Lu}[\p{L}'-]*(?:[ \t]+(?:d[aeo]s?|e|\p{Lu}[\p{L}'-]*)){1,7})[ \t]*$/gimu, (tudo, a, n) => (n.split(/[ \t]+/).every((w) => /^(?:d[aeo]s?|e|\p{Lu}.*)$/u.test(w)) ? a + TIRADO : tudo));
  // Numa linha com vários rótulos («Nome: … Idade: 50 anos»), a idade e o sexo fazem falta à leitura e ficam.
  t = t.replace(ROTULO, (tudo, antes, rot) => { const fica = tudo.slice(antes.length + rot.length).match(/(?:idade|sexo|g[eé]nero|data (?:do|da|de) (?:exame|colheita|relat[oó]rio|estudo|entrada|realiza[cç][aã]o))\s*:?[^\n]*/i); return `${antes}${rot} ${TIRADO}${fica ? '   ' + fica[0].replace(ROTULO, `$1$2 ${TIRADO}`) : ''}`; });
  const ps = semAcentos(nome).split(/[^a-z]+/).filter((p) => p.length > 2 && !['das', 'dos'].includes(p));
  if (ps.length) t = t.replace(/\p{Lu}[\p{L}]+/gu, (p) => (ps.includes(semAcentos(p)) ? TIRADO : p));
  t = t.replace(/\b(?:Dr|Dra|Dr\.ª|Prof|Enf|Enf\.ª|Sr|Sra)\b\.?ª?(?:[ \t]+(?:Dr|Dra)\b\.?ª?)?(?:[ \t]+(?:d[aeo]s?[ \t]+)?\p{Lu}[\p{L}.'-]*)+/gu, TIRADO)
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, TIRADO).replace(/\b(?:https?:\/\/|www\.)\S+/gi, '')
    .replace(/\b\d{4}-\d{3}\b[^\n]*/g, TIRADO).replace(/\b(?:rua|avenida|av\.|travessa|pra[cç]a|largo|estrada|alameda|urbaniza[cç][aã]o)\s+(?:d[aeo]s?\s+)?\p{Lu}[^\n]*/giu, TIRADO)
    .replace(/(?:\+351\s?)?\b\d{3}[ .]\d{3}[ .]\d{3}\b/g, TIRADO).replace(/\b\d{7,}\b/g, TIRADO);
  return t.replace(/(\[tirado\][ \t,;]*){2,}/g, TIRADO + ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- conferir o que a IA respondeu ----------
const liso = (s) => semAcentos(String(s ?? '')).replace(/[^a-z0-9]+/g, '');
const txt = (v, n = 900) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\*\*|__|^#+\s*/gm, '').trim().slice(0, n) : '');
const lista = (v, n = 6) => (Array.isArray(v) ? v.map((x) => txt(x, 400)).filter(Boolean).slice(0, n) : []);
const nums = (s) => (String(s).match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(',', '.'));
/** Cada achado tem de trazer uma frase que exista mesmo no relatório, e não pode falar de números que lá não estão. */
export function confereExame(o, texto) {
  const base = liso(texto), ns = new Set(nums(texto)), ps = new Set(semAcentos(texto).split(/[^a-z0-9]+/));
  // Tal e qual, ou quase: a leitura de uma imagem troca espaços e pontuação, mas os números têm de estar todos lá.
  const esta = (f) => { const l = liso(f), w = semAcentos(f).split(/[^a-z0-9]+/).filter((x) => x.length > 2); return l.length > 3 && (base.includes(l) || (w.length > 3 && w.filter((x) => ps.has(x)).length / w.length >= 0.85 && nums(f).every((n) => ns.has(n)))); };
  const achados = (Array.isArray(o?.achados) ? o.achados : []).slice(0, 12).map((a) => {
    const frase = txt(a?.frase, 400), certo = esta(frase) && nums(txt(a?.titulo, 160)).every((n) => ns.has(n) || !/[.,]|\d{2}/.test(n)), estado = ['normal', 'atencao', 'urgente'].includes(a?.estado) ? a.estado : 'atencao';
    return { titulo: txt(a?.titulo, 160), frase, estado: !certo && estado === 'urgente' ? 'atencao' : estado, explica: txt(a?.explica, 600), certo };
  }).filter((a) => a.titulo || a.explica);
  const data = /^\d{4}-\d{2}-\d{2}$/.test(o?.data || '') && !Number.isNaN(Date.parse(o.data)) && Date.parse(o.data) < Date.now() + 864e5 ? o.data : '';
  return { tipo: txt(o?.tipo, 120), data, resumo: txt(o?.resumo), achados, pede: txt(o?.pede, 500) };
}
export function confereJunta(o, ids) {
  const vistos = new Set();
  return { resumo: txt(o?.resumo, 1200), especialistas: (Array.isArray(o?.especialistas) ? o.especialistas : []).map((e) => ({ quem: String(e?.quem || ''), diz: txt(e?.diz) })).filter((e) => ids.includes(e.quem) && e.diz && !vistos.has(e.quem) && vistos.add(e.quem)),
    fazer: lista(o?.fazer), evitar: lista(o?.evitar), perguntar: lista(o?.perguntar), falta: lista(o?.falta),
    consultas: (Array.isArray(o?.consultas) ? o.consultas : []).map((c) => ({ nome: txt(c?.nome, 80), quando: /^ja|já/i.test(c?.quando) ? 'ja' : /esperar/i.test(c?.quando) ? 'espera' : 'meses', porque: txt(c?.porque, 400) })).filter((c) => c.nome).slice(0, 5) };
}
/** As leituras em texto, para a reunião da equipa e para as conversas. As mais recentes primeiro. */
export function emTexto(leituras, max = 36000) {
  return leituras.map(({ doc, r }) => `Exame: ${r.tipo || doc.kind}. Data: ${doc.date || r.data || 'não se sabe'}.\n${r.resumo}\n${r.achados.filter((a) => a.certo).map((a) => `- (${a.estado}) ${a.titulo}: ${a.explica} Está escrito: «${a.frase}»`).join('\n')}${r.pede ? `\nO relatório pede: ${r.pede}` : ''}`).join('\n\n').slice(0, max);
}
