shader_type spatial;
render_mode cull_disabled;
// Surface of a quench tank or etch bath: ripples, colour, and the glow of whatever is in it.
uniform vec3 col : source_color = vec3(0.10, 0.06, 0.02);
uniform float clearness = 0.0;
uniform float boil = 0.0;
uniform vec3 glow : source_color = vec3(1.0, 0.4, 0.1);
uniform float glow_amt = 0.0;
uniform vec2 at = vec2(0.0);
uniform float ring = 0.0;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
varying vec2 q;
float ht(vec2 p) {
	float d = length(p - at);
	float n = texture(noise_tex, p * 0.10 + vec2(TIME * 0.03, 0.0)).r + texture(noise_tex, p * 0.21 - vec2(0.0, TIME * 0.05)).r;
	float b = texture(noise_tex, p * 0.55 + vec2(sin(TIME * 3.0), TIME * 0.9) * 0.1).r * boil * 1.6 * exp(-d * 0.9);
	return n * 0.05 + b * 0.35 + sin(d * 9.0 - TIME * 9.0) * exp(-d * 1.1) * ring * 0.12;
}
void vertex() { q = VERTEX.xz; VERTEX.y += ht(q) * 0.3; }
void fragment() {
	float e = 0.04;
	float h = ht(q);
	vec3 n = normalize(vec3(h - ht(q + vec2(e, 0.0)), e * 1.4, h - ht(q + vec2(0.0, e))));
	NORMAL = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(n, 0.0)).xyz);
	float d = length(q - at);
	ALBEDO = mix(col, vec3(0.9), clamp(boil * smoothstep(0.55, 0.8, h * 4.0) * exp(-d * 0.8), 0.0, 0.7));
	ROUGHNESS = 0.05 + boil * 0.25;
	SPECULAR = 0.6;
	EMISSION = glow * glow_amt * exp(-d * 1.2) * 3.0;
	ALPHA = mix(0.97, 0.45, clearness);
}
