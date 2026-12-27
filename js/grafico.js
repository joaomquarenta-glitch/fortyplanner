// Gráfico grande e iluminado: <forty-grafico>. Mede-se sozinho, desenha em píxeis reais e responde ao dedo, ao rato e às setas.
// grafico({ tipo: 'linha' | 'barras', nome, rot: [rótulos do eixo], dic: [nomes completos], un, cl, zero, x: [posição de cada ponto; sem isto, à mesma distância],
//   series: [{ n, v: [números; null = ainda não aconteceu], cor, antes: true (tracejada, por trás), cores: [uma por barra] }], alvo: { n, v } })
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inteiro = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }), curto = new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 });
export const grafico = (o) => `<forty-grafico data-g="${esc(JSON.stringify(o))}"></forty-grafico>`;

export function passo(d) { const p = 10 ** Math.floor(Math.log10(d)), f = d / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

// Curva macia que passa por todos os pontos e nunca sobe nem desce para lá deles (Fritsch-Carlson).
export function macia(ps) {
  if (ps.length < 3) return ps.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  const n = ps.length, m = [], d = [];
  for (let i = 0; i < n - 1; i++) d.push((ps[i + 1][1] - ps[i][1]) / (ps[i + 1][0] - ps[i][0] || 1));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  let s = `M${ps[0][0].toFixed(1)},${ps[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (ps[i + 1][0] - ps[i][0]) / 3;
    s += `C${(ps[i][0] + h).toFixed(1)},${(ps[i][1] + m[i] * h).toFixed(1)} ${(ps[i + 1][0] - h).toFixed(1)},${(ps[i + 1][1] - m[i + 1] * h).toFixed(1)} ${ps[i + 1][0].toFixed(1)},${ps[i + 1][1].toFixed(1)}`;
  }
  return s;
}

let conta = 0;
class Grafico extends HTMLElement {
  connectedCallback() {
    if (!this.o) {
      try { this.o = JSON.parse(this.dataset.g); } catch { return; }
      this.id_ = 'gx' + ++conta; this.i = -1; this.tabIndex = 0; this.setAttribute('role', 'img');
      const o = this.o, s = o.series.find((x) => !x.antes), vs = s.v.filter((v) => v != null);
      this.setAttribute('aria-label', `${o.nome}. ${vs.length} valores${o.cl ? '' : `, o último é ${this.num(vs.at(-1) ?? 0)}`}. Usa as setas para ver cada um.`);
      this.addEventListener('pointermove', (e) => this.perto(e)); this.addEventListener('pointerdown', (e) => this.perto(e));
      this.addEventListener('pointerleave', () => this.mostra(-1)); this.addEventListener('blur', () => this.mostra(-1));
      this.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); const n = this.quantos(); this.mostra(this.i < 0 ? (d > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, this.i + d))); });
    }
    this.ro ||= new ResizeObserver(() => { const w = Math.floor(this.clientWidth); if (w > 80 && w !== this.w) { const nova = !this.w; this.w = w; this.desenha(nova); } });
    this.ro.observe(this);
  }
  disconnectedCallback() { this.ro?.disconnect(); }
  num(v) { return inteiro.format(v) + (this.o.un ? '\u00a0' + this.o.un : ''); }
  quantos() { const o = this.o; return Math.max(...o.series.filter((s) => o.tipo === 'barras' || !s.antes).map((s) => s.v.filter((v) => v != null).length)); }
  desenha(nova) {
    const o = this.o, W = this.w, H = this.clientHeight || 300, n = Math.max(...o.series.map((s) => s.v.length)), cl = o.cl ? ' ' + o.cl : '';
    const todos = o.series.flatMap((s) => s.v).filter((v) => v != null).concat(o.alvo ? [o.alvo.v] : []);
    let hi = Math.max(...todos), lo = o.zero === false ? Math.min(...todos) : Math.min(0, ...todos);
    const st = Math.max(1, passo((hi - lo || hi || 1) / 3.2)); lo = Math.floor(lo / st) * st; hi = Math.ceil((hi + st * .12) / st) * st; if (hi === lo) hi += st;
    const eixo = (v) => (hi >= 10000 ? curto : inteiro).format(v), ticks = []; for (let v = lo; v <= hi + st / 100; v += st) ticks.push(v);
    const L = 18 + Math.max(...ticks.map((v) => eixo(v).length)) * 8, R = 20, C = 26, B = 40, barras = o.tipo === 'barras', cada = (W - L - R) / n;
    const X = (i) => (barras ? L + cada * (i + .5) : L + 8 + (n < 2 ? .5 : o.x && o.x[n - 1] > o.x[0] ? (o.x[i] - o.x[0]) / (o.x[n - 1] - o.x[0]) : i / (n - 1)) * (W - L - R - 16)), Y = (v) => C + (hi - v) / (hi - lo) * (H - C - B);
    this.X = X; this.Y = Y; const id = this.id_;
    let ate = -99; const rotulos = o.rot.map((r, i) => { const x = X(i), m = String(r).length * 4 + 2; if (!r || x - m < ate + 12 || x + m > W) return ''; ate = x + m; return `<text class="gx-t" x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle">${esc(r)}</text>`; }).join('');
    let g = '', defs = '';
    if (barras) {
      const k = o.series.length, w = Math.min(24, Math.max(4, (cada * .72 - (k - 1) * 2) / k));
      o.series.forEach((s, j) => s.v.forEach((v, i) => {
        if (!v) return; const x = X(i) - (k * w + (k - 1) * 2) / 2 + j * (w + 2), y = Y(v), h = Y(Math.max(0, lo)) - y, r = Math.min(5, w / 2, h), cor = s.cores ? s.cores[i] : s.cor;
        g += `<path class="gx-b" data-i="${i}" style="--c:${cor};--i:${i}" d="M${x.toFixed(1)},${(y + h).toFixed(1)}V${(y + r).toFixed(1)}q0,${-r} ${r},${-r}h${(w - 2 * r).toFixed(1)}q${r},0 ${r},${r}V${(y + h).toFixed(1)}Z"/>`;
      }));
    } else o.series.slice().sort((a, b) => (b.antes ? 1 : 0) - (a.antes ? 1 : 0)).forEach((s) => {
      const ps = s.v.map((v, i) => (v == null ? null : [X(i), Y(v)])).filter(Boolean); if (!ps.length) return;
      const d = macia(ps); if (s.antes) { g += `<path class="gx-antes" d="${d}"/>`; return; }
      const fim = ps.at(-1), ult = s.v.filter((v) => v != null).at(-1), lado = W - R - fim[0] > 104, dir = !lado && fim[0] > W * .5;
      defs = `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gx)" stop-opacity=".42"/><stop offset=".6" stop-color="var(--gx)" stop-opacity=".1"/><stop offset="1" stop-color="var(--gx)" stop-opacity="0"/></linearGradient>`;
      g += `<path class="gx-area" fill="url(#${id}a)" d="${d}L${fim[0].toFixed(1)},${H - B}L${ps[0][0].toFixed(1)},${H - B}Z"/><path class="gx-luz" d="${d}"/><path class="gx-l" pathLength="1" d="${d}"/>
        <circle class="gx-halo" cx="${fim[0]}" cy="${fim[1]}" r="13"/><circle class="gx-p" cx="${fim[0]}" cy="${fim[1]}" r="5.5"/><text class="gx-fim${cl}" x="${(fim[0] + (lado ? 22 : dir ? 6 : -4)).toFixed(1)}" y="${(lado ? Math.min(H - B - 8, fim[1] + 16) : fim[1] < 46 ? fim[1] + 36 : fim[1] - 22).toFixed(1)}" text-anchor="${dir ? 'end' : 'start'}">${this.num(ult)}</text>`;
    });
    const alvo = o.alvo ? `<line class="gx-alvo" x1="${L}" x2="${W - R}" y1="${Y(o.alvo.v).toFixed(1)}" y2="${Y(o.alvo.v).toFixed(1)}"/><text class="gx-t gx-na${cl}" x="${W - R - 4}" y="${(Y(o.alvo.v) - 9).toFixed(1)}" text-anchor="end">${esc(o.alvo.n)} ${this.num(o.alvo.v)}</text>` : '';
    this.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${defs}</defs>
      ${ticks.map((v) => `<line class="gx-g" x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="gx-t${cl}" x="${L - 10}" y="${(Y(v) + 4.5).toFixed(1)}" text-anchor="end">${eixo(v)}</text>`).join('')}
      ${rotulos}
      <line class="gx-mira" y1="${C}" y2="${H - B}" visibility="hidden"/>${g}${alvo}<circle class="gx-p gx-aqui" r="5.5" visibility="hidden"/></svg><div class="gx-dica" role="status" hidden></div>`;
    this.classList.toggle('nova', nova); this.i = -1;
  }
  perto(e) {
    if (!this.X) return; const x = e.clientX - this.getBoundingClientRect().left, n = this.quantos(); let i = 0;
    for (let j = 1; j < n; j++) if (Math.abs(this.X(j) - x) < Math.abs(this.X(i) - x)) i = j;
    this.mostra(i);
  }
  mostra(i) {
    if (i === this.i || !this.X) return; this.i = i;
    const o = this.o, d = this.querySelector('.gx-dica'), m = this.querySelector('.gx-mira'), a = this.querySelector('.gx-aqui'), ver = (el, s) => el.setAttribute('visibility', s ? 'visible' : 'hidden');
    this.classList.toggle('toca', i >= 0); this.querySelectorAll('.gx-b').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === i));
    if (i < 0) { d.hidden = true; ver(m, 0); ver(a, 0); return; }
    const x = this.X(i), s = o.series.find((k) => !k.antes), linha = o.tipo !== 'barras';
    m.setAttribute('x1', x); m.setAttribute('x2', x); ver(m, linha);
    if (linha) { a.setAttribute('cx', x); a.setAttribute('cy', this.Y(s.v[i])); } ver(a, linha);
    d.innerHTML = `<span>${esc((o.dic || o.rot)[i])}</span>${o.series.filter((k) => k.v[i] != null).map((k) => `<b class="${o.cl || ''}">${this.num(k.v[i])}</b>${o.series.length > 1 ? `<small>${esc(k.n)}</small>` : ''}`).join('')}`;
    d.classList.toggle('varias', o.series.length > 1); d.hidden = false;
    const w = d.offsetWidth, h = d.offsetHeight, topo = Math.min(...o.series.filter((k) => k.v[i] != null).map((k) => this.Y(k.v[i])));
    // ao lado do ponto, nunca por cima dele
    const esq = x + 16 + w < this.w ? x + 16 : x - 16 - w;
    d.style.transform = `translate(${Math.max(6, esq).toFixed(0)}px, ${Math.max(6, Math.min(this.clientHeight - h - 44, topo - h / 2)).toFixed(0)}px)`;
  }
}
customElements.get('forty-grafico') || customElements.define('forty-grafico', Grafico);
