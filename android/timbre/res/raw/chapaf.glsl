// A placa: vidro escuro, com um fio de luz a toda a volta.
in vec2 p; out vec4 o; uniform vec3 tinta; uniform float energia; uniform vec2 brilho;
void main() {
  vec3 v = vibra(p); vec2 b = 1.02 - abs(p); float e = min(b.x, b.y), w = fwidth(e);
  float fio = smoothstep(w * 2.2, w * .4, e), halo = exp(-e * 26.);
  vec3 n = normalize(vec3(-v.y * .05 * energia, 1., -v.z * .05 * energia)); vec3 l = normalize(vec3(brilho.x, .55, brilho.y)); float esp = pow(max(dot(n, l), 0.), 22.);
  vec3 c = tinta * (.012 + .05 * esp + .10 * halo * (.5 + energia)) + fio * mix(tinta, vec3(1.), .4) * (.30 + .5 * energia);
  o = vec4(c, 1.);
}
