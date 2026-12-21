class_name Hilts
extends RefCounted
## Handles, guards and pommels as real geometry. The blade's heel is at x = 0 and the hilt runs toward −x.

const MM := 0.01

const STYLE := {
	gyuto = "wa", santoku = "wa", nakiri = "wa", deba = "wa", yanagiba = "wa", chefs = "western", cleaver = "western",
	edc = "scales", hunter = "scales", skinner = "scales", bushcraft = "scales", machete = "scales", kukri = "kukri",
	tanto = "tanto", bowie = "bowie", seax = "seax", dagger = "dagger",
	katana = "katana", wakizashi = "katana", gladius = "gladius", viking = "viking", arming = "cruciform", longsword = "cruciform", claymore = "claymore", falchion = "cruciform",
	sabre = "sabre", shamshir = "shamshir", rapier = "rapier", jian = "jian", dao = "dao",
	spear = "pole", naginata = "pole",
}

static func style_of(type: Dictionary) -> String:
	return "haft" if type.cls == "axe" else STYLE.get(type.id, "scales")

static func build(s: BladeGeo.Shape, type: Dictionary, handle: String, style := "", metal := "", bare := false) -> Node3D:
	var n := Node3D.new()
	if style == "": style = style_of(type)
	if s.is_axe:
		if not bare: _haft(n, s, type, handle)
		return n
	var cy := (s.heel_top + s.heel_bot) * 0.5
	if bare:
		_tang(n, s, type, style, cy)
		return n
	var c := {n = n, s = s, cy = cy, h = handle, id = type.id, hw = (s.heel_top - s.heel_bot) * 0.5, th = s.heel_thick}
	match style:
		"wa": _wa(c)
		"western", "scales": _scales(c, style == "western")
		"kukri": _kukri(c, metal if metal else "brass")
		"bowie": _bowie(c, metal if metal else "brass")
		"seax": _seax(c)
		"dagger": _dagger(c, metal if metal else "steel")
		"katana": _katana(c, metal if metal else "iron", 0.0)
		"tanto": _katana(c, metal if metal else "iron", 1.0)
		"viking": _viking(c, metal if metal else "iron")
		"cruciform", "claymore": _cruciform(c, metal if metal else "steel", style == "claymore")
		"gladius": _gladius(c)
		"sabre": _sabre(c, metal if metal else "brass")
		"shamshir": _shamshir(c, metal if metal else "steel")
		"rapier": _rapier(c, metal if metal else "steel")
		"jian": _jian(c, metal if metal else "bronze")
		"dao": _dao(c, metal if metal else "brass")
		"tut": _tut(c)
		"vorpal": _vorpal(c)
		"pole": _pole(c, type)
		_: _scales(c, false)
	return n

# ---------------------------------------------------------------- shared parts

static func _put(c: Dictionary, m: Mesh, pos := Vector3.ZERO, rot := Vector3.ZERO) -> MeshInstance3D:
	var k := Geo.node(m, null, pos, rot)
	c.n.add_child(k)
	return k

## A wrapped or carved grip. r(t) returns (half height, half thickness) in units, t 0 at the guard. droop bends it down toward the butt.
static func _grip(c: Dictionary, x0: float, length: float, r: Callable, pw := 2.3, droop := 0.0, hid := "") -> void:
	var h: String = hid if hid else c.h
	var mat := Mats.handle(h)
	var cy: float = c.cy
	var e := 2.0 / pw
	var oval := func(t: float, a: float, grow: float) -> Vector3:
		var q: Vector2 = r.call(t)
		var y := signf(sin(a)) * pow(absf(sin(a)), e) * (q.x + grow)
		var z := signf(cos(a)) * pow(absf(cos(a)), e) * (q.y + grow)
		return Vector3(-x0 - length * t, cy + y - droop * t * t, z)
	var lm := length / MM
	match h:
		"tsuka":
			c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return oval.call(t, a, 0.0), 14, 28, Mats.rayskin())))
			_ito(c, x0, length, oval, mat)
		"cord", "silk-cord":
			var pitch := 3.6 if h == "cord" else 2.6
			var turns := lm / pitch
			c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return oval.call(t, a, 0.013 * absf(sin(PI * (t * turns + a / TAU)))), int(turns * 7), 22, mat, true, true, Vector2(1, 1))))
		"gold-wire":
			var turns := lm / 2.2
			var m := Mats.metal("gold")
			c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
				var k := t * turns + a / TAU
				return oval.call(t, a, 0.010 * absf(sin(PI * k)) * (0.75 + 0.25 * sin(k * TAU * 9.0 + a * 3.0))), int(turns * 6), 24, m)))
			for q in [0.0, 0.5, 1.0]: _ring(c, oval, q, 0.02, "gold")
		"leather":
			if c.get("wrap", false): _leather_wrap(c, oval, lm, mat)
			else:
				var turns := roundf(lm / 5.2)
				c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
					var f := fposmod(t * turns, 1.0)
					return oval.call(t, a, -0.010 * smoothstep(0.80, 0.93, f) * (1.0 - smoothstep(0.93, 1.0, f)) * 2.0), int(turns * 8), 30, mat)))
				for k in [0.02, 0.06, 0.94, 0.98]: _ring(c, oval, k, 0.003, "brass" if k in [0.02, 0.98] else "copper")
		"red-leather": _leather_wrap(c, oval, lm, mat)
		"stag":
			c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
				var k := 0.5 * sin(a * 7.0 + 3.0 * sin(t * 9.0)) + 0.35 * sin(a * 13.0 + t * 14.0) + 0.3 * sin(t * 31.0 + a * 2.0)
				return oval.call(t, a, 0.012 * k), 40, 40, mat, true, true, Vector2(1, 1))))
		_:
			c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return oval.call(t, a, 0.0), 30, 32, mat)))

static func _ring(c: Dictionary, oval: Callable, t: float, grow: float, metal: String, w := 0.012) -> void:
	c.n.add_child(Geo.node(Geo.tube(func(k: float, a: float):
		var p: Vector3 = oval.call(clampf(t, 0, 1), a, grow * sin(PI * clampf(k, 0.04, 0.96)) + 0.004)
		p.x += (k - 0.5) * w * 2.0
		return p, 8, 28, Mats.metal(metal))))

static func _leather_wrap(c: Dictionary, oval: Callable, lm: float, mat: Material) -> void:
	# Leather over a cord riser: a slow spiral seam and three raised bands.
	var turns := lm / 15.0
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var f := fposmod(t * turns + a / TAU, 1.0)
		var seam := -0.007 * exp(-pow((f - 0.5) * 16.0, 2.0)) + 0.004 * exp(-pow((f - 0.62) * 14.0, 2.0))
		var band := 0.0
		for q in [0.03, 0.5, 0.97]: band += 0.018 * exp(-pow((t - q) * lm / 2.6, 2.0))
		return oval.call(t, a, seam + band), int(maxf(40, lm * 0.9)), 28, mat)))

## Silk braid crossed into diamonds: two families of ribbon that swap which one is on top at each crossing.
static func _ito(c: Dictionary, x0: float, length: float, oval: Callable, mat: Material) -> void:
	var mb := Geo.MB.new()
	var P := 0.205
	var n := int(floor(length / P))
	P = length / n
	for sgn: float in [1.0, -1.0]:
		for k in range(-1, n + 1):
			var pts := PackedVector3Array()
			var tuv := PackedVector2Array()
			const NA := 36
			for i in NA + 1:
				var a := -PI * 0.5 + TAU * i / NA # measured from the front face
				var xc := (k + 0.5) * P + sgn * P * a / TAU
				var near := 0.0
				for q in [0.0, PI]: near = maxf(near, exp(-pow((a - q) / 0.34, 2.0)))
				var over := (k + (0 if a < PI * 0.5 else 1)) % 2 == 0
				if sgn < 0: over = not over
				var hw := 0.050 * (1.0 - 0.34 * near)
				for j in 5:
					var f := j / 4.0 * 2.0 - 1.0
					var x := clampf(xc + f * hw, 0.0, length)
					var g := 0.007 + near * (0.013 if over else 0.004) + 0.004 * (1.0 - f * f)
					var p: Vector3 = oval.call(x / length, a + PI * 0.0, g)
					# the oval's angle 0 is the +z face
					pts.append(p); tuv.append(Vector2(a * 0.16 * sgn, f * 0.045))
			var fl := sgn > 0
			mb.grid(pts, tuv, NA, 4, fl)
	c.n.add_child(Geo.node(mb.commit(ArrayMesh.new(), mat)))
	for side: float in [1.0, -1.0]: # menuki, the small ornament under the braid
		var p: Vector3 = oval.call(0.33 if side > 0 else 0.62, 0.0 if side > 0 else PI, 0.0)
		c.n.add_child(Geo.ball(Vector3(0.09, 0.035, 0.022), Mats.metal("gold"), p, 14))

static func _tang(n: Node3D, s: BladeGeo.Shape, type: Dictionary, style: String, cy: float) -> void:
	var full := style in ["scales", "western"]
	var L := (0.105 if type.lengthMm < 150 else 0.12) * 10.0 if full or type.cls == "kitchen" or type.cls == "field" else (1.9 if type.lengthMm > 600 else 1.1)
	if type.cls == "polearm": L = 2.2
	var hw := (s.heel_top - s.heel_bot) * 0.5
	var th := s.heel_thick * 0.5
	var mat := Mats.pbr("scale", {tri = 1.2, metal = 0.6})
	n.add_child(Geo.node(Geo.tube(func(t: float, a: float) -> Vector3:
		var hy := lerpf(minf(hw * 0.92, 0.17), 0.10, t) if full else lerpf(minf(hw * 0.8, 0.14), 0.05, pow(t, 0.8))
		if not full and t < 0.04: hy = hw * 0.96
		var z := th * lerpf(0.95, 0.6, t)
		return Vector3(-L * t, cy + signf(sin(a)) * pow(absf(sin(a)), 0.25) * hy, signf(cos(a)) * pow(absf(cos(a)), 0.25) * z), 26, 20, mat)))
	var hole := Mats.flat(Color(0.02, 0.02, 0.02), 1.0)
	for x in ([0.25, 0.5, 0.75] if full else [0.35]):
		n.add_child(Geo.cyl(0.028, th * 2.1, hole, Vector3(-L * x, cy, 0), Vector3(PI / 2, 0, 0), -1, 16))

static func _pin(c: Dictionary, x: float, y: float, hz: float, r := 0.028, mat := "brass") -> void:
	c.n.add_child(Geo.cyl(r, hz * 2.0, Mats.metal(mat), Vector3(x, y, 0), Vector3(PI / 2, 0, 0), -1, 24))
	for sg: float in [1.0, -1.0]:
		c.n.add_child(Geo.ball(Vector3(r * 0.98, r * 0.98, 0.006), Mats.metal(mat), Vector3(x, y, sg * hz), 16))

# ---------------------------------------------------------------- knives

## Two scales pinned to a full tang, with palm swell, finger groove, liners and pins.
static func _scales(c: Dictionary, western: bool) -> void:
	if c.h in ["cord", "tsuka", "leather", "silk-cord", "red-leather", "gold-wire", "gold"]:
		_wrapped_knife(c)
		return
	var L: float = {edc = 0.98, hunter = 1.12, skinner = 1.08, bushcraft = 1.15, machete = 1.32, cleaver = 1.3}.get(c.id, 1.22)
	var hb: float = minf(c.hw, 0.15)
	var cy: float = c.s.heel_top - hb * 1.02 if western else c.cy
	var th: float = maxf(c.th * 0.5, 0.012)
	var top := func(t: float) -> float:
		return cy + hb * 0.86 + 0.030 * sin(PI * clampf(t * 1.05, 0, 1)) - 0.035 * smoothstep(0.75, 1.0, t)
	var bot := func(t: float) -> float:
		var y := cy - hb * 0.92
		y -= 0.050 * sin(PI * clampf((t - 0.16) / 0.72, 0, 1)) # palm swell
		y += 0.042 * exp(-pow((t - 0.13) / 0.075, 2.0)) # finger groove
		y -= 0.055 * smoothstep(0.80, 0.97, t) # beak
		return y
	var endk := func(t: float) -> float: # rounds the outline at the butt
		return sqrt(clampf(1.0 - pow(clampf((t - 0.93) / 0.07, 0, 1), 2.4), 0.0, 1.0))
	var yv := func(t: float, v: float) -> float:
		var a: float = top.call(t)
		var b: float = bot.call(t)
		var m := (a + b) * 0.5
		var k: float = endk.call(t)
		return m + (lerpf(a, b, v) - m) * k
	# Steel tang, a hair proud of the scales.
	var steel := Mats.metal("steel")
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var v := 0.5 - 0.5 * signf(sin(a)) * pow(absf(sin(a)), 0.2)
		return Vector3(-L * t, yv.call(t, v), signf(cos(a)) * pow(absf(cos(a)), 0.2) * th), 44, 28, steel)))
	var body := Mats.handle(c.h)
	var depth := 0.075 if c.id != "machete" else 0.085
	var x_a := 0.09 if (western or c.id in ["hunter", "skinner"]) else 0.03
	for side: float in [1.0, -1.0]:
		var sheet := func(t0: float, t1: float, d0: float, mat: Material, z0: float, inset: float, nt: int, soft: float) -> void:
			var p := PackedVector3Array()
			var tuv := PackedVector2Array()
			const NV := 16
			for i in nt + 1:
				var f := float(i) / nt
				var t := lerpf(t0, t1, f)
				var ends := pow(clampf(minf(f / soft, (1.0 - f) / 0.03), 0, 1), 0.5)
				for j in NV + 1:
					var v := j / float(NV)
					var q := absf(v * 2.0 - 1.0)
					var dome := pow(1.0 - pow(q, 3.4), 0.42) if q < 1.0 else 0.0
					var y: float = yv.call(t, lerpf(inset, 1.0 - inset, v))
					if d0 > 0.03 and c.h == "stag": dome *= 1.0 + 0.10 * sin(y * 60.0 + 3.0 * sin(t * 20.0)) + 0.06 * sin(t * 70.0)
					p.append(Vector3(-L * t, y, side * (z0 + d0 * dome * ends)))
					tuv.append(Vector2(L * t, (y - cy)))
			mb_add(c, p, tuv, nt, NV, side > 0, mat)
		if x_a > 0.05: sheet.call(0.0, x_a, depth * 0.95, Mats.metal("steel" if western else "brass"), th, 0.0, 8, 0.05) # bolster
		var liner := Mats.flat(Color(0.55, 0.06, 0.04) if c.h in ["micarta", "ebony", "maple", "stag"] else Color(0.04, 0.04, 0.045), 0.5)
		sheet.call(x_a, 0.995, 0.012, liner, th, 0.002, 40, 0.005)
		sheet.call(x_a, 0.99, depth, body, th + 0.009, 0.012, 44, 0.04)
	var pin := "brass" if not western else "steel"
	for t in ([0.24, 0.5, 0.76] if L > 1.0 else [0.28, 0.72]):
		_pin(c, -L * t, (top.call(t) + bot.call(t)) * 0.5, th + depth * 0.985 + 0.006, 0.030, pin)
	if not western: # lanyard tube
		var y: float = (top.call(0.91) + bot.call(0.91)) * 0.5
		c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
			var k := [0.030, 0.036, 0.036, 0.030, 0.018, 0.018, 0.030][roundi(t * 6)] as float
			var z := [-1.0, -1.0, 1.0, 1.0, 1.0, -1.0, -1.0][roundi(t * 6)] as float
			return Vector3(-L * 0.91 + cos(a) * k, y + sin(a) * k, z * (th + depth * 0.80)), 6, 20, Mats.metal(pin), false, false)))
		c.n.add_child(Geo.cyl(0.018, (th + depth * 0.8) * 2.0 + 0.004, Mats.flat(Color(0.01, 0.01, 0.01), 1.0), Vector3(-L * 0.91, y, 0), Vector3(PI / 2, 0, 0), -1, 16))

static func mb_add(c: Dictionary, p: PackedVector3Array, tuv: PackedVector2Array, nu: int, nv: int, flip: bool, mat: Material) -> void:
	var mb := Geo.MB.new()
	mb.grid(p, tuv, nu, nv, not flip)
	c.n.add_child(Geo.node(mb.commit(ArrayMesh.new(), mat)))

static func _wrapped_knife(c: Dictionary) -> void:
	var L: float = 1.18 if c.id != "machete" else 1.32
	var steel := Mats.metal("steel")
	c.n.add_child(Geo.node(Geo.rbox(Vector3(0.05, c.hw * 2.0 + 0.10, 0.18), 0.022, steel), null, Vector3(-0.025, c.cy, 0)))
	var o := c.duplicate()
	if o.h == "leather": o.wrap = false
	_grip(o, 0.05, L, func(t: float): return Vector2(0.132 + 0.022 * sin(PI * t) - 0.012 * smoothstep(0.8, 1.0, t), 0.098 + 0.014 * sin(PI * t)))
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-L - 0.05, 0.10), Vector2(-L - 0.055, 0.135), Vector2(-L - 0.085, 0.15), Vector2(-L - 0.13, 0.145), Vector2(-L - 0.16, 0.11), Vector2(-L - 0.17, 0.02)], 32, steel, Vector2(1.0, 0.78)), null, Vector3(0, c.cy, 0)))

## Japanese octagonal handle with a horn ferrule.
static func _wa(c: Dictionary) -> void:
	var L := 1.30 if c.s.L > 200 else 1.18
	var cy: float = c.s.heel_top - minf(c.hw, 0.13)
	var oct := func(a: float, r: Vector2) -> Vector2:
		var k := PI / 4.0
		var m := fposmod(a, k) - k * 0.5
		var q := cos(k * 0.5) / cos(m)
		return Vector2(sin(a) * r.x, cos(a) * r.y) * q * 1.04
	var body := Mats.handle(c.h if not c.h in ["tsuka", "gold"] else "maple")
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var r: Vector2 = oct.call(a + PI / 8.0, Vector2(lerpf(0.122, 0.138, t), lerpf(0.098, 0.112, t)) * (1.0 if t < 0.985 else 0.94))
		return Vector3(-0.30 - (L - 0.12) * t, cy + r.x, r.y), 20, 48, body)))
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var r: Vector2 = oct.call(a + PI / 8.0, Vector2(0.121, 0.097) * (0.93 if t < 0.05 else 1.0))
		return Vector3(-0.12 - 0.18 * t, cy + r.x, r.y), 12, 48, Mats.pbr("ebony", {uv = 1.3, coat = 0.8}))))
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var r: Vector2 = oct.call(a + PI / 8.0, Vector2(0.1235, 0.0995))
		return Vector3(-0.292 - 0.016 * t, cy + r.x, r.y), 2, 48, Mats.metal("silver"))))
	# Neck between the blade and the ferrule
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(0.02 - 0.20 * t, lerpf(c.cy, cy, smoothstep(0, 1, t)) + signf(sin(a)) * pow(absf(sin(a)), 0.3) * lerpf(c.hw * 0.97, 0.075, smoothstep(0.0, 0.75, t)), signf(cos(a)) * pow(absf(cos(a)), 0.3) * c.th * 0.5), 16, 24, Mats.metal("steel"))))

static func _bowie(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	# S-guard with ball ends
	c.n.add_child(Geo.node(Geo.wire(func(t: float):
		var y := (t - 0.5) * 2.0
		return Vector3(-0.03 + 0.10 * y * absf(y), c.cy + y * (c.hw + 0.17), 0), func(t: float): return 0.032 + 0.030 * (1.0 - pow(absf(t * 2.0 - 1.0), 0.6)), 30, 16, m, 1.7)))
	for sg: float in [1.0, -1.0]: c.n.add_child(Geo.ball(Vector3.ONE * 0.052, m, Vector3(-0.03 + 0.10 * sg, c.cy + sg * (c.hw + 0.18), 0), 18))
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-0.05, 0.10), Vector2(-0.055, 0.135), Vector2(-0.10, 0.138), Vector2(-0.12, 0.128), Vector2(-0.13, 0.05)], 32, m, Vector2(1.0, 0.78)), null, Vector3(0, c.cy, 0)))
	# Coffin-shaped grip
	_grip(c, 0.12, 1.12, func(t: float): return Vector2(0.112 + 0.050 * smoothstep(0.0, 0.78, t) - 0.060 * smoothstep(0.78, 1.0, t), 0.092 + 0.018 * t - 0.02 * smoothstep(0.85, 1.0, t)), 3.4)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-1.235, 0.06), Vector2(-1.24, 0.108), Vector2(-1.27, 0.112), Vector2(-1.285, 0.09), Vector2(-1.29, 0.0)], 32, m, Vector2(1.0, 0.86)), null, Vector3(0, c.cy, 0)))
	for t in [0.3, 0.62]: _pin(c, -0.12 - 1.12 * t, c.cy, 0.092 + 0.018 * t + 0.002, 0.034, metal)

static func _seax(c: Dictionary) -> void:
	var b := Mats.metal("bronze")
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(0.0, 0.06), Vector2(0.0, 0.15), Vector2(-0.05, 0.155), Vector2(-0.05, 0.10)], 32, b, Vector2(1.0, 0.72)), null, Vector3(0, c.cy, 0)))
	_grip(c, 0.05, 1.45, func(t: float): return Vector2(0.142 - 0.018 * sin(PI * t) + 0.012 * t, 0.100 - 0.008 * sin(PI * t)), 2.6)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-1.50, 0.10), Vector2(-1.50, 0.158), Vector2(-1.55, 0.160), Vector2(-1.58, 0.13), Vector2(-1.59, 0.02)], 32, b, Vector2(1.0, 0.72)), null, Vector3(0, c.cy, 0)))

static func _dagger(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	c.n.add_child(Geo.node(Geo.wire(func(t: float):
		var y := (t - 0.5) * 2.0
		return Vector3(-0.045 + 0.07 * y * y, c.cy + y * 0.46, 0), func(t: float): return 0.036 + 0.022 * pow(absf(t * 2.0 - 1.0), 3.0), 28, 12, m)))
	c.n.add_child(Geo.node(Geo.rbox(Vector3(0.10, 0.24, 0.16), 0.035, m), null, Vector3(-0.045, c.cy, 0)))
	c.wrap = true
	_grip(c, 0.09, 0.98, func(t: float): return Vector2(0.092 + 0.030 * sin(PI * t), 0.080 + 0.024 * sin(PI * t)), 2.0)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-1.06, 0.06), Vector2(-1.08, 0.085), Vector2(-1.12, 0.10), Vector2(-1.18, 0.155), Vector2(-1.25, 0.165), Vector2(-1.32, 0.13), Vector2(-1.36, 0.06), Vector2(-1.39, 0.045), Vector2(-1.41, 0.0)], 32, m), null, Vector3(0, c.cy, 0)))

static func _kukri(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(0.06 - 0.20 * t, c.cy + sin(a) * lerpf(c.hw * 0.72, 0.130, t) * (0.9 if t < 0.06 else 1.0), cos(a) * lerpf(0.075, 0.105, t)), 12, 30, m)))
	var r := func(t: float) -> Vector2:
		var y := 0.128 - 0.022 * sin(PI * clampf(t / 0.62, 0, 1)) + 0.110 * pow(clampf((t - 0.55) / 0.45, 0, 1), 1.6)
		var ring := 0.020 * exp(-pow((t - 0.47) / 0.022, 2.0)) + 0.009 * (exp(-pow((t - 0.42) / 0.012, 2.0)) + exp(-pow((t - 0.52) / 0.012, 2.0)))
		return Vector2(y + ring, 0.100 - 0.010 * sin(PI * t) + 0.030 * pow(t, 3.0) + ring)
	_grip(c, 0.14, 1.12, r, 2.2, 0.10)
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(-1.255 - 0.05 * t, c.cy - 0.10 + sin(a) * 0.236 * (1.0 if t < 0.6 else 0.9), cos(a) * 0.128 * (1.0 if t < 0.6 else 0.85)), 6, 36, m)))
	c.n.add_child(Geo.ball(Vector3(0.035, 0.05, 0.05), m, Vector3(-1.30, c.cy - 0.10, 0), 16))

# ---------------------------------------------------------------- swords

static func _katana(c: Dictionary, metal: String, tanto: float) -> void:
	var short: bool = c.s.L < 350
	var brass := Mats.metal("brass")
	var iron := Mats.pbr("iron", {tri = 2.6, metal = 1.0, tint = Color(0.75, 0.72, 0.72), rough = 0.9}) if metal == "iron" else Mats.metal(metal)
	# Habaki: the collar that seats the blade in its scabbard
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var hy: float = c.hw * (1.05 - 0.05 * (1.0 - t))
		return Vector3(0.26 - 0.26 * t, c.cy + signf(sin(a)) * pow(absf(sin(a)), 0.35) * hy, signf(cos(a)) * pow(absf(cos(a)), 0.35) * (c.th * 0.5 + 0.012 + 0.012 * t)), 8, 30, Mats.metal("copper") if short else brass)))
	var cy: float = c.cy
	for k in 2: # seppa
		var x := -0.004 - k * 0.075
		c.n.add_child(Geo.node(Geo.plate_x(Geo.ellipse(0.205, 0.125), PackedVector2Array(), x - 0.010, x, brass), null, Vector3(0, cy, 0)))
	var R := 0.27 if short else 0.385
	var out := PackedVector2Array()
	for i in 64:
		var a := TAU * i / 64
		var rr := R * (1.0 - 0.055 * pow(absf(sin(2.0 * a)), 3.0) if not short else 1.0)
		out.append(Vector2(cos(a) * rr, sin(a) * rr * 0.95))
	c.n.add_child(Geo.node(Geo.plate_x(out, PackedVector2Array(), -0.068, -0.016, iron, 0.3), null, Vector3(0, cy, 0)))
	# Raised rim and gold inlay dots
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.042, cy + cos(TAU * t) * R * 0.965, sin(TAU * t) * R * 0.92), func(_t): return 0.026, 64, 10, iron)))
	for i in 6:
		var a := TAU * (i + 0.5) / 6
		c.n.add_child(Geo.ball(Vector3(0.008, 0.030, 0.030), Mats.metal("gold"), Vector3(-0.015, cy + cos(a) * R * 0.76, sin(a) * R * 0.74), 14))
	var L := 1.15 if short else (2.6 if c.s.L > 600 else 1.8)
	var rr := func(t: float) -> Vector2: return Vector2(0.182 - 0.020 * sin(PI * t), 0.122 - 0.012 * sin(PI * t))
	var fk := Mats.metal("blackened")
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(-0.09 - 0.11 * t, cy + sin(a) * 0.192, cos(a) * 0.132), 4, 36, fk)))
	_ring_at(c, -0.105, cy, 0.194, 0.134, "gold"); _ring_at(c, -0.19, cy, 0.194, 0.134, "gold")
	var o := c.duplicate()
	if c.h in ["walnut", "tsuka"]: o.h = "tsuka"
	_grip(o, 0.20, L, rr, 2.15, -0.02 if short else -0.06)
	var ky := cy + (0.02 if short else 0.06)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-L - 0.19, 0.12), Vector2(-L - 0.192, 0.180), Vector2(-L - 0.25, 0.180), Vector2(-L - 0.285, 0.150), Vector2(-L - 0.30, 0.09), Vector2(-L - 0.305, 0.0)], 36, fk, Vector2(1.0, 0.68)), null, Vector3(0, ky, 0)))
	# Bamboo peg
	c.n.add_child(Geo.cyl(0.022, 0.252, Mats.pbr("olive", {uv = 2.0}), Vector3(-0.20 - 0.24 * minf(L, 1.6), cy + 0.012, 0), Vector3(PI / 2, 0, 0), -1, 12))

static func _ring_at(c: Dictionary, x: float, cy: float, ry: float, rz: float, metal: String, r := 0.010) -> void:
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(x, cy + cos(TAU * t) * ry, sin(TAU * t) * rz), func(_t): return r, 40, 8, Mats.metal(metal))))

static func _cruciform(c: Dictionary, metal: String, claymore: bool) -> void:
	var m := Mats.metal(metal)
	var two: bool = c.s.L > 850
	var span := 1.15 if two else 0.95
	if claymore: span = 1.55
	var sweep := 0.55 if claymore else 0.05
	c.n.add_child(Geo.node(Geo.wire(func(t: float):
		var y := (t - 0.5) * 2.0
		return Vector3(-0.055 + sweep * pow(absf(y), 1.4), c.cy + y * span, 0), func(t: float):
			var q := absf(t * 2.0 - 1.0)
			return 0.050 - 0.014 * q + 0.028 * exp(-pow((q - 0.97) / 0.05, 2.0)), 48, 12, m, 1.15)))
	c.n.add_child(Geo.node(Geo.rbox(Vector3(0.13, 0.30, 0.17), 0.035, m), null, Vector3(-0.055, c.cy, 0)))
	if claymore:
		for sg: float in [1.0, -1.0]:
			for k in 4:
				var a := TAU * k / 4
				c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(cos(TAU * t), sin(TAU * t), 0) * 0.055, func(_t): return 0.016, 20, 8, m), null, Vector3(0.50 + cos(a) * 0.07, c.cy + sg * (span + sin(a) * 0.07), 0)))
	var L := (2.45 if two else 1.05) if not claymore else 3.0
	c.wrap = true
	_grip(c, 0.12, L, func(t: float): return Vector2(0.135 - 0.030 * t + 0.014 * exp(-pow((t - 0.5) / 0.08, 2.0)) * (1.0 if two else 0.0), 0.108 - 0.022 * t + 0.010 * exp(-pow((t - 0.5) / 0.08, 2.0)) * (1.0 if two else 0.0)), 2.1)
	# Wheel pommel
	var px := -0.12 - L - 0.20
	c.n.add_child(Geo.node(Geo.lathe_y([Vector2(0.0, -0.13), Vector2(0.095, -0.13), Vector2(0.115, -0.105), Vector2(0.20, -0.088), Vector2(0.235, -0.055), Vector2(0.235, 0.055), Vector2(0.20, 0.088), Vector2(0.115, 0.105), Vector2(0.095, 0.13), Vector2(0.0, 0.13)], 44, m), null, Vector3(px, c.cy, 0), Vector3(PI / 2, 0, 0)))
	c.n.add_child(Geo.ball(Vector3(0.05, 0.04, 0.04), m, Vector3(px - 0.25, c.cy, 0), 14))
	if metal == "gold":
		for sg: float in [1.0, -1.0]:
			c.n.add_child(Geo.ball(Vector3(0.075, 0.075, 0.03), Mats.flat(Color(0.45, 0.01, 0.03), 0.05, 0.0, {coat = 1.0}), Vector3(px, c.cy, sg * 0.13), 20))
			c.n.add_child(Geo.ball(Vector3(0.05, 0.05, 0.022), Mats.flat(Color(0.02, 0.08, 0.42), 0.05, 0.0, {coat = 1.0}), Vector3(-0.055, c.cy, sg * 0.085), 20))

static func _viking(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	var trim := "silver" if metal == "iron" else "gold"
	var bar := func(x: float, len_: float, h: float, z: float) -> void:
		c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
			var y := (t - 0.5) * 2.0
			var k := pow(1.0 - pow(absf(y), 6.0), 0.5) * 0.9 + 0.1
			return Vector3(x + signf(sin(a)) * pow(absf(sin(a)), 0.6) * h * k, c.cy + y * len_, signf(cos(a)) * pow(absf(cos(a)), 0.7) * z * k), 26, 28, m)))
		for q in [-0.6, -0.3, 0.0, 0.3, 0.6]: # inlaid strips
			c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(x + signf(sin(a)) * pow(absf(sin(a)), 0.6) * h * 1.012, c.cy + q * len_ + (t - 0.5) * 0.022, signf(cos(a)) * pow(absf(cos(a)), 0.7) * z * 1.012), 1, 28, Mats.metal(trim), false, false)))
	bar.call(-0.065, 0.46, 0.065, 0.13)
	c.wrap = true
	_grip(c, 0.13, 0.92, func(t: float): return Vector2(0.135 - 0.018 * sin(PI * t), 0.096 - 0.010 * sin(PI * t)), 2.4)
	bar.call(-1.11, 0.36, 0.055, 0.12)
	# Lobed pommel
	for q in [[0.0, 0.17, 0.155], [0.19, 0.125, 0.105], [-0.19, 0.125, 0.105]]:
		c.n.add_child(Geo.ball(Vector3(q[1], 0.105, q[2] * 0.75), m, Vector3(-1.17, c.cy + q[0], 0), 24))
	for q in [0.095, -0.095]: c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-1.165 + -0.13 * sin(PI * t), c.cy + q, 0.115 * cos(PI * t)), func(_t): return 0.012, 24, 8, Mats.metal(trim))))

static func _gladius(c: Dictionary) -> void:
	var w := Mats.handle(c.h if Mats.HANDLES.get(c.h, {}).get("kind", "") == "wood" else "walnut")
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(-0.005 - 0.20 * t, c.cy + signf(sin(a)) * pow(absf(sin(a)), 0.75) * 0.36 * sqrt(1.0 - pow(t, 3.0) * 0.75), cos(a) * 0.19 * sqrt(1.0 - pow(t, 3.0) * 0.7)), 14, 36, w)))
	c.n.add_child(Geo.node(Geo.plate_x(Geo.ellipse(0.34, 0.17), PackedVector2Array(), -0.012, 0.008, Mats.metal("brass")), null, Vector3(0, c.cy, 0)))
	var bone := Mats.flat(Color(0.86, 0.79, 0.65), 0.42, 0.0, {coat = 0.4})
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var g := 0.022 * pow(absf(sin(PI * t * 4.0)), 0.6)
		return Vector3(-0.19 - 0.88 * t, c.cy + sin(a) * (0.105 + g), cos(a) * (0.095 + g)), 60, 30, bone)))
	c.n.add_child(Geo.ball(Vector3(0.235, 0.27, 0.235), w, Vector3(-1.26, c.cy, 0), 32))
	c.n.add_child(Geo.ball(Vector3(0.05, 0.05, 0.05), Mats.metal("brass"), Vector3(-1.49, c.cy, 0), 16))

static func _sabre(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	c.n.add_child(Geo.node(Geo.plate_x(Geo.ellipse(0.40, 0.24), PackedVector2Array(), -0.05, -0.02, m), null, Vector3(0, c.cy - 0.05, 0)))
	# Knuckle bow
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.03 - 1.28 * t, c.cy - 0.40 - 0.16 * sin(PI * clampf(t * 1.1, 0, 1)) + 0.42 * smoothstep(0.62, 1.0, t), 0), func(t: float): return 0.034 - 0.008 * t, 40, 12, m, 1.8)))
	c.wrap = true
	_grip(c, 0.05, 1.18, func(t: float): return Vector2(0.135 + 0.012 * sin(PI * t), 0.095 + 0.008 * sin(PI * t)), 2.3, 0.10)
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.05 - 1.24 * t, c.cy + 0.135 - 0.10 * t * t, 0), func(t: float): return 0.030, 24, 12, m, 1.5))) # backstrap
	c.n.add_child(Geo.ball(Vector3(0.11, 0.17, 0.125), m, Vector3(-1.27, c.cy - 0.09, 0), 26))

static func _shamshir(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.05, c.cy + (t - 0.5) * 1.15, 0), func(t: float): return 0.030 + 0.026 * pow(absf(t * 2.0 - 1.0), 4.0), 30, 12, m)))
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.27 + 0.50 * t, c.cy, 0), func(t: float): return 0.085 * pow(sin(PI * clampf(t, 0.02, 0.98)), 0.7), 24, 14, m, 1.15)))
	c.wrap = true
	_grip(c, 0.12, 1.0, func(t: float): return Vector2(0.115 + 0.010 * t, 0.085), 2.2, 0.12)
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-1.10 - 0.12 * sin(PI * 0.55 * t), c.cy - 0.12 - 0.40 * t, 0), func(t: float): return 0.115 - 0.045 * t, 20, 18, Mats.handle("ebony") if c.h != "ebony" else m)))

static func _rapier(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.06, c.cy + (t - 0.5) * 2.1, 0), func(t: float): return 0.030 + 0.024 * pow(absf(t * 2.0 - 1.0), 6.0), 34, 12, m)))
	c.n.add_child(Geo.node(Geo.rbox(Vector3(0.12, 0.17, 0.15), 0.03, m), null, Vector3(-0.06, c.cy, 0)))
	var ring := func(x: float, r: float, tilt: float) -> void:
		c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(sin(TAU * t) * r * sin(tilt), cos(TAU * t) * r, sin(TAU * t) * r * cos(tilt)), func(_t): return 0.026, 48, 10, m), null, Vector3(x, c.cy, 0)))
	ring.call(0.06, 0.34, 0.45); ring.call(0.26, 0.27, 0.35)
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.06 - 1.22 * t, c.cy - 0.05 - 0.50 * sin(PI * pow(t, 0.8)), 0), func(_t): return 0.026, 40, 10, m)))
	for sg: float in [1.0, -1.0]: c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(0.28 * sin(PI * 0.5 * t), c.cy + sg * (0.05 + 0.22 * t), sg * 0.18 * sin(PI * t)), func(_t): return 0.022, 18, 8, m)))
	_grip(c, 0.12, 0.98, func(t: float): return Vector2(0.092 + 0.018 * sin(PI * t), 0.084 + 0.016 * sin(PI * t)), 2.1, 0.0, "gold-wire" if c.h == "walnut" else c.h)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-1.10, 0.06), Vector2(-1.12, 0.09), Vector2(-1.15, 0.07), Vector2(-1.20, 0.14), Vector2(-1.30, 0.175), Vector2(-1.40, 0.14), Vector2(-1.45, 0.05), Vector2(-1.48, 0.04), Vector2(-1.50, 0.0)], 8, m), null, Vector3(0, c.cy, 0)))

static func _jian(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	# Winged guard with turquoise inlay
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var y := (t - 0.5) * 2.0
		return Vector3(-0.055 + 0.06 * y * y + sin(a) * (0.055 + 0.028 * absf(y)), c.cy + y * 0.36, cos(a) * 0.10 * (1.0 - 0.35 * y * y)), 24, 24, m)))
	var tq := Mats.flat(Color(0.06, 0.48, 0.46), 0.22, 0.0, {coat = 0.9})
	for sg: float in [1.0, -1.0]:
		for q in [-0.2, 0.0, 0.2]: c.n.add_child(Geo.ball(Vector3(0.032, 0.060, 0.012), tq, Vector3(-0.05 + 0.5 * q * q, c.cy + q, sg * (0.098 - 0.6 * q * q)), 16))
	c.wrap = true
	_grip(c, 0.11, 0.84, func(t: float): return Vector2(0.098 + 0.010 * sin(PI * t), 0.080 + 0.008 * sin(PI * t)), 2.0)
	for t in [0.36, 0.70]:
		c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-0.11 - 0.84 * t + 0.035, 0.09), Vector2(-0.11 - 0.84 * t + 0.03, 0.135), Vector2(-0.11 - 0.84 * t - 0.03, 0.135), Vector2(-0.11 - 0.84 * t - 0.035, 0.09)], 32, m, Vector2(1, 0.9)), null, Vector3(0, c.cy, 0)))
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-0.94, 0.08), Vector2(-0.98, 0.095), Vector2(-1.03, 0.19), Vector2(-1.045, 0.20), Vector2(-1.06, 0.19), Vector2(-1.055, 0.15), Vector2(-1.045, 0.14), Vector2(-1.05, 0.10), Vector2(-1.045, 0.06), Vector2(-1.05, 0.0)], 40, m), null, Vector3(0, c.cy, 0)))

static func _dao(c: Dictionary, metal: String) -> void:
	var m := Mats.metal(metal)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-0.01, 0.10), Vector2(0.03, 0.34), Vector2(0.01, 0.36), Vector2(-0.05, 0.33), Vector2(-0.06, 0.10)], 40, m, Vector2(1, 0.85)), null, Vector3(0, c.cy, 0)))
	_grip(c, 0.05, 1.35, func(t: float): return Vector2(0.125 - 0.008 * sin(PI * t), 0.094), 2.2, 0.20, "cord" if c.h == "walnut" else c.h)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-1.38, 0.10), Vector2(-1.39, 0.15), Vector2(-1.47, 0.155), Vector2(-1.50, 0.12), Vector2(-1.51, 0.0)], 32, m, Vector2(1, 0.78)), null, Vector3(0, c.cy - 0.20, 0)))
	var red := Mats.pbr("silk", {uv = 3.0, tint = Color(0.75, 0.05, 0.04), sheen = 0.5})
	c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-1.50 - 0.12 * sin(PI * t), c.cy - 0.20 - 0.35 * t, 0), func(_t): return 0.016, 16, 8, red)))
	c.n.add_child(Geo.node(Geo.lathe_y([Vector2(0.02, 0.0), Vector2(0.05, -0.02), Vector2(0.045, -0.06), Vector2(0.06, -0.12), Vector2(0.085, -0.62), Vector2(0.0, -0.62)], 20, red), null, Vector3(-1.50, c.cy - 0.54, 0)))

static func _tut(c: Dictionary) -> void:
	var g := Mats.metal("gold")
	var L := 1.02
	var r := func(t: float) -> float: return 0.125 - 0.022 * sin(PI * t)
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(0.05 - 0.13 * t, c.cy + signf(sin(a)) * pow(absf(sin(a)), 0.8) * lerpf(0.175, 0.13, t), cos(a) * lerpf(0.075, 0.115, t)), 8, 32, g)))
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(-0.08 - L * t, c.cy + sin(a) * r.call(t), cos(a) * r.call(t) * 0.92), 30, 36, g)))
	var blue := Mats.flat(Color(0.03, 0.10, 0.45), 0.2, 0.0, {coat = 0.8})
	var red := Mats.flat(Color(0.55, 0.10, 0.03), 0.2, 0.0, {coat = 0.8})
	var teal := Mats.flat(Color(0.05, 0.42, 0.40), 0.2, 0.0, {coat = 0.8})
	var bands := 9
	for i in bands:
		var t := (i + 0.5) / bands
		var x := -0.08 - L * t
		var rr: float = r.call(t)
		if i % 2 == 0: # inlaid lozenge band
			for k in 14:
				var a := TAU * k / 14
				var b := Geo.ball(Vector3(0.036, 0.022, 0.010), [blue, red, teal][(k + i) % 3], Vector3(x, c.cy + sin(a) * rr, cos(a) * rr * 0.92), 10)
				b.rotation = Vector3(-a, 0, 0)
				c.n.add_child(b)
		else: # granulation: rows of tiny gold beads
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			var sp := SphereMesh.new()
			sp.radius = 0.0095; sp.height = 0.019; sp.radial_segments = 8; sp.rings = 4
			mm.mesh = sp
			mm.instance_count = 3 * 40
			for q in 3:
				for k in 40:
					var a := TAU * (k + 0.5 * (q % 2)) / 40
					mm.set_instance_transform(q * 40 + k, Transform3D(Basis(), Vector3(x + (q - 1) * 0.024, c.cy + sin(a) * rr * 1.01, cos(a) * rr * 0.93)))
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.material_override = g
			c.n.add_child(mi)
		_ring_at(c, x + L / bands * 0.5, c.cy, rr + 0.004, rr * 0.92 + 0.004, "gold", 0.007)
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-L - 0.07, 0.10), Vector2(-L - 0.075, 0.17), Vector2(-L - 0.11, 0.18), Vector2(-L - 0.13, 0.15), Vector2(-L - 0.135, 0.08)], 36, g), null, Vector3(0, c.cy, 0)))
	var cr := Mats.flat(Color(0.85, 0.92, 0.95), 0.03, 0.0, {alpha = 0.55, coat = 1.0})
	c.n.add_child(Geo.ball(Vector3(0.105, 0.125, 0.125), cr, Vector3(-L - 0.20, c.cy, 0), 28))
	c.n.add_child(Geo.ball(Vector3(0.05, 0.05, 0.05), g, Vector3(-L - 0.13, c.cy, 0), 16))

static func _vorpal(c: Dictionary) -> void:
	var m := Mats.metal("blackened")
	var span := 0.95
	for sg: float in [1.0, -1.0]: # guard arms curl like claws
		c.n.add_child(Geo.node(Geo.wire(func(t: float):
			var a := t * PI * 0.85
			return Vector3(-0.05 + 0.42 * (1.0 - cos(a)) * 0.55, c.cy + sg * (0.10 + span * sin(a * 0.72)), 0), func(t: float): return 0.070 * (1.0 - 0.85 * pow(t, 1.3)), 36, 12, m, 1.25)))
		c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-0.05 - 0.30 * t, c.cy + sg * (0.30 + 0.30 * t + 0.1 * sin(PI * t)), 0), func(t: float): return 0.045 * (1.0 - 0.9 * t), 18, 10, m)))
	c.n.add_child(Geo.node(Geo.rbox(Vector3(0.18, 0.34, 0.20), 0.05, m), null, Vector3(-0.05, c.cy, 0)))
	for sg: float in [1.0, -1.0]: c.n.add_child(Geo.ball(Vector3(0.055, 0.075, 0.03), Mats.flat(Color(0.35, 0.02, 0.45), 0.04, 0.0, {emit = 0.5}), Vector3(-0.05, c.cy, sg * 0.10), 20))
	_grip(c, 0.14, 2.35, func(t: float):
		var w := 0.010 * sin(t * TAU * 5.0)
		return Vector2(0.125 - 0.022 * t + w, 0.100 - 0.016 * t + w), 2.1)
	for t in [0.0, 0.5, 1.0]: _ring_at(c, -0.14 - 2.35 * t, c.cy, 0.125 - 0.010 * t, 0.102, "silver", 0.018)
	for k in 4:
		var a := TAU * k / 4 + PI / 4
		c.n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(-2.50 - 0.42 * t, c.cy + cos(a) * 0.17 * sin(PI * clampf(t * 0.92, 0, 1)), sin(a) * 0.17 * sin(PI * clampf(t * 0.92, 0, 1))), func(t: float): return 0.036 * (1.0 - 0.5 * t), 20, 8, m)))
	c.n.add_child(Geo.ball(Vector3(0.11, 0.10, 0.10), Mats.flat(Color(0.35, 0.02, 0.45), 0.04, 0.0, {emit = 0.7}), Vector3(-2.70, c.cy, 0), 24))

# ---------------------------------------------------------------- hafts

static func _haft(n: Node3D, s: BladeGeo.Shape, type: Dictionary, handle: String) -> void:
	var e := s.eye
	var L: float = {hatchet = 3.4, tomahawk = 4.4, "bearded-axe" = 6.0, "felling-axe" = 7.6, "double-bit" = 7.6, "dane-axe" = 11.5}.get(type.id, 4.5)
	var c := {n = n, h = handle, cy = e.y, s = s}
	var ry: float = e.ry * 1.02
	var rz: float = maxf(e.rz * 1.1, 0.075)
	var k0 := clampf(ry / 0.16, 0.7, 1.6)
	var x1: float = e.top + 0.05
	var curve := 0.0 if type.id in ["double-bit", "dane-axe", "tomahawk"] else 0.16
	var wood: String = handle if Mats.HANDLES.get(handle, {}).get("kind", "") == "wood" else "oak"
	var total: float = L + x1
	var f := func(t: float, a: float) -> Vector3:
		var x := x1 - total * t
		var in_eye := smoothstep(0.0, 1.0, clampf((x - e.bot + 0.25) / 0.25, 0, 1))
		var body := Vector2(0.155 * k0 - 0.03 * sin(PI * t), 0.105)
		if type.id == "dane-axe": body = Vector2(0.15, 0.13)
		var r := body.lerp(Vector2(ry, rz), in_eye)
		var knob := smoothstep(0.90, 0.985, t) if curve > 0.0 or type.id == "double-bit" else 0.0
		r += Vector2(0.055, 0.02) * knob * (1.0 - smoothstep(0.985, 1.0, t) * 0.5)
		var y: float = e.y - curve * sin(PI * t * 1.15) * 0.8 - 0.14 * knob * signf(curve)
		return Vector3(x, y + sin(a) * r.x, cos(a) * r.y)
	n.add_child(Geo.node(Geo.tube(f, 60, 30, Mats.handle(wood))))
	# Wedge in the eye
	n.add_child(Geo.node(Geo.rbox(Vector3(0.02, ry * 1.5, rz * 0.28), 0.006, Mats.metal("steel")), null, Vector3(x1 + 0.004, e.y, 0)))
	if handle in ["cord", "leather", "red-leather", "silk-cord", "tsuka", "gold-wire"]:
		var a0 := 0.68
		var o := {n = n, h = handle, cy = 0.0, s = s, wrap = true}
		var gl := total * 0.24
		var mid := Node3D.new()
		o.n = mid
		_grip(o, 0.0, gl, func(t: float): return Vector2(0.158 * k0, 0.118), 2.0)
		var p0: Vector3 = (f.call(a0, PI / 2) + f.call(a0, -PI / 2)) * 0.5
		var p1: Vector3 = (f.call(a0 + 0.24, PI / 2) + f.call(a0 + 0.24, -PI / 2)) * 0.5
		mid.position = p0
		mid.rotation.z = atan2(p1.y - p0.y, p1.x - p0.x) + PI
		n.add_child(mid)
	if type.id == "tomahawk": # collar and thongs
		for k in 2: n.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(e.bot - 0.12 - k * 0.05, e.y + cos(TAU * t) * 0.15, sin(TAU * t) * 0.125), func(_t): return 0.022, 30, 8, Mats.handle("leather"))))

static func _pole(c: Dictionary, type: Dictionary) -> void:
	var steel := Mats.metal("steel")
	var nag: bool = type.id == "naginata"
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float):
		var k := smoothstep(0.0, 0.35, t)
		return Vector3(0.02 - 1.35 * t, c.cy + sin(a) * lerpf(c.hw * 0.9 if nag else 0.07, 0.155, k), cos(a) * lerpf(c.th * 0.5, 0.150, k)), 24, 28, steel if not nag else Mats.metal("blackened"))))
	if nag: c.n.add_child(Geo.node(Geo.plate_x(Geo.ellipse(0.27, 0.23), PackedVector2Array(), -0.10, -0.05, Mats.metal("iron")), null, Vector3(0, c.cy, 0)))
	var L := 13.0
	var wood: String = c.h if Mats.HANDLES.get(c.h, {}).get("kind", "") == "wood" else "oak"
	c.n.add_child(Geo.node(Geo.tube(func(t: float, a: float): return Vector3(-1.2 - L * t, c.cy + sin(a) * (0.143 if not nag else 0.155), cos(a) * (0.143 if not nag else 0.125)), 40, 24, Mats.handle(wood))))
	for sg: float in [1.0, -1.0]: c.n.add_child(Geo.node(Geo.rbox(Vector3(2.4, 0.09, 0.03), 0.012, steel), null, Vector3(-2.2, c.cy, sg * 0.148)))
	for x in [1.9, 2.5, 3.1]: _pin(c, -x, c.cy, 0.165, 0.028, "steel")
	c.n.add_child(Geo.node(Geo.lathe_x([Vector2(-1.2 - L + 0.35, 0.150), Vector2(-1.2 - L - 0.02, 0.155), Vector2(-1.2 - L - 0.12, 0.10), Vector2(-1.2 - L - 0.45, 0.0)], 24, steel), null, Vector3(0, c.cy, 0)))
