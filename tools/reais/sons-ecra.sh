#!/bin/sh
# Os sons em ecrã inteiro (Relaxar › Sons › Ecrã inteiro): som-<id>-t (ao alto, o ecrã do telemóvel) e som-<id>-l (ao largo, PC).
# Uso: sh tools/reais/sons-ecra.sh <pasta com os originais .mov> <id> <x ao alto> <y ao alto> <x ao largo> <y ao largo> [segundo inicial] [duração]
# Nunca amplia: um original deitado em 4K dá 992x2160 ao alto. O último segundo mistura-se com o primeiro, para repetir sem se notar.
P=$1; N=$2; S=${7:-0.5}; D=${8:-9}; R="$(dirname "$0")/../../img/real"
H=$(ffprobe -v error -select_streams v -show_entries stream=height -of csv=p=0 "$P/$N.mov" | head -1)
if [ "$H" -ge 2772 ]; then TL=1272; TA=2772; else TA=$H; TL=$((H * 1272 / 2772 / 2 * 2)); fi
faz() { # sufixo largura altura x y
  ffmpeg -v error -y -ss "$S" -t "$(echo "$D + 1" | bc)" -i "$P/$N.mov" -an -filter_complex \
"[0:v]crop='min(iw,ih*$2/$3)':'min(ih,iw*$3/$2)':'(iw-ow)*$4':'(ih-oh)*$5',scale=$2:$3:flags=lanczos,format=yuv420p,setpts=PTS-STARTPTS,split[a][b];[a]trim=start=1,setpts=PTS-STARTPTS[m];[b]trim=end=1,setpts=PTS-STARTPTS[i];[m][i]xfade=duration=1:offset=$(echo "$D - 1" | bc)[v]" \
  -map '[v]' -c:v libx264 -pix_fmt yuv420p -preset medium -crf 24 -maxrate 6M -bufsize 12M -movflags +faststart "$R/som-$N-$1.mp4"
  ffmpeg -v error -y -i "$R/som-$N-$1.mp4" -frames:v 1 -c:v libwebp -quality 82 "$R/som-$N-$1.webp"
}
faz t $TL $TA "$3" "$4" & faz l 1920 1080 "$5" "$6" & wait
ls -l "$R/som-$N-t.mp4" "$R/som-$N-l.mp4" | awk '{print $5, $9}'
