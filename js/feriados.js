// Feriados portugueses (nacionais, Carnaval facultativo, Santo António em Lisboa).
// Módulo pequeno à parte, para o Angel e o modo Ecrã não terem de carregar o Calendário inteiro.
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// Domingo de Páscoa (algoritmo gregoriano anónimo).
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

// Feriados de um ano: { 'AAAA-MM-DD': { name, kind: 'nacional' | 'facultativo' | 'municipal' } }
export function holidays(y, opts = { carnaval: true, lisboa: true }) {
  const out = {};
  const put = (d, name, kind = 'nacional') => { out[keyOf(d)] = { name, kind }; };
  const E = easter(y);
  put(new Date(y, 0, 1), 'Ano Novo');
  if (opts.carnaval) put(addDays(E, -47), 'Carnaval', 'facultativo');
  put(addDays(E, -2), 'Sexta-feira Santa');
  put(E, 'Páscoa');
  put(new Date(y, 3, 25), 'Dia da Liberdade');
  put(new Date(y, 4, 1), 'Dia do Trabalhador');
  put(addDays(E, 60), 'Corpo de Deus');
  put(new Date(y, 5, 10), 'Dia de Portugal');
  if (opts.lisboa) put(new Date(y, 5, 13), 'Santo António', 'municipal');
  put(new Date(y, 7, 15), 'Assunção de Nossa Senhora');
  put(new Date(y, 9, 5), 'Implantação da República');
  put(new Date(y, 10, 1), 'Dia de Todos os Santos');
  put(new Date(y, 11, 1), 'Restauração da Independência');
  put(new Date(y, 11, 8), 'Imaculada Conceição');
  put(new Date(y, 11, 25), 'Natal');
  return out;
}

