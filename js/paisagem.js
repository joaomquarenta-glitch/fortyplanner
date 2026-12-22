// Paisagem viva no topo do Início: céu que muda com a hora (madrugada, dia, pôr do sol, noite),
// sol ou lua no seu arco, estrelas, nuvens, colinas, pinheiros, uma casinha e flores a abanar.
// Chuva e nuvens seguem o tempo de Lisboa. Tudo em SVG desenhado aqui (sem imagens).
// Regra da casa: nada de castanho escuro; troncos em ameixa acinzentada.

// Nascer e pôr do sol aproximados em Lisboa, por mês (horas decimais, hora local).
const NASCER = [7.9, 7.6, 7.1, 7.3, 6.7, 6.2, 6.3, 6.8, 7.3, 7.8, 7.3, 7.8];
const POR = [17.6, 18.2, 18.7, 20.2, 20.7, 21.1, 21.1, 20.6, 19.9, 19.2, 17.6, 17.3];

// Gerador pseudoaleatório fixo para as estrelas e flores não saltarem entre redesenhos.
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function fase(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, m = d.getMonth();
  const nas = NASCER[m], por = POR[m];
  if (h < nas - 0.7 || h > por + 0.8) return { nome: 'noite', h, nas, por };
  if (h < nas + 0.8) return { nome: 'madrugada', h, nas, por };
  if (h > por - 1) return { nome: 'poente', h, nas, por };
  return { nome: 'dia', h, nas, por };
}

const CEU = {
  noite: ['#070b24', '#1b1d52', '#3a2a78'],
  madrugada: ['#2e3a8f', '#c86fb5', '#ffc6a8'],
  dia: ['#3f97ec', '#86c6f6', '#d4efff'],
  poente: ['#2d2a78', '#d9508f', '#ffb15c']
};
const TERRA = {
  noite: ['#24306a', '#1a2554', '#121a3f', '#0c1230'],
  madrugada: ['#7b86c9', '#5d74b0', '#3f6a7a', '#2f5a5a'],
  dia: ['#a8dca0', '#7cc77f', '#4fae62', '#3a9852'],
  poente: ['#8d6fb8', '#6e5aa6', '#4a4f8c', '#323a6e']
};

export function paisagemSvg(d = new Date(), tempo = null) {
  const f = fase(d), n = f.nome, ceu = CEU[n], t = TERRA[n];
  const noite = n === 'noite', dia = n === 'dia';
  const code = tempo?.code ?? -1;
  const chuva = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const nublado = chuva || code === 3 || code === 45 || code === 48;
  const r = rng(d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate());
  // sol ou lua num arco
  let p;
  if (noite) { const dur = 24 - (f.por - f.nas); let x = f.h - f.por; if (x < 0) x += 24; p = Math.min(1, Math.max(0, x / dur)); }
  else p = Math.min(1, Math.max(0, (f.h - f.nas) / (f.por - f.nas)));
  const ax = 120 + p * 960, ay = 190 - Math.sin(p * Math.PI) * 140;
  const astro = noite
    ? `<g class="pz-lua" transform="translate(${ax.toFixed(0)} ${ay.toFixed(0)})"><circle r="34" fill="#fff6d8" opacity=".14"/><circle r="22" fill="#fff4cf"/><circle cx="9" cy="-6" r="22" fill="${ceu[1]}"/></g>`
    : `<g class="pz-sol" transform="translate(${ax.toFixed(0)} ${ay.toFixed(0)})"><circle r="${dia ? 46 : 52}" fill="${dia ? '#fff7c2' : '#ffd7a0'}" opacity=".35"/><circle r="${dia ? 26 : 30}" fill="${dia ? '#ffe45c' : '#ffb84d'}"/></g>`;
  const estrelas = noite || n === 'madrugada'
    ? Array.from({ length: noite ? 60 : 18 }, () => { const x = r() * 1200, y = r() * 170, s = r() * 1.4 + 0.5; return `<circle class="pz-est" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" style="--dl:${(r() * 4).toFixed(1)}s"/>`; }).join('') : '';
  const nuvem = (x, y, s, o, dur) => `<g class="pz-nuvem" style="--dur:${dur}s;--dl:-${(r() * dur).toFixed(0)}s" opacity="${o}"><g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="46" ry="16"/><ellipse cx="-22" cy="-8" rx="24" ry="17"/><ellipse cx="16" cy="-14" rx="28" ry="21"/></g></g>`;
  const nuvens = [nuvem(200, 60, 1, nublado ? 0.95 : 0.8, 140), nuvem(700, 40, 0.7, 0.7, 180), nuvem(1000, 85, 0.85, 0.75, 160)]
    .concat(nublado ? [nuvem(450, 70, 1.3, 0.9, 120), nuvem(900, 50, 1.1, 0.85, 150)] : []).join('');
  const corNuvem = noite ? '#3b3f7a' : n === 'poente' ? '#ffd3e2' : n === 'madrugada' ? '#ffe1ec' : '#ffffff';
  const balao = dia && !chuva ? `<g class="pz-balao" transform="translate(860 80)"><path d="M0 -26c15 0 24 11 24 23 0 12-13 21-17 27h-14c-4-6-17-15-17-27C-24-15-15-26 0-26z" fill="#ff5b7f"/><path d="M0-26c6 0 9 11 9 23S5 18 3 24h-6C-5 18-9 9-9-3s3-23 9-23z" fill="#ffd166"/><rect x="-5" y="28" width="10" height="8" rx="2" fill="#6b5b95"/><path d="M-7 24l2 4M7 24l-2 4" stroke="#6b5b95" stroke-width="1.2"/></g>` : '';
  const pinheiro = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2.5" y="-6" width="5" height="12" fill="${noite ? '#2a2540' : '#5b4a6b'}"/><path d="M0-56L16-22H8L20 0H-20L-8-22H-16z" fill="${c}"/></g>`;
  const corPinho = noite ? '#0f2a3a' : n === 'dia' ? '#2f7d4f' : '#2f5560';
  const pinheiros = [[70, 214, 1.1], [104, 222, 0.8], [330, 206, 0.9], [980, 210, 1.2], [1020, 218, 0.85], [1150, 212, 1]].map(([x, y, s]) => pinheiro(x, y, s, corPinho)).join('');
  const casa = `<g transform="translate(680 212) scale(.85)"><rect x="-26" y="-26" width="52" height="30" fill="${noite ? '#c9cfe8' : '#fbf7f2'}"/><path d="M-32-24L0-48L32-24z" fill="#d6364f"/><rect x="-6" y="-12" width="12" height="16" fill="${noite ? '#4b3f74' : '#7a5ea8'}"/><rect class="${noite || n === 'poente' ? 'pz-luz' : ''}" x="12" y="-18" width="9" height="8" fill="${noite || n === 'poente' ? '#ffd55c' : '#bfe4ff'}"/><rect x="-21" y="-18" width="9" height="8" fill="${noite || n === 'poente' ? '#ffd55c' : '#bfe4ff'}"/>${d.getMonth() === 11 && d.getDate() <= 26 ? '<g class="pz-natal">' + [-28, -18, -8, 2, 12, 22].map((x, i) => `<circle cx="${x + 2}" cy="${-26 + Math.abs(x) * 0.02}" r="2" fill="${['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99'][i % 4]}" style="--dl:${i * 0.3}s"/>`).join('') + '</g>' : ''}</g>`;
  const CORES = ['#ff6fa1', '#ffd23f', '#b693ff', '#ff8fab', '#5ee0c1', '#ff7a59', '#fff1f6'];
  const flores = Array.from({ length: 22 }, (_, i) => {
    const x = 20 + i * 54 + r() * 26, y = 286 + r() * 10, hgt = 14 + r() * 18, c = CORES[Math.floor(r() * CORES.length)];
    return `<g class="pz-flor" style="--dl:-${(r() * 4).toFixed(1)}s;transform-origin:${x.toFixed(0)}px ${y.toFixed(0)}px"><path d="M${x.toFixed(0)} ${y.toFixed(0)}q${(r() * 8 - 4).toFixed(0)} ${(-hgt / 2).toFixed(0)} 0 ${(-hgt).toFixed(0)}" stroke="${noite ? '#2c5a5a' : '#3f9a52'}" stroke-width="2" fill="none"/>
      <g transform="translate(${x.toFixed(0)} ${(y - hgt).toFixed(0)})">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="3.4" ry="5.6" cy="-5" transform="rotate(${a})" fill="${c}" opacity="${noite ? 0.75 : 1}"/>`).join('')}<circle r="2.8" fill="${c === '#ffd23f' ? '#ff7a59' : '#ffe9a8'}"/></g></g>`;
  }).join('');
  const pirilampos = noite ? Array.from({ length: 12 }, () => `<circle class="pz-piri" cx="${(r() * 1200).toFixed(0)}" cy="${(225 + r() * 55).toFixed(0)}" r="2" style="--dl:${(r() * 5).toFixed(1)}s"/>`).join('') : '';
  const gotas = chuva ? `<g class="pz-chuva">${Array.from({ length: 70 }, () => { const x = r() * 1250, y = r() * 300; return `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x - 6).toFixed(0)}" y2="${(y + 16).toFixed(0)}" style="--dl:-${r().toFixed(2)}s"/>`; }).join('')}</g>` : '';
  return `<svg class="pz pz-${n}${chuva ? ' pz-chove' : ''}" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <defs><linearGradient id="pz-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ceu[0]}"/><stop offset=".6" stop-color="${ceu[1]}"/><stop offset="1" stop-color="${ceu[2]}"/></linearGradient>
      <linearGradient id="pz-esc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="${dia ? 0.28 : 0.38}"/><stop offset=".55" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
    <rect width="1200" height="300" fill="url(#pz-ceu)"/>${chuva ? '<rect width="1200" height="300" fill="#4a5578" opacity=".35"/>' : ''}
    <g fill="#fff">${estrelas}</g>${astro}<g fill="${corNuvem}">${nuvens}</g>${balao}
    <path d="M0 200C150 150 300 170 420 185S700 140 860 170 1100 150 1200 165V300H0z" fill="${t[0]}"/>
    <path d="M0 230C180 195 330 215 520 220S820 185 1000 205 1150 200 1200 210V300H0z" fill="${t[1]}"/>
    ${pinheiros}${casa}
    <path d="M0 262C200 240 400 255 600 250S950 238 1200 252V300H0z" fill="${t[2]}"/>
    <path d="M0 286C250 274 500 284 760 280S1050 274 1200 282V300H0z" fill="${t[3]}"/>
    ${flores}${pirilampos}${gotas}
    <rect width="1200" height="300" fill="url(#pz-esc)"/>
  </svg>`;
}

// Monta a paisagem num elemento e atualiza-a de 5 em 5 minutos. Devolve a função para parar.
export function montaPaisagem(el, tempo, desenho = paisagemSvg) {
  if (!el) return () => {};
  let w = tempo;
  const draw = () => { el.innerHTML = desenho(new Date(), w); el.dataset.fase = fase().nome; };
  draw();
  const t = setInterval(draw, 5 * 60 * 1000);
  const stop = () => clearInterval(t);
  stop.tempo = (x) => { w = x; draw(); };
  return stop;
}
