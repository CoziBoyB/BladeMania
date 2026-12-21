class_name ActPrep
extends Act
## Scrub both faces bright with a wire brush, then choose how to keep the air out while it welds.

var bil: BilletNode
var brush: Node3D
var side := 0
var flipping := false
var weld := true
var prot := ""
var last := Vector2.INF
var rubbed := 0.0
var clean := [0.0, 0.0]
var prot_row: Control
var powder := 0.0

func start() -> void:
	st.use_set("bench", Rooms.bench)
	st.light("shop")
	weld = f.multi()
	bil = BilletNode.new()
	bil.reshape(Vector3(1.9, 0.62, 0.34))
	tools.add_child(bil)
	bil.colours(f.blade)
	bil.rotation.x = -PI / 2
	bil.position.y = 0.17
	bil.fill(0, 1.0); bil.fill(1, 1.0)
	bil.sp("gap", 0.9)
	brush = Node3D.new()
	var wood := Mats.pbr("cherry", {tri = 1.4, coat = 0.3})
	brush.add_child(Geo.node(Geo.rbox(Vector3(0.34, 0.12, 1.5), 0.05, wood), null, Vector3(0, 0.30, 0.42)))
	var wire := Mats.metal("brass")
	for i in 9:
		for j in 4:
			brush.add_child(Geo.cyl(0.018, 0.24, wire, Vector3((j - 1.5) * 0.075, 0.13, -0.28 + i * 0.075), Vector3(randf_range(-0.12, 0.12), 0, randf_range(-0.12, 0.12)), 0.026, 6))
	brush.position = Vector3(1.0, 0.36, 1.1)
	tools.add_child(brush)
	st.look(Vector3(0, 0.1, 0.1), 0, -56, 6.6)
	coach("<b>Rub the rust and scale off</b> with your finger until the steel shines, then flip and do the other face." .replace("<b>", "[b]").replace("</b>", "[/b]"))
	pad("FLIP", "other face", "cycle", UI.COLD, func(): flip())
	if weld:
		work.add_child(UI.label("Keep the air out while it welds:", 14, UI.MUTED))
		prot_row = UI.chips([["flux", "Borax flux"], ["canister", "Sealed can"], ["inert", "Argon gas"], ["open", "Nothing"]], "", func(k): _protect(k))
		work.add_child(prot_row)
	progress(0, "0% bright")

func _protect(k: String) -> void:
	prot = k
	Sfx.play("cloth_cut" if k == "flux" else "tap_metal", 0.7)
	if k == "flux": powder = 0.01
	else: bil.sp("flux", 0.0); powder = 0.0
	_check()

func flip() -> void:
	if flipping: return
	flipping = true
	side = 1 - side
	Sfx.play("wood_tap")
	Cfg.buzz(10)
	var tw := create_tween()
	tw.tween_property(bil, "position:y", 0.9, 0.16)
	tw.parallel().tween_property(bil, "rotation:x", bil.rotation.x + PI, 0.34)
	tw.tween_property(bil, "position:y", 0.17, 0.12)
	tw.tween_callback(func(): flipping = false; Sfx.play("wood_tap", 0.8))

func down(p: Vector2) -> void: last = Vector2.INF; drag(p, Vector2.ZERO)
func up(_p: Vector2) -> void: last = Vector2.INF

func drag(p: Vector2, _rel: Vector2) -> void:
	if flipping: return
	var h = st.ray_plane(p, Plane(Vector3.UP, 0.34))
	if h == null: return
	brush.position = Vector3(clampf(h.x, -1.3, 1.3), 0.34, clampf(h.z, -0.7, 0.9))
	var o := Vector2(h.x, -h.z if side == 0 else h.z)
	if last != Vector2.INF:
		var d := o.distance_to(last)
		rubbed += d
		if d > 0.004:
			var n := maxi(1, int(d / 0.09))
			for i in n: bil.paint(side, last.lerp(o, float(i + 1) / n), 0.21, -0.26 * minf(1.0, d * 9.0))
			if rubbed > 0.35:
				rubbed = 0.0
				Sfx.play("brush", 0.7)
				Cfg.buzz(4)
				st.burst("scale", Vector3(h.x, 0.36, h.z), Vector3.UP, 0.3, Color(0.35, 0.22, 0.14))
			clean[side] = 1.0 - bil.mean(side)
			_check()
	last = o

func _check() -> void:
	var c: float = (clean[0] + clean[1]) * 0.5
	progress(c / 0.92, "%d%% bright" % roundi(c * 100))
	if weld and prot == "" and c > 0.7: coach("Now pick how to [b]keep the air out[/b]. Borax flux works for most steels.")
	ready_done(c > 0.25 and (prot != "" or not weld))

func tick(dt: float) -> void:
	if powder > 0.0 and powder < 1.0:
		powder = minf(1.0, powder + dt * 1.4)
		bil.sp("flux", powder * 0.75)
		st.stream("cold", Vector3(sin(t * 9.0) * 0.8, 1.2, 0), Vector3.DOWN, 0.3)

func result() -> String:
	var c: float = (clean[0] + clean[1]) * 0.5
	v.cleanliness = roundf(clampf(c * (1.0 + 0.06 * (tol - 1.0)), 0, 1) * 100.0) / 100.0
	v.atmosphere = prot if weld else "open"
	var n := {"flux": "borax flux", "canister": "a sealed can", "inert": "argon", "open": "open air"}
	return "Scrubbed %d%% bright%s." % [roundi(v.cleanliness * 100), ", to be welded under " + n[v.atmosphere] if weld else ""]
