#!/bin/sh
# Corre todos os testes (Playwright + Chrome) contra a app servida em http://localhost:8765.
# Uso: sh tests/correr.sh   (a partir da pasta da app)
cd "$(dirname "$0")/.." || exit 1
(python3 -m http.server 8765 >/dev/null 2>&1 &) ; sleep 1
: > /tmp/fp-testes.txt
ls tests/test-*.js | xargs -P 6 -I{} sh -c 'NODE_PATH=${NODE_PATH:-/opt/node-tools/node_modules} timeout 170 node {} > /tmp/$(basename {}).log 2>&1; echo "$? {}" >> /tmp/fp-testes.txt'
echo "Falharam:"; grep -v "^0 " /tmp/fp-testes.txt || echo "nenhum"
echo "Passaram: $(grep -c '^0 ' /tmp/fp-testes.txt) de $(wc -l < /tmp/fp-testes.txt)"
