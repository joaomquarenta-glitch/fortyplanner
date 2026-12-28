#!/bin/sh
# Os vídeos reais dentro dos exercícios do Pilates: um movimento completo de cada, 1280x720, sem som, e a primeira imagem.
# Uso: sh tools/pilates/videos.sh <pasta com ID.mov>   (os números estão em img/real/LICENCAS.md)
P="$1"; R="$(dirname "$0")/../../img/real"
faz() { # nome id início duração recorte
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$P/$2.mov" -vf "$5,scale=1280:720:flags=lanczos,fps=25,format=yuv420p" -an -c:v libx264 -preset slow -crf 24 -maxrate 2600k -bufsize 5M -movflags +faststart "$R/$1.mp4"
  ffmpeg -v error -y -i "$R/$1.mp4" -frames:v 1 -c:v libwebp -quality 80 "$R/$1.webp"
}
faz pil-ponte 1585466572 3 10 'crop=960:540:500:500' &
faz pil-gato 1915412726 4 14 'crop=1760:990:60:60' &
faz pil-ave 437547657 0 7.6 'crop=1920:1080' &
faz pil-respirar 2083892822 0 10 'crop=1920:1080' &
wait
