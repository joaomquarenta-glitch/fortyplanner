// Tira o que a compressão deixou: o ruído à volta das letras e das caras, e as faixas nos céus e nas sombras.
uniform samplerExternalOES T;
uniform mat4 M;
uniform vec2 px;
uniform float limpar, tempo;
vec3 le(vec2 p) { return texture(T, (M * vec4(clamp(p, px * .5, 1. - px * .5), 0, 1)).xy).rgb; }
float acaso(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 c = le(v);
  if (limpar > 0.) {
    float s = .010 + .022 * limpar, k = .5 / (s * s), w = 1.; vec3 m = c;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      if (x == 0 && y == 0) continue;
      vec3 d = le(v + vec2(x, y) * px), e = d - c; float q = exp(-dot(e, e) * k) * (x != 0 && y != 0 ? .5 : .75); m += d * q; w += q;
    }
    c = mix(c, m / w, min(1., limpar * 1.2));
    float a = acaso(gl_FragCoord.xy + 5.588238 * tempo) * 6.2831853, r = 4. + 14. * acaso(gl_FragCoord.yx + 9.1 + 3.7 * tempo);
    vec2 o = vec2(cos(a), sin(a)) * r * px, u = vec2(-sin(a), cos(a)) * r * px; float t = .005 + .009 * limpar;
    vec3 p1 = le(v + o), p2 = le(v - o), p3 = le(v + u), p4 = le(v - u), z = max(max(abs(p1 - c), abs(p2 - c)), max(abs(p3 - c), abs(p4 - c)));
    c = mix(c, (p1 + p2 + p3 + p4) * .25, 1. - smoothstep(t * .7, t, max(z.r, max(z.g, z.b))));
  }
  cor = vec4(c, 1);
}
