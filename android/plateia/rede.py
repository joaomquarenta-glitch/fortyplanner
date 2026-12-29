"""Converte uma rede ArtCNN (MIT, © João Chrisóstomo) do formato do mpv para sombreadores OpenGL ES 3.0: python3 rede.py ArtCNN_C4F16_DS.glsl res/raw
Cada camada escreve 16 valores em quatro texturas de uma vez. A imagem aqui tem o y para cima, e no mpv para baixo: por isso o y dos vizinhos troca de sinal."""
import re, sys
partes = open(sys.argv[1]).read().split('//!DESC')[1:]; ouve = sys.argv[2]
for n, p in enumerate(partes[:-1]):
    dois = '//!BIND conv2d\n//!BIND conv2d_5' in p; saidas = 1 if n == 6 else 4; entra = 0 if n == 0 else 4
    c = '// Camada %d da rede ArtCNN C4F16 (licença MIT, © 2024 João Chrisóstomo, Kacper Michajłow). Feito por rede.py.\nprecision mediump float;\n' % n
    if n == 0: c += 'uniform mediump sampler2D T;\n'
    else: c += ''.join('uniform mediump sampler2D A%d;\n' % i for i in range(4)) + (''.join('uniform mediump sampler2D B%d;\n' % i for i in range(4)) if dois else '')
    c += ''.join('layout(location = %d) out vec4 s%d;\n' % (i, i) for i in range(saidas)) + 'void main() {\n  ivec2 q = ivec2(gl_FragCoord.xy), m = textureSize(%s, 0) - 1;\n' % ('T' if n == 0 else 'A0')
    for l in p.split('\n'):
        l = l.strip()
        a = re.match(r'const (V4|F) inp_(\d)_(\d)_(\d) = ', l)
        if a:
            t, i, x, y = a.group(1), *map(int, a.groups()[1:]); z = 'clamp(q + ivec2(%d, %d), ivec2(0), m)' % (x - 1, 1 - y)
            c += '  %s i%d%d%d = %s;\n' % ('float' if n == 0 else 'vec4', i, x, y, 'dot(texelFetch(T, %s, 0).rgb, vec3(.2126, .7152, .0722))' % z if n == 0 else 'texelFetch(A%d, %s, 0)' % (i, z) + (' + texelFetch(B%d, %s, 0)' % (i, z) if dois else ''))
        elif re.match(r'V4 result\d = ', l): c += '  ' + l.replace('V4', 'vec4').replace('result', 'r') + '\n'
        elif re.match(r'result\d \+= ', l): c += '  ' + re.sub(r'inp_(\d)_(\d)_(\d)', r'i\1\2\3', l).replace('V4', 'vec4').replace('M4', 'mat4').replace('result', 'r') + '\n'
    c += ''.join('  s%d = %s;\n' % (i, 'max(r%d, 0.)' % i if 'ReLU' in p.split('\n')[0] else 'r%d' % i) for i in range(saidas)) + '}\n'
    c = re.sub(r'(?<![\d.])0(\.\d)', r'\1', c); c = re.sub(r'(\.\d{5})\d+(?!\d*e)', r'\1', c)
    open('%s/rede%d.glsl' % (ouve, n), 'w').write(c)
