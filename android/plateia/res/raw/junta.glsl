// A luz vem da rede, com o dobro dos pontos; a cor vem do filme, que já a traz com menos detalhe do que a luz.
uniform sampler2D T, R;
uniform float forca;
const vec3 Y = vec3(.2126, .7152, .0722);
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy); vec4 r = texelFetch(R, q / 2, 0); int k = (1 - q.y % 2) * 2 + q.x % 2; float y = clamp(k == 0 ? r.x : k == 1 ? r.y : k == 2 ? r.z : r.w, 0., 1.);
  vec3 c = texture(T, v).rgb; cor = vec4(clamp(c + (y - dot(c, Y)) * forca, 0., 1.), 1);
}
