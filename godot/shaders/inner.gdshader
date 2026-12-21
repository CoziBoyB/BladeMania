shader_type spatial;
// The inside of things: what you see on a fresh cut. Works in the object's own space, so a slice through anything
// shows marbling, growth rings, a rolled mat's spiral, rope strands or corrugation where it should be.
uniform int mode = 0; // 0 marbled, 1 growth rings, 2 spiral, 3 fruit, 4 strands, 5 corrugated, 6 marrow
uniform vec3 a : source_color = vec3(0.6, 0.1, 0.08);
uniform vec3 b : source_color = vec3(0.9, 0.8, 0.7);
uniform vec3 c : source_color = vec3(0.3, 0.05, 0.04);
uniform vec3 axis = vec3(1.0, 0.0, 0.0);
uniform vec3 centre = vec3(0.0);
uniform float scale = 1.0;
uniform float thr = 0.5;
uniform float rad = 1.0;
uniform float rough = 0.5;
uniform float wet = 0.0;
uniform float alpha = 1.0;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
varying vec3 p;
void vertex() { p = VERTEX - centre; }
float n3(vec3 q) { return (texture(noise_tex, q.xy * 0.13).r + texture(noise_tex, q.yz * 0.17 + 0.3).r + texture(noise_tex, q.zx * 0.15 + 0.7).r) / 3.0; }
void fragment() {
	vec3 ax = normalize(axis);
	vec3 r = p - ax * dot(p, ax);
	float d = length(r);
	vec3 u = abs(ax.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
	vec3 w = cross(ax, u);
	float ang = atan(dot(r, w), dot(r, u));
	float n = n3(p * scale * 3.0);
	float m = 0.0;
	vec3 col = a;
	float ro = rough;
	if (mode == 0) { m = smoothstep(thr, thr + 0.05, n3(p * scale * vec3(2.0, 6.0, 3.0))); col = mix(a, b, m * 0.85); col = mix(col, c, smoothstep(0.5, 0.75, n) * 0.5); }
	else if (mode == 1) { float k = sin((d + n * 0.25) * scale * 60.0) * 0.5 + 0.5; col = mix(a, b, k * k); col = mix(col, c, smoothstep(0.55, 0.7, texture(noise_tex, vec2(ang * 1.2, d * 0.4)).r) * 0.45); }
	else if (mode == 2) { float k = fract(d / rad * 7.0 - ang / TAU); col = mix(a, b, smoothstep(0.0, 0.25, k) * smoothstep(1.0, 0.8, k)); col *= 0.75 + 0.5 * texture(noise_tex, p.xz * 3.0 + p.yy).r; }
	else if (mode == 3) {
		float wall = smoothstep(rad * 0.80, rad * 0.84, d);
		float rib = smoothstep(0.16, 0.10, abs(fract(ang / TAU * 5.0) - 0.5) * d / rad);
		float core = smoothstep(rad * 0.30, rad * 0.24, d);
		float flesh = max(wall, max(rib, core));
		col = mix(c, a, flesh);
		float seed = smoothstep(0.66, 0.70, texture(noise_tex, p.yz * 0.9 + p.xy * 0.9).r) * (1.0 - flesh);
		col = mix(col, b, seed);
		ro = mix(0.08, rough, flesh);
	}
	else if (mode == 4) { float k = texture(noise_tex, r.xy * 2.2 + r.zz * 2.2).r; float t = smoothstep(0.02, 0.10, abs(fract(ang / TAU * 3.0) - 0.5) * d); col = mix(c, mix(a, b, k), t); }
	else if (mode == 5) { float k = sin(p.x * 95.0 * scale) * 0.5 + 0.5; col = mix(c, a, smoothstep(0.3, 0.6, max(k, smoothstep(rad * 0.7, rad * 0.8, abs(p.z))))); }
	else if (mode == 6) { m = smoothstep(rad * 0.52, rad * 0.44, d + n * 0.06); col = mix(b, mix(a, c, n), m); }
	ALBEDO = col;
	ROUGHNESS = mix(ro, 0.12, wet);
	SPECULAR = 0.5;
	ALPHA = alpha;
}
