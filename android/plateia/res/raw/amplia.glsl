// Lanczos de seis pontos, uma direção de cada vez, sem os halos que costuma deixar à volta dos contornos.
uniform sampler2D T;
uniform ivec2 eixo;
float L(float x) { x = abs(x); if (x < 1e-4) return 1.; if (x >= 3.) return 0.; float p = 3.14159265 * x; return 3. * sin(p) * sin(p / 3.) / (p * p); }
void main() {
  ivec2 t = textureSize(T, 0), q = ivec2(v * vec2(t)); int n = eixo.x == 1 ? t.x : t.y;
  float x = (eixo.x == 1 ? v.x : v.y) * float(n) - .5, f = fract(x), w = 0.; int b = int(floor(x));
  vec3 s = vec3(0), mi = vec3(9), ma = vec3(-9);
  for (int i = -2; i <= 3; i++) {
    int j = clamp(b + i, 0, n - 1); vec3 c = texelFetch(T, eixo.x == 1 ? ivec2(j, q.y) : ivec2(q.x, j), 0).rgb; float k = L(float(i) - f);
    s += c * k; w += k; if (i == 0 || i == 1) { mi = min(mi, c); ma = max(ma, c); }
  }
  s /= w; cor = vec4(mix(s, clamp(s, mi, ma), .75), 1);
}
