k=$1; S=${2:-/tmp/w/mare/mar24.mp4}
a=$((264+66*k-4)); b=$((a+74))
ffmpeg -v error -y -stream_loop 2 -i $S -vf "trim=start_frame=$a:end_frame=$b,setpts=PTS-STARTPTS,minterpolate=fps=60000/1001:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,select='gte(t,0.1660)',setpts=N/(60000/1001)/TB" -frames:v 165 -r 60000/1001 -threads 1 -c:v libx264 -preset fast -qp 8 -pix_fmt yuv420p /tmp/w/mare/seg60/$k.mp4
echo "feito $k" >> /tmp/w/mare/seg60/log
