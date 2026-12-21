shader_type spatial;
render_mode depth_draw_always, cull_back, diffuse_burley, specular_schlick_ggx;
// Ballistic gel: a tinted, glossy, see-through skin that takes cuts. Object space is metres.
uniform vec3 tint : source_color = vec3(0.93, 0.66, 0.36);
uniform float clear_ = 0.0; // 1 = x-ray
uniform int wn = 0;
uniform vec4 wa[10]; // where, and how wide it gapes
uniform vec4 wc[10]; // which way the cut faces
uniform vec4 wb[10]; // which way it runs, and half its length
uniform float age[10];
uniform vec3 blood_col : source_color = vec3(0.35, 0.005, 0.01);
uniform float gore = 1.0;
uniform float hot = 0.0; // aiming highlight
uniform vec3 hot_at = vec3(0.0);
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
varying vec3 p;
varying vec3 on;
void vertex() { p = VERTEX; on = NORMAL; }
void fragment() {
	float fr = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.2);
	vec3 col = mix(tint, tint * vec3(1.0, 0.72, 0.5), fr);
	float a = mix(mix(0.50, 0.90, fr), mix(0.10, 0.55, fr), clear_);
	float ro = 0.16;
	// bubbles and moulding marks, so it reads as cast gel
	float n = texture(noise_tex, p.xy * 5.0 + p.z).r;
	col *= 0.90 + 0.22 * n;
	float seam = smoothstep(0.0022, 0.0008, abs(p.z + 0.012)) * step(0.02, abs(on.x));
	col *= 1.0 - seam * 0.25;
	// printed targets: chest rings and the depth ruler up the middle
	float front = smoothstep(0.25, 0.6, on.z);
	float r = length(p.xy - vec2(0.0, 1.335));
	float ring = smoothstep(0.0022, 0.0008, abs(fract(r / 0.022) - 0.5) * 0.022) * step(r, 0.068);
	float rule = smoothstep(0.0012, 0.0004, abs(p.x)) * step(0.92, p.y) * step(p.y, 1.26);
	float tick = smoothstep(0.0011, 0.0004, abs(fract(p.y / 0.02) - 0.5) * 0.02) * step(abs(p.x), 0.012) * step(0.92, p.y) * step(p.y, 1.26);
	float ink = max(ring, max(rule, tick)) * front * (1.0 - clear_ * 0.6);
	col = mix(col, vec3(0.05, 0.03, 0.02), ink * 0.75);
	a = max(a, ink * 0.8);
	float inside = 0.0, lip = 0.0, stain = 0.0;
	for (int i = 0; i < wn; i++) {
		vec3 q = p - wa[i].xyz;
		float qn = dot(q, wc[i].xyz);
		if (abs(wa[i].x) > 0.04 && p.x * wa[i].x < 0.0 && p.y < 0.95 && wa[i].y < 0.95) continue; // the other leg
		if (qn < -0.07 || dot(on, wc[i].xyz) < -0.1) continue;
		q -= wc[i].xyz * qn; // follow the curve of the body
		float h = max(wb[i].w, 0.002);
		float t = clamp(dot(q, wb[i].xyz), -h, h);
		vec3 e = q - wb[i].xyz * t;
		float w = wa[i].w * sqrt(max(0.0, 1.0 - (t / h) * (t / h))) * (0.85 + 0.3 * texture(noise_tex, vec2(t * 40.0, float(i) * 0.37)).r);
		float d = length(e);
		inside = max(inside, smoothstep(w + 0.0006, w - 0.0006, d));
		lip = max(lip, smoothstep(w + 0.006, w, d));
		// blood: a smear round the cut, and runs down from it that grow with time
		float sm = smoothstep(0.03 + 0.02 * n, 0.0, d - w) * min(1.0, age[i] * 2.0);
		float lat = dot(q, normalize(vec3(1.0, 0.0, 0.35)));
		float k = texture(noise_tex, vec2(lat * 2.6, float(i) * 0.213)).r;
		float run = min(age[i], 9.0) * 0.075 * smoothstep(0.40, 0.75, k);
		float top = dot(wb[i].xyz, vec3(0.0, 1.0, 0.0)) * t;
		float dy = top - q.y;
		float side = smoothstep(h + 0.006, h * 0.7, abs(lat)) * smoothstep(0.10, 0.05, abs(q.z));
		float dr = step(0.0, dy) * smoothstep(run, run - 0.012, dy) * side * smoothstep(0.46, 0.52, k + 0.05 * n);
		stain = max(stain, max(sm * smoothstep(0.30, 0.55, n + sm * 0.45), dr));
	}
	stain *= gore;
	col = mix(col, blood_col, stain * 0.92);
	a = max(a, stain * 0.93);
	ro = mix(ro, 0.08, stain);
	col = mix(col, tint * 1.15, lip * (1.0 - stain) * 0.6);
	col = mix(col, mix(tint * 0.25, blood_col * 0.45, gore), inside);
	a = max(a, inside);
	if (hot > 0.0) { float hd = length(p - hot_at); float hr = smoothstep(0.003, 0.0, abs(hd - 0.022 - 0.004 * sin(TIME * 6.0))); col = mix(col, vec3(1.0, 0.5, 0.1), hr * hot); a = max(a, hr * hot); EMISSION = vec3(1.0, 0.4, 0.08) * hr * hot; }
	ALBEDO = col;
	ALPHA = a;
	ROUGHNESS = ro;
	SPECULAR = 0.6;
	RIM = 0.35;
	RIM_TINT = 0.6;
}
