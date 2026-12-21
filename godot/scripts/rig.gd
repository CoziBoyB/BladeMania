class_name Rig
extends Node3D
## The blade in an unseen hand: poses it so its edge meets a point, swings it, and leaves a streak of light behind it.

var node: BladeNode
var trail: MeshInstance3D
var im: ImmediateMesh
var pts: Array = []
var trailing := false
var P0 := Vector3.ZERO # the point on the edge that does the work (blade space)
var B0 := Vector3.ZERO # same place on the spine
var tw: Tween

func setup(view: Dictionary) -> void:
	node = BladeNode.new()
	add_child(node)
	show_view(view)
	im = ImmediateMesh.new()
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.vertex_color_use_as_albedo = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	trail = Geo.node(im, m)
	trail.top_level = true
	trail.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(trail)

func show_view(v: Dictionary) -> void:
	node.show_blade(v)
	var u := 0.5 if node.shape.is_axe else (0.55 if node.length < 3.0 else 0.66)
	P0 = (node.at(u, 1.0, 0) + node.at(u, 1.0, 1)) * 0.5
	B0 = (node.at(u, 0.0, 0) + node.at(u, 0.0, 1)) * 0.5

func is_axe() -> bool: return node.shape.is_axe
## How far the grip reaches back from the working point.
func reach() -> float: return P0.x + 3.0

## Edge at c, travelling along d, blade pointing along a.
func pose(c: Vector3, d: Vector3, a := Vector3(0, -0.05, -1), flip := false) -> Transform3D:
	d = d.normalized()
	a = (a - d * a.dot(d)).normalized()
	var y := d if flip else -d
	var b := Basis(a, y, a.cross(y))
	return Transform3D(b, c - b * (B0 if flip else P0))

func go(t: Transform3D, s: float, trans := Tween.TRANS_SINE, ease_ := Tween.EASE_IN_OUT) -> Tween:
	if tw: tw.kill()
	var a := node.transform
	if s <= 0.0:
		node.transform = t
		tw = null
		return null
	tw = create_tween()
	tw.tween_method(func(k: float): node.transform = a.interpolate_with(t, k), 0.0, 1.0, s).set_trans(trans).set_ease(ease_)
	return tw

func _process(_dt: float) -> void:
	if trailing:
		var g := node.transform
		var a0: Vector3 = node.at(0.12, 1.0, 0)
		var a1: Vector3 = node.at(0.97, 1.0, 0)
		pts.push_front([g * a0, g * a1])
	elif not pts.is_empty(): pts.pop_back()
	if pts.size() > 12: pts.resize(12)
	im.clear_surfaces()
	if pts.size() < 3: return
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for i in pts.size():
		var k := 1.0 - i / float(pts.size() - 1)
		im.surface_set_color(Color(0.55, 0.75, 1.0, 1.0) * (k * k * 0.22))
		im.surface_add_vertex(pts[i][0])
		im.surface_set_color(Color(0.9, 0.95, 1.0, 1.0) * (k * k * 0.5))
		im.surface_add_vertex(pts[i][1])
	im.surface_end()

## Snaps the blade: the far part becomes a loose body.
func snap_off(pieces: Node3D, view: Dictionary) -> void:
	node.show_blade(view)
	if node.tip_piece == null: return
	var t := node.tip_piece
	var g := node.global_transform
	node.remove_child(t)
	var b := RigidBody3D.new()
	b.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_ON
	var c := t.mesh.get_aabb().get_center()
	t.position = -c
	b.add_child(t)
	var sh := CollisionShape3D.new()
	sh.shape = t.mesh.create_convex_shape(true, true)
	sh.position = -c
	b.add_child(sh)
	pieces.add_child(b)
	b.global_transform = g * Transform3D(Basis(), c)
	b.linear_velocity = Vector3(randf_range(-4, 4), 7, 3)
	b.angular_velocity = Vector3(randf_range(-9, 9), 6, randf_range(-12, 12))
	node.tip_piece = null
