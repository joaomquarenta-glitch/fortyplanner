# FortyPlanner

O meu planner pessoal, feito de raiz. Funciona no computador (Windows) e no telemóvel, e pode ser instalado como app (PWA).

## O que já funciona
- 6 estilos (Vidro, Nuvens, Atelier, Prata, Nexus e Brasa), em claro e escuro exceto os dois últimos, que são sempre escuros (escolhe-se no fundo do menu).
- Menu com todas as secções: Diário, Instagram, Trabalho, Família, Heróis, Podcast e Calendário.
- **Diário**: protegido por um código de 4 números, aspeto de livro aberto, data discreta no topo, páginas numeradas em baixo, e gravação automática enquanto escreves. Só escrita.
- **Instagram**: agenda por mês e por dia, próximas publicações com legenda e estado.
- **Trabalho**: folhas diária, semanal, mensal e anual; quadro Tarefa / Em curso / Finalizada com datas; painel de resumo; prioridades; energia do dia que passa tarefas para os dias mais leves; exportação para Excel.
- **A minha mente**: onze fichas sobre ti, ligadas a uma flor com a tua fotografia que se enche à medida que as completas.
- Funciona sem internet depois da primeira visita.

## Onde ficam os dados
Os dados ficam guardados **só no próprio aparelho** (IndexedDB do navegador), sem conta nem limite de um serviço externo. Este repositório tem apenas o código; nenhum texto pessoal vem para aqui.
Usa "Guardar cópia de segurança" no menu para descarregar uma cópia de tudo.

## Experimentar no computador
Abre uma janela de terminal nesta pasta e corre `python -m http.server 8000`, depois vai a http://localhost:8000.
