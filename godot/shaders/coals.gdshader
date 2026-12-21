shader_type spatial;
// Coal bed: dark lumps with fire breathing between them.
uniform sampler2D c : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D glow : filter_linear_mipmap, repeat_enable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform float heat = 0.6;
uniform vec3 at = vec3(0.0);
uniform float spread = 5.0;
uniform float sc = 0.42;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; TANGENT = vec3(1, 0, 0); BINORMAL = vec3(0, 0, 1); }
void fragment() {
	vec2 uv = wp.xz * sc;
	ALBEDO = texture(c, uv).rgb * 0.45;
	NORMAL_MAP = texture(nrm, uv).rgb;
	ROUGHNESS = 0.9;
	float g = texture(glow, uv).r;
	float n = texture(noise_tex, wp.xz * 0.12 + vec2(TIME * 0.05, -TIME * 0.035)).r;
	float d = exp(-pow(length(wp.xz - at.xz) / spread, 2.0));
	float t = clamp(heat * d * (0.55 + 0.9 * n), 0.0, 1.5);
	float k = smoothstep(0.62 - t * 0.25, 1.15, g + (n - 0.5) * 0.5);
	vec3 hot = mix(vec3(0.9, 0.07, 0.005), vec3(1.0, 0.55, 0.12), clamp(k * t, 0.0, 1.0));
	EMISSION = hot * k * t * 2.6;
}
