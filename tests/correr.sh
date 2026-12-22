#!/bin/sh
# Corre todos os testes como no GitHub. Exemplos:
#   sh tests/correr.sh                          (todos, cerca de 7 minutos)
#   sh tests/correr.sh --so test-menu.js        (só alguns, separados por vírgulas)
#   sh tests/correr.sh --base origin/main       (o que já falhava na main não conta)
exec node "$(dirname "$0")/ci/correr.js" "$@"
