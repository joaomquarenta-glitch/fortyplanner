in vec2 q; out vec4 o; uniform sampler2D T; uniform vec2 px; uniform float corte;
vec3 l(vec2 d) { return min(textureLod(T, q + d * px, 0.).rgb, vec3(24.)); }
void main() { vec3 c = (l(vec2(0.)) * 4. + l(vec2(-1.)) + l(vec2(1.)) + l(vec2(1., -1.)) + l(vec2(-1., 1.))) / 8.; float b = max(c.r, max(c.g, c.b)); o = vec4(corte > 0. ? c * smoothstep(corte * .2, corte * 2., b) : c, 1.); }
