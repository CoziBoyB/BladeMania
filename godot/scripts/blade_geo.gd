class_name BladeGeo
extends RefCounted
## Builds a blade from its real dimensions: length, width, spine, distal taper, grind,
## edge angle and thickness behind the edge. Blade space: x runs heel → tip, −y is the edge, z is thickness.
## UV = (along the blade, spine → edge). UV2 = (region: 0 body, 1 honed bevel, 2 broken face; side: 0 front, 1 back).
## CUSTOM0/1 hold the same point on the plain bar the blade is forged from, so hammering can morph one into the other.

const MM := 0.01

class Profile extends RefCounted:
	var W: float
	var L: float
	var dbl := false
	var fuller := false
	var kind := 0 # 0 knife, 1 double edged, 2 spear
	var tip := 0.4
	var a := 0.6
	var b := 0.5
	var drop := 0 # 0 convex, 1 concave, 2 straight
	var belly := 1.7
	var widen := 0.0
	var sori := 0.0
	var recurve := 0.0
	var broken_back := false
	var point := 0.9
	var taper := 0.7
	var sharp := 1.1
	var swell := 0.0
	var ricasso := 0.0
	var ridge := false # shinogi-zukuri: a ridge line, thickest there
	var swedge := 0.0
	var notch := 0.0

	func half(u: float) -> float:
		if kind == 2: return 0.5 * W * pow(1.0 - clampf(u, 0, 1), 1.1) * (0.3 + 2.2 * u) / 0.67
		var w := 0.5 * W * (1.0 - (1.0 - taper) * u + swell * sin(PI * clampf(u / point, 0, 1)))
		if u > point: w *= 1.0 - pow((u - point) / (1.0 - point), sharp)
		return maxf(0.0, w)
	func top(u: float) -> float:
		if kind > 0: return half(u)
		var ty := tip * W
		if broken_back: return 0.12 * W * (u / 0.62) if u < 0.62 else 0.12 * W - (0.12 * W + ty) * ((u - 0.62) / 0.38)
		if u < a: return 0.0
		var t := (u - a) / (1.0 - a)
		return -ty * (t * t if drop == 1 else t if drop == 2 else 1.0 - (1.0 - t) * (1.0 - t))
	func bot(u: float) -> float:
		if kind > 0: return -half(u)
		var full := -W * (1.0 + widen * (u - 0.3))
		if recurve != 0.0: full -= recurve * W * sin(PI * clampf(u / 0.85, 0, 1))
		if u < b: return full
		return full + (-full - tip * W) * pow((u - b) / (1.0 - b), belly)
	func bend(u: float) -> float:
		if sori >= 0.0: return sori * W * u * u
		var k := clampf((u - 0.25) / 0.75, 0, 1)
		return sori * W * k * k

static func profile(id: String, W: float) -> Profile:
	var p := Profile.new()
	p.W = W
	var k := func(d: Dictionary) -> void:
		for q in d: p.set(q, d[q])
	match id:
		"gyuto": k.call({tip = 0.22, a = 0.72, b = 0.42, belly = 1.6})
		"chefs": k.call({tip = 0.28, a = 0.66, b = 0.38, belly = 1.5})
		"santoku": k.call({tip = 0.96, a = 0.6, b = 0.86, belly = 1.4})
		"nakiri": k.call({tip = 0.45, a = 0.95, b = 0.95, belly = 1.0})
		"cleaver": k.call({tip = 0.06, a = 0.985, b = 0.9, drop = 2, belly = 3.5})
		"deba": k.call({tip = 0.25, a = 0.6, b = 0.5, belly = 1.4})
		"yanagiba": k.call({tip = 0.18, a = 0.82, b = 0.7, belly = 1.4})
		"edc": k.call({tip = 0.38, a = 0.55, b = 0.52, belly = 1.6, ricasso = 0.1})
		"hunter": k.call({tip = 0.42, a = 0.52, b = 0.42, belly = 1.6, ricasso = 0.1})
		"skinner": k.call({tip = 0.22, a = 0.62, b = 0.28, belly = 1.4, ricasso = 0.08})
		"bushcraft": k.call({tip = 0.5, a = 0.65, b = 0.62, belly = 1.6, ricasso = 0.05})
		"machete": k.call({tip = 0.35, a = 0.82, b = 0.74, belly = 1.3, widen = 0.35, ricasso = 0.05})
		"kukri": k.call({tip = 0.5, a = 0.78, b = 0.8, belly = 1.6, sori = -1.4, recurve = 0.12, widen = 0.35, ricasso = 0.07, notch = 1.0})
		"tanto": k.call({tip = 0.32, a = 0.84, b = 0.86, drop = 2, belly = 1.0})
		"bowie": k.call({tip = 0.5, a = 0.6, b = 0.62, drop = 1, belly = 1.8, ricasso = 0.08, swedge = 1.0})
		"seax": k.call({tip = 0.92, a = 0.62, b = 0.92, broken_back = true, belly = 1.0})
		"falchion": k.call({tip = 0.3, a = 0.78, b = 0.72, belly = 1.3, widen = 0.3, drop = 1})
		"katana", "wakizashi": k.call({tip = 0.55, a = 0.94, b = 0.93, belly = 1.3, sori = 2.3, widen = -0.25, ridge = true})
		"naginata": k.call({tip = 0.35, a = 0.8, b = 0.72, belly = 1.6, sori = 2.9, widen = 0.2, ridge = true})
		"sabre": k.call({tip = 0.45, a = 0.88, b = 0.88, belly = 1.3, sori = 5.0, widen = -0.2, ricasso = 0.03, fuller = true})
		"shamshir": k.call({tip = 0.5, a = 0.9, b = 0.86, belly = 1.3, sori = 11.0, widen = -0.2, ricasso = 0.03})
		"dao": k.call({tip = 0.45, a = 0.86, b = 0.8, belly = 1.4, sori = 3.0, widen = 0.3})
		"dagger": k.call({kind = 1, point = 0.55, taper = 0.55, sharp = 1.0, dbl = true, ricasso = 0.05})
		"spear": k.call({kind = 2, dbl = true})
		"gladius": k.call({kind = 1, point = 0.86, swell = 0.06, taper = 0.9, sharp = 1.0, dbl = true})
		"rapier": k.call({kind = 1, point = 0.95, taper = 0.6, sharp = 1.0, dbl = true, ricasso = 0.05})
		"jian": k.call({kind = 1, point = 0.94, taper = 0.75, sharp = 1.4, dbl = true})
		"viking": k.call({kind = 1, point = 0.94, taper = 0.82, sharp = 1.6, dbl = true, fuller = true})
		"arming", "longsword", "claymore": k.call({kind = 1, point = 0.9, taper = 0.62, sharp = 1.2, dbl = true, fuller = true})
		_: pass
	return p

static func _grind_t(grind: String, x: float, S: float, te: float) -> float:
	x = clampf(x, 0, 1)
	match grind:
		"hollow": return te + (S - te) * pow(1.0 - x, 2.2)
		"convex": return te + (S - te) * (1.0 - x * x)
	return te + (S - te) * (1.0 - x)

static func _grind_start(grind: String, dbl: bool) -> float:
	if dbl: return 0.0
	return {"full-flat": 0.03, "hollow": 0.38, "scandi": 0.74, "sabre": 0.5, "chisel": 0.35, "convex": 0.12}.get(grind, 0.35)

## Everything build() works out about the shape, kept so other code can ask where a point on the blade is.
class Shape extends RefCounted:
	var p: Profile
	var L: float
	var W: float
	var S0: float
	var te: float
	var g0: float
	var grind: String
	var single: bool
	var bm := [0.0, 0.0]
	var warp := 0.0
	var chips: Array = []
	var axe: Dictionary = {}
	var is_axe := false
	var eye: Dictionary = {}
	var heel_top := 0.0
	var heel_bot := 0.0
	var heel_thick := 0.0

	func S(u: float) -> float: return S0 * (1.0 - 0.62 * pow(u, 1.6)) + 0.15
	func chip_at(u: float, len_mm: float) -> float:
		var s := 0.0
		for c in chips:
			var q: float = (u - c.u) * len_mm / maxf(1.2, c.d * 1.4)
			if absf(q) < 3.0: s += c.d * exp(-q * q)
		return s
	func top(u: float) -> float: return p.top(u) + p.bend(u) + warp * 2.5 * u * u
	func bot(u: float) -> float:
		var y := p.bot(u) + p.bend(u) + warp * 2.5 * u * u
		if not p.dbl: y += chip_at(u, L)
		if p.notch > 0.0:
			var q := (u - 0.055) * L / 3.2
			y += 4.5 * exp(-q * q * q * q)
		return y
	func thick(u: float, v: float, b: float, w: float, s: float) -> float:
		var t: float
		if p.dbl:
			var x := absf(v - 0.5) * 2.0
			var xb := maxf(0.5, 1.0 - 2.0 * b / w)
			if x >= xb: t = te * (1.0 - (x - xb) / (1.0 - xb)) + 0.02
			else:
				t = BladeGeo._grind_t("hollow" if grind == "hollow" else "flat", x / xb, s, te)
				if p.fuller and u < 0.72: t -= 0.42 * s * maxf(0.0, 1.0 - (x / 0.24) * (x / 0.24)) * smoothstep(0.0, 1.0, (0.72 - u) / 0.1)
		else:
			var vb := maxf(0.5, 1.0 - b / w)
			if v >= vb: t = te * (1.0 - (v - vb) / (1.0 - vb)) + 0.02
			elif v <= g0:
				t = s * (lerpf(0.74, 1.0, v / g0) if p.ridge else 1.0)
				if p.fuller and u < 0.78: t -= 0.4 * s * maxf(0.0, 1.0 - pow((v - g0 * 0.55) / (g0 * 0.4), 2.0)) * smoothstep(0.0, 1.0, (0.78 - u) / 0.08)
			else: t = BladeGeo._grind_t(grind, (v - g0) / (vb - g0), s, te)
			if p.swedge > 0.0 and u > 0.6: t *= lerpf(1.0, lerpf(0.35, 1.0, clampf(v / 0.16, 0, 1)), smoothstep(0.58, 0.66, u))
		if p.ricasso > 0.0 and u < p.ricasso + 0.03:
			t = lerpf(s * (0.94 if p.dbl else 1.0), t, smoothstep(p.ricasso, p.ricasso + 0.03, u))
		return t
	## A point on the skin in scene units. side 0 = front (+z).
	func at(u: float, v: float, side := 0) -> Vector3:
		if is_axe: return axe_at(u, v, side)
		var t := top(u)
		var w := t - bot(u)
		var s := S(u)
		var k := thick(u, v, bm[side], maxf(1e-3, w), s)
		var z: float
		if single: z = s * 0.5 if side == 0 else s * 0.5 - k
		else: z = k * 0.5 if side == 0 else -k * 0.5
		return Vector3(u * L, t - w * v, z + warp * 4.0 * u * u) * MM
	func axe_at(u: float, v: float, side: int) -> Vector3:
		var A := axe
		var ev: float = A.eyeV
		var r1 := 0.0 if v <= ev else pow((v - ev) / (1.0 - ev), A.toePow)
		var r2 := 0.0 if v <= ev else pow((v - ev) / (1.0 - ev), A.beardPow)
		var neck: float = 0.0 if v <= ev else A.waist * A.halfH * sin(PI * clampf((v - ev) / (0.75 * (1.0 - ev)), 0, 1))
		var xt: float = A.xc + A.halfH - neck + A.topShare * A.F * r1
		var xb: float = A.xc - A.halfH + neck - (1.0 - A.topShare) * A.F * r2
		var x := lerpf(xb, xt, u)
		var y: float = -v * A.D + A.bow * A.D * pow(v, 6.0) * (2.0 * u - 1.0) * (2.0 * u - 1.0)
		y += chip_at(u, A.E) * smoothstep(0.85, 1.0, v)
		var vb: float = maxf(0.6, 1.0 - bm[side] / A.D)
		var t: float
		if v >= vb: t = te * (1.0 - (v - vb) / (1.0 - vb)) + 0.03
		elif v <= ev: t = S0 * (1.0 - 0.10 * pow(absf(v / ev - 0.55) * 1.6, 2.0))
		else:
			var q := (v - ev) / (vb - ev)
			t = te + (S0 * (1.0 - 0.32 * smoothstep(0.0, 0.18, q)) - te) * (1.0 - q * q)
		return Vector3(x, y, (t * 0.5 if side == 0 else -t * 0.5) + warp * 3.0 * u * u) * MM

## inp: type (Dictionary from Eng), geometry values in mm, chips [{u,d}], warp, skew, range Vector2, morph bool.
static func shape(inp: Dictionary) -> Shape:
	var s := Shape.new()
	var ty: Dictionary = inp.type
	s.L = inp.get("lengthMm", ty.lengthMm)
	s.W = inp.get("widthMm", ty.widthMm)
	s.grind = inp.get("grind", ty.grind)
	s.te = maxf(0.12, inp.get("behindEdgeMm", ty.behindEdgeMm))
	s.chips = inp.get("chips", [])
	s.warp = maxf(0.0, inp.get("warp", 0.0))
	var skew := clampf(inp.get("skew", 0.0), 0, 1)
	var ang: float = maxf(8.0, inp.get("edgeAngle", ty.edgeAngle))
	if ty.cls == "axe":
		s.is_axe = true
		var A := _axe(ty.id)
		s.S0 = maxf(8.0, inp.get("spineMm", ty.spineMm))
		s.te = maxf(0.4, s.te)
		A.D = s.L / 2.0 if A.dbl else s.L
		A.E = s.W
		A.halfH = A.h0 * A.E / 2.0
		A.F = A.E - 2.0 * A.halfH
		A.xc = A.halfH + (1.0 - A.topShare) * A.F
		s.axe = A
		var bb := minf(A.D * 0.14, 2.5 * (s.te / 2.0) / tan(deg_to_rad(ang / 2.0)))
		s.bm = [bb * (1.0 + 1.1 * skew), bb * maxf(0.3, 1.0 - 0.6 * skew)]
		s.p = Profile.new()
		s.p.dbl = false
		var ed: float = A.eyeV * A.D
		s.eye = {x = A.xc * MM, y = (0.0 if A.dbl else -ed * 0.55) * MM, ry = (ed * 0.8 if A.dbl else ed * 0.34) * MM, rz = s.S0 * 0.36 * MM, top = (A.xc + A.halfH) * MM, bot = (A.xc - A.halfH) * MM}
		s.heel_bot = -A.D * MM; s.heel_top = (A.D if A.dbl else 0.0) * MM; s.heel_thick = s.S0 * MM
		return s
	s.p = profile(ty.id, s.W)
	s.p.L = s.L
	s.S0 = maxf(0.8, inp.get("spineMm", ty.spineMm))
	s.single = bool(ty.get("singleBevel", false)) or s.grind == "chisel"
	s.g0 = _grind_start(s.grind, s.p.dbl)
	if s.p.ridge: s.g0 = 0.42
	var bb := minf(s.W * 0.12, 2.5 * (s.te / 2.0) / tan(deg_to_rad(ang / 2.0)))
	s.bm = [minf(s.W * 0.22, bb * (1.0 + 1.1 * skew)), minf(s.W * 0.22, bb * maxf(0.3, 1.0 - 0.6 * skew))]
	s.heel_top = s.top(0.0) * MM
	s.heel_bot = s.bot(0.0) * MM
	s.heel_thick = s.S(0.0) * MM
	return s

static func _axe(id: String) -> Dictionary:
	match id:
		"bearded-axe": return {eyeV = 0.26, h0 = 0.36, topShare = 0.1, beardPow = 2.8, toePow = 1.4, bow = 0.04, waist = 0.22, dbl = false}
		"felling-axe": return {eyeV = 0.27, h0 = 0.52, topShare = 0.5, beardPow = 1.35, toePow = 1.35, bow = 0.1, waist = 0.06, dbl = false}
		"tomahawk": return {eyeV = 0.2, h0 = 0.55, topShare = 0.5, beardPow = 2.6, toePow = 2.6, bow = 0.12, waist = 0.3, dbl = false}
		"double-bit": return {eyeV = 0.14, h0 = 0.5, topShare = 0.5, beardPow = 1.4, toePow = 1.4, bow = 0.1, waist = 0.08, dbl = true}
		"dane-axe": return {eyeV = 0.2, h0 = 0.18, topShare = 0.42, beardPow = 2.3, toePow = 2.1, bow = 0.2, waist = 0.25, dbl = false}
	return {eyeV = 0.3, h0 = 0.56, topShare = 0.36, beardPow = 1.6, toePow = 1.6, bow = 0.08, waist = 0.1, dbl = false}

static func _bar(s: Shape) -> Vector3:
	# The billet this blade is drawn from (length, height, thickness), in scene units.
	if s.is_axe: return Vector3(s.axe.E * 0.62, s.axe.D * 0.62, s.S0 * 1.5) * MM
	return Vector3(s.L * 0.6, maxf(16.0, s.W * 0.72), maxf(8.0, s.S0 * 2.0)) * MM

static func mesh(s: Shape, mat: Material, morph := false, range_ := Vector2(0, 1), jag := 0) -> ArrayMesh:
	var mb := Geo.MB.new()
	mb.use_uv2 = true
	mb.use_c = morph
	var bar := _bar(s)
	var N := 44 if s.is_axe else clampi(roundi(s.L / 4.0), 56, 150)
	var us := PackedFloat32Array()
	for i in N + 1:
		var t := 1.0 - pow(1.0 - float(i) / N, 1.0 if s.is_axe else 1.25)
		us.append(lerpf(range_.x, range_.y, t))
	var add := func(side: int, region: float, nv: int, va: Callable, vb: Callable) -> void:
		var P := PackedVector3Array()
		var T := PackedVector2Array()
		var C := PackedFloat32Array()
		var D := PackedFloat32Array()
		for i in N + 1:
			var u := us[i]
			var a: float = va.call(u)
			var b: float = vb.call(u)
			for j in nv + 1:
				var v := lerpf(a, b, float(j) / nv)
				var q := s.at(u, v, side)
				if jag == 1 and i == N or jag == 2 and i == 0: q.x += _jag(v) * s.W * MM * 0.1
				P.append(q); T.append(Vector2(u, v))
				if morph: _morph_pt(s, bar, u, v, 1.0 if side == 0 else -1.0, C, D)
		mb.grid(P, T, N, nv, side == 0)
		for k in P.size(): mb.uv2.append(Vector2(region, side))
		if morph: mb.c0.append_array(C); mb.c1.append_array(D)
	var c0 := func(_u): return 0.0
	var c1 := func(_u): return 1.0
	for side in 2:
		var bw: float = s.bm[side]
		if s.is_axe:
			var vb := maxf(0.6, 1.0 - bw / s.axe.D)
			add.call(side, 0.0, 22, c0, func(_u): return vb)
			add.call(side, 1.0, 3, func(_u): return vb, c1)
		elif s.p.dbl:
			var xb := func(u): return maxf(0.5, 1.0 - 2.0 * bw / maxf(1e-3, s.top(u) - s.bot(u)))
			var va := func(u): return 0.5 - xb.call(u) * 0.5
			var vb := func(u): return 0.5 + xb.call(u) * 0.5
			var mid := func(_u): return 0.5
			add.call(side, 0.0, 10, va, mid)
			add.call(side, 0.0, 10, mid, vb)
			add.call(side, 1.0, 2, c0, va)
			add.call(side, 1.0, 2, vb, c1)
		else:
			var vb := func(u): return maxf(0.5, 1.0 - bw / maxf(1e-3, s.top(u) - s.bot(u)))
			var g := func(_u): return s.g0
			if s.g0 > 0.01 and not (s.single and side == 1): add.call(side, 0.0, 6, c0, g)
			if s.single and side == 1: add.call(side, 0.0, 8, c0, vb)
			else: add.call(side, 0.0, 10, g, vb)
			add.call(side, 1.0, 3, vb, c1)
	# Strips that close the shell: spine, edge (matters at the ricasso), and the two ends.
	var strip := func(line: PackedVector2Array, bulge: float, region: float, flip: bool, jg: bool) -> void:
		var P := PackedVector3Array()
		var T := PackedVector2Array()
		var C := PackedFloat32Array()
		var D := PackedFloat32Array()
		for q in line:
			var a := s.at(q.x, q.y, 0)
			var b := s.at(q.x, q.y, 1)
			if jg: a.x += _jag(q.y) * s.W * MM * 0.1; b.x = a.x
			for j in 5:
				var f := j / 4.0
				var pt := a.lerp(b, f)
				pt.y += sin(PI * f) * absf(a.z - b.z) * bulge
				P.append(pt); T.append(Vector2(q.x, q.y + 0.02 * f))
				if morph: _morph_pt(s, bar, q.x, q.y, 1.0 - 2.0 * f, C, D)
		mb.grid(P, T, line.size() - 1, 4, flip)
		for k in P.size(): mb.uv2.append(Vector2(region, 0))
		if morph: mb.c0.append_array(C); mb.c1.append_array(D)
	var spine := PackedVector2Array()
	var edge := PackedVector2Array()
	for u in us: spine.append(Vector2(u, 0)); edge.append(Vector2(u, 1))
	strip.call(spine, 0.12, 0.0, false, false)
	strip.call(edge, 0.0, 1.0, true, false)
	var h0 := PackedVector2Array()
	var h1 := PackedVector2Array()
	for j in 25: h0.append(Vector2(us[0], j / 24.0)); h1.append(Vector2(us[N], j / 24.0))
	strip.call(h0, 0.0, 2.0 if jag == 2 else 0.0, true, jag == 2)
	strip.call(h1, 0.0, 2.0 if jag == 1 else 0.0, false, jag == 1)
	if s.is_axe and s.axe.dbl:
		var n0 := mb.v.size()
		for i in n0:
			mb.v.append(mb.v[i] * Vector3(1, -1, 1)); mb.n.append(mb.n[i] * Vector3(1, -1, 1)); mb.uv.append(mb.uv[i]); mb.uv2.append(mb.uv2[i])
			mb.t.append_array([mb.t[i * 4], -mb.t[i * 4 + 1], mb.t[i * 4 + 2], -mb.t[i * 4 + 3]])
			if morph:
				mb.c0.append_array([mb.c0[i * 3], -mb.c0[i * 3 + 1], mb.c0[i * 3 + 2]]); mb.c1.append_array([mb.c1[i * 3], -mb.c1[i * 3 + 1], mb.c1[i * 3 + 2]])
		var m := mb.idx.size()
		for i in range(0, m, 3): mb.idx.append_array([mb.idx[i] + n0, mb.idx[i + 2] + n0, mb.idx[i + 1] + n0])
	return mb.commit(ArrayMesh.new(), mat)

static func _jag(v: float) -> float:
	return sin(v * 17.0) * 0.5 + sin(v * 41.0 + 1.0) * 0.3 + sin(v * 97.0) * 0.2

static func _morph_pt(s: Shape, bar: Vector3, u: float, v: float, side: float, C: PackedFloat32Array, D: PackedFloat32Array) -> void:
	var mid := (s.top(0.0) + s.bot(0.0)) * 0.5 * MM if not s.is_axe else -bar.y * 0.55
	var y := (0.5 - v) * 2.0
	var r := 1.0 - 0.10 * pow(absf(y), 8.0)
	C.append_array([u * bar.x, mid + y * bar.y * 0.5, side * bar.z * 0.5 * r])
	var n := Vector3(0, signf(y) * pow(absf(y), 14.0), side * (1.0 - 0.9 * pow(absf(y), 14.0)))
	n = n.normalized() if n.length_squared() > 1e-6 else Vector3(0, signf(y), 0)
	D.append_array([n.x, n.y, n.z])
