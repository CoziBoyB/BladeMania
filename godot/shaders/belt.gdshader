shader_type spatial;
render_mode cull_disabled;
uniform vec3 col : source_color = vec3(0.30, 0.10, 0.06);
uniform float run = 0.0;
uniform float wear = 0.0;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
void fragment() {
	vec2 uv = UV * vec2(1.0, 1.0) + vec2(-run, 0.0);
	float n = texture(noise_tex, uv * 1.7).r * 0.6 + texture(noise_tex, uv * 5.0).r * 0.4;
	float seam = smoothstep(0.03, 0.0, abs(fract(uv.x * 0.09 + uv.y * 0.04) - 0.5));
	ALBEDO = col * (0.55 + 0.8 * n) * (1.0 - 0.6 * seam);
	ROUGHNESS = 0.95;
	METALLIC = 0.0;
	SPECULAR = 0.3;
}
