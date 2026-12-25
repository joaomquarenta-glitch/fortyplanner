// Lê as páginas públicas de jogos e devolve só o essencial: {t, casa, fora, a, b, prova}. t é a hora de Lisboa.
const MES = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
const p2 = (n) => String(n).padStart(2, '0');
const ENT = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>' };
export const limpo = (s) => String(s || '').replace(/<!--[\s\S]*?-->|<[^>]*>/g, ' ').replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { const c = parseInt(n, x ? 16 : 10); return c < 0x110000 ? String.fromCodePoint(c) : ' '; }).replace(/&(\w+);/g, (m, k) => ENT[k] ?? m).replace(/\s+/g, ' ').trim().slice(0, 80);
const num = (s) => (/^\d{1,3}$/.test(limpo(s)) ? Number(limpo(s)) : null);

/** fpb.pt: /calendario/ e /resultados/ */
export function lerBasquete(html) {
  const r = [];
  for (const d of html.split(/class="day-wrapper/).slice(1)) {
    const m = limpo((d.match(/<h3 class="date">([\s\S]*?)<\/h3>/) || [])[1]).match(/^(\d{1,2}) (\w{3})\w* (\d{4})$/); if (!m || !MES[m[2].toUpperCase()]) continue;
    for (const g of d.split(/class="game-wrapper-a/).slice(1)) {
      const n = [...g.matchAll(/class="fullName">([\s\S]*?)<\/span>/g)].map((x) => limpo(x[1])); if (n.length < 2 || !n[0] || !n[1]) continue;
      const h = limpo((g.match(/class="hour[^"]*">([\s\S]*?)<\/div>/) || [])[1]).match(/(\d{1,2})[Hh:](\d{2})/), s = [...g.matchAll(/class="\s*results_text[^"]*">([\s\S]*?)<\/h3>/g)].map((x) => num(x[1]));
      r.push({ t: `${m[3]}-${p2(MES[m[2].toUpperCase()])}-${p2(m[1])}T${h ? p2(h[1]) + ':' + h[2] : '00:00'}`, casa: n[0], fora: n[1], a: s[0] ?? null, b: s[1] ?? null, prova: limpo((g.match(/class="competition">([\s\S]*?)<\/span>/) || [])[1]) });
    }
  }
  return r;
}
/** fpb.pt: endereço da página da liga masculina (o número muda todas as épocas) */
export const ligaBasquete = (html) => (html.match(/href="(?:https:\/\/www\.fpb\.pt)?(\/competicao\/\d+)\/?"[^>]*>\s*Liga Betclic Masculina/) || [])[1] || null;
/** fpb.pt: classificação na página da liga */
export function tabelaBasquete(html) {
  return html.split(/class="team-row/).slice(1).map((x) => { const c = x.split('</a>')[0], n = [...c.matchAll(/class="pts[^"]*">([\s\S]*?)<\/div>/g)].map((y) => num(y[1])); return { pos: num((c.match(/class="number[^"]*">([\s\S]*?)<\/div>/) || [])[1]), nome: limpo((c.match(/class="team-name[^"]*">([\s\S]*?)<\/div>/) || [])[1]), j: n[0], pts: n[1] }; }).filter((x) => x.pos && x.nome && x.pts != null && x.j != null);
}
/** hoqueipatins.pt: jogos de uma equipa */
export function lerHoquei(html) {
  const r = []; let prova = '';
  for (const [tr] of html.matchAll(/<tr\b[\s\S]*?<\/tr>/g)) {
    if (/class="[^"]*competitionName/.test(tr.slice(0, 300))) { prova = limpo((tr.match(/class="[^"]*leagueName[^"]*"[^>]*>([\s\S]*?)<\/(?:span|div|td|a)>/) || [])[1]) || limpo(tr); continue; }
    const d = tr.match(/data-sort-data="D(\d{4})(\d\d)(\d\d)\w*?H(\d\d)(\d\d)"/); if (!d) continue;
    const eq = (c) => limpo((tr.match(new RegExp(`class="${c}[^"]*">([\\s\\S]*?)(?:<div class="logoTeam">[\\s\\S]*?</div>)([\\s\\S]*?)</div>`)) || []).slice(1).join(' ')), casa = eq('teamHome'), fora = eq('teamAway'); if (!casa || !fora) continue;
    const s = (c) => num((tr.match(new RegExp(`class="${c}[^"]*">([\\s\\S]*?)</span>`)) || [])[1]);
    r.push({ t: `${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}`, casa, fora, a: s('resultHome'), b: s('resultAway'), prova });
  }
  return r;
}
/** hoqueipatins.pt: classificação da 1.ª divisão */
export function tabelaHoquei(html) {
  const t = (html.match(/<table[^>]*tableStandings[\s\S]*?<\/table>/) || [''])[0];
  return [...t.matchAll(/<tr[^>]*itemTeam[\s\S]*?<\/tr>/g)].map(([x]) => { const n = x.split(/data-pts">/)[1] || ''; return { pos: num((x.match(/data-rank">([\s\S]*?)<\/td>/) || [])[1]), nome: limpo((x.match(/data-name[^"]*">([\s\S]*?)<\/td>/) || [])[1]), pts: num(n.split('</td>')[0]), j: num((n.match(/<td[^>]*>([\s\S]*?)<\/td>/) || [])[1]) }; }).filter((x) => x.pos && x.nome && x.pts != null && x.j != null);
}
