// O tema Porcelana: uma peça clara e macia, com relevos, e um ecrã de tinta onde os grãos são pó escuro.
in vec2 q; out vec4 o; uniform sampler2D T; uniform vec2 lado; uniform vec4 vidro[8]; uniform vec2 raio[8]; // raio; força: acima de 0 sai, abaixo de 0 entra
uniform float tempo, dp; uniform vec2 brilho;
float caixa(vec2 p, vec2 m, float r) { vec2 d = abs(p) - m + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float macia(vec2 p, vec2 m, float r, float s) { return 1. - smoothstep(-s, s, caixa(p, m, r)); }
float acaso(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
void main() {
  vec2 x = q * lado, L = normalize(vec2(-.5, .86) + brilho); // a luz vem de cima, da esquerda, e muda quando se inclina o telemóvel
  vec3 c = mix(vec3(.872, .882, .906), vec3(.925, .932, .950), q.y) + .03 * exp(-dot(q - vec2(.5, .98), q - vec2(.5, .98)) * 7.);
  for (int i = 0; i < 8; i++) {
    float k = raio[i].y; if (abs(k) < .01) continue; vec2 m = vidro[i].zw * .5, p = x - vidro[i].xy - m; float r = raio[i].x, d = caixa(p, m, r); if (d > 34. * dp) continue;
    float sai = max(k, 0.), entra = max(-k, 0.), fora = smoothstep(-.6, .6, d), dentro = 1. - fora;
    c = mix(c, vec3(.60, .635, .72), sai * fora * (.34 * macia(p + L * 7. * dp, m, r, 12. * dp) + .22 * macia(p + L * 2. * dp, m, r, 3.5 * dp)));
    c = mix(c, vec3(1.), sai * fora * .72 * macia(p - L * 4. * dp, m, r, 8. * dp));
    c = mix(c, vec3(1.), entra * fora * .85 * macia(p + L * 1.6 * dp, m, r, 2.2 * dp)); // o rebordo de baixo apanha a luz
    if (d < 1.) {
      float sobe = .5 + .5 * dot(p / m, vec2(0., 1.)), beira = smoothstep(-1.6 * dp, 0., d);
      vec3 v = mix(vec3(.905, .913, .933), vec3(.950, .955, .968), sobe); v = mix(v, vec3(1.), beira * (.35 + .5 * sobe));
      vec3 f = vec3(.862, .869, .888);
      if (i == 3) {
        vec2 g = abs(fract(x / (1.7 * dp)) - .5); f -= .016 * smoothstep(.28, .5, max(g.x, g.y)); f += .012 * (acaso(floor(x / dp)) - .5);
        vec4 t = texture(T, q); f = mix(f, mix(vec3(.105, .110, .130), vec3(.965, .400, .130), smoothstep(.30, .42, t.g / (t.r + t.g + 1e-4))), 1. - exp(-(t.r + t.g * 1.6) * 2.4)); // tinta, e laranja onde os grãos saltam
      }
      f = mix(f, vec3(.56, .59, .67), .50 * (1. - macia(p + L * 3.5 * dp, m, r, 5.5 * dp))); f = mix(f, vec3(1.), .55 * (1. - macia(p - L * 1.5 * dp, m, r, 3. * dp)));
      c = mix(c, v, dentro * sai); c = mix(c, f, dentro * entra);
    }
  }
  o = vec4(c + (acaso(gl_FragCoord.xy + fract(tempo) * 61.) - .5) / 255., 1.);
}
