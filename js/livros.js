// Livros: biblioteca (lidos, a ler, por ler), sagas com a ordem dos livros e sugestões
// pelos teus gostos (sobretudo policiais com uma personagem principal que volta em cada livro).
// Pesquisa de capas e dados no Open Library (grátis, sem conta).
import { comAnular } from './anular.js';
import { capaPT, semAcentos, abreImagem } from './capas-pt.js';
import { db } from './db.js';
import { scanIsbn, isbnFromImage, lookupIsbn, photoToCover } from './scan.js';
import { morph } from './toque.js';
import { loadOrdens, ordena, temOrdem, reporOrdem, initOrdenar } from './livros-ordem.js';
import { painelHtml, desejosHtml, faixaHtml } from './livros-painel.js';
import { ficheirosHtml, leitorHtml, pintaClassicos, acaoLeitor, lojasHtml, limpaLivro } from './leitor-estante.js';
import { openReview, openProgresso, lastPage, licoesHtml, reviewHtml, licaoParaHabito, licaoParaTarefa, numerosHtml, loadClubes, clubesHtml, openClubeEditor, openPlano, clubeAcao, clubeNota } from './livros-extra.js';
const CAPA_V = 3; // subir quando a procura de capas melhora: os livros sem capa voltam a ser procurados

const ESTADOS = [['a-ler', 'A ler'], ['por-ler', 'Por ler'], ['lido', 'Lidos']];
const TAGS = ['policial', 'personagem recorrente', 'psicológico', 'assassino em série', 'investigação policial', 'nórdico', 'clássico', 'ação', 'humor', 'histórico', 'romance', 'fantasia', 'ficção científica', 'não ficção'];
const GOSTOS_BASE = ['policial', 'personagem recorrente', 'psicológico', 'assassino em série'];

// Sagas policiais com protagonista recorrente. "Começa por" = primeiro livro da série (título original).
const SAGAS = [
  { a: 'John Verdon', h: 'Dave Gurney', pt: 'Pensa num Número', first: 'Think of a Number', y: 2010, t: ['psicológico', 'assassino em série', 'investigação policial'], why: 'Detetive reformado da polícia de Nova Iorque e enigmas que parecem impossíveis. É a saga do «Pensa num Número».' },
  { a: 'Chris Carter', h: 'Robert Hunter', pt: 'O Assassino do Crucifixo', first: 'The Crucifix Killer', y: 2009, t: ['psicológico', 'assassino em série', 'investigação policial'], why: 'Detetive e psicólogo criminal em Los Angeles, atrás de assassinos em série muito sombrios. Muito parecido com o Verdon.' },
  { a: 'Michael Connelly', h: 'Harry Bosch', pt: 'O Eco Negro', first: 'The Black Echo', y: 1992, t: ['investigação policial'], why: 'Um dos detetives mais famosos da literatura policial, em Los Angeles, ao longo de dezenas de livros.' },
  { a: 'Jo Nesbø', h: 'Harry Hole', pt: 'O Morcego', first: 'The Bat', y: 1997, t: ['nórdico', 'assassino em série', 'psicológico'], why: 'Inspetor de Oslo, brilhante e autodestrutivo. Casos duros e reviravoltas fortes.' },
  { a: 'Jeffery Deaver', h: 'Lincoln Rhyme', pt: 'O Colecionador de Ossos', first: 'The Bone Collector', y: 1997, t: ['assassino em série', 'investigação policial'], why: 'Perito forense tetraplégico que resolve crimes pela ciência, com a agente Amelia Sachs.' },
  { a: 'Donato Carrisi', h: 'Mila Vasquez', pt: 'Sopro do Mal', first: 'Il suggeritore', y: 2009, t: ['psicológico', 'assassino em série'], why: 'Investigadora especialista em pessoas desaparecidas. Thrillers psicológicos muito arrepiantes.' },
  { a: 'Lars Kepler', h: 'Joona Linna', pt: 'O Hipnotista', first: 'Hypnotisören', y: 2009, t: ['nórdico', 'assassino em série', 'psicológico'], why: 'Inspetor finlandês da polícia de Estocolmo, em casos intensos e cheios de ritmo.' },
  { a: 'Jussi Adler-Olsen', h: 'Carl Mørck (Departamento Q)', pt: 'O Guardião das Causas Perdidas', first: 'Kvinden i buret', y: 2007, t: ['nórdico', 'investigação policial', 'humor'], why: 'Um detetive de Copenhaga que reabre casos arquivados, com uma equipa improvável e muito humor.' },
  { a: 'Henning Mankell', h: 'Kurt Wallander', pt: 'Assassino Sem Rosto', first: 'Mördare utan ansikte', y: 1991, t: ['nórdico', 'investigação policial'], why: 'O inspetor sueco que deu início à vaga do policial nórdico.' },
  { a: 'Ian Rankin', h: 'John Rebus', first: 'Knots and Crosses', y: 1987, t: ['investigação policial'], why: 'Inspetor de Edimburgo, teimoso e solitário, numa das sagas mais longas do género.' },
  { a: 'Robert Galbraith', h: 'Cormoran Strike', pt: 'Quando o Cuco Chama', first: 'The Cuckoo\'s Calling', y: 2013, t: ['investigação policial'], why: 'Detetive privado em Londres com a assistente Robin. Escrito pela autora de Harry Potter.' },
  { a: 'Karin Slaughter', h: 'Will Trent', pt: 'Tríptico', first: 'Triptych', y: 2006, t: ['assassino em série', 'psicológico'], why: 'Agente da investigação da Geórgia, em casos violentos e com muita tensão.' },
  { a: 'Thomas Harris', h: 'Hannibal Lecter', pt: 'Dragão Vermelho', first: 'Red Dragon', y: 1981, t: ['psicológico', 'assassino em série'], why: 'Os clássicos do thriller psicológico, incluindo «O Silêncio dos Inocentes».' },
  { a: 'Val McDermid', h: 'Tony Hill', pt: 'O Canto das Sereias', first: 'The Mermaids Singing', y: 1995, t: ['psicológico', 'assassino em série'], why: 'Psicólogo que traça perfis de criminosos, com a inspetora Carol Jordan.' },
  { a: 'Mo Hayder', h: 'Jack Caffery', pt: 'Os Pássaros da Morte', first: 'Birdman', y: 1999, t: ['psicológico', 'assassino em série'], why: 'Inspetor londrino em casos muito negros. Para quem gosta de sentir arrepios.' },
  { a: 'Pierre Lemaitre', h: 'Camille Verhoeven', pt: 'Irène', first: 'Travail soigné', y: 2006, t: ['psicológico', 'assassino em série'], why: 'Comandante da polícia de Paris. Série curta, com reviravoltas inesquecíveis.' },
  { a: 'Dolores Redondo', h: 'Amaia Salazar', pt: 'O Guardião Invisível', first: 'El guardián invisible', y: 2013, t: ['assassino em série', 'investigação policial'], why: 'Inspetora no vale de Baztán, em Navarra, com crimes e lendas antigas.' },
  { a: 'M. J. Arlidge', h: 'Helen Grace', pt: 'Um, Dó, Li, Tá', first: 'Eeny Meeny', y: 2014, t: ['assassino em série', 'psicológico'], why: 'Inspetora de Southampton, capítulos curtos e muito viciantes.' },
  { a: 'Angela Marsons', h: 'Kim Stone', pt: 'Gritos Silenciosos', first: 'Silent Scream', y: 2015, t: ['assassino em série', 'investigação policial'], why: 'Inspetora inglesa com um passado difícil. Livros rápidos de ler.' },
  { a: 'Peter James', h: 'Roy Grace', pt: 'Despedida de Solteiro', first: 'Dead Simple', y: 2005, t: ['investigação policial'], why: 'Superintendente de Brighton, com muito detalhe sobre o trabalho real da polícia.' },
  { a: 'Camilla Läckberg', h: 'Erica Falck e Patrik Hedström', pt: 'A Princesa de Gelo', first: 'Isprinsessan', y: 2003, t: ['nórdico', 'investigação policial'], why: 'Uma escritora e um polícia numa pequena vila da costa sueca.' },
  { a: 'Stieg Larsson', h: 'Lisbeth Salander e Mikael Blomkvist', pt: 'Os Homens Que Odeiam as Mulheres', first: 'Män som hatar kvinnor', y: 2005, t: ['nórdico', 'psicológico'], why: 'A saga Millennium: um jornalista e uma hacker inesquecível.' },
  { a: 'Lee Child', h: 'Jack Reacher', pt: 'Do Fundo do Abismo', first: 'Killing Floor', y: 1997, t: ['ação'], why: 'Ex-polícia militar que anda pelos Estados Unidos e se mete sempre em sarilhos. Mais ação.' },
  { a: 'Andrea Camilleri', h: 'Comissário Montalbano', pt: 'A Forma da Água', first: 'La forma dell\'acqua', y: 1994, t: ['investigação policial', 'humor'], why: 'Comissário siciliano, com humor, boa comida e casos bem montados.' },
  { a: 'Fred Vargas', h: 'Comissário Adamsberg', first: 'L\'Homme aux cercles bleus', y: 1991, t: ['investigação policial', 'humor'], why: 'Comissário parisiense, intuitivo e excêntrico. Policiais diferentes e poéticos.' },
  { a: 'Agatha Christie', h: 'Hercule Poirot', pt: 'O Misterioso Caso de Styles', first: 'The Mysterious Affair at Styles', y: 1920, t: ['clássico'], why: 'O detetive belga mais famoso do mundo, a rainha do mistério.' },
  { a: 'Arthur Conan Doyle', h: 'Sherlock Holmes', pt: 'Um Estudo em Vermelho', first: 'A Study in Scarlet', y: 1887, t: ['clássico'], why: 'Onde tudo começou: Holmes e Watson em Londres.' }
];
SAGAS.forEach((s) => s.t.unshift('policial', 'personagem recorrente'));

const FORMATOS = ['Papel', 'eBook', 'Audiolivro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dlabel = (k) => { if (!k) return ''; const [y, m, d] = k.split('-').map(Number); return `${d} ${MES3[m - 1]} ${y}`; };
const seed = (str) => { let h = 7; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };
const CURADORES_BASE = [{ id: 'carolyn', name: 'Carolyn Marie Reads', ig: 'carolynmariereads', yt: 'https://www.youtube.com/results?search_query=Carolyn+Marie+Reads', lang: 'inglês' }];

const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const normA = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const wook = (q) => 'https://www.wook.pt/pesquisa?keyword=' + encodeURIComponent(q);
// Tons para capas sem imagem: azuis, roxos, rosas e verdes (nunca castanho).
const HUES = [200, 214, 228, 245, 262, 280, 300, 322, 340, 165, 178, 190];
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return HUES[h % HUES.length]; };
const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

export function renderLivros(main) {
  let disposed = false;
  let books = [];
  let gostos = GOSTOS_BASE.slice();
  let nao = [];
  let meta = 12;
  let sugs = [];
  let curadores = CURADORES_BASE.slice();
  let nome = '';
  let clubes = [];
  const st = { ano: String(new Date().getFullYear()), club: sessionStorage.getItem('fp-lv-club') || '', vista: localStorage.getItem('fp-lv-vista2') || 'grelha', tab: sessionStorage.getItem('fp-lv-tab') || 'painel', filtro: 'todos', q: '', pano: '', mes: '', achar: '' };

  main.innerHTML = `
    <div class="lv">
      <div id="lv-faixa">${faixaHtml('')}</div>
      <div class="bt-abas-bar">
        <div class="wk-head-actions">
          <div class="seg bt-abas" role="tablist" aria-label="Vista">
            <button role="tab" data-tab="painel">Painel</button><button role="tab" data-tab="biblioteca">Biblioteca</button><button role="tab" data-tab="ler">Leitor</button><button role="tab" data-tab="desejos">Desejos</button><button role="tab" data-tab="sagas">Sagas</button><button role="tab" data-tab="sugestoes">Sugestões</button><button role="tab" data-tab="numeros">Números</button><button role="tab" data-tab="clubes">Clubes</button>
          </div>
          <button class="btn" id="lv-add">Adicionar livro</button>
        </div>
      </div>
      <div class="lv-kpis" id="lv-kpis"></div>
      <div id="lv-body"></div>
    </div>
    <dialog class="ig-dialog card lv-dialog" id="lv-dialog" aria-labelledby="lv-dlg-title">
      <form id="lv-form" autocomplete="off">
        <h2 id="lv-dlg-title">Novo livro</h2>
        <div class="lv-search">
          <div class="lv-scanrow">
            <button type="button" class="btn small" id="lv-scan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7.5 8v8M10.5 8v8M13 8v8M16.5 8v8"></path></svg>Ler código de barras</button>
            <label class="btn ghost small lv-photo-b"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"></path></svg>Foto da capa<input type="file" id="lv-photo" accept="image/*" capture="environment" hidden></label>
          </div>
          <p class="lv-scan-st" id="lv-scan-st" role="status" aria-live="polite"></p>
          <label>Procurar livro<input id="lv-q" placeholder="Título ou autor, ex.: Pensa num Número"></label>
          <div class="lv-results" id="lv-results"></div>
        </div>
        <div class="lv-form-grid">
          <div class="lv-cover-edit" id="lv-cover-prev"></div>
          <div class="lv-fields">
            <label>Título<input name="title" required maxlength="200"></label>
            <label>Autor<input name="author" maxlength="120" list="lv-authors"></label>
            <datalist id="lv-authors"></datalist>
            <div class="row2">
              <label>Saga / série<input name="series" maxlength="120" list="lv-series" placeholder="Ex.: Dave Gurney"></label>
              <label>Nº na saga<input name="seriesNo" type="number" min="1" max="200"></label>
            </div>
            <datalist id="lv-series"></datalist>
            <label>Personagem principal<input name="hero" maxlength="120" placeholder="Ex.: Dave Gurney"></label>
          </div>
        </div>
        <div class="row2">
          <label>Estado<select name="status">${ESTADOS.map(([v, l]) => `<option value="${v}">${l === 'Lidos' ? 'Lido' : l}</option>`).join('')}</select></label>
          <label>Páginas<input name="pages" type="number" min="1" max="5000"></label>
        </div>
        <div class="row2">
          <label>Comecei<input name="start" type="date"></label>
          <label>Acabei<input name="end" type="date"></label>
        </div>
        <fieldset class="lv-rate"><legend>Classificação</legend>${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-rate="${n}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}">★</button>`).join('')}</fieldset>
        <fieldset class="lv-tags"><legend>Géneros</legend>${TAGS.map((t) => `<button type="button" class="foco-chip" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</fieldset>
        <label>Capa (endereço da imagem)<input name="cover" maxlength="500" placeholder="Preenchida pela pesquisa ou pela foto"></label>
        <label>Formato<select name="format">${FORMATOS.map((f) => `<option>${f}</option>`).join('')}</select></label>
        <fieldset class="lv-report-f"><legend>Compra, desejos e empréstimos</legend>
          <label class="ig-inline"><input type="checkbox" name="desejo"> Está na minha lista de desejos (ainda não o tenho)</label>
          <div class="row2">
            <label>Preço (€)<input name="preco" type="number" min="0" max="1000" step="0.01" inputmode="decimal" placeholder="Quanto custou ou custa"></label>
            <label>Prioridade<select name="prioridade"><option value="">—</option><option>Alta</option><option>Média</option><option>Baixa</option></select></label>
          </div>
          <div class="row2">
            <label>Sai a (lançamento)<input name="lancamento" type="date"></label>
            <label>Onde comprar (ligação)<input name="loja" type="url" maxlength="500" placeholder="https://www.wook.pt/…"></label>
          </div>
          <div class="row2">
            <label>Emprestei a<input name="emprestado" maxlength="60" placeholder="Nome de quem o tem"></label>
            <label>Desde<input name="emprestadoEm" type="date"></label>
          </div>
        </fieldset>
        <fieldset class="lv-report-f"><legend>Ficha de leitura</legend>
          <div class="row2">
            <label>O que adorei<textarea name="loved" rows="3" maxlength="1000"></textarea></label>
            <label>O que não gostei<textarea name="disliked" rows="3" maxlength="1000"></textarea></label>
          </div>
          <label>Recomendo a…<input name="recommend" maxlength="200" placeholder="Ex.: quem gosta de detetives teimosos"></label>
        </fieldset>
        <label>Notas<textarea name="notes" rows="3" maxlength="3000" placeholder="Frases que gostaste, citações…"></textarea></label>
        <div class="ig-dlg-actions">
          <button type="button" class="btn danger" id="lv-del">Apagar</button>
          <span class="spacer"></span>
          <button type="button" class="btn ghost" id="lv-cancel">Cancelar</button>
          <button type="submit" class="btn">Guardar</button>
        </div>
      </form>
    </dialog>
    <dialog class="ig-dialog card lv-dialog" id="lv-sdlg" aria-labelledby="lv-sdlg-title">
      <form id="lv-sform" autocomplete="off">
        <h2 id="lv-sdlg-title">Sugestão da Carolyn</h2>
        <p class="hint" id="lv-s-hint">Viste um livro recomendado no Instagram ou no YouTube? Procura-o aqui para ficar guardado.</p>
        <div class="lv-search">
          <label>Procurar livro<input id="lv-sq" placeholder="Título ou autor (em inglês também serve)"></label>
          <div class="lv-results" id="lv-sresults"></div>
        </div>
        <div class="lv-form-grid">
          <div class="lv-cover-edit" id="lv-scover"></div>
          <div class="lv-fields">
            <label>Título<input name="title" required maxlength="200"></label>
            <label>Autor<input name="author" maxlength="120"></label>
            <label>O que ela disse (opcional)<input name="note" maxlength="300" placeholder="Ex.: o favorito dela do ano"></label>
            <input type="hidden" name="cover">
          </div>
        </div>
        <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" id="lv-scancel">Cancelar</button><button type="submit" class="btn">Guardar sugestão</button></div>
      </form>
    </dialog>
    <dialog class="lv-rdlg" id="lv-rdlg" aria-label="Ficha de leitura"><div class="lv-rbox" id="lv-rbox"></div></dialog>
    <div class="toast" id="lv-toast" role="status" aria-live="polite"></div>`;

  const $ = (s) => main.querySelector(s);
  const dlg = $('#lv-dialog'); const form = $('#lv-form');
  let editing = null; let rating = 0; let tags = [];
  const toast = (m) => { const t = $('#lv-toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  async function load() {
    const all = await db.all('livros');
    books = all.filter(([k]) => !String(k).includes(':')).map(([, v]) => v).filter(Boolean);
    sugs = all.filter(([k]) => String(k).startsWith('sug:')).map(([, v]) => v).filter(Boolean).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const cur = await db.get('settings', 'livros-curadores');
    if (Array.isArray(cur) && cur.length) curadores = cur;
    const [g, n, m] = await Promise.all([db.get('settings', 'livros-gostos'), db.get('settings', 'livros-nao'), db.get('settings', 'livros-meta')]);
    if (Array.isArray(g) && g.length) gostos = g;
    if (Array.isArray(n)) nao = n;
    if (m) meta = m;
    nome = (await db.get('settings', 'nome')) || '';
    clubes = await loadClubes();
    await loadOrdens();
    if (!disposed) paint();
    capasAuto();
  }

  // Capas automáticas: procura a capa verdadeira (Open Library, depois Google Books) para livros sem imagem.
  let capasBusy = false; const capasVistas = new Set();
  async function procuraCapa(b) {
    const t = String(b.title || '').replace(/[\s.…]+$/, '').trim(), a = String(b.author || '').trim(), nt = semAcentos(t);
    const json = async (u) => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    const boa = async (lista) => { for (const u of lista) if (u && await abreImagem(u)) return u; return ''; };
    let u = await boa([capaPT(t, a), b.isbn && `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(b.isbn)}-L.jpg?default=false`]);
    if (u) return u;
    // O mesmo título primeiro; só depois os parecidos.
    const ordena = (l, titulo) => l.sort((x, y) => (semAcentos(titulo(y)) === nt) - (semAcentos(titulo(x)) === nt));
    const ol = await json('https://openlibrary.org/search.json?limit=6&fields=title,cover_i&title=' + encodeURIComponent(t) + (a ? '&author=' + encodeURIComponent(a) : ''));
    u = await boa(ordena((ol && ol.docs || []).filter((d) => d.cover_i), (d) => d.title).slice(0, 2).map((d) => `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`));
    if (u) return u;
    const gb = await json('https://www.googleapis.com/books/v1/volumes?maxResults=6&country=PT&printType=books&q=' + encodeURIComponent(`intitle:"${t}"` + (a ? ` inauthor:"${a}"` : '')));
    return boa(ordena((gb && gb.items || []).map((i) => i.volumeInfo || {}).filter((v) => v.imageLinks), (v) => v.title).slice(0, 2)
      .map((v) => (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', '')));
  }
  async function capasAuto() {
    if (capasBusy || !navigator.onLine) return; capasBusy = true;
    const hojeK = new Date().toISOString().slice(0, 10);
    // Volta a procurar se o título ou o autor mudaram, passados 7 dias, ou sempre que a capa já é conhecida (a rede pode ter falhado).
    const chave = (b) => semAcentos((b.title || '') + ' ' + (b.author || ''));
    const sem = books.filter((b) => !b.cover && b.title && !capasVistas.has(b.id) && (!b.coverTry || b.coverTryV !== CAPA_V || b.coverTryT !== chave(b) || capaPT(b.title, b.author) || (Date.parse(hojeK) - Date.parse(b.coverTry)) > 7 * 864e5))
      .sort((x, y) => !!capaPT(y.title, y.author) - !!capaPT(x.title, x.author)).slice(0, 10);
    let mudou = false;
    for (const b of sem) {
      if (disposed) break;
      capasVistas.add(b.id);
      const u = await procuraCapa(b);
      const fresh = (await db.get('livros', b.id)) || b;
      if (fresh.cover) continue;
      if (u) { fresh.cover = u; fresh.coverAuto = true; delete fresh.coverTry; delete fresh.coverTryV; delete fresh.coverTryT; } else { fresh.coverTry = hojeK; fresh.coverTryV = CAPA_V; fresh.coverTryT = chave(b); }
      await db.set('livros', fresh.id, fresh);
      const i = books.findIndex((x) => x.id === fresh.id); if (i >= 0) books[i] = fresh;
      if (u) mudou = true;
    }
    capasBusy = false;
    if (mudou && !disposed) paint();
    // Bibliotecas grandes (importadas): continua, dez de cada vez, enquanto a secção estiver aberta.
    if (sem.length === 10 && !disposed) setTimeout(() => { if (!disposed) capasAuto(); }, 1500);
  }

  const coverHtml = (b, big) => b.cover
    ? `<img src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : `<span class="lv-fake" style="--h:${hue(b.title + b.author)}"><b>${esc(b.title)}</b><em>${esc(b.author || '')}</em></span>`;

  function paintKpis() {
    const y = String(new Date().getFullYear());
    const lidosAno = books.filter((b) => b.status === 'lido' && (b.end || '').startsWith(y));
    const pags = lidosAno.reduce((s, b) => s + (Number(b.pages) || 0), 0);
    const pct = Math.min(100, Math.round(lidosAno.length / Math.max(1, meta) * 100));
    const k = [['Lidos em ' + y, lidosAno.length, `meta: ${meta}`], ['Páginas lidas', pags.toLocaleString('pt-PT'), 'este ano'], ['A ler', books.filter((b) => b.status === 'a-ler').length, 'agora'], ['Por ler', books.filter((b) => b.status === 'por-ler').length, 'na estante']];
    $('#lv-kpis').innerHTML = k.map(([l, v, s]) => `<div class="card wk-kpi"><div class="wk-kpi-l">${l}</div><div class="wk-kpi-v">${v}</div><div class="wk-kpi-s">${s}</div></div>`).join('') +
      `<button class="card wk-kpi wk-ring lv-meta" data-lvmeta aria-label="Mudar a meta de leitura"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="24" class="ring-bg"/><circle cx="30" cy="30" r="24" class="ring-fg" stroke-dasharray="${(150.8 * pct / 100).toFixed(1)} 151" transform="rotate(-90 30 30)"/></svg><div><div class="wk-ring-v">${pct}%</div><div class="wk-kpi-s">da meta anual</div></div></button>`;
  }

  const bookCard = (b) => `<button class="lv-book" data-oid="${b.id}" data-edit="${b.id}" title="${esc(b.title)}">
      <span class="lv-cover">${coverHtml(b)}${b.series ? `<i class="lv-badge">${esc(b.series)}${b.seriesNo ? ' #' + b.seriesNo : ''}</i>` : ''}</span>
      <span class="lv-t">${esc(b.title)}</span><span class="lv-a">${esc(b.author || '')}</span>
      ${b.rating ? `<span class="lv-stars" aria-label="${b.rating} estrelas">${stars(b.rating)}</span>` : ''}
      ${b.status === 'a-ler' && Number(b.pages) && lastPage(b) ? `<span class="lx-cardpg" style="--p:${Math.min(100, Math.round(lastPage(b) / b.pages * 100))}%" aria-label="${Math.round(lastPage(b) / b.pages * 100)}% lido"></span>` : ''}
    </button>`;

  // Como mudar a ordem, e voltar à automática.
  const ordemDica = (grupos) => `<div class="lv-ordem"><span><span class="so-rato">Arrasta um livro para o pores onde quiseres.</span><span class="so-dedo">Mantém o dedo num livro e arrasta-o para onde quiseres.</span></span><button class="btn ghost small" data-ord-repor="${grupos.join()}"${temOrdem(grupos) ? '' : ' hidden'}>Voltar à ordem automática</button></div>`;

  function paintBiblioteca() {
    const q = normA(st.q);
    const list = books.filter((b) => (st.filtro === 'todos' || b.status === st.filtro) && (!q || normA(b.title + b.author + b.series + b.hero).includes(q)));
    const shelf = (status, label) => {
      const xs = ordena(status, list.filter((b) => b.status === status), 'data');
      if (!xs.length) return '';
      return `<section class="lv-shelf"><h2 class="card-title">${label} <span class="lv-count">${xs.length}</span></h2><div class="lv-grid" data-ord="${status}" data-ord-p="data">${xs.map(bookCard).join('')}</div></section>`;
    };
    const html = st.vista === 'estante' ? estanteHtml(list) : ESTADOS.map(([v, l]) => shelf(v, l)).join('');
    $('#lv-body').innerHTML = `
      <div class="lv-bar">
        <div class="seg small" role="tablist" aria-label="Vista da biblioteca"><button role="tab" data-vista="estante" aria-selected="${st.vista === 'estante'}">Estante</button><button role="tab" data-vista="grelha" aria-selected="${st.vista === 'grelha'}">Capas</button></div>
        <div class="seg small" role="tablist" aria-label="Filtro">${[['todos', 'Todos'], ...ESTADOS].map(([v, l]) => `<button role="tab" data-filtro="${v}" aria-selected="${st.filtro === v}">${l}</button>`).join('')}</div>
        <input class="lv-find" id="lv-find" type="search" placeholder="Procurar na biblioteca" value="${esc(st.q)}" aria-label="Procurar na biblioteca">
        <button class="btn ghost small" data-importar="1">Importar</button>
      </div>
      ${html ? ordemDica(['a-ler', 'por-ler', 'lido', 'audio']) : ''}
      ${html || `<section class="card lv-empty"><h2>A tua estante está vazia</h2><p>Adiciona os livros que já leste e os que queres ler. Começa por procurar «Pensa Num Número».</p><div class="lv-vazio-b"><button class="btn" data-add="1">Adicionar o primeiro livro</button><button class="btn ghost" data-importar="1">Trazer do Goodreads ou StoryGraph</button></div></section>`}`;
  }

  // ---- Estante: lombadas em prateleiras, luzinhas e decoração ----
  const spine = (b) => {
    const r = seed(b.id + b.title);
    const w = Math.max(20, Math.min(44, Math.round((Number(b.pages) || 260 + (r % 260)) / 14)));
    const h = 76 + (r % 22);
    const style = ['plain', 'bands', 'top', 'frame'][r % 4];
    return `<button class="lv-spine s-${style}" data-oid="${b.id}" data-report="${b.id}" style="--w:${w}px;--hh:${h}%;--h:${hue(b.title + b.author)}" title="${esc(b.title)}${b.author ? ' · ' + esc(b.author) : ''}"><span>${esc(b.title)}</span><i>${esc((b.author || '').split(' ').slice(-1)[0] || '')}</i></button>`;
  };
  const DECOS = ['<span class="lv-deco plant" aria-hidden="true"><i></i><i></i><i></i></span>', '<span class="lv-deco candle" aria-hidden="true"><i></i></span>', '<span class="lv-deco stack" aria-hidden="true"><i></i><i></i><i></i></span>'];
  const lights = '<div class="lv-lights" aria-hidden="true">' + Array.from({ length: 28 }, (_, i) => `<i style="--d:${(i * 0.37) % 2.4}s"></i>`).join('') + '</div>';
  function estanteHtml(list) {
    if (!list.length) return '';
    const anos = books.map((b) => (b.end || b.start || b.created || '').slice(0, 4)).filter(Boolean).sort();
    const papel = list.filter((b) => b.format !== 'Audiolivro');
    const audio = ordena('audio', list.filter((b) => b.format === 'Audiolivro'), 'chegada');
    const row = (label, xs, g) => {
      if (!xs.length) return '';
      let inner = ''; xs.forEach((b, i) => { inner += spine(b); if (i % 9 === 6) inner += DECOS[Math.floor(i / 9) % DECOS.length]; });
      if (xs.length < 7) inner += DECOS[xs.length % DECOS.length];
      return `<div class="lv-row"><div class="lv-row-l"><span>${label} · ${xs.length}</span><span class="lv-row-hint">desliza para o lado · toca numa lombada</span></div><div class="lv-spines" data-ord="${g}" data-ord-p="saga" data-ord-lombadas>${inner}</div><div class="lv-plank"></div>${lights}</div>`;
    };
    const prat = (label, g) => row(label, ordena(g, papel.filter((b) => b.status === g), 'saga'), g);
    return `<section class="lv-estante">
      <div class="lv-es-head"><span>${list.length} ${list.length === 1 ? 'livro' : 'livros'}${anos.length ? ' · a ler desde ' + anos[0] : ''}</span><h2>${nome ? 'A estante de ' + esc(nome) : 'A minha estante'}</h2></div>
      ${lights}
      ${prat('A ler', 'a-ler')}${prat('Lidos', 'lido')}${prat('Por ler', 'por-ler')}
      ${audio.length ? `<div class="lv-row"><div class="lv-row-l"><span>Audiolivros · ${audio.length}</span></div><div class="lv-spines lv-audio" data-ord="audio" data-ord-p="chegada" data-ord-lombadas>${audio.map((b) => `<button class="lv-vinyl" data-oid="${b.id}" data-report="${b.id}" title="${esc(b.title)}"><span class="lv-disc" aria-hidden="true"></span><span class="lv-sq">${coverHtml(b)}</span></button>`).join('')}${DECOS[1]}</div><div class="lv-plank"></div></div>` : ''}
    </section>`;
  }

  // ---- Ficha de leitura: o livro sai da estante e abre-se ----
  const rdlg = $('#lv-rdlg');
  function openReport(id, de) {
    const b = books.find((x) => x.id === id); if (!b) return;
    if (de && !rdlg.open) { morph(de.querySelector('.lv-sq') || de, () => { openReport(id); return rdlg.querySelector('.lv-ob'); }, 'lv-livro'); return; }
    const est = { lido: 'Lido', 'a-ler': 'A ler', 'por-ler': 'Por ler' }[b.status];
    const datas = b.start || b.end ? [dlabel(b.start), dlabel(b.end)].filter(Boolean).join(' – ') : '';
    const box = (t, v, cls = '') => `<div class="lv-rb ${cls}"><span>${t}</span><p>${v ? esc(v) : '<em>Ainda por escrever.</em>'}</p></div>`;
    $('#lv-rbox').innerHTML = `
      <div class="lv-ob" style="--h:${hue(b.title + b.author)}">
        <div class="lv-ob-page"><b>${esc(b.title)}</b><em>${esc(b.author || '')}</em>${b.series ? `<small>${esc(b.series)}${b.seriesNo ? ' · nº ' + b.seriesNo : ''}</small>` : ''}</div>
        <div class="lv-ob-cover"><div class="lv-ob-front">${coverHtml(b)}</div><div class="lv-ob-back"><span>Ficha de leitura</span><b>${nome ? esc(nome) : ""}</b><em>${b.end ? "Lido em " + dlabel(b.end) : b.status === "lido" ? "Lido" : b.status === "a-ler" ? "A ler" : "Por ler"}</em></div></div>
      </div>
      <div class="lv-rp">
        <span class="lv-rp-k">Ficha de leitura</span>
        <h2>${esc(b.title)}</h2>
        <div class="lv-rp-meta">${esc(b.author || '')}${datas ? ' · ' + datas : ''}</div>
        <div class="lv-rp-tags"><span>${est}</span>${(b.tags || []).filter((t) => t !== 'personagem recorrente').slice(0, 2).map((t) => `<span>${esc(t)}</span>`).join('')}<span>${esc(b.format || 'Papel')}</span></div>
        <div class="lv-rp-rate"><span>A minha nota · ${b.rating || 0}/5</span><b aria-label="${b.rating || 0} de 5 estrelas">${stars(b.rating || 0)}</b></div>
        <div class="lv-rp-grid">${box('O que adorei', b.loved)}${box('O que não gostei', b.disliked)}</div>
        ${box('Recomendo a…', b.recommend, 'wide')}
        ${reviewHtml(b)}
        ${b.status === 'a-ler' ? `<div class="lx-rpg"><span>${Number(b.pages) ? `Página ${lastPage(b)} de ${b.pages} · ${Math.min(100, Math.round(lastPage(b) / b.pages * 100))}%` : lastPage(b) ? 'Página ' + lastPage(b) : 'Ainda não registaste onde vais'}</span><i style="--p:${Number(b.pages) ? Math.min(100, Math.round(lastPage(b) / b.pages * 100)) : 0}%"></i></div>` : ''}
        ${licoesHtml(b)}
        ${lojasHtml(b)}
        <div class="lv-rp-act">${ficheirosHtml(b)}${b.status === 'a-ler' ? `<button class="btn small" data-rprog="${b.id}">Onde vou</button>` : ''}${b.status === 'lido' ? `<button class="btn small" data-rrev="${b.id}">${b.review ? 'Rever avaliação' : 'Avaliar'}</button>` : ''}<button class="btn ${b.status === 'por-ler' ? '' : 'ghost '}small" data-redit="${b.id}">Editar ficha</button><button class="btn ghost small" data-rclose="1">Fechar</button></div>
      </div>`;
    rdlg.showModal();
    requestAnimationFrame(() => requestAnimationFrame(() => rdlg.classList.add('open')));
  }
  rdlg.addEventListener('close', () => rdlg.classList.remove('open'));
  rdlg.addEventListener('click', (e) => {
    if (e.target === rdlg || e.target.closest('[data-rclose]')) { rdlg.close(); return; }
    const lr = e.target.closest('[data-ler]'); if (lr) { rdlg.close(); return; } // abre-o o clique geral, em baixo
    const ed = e.target.closest('[data-redit]'); if (ed) { rdlg.close(); openEditor(books.find((x) => x.id === ed.dataset.redit)); }
    const done = () => { if (!disposed) paint(); };
    const pg = e.target.closest('[data-rprog]'); if (pg) { rdlg.close(); openProgresso(books.find((x) => x.id === pg.dataset.rprog), { onSaved: done }); }
    const rv = e.target.closest('[data-rrev]'); if (rv) { rdlg.close(); openReview(books.find((x) => x.id === rv.dataset.rrev), { onSaved: done }); }
    const lh = e.target.closest('[data-lhab],[data-ltar]');
    if (lh) {
      const [bid, lid] = (lh.dataset.lhab || lh.dataset.ltar).split('|'); const bk = books.find((x) => x.id === bid); const l = (bk?.licoes || []).find((x) => x.id === lid); if (!l) return;
      if (lh.dataset.lhab) { licaoParaHabito(bk, l).then(() => toast('Novo hábito no Início: «' + l.text.slice(0, 40) + '».')); } else { licaoParaTarefa(bk, l).then(() => toast('Nova tarefa no Trabalho: «' + l.text.slice(0, 40) + '».')); }
      lh.disabled = true; lh.textContent = '✓';
    }
  });

  function sagas() {
    const map = new Map();
    books.filter((b) => b.series).forEach((b) => { const k = normA(b.series); if (!map.has(k)) map.set(k, { name: b.series, author: b.author, hero: b.hero, list: [] }); map.get(k).list.push(b); });
    return [...map.values()].map((s) => {
      s.list.sort((a, b) => (a.seriesNo || 999) - (b.seriesNo || 999));
      const lidos = s.list.filter((b) => b.status === 'lido');
      const maxLido = Math.max(0, ...lidos.map((b) => b.seriesNo || 0));
      s.next = s.list.find((b) => b.status !== 'lido' && (b.seriesNo || 0) > maxLido) || s.list.find((b) => b.status !== 'lido') || null;
      s.nextNo = s.next ? s.next.seriesNo : maxLido + 1;
      s.lidos = lidos.length;
      return s;
    }).sort((a, b) => b.lidos - a.lidos);
  }

  function paintSagas() {
    const ss = sagas();
    $('#lv-body').innerHTML = ss.length ? `<div class="lv-sagas">${ss.map((s) => `
      <section class="card lv-saga">
        <div class="lv-saga-head"><div><h2 class="card-title">${esc(s.name)}</h2><div class="lv-a">${esc(s.author || '')}${s.hero && s.hero !== s.name ? ' · ' + esc(s.hero) : ''}</div></div><span class="lv-count">${s.lidos} lido${s.lidos === 1 ? '' : 's'}${(() => { const r = s.list.filter((b) => b.rating); return r.length ? ' · ' + (r.reduce((a, b) => a + b.rating, 0) / r.length).toFixed(1).replace('.', ',') + ' ★' : ''; })()}</span></div>
        <div class="lv-saga-capas">${s.list.map((b) => `<button class="lv-saga-capa ${b.status}" data-edit="${b.id}" title="${esc(b.title)}"><span class="lv-cover">${coverHtml(b)}</span>${b.seriesNo ? `<i>#${b.seriesNo}</i>` : ''}</button>`).join('')}</div>
        <ol class="lv-line">${s.list.map((b) => `<li class="${b.status}"><button data-edit="${b.id}"><b>${b.seriesNo ? '#' + b.seriesNo : '·'}</b><span>${esc(b.title)}</span><em>${b.status === 'lido' ? (b.rating ? stars(b.rating) : 'lido') : b.status === 'a-ler' ? 'a ler' : 'por ler'}</em></button></li>`).join('')}</ol>
        <div class="lv-next">${s.next ? `A seguir: <b>${esc(s.next.title)}</b>${s.next.seriesNo ? ' (#' + s.next.seriesNo + ')' : ''}` : `Já leste tudo o que tens desta saga. Procura o nº ${s.nextNo}.`}
          <a class="btn ghost small" href="${wook((s.next ? s.next.title : s.name) + ' ' + (s.author || ''))}" target="_blank" rel="noopener">Procurar na Wook</a></div>
      </section>`).join('')}</div>`
      : `<section class="card lv-empty"><h2>Ainda não segues nenhuma saga</h2><p>Quando adicionares um livro, escreve o nome da saga e o número (ex.: Dave Gurney, nº 1). Aqui vês a ordem certa e qual é o próximo a ler.</p></section>`;
  }

  function sugestoes() {
    const w = {};
    gostos.forEach((t) => { w[t] = (w[t] || 0) + 2; });
    books.filter((b) => b.status === 'lido' && (b.rating || 0) >= 4).forEach((b) => (b.tags || []).forEach((t) => { w[t] = (w[t] || 0) + (b.rating - 3); }));
    const tenho = new Set(books.map((b) => normA(b.author)));
    return SAGAS.filter((s) => !tenho.has(normA(s.a)) && !nao.includes(s.a))
      .map((s) => ({ s, score: s.t.reduce((a, t) => a + (w[t] || 0), 0) }))
      .sort((a, b) => b.score - a.score);
  }

  function paintSugestoes() {
    const cont = sagas().filter((s) => s.lidos > 0 && (!s.next || s.next.status !== 'a-ler'));
    const recs = sugestoes();
    $('#lv-body').innerHTML = `
      <section class="card lv-gostos">
        <h2 class="card-title">Os teus gostos</h2>
        <p class="hint">Escolhe o que te agrada. As sugestões também aprendem com os livros a que dás 4 ou 5 estrelas.</p>
        <div class="lv-chips">${TAGS.map((t) => `<button class="foco-chip${gostos.includes(t) ? ' on' : ''}" data-gosto="${esc(t)}" aria-pressed="${gostos.includes(t)}">${esc(t)}</button>`).join('')}</div>
      </section>
      ${cont.length ? `<section class="lv-cont"><h2 class="card-title">Continua as tuas sagas</h2><div class="lv-recs">${cont.map((s) => `
        <article class="card lv-rec cont"><span class="lv-rec-k">${esc(s.name)}</span><h3>${s.next ? esc(s.next.title) : 'Livro nº ' + s.nextNo}</h3><p>${s.next ? 'Já está na tua estante.' : `Leste ${s.lidos} desta saga. O próximo é o nº ${s.nextNo}.`}</p>
          <div class="lv-rec-act">${s.next ? `<button class="btn small" data-start="${s.next.id}">Começar a ler</button>` : ''}<a class="btn ghost small" href="${wook((s.next ? s.next.title : s.name) + ' ' + (s.author || ''))}" target="_blank" rel="noopener">Procurar na Wook</a></div></article>`).join('')}</div></section>` : ''}
      ${curadores.map((c) => {
        const tenho = new Set(books.map((b) => normA(b.title)));
        const xs = sugs.filter((x) => x.curator === c.id);
        return `<section class="card lv-cur">
          <div class="lv-cur-head">
            <div><span class="lv-rec-k">Sugestões de quem segues</span><h2 class="card-title">${esc(c.name)}</h2><div class="lv-a">@${esc(c.ig)} · recomenda livros em ${esc(c.lang || 'inglês')}</div></div>
            <div class="lv-rec-act">
              <a class="btn ghost small" href="https://www.instagram.com/${encodeURIComponent(c.ig)}/" target="_blank" rel="noopener">Ver no Instagram</a>
              ${c.yt ? `<a class="btn ghost small" href="${esc(c.yt)}" target="_blank" rel="noopener">YouTube</a>` : ''}
              <button class="btn small" data-addsug="${esc(c.id)}">Guardar sugestão dela</button>
            </div>
          </div>
          ${xs.length ? `<div class="lv-grid">${xs.map((x) => `<div class="lv-book lv-sugbook">
              <span class="lv-cover">${coverHtml(x)}${tenho.has(normA(x.title)) ? '<i class="lv-badge">Na estante</i>' : ''}</span>
              <span class="lv-t">${esc(x.title)}</span><span class="lv-a">${esc(x.author || '')}</span>
              ${x.note ? `<span class="lv-note">«${esc(x.note)}»</span>` : ''}
              <span class="lv-sug-act">${tenho.has(normA(x.title)) ? '' : `<button class="btn small" data-sugwant="${x.id}">Quero ler</button>`}<a class="link-btn" href="${wook(x.title + ' ' + (x.author || ''))}" target="_blank" rel="noopener">Wook</a><button class="link-btn" data-sugdel="${x.id}" aria-label="Apagar sugestão">Apagar</button></span>
            </div>`).join('')}</div>`
            : `<p class="hint">Ainda não guardaste sugestões dela. O Instagram não deixa outras apps lerem as publicações de outras pessoas, por isso guardas tu cada livro que ela recomenda, em dois toques: «Guardar sugestão dela» e procurar o título. Ficam todos aqui, com capa e ligação à Wook para veres se há edição portuguesa.</p>`}
        </section>`;
      }).join('')}
      <section class="lv-sug"><h2 class="card-title">Sagas que te podem agradar, pelos teus gostos</h2>
        <div class="lv-recs">${recs.slice(0, 12).map(({ s }) => `
          <article class="card lv-rec">
            <span class="lv-rec-k">${esc(s.a)}</span>
            <h3>${esc(s.h)}</h3>
            <p>${esc(s.why)}</p>
            <p class="lv-first">Começa por: <b>${esc(s.pt || s.first)}</b> (${s.y})${s.pt ? '' : ' <em>(ainda sem edição portuguesa)</em>'}</p>
            <div class="lv-rec-tags">${s.t.filter((t) => t !== 'policial' && t !== 'personagem recorrente').map((t) => `<span>${esc(t)}</span>`).join('')}</div>
            <div class="lv-rec-act">
              <button class="btn small" data-want="${esc(s.a)}">Quero ler</button>
              <a class="btn ghost small" href="${wook((s.pt || s.h) + ' ' + s.a)}" target="_blank" rel="noopener">Wook</a>
              <button class="link-btn" data-nao="${esc(s.a)}">Não me interessa</button>
            </div>
          </article>`).join('') || '<p class="hint">Já tens todas as sagas da lista. Vou acrescentar mais.</p>'}</div>
        ${nao.length ? `<button class="link-btn" data-reset-nao="1">Voltar a mostrar as ${nao.length} que escondeste</button>` : ''}
      </section>`;
  }

  let porPintar = false; // com um livro na mão, o ecrã não se redesenha: espera que o largues
  function paint() {
    if (ord.ativo()) { porPintar = true; return; }
    porPintar = false;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    paintKpis(); $('#lv-kpis').hidden = st.tab === 'painel' || st.tab === 'ler';
    $('#lv-faixa').innerHTML = faixaHtml(nome);
    if (st.tab === 'painel') $('#lv-body').innerHTML = painelHtml(books, meta, coverHtml, spine, { ano: st.pano, mes: st.mes, achar: st.achar });
    else if (st.tab === 'ler') { $('#lv-body').innerHTML = leitorHtml(books, coverHtml); pintaClassicos($('#lv-body')); }
    else if (st.tab === 'desejos') $('#lv-body').innerHTML = desejosHtml(books, coverHtml, ordemDica(['desejo']));
    else if (st.tab === 'sagas') paintSagas(); else if (st.tab === 'sugestoes') paintSugestoes(); else if (st.tab === 'numeros') $('#lv-body').innerHTML = numerosHtml(books, meta, st.ano); else if (st.tab === 'clubes') $('#lv-body').innerHTML = clubesHtml(clubes, books, st.club); else paintBiblioteca();
    $('#lv-authors').innerHTML = [...new Set(books.map((b) => b.author).filter(Boolean))].map((a) => `<option value="${esc(a)}">`).join('');
    $('#lv-series').innerHTML = [...new Set(books.map((b) => b.series).filter(Boolean))].map((a) => `<option value="${esc(a)}">`).join('');
  }

  // O que o leitor (js/leitor-estante.js) precisa desta secção.
  const eu = {
    toast, livros: () => books, capas: () => { capasAuto(); }, vivo: () => !disposed,
    muda: (b) => { const i = books.findIndex((x) => x.id === b.id); if (i >= 0) books[i] = b; else books.push(b); if (!disposed) paint(); },
    acabou: (b) => { if (!disposed && !b.review) setTimeout(() => openReview(b, { onSaved: () => { if (!disposed) paint(); } }), 400); }
  };

  // ---- editor ----
  const paintRate = () => form.querySelectorAll('[data-rate]').forEach((b) => b.classList.toggle('on', Number(b.dataset.rate) <= rating));
  const paintTags = () => form.querySelectorAll('[data-tag]').forEach((b) => { const on = tags.includes(b.dataset.tag); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  let photo = ''; let isbn = '';
  const paintCover = () => { const c = photo || form.cover.value.trim(); $('#lv-cover-prev').innerHTML = coverHtml({ cover: c, title: form.title.value || 'Título', author: form.author.value }); };
  function openEditor(b, preset) {
    editing = b || null;
    const v = b || { status: 'por-ler', tags: [], ...preset };
    $('#lv-dlg-title').textContent = b ? 'Editar livro' : 'Novo livro';
    for (const k of ['title', 'author', 'series', 'seriesNo', 'hero', 'status', 'pages', 'start', 'end', 'cover', 'notes', 'loved', 'disliked', 'recommend', 'preco', 'prioridade', 'lancamento', 'loja', 'emprestado', 'emprestadoEm']) form[k].value = v[k] ?? '';
    form.desejo.checked = !!v.desejo;
    photo = String(v.cover || '').startsWith('data:') ? v.cover : ''; if (photo) form.cover.value = '';
    isbn = v.isbn || ''; $('#lv-scan-st').textContent = '';
    form.format.value = v.format || 'Papel';
    if (!b) form.status.value = v.status || 'por-ler';
    rating = v.rating || 0; tags = (v.tags || []).slice();
    $('#lv-del').hidden = !b; $('#lv-q').value = ''; $('#lv-results').innerHTML = '';
    $('.lv-search').hidden = !!b;
    paintRate(); paintTags(); paintCover();
    dlg.showModal();
    if (!b) $('#lv-q').focus();
  }

  let searchT = 0; let searchCtl = null;
  const searchOL = (q) => {
    clearTimeout(searchT);
    if (q.trim().length < 3) { $('#lv-results').innerHTML = ''; return; }
    searchT = setTimeout(async () => {
      if (searchCtl) searchCtl.abort();
      searchCtl = new AbortController();
      $('#lv-results').innerHTML = '<p class="hint">A procurar…</p>';
      try {
        const r = await fetch('https://openlibrary.org/search.json?lang=por&limit=8&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median&q=' + encodeURIComponent(q), { signal: searchCtl.signal });
        const j = await r.json();
        const docs = (j.docs || []).slice(0, 8);
        $('#lv-results').innerHTML = docs.length ? docs.map((d, i) => `<button type="button" class="lv-res" data-res="${i}">${d.cover_i ? `<img src="https://covers.openlibrary.org/b/id/${d.cover_i}-S.jpg" alt="" referrerpolicy="no-referrer">` : '<span class="lv-res-nc"></span>'}<span><b>${esc(d.title)}</b><em>${esc((d.author_name || []).join(', '))}${d.first_publish_year ? ' · ' + d.first_publish_year : ''}</em></span></button>`).join('') : '<p class="hint">Não encontrei. Escreve os dados à mão em baixo.</p>';
        $('#lv-results').dataset.docs = JSON.stringify(docs);
      } catch (e) {
        if (e.name !== 'AbortError') $('#lv-results').innerHTML = '<p class="hint">Sem ligação à pesquisa. Escreve os dados à mão em baixo.</p>';
      }
    }, 450);
  };

  const onInput = (e) => {
    if (e.target.id === 'lv-q') searchOL(e.target.value);
    if (e.target.id === 'lv-find') { st.q = e.target.value; const pos = e.target.selectionStart; paintBiblioteca(); const f = $('#lv-find'); f.focus(); f.setSelectionRange(pos, pos); }
    if (e.target.name === 'cover') photo = '';
    if (e.target.name === 'cover' || e.target.name === 'title' || e.target.name === 'author') paintCover();
  };

  const onClick = async (e) => {
    const b = e.target.closest('button, a'); if (!b || !main.contains(b)) return;
    if (dlg.contains(b)) {
      if (b.dataset.rate) { const n = Number(b.dataset.rate); rating = rating === n ? 0 : n; paintRate(); return; }
      if (b.dataset.tag) { const t = b.dataset.tag; tags = tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]; paintTags(); return; }
      if (b.dataset.res) {
        const d = JSON.parse($('#lv-results').dataset.docs || '[]')[Number(b.dataset.res)]; if (!d) return;
        form.title.value = d.title || ''; form.author.value = (d.author_name || [])[0] || '';
        if (d.number_of_pages_median) form.pages.value = d.number_of_pages_median;
        form.cover.value = d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '';
        const saga = SAGAS.find((s) => normA(s.a) === normA(form.author.value));
        if (saga && !form.series.value) { form.series.value = saga.h; form.hero.value = saga.h; }
        if (saga && !tags.length) { tags = saga.t.slice(); paintTags(); }
        if (saga && saga.pt && normA(form.title.value) === normA(saga.first)) { form.title.value = saga.pt; form.seriesNo.value = 1; }
        $('#lv-results').innerHTML = ''; paintCover(); form.seriesNo.focus();
      }
      return;
    }
    if (b.dataset.ordRepor) { if (!confirm('Voltar à ordem automática? A tua ordem perde-se.')) return; await reporOrdem(b.dataset.ordRepor.split(',')); if (!disposed) paint(); return; }
    if (b.dataset.lxano) { st.ano = b.dataset.lxano; paint(); return; }
    const reClub = async () => { clubes = await loadClubes(); if (!disposed) paint(); };
    const setClub = (id) => { st.club = id || ''; sessionStorage.setItem('fp-lv-club', st.club); };
    if (b.dataset.clubNew) { openClubeEditor(null, books, (c) => { setClub(c?.id); reClub(); }); return; }
    if (b.dataset.club) { setClub(b.dataset.club); paint(); return; }
    if (b.dataset.clubBack) { setClub(''); paint(); return; }
    const cur = clubes.find((x) => x.id === st.club);
    if (b.dataset.clubEdit && cur) { openClubeEditor(cur, books, (c) => { if (!c) setClub(''); reClub(); }); return; }
    if (b.dataset.clubPlan && cur) { if (cur.plan?.length && !confirm('Refazer o plano? As notas das partes atuais perdem-se.')) return; openPlano(cur, books.find((x) => x.id === cur.bookId), reClub); return; }
    if (cur && st.tab === 'clubes' && await clubeAcao(b, cur, books)) { reClub(); return; }
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-lv-tab', st.tab); paint(); return; }
    if (b.dataset.filtro) { st.filtro = b.dataset.filtro; paintBiblioteca(); return; }
    if (b.id === 'lv-add' || b.dataset.add) { openEditor(null); return; }
    if (await acaoLeitor(b, eu)) return;
    if (b.dataset.importar) { (await import('./livros-importar.js')).openImportarLivros({ onDone: (n) => { if (!disposed) { toast(n === 1 ? '1 livro juntado.' : n + ' livros juntados. As capas vão aparecendo.'); load(); } } }); return; }
    if (b.dataset.vista) { st.vista = b.dataset.vista; localStorage.setItem('fp-lv-vista2', st.vista); paintBiblioteca(); return; }
    if (b.dataset.report) { openReport(b.dataset.report, b); return; }
    if (b.dataset.tenho) { const x = books.find((y) => y.id === b.dataset.tenho); if (x) { x.desejo = false; x.status = 'por-ler'; x.updated = new Date().toISOString(); await db.set('livros', x.id, x); toast('Boa compra! Está agora na estante «Por ler».'); paint(); } return; }
    if (b.dataset.edit) { openEditor(books.find((x) => x.id === b.dataset.edit)); return; }
    if ('lvmeta' in b.dataset) { const v = prompt('Quantos livros queres ler este ano?', String(meta)); const n = Number(v); if (v !== null && n > 0 && n < 1000) { meta = Math.round(n); await db.set('settings', 'livros-meta', meta); paint(); } return; }
    if (b.dataset.gosto) { const t = b.dataset.gosto; gostos = gostos.includes(t) ? gostos.filter((x) => x !== t) : [...gostos, t]; await db.set('settings', 'livros-gostos', gostos); paintSugestoes(); return; }
    if (b.dataset.nao) { nao = [...nao, b.dataset.nao]; await db.set('settings', 'livros-nao', nao); paintSugestoes(); return; }
    if (b.dataset.resetNao) { nao = []; await db.set('settings', 'livros-nao', nao); paintSugestoes(); return; }
    if (b.dataset.start) { const x = books.find((y) => y.id === b.dataset.start); if (x) { x.status = 'a-ler'; x.start = x.start || todayKey(); x.updated = new Date().toISOString(); await db.set('livros', x.id, x); toast('Boa leitura!'); paint(); } return; }
    if (b.dataset.addsug) { openSug(b.dataset.addsug); return; }
    if (b.dataset.sugdel) { if (!confirm('Apagar esta sugestão?')) return; await comAnular('Sugestão apagada', () => db.del('livros', 'sug:' + b.dataset.sugdel)); sugs = sugs.filter((x) => x.id !== b.dataset.sugdel); paintSugestoes(); return; }
    if (b.dataset.sugwant) {
      const x = sugs.find((y) => y.id === b.dataset.sugwant); if (!x) return;
      const c = curadores.find((y) => y.id === x.curator);
      const nb = { id: uid(), created: new Date().toISOString(), updated: new Date().toISOString(), title: x.title, author: x.author, series: '', seriesNo: null, hero: '', status: 'por-ler', tags: [], rating: 0, pages: x.pages || null, start: null, end: null, cover: x.cover || '', notes: 'Sugestão de ' + (c ? c.name : 'quem sigo') + (x.note ? ': ' + x.note : '') + '.', via: x.curator };
      await db.set('livros', nb.id, nb); books.push(nb); toast(`«${x.title}» ficou na estante, em Por ler.`); paint(); return;
    }
    if (b.dataset.want) {
      const s = SAGAS.find((x) => x.a === b.dataset.want); if (!s) return;
      const nb = { id: uid(), created: new Date().toISOString(), updated: new Date().toISOString(), title: s.pt || s.first, author: s.a, series: s.h, seriesNo: 1, hero: s.h, status: 'por-ler', tags: s.t.slice(), rating: 0, pages: null, start: null, end: null, cover: '', notes: s.pt ? '' : 'Ainda sem edição portuguesa (título original).' };
      await db.set('livros', nb.id, nb); books.push(nb);
      toast(`«${s.pt || s.first}» ficou na estante, em Por ler.`); paint();
    }
  };

  // ---- sugestões de quem segues ----
  const sdlg = $('#lv-sdlg'); const sform = $('#lv-sform'); let sCur = null; let sDocs = []; let sT = 0; let sCtl = null;
  const paintSCover = () => { $('#lv-scover').innerHTML = coverHtml({ cover: sform.cover.value, title: sform.title.value || 'Título', author: sform.author.value }); };
  function openSug(cid) {
    sCur = curadores.find((c) => c.id === cid) || curadores[0];
    $('#lv-sdlg-title').textContent = 'Sugestão de ' + sCur.name.replace(/ Reads$/, '');
    sform.reset(); sform.cover.value = ''; $('#lv-sresults').innerHTML = ''; paintSCover();
    sdlg.showModal(); $('#lv-sq').focus();
  }
  $('#lv-sq').addEventListener('input', (e) => {
    clearTimeout(sT); const q = e.target.value;
    if (q.trim().length < 3) { $('#lv-sresults').innerHTML = ''; return; }
    sT = setTimeout(async () => {
      if (sCtl) sCtl.abort(); sCtl = new AbortController();
      $('#lv-sresults').innerHTML = '<p class="hint">A procurar…</p>';
      try {
        const r = await fetch('https://openlibrary.org/search.json?limit=8&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median&q=' + encodeURIComponent(q), { signal: sCtl.signal });
        sDocs = ((await r.json()).docs || []).slice(0, 8);
        $('#lv-sresults').innerHTML = sDocs.length ? sDocs.map((d, i) => `<button type="button" class="lv-res" data-sres="${i}">${d.cover_i ? `<img src="https://covers.openlibrary.org/b/id/${d.cover_i}-S.jpg" alt="" referrerpolicy="no-referrer">` : '<span class="lv-res-nc"></span>'}<span><b>${esc(d.title)}</b><em>${esc((d.author_name || []).join(', '))}${d.first_publish_year ? ' · ' + d.first_publish_year : ''}</em></span></button>`).join('') : '<p class="hint">Não encontrei. Escreve o título e o autor à mão.</p>';
      } catch (err) { if (err.name !== 'AbortError') $('#lv-sresults').innerHTML = '<p class="hint">Sem ligação à pesquisa. Escreve o título e o autor à mão.</p>'; }
    }, 450);
  });
  sdlg.addEventListener('click', (e) => {
    const r = e.target.closest('[data-sres]'); if (!r) return;
    const d = sDocs[Number(r.dataset.sres)]; if (!d) return;
    sform.title.value = d.title || ''; sform.author.value = (d.author_name || [])[0] || '';
    sform.cover.value = d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '';
    sform.dataset.pages = d.number_of_pages_median || '';
    $('#lv-sresults').innerHTML = ''; paintSCover(); sform.note.focus();
  });
  sform.addEventListener('input', (e) => { if (e.target.name === 'title' || e.target.name === 'author') paintSCover(); });
  $('#lv-scancel').addEventListener('click', () => sdlg.close());
  sform.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!sform.reportValidity()) return;
    const x = { id: uid(), curator: sCur.id, title: sform.title.value.trim(), author: sform.author.value.trim(), cover: sform.cover.value, note: sform.note.value.trim(), pages: Number(sform.dataset.pages) || null, date: new Date().toISOString() };
    await db.set('livros', 'sug:' + x.id, x); sugs.unshift(x); sdlg.close(); toast('Sugestão guardada.'); paintSugestoes();
  });

  $('#lv-cancel').addEventListener('click', () => dlg.close());

  // ---------- Adicionar por código de barras ou foto ----------
  const scanSt = (t) => { $('#lv-scan-st').textContent = t; };
  async function fillFromIsbn(code, fallbackPhoto) {
    isbn = code; scanSt('ISBN ' + code + ': a procurar a edição…');
    const r = await lookupIsbn(code);
    if (!r) { scanSt('ISBN ' + code + ': não encontrei esta edição. Escreve o título e o autor em baixo.'); if (fallbackPhoto) { photo = fallbackPhoto; paintCover(); } form.title.focus(); return; }
    form.title.value = r.title;
    form.author.value = r.author;
    if (r.pages) form.pages.value = r.pages;
    if (r.cover) { form.cover.value = r.cover; photo = ''; } else if (fallbackPhoto) photo = fallbackPhoto;
    const saga = SAGAS.find((s) => normA(s.a) === normA((r.author || '').split(',')[0]));
    if (saga && !form.series.value) { form.series.value = saga.h; form.hero.value = saga.h; }
    if (saga && !tags.length) { tags = saga.t.slice(); paintTags(); }
    if (saga && saga.pt && normA(form.title.value) === normA(saga.pt)) form.seriesNo.value = 1;
    paintCover(); scanSt('Encontrei: «' + r.title + '»' + (r.publisher ? ', ' + r.publisher : '') + '. Confirma e guarda.');
    $('#lv-results').innerHTML = '';
  }
  $('#lv-scan').addEventListener('click', async () => {
    const code = await scanIsbn(dlg);
    if (code) fillFromIsbn(code);
  });
  $('#lv-photo').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    scanSt('A ler a foto…');
    let pic = '';
    try { pic = await photoToCover(f); } catch (err) { scanSt('Não consegui abrir essa foto.'); return; }
    const code = await isbnFromImage(f);
    if (code) { fillFromIsbn(code, pic); return; }
    photo = pic; paintCover();
    scanSt('Foto guardada como capa. Escreve o título para o encontrar, ou fotografa a contracapa com o código de barras.');
    $('#lv-q').focus();
  });
  dlg.addEventListener('cancel', (e) => { const sc = dlg.querySelector('.sc'); if (sc) { e.preventDefault(); sc.querySelector('[data-sc="cancel"]').click(); } });
  $('#lv-del').addEventListener('click', async () => {
    if (!editing || !confirm('Apagar este livro?')) return;
    await comAnular('Livro apagado', () => limpaLivro(editing.id)); books = books.filter((x) => x.id !== editing.id); dlg.close(); paint();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const status = form.status.value;
    const wasLido = editing && editing.status === 'lido';
    const b = Object.assign(editing || { id: uid(), created: new Date().toISOString() }, {
      title: form.title.value.trim(), author: form.author.value.trim(), series: form.series.value.trim(), seriesNo: form.seriesNo.value ? Number(form.seriesNo.value) : null,
      hero: form.hero.value.trim(), status, pages: form.pages.value ? Number(form.pages.value) : null, start: form.start.value || null, end: form.end.value || null,
      cover: photo || form.cover.value.trim(), isbn: isbn || (editing && editing.isbn) || '', notes: form.notes.value, format: form.format.value, loved: form.loved.value.trim(), disliked: form.disliked.value.trim(), recommend: form.recommend.value.trim(), rating, tags, updated: new Date().toISOString(),
      desejo: form.desejo.checked, preco: form.preco.value ? Number(form.preco.value) : null, prioridade: form.prioridade.value, lancamento: form.lancamento.value || null, loja: /^https?:\/\//i.test(form.loja.value.trim()) ? form.loja.value.trim() : '', emprestado: form.emprestado.value.trim(), emprestadoEm: form.emprestado.value.trim() ? (form.emprestadoEm.value || todayKey()) : null
    });
    if (status === 'lido' && !b.end) b.end = todayKey();
    if (status === 'a-ler' && !b.start) b.start = todayKey();
    await db.set('livros', b.id, b);
    if (!editing) books.push(b);
    dlg.close(); toast(editing ? 'Livro atualizado.' : 'Livro adicionado.'); paint();
    if (status === 'lido' && !wasLido && !b.review) setTimeout(() => openReview(b, { onSaved: () => { if (!disposed) paint(); } }), 400);
  });

  main.addEventListener('click', onClick);
  main.addEventListener('input', onInput);
  const onChange = (e) => { const ds = e.target.dataset || {}; if ('lerFich' in ds) { acaoLeitor(e.target, eu); return; } if ('lpano' in ds) { st.pano = e.target.value; st.mes = ''; paint(); return; } if ('lpmes' in ds) { st.mes = e.target.value; paint(); return; } if ('lpachar' in ds) { st.achar = e.target.value; paint(); return; } const i = e.target.dataset?.clubNote; const c = clubes.find((x) => x.id === st.club); if (i != null && c) clubeNota(Number(i), e.target.value, c); };
  main.addEventListener('change', onChange);
  let porLer = false; const onSync = () => { if (ord.ativo()) porLer = true; };
  window.addEventListener('fp-sync', onSync);
  const ord = initOrdenar($('#lv-body'), {
    livros: () => books,
    depois: (mudou, repoe) => {
      const r = $('[data-ord-repor]'); if (r) r.hidden = !temOrdem(r.dataset.ordRepor.split(','));
      if (porLer) { porLer = false; load(); } else if (repoe || porPintar) paint();
    }
  });
  load();
  return () => {
    disposed = true; ord.destroy(); window.removeEventListener('fp-sync', onSync);
    main.removeEventListener('click', onClick); main.removeEventListener('input', onInput); main.removeEventListener('change', onChange);
    if (searchCtl) searchCtl.abort();
    if (sCtl) sCtl.abort();
    if (dlg.open) dlg.close();
    if (sdlg.open) sdlg.close();
    if (rdlg.open) rdlg.close();
  };
}
