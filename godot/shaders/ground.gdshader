shader_type spatial;
render_mode blend_mix, depth_draw_opaque;
// Floor that fades into the backdrop, so the room has no edge.
uniform sampler2D c : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D orm : filter_linear_mipmap_anisotropic, repeat_enable;
uniform float scale = 0.12;
uniform vec3 tint : source_color = vec3(1.0);
uniform float r0 = 18.0;
uniform float r1 = 42.0;
uniform float wet = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; TANGENT = vec3(1, 0, 0); BINORMAL = vec3(0, 0, 1); }
void fragment() {
	vec2 uv = wp.xz * scale;
	vec3 o = texture(orm, uv).rgb;
	ALBEDO = texture(c, uv).rgb * tint * mix(0.75, 1.0, o.r);
	NORMAL_MAP = texture(nrm, uv).rgb;
	ROUGHNESS = clamp(o.g - wet, 0.05, 1.0);
	AO = o.r;
	ALPHA = 1.0 - smoothstep(r0, r1, length(wp.xz));
}
