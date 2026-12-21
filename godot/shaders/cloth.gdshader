shader_type spatial;
render_mode cull_disabled, diffuse_burley;
// Clothing and armour: the dummy's own skin, grown outwards, cut off at collar, wrist and hip, and slit where it was cut.
uniform int kind = 0; // 0 leather, 1 quilted linen, 2 mail
uniform float grow = 0.006;
uniform float neck = 1.50;
uniform float hem = 0.90;
uniform float arm_end = 1.05;
uniform bool is_arm = false;
uniform int wn = 0;
uniform vec4 wa[10];
uniform vec4 wb[10];
uniform float open[10];
uniform vec3 blood_col : source_color = vec3(0.35, 0.005, 0.01);
uniform float gore = 1.0;
uniform sampler2D c : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D nrm : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;
varying vec3 p;
varying vec3 on;
void vertex() {
	p = VERTEX; on = NORMAL;
	float puff = kind == 1 ? 0.35 * grow * abs(sin(p.y * 90.0)) : 0.0;
	VERTEX += NORMAL * (grow + puff);
}
void fragment() {
	if (p.y > neck + 0.012 * sin(p.x * 30.0) || p.y < (is_arm ? arm_end : hem)) discard;
	float slit = 0.0, stain = 0.0;
	for (int i = 0; i < wn; i++) {
		vec3 q = p - wa[i].xyz;
		float h = wb[i].w * 1.15;
		float t = clamp(dot(q, wb[i].xyz), -h, h);
		float d = length(q - wb[i].xyz * t);
		float w = (wa[i].w * 1.3 + 0.003) * sqrt(max(0.0, 1.0 - (t / h) * (t / h)));
		if (open[i] > 0.5 && d < w) discard;
		slit = max(slit, smoothstep(w + 0.004, w, d) * (open[i] > 0.5 ? 1.0 : 0.6 * step(d, 0.0025)));
		stain = max(stain, smoothstep(0.07, 0.0, d + 0.04 * texture(noise_tex, p.xy * 6.0).r) * open[i]);
	}
	vec3 bl = pow(abs(on), vec3(4.0)); bl /= bl.x + bl.y + bl.z;
	float s = kind == 0 ? 7.0 : 10.0;
	vec3 col = texture(c, p.yz * s).rgb * bl.x + texture(c, p.xz * s).rgb * bl.y + texture(c, p.xy * s).rgb * bl.z;
	NORMAL_MAP = texture(nrm, p.xy * s).rgb;
	float ro = 0.6, me = 0.0;
	if (kind == 0) {
		col *= vec3(0.55, 0.42, 0.34);
		float zip = smoothstep(0.004, 0.002, abs(p.x)) * step(0.3, on.z);
		col = mix(col, vec3(0.75, 0.72, 0.66), zip * step(0.5, fract(p.y * 220.0)));
		me = zip * 0.9; ro = mix(0.48, 0.3, zip);
	} else if (kind == 1) {
		col *= vec3(0.86, 0.78, 0.62) * (0.72 + 0.35 * abs(sin(p.y * 90.0)));
		ro = 0.95;
	} else {
		vec2 u = (abs(on.x) > 0.75 ? p.zy : p.xy) * vec2(110.0, 95.0);
		u.x += 0.5 * mod(floor(u.y), 2.0);
		vec2 f = fract(u) - 0.5;
		float rr = abs(length(f) - 0.36);
		float wire = smoothstep(0.15, 0.07, rr);
		if (wire < 0.05 && slit < 0.1) col = vec3(0.03);
		else col = mix(vec3(0.05), vec3(0.62, 0.64, 0.67), wire);
		me = wire; ro = 0.34;
		NORMAL_MAP = vec3(0.5 + f * 0.7 * wire, 1.0);
	}
	col = mix(col, vec3(0.03, 0.02, 0.02), slit * 0.8);
	col = mix(col, blood_col, stain * gore * 0.85);
	ALBEDO = col; ROUGHNESS = mix(ro, 0.2, stain * gore); METALLIC = me;
	if (!FRONT_FACING) ALBEDO *= 0.35;
}
