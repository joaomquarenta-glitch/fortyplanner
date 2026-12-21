// Capas de edições portuguesas que a Open Library e o Google Books costumam não ter.
// [título, autor, endereço da capa]. Confirmadas na página do livro na Wook.
const W = 'https://img.wook.pt/images/';
const CAPAS = [
  ['Pensa num número', 'John Verdon', W + 'pensa-num-numero-john-verdon/MXwxMDI3ODc5MnwxMzA4NDE2MnwxNzc4MTY0ODU2MDAwfHwx/500x'],
  ['Não abras os olhos', 'John Verdon', W + 'nao-abras-os-olhos-john-verdon/MXwxMzA1MzMyNXwxNDE5MzE5MnwxNzc3MDMwMjkzMDAwfHwx/500x'],
  ['Deixa dormir o diabo', 'John Verdon', W + 'deixa-dormir-o-diabo-john-verdon/MXwxNTAzNzgzM3wxNDE5MzIwN3wxNzc3MDI5MDIwMDAwfHwx/500x'],
  ['Fernão Capelo Gaivota', 'Richard Bach', W + 'fernao-capelo-gaivota-richard-bach/MXwxNjQ4MTg3OHwxMjA3NDQzOXwxNzc3MDI5MjUwMDAwfHwyMzQ0/500x']
];
export const semAcentos = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// O título pode trazer pontos ou um subtítulo («Não Abras os Olhos - Dave Gurney 2»): com o autor certo, conta na mesma.
export function capaPT(titulo, autor) {
  const t = semAcentos(titulo), a = semAcentos(autor);
  const c = CAPAS.find(([ct, ca]) => (semAcentos(ct) === t || (a && t.startsWith(semAcentos(ct) + ' '))) && (!a || a.includes(semAcentos(ca).split(' ').pop())));
  return c ? c[2] : '';
}
// Só se guarda uma capa que abre mesmo neste aparelho (e que não é um pixel vazio).
export const abreImagem = (url) => new Promise((ok) => {
  const im = new Image(); const t = setTimeout(() => ok(false), 9000);
  im.referrerPolicy = 'no-referrer';
  im.onload = () => { clearTimeout(t); ok(im.naturalWidth > 60 && im.naturalHeight > 80); };
  im.onerror = () => { clearTimeout(t); ok(false); };
  im.src = url;
});
