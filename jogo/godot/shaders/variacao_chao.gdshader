shader_type canvas_item;
// Variação de grande escala do chão em coordenadas do MUNDO: quebra a repetição dos tiles
// sem tocar na arte. Quantizada em 3 degraus para manter a leitura de pixel art.
uniform float escala = 160.0;
uniform float forca = 0.10;
varying vec2 mundo;

float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 0.0, 1.0)).xy; }
void fragment() {
	vec2 p = floor(mundo / 2.0) * 2.0;  // blocos de 2 px: sem degradê fino
	float n = ruido(p / escala) * 0.65 + ruido(p / (escala * 0.37)) * 0.35;
	n = floor(n * 3.0) / 2.0 - 0.5;      // 3 degraus
	vec4 c = texture(TEXTURE, UV);
	COLOR = vec4(c.rgb * (1.0 + n * forca * 2.0), c.a) * COLOR;
}
