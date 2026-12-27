// Ícones próprios da app (traço de 1,8 px, caixa de 24): substituem os emojis da interface,
// para terem o mesmo desenho em todos os aparelhos e seguirem a cor do tema.
export const PATHS = {
  lampada: 'M9 17c0-2-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 5-3 7z M10 21h4',
  gota: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  lua: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  corrida: 'M13 4a2 2 0 1 0 0 .01 M10 21l2-6 3 3v3 M7 12l3-3 4 1 3 3 M12 9l-1 6',
  pulso: 'M3 12h4l3-7 4 14 3-7h4',
  mais: 'M12 5v14 M5 12h14',
  caderno: 'M5 4h11l3 3v13H5z M8 10h8 M8 14h8 M8 18h5',
  estrela: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
  visto: 'M5 12.5l4.5 4.5L19 7.5',
  roda: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 3v18 M4.2 7.5l15.6 9 M19.8 7.5l-15.6 9',
  camara: 'M7 3.5h10a3.5 3.5 0 0 1 3.5 3.5v10a3.5 3.5 0 0 1-3.5 3.5H7A3.5 3.5 0 0 1 3.5 17V7A3.5 3.5 0 0 1 7 3.5z M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M17 7h.01',
  alvo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z M12 12h.01',
  postit: 'M4 4h16v10l-6 6H4z M20 14h-6v6',
  alfinete: 'M9 3h6l-1 6 3 4H7l3-4z M12 13v8',
  reuniao: 'M3 12h1.5 M7 8v8 M10.5 5v14 M14 9v6 M17.5 6.5v11 M21 12h-.5',
  lapis: 'M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19z M14 6.5l3.5 3.5',
  play: 'M7 4.5l12.5 7.5L7 19.5z',
  pausa: 'M8 5v14 M16 5v14',
  anterior: 'M18 5.5L9 12l9 6.5z M6 5v14',
  seguinte: 'M6 5.5L15 12l-9 6.5z M18 5v14',
  nota: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  externo: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  fechar: 'M6 6l12 12 M18 6L6 18',
  foto: 'M4 7h3.5L9 5h6l1.5 2H20v12H4z M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  carrinho: 'M3 4h2l2.4 11h10.2L20 7H6.2 M9 20a1 1 0 1 0 0 .01 M17 20a1 1 0 1 0 0 .01',
  talheres: 'M7 3v8 M5 3v5a2 2 0 0 0 4 0V3 M7 11v10 M16 3c-2 1.5-2 5 0 7v11 M16 3v18',
  carro: 'M5 16V11l2-5h10l2 5v5 M3 16h18v3H3z M7 19v1.5 M17 19v1.5 M7.5 13.5h.01 M16.5 13.5h.01',
  cruz: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  bilhete: 'M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3z M14 4v16',
  saco: 'M5 8h14l-1 13H6z M9 8V6a3 3 0 0 1 6 0v2',
  repetir: 'M4 12a8 8 0 0 1 14-5.3L20 9 M20 4v5h-5 M20 12a8 8 0 0 1-14 5.3L4 15 M4 20v-5h5',
  aviao: 'M3 14l18-8-6 14-3-6z M12 14l3-3',
  formatura: 'M2 9l10-5 10 5-10 5z M6 11v5c3 2 9 2 12 0v-5 M22 9v6',
  recibo: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h3',
  mealheiro: 'M4 12a7 6 0 0 1 12-4h3l-1 3 2 1v4h-2l-2 3h-2v-2H9v2H7l-1.5-3A6 6 0 0 1 4 12z M14 10h.01 M9 7.5h3',
  ponto: 'M12 11.9a.1.1 0 1 0 0 .2.1.1 0 1 0 0-.2',
  grelha: 'M4 4h7v9H4z M13 4h7v5h-7z M13 11h7v9h-7z M4 15h7v5H4z',
  inteiro: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  ecra: 'M3 5h18v11H3z M8 20h8 M12 16v4',
  etiqueta: 'M3 12V4h8l10 10-8 8z M7.5 8h.01',
  pasta: 'M4 8h16v11H4z M9 8V5h6v3 M4 13h16',
  brilho: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  voltar: 'M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3',
  fogo: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 0 2 1 3 2.5 3-1.5-3 0-6 0-8z',
  olho: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  olhoFechado: 'M3 3l18 18 M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1 M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6 M9.9 9.9a3 3 0 0 0 4.2 4.2',
  festa: 'M4 20l4-12 8 8z M8 8l8 8 M14 4v2 M18 6l-1.5 1.5 M20 10h-2 M11 3l.5 1.5',
  cadeado: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  bolo: 'M4 21h16v-8H4z M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0 M12 13V9 M12 6.5a1 1 0 0 0 1-1C13 4.5 12 3 12 3s-1 1.5-1 2.5a1 1 0 0 0 1 1z',
  livro: 'M12 6c-2.5-2-5.5-2.5-9-2v14c3.5-.5 6.5 0 9 2 2.5-2 5.5-2.5 9-2V4c-3.5-.5-6.5 0-9 2z M12 6v14',
  calendario: 'M4 6h16v14H4z M4 10.5h16 M8 3v4 M16 3v4',
  telefone: 'M6 3h4l1.5 5-2.5 1.5a11 11 0 0 0 5.5 5.5L16 12.5l5 1.5v4a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z',
  grafico: 'M4 4v16h16 M7.5 15l4-5 3 3 5-7',
  som: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4z M15.5 9.5a4 4 0 0 1 0 5 M18 7a8 8 0 0 1 0 10'
};

export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name] || PATHS.etiqueta}"/></svg>`;

// Tempo a partir do código WMO (Open-Meteo): desenho próprio com sol, nuvem, chuva, neve, trovoada e nevoeiro.
export function weatherSvg(code, cls = 'wx', noite = false) {
  const sun = '<circle cx="16" cy="13" r="5" class="sun"></circle><path class="sun-r" d="M16 4.5v1.5M16 20v1.5M7.5 13H9M23 13h1.5M10 7l1 1M21 18l1 1M22 7l-1 1"></path>';
  const sunSmall = '<circle cx="13" cy="11" r="4.5" class="sun"></circle>';
  const cloud = '<path class="cl" d="M9 26h15.5a5.5 5.5 0 0 0 0-11 7.5 7.5 0 0 0-14.3 2A4.5 4.5 0 0 0 9 26z"></path>';
  const rain = '<path class="rn" d="M12 29l-1.5 3M17.5 29L16 32M23 29l-1.5 3"></path>';
  const snow = '<path class="rn" d="M12 30.5v.1M17.5 31v.1M23 30.5v.1"></path>';
  const bolt = '<path class="bt" d="M18 26l-3 5h4l-2 4"></path>';
  const fog = '<path class="fg" d="M7 14h22M5 19h26M8 24h20"></path>';
  const lua = (x, y, r) => `<path class="sun" d="M${x + r} ${y + r * .35}A${r} ${r} 0 1 1 ${x - r * .35} ${y - r}A${r * .8} ${r * .8} 0 0 0 ${x + r} ${y + r * .35}z"></path>`;
  let inner = noite ? lua(17, 17, 9) : sun;
  if (code === 1 || code === 2) inner = (noite ? lua(14, 12, 6) : sunSmall) + cloud;
  else if (code === 3) inner = cloud;
  else if (code === 45 || code === 48) inner = fog;
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) inner = cloud + rain;
  else if (code >= 71 && code <= 77) inner = cloud + snow;
  else if (code >= 95) inner = cloud + bolt;
  return `<svg class="${cls}" viewBox="0 0 36 36" aria-hidden="true">${inner}</svg>`;
}
