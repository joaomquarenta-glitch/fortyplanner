in vec2 q; out vec4 o; uniform sampler2D T; uniform vec2 px; uniform float quanto;
vec3 l(float x, float y) { return textureLod(T, q + vec2(x, y) * px, 0.).rgb; }
void main() { o = vec4((l(-2., 0.) + l(2., 0.) + l(0., 2.) + l(0., -2.) + 2. * (l(-1., 1.) + l(1., 1.) + l(1., -1.) + l(-1., -1.))) / 12. * quanto, 1.); }
