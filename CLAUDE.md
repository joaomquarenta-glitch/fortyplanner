# FortyPlanner: publicar com segurança

Tudo o que entra na `main` vai para o telemóvel do utilizador em cerca de um minuto (GitHub Pages).

1. Nunca faças push direto para a `main`. Abre um pull request.
2. Espera pelo resultado **Seguro publicar** (workflow `Testes`, cerca de 5 minutos) e só junta quando estiver verde. Subscreve o PR em vez de ficar a perguntar.
3. Se ficar vermelho, o resumo da execução diz que testes falharam. Falhas que já existiam na `main` são avisadas e não bloqueiam. Nunca apagues nem desligues um teste para passar.
4. Se a `main` mudou desde o teste, atualiza o teu ramo e espera outra vez.

Antes do PR: sobe `VERSION` no `sw.js`, junta ficheiros novos à lista `FILES` e corre `python3 tools/min-css.py`. O `tests/test-publicacao.js` confirma as três coisas.

Testes: `tests/test-*.js`, um por ficheiro, apanhados automaticamente. Um teste novo tem de acabar com `process.exit(1)` quando algo falha; escrever só «erro» no ecrã não chega. Aqui corre com `sh tests/correr.sh --so test-nome.js`. Os testes correm sem internet: simula os pedidos a sites de fora.
