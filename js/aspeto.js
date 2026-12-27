// Personalizar: estilo, modo claro/escuro, 30 paletas (nenhuma castanha) e pares de letras.
// O aspeto fica neste aparelho (localStorage, para abrir já com as cores certas) e na conta (settings 'aspeto').
import { db } from './db.js';
import { vibra, vibraOn, animOn } from './toque.js';
import { abreMenu } from './menu.js';
import { marcaAnim } from './nuvens.js';

export const ESTILOS = [
  ['vidro', 'Vidro', 'Vidro líquido, cores atrás do vidro'],
  ['nuvens', 'Nuvens', 'Céu de sonho, com nuvens a passar'],
  ['atelier', 'Atelier', 'Papel creme e letra serifada'],
  ['prata', 'Prata', 'Monocromático, metal escovado'],
  ['nexus', 'Nexus', 'Azul-noite com vidro escuro'],
  ['brasa', 'Brasa', 'Preto com brilho vermelho e laranja']
];
const THEME_OF = { vidro: ['vidro-claro', 'vidro-escuro'], nuvens: ['nuvens-claro', 'nuvens-escuro'], atelier: ['atelier-claro', 'atelier-escuro'], prata: ['prata-claro', 'prata-escuro'], nexus: ['nexus', 'nexus'], brasa: ['brasa', 'brasa'] };
const SO_ESCURO = ['nexus', 'brasa'];
export const BG_OF = { 'vidro-claro': '#eef0f6', 'vidro-escuro': '#050507', 'nuvens-claro': '#c3b1ec', 'nuvens-escuro': '#17143f', 'atelier-claro': '#f3eee5', 'atelier-escuro': '#121317', nexus: '#03050b', brasa: '#070708', 'prata-claro': '#e7e7ea', 'prata-escuro': '#0c0c0e' };

// [id, nome, cor principal, três cores de fundo]
export const PALETAS = [
  ['oceano', 'Oceano', '#0071e3', ['#78aaff', '#7fe0ff', '#9be7c8']],
  ['lavanda', 'Lavanda', '#7c5cff', ['#b9a3ff', '#ffb3e6', '#a3c8ff']],
  ['rosa-cha', 'Rosa-chá', '#e5487f', ['#ffb0c8', '#ffd6a5', '#c9b6ff']],
  ['menta', 'Menta', '#12a37f', ['#8ff0c8', '#a8e6ff', '#d4f7a1']],
  ['por-do-sol', 'Pôr do sol', '#ff6a3d', ['#ffb07a', '#ff8fb1', '#ffd36e']],
  ['tejo', 'Tejo', '#0e7490', ['#7dd3fc', '#5eead4', '#a5b4fc']],
  ['lima', 'Lima', '#6b8e00', ['#e6f56b', '#a7f3d0', '#fde68a']],
  ['cereja', 'Cereja', '#d61f45', ['#ff8a9e', '#ffc2d1', '#ffb38a']],
  ['indigo', 'Índigo', '#4f46e5', ['#a5b4fc', '#c4b5fd', '#93c5fd']],
  ['coral', 'Coral', '#ff5a5f', ['#ffa3a6', '#ffd1a1', '#a8d8ff']],
  ['floresta', 'Floresta', '#15803d', ['#86efac', '#bef264', '#99f6e4']],
  ['uva', 'Uva', '#9333ea', ['#d8b4fe', '#f0abfc', '#a5b4fc']],
  ['ceu', 'Céu', '#0ea5e9', ['#bae6fd', '#a5f3fc', '#c7d2fe']],
  ['framboesa', 'Framboesa', '#db2777', ['#f9a8d4', '#fda4af', '#c4b5fd']],
  ['ardosia', 'Ardósia', '#475569', ['#cbd5e1', '#bfdbfe', '#e2e8f0']],
  ['turquesa', 'Turquesa', '#0d9488', ['#99f6e4', '#a5f3fc', '#bbf7d0']],
  ['girassol', 'Girassol', '#d99a00', ['#fde047', '#fdba74', '#fef08a']],
  ['ameixa', 'Ameixa', '#a21caf', ['#f0abfc', '#f9a8d4', '#c4b5fd']],
  ['glaciar', 'Glaciar', '#0891b2', ['#e0f2fe', '#cffafe', '#ddd6fe']],
  ['pessego', 'Pêssego', '#f0604d', ['#fecaca', '#fed7aa', '#fbcfe8']],
  ['esmeralda', 'Esmeralda', '#059669', ['#6ee7b7', '#a7f3d0', '#bae6fd']],
  ['meia-noite', 'Meia-noite', '#1e40af', ['#93c5fd', '#a5b4fc', '#c4b5fd']],
  ['algodao', 'Algodão-doce', '#ec4899', ['#fbcfe8', '#bae6fd', '#ddd6fe']],
  ['salva', 'Salva', '#4f8a64', ['#c7e3cf', '#e3eed9', '#d6e6f2']],
  ['grafite', 'Grafite', '#3f3f46', ['#d4d4d8', '#e4e4e7', '#c7d2fe']],
  ['laranja', 'Laranja', '#f97316', ['#fdba74', '#fde68a', '#fecaca']],
  ['mirtilo', 'Mirtilo', '#2563eb', ['#93c5fd', '#c4b5fd', '#a5f3fc']],
  ['hortela', 'Hortelã', '#10b981', ['#a7f3d0', '#fbcfe8', '#bae6fd']],
  ['aurora', 'Aurora', '#8b5cf6', ['#c4b5fd', '#86efac', '#7dd3fc']],
  ['azulejo', 'Azulejo', '#1d4ed8', ['#fcd34d', '#93c5fd', '#fda4af']]
];

// [id, nome, letra do texto, letra dos títulos, peso, espaçamento, letra do Diário, famílias Google Fonts]
export const LETRAS = [
  ['estilo', 'Original do estilo', null, null, null, null, null, null],
  ['inter', 'Inter', "'Inter'", "'Inter'", 700, '-.04em', "'Inter'", null],
  ['fraunces', 'Fraunces + Inter', "'Inter'", "'Fraunces'", 400, '-.02em', "'Fraunces'", null],
  ['playfair', 'Playfair + Inter', "'Inter'", "'Playfair Display'", 600, '-.01em', "'Playfair Display'", 'Playfair+Display:wght@500;600'],
  ['dm', 'DM Serif + DM Sans', "'DM Sans'", "'DM Serif Display'", 400, '-.01em', "'DM Serif Display'", 'DM+Sans:wght@400;500;600;700&family=DM+Serif+Display'],
  ['grotesk', 'Space Grotesk', "'Space Grotesk'", "'Space Grotesk'", 700, '-.03em', "'Space Grotesk'", 'Space+Grotesk:wght@400;500;600;700'],
  ['manrope', 'Manrope', "'Manrope'", "'Manrope'", 800, '-.03em', "'Manrope'", 'Manrope:wght@400;500;600;700;800'],
  ['sora', 'Sora', "'Sora'", "'Sora'", 700, '-.03em', "'Sora'", 'Sora:wght@400;500;600;700'],
  ['outfit', 'Outfit + Lora', "'Outfit'", "'Outfit'", 700, '-.02em', "'Lora'", 'Outfit:wght@400;500;600;700&family=Lora:ital,wght@0,400;1,400'],
  ['instrument', 'Instrument Serif + Inter', "'Inter'", "'Instrument Serif'", 400, '-.01em', "'Instrument Serif'", 'Instrument+Serif:ital@0;1']
];
export const CANTOS = [['suave', 'Suaves', null], ['redondo', 'Redondos', '30px'], ['reto', 'Retos', '12px']];

const DEFAULT = { estilo: 'vidro', modo: 'claro', paleta: null, letra: 'estilo', cantos: 'suave' };
const loadedFonts = new Set();
function loadFont(fam) {
  if (!fam || loadedFonts.has(fam)) return;
  loadedFonts.add(fam);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + fam + '&display=swap';
  document.head.appendChild(l);
}
export const loadAllFonts = () => LETRAS.forEach((f) => loadFont(f[7]));

export function fromTheme(themeId) {
  for (const [est, [c, e]] of Object.entries(THEME_OF)) {
    if (themeId === c) return { estilo: est, modo: SO_ESCURO.includes(est) ? 'escuro' : 'claro' };
    if (themeId === e) return { estilo: est, modo: 'escuro' };
  }
  return { estilo: 'vidro', modo: 'claro' };
}

export function getAspeto() {
  try {
    const a = JSON.parse(localStorage.getItem('fp-aspeto') || 'null');
    if (a) return { ...DEFAULT, ...a };
  } catch (e) { /* valor estragado: usa o tema guardado */ }
  return { ...DEFAULT, ...fromTheme(localStorage.getItem('fp-theme') || 'vidro-claro') };
}

const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const isDark = (a) => SO_ESCURO.includes(a.estilo) || (a.modo === 'auto' ? !!(media && media.matches) : a.modo === 'escuro');
export const themeOf = (a) => THEME_OF[a.estilo][isDark(a) ? 1 : 0];

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function hue(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return -1;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
// No escuro, laranjas e amarelos sobre preto ficam castanhos (regra: nunca castanho escuro).
// Esses tons passam a magenta/rosa no fundo; a cor de destaque mantém-se viva.
const darkSafe = (c) => { const h = hue(c); return h >= 8 && h <= 70 ? '#e0408a' : c; };

// Contraste entre duas cores (1 a 21). Texto normal precisa de 4,5 para se ler bem.
const contraste = (a, b) => { const x = lum(a) + 0.05, y = lum(b) + 0.05; return x > y ? x / y : y / x; };
const LEGIVEL = 4.5;
const escurece = (hex, k) => { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join(''); };
// Letras em cima da cor de destaque: brancas se se lerem bem, senão escuras.
export const letraSobre = (acc) => (contraste(acc, '#ffffff') >= LEGIVEL ? '#fff' : '#0b0b0f');
// Letras da cor de destaque sobre fundo claro: a cor escurece até se ler bem (com folga, porque
// as caixas são coloridas). Amarelos e laranjas escurecidos ficam castanhos, por isso usam a cor do texto.
export function textoDestaque(acc) {
  const h = hue(acc), alvo = 5.6;
  if (contraste(acc, '#ffffff') >= alvo) return acc;
  if (h >= 5 && h <= 70) return 'var(--ink)';
  let k = 1, c = acc;
  while (contraste(c, '#ffffff') < alvo && k > 0.3) { k -= 0.02; c = escurece(acc, k); }
  return c;
}

// No escuro a cor clareia até se ler sobre as caixas (o azul da noite das Nuvens é o fundo mais exigente).
function destaqueEscuro(acc) {
  const n = parseInt(acc.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255];
  for (let k = 0.72; ; k -= 0.04) {
    const c = '#' + v.map((x) => Math.round(x * k + 255 * (1 - k)).toString(16).padStart(2, '0')).join('');
    if (k < 0.3 || contraste(c, '#1b1847') >= 5) return `color-mix(in srgb, ${acc} ${Math.round(k * 100)}%, #fff)`;
  }
}

function paletteCss(p, dark, estilo) {
  const [, , acc, [o1, o2, o3]] = p;
  const accent = dark ? destaqueEscuro(acc) : acc;
  const onAccent = dark ? '#0b0b0f' : letraSobre(acc);
  const texto = dark ? accent : textoDestaque(acc);
  const quente = texto === 'var(--ink)';
  let css = `--accent: ${accent}; --accent-text: ${texto}; --on-accent: ${onAccent}; --o1: ${dark ? darkSafe(o1) : o1}; --o2: ${dark ? darkSafe(o2) : o2}; --o3: ${dark ? darkSafe(o3) : o3};`;
  if (estilo === 'vidro' || estilo === 'nexus' || estilo === 'brasa') {
    const a = dark ? 38 : 58;
    const orb = (c, pos, size) => `radial-gradient(${size} at ${pos}, color-mix(in srgb, ${dark ? darkSafe(c) : c} ${a}%, transparent), transparent 62%)`;
    css += ` --bg: ${dark ? '#050507' : `color-mix(in srgb, ${acc} 6%, #f1f2f6)`};`;
    css += ` --orbs: ${orb(o1, '12% 8%', '620px 520px')}, ${orb(o2, '88% 14%', '680px 560px')}, ${orb(o3, '62% 100%', '820px 680px')};`;
    css += ` --nav-active-text: ${dark ? '#fff' : quente ? texto : `color-mix(in srgb, ${texto} 85%, #000)`};`;
  } else if (estilo === 'nuvens') { // o céu e as nuvens ficam; a paleta muda só a cor de destaque
    css += ` --nav-active-text: ${dark ? '#fff' : quente ? texto : `color-mix(in srgb, ${acc} 70%, #000)`};`;
  } else if (estilo === 'atelier') {
    css += ` --nav-active-text: ${dark ? '#fff' : '#1d2433'};`;
  }
  return css;
}

export function applyAspeto(a, { save = true } = {}) {
  a = { ...DEFAULT, ...a };
  if (SO_ESCURO.includes(a.estilo)) a.modo = 'escuro';
  const theme = themeOf(a);
  const root = document.documentElement;
  const mudou = root.dataset.theme !== theme;
  root.dataset.theme = theme;
  let css = '';
  const p = a.paleta && PALETAS.find((x) => x[0] === a.paleta);
  if (p) css += paletteCss(p, isDark(a), a.estilo);
  if (theme === 'brasa') loadFont('Oswald:wght@500;600;700');
  const f = LETRAS.find((x) => x[0] === a.letra);
  if (f && f[2]) {
    loadFont(f[7]);
    css += ` --font: ${f[2]}, system-ui, -apple-system, 'Segoe UI', sans-serif; --display: ${f[3]}, Georgia, serif; --dw: ${f[4]}; --dls: ${f[5]}; --write: ${f[6]}, Georgia, serif;`;
  }
  const c = CANTOS.find((x) => x[0] === a.cantos);
  if (c && c[2]) css += ` --r: ${c[2]};`;
  let st = document.getElementById('fp-aspeto');
  if (!st) { st = document.createElement('style'); st.id = 'fp-aspeto'; document.head.appendChild(st); }
  st.textContent = css ? `:root[data-theme="${theme}"] { ${css} }` : '';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = BG_OF[theme];
  localStorage.setItem('fp-theme', theme);
  if (mudou) window.dispatchEvent(new Event('fp-tema'));
  document.querySelectorAll('.theme-pick').forEach((s) => { s.value = theme; });
  if (save) {
    localStorage.setItem('fp-aspeto', JSON.stringify(a));
    db.set('settings', 'aspeto', a).catch(() => {});
  }
  return a;
}

export function initAspeto() {
  applyAspeto(getAspeto(), { save: false });
  if (media && media.addEventListener) media.addEventListener('change', () => { const a = getAspeto(); if (a.modo === 'auto') applyAspeto(a, { save: false }); });
  // Outro aparelho mudou o aspeto: aplica aqui também.
  window.addEventListener('fp-sync', async (e) => {
    if (e.detail && e.detail.stores && !e.detail.stores.includes('settings')) return;
    const remote = await db.get('settings', 'aspeto');
    if (remote && JSON.stringify(remote) !== JSON.stringify(getAspeto())) { localStorage.setItem('fp-aspeto', JSON.stringify(remote)); applyAspeto(remote, { save: false }); }
  });
}

// ---------- página Personalizar ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderPersonalizar(main) {
  loadAllFonts();
  let a = getAspeto();
  const paint = () => {
    const dark = isDark(a);
    main.innerHTML = `
      <div class="ps">
        <div class="page-head"><div><h1 class="title">Personalizar</h1><div class="subtitle">Escolhe o estilo, as cores e as letras. Vês o resultado logo, em toda a app.</div></div>
          <button class="btn ghost" data-reset>Repor o original</button></div>
        <section class="card ps-preview" aria-label="Pré-visualização">
          <div class="ps-pv-side"><span class="ps-pv-logo">40</span><span class="on">Início</span><span>Diário</span><span>Instagram</span><span>Trabalho</span></div>
          <div class="ps-pv-main">
            <span class="eyebrow">Terça-feira, 15 de dezembro</span>
            <div class="ps-pv-title">Boa tarde, Quarenta.</div>
            <div class="ps-pv-cards">
              <div class="ps-pv-card"><span class="eyebrow">O meu dia</span><b>3 tarefas</b><span class="ps-pv-btn">Abrir o Trabalho</span></div>
              <div class="ps-pv-card inv"><span class="eyebrow">Hábitos</span><b>4 de 5</b><span class="ps-pv-bar"><i></i></span></div>
              <div class="ps-pv-card"><span class="eyebrow">Diário</span><p class="ps-pv-write">Hoje o Tejo estava cor de prata…</p></div>
            </div>
          </div>
        </section>

        <section class="card ps-sec"><h2 class="card-title">Estilo</h2>
          <div class="ps-styles">${ESTILOS.map(([id, n, d]) => `<button class="ps-style ps-style-${id}" data-estilo="${id}" aria-pressed="${a.estilo === id}"><span class="ps-style-sw" aria-hidden="true"></span><b>${n}</b><span>${d}</span></button>`).join('')}</div>
          <div class="ps-row"><span class="ps-lbl">Modo</span><div class="seg" role="radiogroup" aria-label="Modo">${[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Automático']].map(([id, n]) => `<button role="radio" data-modo="${id}" aria-checked="${a.modo === id}" aria-selected="${a.modo === id}" ${a.estilo === 'nexus' && id !== 'escuro' ? 'disabled' : ''}>${n}</button>`).join('')}</div>${a.modo === 'auto' ? '<span class="hint">Segue o modo do telemóvel ou do computador.</span>' : ''}${a.estilo === 'nexus' ? '<span class="hint">O Nexus é sempre escuro.</span>' : ''}</div>
          <div class="ps-row"><span class="ps-lbl">Cantos</span><div class="seg" role="radiogroup" aria-label="Cantos">${CANTOS.map(([id, n]) => `<button role="radio" data-cantos="${id}" aria-checked="${a.cantos === id}" aria-selected="${a.cantos === id}">${n}</button>`).join('')}</div></div>
          <div class="ps-row"><span class="ps-lbl">Animações</span><div class="seg" role="radiogroup" aria-label="Animações entre ecrãs">${[['1', 'Ligadas'], ['0', 'Desligadas']].map(([v, n]) => `<button role="radio" data-anim="${v}" aria-checked="${animOn() === (v === '1')}" aria-selected="${animOn() === (v === '1')}">${n}</button>`).join('')}</div></div>
          <div class="ps-row"><span class="ps-lbl">Vibração</span><div class="seg" role="radiogroup" aria-label="Vibração ao tocar">${[['1', 'Ligada'], ['0', 'Desligada']].map(([v, n]) => `<button role="radio" data-vibra="${v}" aria-checked="${vibraOn() === (v === '1')}" aria-selected="${vibraOn() === (v === '1')}">${n}</button>`).join('')}</div><span class="hint">Só no telemóvel: um toque leve nos botões e ao concluir tarefas.</span></div>
          <div class="ps-row"><span class="ps-lbl">Fotografias no topo</span><div class="seg" role="radiogroup" aria-label="Fotografias no topo das secções">${[['1', 'Ligadas'], ['0', 'Desligadas']].map(([v, n]) => `<button role="radio" data-ilu="${v}" aria-checked="${(localStorage.getItem('fp-ilu') !== '0') === (v === '1')}" aria-selected="${(localStorage.getItem('fp-ilu') !== '0') === (v === '1')}">${n}</button>`).join('')}</div><span class="hint">Fotografias e vídeos reais no topo de cada secção. O Diário fica só com a escrita.</span></div>
          <div class="ps-row"><span class="ps-lbl">Paisagem no Início</span><div class="seg" role="radiogroup" aria-label="Paisagem no Início">${[['1', 'Ligada'], ['0', 'Desligada']].map(([v, n]) => `<button role="radio" data-pais="${v}" aria-checked="${(localStorage.getItem('fp-pais') !== '0') === (v === '1')}" aria-selected="${(localStorage.getItem('fp-pais') !== '0') === (v === '1')}">${n}</button>`).join('')}</div><span class="hint">${a.estilo === 'nuvens' ? 'No estilo Nuvens, o céu do próprio tema ocupa o lugar da paisagem.' : 'Lisboa a sério, que muda com a hora: manhã, dia, pôr do sol e noite.'}</span></div>
        </section>

        <section class="card ps-sec"><div class="ps-sec-head"><h2 class="card-title">Paleta de cores</h2><span class="hint">${['atelier', 'prata', 'nuvens'].includes(a.estilo) ? 'Neste estilo a paleta muda a cor de destaque.' : '30 paletas, cada uma em claro e escuro.'}</span></div>
          <div class="ps-palettes">
            <button class="ps-pal ps-pal-orig" data-paleta="" aria-pressed="${!a.paleta}"><span class="ps-pal-sw"><i></i><i></i><i></i></span><b>Original</b></button>
            ${PALETAS.map(([id, n, acc, o]) => { const oo = dark ? o.map(darkSafe) : o; return `<button class="ps-pal" data-paleta="${id}" aria-pressed="${a.paleta === id}" style="--a:${acc};--o1:${oo[0]};--o2:${oo[1]};--o3:${oo[2]};--pbg:${dark ? '#0a0a0d' : `color-mix(in srgb, ${acc} 7%, #f6f7fa)`}"><span class="ps-pal-sw"><i></i><i></i><i></i></span><b>${esc(n)}</b></button>`; }).join('')}
          </div>
        </section>

        <section class="card ps-sec"><h2 class="card-title">Menu</h2>
          <div class="ps-row"><button class="btn ghost" type="button" data-menu>Organizar o menu</button><span class="hint">Escolhe as secções que aparecem e a ordem delas, no computador e no telemóvel.</span></div>
        </section>

        <section class="card ps-sec"><h2 class="card-title">Letras</h2>
          <div class="ps-fonts">${LETRAS.map(([id, n, body, disp, w, ls]) => `<button class="ps-font" data-letra="${id}" aria-pressed="${a.letra === id}"><span class="ps-font-aa" style="${disp ? `font-family:${disp},serif;font-weight:${w};letter-spacing:${ls}` : 'font-family:var(--display);font-weight:var(--dw)'}">Aa</span><span class="ps-font-t"><b>${esc(n)}</b><span style="${body ? `font-family:${body},sans-serif` : ''}">Boa tarde, Quarenta. 0123</span></span></button>`).join('')}</div>
        </section>
      </div>`;
  };
  const onClick = (e) => {
    const b = e.target.closest('button');
    if (!b || !main.contains(b) || b.disabled) return;
    if (b.hasAttribute('data-menu')) { abreMenu(); return; }
    if (b.dataset.estilo) a.estilo = b.dataset.estilo;
    else if (b.dataset.modo) a.modo = b.dataset.modo;
    else if (b.dataset.cantos) a.cantos = b.dataset.cantos;
    else if (b.dataset.paleta !== undefined) a.paleta = b.dataset.paleta || null;
    else if (b.dataset.letra) a.letra = b.dataset.letra;
    else if (b.hasAttribute('data-reset')) a = { ...DEFAULT };
    else if (b.dataset.pais) { localStorage.setItem('fp-pais', b.dataset.pais); paint(); return; }
    else if (b.dataset.ilu) { localStorage.setItem('fp-ilu', b.dataset.ilu); document.querySelectorAll('.ilu-box').forEach((x) => { x.parentNode.classList.remove('tem-ilu'); x.remove(); }); paint(); return; }
    else if (b.dataset.anim) { localStorage.setItem('fp-anim', b.dataset.anim); marcaAnim(); paint(); return; }
    else if (b.dataset.vibra) { localStorage.setItem('fp-vibra', b.dataset.vibra); if (b.dataset.vibra === '1') vibra('feito'); paint(); return; }
    else return;
    const y = window.scrollY, my = main.scrollTop;
    a = applyAspeto(a);
    paint();
    window.scrollTo(0, y); main.scrollTop = my;
  };
  main.addEventListener('click', onClick);
  paint();
  return () => main.removeEventListener('click', onClick);
}
