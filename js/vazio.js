// Secções por preencher: uma fotografia real e um botão grande, em vez de uma caixa com texto.
import { re } from './reais.js';

// O topo da secção, crescido, enquanto não há nada: o nome, uma pergunta, uma frase e o que fazer a seguir.
export const topoVazio = (nome, titulo, texto, botoes) => `<div class="page-head vz"><div><span class="eyebrow">${nome}</span><h1 class="title">${titulo}</h1><div class="subtitle">${texto}</div></div><div class="wk-head-actions">${botoes}</div></div>`;
// Uma caixa com fotografia, para uma parte da secção que ainda não tem nada.
export const caixaVazia = (foto, titulo, texto, botao = '') => `<section class="lv-empty vz-caixa">${re(foto)}<h2>${titulo}</h2><p>${texto}</p>${botao}</section>`;
