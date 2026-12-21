// Heróis: o livro pronto a ler, imprimir ou guardar em PDF (folha A5, pelo próprio navegador).
import { esc, nomeDe, relogio, citacoes, lerLink, linkNoMinuto, dataTxt } from './her-dados.js';
import { qrSvg } from './qr.js';

const paragrafos = (t) => String(t || '').trim().split(/\n\s*\n|\n/).filter((p) => p.trim()).map((p) => {
  const q = p.trim();
  return /^«[^]*»(?:\s*[—–-].*)?$/.test(q) ? `<blockquote>${esc(q)}</blockquote>` : `<p>${esc(q)}</p>`;
}).join('');

export function htmlLivro({ livro, caps, ents, fotos }, urlDe) {
  const com = caps.filter((c) => String(c.texto || '').trim() || fotos.some((f) => f.cap === c.id));
  const pais = (livro.pais || []).map((p) => p.nome).filter(Boolean).join(' e ');
  return `<section class="hl-folha hl-rosto">${livro.capa ? `<img src="${urlDe(livro.capa)}" alt="">` : ''}<h1>${esc(livro.titulo)}</h1>${livro.subtitulo ? `<p class="hl-sub">${esc(livro.subtitulo)}</p>` : pais ? `<p class="hl-sub">${esc(pais)}</p>` : ''}${livro.autor ? `<p class="hl-autor">${esc(livro.autor)}</p>` : ''}</section>
    ${livro.dedicatoria ? `<section class="hl-folha hl-dedic"><p>${esc(livro.dedicatoria).replace(/\n/g, '<br>')}</p></section>` : ''}
    ${com.length ? `<section class="hl-folha hl-indice"><h2>Índice</h2><ol>${com.map((c) => `<li>${esc(c.titulo || 'Sem título')}</li>`).join('')}</ol></section>` : ''}
    ${com.map((c, i) => {
      const fs = fotos.filter((f) => f.cap === c.id);
      const vid = new Map();
      citacoes(ents, c.id).forEach((s) => { const l = lerLink(s.ent.link); if (l && !vid.has(s.ent.id)) vid.set(s.ent.id, { l, s }); });
      const fig = (f) => `<figure><img src="${urlDe(f.img)}" alt="${esc(f.leg)}">${f.leg ? `<figcaption>${esc(f.leg)}</figcaption>` : ''}</figure>`;
      return `<section class="hl-folha hl-cap"><span class="hl-n">${i + 1}</span><h2>${esc(c.titulo || 'Sem título')}</h2>${fs[0] ? fig(fs[0]) : ''}${paragrafos(c.texto)}${fs.slice(1).map(fig).join('')}
        ${vid.size ? `<div class="hl-vids">${[...vid.values()].map(({ l, s }) => { const q = qrSvg(linkNoMinuto(l, s.t)); return q ? `<div>${q}<p><b>Ver e ouvir</b><br>${esc(s.ent.titulo || nomeDe(livro, s.ent.quem))}${s.ent.data ? '<br>' + dataTxt(s.ent.data) : ''}${s.t ? '<br>ao minuto ' + relogio(s.t) : ''}</p></div>` : ''; }).join('')}</div>` : ''}</section>`;
    }).join('') || '<section class="hl-folha"><p>O livro ainda não tem texto. Escreve o primeiro capítulo e volta aqui.</p></section>'}`;
}

export function abreLivro(dados) {
  const urls = []; const urlDe = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const d = document.createElement('dialog'); d.className = 'he-leitor'; d.setAttribute('aria-label', 'Ler o livro');
  d.innerHTML = `<div class="hl-barra"><button type="button" class="btn ghost small" data-a="fecha">Fechar</button><button type="button" class="btn small" data-a="imprime">Imprimir ou guardar em PDF</button></div><div class="hl-livro" lang="pt-PT">${htmlLivro(dados, urlDe)}</div>`;
  const pag = document.createElement('style');
  pag.textContent = '@page { size: A5; margin: 18mm 16mm 20mm; @bottom-center { content: counter(page); font: italic 9pt Georgia, serif; } } @page :first { @bottom-center { content: none; } }';
  document.head.appendChild(pag); document.documentElement.classList.add('he-a-ler');
  const titulo = document.title;
  d.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'fecha') d.close();
    if (a === 'imprime') { await Promise.all([...d.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))); document.title = dados.livro.titulo || 'Heróis'; window.print(); document.title = titulo; }
  });
  d.addEventListener('close', () => { urls.forEach((u) => URL.revokeObjectURL(u)); pag.remove(); document.documentElement.classList.remove('he-a-ler'); d.remove(); });
  document.body.appendChild(d); d.showModal(); d.scrollTop = 0;
}
