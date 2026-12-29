// A vibração de uma placa de Chladni: quatro notas ao mesmo tempo, uma por zona do som. Medida a partir do centro, a figura sai sempre simétrica. Devolve a altura e a inclinação.
uniform vec4 nota[4]; // n, m, força, sinal
const float PI = 3.14159265;
vec3 vibra(vec2 p) {
  vec2 q = p * PI * .5; float u = 0.; vec2 g = vec2(0.);
  for (int i = 0; i < 4; i++) {
    float n = nota[i].x, m = nota[i].y, a = nota[i].z, s = nota[i].w;
    vec2 cn = cos(n * q), cm = cos(m * q), sn = sin(n * q), sm = sin(m * q);
    u += a * (cn.x * cm.y + s * cm.x * cn.y);
    g += a * vec2(-n * sn.x * cm.y - s * m * sm.x * cn.y, -m * cn.x * sm.y - s * n * cm.x * sn.y) * PI * .5;
  }
  return vec3(u, g);
}
