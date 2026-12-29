// Cada grão foge de onde a placa vibra e junta-se onde ela está quieta.
layout(location = 0) in vec4 a; out vec4 s; // x, y, altura, velocidade a subir
uniform float dt, energia, solto; uniform uint volta; uniform vec4 dedo; // dedo: x, y, força, raio
uvec3 mexe(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
void main() {
  vec3 r = vec3(mexe(uvec3(uint(gl_VertexID), volta, 77u)) >> 8u) / 16777216.;
  vec3 v = vibra(a.xy); float f = abs(v.x) * energia; vec2 p = a.xy; float z = a.z, w = a.w;
  float t = dt * 60.;
  p -= clamp(v.x * v.yz * .0034 * energia * (1. - solto), vec2(-.012), vec2(.012)) * t;
  p += (r.xy - .5) * (.0022 + .026 * f + .034 * solto) * sqrt(t); // solto: sem a afinação, a figura desfaz-se
  vec2 d = p - dedo.xy; float l = length(d) + 1e-4, k = dedo.z * smoothstep(dedo.w, 0., l);
  p += d / l * k * .012 * t;
  if (z <= .001) w = (r.z > .82 ? f * 2.1 * r.x + k * 1.1 * r.x : 0.);
  w -= 3.2 * dt; z += w * dt; if (z < 0.) { z = 0.; w = 0.; }
  p = mix(p, sign(p) * (1.98 - abs(p)), step(.99, abs(p))); // na borda volta para dentro
  if (r.z < .0006 * t) { p = r.xy * 1.96 - .98; z = 0.; } // uns poucos recomeçam, para a figura não ficar com falhas
  s = vec4(clamp(p, -.99, .99), z, w);
}
