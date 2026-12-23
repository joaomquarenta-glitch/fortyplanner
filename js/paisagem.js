// O topo do Início: uma fotografia de Lisboa (js/reais.js) com o tempo que lá faz e à hora que é.
// Sol, algumas nuvens, nublado, nevoeiro, nascer e pôr do sol, noite; quando chove, com chuva por cima.
import { re } from './reais.js';

// Nascer e pôr do sol aproximados em Lisboa, por mês (horas decimais, hora local).
const NASCER = [7.9, 7.6, 7.1, 7.3, 6.7, 6.2, 6.3, 6.8, 7.3, 7.8, 7.3, 7.8];
const POR = [17.6, 18.2, 18.7, 20.2, 20.7, 21.1, 21.1, 20.6, 19.9, 19.2, 17.6, 17.3];

export function fase(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, m = d.getMonth();
  const nas = NASCER[m], por = POR[m];
  if (h < nas - 0.7 || h > por + 0.8) return { nome: 'noite', h, nas, por };
  if (h < nas + 0.8) return { nome: 'madrugada', h, nas, por };
  if (h > por - 1) return { nome: 'poente', h, nas, por };
  return { nome: 'dia', h, nas, por };
}

// O céu que está em Lisboa, a partir do código do Open-Meteo (WMO).
export function ceu(code) {
  if (code == null || code < 0) return '';
  if (code === 45 || code === 48) return 'nevoeiro';
  if (code >= 51) return code >= 71 && code <= 77 ? 'nublado' : 'chuva'; // chuvisco, chuva, aguaceiros e trovoada
  return code === 3 ? 'nublado' : code === 2 ? 'nuvens' : 'limpo';
}
const HORA = { noite: 'lisboa-noite', madrugada: 'lisboa-manha', poente: 'lisboa-poente' };
const DIA = { limpo: 'lisboa-limpo', nuvens: 'lisboa-sol', nublado: 'lisboa-nublado', chuva: 'lisboa-nublado', nevoeiro: 'lisboa-nevoeiro' };
// Com céu aberto manda a hora (nascer e pôr do sol, noite); com o céu tapado manda o tempo.
export function lisboa(nome, c) {
  if (nome === 'noite') return HORA.noite;
  if (nome !== 'dia' && !['nublado', 'chuva', 'nevoeiro'].includes(c)) return HORA[nome];
  return DIA[c] || 'lisboa'; // sem se saber o tempo: o vídeo da cidade
}
const CHUVA = `<svg class="pz-chuva" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${Array.from({ length: 90 }, (_, i) => { const x = (i * 397) % 1230, y = (i * 211) % 600; return `<line x1="${x}" y1="${y}" x2="${x - 7}" y2="${y + 22}" style="--dl:-${((i * 37) % 100) / 100}s"/>`; }).join('')}</svg>`;
export function paisagemHtml(d = new Date(), tempo = null) {
  const c = ceu(tempo?.code);
  return re(lisboa(fase(d).nome, c)) + (c === 'chuva' ? CHUVA : '');
}

// Monta a paisagem num elemento e atualiza-a de 5 em 5 minutos. Devolve a função para parar.
export function montaPaisagem(el, tempo) {
  if (!el) return () => {};
  let w = tempo;
  const draw = () => { el.innerHTML = paisagemHtml(new Date(), w); el.dataset.fase = fase().nome; el.dataset.ceu = ceu(w?.code); };
  draw();
  const t = setInterval(draw, 5 * 60 * 1000);
  const stop = () => clearInterval(t);
  stop.tempo = (x) => { w = x; draw(); };
  return stop;
}
