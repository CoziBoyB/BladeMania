class_name Rooms
extends RefCounted
## Builds the furniture: showroom, smithy, grinder, kiln, tanks, bench and test ground. 1 unit = 100 mm.

static func floor_(n: String, y: float, scale := 0.12, tint := Color.WHITE, r0 := 18.0, r1 := 44.0) -> MeshInstance3D:
	var pm := PlaneMesh.new()
	pm.size = Vector2(120, 120)
	var m := ShaderMaterial.new()
	m.shader = Mats.shader("ground")
	m.set_shader_parameter("c", Mats.tex(n + "_c"))
	m.set_shader_parameter("nrm", Mats.tex(n + "_n"))
	m.set_shader_parameter("orm", Mats.tex(n + "_o"))
	m.set_shader_parameter("scale", scale)
	m.set_shader_parameter("tint", tint)
	m.set_shader_parameter("r0", r0)
	m.set_shader_parameter("r1", r1)
	var f := Geo.node(pm, m, Vector3(0, y, 0))
	f.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return f

static var _smith: Node

static func slot(n: String) -> Material:
	match n:
		"WroughtIron": return Mats.pbr("iron", {tri = 1.6, metal = 0.85, tint = Color(1.25, 1.2, 1.15), rough = 0.8, nrm = 0.3})
		"OakBark": return Mats.pbr("bark", {tri = 1.6})
		"LogEdgeWeathered", "Wood": return Mats.pbr("planks", {tri = 1.3})
		"BrownLeather": return Mats.pbr("leather", {tri = 2.0})
		"GreyBrick": return Mats.pbr("brick", {tri = 1.5, tint = Color(0.8, 0.78, 0.76)})
		"Stone", "Sandstone": return Mats.pbr("granite", {tri = 1.6, tint = Color(1.1, 1.05, 0.98)})
		"Coal": return Mats.pbr("coal", {tri = 3.0})
	return Mats.flat(Color(0.5, 0.5, 0.5))

## One piece of the smithy set, ten times bigger (metres → our units), with real materials.
static func smith(n: String) -> MeshInstance3D:
	if _smith == null: _smith = load("res://assets/models/smith.glb").instantiate()
	var src: MeshInstance3D = _smith.find_child(n, true, false)
	var m := MeshInstance3D.new()
	m.mesh = src.mesh
	for i in m.mesh.get_surface_count(): m.set_surface_override_material(i, slot(src.mesh.surface_get_material(i).resource_name))
	m.scale = Vector3.ONE * 10.0
	return m

static func model(n: String, scale := 10.0) -> Node3D:
	var s: Node3D = load("res://assets/models/" + n + ".glb").instantiate()
	var r := Node3D.new()
	s.scale = Vector3.ONE * scale
	r.add_child(s)
	return r

const ANVIL_TOP := 0.94

static func showroom() -> Node3D:
	var r := Node3D.new()
	r.add_child(floor_("floor", -7.0, 0.10, Color(0.55, 0.52, 0.5), 10.0, 30.0))
	return r

## Anvil with its face at y = 0, the forge behind it. meta: coals material, hearth position.
static func smithy() -> Node3D:
	var r := Node3D.new()
	var av := Node3D.new()
	av.position.y = -ANVIL_TOP
	for n in ["anvil", "anvil_bolts", "anvil_stand"]: av.add_child(smith(n))
	r.add_child(av)
	var fy := -6.4 - ANVIL_TOP
	r.add_child(floor_("floor", fy, 0.10, Color(0.8, 0.76, 0.72)))
	var fg := smith("forge")
	fg.position = Vector3(0, fy, -14.5)
	r.add_child(fg)
	var bed := PlaneMesh.new()
	bed.size = Vector2(9.5, 9.5)
	var cm := ShaderMaterial.new()
	cm.shader = Mats.shader("coals")
	cm.set_shader_parameter("c", Mats.tex("coal_c"))
	cm.set_shader_parameter("nrm", Mats.tex("coal_n"))
	cm.set_shader_parameter("glow", Mats.tex("coal_glow"))
	cm.set_shader_parameter("noise_tex", Mats.tex("noise"))
	cm.set_shader_parameter("at", Vector3(0, 0, -14.5))
	var b := Geo.node(bed, cm, Vector3(0, fy + 6.35, -14.5))
	r.add_child(b)
	r.set_meta("coals", cm)
	r.set_meta("hearth", Vector3(0, fy + 6.6, -14.0))
	var bl := smith("bellow")
	bl.position = Vector3(-13.5, fy, -15)
	bl.rotation.y = PI / 2
	r.add_child(bl)
	for q in [["wooden_barrels_01", Vector3(9.0, fy, -13.0), 0.0]]:
		var src := model(q[0])
		var g := src.get_child(0)
		for c in g.get_children():
			if not c.name.ends_with("barrel01"): c.queue_free()
			else: c.position = Vector3(-1.47, 0, 1.56)
		src.position = q[1]
		r.add_child(src)
	var bk := smith("bucket")
	bk.position = Vector3(5.2, fy, -2.6)
	r.add_child(bk)
	var x := 0
	for n in ["tong_a", "tong_b", "rake", "shovel"]:
		var t := smith(n)
		t.position = Vector3(-6.6 - x * 0.75, fy + 5.6, -9.4)
		x += 1
		r.add_child(t)
	var rail := CylinderMesh.new()
	rail.top_radius = 0.07; rail.bottom_radius = 0.07; rail.height = 4.4
	r.add_child(Geo.node(rail, slot("WroughtIron"), Vector3(-7.7, fy + 7.6, -9.6), Vector3(0, 0, PI / 2)))
	return r

static func _cylm(rad: float, h: float, mat: Material, pos: Vector3, rot := Vector3.ZERO, seg := 40, top := -1.0) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.bottom_radius = rad
	c.top_radius = rad if top < 0 else top
	c.height = h
	c.radial_segments = seg
	return Geo.node(c, mat, pos, rot)

## A 2×72-style belt grinder. The belt runs down past x=0,z=0 facing +z. meta: belt material, wheels.
static func grinder() -> Node3D:
	var r := Node3D.new()
	r.add_child(floor_("floor", -10.0, 0.10, Color(0.8, 0.76, 0.72)))
	var paint := Mats.flat(Color(0.10, 0.16, 0.20), 0.45, 0.3, {coat = 0.5})
	var st := Mats.metal("steel")
	var blk := Mats.metal("blackened")
	var belt := ShaderMaterial.new()
	belt.shader = Mats.shader("belt")
	belt.set_shader_parameter("noise_tex", Mats.tex("noise"))
	# belt path: wheel (top), wheel (bottom), drive (back); a flat platen between the front wheels
	var P := [[Vector2(-1.0, 3.2), 0.9], [Vector2(-1.0, -3.2), 0.9], [Vector2(-7.0, 0.0), 1.5]]
	var pts := PackedVector2Array()
	for i in 3:
		var a: Vector2 = P[i][0]
		var ra: float = P[i][1]
		var prev: Array = P[(i + 2) % 3]
		var nxt: Array = P[(i + 1) % 3]
		var a0 := _tan_ang(prev, P[i])
		var a1 := _tan_ang(P[i], nxt)
		while a1 > a0: a1 -= TAU
		for k in 13: pts.append(a + Vector2.from_angle(lerpf(a0, a1, k / 12.0)) * ra)
	var mb := Geo.MB.new()
	var pp := PackedVector3Array()
	var tuv := PackedVector2Array()
	var al := 0.0
	for i in pts.size() + 1:
		var q := pts[i % pts.size()]
		if i > 0: al += q.distance_to(pts[i - 1])
		for j in 3:
			pp.append(Vector3((j - 1) * 0.5, q.y, q.x + 0.1)); tuv.append(Vector2(al * 0.5, j * 0.25))
	mb.grid(pp, tuv, pts.size(), 2, false)
	r.add_child(Geo.node(mb.commit(ArrayMesh.new(), belt)))
	r.set_meta("belt", belt)
	var wheels := []
	for q in P:
		var w := Node3D.new()
		w.position = Vector3(0, q[0].y, q[0].x + 0.1)
		w.add_child(_cylm(q[1] - 0.03, 1.02, Mats.flat(Color(0.05, 0.05, 0.05), 0.7), Vector3.ZERO, Vector3(0, 0, PI / 2)))
		w.add_child(_cylm(q[1] * 0.75, 1.1, st, Vector3.ZERO, Vector3(0, 0, PI / 2)))
		w.add_child(_cylm(0.2, 1.4, blk, Vector3.ZERO, Vector3(0, 0, PI / 2), 6))
		for k in 5:
			var a := TAU * k / 5
			w.add_child(_cylm(q[1] * 0.14, 1.14, blk, Vector3(0, cos(a), sin(a)) * q[1] * 0.48, Vector3(0, 0, PI / 2), 16))
		r.add_child(w)
		wheels.append(w)
	r.set_meta("wheels", wheels)
	r.add_child(Geo.node(Geo.rbox(Vector3(1.1, 4.4, 0.25), 0.05, st), null, Vector3(0, 0, -0.18)))
	r.add_child(Geo.node(Geo.rbox(Vector3(0.5, 8.4, 0.9), 0.1, paint), null, Vector3(-0.95, 0, -1.2)))
	r.add_child(Geo.node(Geo.rbox(Vector3(0.6, 1.0, 7.4), 0.1, paint), null, Vector3(-0.95, 0, -3.8)))
	r.add_child(_cylm(1.7, 4.0, paint, Vector3(-3.1, 0, -6.9), Vector3(0, 0, PI / 2)))
	for k in 12: r.add_child(Geo.node(Geo.rbox(Vector3(2.8, 0.14, 0.16), 0.03, paint), null, Vector3(-3.2, cos(TAU * k / 12) * 1.75, -6.9 + sin(TAU * k / 12) * 1.75), Vector3(TAU * k / 12, 0, 0)))
	r.add_child(Geo.node(Geo.rbox(Vector3(4.2, 0.22, 1.4), 0.05, st), null, Vector3(0, -1.35, 0.95)))
	r.add_child(Geo.node(Geo.rbox(Vector3(9, 8, 11), 0.2, Mats.pbr("planks", {tri = 0.35})), null, Vector3(-1, -8.6, -4)))
	return r

static func _tan_ang(a: Array, b: Array) -> float:
	# Direction from each centre to the outer tangent line of two circles (belt going clockwise).
	var d: Vector2 = b[0] - a[0]
	return d.angle() + acos(clampf((a[1] - b[1]) / d.length(), -1, 1))

## Electric kiln with its door open towards +z. meta: glow material, light, screen label.
static func kiln() -> Node3D:
	var r := Node3D.new()
	r.add_child(floor_("floor", -8.0, 0.10, Color(0.8, 0.76, 0.72)))
	var br := Mats.pbr("brick", {tri = 0.42, tint = Color(1.5, 1.4, 1.25)})
	var glow := StandardMaterial3D.new()
	glow.albedo_texture = Mats.tex("brick_c")
	glow.albedo_color = Color(1.4, 1.3, 1.15)
	glow.normal_enabled = true
	glow.normal_texture = Mats.tex("brick_n")
	glow.uv1_triplanar = true
	glow.uv1_scale = Vector3.ONE * 0.42
	glow.roughness = 0.95
	glow.emission_enabled = true
	glow.emission = Color(1, 0.3, 0.05)
	glow.emission_energy_multiplier = 0.0
	var W := 6.0
	var H := 4.2
	var D := 12.0
	for q in [[Vector3(W + 3, 1.5, D), Vector3(0, H * 0.5 + 0.75, -D * 0.5)], [Vector3(W + 3, 1.5, D), Vector3(0, -H * 0.5 - 0.75, -D * 0.5)], [Vector3(1.5, H, D), Vector3(-W * 0.5 - 0.75, 0, -D * 0.5)], [Vector3(1.5, H, D), Vector3(W * 0.5 + 0.75, 0, -D * 0.5)]]:
		r.add_child(Geo.node(Geo.rbox(q[0], 0.06, br), null, q[1]))
	for q in [[Vector3(W, 0.1, D - 0.6), Vector3(0, H * 0.5 - 0.02, -D * 0.5 - 0.3)], [Vector3(W, 0.1, D - 0.6), Vector3(0, -H * 0.5 + 0.02, -D * 0.5 - 0.3)], [Vector3(0.1, H, D - 0.6), Vector3(-W * 0.5 + 0.02, 0, -D * 0.5 - 0.3)], [Vector3(0.1, H, D - 0.6), Vector3(W * 0.5 - 0.02, 0, -D * 0.5 - 0.3)], [Vector3(W, H, 0.1), Vector3(0, 0, -D + 0.5)]]:
		r.add_child(Geo.node(Geo.rbox(q[0], 0.02, glow), null, q[1]))
	var coil := StandardMaterial3D.new()
	coil.albedo_color = Color(0.2, 0.17, 0.15)
	coil.emission_enabled = true
	coil.emission = Color(1.0, 0.32, 0.05)
	coil.emission_energy_multiplier = 0.0
	for sg: float in [-1.0, 1.0]:
		for k in 4:
			var y := -1.4 + k * 0.93
			r.add_child(Geo.node(Geo.tube(func(t: float, a: float) -> Vector3:
				var w := t * TAU * 34.0
				return Vector3(sg * (W * 0.5 - 0.22) + cos(w) * 0.12 + cos(a) * 0.035, y + sin(w) * 0.12 + sin(a) * 0.035, -0.8 - t * (D - 2.0)), 340, 5, coil)))
	var case := Mats.flat(Color(0.34, 0.36, 0.38), 0.4, 0.7, {brushed = 0.4})
	for q in [[Vector3(W + 3.4, 0.3, D + 0.2), Vector3(0, H * 0.5 + 1.6, -D * 0.5)], [Vector3(0.3, H + 3.4, D + 0.2), Vector3(-W * 0.5 - 1.6, 0, -D * 0.5)], [Vector3(0.3, H + 3.4, D + 0.2), Vector3(W * 0.5 + 1.6, 0, -D * 0.5)]]:
		r.add_child(Geo.node(Geo.rbox(q[0], 0.08, case), null, q[1]))
	var door := Node3D.new()
	door.add_child(Geo.node(Geo.rbox(Vector3(W + 3.4, H + 3.2, 0.5), 0.1, case), null, Vector3(-W * 0.5 - 1.7, 0, 0.25)))
	door.add_child(Geo.node(Geo.rbox(Vector3(W - 0.2, H - 0.2, 0.8), 0.1, br), null, Vector3(-W * 0.5 - 1.7, 0, -0.3)))
	door.position = Vector3(W * 0.5 + 1.8, 0, 0.1)
	door.rotation.y = deg_to_rad(118)
	r.add_child(door)
	r.set_meta("door", door)
	for sg: float in [-1.0, 1.0]:
		for z: float in [-3.0, -7.5]: r.add_child(Geo.node(Geo.rbox(Vector3(0.45, 1.0, 0.9), 0.06, br), null, Vector3(sg * 0.0, -H * 0.5 + 0.5, z if sg < 0 else z - 0.0)))
	var L := OmniLight3D.new()
	L.position = Vector3(0, 0.4, -3.0)
	L.omni_range = 12.0
	L.light_energy = 0.0
	r.add_child(L)
	r.set_meta("glow", glow); r.set_meta("coil", coil); r.set_meta("light", L)
	r.add_child(Geo.node(Geo.rbox(Vector3(11, 3, 13.5), 0.1, Mats.metal("blackened")), null, Vector3(0, -5.8, -5.5)))
	return r

## Round tank, liquid level at y = 0, tall enough for the blade. meta: liquid material.
static func tank(kind: String, col: Color, clearness: float, rad := 2.3, depth := 11.0) -> Node3D:
	var r := Node3D.new()
	r.add_child(floor_("floor", -depth, 0.10, Color(0.8, 0.76, 0.72)))
	var m: Material
	match kind:
		"air": m = Mats.metal("blackened")
		"glass": m = Mats.flat(Color(0.75, 0.85, 0.85), 0.06, 0.0, {alpha = 0.25, both = true})
		"salt": m = Mats.pbr("rusty", {tri = 0.5, metal = 0.6})
		"cold": m = Mats.flat(Color(0.86, 0.88, 0.90), 0.3, 0.6, {brushed = 0.3})
		_: m = Mats.pbr("plate", {tri = 0.4, metal = 0.8, tint = Color(0.55, 0.62, 0.68)})
	var prof := [Vector2(rad * 0.96, -depth), Vector2(rad, -depth + 0.1), Vector2(rad, -depth * 0.66), Vector2(rad * 1.03, -depth * 0.65), Vector2(rad, -depth * 0.64), Vector2(rad, -depth * 0.33), Vector2(rad * 1.03, -depth * 0.32), Vector2(rad, -depth * 0.31), Vector2(rad, 0.9), Vector2(rad * 1.05, 0.95), Vector2(rad * 1.05, 1.08), Vector2(rad * 0.99, 1.1), Vector2(rad * 0.95, 1.05), Vector2(rad * 0.95, -depth + 0.4)]
	var mb := Geo.MB.new()
	for i in prof.size() - 1:
		var p := PackedVector3Array()
		var t := PackedVector2Array()
		for q in [prof[i], prof[i + 1]]:
			for j in 49: p.append(Vector3(cos(TAU * j / 48) * q.x, q.y, sin(TAU * j / 48) * q.x)); t.append(Vector2(j / 48.0 * rad * 6.0, q.y))
		mb.grid(p, t, 1, 48, false, true)
	r.add_child(Geo.node(mb.commit(ArrayMesh.new(), m)))
	var pm := PlaneMesh.new()
	pm.size = Vector2(rad, rad) * 1.92
	var lq := ShaderMaterial.new()
	lq.shader = Mats.shader("liquid")
	lq.set_shader_parameter("noise_tex", Mats.tex("noise"))
	lq.set_shader_parameter("col", col)
	lq.set_shader_parameter("clearness", clearness)
	var disc := Geo.MB.new()
	var pp := PackedVector3Array()
	var tt := PackedVector2Array()
	for i in 13:
		for j in 41:
			var a := TAU * j / 40
			pp.append(Vector3(cos(a), 0, sin(a)) * rad * 0.955 * i / 12.0); tt.append(Vector2(cos(a), sin(a)) * i / 12.0)
	disc.grid(pp, tt, 12, 40, true, true)
	var s := Geo.node(disc.commit(ArrayMesh.new(), lq))
	s.visible = kind != "air"
	r.add_child(s)
	r.set_meta("liquid", lq)
	return r

## Workbench with its top at y = 0.
static func bench(top := "planks") -> Node3D:
	var r := Node3D.new()
	r.add_child(floor_("floor", -9.0, 0.10, Color(0.8, 0.76, 0.72)))
	r.add_child(Geo.node(Geo.rbox(Vector3(26, 0.8, 11), 0.08, Mats.pbr(top, {tri = 0.3, tint = Color(1.25, 1.0, 0.78)})), null, Vector3(0, -0.4, -1)))
	for x: float in [-11.5, 11.5]: r.add_child(Geo.node(Geo.rbox(Vector3(1, 8.2, 9), 0.08, Mats.pbr("planks", {tri = 0.3, tint = Color(0.7, 0.66, 0.62)})), null, Vector3(x, -4.9, -1)))
	_backwall(r, -9.0)
	return r

## Test ground: worn planks, a block to chop on and daylight.
static func grounds() -> Node3D:
	var r := Node3D.new()
	r.add_child(floor_("planks", 0.0, 0.055, Color(0.80, 0.70, 0.60), 26.0, 60.0))
	_backwall(r, 0.0)
	return r

## The yard wall behind the tests, with its clutter.
static func _backwall(r: Node3D, y: float) -> void:
	var W := Node3D.new()
	W.position = Vector3(-6, y, -17)
	W.rotation.y = deg_to_rad(28)
	r.add_child(W)
	W.add_child(Geo.node(Geo.rbox(Vector3(64, 5.0, 1.0), 0.05, Mats.pbr("brick", {tri = 0.14, tint = Color(0.86, 0.78, 0.72)})), null, Vector3(0, 2.5, 0)))
	W.add_child(Geo.node(Geo.rbox(Vector3(64, 14, 0.7), 0.05, Mats.pbr("planks", {tri = 0.11, tint = Color(0.72, 0.58, 0.46)})), null, Vector3(0, 12, -0.1)))
	for i in 9: W.add_child(Geo.node(Geo.rbox(Vector3(0.9, 19, 0.9), 0.08, Mats.pbr("oak", {tri = 0.2, tint = Color(0.62, 0.50, 0.42)})), null, Vector3(-28 + i * 7.0, 9.5, 0.6)))
	var put := func(n: String, p: Vector3, ry: float, s := 10.0) -> void:
		var m := model(n, s)
		m.position = p
		m.rotation.y = ry
		W.add_child(m)
	put.call("barrel_stove", Vector3(-9.0, 0, 3.4), 0.4)
	put.call("wooden_bucket_02", Vector3(-4.2, 0, 3.6), 0.8, 8.0)
	put.call("worn_metal_rack", Vector3(9.5, 0, 2.2), 0.0)
	put.call("metal_tool_chest", Vector3(1.5, 0, 2.6), -0.3)
	put.call("lantern_01", Vector3(1.6, 3.5, 2.6), 0.2, 9.0)
