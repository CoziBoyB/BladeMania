shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;

// One shader for the whole blade: etched layers, hamon, grind lines, forge scale, incandescence, flaws, rust, blood.
uniform vec3 layer_col[6] : source_color;
uniform float layer_rough[6];
uniform float layer_cum[6];
uniform int layer_n = 1;
uniform float layers_vis = 1.0;
uniform int pattern = 0;
uniform float freq = 6.0;
uniform float amp = 0.5;
uniform float seed = 0.0;
uniform float drift = 0.0;
uniform float etch = 0.0;
uniform bool dbl = false;
uniform int core_on = 0; // 1 san-mai, 2 warikomi
uniform vec3 core_col : source_color = vec3(0.7);
uniform float core_rough = 0.2;
uniform bool clay = false;
uniform bool wootz = false;
uniform vec2 size_mm = vec2(200.0, 40.0);
uniform float polish : hint_range(0, 1) = 0.6; // 0 straight off the belt, 1 mirror
uniform vec2 bright = vec2(1.0);  // how much forge scale has been ground off each side
uniform float bevel_bright = 1.0;
uniform float bevel_grit = 0.8;
uniform vec3 oxide : source_color = vec3(0.8);
uniform float oxide_amt = 0.0;
uniform float t_spine = 20.0;
uniform float t_edge = 20.0;
uniform float heat_c = 0.5;
uniform float heat_w = 2.0;
uniform float glow_gain = 1.0;
uniform float rust = 0.0;
uniform float blood = 0.0;
uniform vec3 blood_col : source_color = vec3(0.35, 0.005, 0.01);
uniform float wet = 0.0;
uniform float bend_deg = 0.0;
uniform float bend_at = 0.25;
uniform float len_u = 2.0; // length in units
uniform float morph_on = 0.0;
uniform float morph[17];
uniform float fold_gap = 0.0;
uniform float reveal = 0.0; // sweep of light used by the inspection
uniform sampler2D marks : hint_default_black, filter_linear_mipmap, repeat_disable; // r crack, g pits, b burn, a unused
uniform sampler2D heat_lut : filter_linear, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D ground_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D etch_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D scale_c : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D scale_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rust_c : source_color, filter_linear_mipmap_anisotropic, repeat_enable;

varying vec2 reg;
varying float mk;
varying float worked;

void vertex() {
	reg = UV2;
	float w = 1.0;
	if (morph_on > 0.5) {
		float x = clamp(UV.x, 0.0, 1.0) * 16.0;
		int i = int(floor(x));
		float k = mix(morph[i], morph[min(i + 1, 16)], fract(x));
		w = smoothstep(0.0, 1.0, k);
		// Hammer marks: the surface isn't flat until the blade is ground.
		float dim = sin(UV.x * 61.0 + seed) * sin(UV.y * 9.0 + UV.x * 23.0) * 0.02 * k * (1.3 - k);
		VERTEX = mix(CUSTOM0.xyz, VERTEX, w) + NORMAL * dim;
		NORMAL = normalize(mix(CUSTOM1.xyz, NORMAL, w) + vec3(cos(UV.x * 61.0 + seed) * 0.12, 0.0, 0.0) * k * (1.3 - k));
	}
	worked = w;
	if (abs(bend_deg) > 0.05) {
		float x0 = bend_at * len_u;
		float d = VERTEX.x - x0;
		if (d > 0.0) {
			float L = max(0.05, len_u * (1.0 - bend_at));
			float a = radians(bend_deg);
			float th = a * clamp(d / (L * 0.45), 0.0, 1.0);
			float R = L * 0.45 / a;
			float over = max(0.0, d - L * 0.45);
			float z = VERTEX.z;
			VERTEX.x = x0 + sin(th) * (R - z) + cos(th) * over;
			VERTEX.z = R - cos(th) * (R - z) + sin(th) * over;
			NORMAL = vec3(cos(th) * NORMAL.x - sin(th) * NORMAL.z, NORMAL.y, sin(th) * NORMAL.x + cos(th) * NORMAL.z);
		}
	}
}

float n1(vec2 p) { return texture(noise_tex, p).r; }
float tri(float x) { return abs(fract(x) * 2.0 - 1.0); }
float vn(vec2 p) { return texture(noise_tex, p * 0.031).g; }

float coord(vec2 q) {
	float u = q.x, v = q.y;
	#define NN(k) vn(vec2(u * k + seed, v * k * 0.6 + seed * 1.7))
	float s = v;
	switch (pattern) {
		case 1: s = v + 0.10 * amp * (NN(9.0) - 0.5) * 2.0 + 0.03 * (NN(23.0) - 0.5); break;
		case 2: { float t = 1.0 - tri(u * freq); s = v + 0.12 * amp * t * t + 0.012 * (NN(19.0) - 0.5); break; }
		case 3: case 13: {
			float gx = u * freq * 2.4, gy = v * freq * 0.8;
			vec2 d = vec2(fract(gx), fract(gy + 0.5 * mod(floor(gx), 2.0))) - 0.5;
			s = v + 0.12 * amp * max(0.0, 0.45 - length(d)) * 3.0 + 0.02 * (NN(15.0) - 0.5); break; }
		case 4: { float gx = u * freq * 1.5; vec2 d = vec2(gx - floor(gx) - 0.5, (v - 0.5) * 2.0); s = length(d) * 0.5 + 0.08 * amp * sin(atan(d.y, d.x) * 9.0); break; }
		case 5: s = fract((v - 0.5) * 0.6 + u * freq * 0.5) + 0.25 * amp * abs(sin(PI * (v - 0.5) * 2.0)) * tri(u * freq * 0.5); break;
		case 6: { float b = floor(v * 4.0); float d = mod(b, 2.0) < 0.5 ? 1.0 : -1.0; s = fract(d * (fract(v * 4.0) - 0.5) * 0.6 + u * freq * 0.5) + b * 0.37; break; }
		case 7: s = fract((v < 0.5 ? 1.0 : -1.0) * (v - 0.5) * 0.8 + u * freq * 0.4); break;
		case 8: s = v + 0.3 * amp * tri(u * freq * 1.5 + v * 0.2) + 0.02 * (NN(15.0) - 0.5); break;
		case 9: s = abs(v - 0.5) * 2.0 + 0.5 * amp * tri(u * freq) * (1.0 - abs(v - 0.5)) + 0.02 * (NN(30.0) - 0.5); break;
		case 10: { float cx = floor(u * freq), cy = floor(v * 3.0); s = mod(cx + cy, 2.0) < 0.5 ? fract(u * freq) * 0.3 : fract(v * 3.0) * 0.3 + 0.5; break; }
		case 11: { float cx = fract(u * freq * 1.2) - 0.5, cy = fract(v * 4.0) - 0.5; s = max(abs(cx), abs(cy)) * 0.6 + 0.2 * mod(floor(u * freq * 1.2), 2.0); break; }
		case 12: s = v + 0.18 * amp * tri(u * freq * 2.0) * (v < 0.5 ? 1.0 : -1.0); break;
		case 14: s = NN(14.0) * 0.6 + NN(40.0) * 0.25; break;
		default: s = v + 0.04 * (NN(9.0) - 0.5); break;
	}
	if (drift > 0.0) {
		float st = floor(u * 5.0 + vn(vec2(seed, 3.1)) * 3.0);
		s += drift * (0.06 * sin(u * 7.0 + seed) + 0.05 * (vn(vec2(u * 4.0 + seed, v * 2.0)) - 0.5) + 0.03 * (mod(st, 2.0) < 0.5 ? -1.0 : 1.0));
	}
	return s;
}

vec4 layer_at(float t) { // colour + roughness of the layer at phase t
	for (int i = 0; i < layer_n; i++) if (t < layer_cum[i] || i == layer_n - 1) return vec4(layer_col[i], layer_rough[i]);
	return vec4(layer_col[0], layer_rough[0]);
}

vec3 bump(vec3 n, vec3 pos, float h, float k) {
	vec3 dx = dFdx(pos), dy = dFdy(pos);
	vec3 r1 = cross(dy, n), r2 = cross(n, dx);
	float det = dot(dx, r1);
	vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
	return normalize(abs(det) * n - k * g);
}

void fragment() {
	vec2 uv = clamp(UV, 0.0, 1.0);
	vec2 mm = uv * size_mm;
	float ev = dbl ? abs(uv.y - 0.5) * 2.0 : uv.y;
	bool bevel = reg.x > 0.5 && reg.x < 1.5;
	bool broken = reg.x > 1.5;
	vec3 N = normalize(NORMAL);
	vec4 m = texture(marks, uv);

	// ---- the steel itself
	float phase = 0.0;
	vec4 L = vec4(layer_col[0], layer_rough[0]);
	float relief = 0.0;
	if (layer_n > 1) {
		float s = coord(vec2(uv.x, dbl ? ev : uv.y)) * layers_vis / float(layer_n);
		float fw = clamp(fwidth(s), 0.0005, 0.9);
		L = vec4(0.0);
		for (int k = 0; k < 4; k++) L += 0.25 * layer_at(fract(s + fw * (float(k) - 1.5) * 0.25));
		relief = (1.0 - L.a) * (1.0 - smoothstep(0.1, 0.5, fw));
	}
	vec3 col = L.rgb;
	float rough = L.a;
	if (core_on > 0) {
		float line = core_on == 2 ? 0.55 + 0.03 * sin(uv.x * 30.0) + 0.02 * n1(vec2(uv.x * 2.0, seed)) : 0.62 + 0.05 * sin(uv.x * 22.0) + 0.05 * (n1(vec2(uv.x * 1.7, seed)) - 0.5);
		float c = smoothstep(line - 0.006, line + 0.006, ev);
		col = mix(col, core_col, c); rough = mix(rough, core_rough, c);
		float seam = smoothstep(0.012, 0.0, abs(ev - line));
		col *= 1.0 - 0.35 * seam * (0.3 + etch);
	}
	if (wootz) {
		float s = uv.y * 0.3 + 0.55 * vn(vec2(uv.x * 9.0 + seed, uv.y * 7.0)) + 0.3 * vn(vec2(uv.x * 34.0, uv.y * 21.0 + seed));
		float k = smoothstep(-0.25, 0.45, sin(s * 46.0));
		col *= mix(0.62, 1.22, k); rough += mix(0.1, -0.03, k);
		relief += k * 0.3;
	}
	if (clay) {
		float x = uv.x * size_mm.x * 0.045;
		float line = 0.60 + 0.075 * sin(x * 2.1 + seed) + 0.05 * sin(x * 5.3) + 0.03 * (n1(vec2(x * 0.11, 0.3)) - 0.5) * 2.0;
		float d = ev - line;
		float hard = smoothstep(0.0, 0.05, d);
		float nioi = exp(-pow((d - 0.012) / 0.022, 2.0));
		float nie = step(0.62, texture(noise_tex, mm * 0.23).r) * nioi;
		col = mix(col * 0.82, mix(col, vec3(0.78, 0.8, 0.82), 0.55), hard);
		rough = mix(rough, rough + 0.16, hard);
		col += vec3(0.20, 0.21, 0.22) * nioi + 0.25 * nie;
		// Ashi: fine streaks running from the line to the edge
		col *= 1.0 - 0.10 * hard * step(0.6, texture(noise_tex, vec2(mm.x * 0.05, mm.y * 0.004)).r);
	}

	// ---- how it was finished
	float gl = mix(1.0, 0.12, polish);
	vec3 gn = texture(ground_n, vec2(mm.x, mm.y) * 0.016).xyz * 2.0 - 1.0;
	vec3 tn = gn * gl * (bevel ? 1.2 - bevel_grit : 1.0);
	rough = clamp(rough + (bevel ? mix(0.22, -0.08, bevel_grit) : mix(0.20, -0.06, polish)), 0.05, 0.9);
	float streak = texture(noise_tex, vec2(mm.x * 0.35, mm.y * 0.006)).r;
	rough = clamp(rough + (streak - 0.5) * 0.18 * gl, 0.05, 0.95);
	if (etch > 0.02) {
		vec3 en = texture(etch_n, mm * 0.028).xyz * 2.0 - 1.0;
		tn += en * etch * 0.45 * (1.0 - relief * 0.6);
	}
	if (bevel) { col = mix(col, vec3(0.83, 0.85, 0.87), 0.55 * bevel_bright); rough = min(rough, mix(0.42, 0.10, bevel_grit)); }
	vec3 T = normalize(TANGENT), B = normalize(cross(N, T));
	if (etch > 0.02 && relief > 0.0) N = bump(N, VERTEX, relief, 0.010 * etch * min(1.0, 14.0 * fwidth(uv.x) + 0.3));
	N = normalize(N + (T * tn.x + B * tn.y) * 0.55);
	if (oxide_amt > 0.0) col = mix(col, oxide * (0.75 + 0.5 * n1(mm * 0.01)), oxide_amt * (bevel ? 0.5 : 0.85));
	float metal = 1.0;
	float spec = 0.5;

	// ---- forge scale, ground away side by side
	float br = reg.y < 0.5 ? bright.x : bright.y;
	float nz = texture(noise_tex, mm * 0.011).b * 0.6 + texture(noise_tex, mm * 0.05).g * 0.4;
	float sc = 1.0 - smoothstep(-0.05, 0.10, br * 1.15 - (0.55 * nz + 0.5 * (1.0 - ev)));
	if (bevel) sc *= 1.0 - bevel_bright;
	if (br >= 0.999) sc = 0.0;
	if (sc > 0.001) {
		vec3 s = texture(scale_c, mm * 0.012).rgb;
		vec3 sn = texture(scale_n, mm * 0.012).xyz * 2.0 - 1.0;
		col = mix(col, s * 0.8, sc); rough = mix(rough, 0.72, sc); metal = mix(metal, 0.35, sc);
		N = normalize(N + (T * sn.x + B * sn.y) * 0.8 * sc);
	}
	if (broken) { col = vec3(0.42, 0.43, 0.45) * (0.6 + 0.8 * n1(mm * 0.3 + VERTEX.zz * 3.0)); rough = 0.75; N = normalize(N + (vec3(n1(mm * 0.4), n1(mm * 0.4 + 7.3), n1(mm * 0.4 + 3.1)) - 0.5) * 1.1); sc = 0.0; }

	// ---- flaws
	col = mix(col, vec3(0.012, 0.010, 0.009), m.r); rough = mix(rough, 0.95, m.r); metal = mix(metal, 0.1, m.r);
	if (m.r > 0.01) N = bump(N, VERTEX, -m.r, 0.012);
	col = mix(col, vec3(0.05, 0.03, 0.02), m.g * 0.92); rough = mix(rough, 0.95, m.g); metal = mix(metal, 0.2, m.g);
	if (m.b > 0.02) {
		vec3 q = m.b < 0.3 ? mix(vec3(0.78, 0.64, 0.33), vec3(0.62, 0.36, 0.12), m.b / 0.3) : m.b < 0.6 ? mix(vec3(0.62, 0.36, 0.12), vec3(0.36, 0.12, 0.30), (m.b - 0.3) / 0.3) : mix(vec3(0.36, 0.12, 0.30), vec3(0.10, 0.19, 0.52), (m.b - 0.6) / 0.4);
		col = mix(col, q, smoothstep(0.02, 0.2, m.b) * 0.85);
	}
	if (rust > 0.0) {
		float r = smoothstep(1.0 - rust * 0.95, 1.12 - rust * 0.6, nz * 0.75 + 0.35 * texture(noise_tex, mm * 0.09).r + 0.1 * ev);
		vec3 rc = texture(rust_c, mm * 0.009).rgb;
		col = mix(col, rc * vec3(1.15, 0.85, 0.7), r); rough = mix(rough, 0.92, r); metal = mix(metal, 0.0, r);
		N = normalize(N + (vec3(n1(mm * 0.11), n1(mm * 0.11 + 5.0), 0.5) - 0.5) * r * 0.7);
	}

	// ---- blood runs toward the edge
	if (blood > 0.0) {
		float run = texture(noise_tex, vec2(mm.x * 0.035, mm.y * 0.0035 + seed)).g;
		float sp = texture(noise_tex, mm * 0.05).r;
		float b = smoothstep(1.02 - blood, 1.10 - blood * 0.8, run * 0.55 + 0.35 * ev + 0.22 * sp + 0.12 * uv.x);
		col = mix(col, blood_col, b * 0.94); rough = mix(rough, 0.14, b); metal = mix(metal, 0.0, b); spec = mix(spec, 0.6, b);
		if (b > 0.01 && b < 0.99) N = bump(N, VERTEX, b, 0.006);
	}
	if (wet > 0.0) {
		float d = smoothstep(0.62, 0.72, texture(noise_tex, mm * 0.045).g) * wet;
		rough = mix(rough, 0.06, max(d, 0.4 * wet));
		if (d > 0.0) N = bump(N, VERTEX, d, 0.01);
	}

	// ---- heat
	float prof = clamp(1.0 - pow(abs(uv.x - heat_c) / heat_w, 2.0), 0.0, 1.0);
	float Tl = mix(t_spine, t_edge, pow(ev, 1.6));
	Tl = 20.0 + (Tl - 20.0) * mix(0.45, 1.0, prof);
	if (Tl > 420.0) {
		float flake = sc * smoothstep(0.45, 0.7, texture(noise_tex, mm * 0.03).g);
		Tl -= flake * 130.0;
		vec4 g = texture(heat_lut, vec2(clamp(Tl / 1500.0, 0.0, 1.0), 0.5));
		float on = smoothstep(480.0, 760.0, Tl);
		EMISSION = g.rgb * g.a * glow_gain * (1.0 - 0.8 * m.r);
		col = mix(col, vec3(0.03, 0.02, 0.018), on * 0.9);
		rough = mix(rough, 0.85, on); metal = mix(metal, 0.0, on);
	}
	if (reveal > 0.0) {
		float d = abs(uv.x + (uv.y - 0.5) * 0.12 - (reveal * 1.5 - 0.25));
		EMISSION += col * exp(-d * d * 260.0) * 0.55;
	}
	ALBEDO = clamp(col, 0.0, 1.0);
	METALLIC = metal;
	ROUGHNESS = rough;
	SPECULAR = spec;
	NORMAL = normalize(N);
}
