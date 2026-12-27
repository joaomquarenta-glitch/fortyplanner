#!/bin/sh
# Gera forty-mare.apk em $SAIDA (ou nesta pasta). Precisa do Gradle 8, de ANDROID_HOME e da chave, que está fora do repositório:
#   CHAVE=/caminho/chave.jks CHAVE_SENHA=… CHAVE_NOME=… SAIDA=/pasta sh android/mare/construir.sh
set -e
cd "$(dirname "$0")"
gradle --no-daemon -q assembleRelease "$@"
cp build/outputs/apk/release/*-release.apk "${SAIDA:-.}/forty-mare.apk"
"$ANDROID_HOME/build-tools/36.0.0/apksigner" verify --print-certs "${SAIDA:-.}/forty-mare.apk"
