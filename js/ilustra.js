// Ilustrações próprias de cada secção, ao lado do título. Desenhadas com as cores do tema
// (seguem a paleta, claro/escuro) e mudam com a estação do ano e com as festas de Lisboa:
// Natal em dezembro, Santos Populares em junho. Nada de castanho: o outono é vermelho e dourado.

import { SECCAO } from './reais.js';

export function estacao(d = new Date()) {
  const m = d.getMonth();
  if (m === 11 || m <= 1) return 'inverno';
  if (m <= 4) return 'primavera';
  if (m <= 7) return 'verao';
  return 'outono';
}
export function festa(d = new Date()) {
  if (d.getMonth() === 11 && d.getDate() <= 26) return 'natal';
  if (d.getMonth() === 5) return 'santos';
  return '';
}

// Objetos (traço = cor de destaque; preenchimento suave = destaque misturado com o fundo).
const OBJ = {
  diario: `<path class="f" d="M42 72q19-9 38 0V40q-19-9-38 0z M80 72q19-9 38 0V40q-19-9-38 0z"/>
    <path d="M42 72q19-9 38 0q19-9 38 0 M80 40v32 M50 48q11-4 22 0 M50 55q11-4 22 0 M50 62q11-4 18 0 M88 48q11-4 22 0 M88 55q11-4 22 0"/>
    <path class="f2" d="M116 22q12-12 22-14-4 13-18 22z"/><path d="M120 30l-10 14"/>`,
  instagram: `<rect class="f" x="50" y="32" width="60" height="44" rx="14"/><circle cx="80" cy="54" r="12"/><circle class="f2" cx="80" cy="54" r="5"/><path d="M100 40h.01"/>
    <path class="s" d="M118 30l3-6 M124 38l6-2 M120 46l6 2"/>`,
  trabalho: `<rect class="f" x="44" y="30" width="58" height="38" rx="5"/><path d="M36 72h74l-6 6H42z M54 42h26 M54 50h38 M54 58h18"/>
    <rect class="f2" x="114" y="54" width="15" height="17" rx="3"/><path d="M129 58q6 0 6 5t-6 5 M118 48q-2-4 1-7 M124 48q-2-4 1-7"/>`,
  familia: `<path class="f" d="M50 76V48l30-22 30 22v28z"/><path d="M44 52l36-27 36 27 M72 76V60h16v16"/>
    <path class="f2" d="M122 34c-3-5-11-4-11 2 0 5 6 8 11 12 5-4 11-7 11-12 0-6-8-7-11-2z"/><path class="s" d="M60 58h6v6h-6z"/>`,
  saude: `<path class="f" d="M80 78C60 64 48 54 48 42c0-9 7-15 15-15 7 0 12 4 17 10 5-6 10-10 17-10 8 0 15 6 15 15 0 12-12 22-32 36z"/>
    <path d="M38 54h24l5-10 8 20 6-12h41"/><path class="f2" d="M118 24q10 2 12 12-10-1-12-12z"/>`,
  religiao: `<path class="f" d="M46 80V54l34-24 34 24v26z"/><path d="M80 30V10 M73 16h14 M40 58l40-28 40 28 M72 80V66a8 8 0 0 1 16 0v14 M36 80h88"/>
    <circle class="f2" cx="80" cy="49" r="6"/><path class="s" d="M56 62v8 M104 62v8"/>`,
  livros: `<rect class="f" x="40" y="62" width="62" height="12" rx="2"/><rect class="f2" x="46" y="50" width="56" height="12" rx="2"/><rect class="f" x="42" y="38" width="52" height="12" rx="2"/>
    <path d="M50 38v12 M56 50v12 M50 62v12"/><rect class="f2" x="110" y="28" width="13" height="46" rx="2" transform="rotate(8 116 51)"/><path d="M60 26l6 12 M66 26l-2 12"/>`,
  dinheiro: `<ellipse class="f" cx="76" cy="72" rx="24" ry="6"/><path d="M52 72v-6c0 3 11 6 24 6s24-3 24-6v6"/><ellipse class="f2" cx="76" cy="62" rx="24" ry="6"/><path d="M52 62v-6c0 3 11 6 24 6s24-3 24-6v6"/><ellipse class="f" cx="76" cy="52" rx="24" ry="6"/>
    <path d="M76 46V28"/><path class="f2" d="M76 36q-14-2-16-14 14 1 16 14z M76 32q12-2 16-12-14 0-16 12z"/>`,
  calendario: `<rect class="f" x="50" y="26" width="60" height="54" rx="8"/><path d="M50 40h60 M64 20v12 M96 20v12"/>
    <text x="80" y="70" text-anchor="middle" class="t">{DIA}</text>`,
  revisao: `<rect class="f" x="50" y="22" width="52" height="60" rx="7"/><path d="M66 22v-4h20v4 M60 38l4 4 7-8 M78 39h14 M60 54l4 4 7-8 M78 55h14 M60 70h30"/>
    <circle class="f2" cx="114" cy="62" r="15"/><path d="M114 53v9l6 4"/>`,
  herois: `<rect class="f" x="48" y="28" width="64" height="48" rx="6"/><path d="M56 68l14-16 10 10 8-8 16 14"/><circle class="f2" cx="96" cy="42" r="5"/>
    <path class="f2" d="M122 30c-2-4-8-3-8 1 0 4 4 6 8 9 4-3 8-5 8-9 0-4-6-5-8-1z"/>`,
  podcast: `<rect class="f" x="68" y="22" width="24" height="38" rx="12"/><path d="M60 46a20 20 0 0 0 40 0 M80 66v10 M68 78h24 M74 34h12 M74 42h12"/>
    <path class="s" d="M108 34q6 8 0 16 M116 28q11 14 0 28"/>`,
  fotografia: `<rect class="f" x="44" y="34" width="72" height="44" rx="10"/><path d="M62 34l5-8h26l5 8"/><circle class="f2" cx="80" cy="56" r="13"/><circle cx="80" cy="56" r="6"/><path d="M104 44h4"/>
    <rect class="f2" x="114" y="20" width="22" height="18" rx="3" transform="rotate(10 125 29)"/>`,
  festivais: `<path class="f" d="M40 82l40-56 40 56z"/><path class="f2" d="M66 82V64a14 14 0 0 1 28 0v18z"/><path d="M80 26V14 M80 14l12 4-12 4 M30 82h100"/>
    <path class="s" d="M118 34l4 -6 M126 42l7-3 M112 26l-1-7"/>`,
  viagens: `<circle class="f2" cx="80" cy="52" r="30"/><path d="M52 44h56 M52 60h56 M80 22c-12 14-12 46 0 60 M80 22c12 14 12 46 0 60"/><path class="f" d="M112 30l20-8-6 10 6 4-8 2-4 8-2-8z"/>
    <path class="s" d="M30 84h100 M40 78q8-8 16 0"/>`,
  relaxar: `<circle class="f2" cx="80" cy="50" r="30"/><path class="f" d="M80 80c-14-8-22-19-22-33 9 1 16 6 22 14 6-8 13-13 22-14 0 14-8 25-22 33z"/><path d="M80 61V34 M58 84h44"/>
    <path class="s" d="M114 30q6 6 0 12 M122 24q10 12 0 24"/>`,
  reunioes: `<rect class="f" x="58" y="22" width="30" height="50" rx="15"/><path d="M50 52a23 23 0 0 0 46 0 M73 75v10 M62 86h22"/>
    <path class="s" d="M106 40v20 M114 32v36 M122 42v16 M130 36v28 M138 46v8"/>`,
  musica: `<circle class="f" cx="70" cy="52" r="28"/><circle class="f2" cx="70" cy="52" r="9"/><circle cx="70" cy="52" r="2"/><path d="M70 30a22 22 0 0 1 20 13 M70 74a22 22 0 0 1-20-13"/>
    <path class="s" d="M112 62V30l18-4v30 M112 62a5 5 0 1 1-10 0 5 5 0 0 1 10 0z M130 56a5 5 0 1 1-10 0 5 5 0 0 1 10 0z"/>`,
  casa: `<path class="f" d="M50 80V50l30-24 30 24v30z"/><path d="M43 55l37-30 37 30 M97 38V26h8v18"/><path class="f2" d="M72 80V62h16v18z"/><path d="M58 56h8v8h-8z M94 56h8v8h-8z M34 80h92"/>
    <path class="f2" d="M124 80V68q-9-2-9-11 0-10 9-13 9 3 9 13 0 9-9 11z"/>`,
  sonhos: `<path class="f" d="M56 74a13 13 0 0 1-1-26 20 20 0 0 1 38-6 16 16 0 0 1 13 32z"/><path class="f2" d="M112 16a14 14 0 1 0 14 20 12 12 0 0 1-14-20z"/>
    <path class="f2" d="M80 48l3.4 7 7.6 1-5.6 5.3 1.4 7.600L80 65.200l-6.8 3.7 1.4-7.600L69 56l7.6-1z"/><path class="s" d="M46 26v8 M42 30h8 M62 14v6 M59 17h6"/>`,
  mente: `<path class="f2" d="M80 52c-11-9-11-24 0-34 11 10 11 25 0 34z M80 52c-11 9-11 24 0 34 11-10 11-25 0-34z M80 52c9-11 24-11 34 0-10 11-25 11-34 0z M80 52c-9-11-24-11-34 0 10 11 25 11 34 0z"/>
    <path class="f" d="M80 52c1-13 11-23 24-24 0 13-10 23-24 24z M80 52c13 1 23 11 24 24-13 0-23-10-24-24z M80 52c-1 13-11 23-24 24 0-13 10-23 24-24z M80 52c-13-1-23-11-24-24 13 0 23 10 24 24z"/><circle class="f2" cx="80" cy="52" r="7"/>`,
  personalizar: `<path class="f" d="M80 26a26 26 0 1 0 0 52c5 0 6-4 4-8-2-5 1-9 6-9h8a12 12 0 0 0 12-12c0-13-13-23-30-23z"/>
    <circle class="f2" cx="66" cy="44" r="4"/><circle class="f2" cx="80" cy="36" r="4"/><circle class="f2" cx="95" cy="42" r="4"/><circle class="f2" cx="64" cy="60" r="4"/>`
};

// Partículas da estação: cada uma cai ou baloiça devagar (CSS), com atraso diferente.
const P = {
  inverno: '<path d="M0-4v8M-3.5-2l7 4M-3.5 2l7-4"/>',
  primavera: '<path class="pf" d="M0-4q3 0 2 3 3 1 1 3-1 3-3 1-2 2-3-1-2-2 1-3-1-3 2-3z"/>',
  verao: '<circle class="pf" r="2.2"/>',
  outono: '<path class="pf" d="M0-5q5 3 0 10-5-7 0-10z"/><path d="M0-3v7"/>'
};
// O <g> de fora põe no sítio; o de dentro anima (o CSS não pode mexer no transform do de fora).
const part = (est, x, y, i) => `<g transform="translate(${x} ${y})"><g class="p p-${est}" style="--i:${i}">${P[est]}</g></g>`;
const PONTOS = [[22, 22], [140, 18], [30, 64], [146, 70], [128, 88], [16, 90]];

const EXTRA = {
  natal: `<path class="s" d="M4 8q38 14 76 4t76 4"/>${[18, 40, 62, 98, 120, 142].map((x, i) => `<circle class="luz" style="--i:${i}" cx="${x}" cy="${x < 80 ? 10 + x / 9 : 14 + (156 - x) / 12}" r="2.6"/>`).join('')}`,
  santos: `<path class="s" d="M4 6q38 12 76 4t76 4"/>${[14, 30, 46, 62, 78, 94, 110, 126, 142].map((x, i) => `<path class="fita fita-${i % 3}" d="M${x - 6} ${8 + Math.sin(x / 26) * 3}h12l-6 9z"/>`).join('')}`,
  verao: `<circle class="sol" cx="138" cy="22" r="9"/>`,
  inverno: ''
};

export function ilustra(sec, d = new Date()) {
  const obj = OBJ[sec]; if (!obj) return '';
  const est = estacao(d), fe = festa(d);
  const parts = PONTOS.map(([x, y], i) => part(est, x, y, i)).join('');
  const extra = fe ? EXTRA[fe] : (EXTRA[est] || '');
  return `<svg class="ilu ilu-${est}${fe ? ' ilu-' + fe : ''}" viewBox="0 0 160 100" aria-hidden="true" focusable="false">
    <ellipse class="blob" cx="80" cy="56" rx="62" ry="38"/>${extra}${parts}<g class="obj">${obj.replace('{DIA}', d.getDate())}</g></svg>`;
}

// Mete a ilustração ao lado do título quando a secção não tem fotografia no topo (js/reais.js).
// Fica só no Diário, que não leva fotografias.
export function initIlustras(main) {
  const sec = () => (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];
  const poe = () => {
    const h = main.querySelector('.page-head h1.title:not(.tem-ilu)');
    if (!h || localStorage.getItem('fp-ilu') === '0') return;
    if (SECCAO[sec()]) return;
    const svg = ilustra(sec()); if (!svg) return;
    h.classList.add('tem-ilu');
    h.insertAdjacentHTML('beforeend', `<span class="ilu-box">${svg}</span>`);
  };
  new MutationObserver(poe).observe(main, { childList: true, subtree: true });
  poe();
}
