// Nitidez que se adapta ao contraste de cada zona, e um grão invisível para o ecrã não mostrar degraus.
uniform sampler2D T;
uniform samplerExternalOES O;
uniform mat4 M;
uniform vec2 px;
uniform float nitidez, raio, tempo, degrau, corte;
vec3 g(vec2 o) { return texture(T, v + o * px * raio).rgb; }
float acaso(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  if (v.x < corte) { cor = vec4(texture(O, (M * vec4(v, 0, 1)).xy).rgb, 1); return; }
  vec3 e = texture(T, v).rgb;
  if (nitidez > 0.) {
    vec3 b = g(vec2(0, 1)), d = g(vec2(-1, 0)), f = g(vec2(1, 0)), h = g(vec2(0, -1)), a = g(vec2(-1, 1)), c = g(vec2(1, 1)), p = g(vec2(-1, -1)), i = g(vec2(1, -1));
    vec3 mi = min(min(min(b, d), min(f, h)), e), ma = max(max(max(b, d), max(f, h)), e); mi += min(mi, min(min(a, c), min(p, i))); ma += max(ma, max(max(a, c), max(p, i)));
    vec3 k = sqrt(clamp(min(mi, 2. - ma) / max(ma, 1e-4), 0., 1.)) * -.2 * nitidez; float w = k.g;
    e = clamp((e + (b + d + f + h) * w) / (1. + 4. * w), 0., 1.);
  }
  e += (acaso(gl_FragCoord.xy + 5.588238 * tempo) - .5) * degrau;
  if (corte > 0. && v.x < corte + 2. * px.x) e = vec3(1);
  cor = vec4(e, 1);
}
