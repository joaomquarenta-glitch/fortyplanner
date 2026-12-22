// Heróis: dados e utilitários comuns (guardar com calma, tempos, perguntas, texto).
// Store 'herois' (sincroniza, cifrado):
//   'livro' {titulo, subtitulo, autor, dedicatoria, nomes, pais: [{id, papel, nome}], capa: Blob|null}
//   'cap:<id>' {id, n, titulo, tema, estado, texto, antes, notas, updated}
//   'ent:<id>' {id, titulo, quem, data, local, tema, link, ficheiro: {nome, tam, em: [aparelhos onde está], copia: data em que a pessoa disse ter cópia}|null, dur, notas, segs: [{id, t (s), quem, txt, cap}], created}
//   'foto:<id>' {id, cap, img: Blob, leg, created}
//   'perguntas' {feitas: [texto], minhas: {tema: [texto]}, listas: {tema: [texto]}, nomes: {tema: nome}}
//      listas: a lista inteira de um tema, a partir da primeira pergunta mudada ou apagada (as da app incluídas)
//   'resp:<id>' {id, tema, q: texto da pergunta, txt, updated}  (uma por registo, para dois aparelhos não se atropelarem)
//   'som:<id>' e 'lixo:<id>': o som guardado na conta e as entrevistas apagadas (js/her-som.js)
// Store 'videos' (só neste aparelho, nunca sai): <id da entrevista> → File | {handle}
import { db } from './db.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const dataTxt = (k) => { if (!k) return ''; const [y, m, d] = k.split('-').map(Number); return `${d} de ${MES[m - 1]} de ${y}`; };
export const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const relogio = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600); return (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
// «12:34», «1:02:03» ou «754» → segundos (null se não for um tempo)
export const lerTempo = (t) => { t = String(t || '').trim(); return /^\d+(:\d{1,2}){0,2}$/.test(t) ? t.split(':').reduce((s, x) => s * 60 + Number(x), 0) : null; };
export const palavras = (t) => (String(t || '').match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).length;
export const ESTADOS = [['ideia', 'Ideia'], ['rascunho', 'Rascunho'], ['rever', 'A rever'], ['pronto', 'Pronto']];
export const PAIS_BASE = [{ id: 'pai', papel: 'Pai', nome: '' }, { id: 'mae', papel: 'Mãe', nome: '' }];
export const nomeDe = (livro, id) => { const p = (livro.pais || PAIS_BASE).find((x) => x.id === id); return p ? p.nome || p.papel : id === 'ambos' ? 'Os dois' : ''; };

export const TEMAS = [
  ['raizes', 'As raízes', ['Como se chamavam os teus avós e o que te lembras deles?', 'De que terra vem a nossa família?', 'Que histórias se contavam em casa sobre os mais antigos?', 'Como se conheceram os teus pais?', 'Há algum objeto da família que tenha passado de mão em mão?', 'Com quem és mais parecido na família?']],
  ['infancia', 'A infância', ['Como era a casa onde cresceste?', 'O que se comia ao domingo?', 'A que é que brincavas, e com quem?', 'Como ias para a escola?', 'Que cheiro ou som te leva logo à infância?', 'Do que é que tinhas medo?', 'Qual foi a maior asneira que fizeste?']],
  ['juventude', 'A juventude', ['Que sonhos tinhas aos 18 anos?', 'Como eram os bailes, as festas e as idas à praia?', 'Quem era o teu melhor amigo ou a tua melhor amiga?', 'Onde estavas no 25 de Abril de 1974?', 'Que música te faz voltar a esse tempo?', 'O que é que os teus pais não te deixavam fazer?']],
  ['amor', 'Como se conheceram', ['Qual foi a primeira coisa em que reparaste?', 'Quem deu o primeiro passo?', 'Como foi o pedido de casamento?', 'Conta-me o dia do casamento, do princípio ao fim.', 'Onde foi a vossa primeira casa?', 'Qual é o segredo para durar?']],
  ['trabalho', 'O trabalho', ['Qual foi o teu primeiro emprego e quanto ganhavas?', 'Como era um dia normal de trabalho?', 'Quem te ensinou mais?', 'Houve alguma altura em que pensaste desistir?', 'De que é que mais te orgulhas no que fizeste?']],
  ['pais', 'Serem pais', ['Como foi saber que ias ter um filho?', 'Conta-me o dia em que eu nasci.', 'O que é que te surpreendeu em seres pai ou mãe?', 'De que momento connosco tens mais saudades?', 'O que é que gostavas de ter feito de outra maneira?']],
  ['dificeis', 'Os tempos difíceis', ['Qual foi a fase mais dura que passaram?', 'Quem vos deu a mão?', 'De que é que tiveste de abdicar?', 'O que é que essa altura te ensinou?', 'O que é que nunca nos contaste, e agora podes contar?']],
  ['alegrias', 'As alegrias', ['Qual foi o dia mais feliz da tua vida?', 'Que viagem repetias amanhã?', 'O que é que te faz rir sempre?', 'Que tradição da família não pode acabar?', 'Qual é a tua fotografia preferida, e porquê?']],
  ['licoes', 'O que fica', ['Que conselho davas a ti com 20 anos?', 'O que é que aprendeste com os teus pais?', 'O que é para ti uma vida boa?', 'Como gostavas de ser lembrado?', 'O que queres dizer aos netos e a quem vier depois?', 'Quem são os teus heróis?']]
];
export const nomeTema = (id, perg) => ((perg && perg.nomes) || {})[id] || (TEMAS.find((t) => t[0] === id) || [])[1] || '';
// Uma resposta cuja pergunta já não está na lista (mudada noutro aparelho) traz a pergunta dela: nada fica escondido.
export const perguntasDe = (perg, tema, resps = []) => [...new Set([
  ...((perg.listas || {})[tema] || (TEMAS.find((t) => t[0] === tema) || [])[2] || []), ...((perg.minhas || {})[tema] || []),
  ...resps.filter((r) => r.tema === tema && r.txt.trim()).map((r) => r.q)])];
const comLista = (perg, tema, lista) => { const minhas = { ...perg.minhas }; delete minhas[tema]; return { ...perg, minhas, listas: { ...perg.listas, [tema]: lista } }; };
// As marcas «feita» vão pelo texto, e o mesmo texto pode estar em dois temas.
const noutroTema = (perg, tema, q) => TEMAS.some(([id]) => id !== tema && perguntasDe(perg, id).includes(q));
export function mudaPergunta(perg, tema, velha, nova, resps) {
  const p = comLista(perg, tema, perguntasDe(perg, tema, resps).map((q) => (q === velha ? nova : q)));
  const feita = perg.feitas.includes(velha), fica = noutroTema(perg, tema, velha);
  p.feitas = [...new Set([...perg.feitas.filter((q) => fica || q !== velha), ...(feita ? [nova] : [])])];
  return p;
}
export function tiraPergunta(perg, tema, q, resps) {
  const p = comLista(perg, tema, perguntasDe(perg, tema, resps).filter((x) => x !== q));
  if (!noutroTema(perg, tema, q)) p.feitas = perg.feitas.filter((x) => x !== q);
  return p;
}

// ---------- guardar: espera uma pausa na escrita; quem lê espera primeiro pelo que está por guardar ----------
const fila = new Map();
let escrita = Promise.resolve();
const avisos = new Set();
export const aoGuardar = (fn) => { avisos.add(fn); return () => avisos.delete(fn); };
export const porGuardar = (k) => fila.has(k);
export function guardaJa(k, v) {
  const e = fila.get(k);
  if (e) { clearTimeout(e.t); fila.delete(k); if (v === undefined) v = e.v; }
  if (v === undefined) return escrita;
  escrita = escrita.then(() => db.set('herois', k, v)).then(() => avisos.forEach((f) => f(true)), () => avisos.forEach((f) => f(false)));
  return escrita;
}
export function guarda(k, v, ms = 700) {
  clearTimeout(fila.get(k)?.t);
  fila.set(k, { v, t: setTimeout(() => guardaJa(k), ms) });
}
export const guardaTudo = () => { [...fila.keys()].forEach((k) => guardaJa(k)); return escrita; };
export async function apaga(k) { const e = fila.get(k); if (e) { clearTimeout(e.t); fila.delete(k); } await escrita; await db.del('herois', k); }

export async function lerTudo() {
  await guardaTudo();
  const all = await db.all('herois');
  const de = (p) => all.filter(([k]) => String(k).startsWith(p)).map(([, v]) => v).filter(Boolean);
  const m = new Map(all);
  return {
    livro: { titulo: 'Heróis', ...(m.get('livro') || {}) },
    caps: de('cap:').sort((a, b) => a.n - b.n || String(a.id).localeCompare(b.id)),
    ents: de('ent:').sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(b.created).localeCompare(String(a.created))),
    fotos: de('foto:').sort((a, b) => String(a.created).localeCompare(String(b.created))),
    resps: de('resp:').sort((a, b) => String(a.updated).localeCompare(String(b.updated))),
    perg: { feitas: [], minhas: {}, ...(m.get('perguntas') || {}) },
    sons: new Map(de('som:').map((s) => [s.id, s])),
    lixo: de('lixo:').sort((a, b) => String(b.em).localeCompare(String(a.em)))
  };
}
// Citações de um capítulo: as falas das entrevistas que lhe foram entregues.
export const citacoes = (ents, cap) => ents.flatMap((e) => (e.segs || []).filter((s) => s.cap === cap && s.txt).sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)).map((s) => ({ ...s, ent: e })));

// ---------- ligações de vídeo ----------
export function lerLink(url) {
  let u; try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== 'https:') return null;
  const h = u.hostname.replace(/^(www|m)\./, '');
  const yt = h === 'youtu.be' ? u.pathname.slice(1) : h === 'youtube.com' ? u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/) || [])[1] : null;
  if (yt && /^[\w-]{6,20}$/.test(yt)) return { tipo: 'youtube', id: yt, url: 'https://youtu.be/' + yt, embed: `https://www.youtube-nocookie.com/embed/${yt}?enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}` };
  const dr = h === 'drive.google.com' ? (u.pathname.match(/\/d\/([\w-]+)/) || [])[1] || u.searchParams.get('id') : null;
  if (dr && /^[\w-]{10,}$/.test(dr)) return { tipo: 'drive', id: dr, url: `https://drive.google.com/file/d/${dr}/view`, embed: `https://drive.google.com/file/d/${dr}/preview` };
  return { tipo: 'outro', url: u.href };
}
export const linkNoMinuto = (l, t) => (l.tipo === 'youtube' && t ? l.url + '?t=' + Math.floor(t) : l.url);

export async function reduzFoto(file, max = 2000) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('foto'))), 'image/jpeg', 0.88));
}
