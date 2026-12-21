class_name Pieces
extends Node3D
## Whatever is being cut: the part that stays put, and every piece that has come off it.

var held: MeshInstance3D
var cap: Material
var axis := "x"
var hold := "low"
var P: Dictionary
var floor_y := 0.0
var full := Vector2.ZERO # extent along the axis when whole
var bodies: Array[RigidBody3D] = []
var notch_at := INF
var notch_k := 0.0
var parts: Array = []

func setup(p: Dictionary, ground: float) -> void:
	P = p; floor_y = ground
	cap = p.get("cap"); axis = p.axis; hold = p.hold
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var wb := WorldBoundaryShape3D.new()
	wb.plane = Plane(Vector3.UP, 0)
	cs.shape = wb
	sb.add_child(cs)
	sb.position.y = floor_y
	add_child(sb)
	if p.has("mesh"): fresh()

func ax() -> int: return 0 if axis == "x" else 1

func fresh() -> void:
	if held: held.queue_free()
	for q in parts: q.queue_free()
	parts = []
	notch_at = INF
	held = Geo.node(P.mesh, null, P.get("at", Vector3.ZERO))
	add_child(held)
	full = extent()

func extent() -> Vector2:
	if held == null or held.mesh == null: return Vector2.ZERO
	var b := held.mesh.get_aabb()
	return Vector2(b.position[ax()], b.end[ax()]) + Vector2.ONE * held.position[ax()]

## Cuts what's left with this plane (world space). Returns the piece that came off, or null.
func cut(pl: Plane, push: Vector3) -> RigidBody3D:
	var lp := Plane(pl.normal, pl.d - pl.normal.dot(held.position))
	var s := Geo.slice(held.mesh, lp, cap)
	if s[0] == null or s[1] == null: return null
	var c0: float = s[0].get_aabb().get_center()[ax()]
	var c1: float = s[1].get_aabb().get_center()[ax()]
	var keep := 0 if (c0 < c1) == (hold == "low") else 1
	held.mesh = s[keep]
	return loose(s[1 - keep], held.position, push, pl.normal)

## Turns a mesh into something that falls.
func loose(m: Mesh, at: Vector3, push: Vector3, spin := Vector3.ZERO, mat: Material = null) -> RigidBody3D:
	var b := RigidBody3D.new()
	b.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_ON
	var c := m.get_aabb().get_center()
	var mi := Geo.node(m, mat, -c)
	b.add_child(mi)
	var sh := CollisionShape3D.new()
	sh.shape = m.create_convex_shape(true, true)
	sh.position = -c
	b.add_child(sh)
	b.position = at + c
	b.mass = 1.0
	b.linear_damp = 1.5 if P.get("light", false) else 0.1
	b.angular_damp = 1.2
	b.gravity_scale = 0.35 if P.get("light", false) else 1.0
	var pm := PhysicsMaterial.new()
	pm.friction = 0.9; pm.bounce = 0.12
	b.physics_material_override = pm
	add_child(b)
	b.linear_velocity = push
	b.angular_velocity = spin.cross(Vector3.UP) * 0.6 + Vector3(randf_range(-1, 1), randf_range(-1, 1), randf_range(-1, 1)) * push.length() * 0.18
	bodies.append(b)
	while bodies.size() > 14:
		var o: RigidBody3D = bodies.pop_front()
		if is_instance_valid(o): o.queue_free()
	return b

## Deepens the V. k 0..1 of the beam's depth. At 1 the beam falls in two.
func chop(x: float, k: float) -> void:
	if notch_at == INF: notch_at = clampf(x, -1.2, 1.2)
	notch_k = k
	var hgt: float = P.mesh.get_aabb().size.y
	var d: float = P.depth * clampf(k, 0.02, 1.0)
	var s := Props.notch(P.mesh, notch_at - held.position.x, hgt * 0.5, minf(d, hgt), hgt, 0.035 if P.get("narrow", false) else maxf(0.05, d * 0.55), cap)
	for q in parts: q.queue_free()
	parts = []
	held.visible = false
	if s[2] == null and s[1] != null:
		for i in 2: loose(s[i], held.position, Vector3((1 if i else -1) * 0.6, 0.2, 0), Vector3(0, 0, 0))
		P.severed = true
	else:
		for m in s:
			if m: 
				var q := Geo.node(m, null, held.position)
				add_child(q)
				parts.append(q)

## A dark cut that didn't go through.
func scar(at: Vector3, d: Vector3, ln: float, col := Color(0.05, 0.03, 0.02), w := 0.02) -> void:
	var m := Geo.ball(Vector3(0.03, ln * 0.5, w), Mats.flat(col, 0.9), at, 12)
	m.basis = Basis(Vector3(0, 0, 1), atan2(-d.x, d.y)) * Basis.from_scale(Vector3(w, ln * 0.5, 0.05))
	add_child(m)
