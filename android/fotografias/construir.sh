#!/bin/sh
# Gera ../../app/forty-fotografias.apk. Precisa do Gradle 8, de ANDROID_HOME e da chave, que está fora do repositório:
#   CHAVE=/caminho/chave.jks CHAVE_SENHA=… CHAVE_NOME=… sh android/fotografias/construir.sh
set -e
cd "$(dirname "$0")"
gradle --no-daemon -q assembleRelease "$@"
mkdir -p ../../app
cp build/outputs/apk/release/*-release.apk ../../app/forty-fotografias.apk
"$ANDROID_HOME/build-tools/36.0.0/apksigner" verify --print-certs ../../app/forty-fotografias.apk
