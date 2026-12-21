shader_type sky;
// The room behind the work: a real panorama, blurred by choice, with its own brightness for the reflections.
uniform sampler2D pano : source_color, filter_linear_mipmap, repeat_enable;
uniform float blur = 0.4;
uniform float bg = 1.0;
uniform float refl = 1.0;
uniform float turn = 0.0;
uniform float flat_mix = 0.0;
uniform vec3 flat_top : source_color = vec3(0.05);
uniform vec3 flat_bot : source_color = vec3(0.02);
uniform float cap = 4.0; // keeps bright windows from burning through a dark scene

void sky() {
	vec3 d = EYEDIR;
	float a = atan(d.x, -d.z) / TAU + 0.5 + turn;
	vec2 uv = vec2(a, acos(clamp(d.y, -1.0, 1.0)) / PI);
	if (AT_CUBEMAP_PASS) {
		vec3 c = min(textureLod(pano, uv, 2.0).rgb, vec3(24.0));
		vec3 f = mix(flat_bot, flat_top, smoothstep(-0.3, 0.9, d.y));
		COLOR = c * refl + f * flat_mix * 0.5;
	} else {
		float lod = blur * 7.0;
		vec3 c = textureLod(pano, uv, lod).rgb;
		// a few extra taps hide the square texels of the small mips
		if (blur > 0.05) {
			float r = 0.0022 * exp2(lod);
			for (int i = 0; i < 6; i++) {
				float t = float(i) * 1.0472 + 0.4;
				c += textureLod(pano, uv + vec2(cos(t) * 0.5, sin(t)) * r, lod).rgb;
			}
			c /= 7.0;
		}
		vec3 f = mix(flat_bot, flat_top, smoothstep(-0.55, 0.65, d.y));
		c = min(c, vec3(8.0)) * bg;
		COLOR = mix(c / (1.0 + c / cap), f, flat_mix);
	}
}
