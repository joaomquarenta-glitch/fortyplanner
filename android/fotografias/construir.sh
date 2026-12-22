#!/bin/sh
# Gera ../../app/forty-fotografias.apk. Precisa de ANDROID_HOME e da chave fora do repositório:
#   CHAVE=/caminho/chave.jks CHAVE_SENHA=… sh android/fotografias/construir.sh
set -e
cd "$(dirname "$0")"
BT="$ANDROID_HOME/build-tools/36.0.0"; JAR="$ANDROID_HOME/platforms/android-36/android.jar"
S=$(mktemp -d); trap 'rm -rf "$S"' EXIT
"$BT/aapt2" compile --dir res -o "$S/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -o "$S/a.apk" "$S/res.zip"
mkdir "$S/cls"
javac -nowarn --release 11 -classpath "$JAR" -d "$S/cls" src/pt/fortyplanner/fotografias/*.java
"$BT/d8" --release --min-api 29 --lib "$JAR" --output "$S" $(find "$S/cls" -name '*.class')
(cd "$S" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$S/a.apk" "$S/b.apk"
mkdir -p ../../app
"$BT/apksigner" sign --ks "$CHAVE" --ks-pass env:CHAVE_SENHA --out ../../app/forty-fotografias.apk "$S/b.apk"
rm -f ../../app/forty-fotografias.apk.idsig
"$BT/apksigner" verify --print-certs ../../app/forty-fotografias.apk
