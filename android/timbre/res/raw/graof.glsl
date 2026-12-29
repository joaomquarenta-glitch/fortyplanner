in vec3 cor; in float redondo; out vec4 o;
void main() { float d = length(gl_PointCoord - .5) * 2.; o = vec4(cor * (redondo > 2. ? smoothstep(1., .35, d) : 1.), 1.); }
