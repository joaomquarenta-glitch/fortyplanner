"""Alivia vídeos que já estão em img/real: passa-os de H.264 para AV1 de 10 bits e só troca os que ficam iguais à vista.

Cada vídeo novo é comparado com o antigo, imagem a imagem (VMAF, de 0 a 100; uma diferença de 6 pontos é a que metade das pessoas começa a notar).
Só entra se tiver em média 94 ou mais, 91,5 ou mais nas piores imagens, o mesmo tamanho e o mesmo número de imagens, e se pesar menos 12% ou mais.
O nome fica igual e o número de VIDEOS no sw.js não muda: a imagem é a mesma, e assim o telemóvel não volta a descarregar os que já guardou.
Se houver o original em 4K, é melhor refazer a partir dele (videos.py): fica mais leve e mais nítido ao mesmo tempo.
Não vale a pena repetir num vídeo que já é AV1 (salta-o). Precisa de um ffmpeg com libvmaf e libsvtav1 (o do pacote imageio-ffmpeg do PyPI serve).
Uso: FFMPEG=/caminho/ffmpeg python3 tools/reais/aliviar.py nome.mp4 nome-t.mp4 ...
"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
REAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'img', 'real')
FF = os.environ.get('FFMPEG', 'ffmpeg')

def corre(*a): subprocess.run([FF, '-v', 'error', '-y', *a], check=True, env={**os.environ, 'SVT_LOG': '1'})
def dados(f): return json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=codec_name,width,height,avg_frame_rate,nb_read_packets', '-of', 'json', f]))['streams'][0]
def av1(de, para, crf): corre('-i', de, '-map', '0:v', '-fps_mode', 'passthrough', '-an', '-vf', 'format=yuv420p10le', '-c:v', 'libsvtav1', '-preset', '5', '-crf', str(crf), '-svtav1-params', 'tune=0:lp=1', '-g', '60', '-map_metadata', '-1', '-movflags', '+faststart', para)
def nota(novo, velho):
    n = 'format=yuv420p10le,settb=1/25,setpts=N'; j = novo + '.json' # setpts=N: compara a imagem 1 com a 1, seja qual for a cadência
    corre('-i', novo, '-i', velho, '-lavfi', f'[0:v]{n}[a];[1:v]{n}[b];[a][b]libvmaf=n_threads=1:n_subsample=3:log_fmt=json:log_path={j}', '-f', 'null', '-')
    x = sorted(f['metrics']['vmaf'] for f in json.load(open(j))['frames'] if 'vmaf' in f['metrics'])
    return sum(x) / len(x), x[len(x) // 20]

def um(nome):
    velho = os.path.join(REAL, nome); a = dados(velho); peso = os.path.getsize(velho)
    if a.pop('codec_name') != 'h264': return f'{nome}: já é AV1'
    with tempfile.TemporaryDirectory() as t:
        novo = os.path.join(t, nome)
        for crf in (40, 35, 30, 25):
            av1(velho, novo, crf); p = os.path.getsize(novo)
            if p > .88 * peso: break
            media, pior = nota(novo, velho); b = dados(novo); b.pop('codec_name')
            if media >= 94 and pior >= 91.5 and a == b:
                with open(novo, 'rb') as f, open(velho, 'wb') as g: g.write(f.read())
                return f'{nome}: {peso // 1024} KB para {p // 1024} KB (crf {crf}, VMAF {media:.1f}, piores {pior:.1f})'
    return f'{nome}: fica como está'

if __name__ == '__main__':
    with ThreadPoolExecutor(4) as e:
        for r in e.map(um, sys.argv[1:]): print(r, flush=True)
