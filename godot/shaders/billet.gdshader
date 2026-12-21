shader_type spatial;
// The bar on the anvil before it is a blade: a stack of layers that can be scrubbed clean, fluxed, welded,
// cut, folded over, twisted and pressed. Heat comes from the same colour table as the blade.
uniform vec3 size = vec3(1.6, 0.42, 0.26); // length, width, thickness
uniform vec3 layer_col[6] : source_color;
uniform float layer_cum[6];
uniform int layer_n = 2;
uniform float layers = 8.0;
uniform float gap = 1.0;      // 1 loose stack, 0 solid
uniform float flux = 0.0;
uniform float temp = 20.0;
uniform float heat_c = 0.5;
uniform float fold = 0.0;     // angle the far half has been folded over
uniform float skew = 0.0;
uniform float cut_x = 0.0;    // where the chisel went in (object x)
uniform float cut = 0.0;
uniform float twist = 0.0;    // radians along the whole bar
uniform sampler2D mask : filter_linear, repeat_disable;  // r grime front, g grime back, b pressed dents
uniform sampler2D heat_lut : filter_linear, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D scale_c : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D scale_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rust_c : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D ground_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 op;
varying vec3 on;

void vertex() {
	op = VERTEX; on = NORMAL;
	vec3 p = VERTEX;
	vec3 n = NORMAL;
	vec2 muv = vec2(op.x / size.x + 0.5, op.y / size.y + 0.5);
	float dent = textureLod(mask, muv, 0.0).b;
	if (n.z > 0.3) p.z -= dent * size.z * 0.38;
	if (n.z < -0.3) p.z += dent * size.z * 0.10;
	// a few honest wobbles so it isn't a machined block
	p += n * (textureLod(noise_tex, op.xy * 0.23 + 0.3, 1.0).r - 0.5) * 0.022;
	if (cut > 0.0) { float d = abs(p.x - cut_x); p.z -= smoothstep(0.05 * (0.4 + cut), 0.0, d) * step(0.0, op.z) * cut * size.z * 0.85; }
	if (abs(twist) > 0.001) {
		float a = twist * (op.x / size.x);
		float c = cos(a), s = sin(a);
		p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
		n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z);
	}
	if (fold > 0.0 && op.x > cut_x) {
		float h = size.z * 0.5;
		vec2 q = vec2(p.x - cut_x, p.z - h);
		float c = cos(fold), s = sin(fold);
		p.x = cut_x + c * q.x - s * q.y; p.z = h + s * q.x + c * q.y;
		n.xz = vec2(c * n.x - s * n.z, s * n.x + c * n.z);
		float k = skew * clamp(fold / PI, 0.0, 1.0);
		vec2 r = vec2(p.x - cut_x, p.y);
		p.x = cut_x + cos(k) * r.x - sin(k) * r.y; p.y = sin(k) * r.x + cos(k) * r.y;
	}
	VERTEX = p; NORMAL = n;
}

vec3 lay(float t) {
	for (int i = 0; i < layer_n; i++) if (t < layer_cum[i] || i == layer_n - 1) return layer_col[i];
	return layer_col[0];
}

void fragment() {
	vec3 an = abs(on);
	bool face = an.z > max(an.x, an.y);
	vec2 muv = vec2(op.x / size.x + 0.5, op.y / size.y + 0.5);
	vec4 m = texture(mask, muv);
	vec2 q = face ? op.xy : an.x > an.y ? op.zy : op.xz;
	float nz = texture(noise_tex, q * 0.55).r;
	float nz2 = texture(noise_tex, q * 1.9).g;
	float zz = clamp(op.z / size.z + 0.5, 0.0, 1.0);
	zz += (nz - 0.5) * 0.025;
	float s = zz * layers / float(layer_n);
	vec3 col = face ? layer_col[on.z > 0.0 ? layer_n - 1 : 0] : lay(fract(s));
	float metal = 1.0;
	float rough = 0.42;
	vec3 N = normalize(NORMAL);
	vec3 tn = texture(ground_n, q * 1.3).xyz * 2.0 - 1.0;
	N = normalize(N + (normalize(VIEW_MATRIX * MODEL_MATRIX * vec4(1, 0, 0, 0)).xyz * tn.x + normalize(VIEW_MATRIX * MODEL_MATRIX * vec4(0, 1, 0, 0)).xyz * tn.y) * 0.35);
	float ln = abs(fract(zz * layers + 0.5) - 0.5) / layers * size.z; // distance to a seam, units
	float seam = face ? 0.0 : smoothstep(0.012 * (0.35 + gap), 0.002, ln);
	float open = seam * gap;
	// grime on the faces, forge scale everywhere once it's been hot
	float dirt = face ? (on.z > 0.0 ? m.r : m.g) : 0.35;
	dirt = smoothstep(0.15, 0.75, dirt + (nz - 0.5) * 0.5);
	vec3 rc = texture(rust_c, q * 0.9).rgb * vec3(0.42, 0.30, 0.22);
	col = mix(col, rc, dirt); rough = mix(rough, 0.95, dirt); metal = mix(metal, 0.0, dirt);
	float hot0 = smoothstep(300.0, 700.0, temp);
	float sc = clamp((1.0 - dirt) * hot0 * (0.7 + nz), 0.0, 1.0) * (1.0 - flux * 0.8);
	col = mix(col, texture(scale_c, q * 0.8).rgb, sc); rough = mix(rough, 0.8, sc); metal = mix(metal, 0.3, sc);
	if (flux > 0.0) {
		float f = smoothstep(0.62 - flux * 0.35, 0.80 - flux * 0.35, nz * 0.7 + nz2 * 0.3 + 0.1);
		col = mix(col, vec3(0.62, 0.50, 0.30), f * 0.55); rough = mix(rough, 0.08, f); metal = mix(metal, 0.1, f);
	}
	col *= 1.0 - 0.95 * open;
	col *= 1.0 - 0.25 * seam * (1.0 - gap);
	float u = clamp(muv.x, 0.0, 1.0);
	float T = 20.0 + (temp - 20.0) * (1.0 - 0.32 * pow(abs(u - heat_c) * 1.6, 2.0));
	T -= (face ? 0.0 : 25.0) + open * 170.0;
	T -= m.b * 60.0 * smoothstep(0.0, 0.4, m.b);
	if (T > 420.0) {
		float flake = smoothstep(0.55, 0.78, texture(noise_tex, q * 0.42).g) * (1.0 - flux);
		T -= flake * 110.0 + (nz2 - 0.5) * 45.0;
		float alt = face ? 0.0 : (fract(s) < layer_cum[0] ? 1.0 : -1.0);
		T += alt * 14.0;
		vec4 g = texture(heat_lut, vec2(clamp(T / 1500.0, 0.0, 1.0), 0.5));
		float k = smoothstep(480.0, 760.0, T);
		EMISSION = g.rgb * g.a * 3.0;
		col = mix(col, vec3(0.03, 0.02, 0.018), k * 0.9); rough = mix(rough, 0.85, k * (1.0 - flux * 0.7)); metal = mix(metal, 0.0, k);
	}
	ALBEDO = col; METALLIC = metal; ROUGHNESS = rough; NORMAL = N;
}
