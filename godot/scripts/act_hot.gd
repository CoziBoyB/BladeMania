class_name ActHot
extends Act
## Shared by every step done in the fire: work on the anvil, coals behind it, tongs and a hammer.

const BILLET_MM := 10.0
var room: Node3D
var hearth := Vector3.ZERO
var T := 20.0
var heating := false
var thick := BILLET_MM
var in_fire := 0.0 # 0 on the anvil … 1 in the coals
var holder: Node3D # moves between anvil and fire
var billet: BilletNode
var blade: BladeNode
var hammer: Node3D
var ham_rest := Vector3(1.75, 0.55, 1.9)
var rest_y := 0.15
var view := [Vector3(0, 0.1, 0), 0.0, -46.0, 6.6]
var heat_rate := 10.0
var cool_rate := 3.0
var forge_c := 1400.0
var heat_b: Button
var busy := false
var tongs: Node3D

func smithy() -> void:
	room = st.use_set("smithy", Rooms.smithy)
	st.light("forge")
	hearth = room.get_meta("hearth")
	st.fire.position = hearth + Vector3(0, 2.2, 0.8)
	holder = Node3D.new()
	tools.add_child(holder)
	hammer = Node3D.new()
	var h := Rooms.smith("hammer_b")
	# the model stands head-up; lay it so its face is at the pivot and the handle comes toward the viewer
	h.position = Vector3(0, 0.62, 1.25)
	h.rotation = Vector3(-PI / 2, PI / 2, 0)
	h.rotation_order = EULER_ORDER_XYZ
	hammer.add_child(h)
	hammer.position = ham_rest
	hammer.rotation = Vector3(0.6, -0.35, 0)
	tools.add_child(hammer)
	st.look(view[0], view[1], view[2], view[3])

func put_billet() -> void:
	billet = BilletNode.new()
	billet.rotation.x = -PI / 2
	holder.add_child(billet)
	billet.colours(f.blade)
	rest_y = billet.size.z * 0.5
	holder.position.y = rest_y

func put_blade() -> void:
	blade = BladeNode.new()
	blade.show_blade({blade = f.blade, type_id = f.type_id, bare = true, bright = Vector2.ZERO})
	blade.rotation.x = -PI / 2
	holder.add_child(blade)
	rest_y = 0.10
	holder.position.y = rest_y
	thick = f.bt().spineMm * 1.6 + 1.5

func heat_pad(note := "hold") -> void:
	heat_b = pad("HEAT", note, "flame", UI.HOT, func(): heating = true; Sfx.play("bellows", 0.8), func(): heating = false)

func set_heat(x: float) -> void:
	if billet: billet.set_heat(x)
	if blade: blade.set_heat(x, x - 20.0 * smoothstep(500.0, 900.0, x))

## Fire, cooling, camera and sound. Call from tick().
func fire(dt: float) -> void:
	if heating: T = Eng.heatInForge(T, thick, dt * heat_rate * lerpf(0.3, 1.0, in_fire), forge_c)
	else: T = Eng.coolInAir(T, thick, dt * cool_rate * D.speed)
	in_fire = move_toward(in_fire, 1.0 if heating else 0.0, dt / 0.45)
	var k := smoothstep(0.0, 1.0, in_fire)
	var c: ShaderMaterial = room.get_meta("coals")
	c.set_shader_parameter("heat", lerpf(0.55, 1.0, k))
	var target := anvil_pos()
	var hot := hearth + Vector3(0, 0.12, 0.0) + fire_off()
	holder.position = target.lerp(hot, k) + Vector3(0, sin(k * PI) * 1.6, 0)
	if (k > 0.0) != busy or heating:
		busy = k > 0.0
		if k > 0.02:
			st.g_t = view[0].lerp(hearth + Vector3(0, 0.3, 0.4), k)
			st.g_pitch = deg_to_rad(lerpf(view[2], -38.0, k))
			st.g_d = lerpf(view[3], 8.5, k)
		else: st.look(view[0], view[1], view[2], view[3])
	set_heat(T)
	thermo.set_t(T)
	Sfx.loop("forge", 0.35 + 0.5 * k)
	if k > 0.3: st.stream("embers", hearth, Vector3.UP, 0.5 + 0.5 * k)
	if T > 1230.0: st.stream("sparks", holder.position, Vector3.UP, clampf((T - 1230.0) / 300.0, 0.03, 0.4))
	hammer.visible = k < 0.5

func anvil_pos() -> Vector3: return Vector3(0, rest_y, 0)
func fire_off() -> Vector3: return Vector3.ZERO

## A blow at a point on the work. hit() runs when the head lands.
func swing(at: Vector3, power: float, hit: Callable) -> void:
	if hammer.has_meta("tw") and hammer.get_meta("tw").is_valid(): hammer.get_meta("tw").kill()
	var tw := create_tween()
	hammer.set_meta("tw", tw)
	var up_ := at + Vector3(0.15, 1.5 + power, 0.35)
	tw.tween_property(hammer, "position", up_, 0.07).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(hammer, "rotation", Vector3(0.75, 0, 0), 0.07)
	tw.tween_property(hammer, "position", at, 0.06).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
	tw.parallel().tween_property(hammer, "rotation", Vector3.ZERO, 0.06)
	tw.tween_callback(func():
		if over: return
		hit.call()
		st.shake(0.25 + 0.3 * power))
	tw.tween_property(hammer, "position", at + Vector3(0.1, 0.8, 0.3), 0.12).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(hammer, "rotation", Vector3(0.45, 0, 0), 0.12)
	tw.tween_interval(0.25)
	tw.tween_property(hammer, "position", ham_rest, 0.3)
	tw.parallel().tween_property(hammer, "rotation", Vector3(0.6, -0.35, 0), 0.3)

func blow_fx(at: Vector3, good: bool) -> void:
	if T > 520.0:
		Sfx.play("anvil", 0.9)
		st.burst("sparks", at, Vector3.UP, 0.9 if T > 1050.0 else 0.35)
		st.burst("scale", at, Vector3.UP, 0.7)
	else: Sfx.play("anvil_cold", 1.0)
	Cfg.buzz(14 if good else 34)

func on_anvil() -> bool: return in_fire < 0.25 and not heating
## Where a touch lands on the work, in the billet's own x/y. INF when it misses by a lot.
func on_bar(p: Vector2) -> Vector2:
	var h = st.ray_plane(p, Plane(Vector3.UP, holder.position.y + 0.1))
	if h == null: return Vector2.INF
	var o: Vector3 = h - holder.position
	return Vector2(o.x, -o.z)
