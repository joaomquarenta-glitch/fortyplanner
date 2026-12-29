layout(location = 0) in vec4 a; out vec3 cor; out float redondo;
uniform mat4 olho; uniform vec3 tinta, viva; uniform float ponto, luz, reflexo;
void main() {
  vec3 v = vibra(a.xy); float h = a.z;
  gl_Position = olho * vec4(a.x, (h + .004) * reflexo, a.y, 1.);
  float perto = 1. / gl_Position.w, id = fract(float(gl_VertexID) * .61803399);
  float salto = clamp(h * 3.5, 0., 1.);
  float t = ponto * perto * (.7 + .8 * id * id * id); redondo = t; float cabe = min(1., t * t * .8); gl_PointSize = max(t, 1.);
  float brilha = id > .985 ? 5. : 1.; // alguns grãos apanham a luz de frente
  float quieto = 1. - smoothstep(0., .55, abs(v.x));
  cor = mix(tinta * (.35 + .75 * quieto), viva, salto) * luz * cabe * brilha * (reflexo > 0. ? 1. : .16 * exp(-h * 6.));
}
