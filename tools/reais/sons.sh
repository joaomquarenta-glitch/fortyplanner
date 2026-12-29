#!/bin/sh
# Os quadros dos sons (Relaxar › Sons): vídeo que repete sem se notar e a sua primeira imagem.
# Uso: sh tools/reais/sons.sh <pasta com os originais .mov> <id> <x 0..1> <y 0..1> [segundo inicial] [duração] [largura]
# A altura é sempre 1096; o último segundo mistura-se com o primeiro.
P=$1; N=$2; X=$3; Y=$4; S=${5:-1}; D=${6:-7}; W=${7:-920}; R="$(dirname "$0")/../../img/real"
ffmpeg -v error -y -ss "$S" -t $((D + 1)) -i "$P/$N.mov" -an -filter_complex \
"[0:v]crop='min(iw,ih*$W/1096)':'min(ih,iw*1096/$W)':'(iw-ow)*$X':'(ih-oh)*$Y',scale=$W:1096:flags=lanczos,fps=25,format=yuv420p,split[a][b];[a]trim=1:$((D + 1)),setpts=PTS-STARTPTS[m];[b]trim=0:1,setpts=PTS-STARTPTS[i];[m][i]xfade=duration=1:offset=$((D - 1))[v]" \
-map '[v]' -c:v libx264 -pix_fmt yuv420p -preset slow -crf 25 -maxrate 3M -bufsize 6M -movflags +faststart "$R/som-$N.mp4"
ffmpeg -v error -y -i "$R/som-$N.mp4" -frames:v 1 -c:v libwebp -quality 84 "$R/som-$N.webp"
ls -l "$R/som-$N.mp4" "$R/som-$N.webp" | awk '{print $5, $9}'
