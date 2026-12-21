class_name Props
extends RefCounted
## Things to cut, hit and bend. Each builder returns
##  mesh: what gets sliced · cap: what a cut face shows · axis: "x" (lying) or "y" (standing or hanging)
##  hold: which end stays put ("low" or "high" along the axis) · extra: scenery · n: how many cuts the player makes
##  fx/col: particles · snd: sounds · cam: [target, yaw, pitch, distance] · room

static func inner(mode: int, a: String, b: String, c: String, opt := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = Mats.shader("inner")
	m.set_shader_parameter("mode", mode)
	m.set_shader_parameter("a", Color(a)); m.set_shader_parameter("b", Color(b)); m.set_shader_parameter("c", Color(c))
	m.set_shader_parameter("noise_tex", Mats.tex("noise"))
	for k in opt: m.set_shader_parameter(k, opt[k])
	return m

static func lathe_x_mesh(f: Callable, x0: float, x1: float, n: int, na: int, mat: Material, y := 0.0) -> ArrayMesh:
	return Geo.tube(func(t: float, a: float) -> Vector3:
		var r: Vector2 = f.call(t, a)
		return Vector3(lerpf(x0, x1, t), y + cos(a) * r.x, sin(a) * r.y), n, na, mat, true, true, Vector2(x1 - x0, 1))

static func upright(f: Callable, y0: float, y1: float, n: int, na: int, mat: Material) -> ArrayMesh:
	return Geo.tube(func(t: float, a: float) -> Vector3:
		var r: Vector2 = f.call(t, a)
		return Vector3(cos(a) * r.x, lerpf(y0, y1, t), -sin(a) * r.y), n, na, mat, true, true, Vector2(y1 - y0, 1))

## Cloth, card, hide: a thin sheet hanging from a rail.
static func sheet(w: float, h: float, t: float, top: float, mat: Material, curl := 0.0) -> ArrayMesh:
	var mb := Geo.MB.new()
	for sg: float in [1.0, -1.0]:
		var p := PackedVector3Array()
		var uv := PackedVector2Array()
		for i in 25:
			for j in 17:
				var x := lerpf(-w, w, i / 24.0) * 0.5
				var y := top - h * j / 16.0
				var z := sin(x * 1.6 + y * 0.5) * curl * (j / 16.0) + curl * 1.6 * pow(j / 16.0, 3.0)
				p.append(Vector3(x, y, z + sg * t * 0.5)); uv.append(Vector2(x, y) * 0.4)
		mb.grid(p, uv, 24, 16, sg > 0.0)
	# rims
	for e in 4:
		var p := PackedVector3Array()
		var uv := PackedVector2Array()
		var N := 24 if e < 2 else 16
		for i in N + 1:
			for s in 2:
				var k := i / float(N)
				var x := lerpf(-w, w, k) * 0.5 if e < 2 else (-w * 0.5 if e == 2 else w * 0.5)
				var j := (0.0 if e == 0 else 1.0) if e < 2 else k
				var y := top - h * j
				var z := sin(x * 1.6 + y * 0.5) * curl * j + curl * 1.6 * pow(j, 3.0)
				p.append(Vector3(x, y, z + (t * 0.5 if s == 0 else -t * 0.5))); uv.append(Vector2(k, s))
		mb.grid(p, uv, N, 1, e == 1 or e == 2)
	return mb.commit(ArrayMesh.new(), mat)

static func rail(y: float, w: float) -> Node3D:
	var n := Node3D.new()
	var iron := Mats.metal("blackened")
	for sg: float in [1.0, -1.0]:
		n.add_child(Geo.cyl(0.09, y + 0.35, iron, Vector3(sg * (w * 0.5 + 0.55), (y + 0.35) * 0.5, 0)))
		n.add_child(Geo.cyl(0.55, 0.12, iron, Vector3(sg * (w * 0.5 + 0.55), 0.06, 0)))
		n.add_child(Geo.ball(Vector3.ONE * 0.15, Mats.metal("brass"), Vector3(sg * (w * 0.5 + 0.55), y + 0.42, 0)))
	n.add_child(Geo.cyl(0.075, w + 1.1, iron, Vector3(0, y + 0.08, 0), Vector3(0, 0, PI / 2)))
	for i in 5:
		var x := lerpf(-w, w, (i + 0.5) / 5.0) * 0.5
		n.add_child(Geo.node(Geo.rbox(Vector3(0.24, 0.34, 0.16), 0.03, Mats.metal("brass")), null, Vector3(x, y - 0.05, 0)))
	return n

static func stand(h: float, r := 0.9) -> Node3D:
	var n := Node3D.new()
	n.add_child(Geo.node(Geo.rbox(Vector3(r * 3.0, 0.42, r * 3.0), 0.06, Mats.pbr("planks", {tri = 0.35})), null, Vector3(0, 0.21, 0)))
	n.add_child(Geo.cyl(r, h - 0.42, Mats.pbr("oak", {tri = 0.35, tint = Color(0.9, 0.82, 0.74)}), Vector3(0, (h + 0.42) * 0.5, 0), Vector3.ZERO, r * 0.92, 40))
	for y: float in [h - 0.25, 0.75]: n.add_child(Geo.cyl(r * 1.02, 0.16, Mats.metal("blackened"), Vector3(0, y, 0), Vector3.ZERO, -1.0, 40))
	return n

static func stump(h := 4.2) -> Node3D:
	var n := Rooms.model("tree_stump_01", 4.6)
	n.scale = Vector3(1, h / 1.75, 1)
	return n

static func board(z := 0.0) -> Node3D:
	var b := Rooms.model("wooden_cutting_board", 14.0)
	b.position = Vector3(0, 0, z)
	return b

const BT := 0.57 # top of the cutting board at this size

static func build(id: String) -> Dictionary:
	var ex := Node3D.new()
	var P := {id = id, axis = "x", hold = "low", n = 5, room = "bench", extra = ex, kind = "cut", fx = "chips", col = null, snd = ["chop"], tilt = 32.0, gap = 0.4, slow = 1.0}
	match id:
		"paper":
			P.merge({mesh = sheet(3.4, 5.0, 0.012, 8.2, Mats.flat(Color("#f3efe4"), 0.85, 0.0, {both = true}), 0.25), cap = Mats.flat(Color("#fffdf6"), 0.9), axis = "y", hold = "high", room = "grounds", fx = "", snd = ["paper"], tilt = 60.0, light = true, cam = [Vector3(0, 5.8, 0), 26, -8, 13.0]}, true)
			ex.add_child(rail(8.2, 3.4))
		"cardboard":
			var bx := Mats.flat(Color("#b58a5a"), 0.95, 0.0, {brushed = 0.25})
			P.merge({mesh = sheet(5.0, 5.4, 0.16, 8.2, bx, 0.02), cap = inner(5, "#a67c4e", "#c99e6c", "#5d4226", {rad = 0.08}), axis = "y", hold = "high", room = "grounds", fx = "fluff", col = Color("#b58a5a"), snd = ["plate", "cloth_cut"], tilt = 60.0, cam = [Vector3(0, 5.6, 0), 28, -8, 14.0]}, true)
			ex.add_child(rail(8.2, 5.0))
		"leather":
			P.merge({mesh = sheet(3.2, 5.0, 0.10, 8.2, Mats.pbr("leather", {tri = 0.5}), 0.12), cap = inner(0, "#b98a5c", "#d8b184", "#8a5c36", {scale = 2.0}), axis = "y", hold = "high", room = "grounds", fx = "fluff", col = Color("#8a5c36"), snd = ["leather"], tilt = 60.0, cam = [Vector3(0, 5.8, 0), 28, -8, 13.0]}, true)
			ex.add_child(rail(8.2, 3.2))
		"rawhide":
			P.merge({mesh = sheet(3.2, 5.0, 0.14, 8.2, inner(0, "#d9c7a0", "#efe3c4", "#a98f63", {scale = 0.8, rough = 0.55}), 0.20), cap = inner(0, "#e8dbb9", "#f5ecd2", "#c9b485", {scale = 2.0}), axis = "y", hold = "high", room = "grounds", fx = "fluff", snd = ["leather"], tilt = 60.0, cam = [Vector3(0, 5.8, 0), 28, -8, 13.0]}, true)
			ex.add_child(rail(8.2, 3.2))
		"rope", "nylon":
			var ny := id == "nylon"
			var R := 0.34 if ny else 0.36
			var mat: Material = Mats.pbr("linen", {tri = 1.6, tint = Color(0.16, 0.42, 0.95) if ny else Color(0.95, 0.72, 0.42), rough = 0.5 if ny else 1.0})
			var f := func(t: float, a: float) -> Vector2:
				var k := R * (0.84 + 0.16 * absf(cos(a * 1.5 + t * 24.0)))
				return Vector2(k, k)
			P.merge({mesh = upright(f, 2.6, 8.4, 130, 36, mat), cap = inner(4, "#5fa0e0" if ny else "#d8b982", "#a9d2ff" if ny else "#f0dcb0", "#1c4a80" if ny else "#7a5c30", {axis = Vector3.UP}), axis = "y", hold = "high", room = "grounds", fx = "fluff", col = Color(0.4, 0.7, 1.0) if ny else Color(0.85, 0.72, 0.5), snd = ["rope_cut"], tilt = 50.0, cam = [Vector3(0, 5.6, 0), 30, -10, 11.5]}, true)
			ex.add_child(rail(8.6, 2.2))
			ex.add_child(Geo.node(Geo.wire(func(t: float): return Vector3(0, 8.6 + sin(TAU * t) * 0.22, cos(TAU * t) * 0.22), func(_t): return R * 0.7, 30, 12, mat)))
		"tatami":
			var f := func(t: float, a: float) -> Vector2:
				var k := 0.55 + 0.012 * sin(a * 40.0) + 0.02 * sin(t * 30.0)
				return Vector2(k, k)
			P.merge({mesh = upright(f, 2.2, 9.4, 40, 60, Mats.pbr("tatami", {tri = 0.8, tint = Color(1.1, 1.05, 0.85)})), cap = inner(2, "#5e5a2c", "#cfc487", "#6d6432", {axis = Vector3.UP, rad = 0.55}), axis = "y", hold = "low", room = "grounds", fx = "fluff", col = Color(0.78, 0.74, 0.48), snd = ["cloth_cut", "whoosh"], tilt = 58.0, cam = [Vector3(0, 6.4, 0), 30, -24, 16.0]}, true)
			ex.add_child(stand(2.2, 0.75))
			for y: float in [3.4, 5.4, 7.4]: pass
		"bamboo":
			var f := func(t: float, _a: float) -> Vector2:
				var s := absf(fposmod(t * 3.4 + 0.1, 1.0) - 0.5) * 2.0
				var k := 0.36 + 0.05 * smoothstep(0.93, 1.0, s) - 0.02 * smoothstep(0.86, 0.92, s) * (1.0 - smoothstep(0.93, 1.0, s))
				return Vector2(k, k)
			P.merge({mesh = upright(f, 2.2, 9.6, 150, 40, Mats.flat(Color("#7f9a48"), 0.38, 0.0, {brushed = 0.2, coat = 0.3})), cap = inner(6, "#4a4a26", "#e6dcae", "#3a3a1e", {axis = Vector3.UP, rad = 0.44}), axis = "y", hold = "low", room = "grounds", fx = "chips", col = Color(0.85, 0.82, 0.55), snd = ["bamboo"], tilt = 55.0, cam = [Vector3(0, 6.4, 0), 30, -24, 15.5]}, true)
			ex.add_child(stand(2.2, 0.62))
		"bottle":
			var prof := [Vector2(0.02, 0.0), Vector2(0.34, 0.0), Vector2(0.40, 0.06), Vector2(0.40, 0.5), Vector2(0.37, 0.6), Vector2(0.40, 0.7), Vector2(0.40, 1.1), Vector2(0.37, 1.2), Vector2(0.40, 1.3), Vector2(0.40, 1.75), Vector2(0.30, 2.1), Vector2(0.13, 2.35), Vector2(0.13, 2.5), Vector2(0.15, 2.5), Vector2(0.15, 2.66), Vector2(0.02, 2.66)].map(func(q): return Vector2(q.x * 1.25, q.y * 1.25 + 3.4))
			var pl := Mats.flat(Color(0.55, 0.82, 0.98), 0.06, 0.0, {alpha = 0.42, coat = 1.0})
			P.merge({mesh = Geo.lathe_y(prof, 40, pl), cap = Mats.flat(Color(0.72, 0.9, 1.0), 0.03, 0.0, {alpha = 0.55}), axis = "y", hold = "low", n = 3, fresh = true, room = "grounds", fx = "water", snd = ["splash", "plate"], tilt = 40.0, cam = [Vector3(0, 4.9, 0), 28, -18, 11.5]}, true)
			ex.add_child(stand(3.4, 0.7))
		"tomato":
			var f := func(t: float, a: float) -> Vector2:
				var k := sqrt(maxf(0.0, 1.0 - pow(t * 2.0 - 1.0, 2.0))) * 0.72 * (1.0 + 0.035 * cos(a * 5.0))
				return Vector2(k, k)
			P.merge({mesh = lathe_x_mesh(f, -0.68, 0.68, 40, 50, Mats.flat(Color("#c4150c"), 0.16, 0.0, {coat = 0.8}), BT + 0.70), cap = inner(3, "#e0402a", "#f0d488", "#b81a0c", {centre = Vector3(0, BT + 0.70, 0), rad = 0.72, rough = 0.3}), n = 5, fx = "juice", snd = ["splat"], gap = 0.17, slow = 0.7, cam = [Vector3(0, 0.95, 0), 40, -26, 7.0]}, true)
			ex.add_child(board())
		"butcher":
			var f := func(t: float, a: float) -> Vector2:
				var k := pow(maxf(0.0, 1.0 - pow(absf(t * 2.0 - 1.0), 5.0)), 0.35)
				return Vector2(0.72 + 0.05 * sin(t * 9.0 + a * 2.0), 1.0 + 0.06 * sin(t * 7.0)) * k
			P.merge({mesh = lathe_x_mesh(f, -2.1, 2.1, 50, 44, inner(0, "#6a1713", "#c9a58c", "#430a0b", {scale = 0.20, thr = 0.62, rough = 0.5, wet = 0.15}), BT + 0.7), cap = inner(0, "#8a1c19", "#d8b5a2", "#5e0d10", {scale = 0.32, thr = 0.60, rough = 0.3, wet = 0.6}), n = 5, fx = "juice", col = Color(0.45, 0.04, 0.04, 0.9), snd = ["splat", "gel"], gap = 0.5, cam = [Vector3(0, 0.9, 0), 40, -28, 10.0]}, true)
			ex.add_child(board())
		"fish":
			var f := func(t: float, _a: float) -> Vector2:
				var k := pow(sin(PI * pow(clampf(t, 0.0, 1.0), 0.7)), 0.75) * 0.62 + 0.09 * smoothstep(0.7, 0.9, t) * (1.0 - smoothstep(0.985, 1.0, t))
				return Vector2(k * 0.62, k)
			P.merge({mesh = lathe_x_mesh(f, -2.3, 2.0, 70, 40, Mats.pbr("scale", {tri = 0.9, tint = Color(1.6, 1.75, 1.9), rough = 0.35, metal = 0.0}), BT + 0.36), cap = inner(0, "#f0a58c", "#ffe3d6", "#d8705a", {scale = 0.9, thr = 0.52, wet = 0.6}), n = 5, fx = "juice", col = Color(0.75, 0.25, 0.2, 0.7), snd = ["splat"], gap = 0.5, cam = [Vector3(0, 0.7, 0), 38, -32, 10.0]}, true)
			ex.add_child(board())
			var fin := Mats.pbr("scale", {tri = 1.4, tint = Color(1.1, 1.2, 1.3), rough = 0.4})
			var tail := Geo.node(Geo.rbox(Vector3(0.9, 0.05, 1.35), 0.02, fin), null, Vector3(2.35, BT + 0.36, 0))
			ex.add_child(tail)
			for sg: float in [1.0, -1.0]: ex.add_child(Geo.ball(Vector3(0.09, 0.05, 0.09), Mats.flat(Color("#0a0a0c"), 0.05), Vector3(-1.85, BT + 0.36 + sg * 0.14, 0.2)))
		"bone":
			var f := func(t: float, a: float) -> Vector2:
				var e := pow(absf(t * 2.0 - 1.0), 5.0)
				var k := 0.30 + 0.34 * e * (1.0 - smoothstep(0.93, 1.0, absf(t * 2.0 - 1.0)) * 0.75) + 0.05 * e * cos(a * 2.0)
				return Vector2(k, k * 1.12)
			P.merge({mesh = lathe_x_mesh(f, -2.6, 2.6, 70, 36, inner(0, "#e2d3b0", "#f4ead0", "#b59a6c", {scale = 0.5, thr = 0.45, rough = 0.5}), BT + 0.45), cap = inner(6, "#7a2018", "#efe2c4", "#40100c", {centre = Vector3(0, BT + 0.45, 0), rad = 0.42}), n = 4, fx = "bone", snd = ["bone"], gap = 0.6, tilt = 20.0, cam = [Vector3(0, 1.0, 0), 28, -22, 10.5]}, true)
			ex.add_child(board())
		"pine", "oak":
			var oak := id == "oak"
			var sz := Vector3(9.0, 0.9, 0.9) if oak else Vector3(9.0, 0.45, 0.95)
			var h := 4.0
			P.merge({mesh = Geo.node(Geo.rbox(sz, 0.04, Mats.pbr("oak" if oak else "planks", {tri = 0.5, tint = Color(1.0, 0.92, 0.8) if oak else Color(1.5, 1.25, 0.9)})), null).mesh, cap = inner(1, "#b98a52" if oak else "#dcb47a", "#e2bd86" if oak else "#f3d8a8", "#8a6236" if oak else "#c08e50", {scale = 0.55, centre = Vector3(0, -0.6, 0.2)}), at = Vector3(0, h + sz.y * 0.5, 0), kind = "notch", depth = sz.y, n = 6 if oak else 5, room = "grounds", fx = "chips", snd = ["chop", "wood_crack"], tilt = 0.0, cam = [Vector3(0, h + 0.4, 0), 32, -20, 12.0]}, true)
			for sg: float in [1.0, -1.0]:
				var s := stump(h)
				s.position = Vector3(sg * 3.4, 0, 0)
				s.scale *= Vector3(0.5, 1, 0.5)
				ex.add_child(s)
		"catra":
			P.merge({mesh = Geo.rbox(Vector3(2.4, 1.5, 0.9), 0.02, inner(5, "#d9d2c2", "#efe9da", "#aaa290", {scale = 0.7, rad = 0.0})), cap = Mats.flat(Color("#c9c1ae"), 0.95), at = Vector3(0, 1.35, 0), kind = "notch", narrow = true, depth = 1.5, n = 6, fx = "fluff", col = Color(0.9, 0.88, 0.8), snd = ["paper"], tilt = 0.0, cam = [Vector3(0, 1.3, 0), 30, -16, 8.5]}, true)
			for sg: float in [1.0, -1.0]: ex.add_child(Geo.node(Geo.rbox(Vector3(0.4, 1.9, 1.5), 0.05, Mats.metal("steel")), null, Vector3(sg * 1.42, 0.95, 0)))
			ex.add_child(Geo.node(Geo.rbox(Vector3(3.6, 0.6, 1.9), 0.05, Mats.metal("blackened")), null, Vector3(0, 0.3, 0)))
		"copper", "nail":
			var nail := id == "nail"
			var R := 0.075 if nail else 0.055
			var m: Material = Mats.flat(Color("#8d8f94") if nail else Color("#c8643a"), 0.35, 1.0)
			var f := func(_t: float, _a: float) -> Vector2: return Vector2(R, R)
			P.merge({mesh = lathe_x_mesh(f, -1.7, 1.7, 30, 20, m, 0.86), cap = Mats.flat(Color("#e6e8ec") if nail else Color("#f0956a"), 0.2, 1.0), n = 3, fx = "sparks", snd = ["tap_metal", "chop"], gap = 0.5, tilt = 0.0, small = true, cam = [Vector3(0, 0.9, 0), 28, -22, 6.4]}, true)
			ex.add_child(Geo.node(Geo.rbox(Vector3(4.6, 0.78, 2.2), 0.05, Mats.pbr("oak", {tri = 0.5})), null, Vector3(0, 0.39, 0)))
			if nail: ex.add_child(Geo.cyl(0.17, 0.05, m, Vector3(-1.7, 0.86, 0), Vector3(0, 0, PI / 2)))
			for sg: float in [1.0, -1.0]: ex.add_child(Geo.node(Geo.rbox(Vector3(0.3, 0.16, 0.5), 0.03, Mats.metal("blackened")), null, Vector3(sg * 1.45, 0.92, 0)))
		"sheet":
			P.merge({mesh = Geo.rbox(Vector3(3.4, 3.0, 0.07), 0.02, Mats.flat(Color("#9aa0a6"), 0.38, 1.0, {brushed = 0.5})), cap = Mats.flat(Color("#e8edf2"), 0.15, 1.0), at = Vector3(0, 3.1, 0), kind = "notch", narrow = true, depth = 1.6, n = 5, fx = "sparks", snd = ["plate", "tap_metal"], tilt = 0.0, cam = [Vector3(0, 3.6, 0), 32, -16, 9.5]}, true)
			var v := Rooms.model("bench_vice_01", 9.0)
			ex.add_child(v)
		"mail":
			P.merge({kind = "hit", n = 4, room = "grounds", fx = "sparks", snd = ["mail"], tilt = 50.0, at = Vector3(0, 6.0, 1.0), cam = [Vector3(0, 5.8, 0), 30, -8, 13.0]}, true)
			ex.add_child(torso_form(Mats.pbr("linen", {tri = 0.7})))
			P.rings = mail_rings()
			ex.add_child(P.rings)
		"armor":
			P.merge({kind = "hit", n = 3, room = "grounds", fx = "sparks", snd = ["plate", "stone_hit"], tilt = 50.0, at = Vector3(0, 6.1, 1.26), cam = [Vector3(0, 5.8, 0), 30, -8, 13.0]}, true)
			ex.add_child(torso_form(Mats.pbr("linen", {tri = 0.7})))
			ex.add_child(breastplate())
		"granite":
			P.merge({kind = "hit", n = 1, room = "grounds", fx = "stone", snd = ["stone_hit"], tilt = 25.0, at = Vector3(0.1, 4.3, 0.6), cam = [Vector3(0, 4.0, 0), 30, -14, 13.0]}, true)
			var b := Rooms.model("boulder_01", 4.4)
			b.position.y = 0.3
			ex.add_child(b)
		"spine":
			P.merge({kind = "hit", flip = true, n = 3, fx = "sparks", snd = ["tap_metal", "plate"], tilt = 0.0, at = Vector3(0, 1.6, 0), cam = [Vector3(0, 1.6, 0), 30, -16, 10.0]}, true)
			ex.add_child(Geo.node(Geo.rbox(Vector3(4.0, 1.6, 3.0), 0.12, Mats.pbr("iron", {tri = 0.8, metal = 0.85, tint = Color(1.3, 1.28, 1.25)})), null, Vector3(0, 0.8, 0)))
		"brass":
			P.merge({kind = "drive", n = 3, fx = "", snd = ["creak"], cam = [Vector3(0, 0.9, 0.2), 22, -18, 6.5], how = "Press down, then roll the edge along the rod"}, true)
			ex.add_child(Geo.node(Geo.rbox(Vector3(4.6, 0.5, 2.4), 0.05, Mats.pbr("oak", {tri = 0.5})), null, Vector3(0, 0.25, 0)))
			ex.add_child(Geo.cyl(0.15, 4.2, Mats.flat(Color("#d8a63f"), 0.22, 1.0), Vector3(0, 0.62, 0), Vector3(0, 0, PI / 2)))
		"pry":
			P.merge({kind = "drive", n = 3, fx = "chips", snd = ["creak", "wood_crack"], cam = [Vector3(0, 1.8, 0), 26, -14, 9.5], how = "Drag sideways to lever the tip out"}, true)
			ex.add_child(Geo.node(Geo.rbox(Vector3(4.0, 1.4, 2.2), 0.05, Mats.pbr("planks", {tri = 0.5, tint = Color(1.4, 1.2, 0.9)})), null, Vector3(0, 0.7, 0)))
		"flex":
			P.merge({kind = "drive", n = 1, fx = "", snd = ["creak"], cam = [Vector3(0, 3.6, 0), 18, -8, 13.0], how = "Drag sideways to bend it to 90°"}, true)
			var v := Rooms.model("bench_vice_01", 12.0)
			ex.add_child(v)
		"soak":
			P.merge({kind = "drive", n = 1, room = "grounds", fx = "water", snd = ["water_dunk", "drip"], cam = [Vector3(0, 3.0, 0), 24, -24, 15.0], how = "Drag down to lower it into the salt water"}, true)
			var b := Rooms.model("wooden_bucket_02", 8.5)
			b.scale = Vector3(1, 1.5, 1)
			ex.add_child(b)
			var liq := ShaderMaterial.new()
			liq.shader = Mats.shader("liquid")
			liq.set_shader_parameter("col", Color(0.30, 0.42, 0.42))
			liq.set_shader_parameter("clearness", 0.55)
			liq.set_shader_parameter("noise_tex", Mats.tex("noise"))
			var pm := PlaneMesh.new()
			pm.size = Vector2(4.2, 4.2); pm.subdivide_width = 40; pm.subdivide_depth = 40
			var dm := CylinderMesh.new()
			dm.top_radius = 2.2; dm.bottom_radius = 2.2; dm.height = 0.02; dm.radial_segments = 48; dm.rings = 1
			P.liquid = liq
			ex.add_child(Geo.node(dm, liq, Vector3(0, 3.75, 0)))
		"teardown":
			P.merge({kind = "drive", n = 1, fx = "sparks", snd = ["file", "sizzle"], cam = [Vector3(0, 0.6, 0), 0, -58, 9.0], how = "Swipe along the blade to section and etch it", light_name = "rake"}, true)
			P.snd = ["file"]
			ex.add_child(Geo.node(Geo.rbox(Vector3(11, 0.16, 5.5), 0.05, Mats.flat(Color("#26282b"), 0.8)), null, Vector3(0, 0.08, 0)))
		"shave":
			P.merge({kind = "drive", n = 3, fx = "", snd = ["brush"], cam = [Vector3(0, 1.1, 0), 20, -30, 7.5], how = "Sweep the edge along the arm"}, true)
			var f := func(t: float, a: float) -> Vector2:
				var k := lerpf(0.86, 0.60, smoothstep(0.1, 0.95, t)) + 0.05 * sin(t * 5.0)
				return Vector2(k * 0.86, k) * (1.0 + 0.02 * sin(a * 3.0))
			ex.add_child(Geo.node(lathe_x_mesh(f, -5.0, 5.0, 40, 40, inner(0, "#c98d6b", "#d59c7a", "#b87a5a", {scale = 0.35, rough = 0.55, thr = 0.4}), 0.72)))
			ex.add_child(Geo.node(Geo.rbox(Vector3(7, 0.12, 3), 0.05, Mats.pbr("linen", {tri = 0.6})), null, Vector3(0, 0.05, 0)))
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			var hm := CylinderMesh.new()
			hm.top_radius = 0.002; hm.bottom_radius = 0.0065; hm.height = 0.26; hm.radial_segments = 4; hm.rings = 1
			mm.mesh = hm
			mm.instance_count = 900
			var rg := RandomNumberGenerator.new()
			rg.seed = 5
			for i in 900:
				var x := rg.randf_range(-2.4, 2.4)
				var an := rg.randf_range(-0.8, 0.9)
				var t := (x + 5.0) / 10.0
				var r: Vector2 = f.call(t, an)
				var nn := Vector3(0, cos(an), sin(an))
				var up := (nn + Vector3(0.9, 0, 0.3) + Vector3(rg.randf_range(-0.3, 0.3), 0, rg.randf_range(-0.4, 0.4))).normalized()
				var sd := up.cross(Vector3.FORWARD).normalized()
				mm.set_instance_transform(i, Transform3D(Basis(sd, up, sd.cross(up)), Vector3(x, 0.72 + cos(an) * r.x, sin(an) * r.y) + up * 0.11))
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.material_override = Mats.flat(Color("#3a2214"), 0.7)
			P.hairs = mi
			ex.add_child(mi)
	return P

## A padded body on a post, for armour to hang on.
static func torso_form(mat: Material) -> Node3D:
	var n := Node3D.new()
	n.add_child(Geo.node(upright(func(t: float, _a: float) -> Vector2:
		var w := lerpf(1.45, 1.95, smoothstep(0.1, 0.65, t)) * sqrt(maxf(0.02, 1.0 - pow(smoothstep(0.72, 1.0, t), 2.2) * 0.93))
		return Vector2(w, w * 0.62), 3.2, 8.4, 40, 48, mat)))
	n.add_child(Geo.cyl(0.38, 0.9, Mats.pbr("oak", {tri = 0.5}), Vector3(0, 8.6, 0)))
	n.add_child(Geo.cyl(0.22, 3.4, Mats.pbr("oak", {tri = 0.5}), Vector3(0, 1.6, 0)))
	n.add_child(Geo.cyl(1.7, 0.25, Mats.pbr("oak", {tri = 0.4}), Vector3(0, 0.12, 0)))
	return n

static func _wrap(u: float, y: float, off: float) -> Vector3:
	var t := (y - 3.2) / 5.2
	var w := lerpf(1.45, 1.95, smoothstep(0.1, 0.65, t)) * sqrt(maxf(0.02, 1.0 - pow(smoothstep(0.72, 1.0, t), 2.2) * 0.93))
	return Vector3(sin(u) * (w + off), y, cos(u) * (w * 0.62 + off))

## Real rings, woven row over row.
static func mail_rings() -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var tm := TorusMesh.new()
	tm.outer_radius = 0.105; tm.inner_radius = 0.075; tm.rings = 14; tm.ring_segments = 6
	mm.mesh = tm
	var l: Array[Transform3D] = []
	var rows := 34
	for j in rows:
		var y := 3.6 + j * 0.128
		var cols := 62
		for i in cols:
			var u := lerpf(-1.75, 1.75, (i + (0.5 if j % 2 else 0.0)) / cols)
			var p := _wrap(u, y, 0.06)
			var nn := Vector3(sin(u), 0.0, cos(u) * 1.4).normalized()
			var b := Basis(Vector3.UP, atan2(nn.x, nn.z)) * Basis(Vector3.RIGHT, PI / 2 + (0.42 if j % 2 else -0.42))
			l.append(Transform3D(b, p))
	mm.instance_count = l.size()
	for i in l.size(): mm.set_instance_transform(i, l[i])
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = Mats.flat(Color("#a7adb4"), 0.32, 1.0)
	return mi

static func breastplate() -> Node3D:
	var n := Node3D.new()
	var mb := Geo.MB.new()
	var steel := Mats.flat(Color("#aeb4ba"), 0.26, 1.0, {brushed = 0.25})
	var p := PackedVector3Array()
	var uv := PackedVector2Array()
	for i in 49:
		for j in 33:
			var u := lerpf(-1.45, 1.45, i / 48.0)
			var y := lerpf(3.9, 8.0 - 0.7 * exp(-pow(u * 2.6, 2.0)) , j / 32.0)
			var q := _wrap(u, y, 0.12)
			q.z += 0.34 * exp(-pow(u * 1.5, 2.0)) * smoothstep(3.6, 5.6, y) * (1.0 - smoothstep(6.6, 8.2, y))
			p.append(q); uv.append(Vector2(u, y))
	mb.grid(p, uv, 48, 32, false, true)
	n.add_child(Geo.node(mb.commit(ArrayMesh.new(), steel)))
	var brass := Mats.metal("brass")
	for sg: float in [1.0, -1.0]:
		for k in 7:
			var y := lerpf(4.2, 7.4, k / 6.0)
			n.add_child(Geo.ball(Vector3.ONE * 0.075, brass, _wrap(sg * 1.36, y, 0.16)))
		n.add_child(Geo.node(Geo.rbox(Vector3(0.35, 0.10, 1.4), 0.03, Mats.pbr("leather", {tri = 1.0})), null, Vector3(sg * 1.2, 7.95, 0.35), Vector3(0.35, 0, 0)))
	for k in 5: n.add_child(Geo.node(Geo.wire(func(t: float): return _wrap(lerpf(-1.4, 1.4, t), 4.0 - k * 0.24, 0.16 + k * 0.05), func(_t): return 0.12, 30, 8, steel, 0.4)))
	return n

## Opens a V in the top of a beam at x, this deep. Returns [left, right, bridge]; bridge is null once it's through.
static func notch(mesh: Mesh, x: float, top: float, depth: float, full: float, half_w: float, cap: Material) -> Array:
	var y := top - depth
	var out := []
	var body := mesh
	var bridge: Mesh = null
	if depth < full - 0.001:
		var s := Geo.slice(mesh, Plane(Vector3.UP, y), cap)
		body = s[0]; bridge = s[1]
	if body == null: return [mesh, null, null]
	var k := half_w / maxf(0.01, depth)
	var nl := Vector3(1, k, 0).normalized()
	var nr := Vector3(-1, k, 0).normalized()
	var pt := Vector3(x, y, 0)
	out.append(Geo.slice(body, Plane(nl, nl.dot(pt)), cap)[1])
	out.append(Geo.slice(body, Plane(nr, nr.dot(pt)), cap)[1])
	out.append(bridge)
	return out
