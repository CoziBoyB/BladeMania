shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never, shadows_disabled;
// A soft shaft of light with dust drifting through it.
uniform vec3 col : source_color = vec3(1.0, 0.85, 0.65);
uniform float amt = 0.05;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
void fragment() {
	float rim = pow(abs(dot(normalize(NORMAL), normalize(VIEW))), 3.0);
	float n = texture(noise_tex, UV * vec2(1.0, 0.12) + vec2(TIME * 0.008, -TIME * 0.012)).r;
	float along = smoothstep(0.0, 0.15, UV.y) * pow(1.0 - UV.y, 1.4);
	ALBEDO = col;
	ALPHA = amt * rim * along * (0.4 + 1.0 * n);
}
