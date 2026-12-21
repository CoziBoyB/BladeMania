class_name Dummy
extends Node3D
## The ballistic-gel figure: see-through gel over bones, organs and blood vessels. It takes cuts where they land,
## loses limbs, bleeds, sways, and can be dressed. Everything is drawn at ten times metres.

const S := 10.0
const MAXW := 10
const ORG := {brain = "#d9a3a0", lungL = "#c96f74", lungR = "#c96f74", heart = "#8f1417", liver = "#5b1a14", stomach = "#c98a6a", kidneyL = "#6e211c", kidneyR = "#6e211c", gut = "#c78478", windpipe = "#e6d3c4"}
const VIEWS := {"upper": [Vector3(0, 14.5, 0), -5.0, 20.0], "whole": [Vector3(0, 9.4, 0), -6.0, 34.0], "head": [Vector3(0, 17.2, 0), -4.0, 8.5], "neck": [Vector3(0, 15.6, 0), -4.0, 7.5], "chest": [Vector3(0, 13.4, 0), -6.0, 9.5], "belly": [Vector3(0, 11.0, 0), -6.0, 8.5], "arms": [Vector3(2.4, 12.6, 0), -6.0, 9.5], "legs": [Vector3(0, 5.6, 0), -8.0, 13.0]}

var body: Node3D
var parts := {} # name → MeshInstance3D
var gel: ShaderMaterial
var cloth := {} # name → material
var outfit := "bare"
var wounds: Array = [] # {pos, w, dir, h, age, flow, open, part}
var tilt := Vector2.ZERO
var tv := Vector2.ZERO
var gone := {} # parts cut off
var bodies: Array = []
var pool: MeshInstance3D
var pool_r := 0.0
var bleeding := 0.0 # ml/min
var lost := 0.0
var jet_t := 0.0

func _init() -> void:
	var src: Node = load("res://assets/models/dummy.glb").instantiate()
	body = Node3D.new()
	body.scale = Vector3.ONE * S
	add_child(body)
	gel = ShaderMaterial.new()
	gel.shader = Mats.shader("gel")
	gel.set_shader_parameter("noise_tex", Mats.tex("noise"))
	for m in src.find_children("*", "MeshInstance3D", true, false):
		var n: String = m.name
		var mi := MeshInstance3D.new()
		mi.mesh = m.mesh
		mi.transform = m.transform
		mi.name = n
		if n.begins_with("gel_"): mi.material_override = gel; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		elif n.begins_with("bone_"): mi.material_override = Props.inner(0, "#e3d6b8", "#f3ead4", "#a98f64", {scale = 6.0, thr = 0.45, rough = 0.5})
		elif n.begins_with("ves_"): mi.material_override = Mats.flat(Color("#a5161a"), 0.25, 0.0, {coat = 0.6})
		else: mi.material_override = Mats.flat(Color(ORG.get(n.trim_prefix("org_"), "#a55")), 0.28, 0.0, {coat = 0.7})
		if not n.begins_with("gel_"): mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		body.add_child(mi)
		parts[n] = mi
	src.free()
	_stand()
	colours()

func _stand() -> void:
	var iron := Mats.metal("blackened")
	add_child(Geo.cyl(3.0, 0.3, iron, Vector3(0, -0.10, -0.6), Vector3.ZERO, 2.7, 48))
	add_child(Geo.cyl(0.22, 13.2, iron, Vector3(0, 6.6, -2.5)))
	for y: float in [9.6, 13.0]:
		add_child(Geo.cyl(0.13, 1.5, iron, Vector3(0, y, -1.8), Vector3(PI / 2, 0, 0)))
		add_child(Geo.node(Geo.rbox(Vector3(1.7, 0.42, 0.16), 0.05, iron), null, Vector3(0, y, -1.18)))
	pool = Geo.node(null, null, Vector3(0, 0.07, 0.3))
	var pm := CylinderMesh.new()
	pm.top_radius = 1.0; pm.bottom_radius = 1.0; pm.height = 0.01; pm.radial_segments = 40; pm.rings = 1
	pool.mesh = pm
	pool.scale = Vector3(0.01, 1, 0.01)
	pool.visible = false
	add_child(pool)

func colours() -> void:
	var c := Cfg.blood()
	for m in [gel] + cloth.values():
		m.set_shader_parameter("blood_col", c)
		m.set_shader_parameter("gore", 1.0 if Cfg.gore() else 0.0)
	pool.material_override = Mats.flat(Color(c.r, c.g, c.b), 0.06, 0.0, {coat = 1.0})

func xray(on: bool) -> void:
	for n in parts: if n.begins_with("fit_"): parts[n].visible = not on
	create_tween().tween_method(func(x: float): gel.set_shader_parameter("clear_", x), float(gel.get_shader_parameter("clear_") if gel.get_shader_parameter("clear_") != null else 0.0), 1.0 if on else 0.0, 0.4)

## Dresses the dummy: bare, leather, gambeson or mail (worn over a gambeson, like the engine has it).
func dress(o: String) -> void:
	outfit = o
	for n in parts.keys():
		if n.begins_with("fit_"): parts[n].queue_free(); parts.erase(n)
	cloth.clear()
	var kinds: Array = {"leather": [[0, 0.007]], "gambeson": [[1, 0.013]], "mail": [[1, 0.009], [2, 0.017]]}.get(o, [])
	for k in kinds:
		for base in ["torso", "armL", "armR", "legL", "legR"]:
			if gone.has(base): continue
			var m := ShaderMaterial.new()
			m.shader = Mats.shader("cloth")
			m.set_shader_parameter("kind", k[0]); m.set_shader_parameter("grow", k[1])
			m.set_shader_parameter("noise_tex", Mats.tex("noise"))
			m.set_shader_parameter("c", Mats.tex("leather_c" if k[0] == 0 else "linen_c"))
			m.set_shader_parameter("nrm", Mats.tex("leather_n" if k[0] == 0 else "linen_n"))
			m.set_shader_parameter("is_arm", base.begins_with("arm"))
			m.set_shader_parameter("arm_end", 1.04 if k[0] < 2 else 1.22)
			m.set_shader_parameter("hem", 0.12 if base.begins_with("leg") else 0.5)
			m.set_shader_parameter("neck", 1.505)
			var mi := MeshInstance3D.new()
			mi.mesh = parts["gel_" + base].mesh
			mi.transform = parts["gel_" + base].transform
			mi.material_override = m
			var nm := "fit_%s_%d" % [base, k[0]]
			body.add_child(mi)
			parts[nm] = mi
			cloth[nm] = m
	colours()
	_push()

# ---------------------------------------------------------------- aiming

## Where a ray from the camera meets the gel. {pos, normal: object space (metres), part, zone} or {}.
func pick(from: Vector3, dir: Vector3) -> Dictionary:
	var inv := body.global_transform.affine_inverse()
	var best := {}
	var bd := INF
	for n in ["torso", "armL", "armR", "legL", "legR"]:
		if gone.has(n + "_all"): continue
		var mi: MeshInstance3D = parts["gel_" + n]
		if mi.mesh == null: continue
		var tm := _tri(mi.mesh)
		var li := mi.transform.affine_inverse() * inv
		var h: Dictionary = tm.intersect_ray(li * from, (li.basis * dir).normalized())
		if h.is_empty(): continue
		var p: Vector3 = mi.transform * h.position
		var d := (body.global_transform * p).distance_to(from)
		if d < bd:
			bd = d
			best = {pos = p, normal = h.normal, part = n}
	if not best.is_empty(): best.zone = zone_of(best.pos, best.part)
	return best

var _tris := {}
func _tri(m: Mesh) -> TriangleMesh:
	if not _tris.has(m): _tris[m] = m.generate_triangle_mesh()
	return _tris[m]

static func zone_of(p: Vector3, part: String) -> String:
	if part.begins_with("arm"):
		if p.y > 1.43: return "shoulder"
		return "arm" if p.y > 1.225 else "forearm"
	if part.begins_with("leg"): return "thigh" if p.y > 0.55 else "shin"
	if p.y > 1.625: return "head"
	if p.y > 1.51: return "neck"
	if p.y > 1.42 and absf(p.x) > 0.115: return "shoulder"
	return "chest" if p.y > 1.21 else "belly"

const SPOT := {"head": Vector3(0.0, 1.76, 0.0), "neck": Vector3(0.012, 1.555, 0.0), "chest": Vector3(0.025, 1.36, 0.0), "belly": Vector3(0.0, 1.10, 0.0), "shoulder": Vector3(0.150, 1.475, 0.0),
	"arm": Vector3(0.245, 1.34, 0.0), "forearm": Vector3(0.345, 1.11, 0.0), "thigh": Vector3(0.115, 0.80, 0.0), "shin": Vector3(0.15, 0.36, 0.0)}

## A sensible place to hit a zone from the front, for the buttons and the automatic run.
func spot(zone: String) -> Dictionary:
	var c: Vector3 = SPOT[zone]
	for sx: float in ([1.0, -1.0] if c.x > 0.05 else [1.0]):
		for dy: float in [0.0, 0.02, -0.02, 0.04, -0.05]:
			var from := body.global_transform * Vector3(c.x * sx, c.y + dy, 0.8)
			var h := pick(from, body.global_transform.basis * Vector3(0, 0, -1))
			if not h.is_empty() and h.zone == zone: return h
	return {}

func world(p: Vector3) -> Vector3: return body.global_transform * p

# ---------------------------------------------------------------- damage

func wound(pos: Vector3, nrm: Vector3, dir: Vector3, half: float, w: float, flow: float, through_outfit: bool, part: String, gelled := true) -> void:
	wounds.append({pos = pos, n = nrm.normalized(), dir = dir.normalized(), h = half, w = w if gelled else 0.0, age = 0.0, flow = flow, open = through_outfit, part = part, gel = gelled})
	if wounds.size() > MAXW: wounds.pop_front()
	bleeding += flow
	_push()

func _push() -> void:
	var a := []; var b := []; var c := []; var g := []; var o := []
	for w in wounds:
		a.append(Vector4(w.pos.x, w.pos.y, w.pos.z, w.w)); b.append(Vector4(w.dir.x, w.dir.y, w.dir.z, w.h)); c.append(Vector4(w.n.x, w.n.y, w.n.z, 0)); g.append(w.age if w.gel else 0.0); o.append(1.0 if w.open else 0.0)
	while a.size() < MAXW: a.append(Vector4(0, -9, 0, 0)); b.append(Vector4(1, 0, 0, 0.001)); c.append(Vector4(0, 0, 1, 0)); g.append(0.0); o.append(0.0)
	var gn := wounds.size()
	gel.set_shader_parameter("wa", a); gel.set_shader_parameter("wb", b); gel.set_shader_parameter("wc", c); gel.set_shader_parameter("age", PackedFloat32Array(g)); gel.set_shader_parameter("wn", gn)
	for m in cloth.values():
		m.set_shader_parameter("wa", a); m.set_shader_parameter("wb", b); m.set_shader_parameter("wc", c); m.set_shader_parameter("open", PackedFloat32Array(o)); m.set_shader_parameter("wn", gn)

func knock(v: Vector2) -> void: tv += v

## Takes off the head or a limb along a plane (object space, metres). far: a point on the part that should fall.
func sever(part: String, pl: Plane, far: Vector3, push: Vector3, holder: Node3D) -> RigidBody3D:
	var names := []
	if part == "torso": names = ["gel_torso", "bone_torso", "bone_skull", "ves_torso", "org_brain", "org_windpipe"]
	else: names = ["gel_" + part, "bone_" + part, "ves_" + part]
	for n in parts.keys():
		if n.begins_with("fit_" + part): names.append(n)
	var up := pl.is_point_over(far)
	var chunk := Node3D.new()
	var gel_mesh: Mesh = null
	var cap := Props.inner(0, "#8d1a18", "#e0b48c", "#4a0a0a", {scale = 5.0, thr = 0.5, wet = 0.8}) if Cfg.gore() else Props.inner(0, "#d99a55", "#efc48a", "#b87a3c", {scale = 5.0, thr = 0.5, wet = 0.6})
	var bcap := Props.inner(0, "#c9a070", "#f0e2c4", "#8a2a1c", {scale = 14.0, thr = 0.42})
	for n in names:
		var mi: MeshInstance3D = parts.get(n)
		if mi == null or mi.mesh == null: continue
		var inv := mi.transform.affine_inverse()
		var lp := inv * pl
		var s := Geo.slice(mi.mesh, lp, null if n.begins_with("fit_") else (bcap if n.begins_with("bone") else cap))
		var off: Mesh = s[0] if up else s[1]
		var stay: Mesh = s[1] if up else s[0]
		if off == null: continue
		# the override would paint the cut face like the skin, so move it onto the surfaces themselves
		for pair in [[off, null], [stay, mi]]:
			var m: Mesh = pair[0]
			if m == null: continue
			for k in m.get_surface_count():
				if m.surface_get_material(k) != cap and m.surface_get_material(k) != bcap: m.surface_set_material(k, mi.material_override if mi.material_override else mi.mesh.surface_get_material(k))
		var c := MeshInstance3D.new()
		c.mesh = off
		c.transform = mi.transform
		chunk.add_child(c)
		if n.begins_with("gel"): gel_mesh = off
		mi.mesh = stay
		mi.material_override = null
		if stay == null: mi.visible = false
	if gel_mesh == null: chunk.free(); return null
	gone[part if part != "torso" else "head"] = true
	var b := RigidBody3D.new()
	b.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_ON
	var ctr: Vector3 = parts["gel_" + part].transform * gel_mesh.get_aabb().get_center()
	chunk.scale = Vector3.ONE * S
	chunk.position = -ctr * S
	b.add_child(chunk)
	var sh := CollisionShape3D.new()
	var pts: PackedVector3Array = (gel_mesh.create_convex_shape(true, true) as ConvexPolygonShape3D).points
	for i in pts.size(): pts[i] = (parts["gel_" + part].transform * pts[i] - ctr) * S
	var cv := ConvexPolygonShape3D.new()
	cv.points = pts
	sh.shape = cv
	b.add_child(sh)
	b.mass = 4.0
	b.angular_damp = 0.8
	holder.add_child(b)
	b.global_transform = Transform3D(global_transform.basis, body.global_transform * ctr)
	b.linear_velocity = push
	b.angular_velocity = Vector3(randf_range(-2, 2), randf_range(-2, 2), -push.x * 0.8)
	bodies.append(b)
	return b

func fresh() -> void:
	for b in bodies: if is_instance_valid(b): b.queue_free()

func tick(dt: float, st: Stage) -> void:
	tv += (-tilt * 46.0 - tv * 3.4) * dt
	tilt += tv * dt
	body.rotation = Vector3(tilt.y, 0, -tilt.x)
	jet_t += dt
	var pulse := pow(maxf(0.0, sin(jet_t * 7.5)), 3.0)
	var moved := false
	for w in wounds:
		if w.gel and w.age < 12.0: w.age += dt * (0.4 + minf(1.5, w.flow / 500.0)); moved = true
	if moved: _push()
	if not Cfg.gore() or bleeding <= 0: return
	var tank := maxf(0.0, 1.0 - lost / 5000.0)
	lost = minf(5000.0, lost + bleeding * dt / 60.0 * 5.0) # time runs fast here
	if wounds.is_empty() or tank <= 0.02: return
	var worst = null
	for w in wounds: if worst == null or w.flow > worst.flow: worst = w
	if worst.flow > 100.0:
		var p := world(worst.pos)
		var n := (p - Vector3(0, p.y, -0.2)).normalized()
		st.stream("blood", p, (n + Vector3(0, 0.25, 0)).normalized(), tank * clampf(worst.flow / 2500.0, 0.10, 0.9) * (0.25 + pulse), Cfg.blood())
	pool_r = minf(4.2, pool_r + dt * 0.12 * sqrt(bleeding / 400.0) * tank)
	pool.visible = pool_r > 0.1
	pool.scale = Vector3(pool_r, 1, pool_r * 0.8)
