// Junta tudo: a cena, a luz à volta dos grãos, os vidros por cima e o brilho que o ecrã aguenta.
in vec2 q; out vec4 o; uniform sampler2D T, B, V; uniform vec2 lado; uniform vec3 tinta; uniform vec4 vidro[4]; uniform vec2 raio[4]; // raio, força
uniform float teto, tempo; uniform vec2 brilho;
float caixa(vec2 p, vec2 m, float r) { vec2 d = abs(p) - m + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
vec3 cena(vec2 u) { return texture(T, u).rgb + texture(B, u).rgb * .55; }
float acaso(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
void main() {
  vec2 x = q * lado; vec3 c = cena(q);
  vec2 f = q - vec2(.5, .62); f.x *= lado.x / lado.y; c += tinta * .010 * exp(-dot(f, f) * 9.) + vec3(.0012, .0016, .0028);
  for (int i = 0; i < 4; i++) {
    if (raio[i].y <= 0.) continue; vec2 m = vidro[i].zw * .5, p = x - vidro[i].xy - m; float d = caixa(p, m, raio[i].x);
    if (d < 1.5) {
      vec2 g = normalize(vec2(caixa(p + vec2(1., 0.), m, raio[i].x) - caixa(p - vec2(1., 0.), m, raio[i].x), caixa(p + vec2(0., 1.), m, raio[i].x) - caixa(p - vec2(0., 1.), m, raio[i].x)) + 1e-5);
      float borda = raio[i].x * .55, k = clamp(1. + d / borda, 0., 1.), curva = k * k * k; vec2 u = q - g * curva * borda * 1.5 / lado; // a borda do vidro dobra a luz
      vec3 v = vec3(texture(V, u - g * curva * 5. / lado).r, texture(V, u).g, texture(V, u + g * curva * 5. / lado).b) * 1.5;
      v = mix(v, cena(u), curva * .55) + vec3(.006, .008, .012) + tinta * .005;
      float fio = smoothstep(2.4, .6, abs(d + 1.2)), luz = pow(max(dot(g, normalize(vec2(-.35, 1.) + brilho)), 0.), 2.) + .35 * pow(max(dot(-g, normalize(vec2(-.35, 1.) + brilho)), 0.), 3.);
      v += fio * (.012 + .22 * luz) * mix(vec3(1.), tinta, .25) + curva * luz * .03;
      c = mix(c, v, smoothstep(1., -1., d) * raio[i].y);
    }
  }
  // até ao branco do papel como sempre; acima disso, só onde o ecrã tem brilho a mais para dar
  float d = teto - .55; vec3 y = mix(c, .55 + d * (1. - exp(-(c - .55) / d)), step(.55, c));
  y = mix(12.92 * y, 1.055 * pow(max(y, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, y));
  o = vec4(y + (acaso(gl_FragCoord.xy + fract(tempo) * 61.) - .5) / 255., 1.);
}
