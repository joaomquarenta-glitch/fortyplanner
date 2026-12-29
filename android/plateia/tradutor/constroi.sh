#!/bin/sh
# Faz as bibliotecas do tradutor. Uso: NDK=/caminho/do/ndk FONTES=/pasta sh constroi.sh
# FONTES tem de ter: git clone -b v4.9.5 --recurse-submodules https://github.com/OpenNMT/CTranslate2
#                    git clone -b v0.2.0 https://github.com/google/sentencepiece
set -e
AQUI=$(cd "$(dirname "$0")" && pwd)
# o Android não tem pthread_setaffinity_np
sed -i "s/pthread_setaffinity_np([a-zA-Z_.()]*, */sched_setaffinity(0, /" "$FONTES/CTranslate2/src/thread_pool.cc"
for A in ${ABIS:-arm64-v8a}; do
  cmake -S "$AQUI" -B "$FONTES/b-$A" -G Ninja -DCMAKE_TOOLCHAIN_FILE="$NDK/build/cmake/android.toolchain.cmake" -DANDROID_ABI=$A -DANDROID_PLATFORM=android-33 -DANDROID_STL=c++_static -DCMAKE_BUILD_TYPE=Release -DFONTES="$FONTES" -DCMAKE_POLICY_VERSION_MINIMUM=3.5
  cmake --build "$FONTES/b-$A" --target tradutor
  mkdir -p "$AQUI/../libs/$A"; cp "$FONTES/b-$A/libtradutor.so" "$AQUI/../libs/$A/"
done
