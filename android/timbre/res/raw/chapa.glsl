layout(location = 0) in vec2 a; out vec2 p; uniform mat4 olho;
void main() { p = a * 1.02; gl_Position = olho * vec4(p.x, 0., p.y, 1.); }
