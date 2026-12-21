class_name Trial
extends Node
## One test, played by hand: line up a cut, swipe it, watch it happen. What the cut does comes from the physics
## engine; this scene only shows it.

signal finished(report, action: String) # action: "", "again", "why"

var st: Stage
var id := ""
var T: Dictionary
var P: Dictionary
var view: Dictionary
var session: Dictionary
var rep = null
var root: Control
var pieces: Pieces
var rig: Rig
var bottom: VBoxContainer
var coach_l: RichTextLabel
var prog: Control
var prog_l: Label
var trail_pts: PackedVector2Array = []
var over_: Act.Overlay
var phase := "ready" # ready, busy, drive, end
var i := 0
var n := 5
var plan: Array = [] # what each visible cut does: {ok, ev, msg}
var p0 := Vector2.ZERO
var p1 := Vector2.ZERO
var k := 0.0
var t := 0.0
var auto_on := false
var room: Node3D
var stop_t := 0.0
var c_plane := 0.0

func setup(stage: Stage, sess: Dictionary, v: Dictionary, test_id: String, parent: Control) -> void:
	st = stage; session = sess; view = v; id = test_id
	T = Eng.getTest(id)
	P = Props.build(id)
	n = P.n
	for q in st.sets: st.sets[q].visible = false
	room = Node3D.new()
	st.add_child(room)
	room.add_child(Rooms.bench() if P.room == "bench" else Rooms.grounds())
	room.add_child(P.extra)
	pieces = Pieces.new()
	room.add_child(pieces)
	pieces.setup(P, 0.0 if P.room == "grounds" else (Props.BT if id in ["tomato", "butcher", "fish", "bone"] else 0.0))
	rig = Rig.new()
	room.add_child(rig)
	rig.setup(view)
	st.light(P.get("light_name", "test"))
	st.drama(false)
	st.spin = 0.0
	_ui(parent)
	st.release_all()
	st.orbit = false
	st.act_input = _touch
	st.free = Rect2(0, 0.16, 1, 0.66)
	_cam()
	if P.kind == "drive": _drive(0.0)
	else: rig.go(_ready_pose(), 0.0)
	_coach()

func _ui(parent: Control) -> void:
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(root)
	over_ = Act.Overlay.new()
	root.add_child(over_)
	over_.set_anchors_preset(Control.PRESET_FULL_RECT)
	over_.paint = _paint
	var tp := PanelContainer.new()
	tp.add_theme_stylebox_override("panel", UI.box(Color(0.082, 0.07, 0.06, 0.86), 0, Color.TRANSPARENT, 1, 12))
	tp.set_anchors_preset(Control.PRESET_TOP_WIDE)
	root.add_child(tp)
	var top := UI.vb(4)
	tp.add_child(top)
	var row := UI.hb(10)
	UI.add(row, [UI.img(Data.TEST_ICON.get(id, "crossed-swords"), 26, UI.HOT), UI.grow(UI.h(T.name, 25)), UI.icon_btn("close", func(): _leave(""), "Leave this test", 42)])
	top.add_child(row)
	coach_l = UI.rich("", 16)
	top.add_child(coach_l)
	var bp := PanelContainer.new()
	bp.add_theme_stylebox_override("panel", UI.box(Color(0.082, 0.07, 0.06, 0.86), 0, Color.TRANSPARENT, 1, 12))
	bp.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bp.grow_vertical = Control.GROW_DIRECTION_BEGIN
	root.add_child(bp)
	bottom = UI.vb(9)
	bp.add_child(bottom)
	_controls()

func _controls() -> void:
	UI.clear(bottom)
	var pr := UI.hb(10)
	prog = UI.bar(0.0, UI.HOT, 9)
	prog_l = UI.label("", 14, UI.MUTED, "Barlow-SemiBold", false)
	UI.add(pr, [UI.grow(prog), prog_l])
	bottom.add_child(pr)
	bottom.add_child(UI.button("Do it for me", func(): auto_play(), "plain", "next"))
	_progress()

func _progress() -> void:
	UI.set_bar(prog, i / float(n))
	prog_l.text = "%d of %d" % [i, n]

func _coach() -> void:
	match P.kind:
		"drive": coach_l.text = P.how + "."
		_:
			if phase != "ready": return
			coach_l.text = ("[b]Swipe[/b] through it at any angle. " if P.tilt >= 30.0 else "[b]Swipe down[/b] to strike. ") + T.description

func _cam(t_ := 0.0) -> void:
	var c: Array = P.cam
	var d: float = c[3]
	if rig.reach() > 8.0: d *= 1.12
	st.stiff = 7.0
	st.look(c[0], c[1], c[2], d, t_ < 0.0)

# ---------------------------------------------------------------- what the engine says

func _run() -> void:
	if rep != null: return
	rep = Eng.runTest(session, id)
	plan = []
	var reps: float = maxf(1.0, rep.repsRun)
	var bad := 0
	if P.kind != "drive": bad = clampi(roundi((1.0 - rep.cutsThrough / reps) * n), 0, n)
	if rep.cutsThrough > 0 and bad == n: bad = n - 1
	for q in n: plan.append({ok = q < n - bad, ev = "", msg = ""})
	var rank := ["chip", "roll", "wander", "set", "crack", "delaminate", "snap"]
	for e in rep.events:
		var x := clampi(int((float(e.rep) - 1.0) / maxf(1.0, T.get("reps", 1.0)) * n), 0, n - 1)
		if rank.find(e.type) > rank.find(plan[x].ev): plan[x].ev = e.type; plan[x].msg = e.message
	var st_: float = rep.get("strokes", 1.0)
	if P.kind == "notch" and T.mode == "chop" and id != "sheet":
		n = clampi(ceili(st_), 2, 6) if rep.cutsThrough > 0 else 4
		while plan.size() < n: plan.append({ok = false, ev = "", msg = ""})
	for q in n:
		if plan[q].ev == "snap": n = q + 1; break
	_progress()

# ---------------------------------------------------------------- touch

func _touch(e: InputEvent) -> void:
	if e.index != 0 or auto_on: return
	if phase == "ready":
		if e is InputEventScreenTouch and e.pressed: p0 = e.position; p1 = p0; trail_pts = [p0]
		elif e is InputEventScreenDrag and not trail_pts.is_empty():
			p1 = e.position
			trail_pts.append(p1)
			if trail_pts.size() > 24: trail_pts.remove_at(0)
			if p0.distance_to(p1) > root.size.y * 0.26: _swipe()
		elif e is InputEventScreenTouch and not e.pressed:
			if p0.distance_to(p1) > 50.0: _swipe()
			trail_pts = []
	elif phase == "drive":
		if e is InputEventScreenDrag:
			_run()
			var d: float = absf(e.relative.y) if id in ["soak", "brass"] else absf(e.relative.x) + absf(e.relative.y) * 0.5
			_advance(d / root.size.x * (0.9 if id == "flex" else 1.3))

func _paint(o: Control) -> void:
	if trail_pts.size() > 2 and phase == "ready": o.draw_polyline(trail_pts, Color(1, 1, 1, 0.75), 4.0, true)

func _process(dt: float) -> void:
	t += dt
	if phase == "ready" and P.kind == "drive": phase = "drive"
	if phase == "ready":
		var r := _ready_pose()
		r.origin += Vector3(sin(t * 1.7) * 0.05, sin(t * 2.3) * 0.06, 0)
		if rig.tw == null or not rig.tw.is_running(): rig.node.transform = rig.node.transform.interpolate_with(r, minf(1.0, dt * 5.0))
	var vs := root.size
	if vs.y > 0:
		var a: float = root.get_child(1).size.y / vs.y
		var b: float = root.get_child(2).size.y / vs.y
		st.free = Rect2(0, a, 1, maxf(0.2, 1.0 - a - b))

# ---------------------------------------------------------------- cutting

func _mid() -> Vector3:
	var c: Vector3 = P.get("at", Vector3.ZERO)
	if P.has("mesh"):
		var b: AABB = P.mesh.get_aabb()
		c += b.get_center()
	return c

func _ready_pose() -> Transform3D:
	var e := pieces.extent() if P.kind == "cut" else Vector2.ZERO
	var c := _mid()
	if P.kind == "cut": c[pieces.ax()] = lerpf(e.x, e.y, 0.7 if P.hold == "low" else 0.3)
	if P.axis == "y" or P.tilt > 40.0: return rig.pose(c + Vector3(2.6, 1.9, 0.6), Vector3(-0.8, -0.6, 0), Vector3(-0.1, 0.25, -1), P.get("flip", false))
	return rig.pose(c + Vector3(0.0, 2.1, 0.5), Vector3(0, -1, 0), Vector3(-0.12, 0.16, -1), P.get("flip", false))

## Where the item can be cut next if the player's swipe misses, or for the automatic run.
func _spot(at) -> float:
	var e := pieces.extent()
	var m: float = minf(P.gap, (e.y - e.x) * 0.45)
	if at == null:
		var step := (e.y - e.x) / maxf(2.0, n - i + 1.5)
		return e.y - step if P.hold == "low" else e.x + step
	return clampf(at, e.x + m, e.y - m)

func _swipe() -> void:
	trail_pts = []
	var c := _mid()
	var pl := Plane(Vector3(0, 0, 1), c.z)
	var a = st.ray_plane(p0, pl)
	var b = st.ray_plane(p1, pl)
	if a == null or b == null: return
	var d: Vector3 = b - a
	d.z = 0
	if d.length() < 0.05: return
	d = d.normalized()
	var at = null
	var j := pieces.ax()
	var o := 1 - j
	if absf(d[o]) > 0.2: at = a[j] + d[j] * (c[o] - a[o]) / d[o]
	_strike(d, at)

func _clamp_dir(d: Vector3) -> Vector3:
	# keep the cut within a sensible angle of straight across
	var ref := Vector3(signf(d.x) if d.x != 0.0 else -1.0, 0, 0) if P.axis == "y" and P.kind == "cut" else Vector3(0, -1, 0)
	var an := rad_to_deg(ref.signed_angle_to(d, Vector3(0, 0, 1)))
	if P.kind == "hit" and P.tilt > 40.0: return d if d.y < 0.35 else Vector3(d.x, -absf(d.y), 0)
	an = clampf(an, -P.tilt, P.tilt)
	return ref.rotated(Vector3(0, 0, 1), deg_to_rad(an))

func _strike(d: Vector3, at) -> void:
	if phase != "ready" or i >= n: return
	phase = "busy"
	_run()
	d = _clamp_dir(d)
	var q: Dictionary = plan[mini(i, plan.size() - 1)]
	var c := _mid()
	if P.kind == "cut":
		var e := pieces.extent()
		if (e.y - e.x) < P.gap * 2.4 or (P.get("fresh", false) and i > 0):
			pieces.fresh()
		c[pieces.ax()] = _spot(at)
	elif P.kind == "notch":
		c.x = pieces.notch_at if pieces.notch_at != INF else clampf(at if at != null else 0.0, -1.0, 1.0)
		c.x += (0.10 if i % 2 else -0.10) * (0.0 if P.get("narrow", false) else 1.0)
	var half: float = 0.9
	if P.has("mesh"):
		var ab: AABB = P.mesh.get_aabb()
		half = ab.size[1 - pieces.ax()] * 0.5
	var stop_at := half + 1.3 # how far past the middle the edge ends up
	var chop: bool = T.mode == "chop" or P.kind != "cut"
	if P.kind == "notch":
		var dd: float = P.depth * float(i + 1) / n * _notch_goal()
		stop_at = -half + dd
	elif P.kind == "hit": stop_at = 0.0
	elif not q.ok: stop_at = -half * 0.35
	var a := Vector3(-0.05, -0.10, -1)
	var fl: bool = P.get("flip", false)
	var many := clampi(ceili(rep.get("strokes", 1.0)), 1, 4) if P.kind == "cut" and q.ok else 1 # strokes this cut takes
	var start := c - d * (half + 2.6)
	var draw: float = 0.0 if chop else minf(1.6, rig.node.length * 0.35)
	var from := rig.pose(start, d, a + Vector3(0, 0.35, 0), fl)
	var big := P.get("small", false) as bool
	var speed: float = {"push": 0.42, "slice": 0.30}.get(T.mode, 0.17) * P.slow * (1.0 if not big else 1.2)
	var w := rig.go(from, 0.16)
	await w.finished
	if not is_inside_tree(): return
	if chop and many > 1:
		for b in mini(many - 1, 2): # the blows that don't get through
			var w2 := rig.go(rig.pose(c - d * half * lerpf(0.75, 0.2, b / 2.0), d, a, fl), 0.13, Tween.TRANS_QUAD, Tween.EASE_IN)
			await w2.finished
			if not is_inside_tree(): return
			_touchdown({ok = false}, c, d, half)
			w2 = rig.go(from, 0.22)
			await w2.finished
			if not is_inside_tree(): return
	Sfx.play("whoosh", 0.7 if chop else 0.35, 1.0 if chop else 1.3)
	rig.trailing = true
	var len_ := half + 2.6
	var fin := len_ + stop_at
	var hit_k := clampf((len_ - half) / maxf(0.01, fin), 0.05, 0.98)
	var done := [false, false]
	if Cfg.v.action_cam:
		st.stiff = 10.0
		st.g_d = st.home.d * 0.82
	var tw := create_tween()
	tw.tween_method(func(x: float):
		var y := x * x if chop else x
		var pt := start + d * fin * y
		var al: float = clampf((y - hit_k) / (1.0 - hit_k), 0, 1)
		var tr := rig.pose(pt, d, a, fl)
		tr.origin += tr.basis.x * (draw * ((0.5 - al) if many == 1 else 0.6 * cos(al * PI * many)))
		rig.node.transform = tr
		if y >= hit_k and not done[0]:
			done[0] = true
			_touchdown(q, c, d, half)
		if al > 0.45 and not done[1] and q.ok and P.kind == "cut":
			done[1] = true
			_through(c, d)
		, 0.0, 1.0, speed * (1.0 if chop else 0.5 + 0.5 * many))
	await tw.finished
	if not is_inside_tree(): return
	if P.kind == "cut" and q.ok and not done[1]: _through(c, d)
	if P.kind != "cut" or not q.ok: _stopped(q, c, d, half)
	rig.trailing = false
	i += 1
	_progress()
	await _aftermath(q)
	if not is_inside_tree(): return
	if i >= n: _end()
	else:
		st.stiff = 6.0
		st.g_d = st.home.d
		phase = "ready"
		rig.go(_ready_pose(), 0.38)

func _notch_goal() -> float:
	# the fraction of the beam the whole test gets through
	if T.mode == "chop" and id != "sheet": return 1.0 if rep.cutsThrough > 0 else 0.35
	return clampf(rep.cutsThrough / maxf(1.0, T.get("reps", 1.0)) * 1.25, 0.12, 1.0)

func _touchdown(q: Dictionary, c: Vector3, d: Vector3, half: float) -> void:
	var at := c - d * half * 0.8
	for s in P.snd: Sfx.play(s, 0.9 if P.kind != "cut" else 0.75)
	if P.fx != "":
		var dir := (-d + Vector3(0, 0.6, 0.35)).normalized() if P.fx != "water" else Vector3(d.x, 0.7, 0.2)
		st.burst(P.fx, at + Vector3(0, 0, 0.3), dir, 1.0 if q.ok else 0.5, P.col)
	Cfg.buzz(25 if T.mode == "chop" else 10)
	st.shake(0.5 if T.mode == "chop" else 0.12)
	if P.fx == "juice": rig.node.sp("wet", 0.8)
	_slowmo(0.05 if T.mode == "chop" else 0.0, 0.30)

func _through(c: Vector3, d: Vector3) -> void:
	var nn := Vector3(0, 0, -1).cross(d).normalized()
	if nn[pieces.ax()] < 0: nn = -nn
	var along := nn * (1.0 if P.hold == "low" else -1.0)
	var push := d * (1.6 if T.mode == "chop" else 0.5) + along * 1.1
	if P.hold == "high": push = d * 1.2 + Vector3(0, -0.4, 0.5)
	if P.axis == "x": push = along * 0.7 + Vector3(0, 0.1, 0.15)
	pieces.cut(Plane(nn, nn.dot(c)), push)
	if id == "bottle":
		st.burst("water", c, Vector3(d.x, 0.5, 0.3), 1.0)
		st.burst("water", c, Vector3(-d.x * 0.3, 0.8, 0.5), 0.8)

## The edge stopped in or on something.
func _stopped(q: Dictionary, c: Vector3, d: Vector3, half: float) -> void:
	match P.kind:
		"notch":
			pieces.chop(c.x, float(i + 1) / n * _notch_goal())
			if P.get("severed", false): Sfx.play("wood_crack")
		"hit":
			st.burst("sparks", c + Vector3(0, 0, 0.1), (-d + Vector3(0, 0.5, 0.8)).normalized(), 1.0)
			st.shake(0.6)
			if id == "granite": st.burst("stone", c, Vector3(0, 0.8, 0.6), 1.0); pieces.scar(c + Vector3(0, 0, 0.05), d, 0.7, Color(0.75, 0.73, 0.70), 0.03)
			elif id == "armor":
				var p := Props._wrap(asin(clampf(c.x / 2.0, -0.7, 0.7)), c.y, 0.14)
				p.z += 0.34 * exp(-pow(p.x * 0.75, 2.0))
				pieces.scar(p, d, 1.3 if q.ok else 0.8, Color(0.02, 0.02, 0.02) if q.ok else Color(0.92, 0.94, 0.97), 0.05 if q.ok else 0.02)
			elif id == "mail": _rip(c, d, q.ok)
			rig.go(rig.pose(c - d * 1.1 + Vector3(0, 0, 0.4), d, Vector3(-0.2, 0.3, -1), P.get("flip", false)), 0.16, Tween.TRANS_QUAD, Tween.EASE_OUT)
		"cut":
			Sfx.play("wood_tap", 0.5)
			pieces.scar(c - d * half * 0.75 + Vector3(0, 0, 0.02), d, half * 0.9)

func _rip(c: Vector3, d: Vector3, open: bool) -> void:
	if not open: return
	var mm: MultiMesh = P.rings.multimesh
	var nn := Vector3(-d.y, d.x, 0)
	var off := Vector3(randf_range(-0.6, 0.6), randf_range(-0.8, 0.6), 0)
	for q in mm.instance_count:
		var x := mm.get_instance_transform(q)
		var r := x.origin - c - off
		if absf(r.dot(nn)) < 0.10 and absf(r.dot(d)) < 0.9 and x.origin.z > 0.2: mm.set_instance_transform(q, Transform3D(Basis.from_scale(Vector3.ONE * 0.001), x.origin))
	st.burst("fluff", c + off, Vector3(0, 0.3, 1), 0.8)

func _aftermath(q: Dictionary) -> void:
	var words := {chip = "Chipped!", roll = "Edge rolled", wander = "It wandered", set = "Bent", crack = "Crack!", delaminate = "Layers split!", snap = "It snapped!"}
	if q.ev != "":
		Sfx.play({snap = "snap", crack = "ice", delaminate = "snap", chip = "chip"}.get(q.ev, "creak"))
		_say(words[q.ev], UI.BAD)
		Cfg.buzz(60)
		if q.ev == "chip": st.burst("sparks", rig.node.transform * rig.P0, Vector3(0, 1, 0.5), 0.5)
		if q.ev == "snap":
			st.shake(1.0)
			_slowmo(0.08, 0.7)
			rig.snap_off(pieces, Game.wear(view, session))
			await get_tree().create_timer(1.4).timeout
			return
	elif not q.ok and P.kind == "cut": _say("Didn't go through", UI.WARN)
	await get_tree().create_timer(0.35 if q.ev == "" else 0.8).timeout

func _say(s: String, c: Color) -> void:
	var l := UI.h(s, 30, c)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.set_anchors_preset(Control.PRESET_TOP_WIDE)
	l.add_theme_constant_override("outline_size", 9)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	root.add_child(l)
	l.position.y = root.get_child(1).size.y + 16
	var w := l.create_tween()
	w.tween_interval(0.8)
	w.tween_property(l, "modulate:a", 0.0, 0.5)
	w.tween_callback(l.queue_free)

## A held beat on contact, then slow motion. Both can be switched off in the settings.
func _slowmo(freeze: float, slow: float) -> void:
	if not Cfg.v.slowmo or auto_on: return
	Engine.time_scale = 0.03 if freeze > 0.0 else 0.35
	stop_t = Time.get_ticks_msec()
	if freeze > 0.0: await get_tree().create_timer(freeze, true, false, true).timeout
	Engine.time_scale = 0.28
	await get_tree().create_timer(slow, true, false, true).timeout
	Engine.time_scale = 1.0

# ---------------------------------------------------------------- held tests: bend, pry, roll, soak, shave

func _advance(dk: float) -> void:
	if phase != "drive": return
	k = minf(1.0, k + dk)
	_drive(k)
	if k < 1.0: return
	phase = "busy"
	var q: Dictionary = plan[mini(i, plan.size() - 1)]
	await _drive_done(q)
	if not is_inside_tree(): return
	i += 1
	_progress()
	await _aftermath(q)
	if not is_inside_tree(): return
	if i >= n: _end()
	else:
		var w := create_tween()
		w.tween_method(func(x: float): _drive(x), 1.0, 0.0, 0.4)
		await w.finished
		k = 0.0
		phase = "drive"

func _lean(tip: Vector3, base: Basis, ang: float) -> Transform3D:
	var L := rig.node.length
	var b := Basis(Vector3(0, 0, 1), ang) * base
	return Transform3D(b, tip - b * Vector3(L * 0.985, rig.node.at(0.985, 0.5).y, 0))

func _drive(x: float) -> void:
	var nd := rig.node
	var axe := rig.is_axe()
	match id:
		"brass":
			var s := lerpf(-1.3, 1.3, x)
			nd.transform = rig.pose(Vector3(s, 0.77 - 0.012 * sin(PI * x), 0), Vector3(0.36, -1, 0), Vector3(0, 0.02, -1))
		"pry":
			var down := Basis(Vector3(0, -1, 0), Vector3(0, 0, -1), Vector3(1, 0, 0))
			if axe: nd.transform = rig.pose(Vector3(0, 1.0, 0), Vector3(sin(x * 0.6), -1, 0), Vector3(0, 0, -1))
			else:
				nd.transform = _lean(Vector3(0, 1.05, 0), down, -x * 0.62)
				nd.sp("bend_deg", -x * 14.0)
			if x > 0.5 and randf() < 0.2: st.burst("chips", Vector3(0, 1.45, 0.2), Vector3(0.4, 1, 0.3), 0.2)
		"flex":
			var up := Basis(Vector3(0, 1, 0), Vector3(0, 0, 1), Vector3(1, 0, 0))
			var y := 2.45
			nd.transform = Transform3D(up, Vector3(0, y, 0))
			if axe: nd.transform = Transform3D(Basis(Vector3(0, 0, 1), -x * 0.35) * up, Vector3(0, y, 0))
			else: nd.sp("bend_deg", x * _flex_max())
		"soak":
			var down := Basis(Vector3(0, -1, 0), Vector3(0, 0, -1), Vector3(1, 0, 0))
			var L := nd.length
			var y := lerpf(4.6, 0.9 + maxf(0.0, L - 3.2) * 0.75, smoothstep(0.0, 1.0, x)) + L
			nd.transform = Transform3D(down, Vector3(0, y, 0))
			var wet := clampf((3.75 - (y - L)) / L, 0, 1)
			P.liquid.set_shader_parameter("ring", 0.8 if wet > 0.01 and x < 1.0 else 0.15)
		"teardown":
			nd.transform = Transform3D(Basis(Vector3.RIGHT, -PI / 2), Vector3(-nd.length * 0.5 + 0.3, 0.32, -0.1))
			nd.sp("reveal", x)
			nd.sp("etch", maxf(x * 0.8, 0.0))
			if x > 0.05 and x < 0.95: st.stream("grind", Vector3(-nd.length * 0.5 + 0.3 + nd.length * x, 0.4, 0), Vector3(0.6, 0.7, 0.3), 0.4)
		"shave":
			var s := lerpf(2.0, -1.9, x)
			var top := 0.72 + 0.86 * lerpf(0.86, 0.60, smoothstep(0.1, 0.95, (s + 5.0) / 10.0)) + 0.03
			nd.transform = rig.pose(Vector3(s, top, 0.1), Vector3(-1, -0.42, 0), Vector3(0, -0.02, -1))
			if x > 0.02 and phase == "drive": _mow(s)

func _flex_max() -> float:
	if rep == null: return 90.0
	for e in rep.events:
		if e.type == "snap": return 58.0
	return 90.0

var _mown := {}
func _mow(s: float) -> void:
	var mm: MultiMesh = P.hairs.multimesh
	var frac: float = clampf(rep.score / 100.0, 0.0, 1.0) if rep else 0.0
	for q in mm.instance_count:
		if _mown.has(q): continue
		var x := mm.get_instance_transform(q)
		if absf(x.origin.x - s) > 0.12: continue
		_mown[q] = true
		if fposmod(q * 0.6180339, 1.0) < frac * (0.55 + 0.45 * (i + 1) / n):
			mm.set_instance_transform(q, Transform3D(Basis.from_scale(Vector3(1, 0.06, 1)), x.origin - x.basis.y * 0.12))
			if randf() < 0.12: st.burst("dust", x.origin, Vector3.UP, 0.1)

func _drive_done(q: Dictionary) -> void:
	match id:
		"soak":
			Sfx.play("water_dunk")
			st.burst("water", Vector3(0, 3.8, 0), Vector3.UP, 0.7)
			_say("48 hours later…", UI.COLD)
			var w := create_tween()
			var f := ColorRect.new()
			f.color = Color(0, 0, 0, 0)
			f.set_anchors_preset(Control.PRESET_FULL_RECT)
			f.mouse_filter = Control.MOUSE_FILTER_IGNORE
			root.add_child(f)
			root.move_child(f, 0)
			w.tween_property(f, "color:a", 1.0, 0.6)
			w.tween_callback(func(): rig.show_view(Game.wear(view, session)); rig.node.sp("wet", 0.7))
			w.tween_interval(0.4)
			w.tween_property(f, "color:a", 0.0, 0.6)
			await w.finished
			if not is_inside_tree(): return
			var u := create_tween()
			u.tween_method(func(x: float): _drive(x), 1.0, 0.0, 1.0).set_trans(Tween.TRANS_SINE)
			Sfx.play("drip")
			await u.finished
		"flex":
			if q.ev != "snap":
				Sfx.play("creak")
				_say("90° and it held", UI.GOOD)
				var back := 0.0
				for e in rep.events: if e.type == "set": back = 0.35
				await get_tree().create_timer(0.8).timeout
				if not is_inside_tree(): return
				var u := create_tween()
				u.tween_method(func(x: float): _drive(x), 1.0, back, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
				await u.finished
		"pry":
			Sfx.play("wood_crack")
			st.burst("chips", Vector3(0, 1.45, 0.2), Vector3(0.6, 1, 0.3), 1.0)
		"teardown":
			rig.node.sp("reveal", 0.0)
			var s: Dictionary = session
			var l := []
			for d in Eng.revealedDefects(s):
				var pt: Dictionary = Eng.defectSpot(s.blade, d)
				l.append({u = pt.u, v = pt.v, color = "#ff6a55" if d.severity > 0.6 else "#ffc15a"})
			rig.node.show_markers(l)
			Sfx.play("reveal")

# ---------------------------------------------------------------- automatic run and the end

func auto_play() -> void:
	if phase == "end" or auto_on: return
	auto_on = true
	coach_l.text = T.description
	while phase != "end" and is_inside_tree():
		if phase == "ready":
			var d := Vector3(0, -1, 0)
			if P.axis == "y" and P.kind == "cut" or P.tilt > 40.0:
				var an := deg_to_rad(randf_range(8, P.tilt * 0.75))
				d = Vector3(-cos(an) if i % 2 == 0 else cos(an), -sin(an), 0)
			await _strike(d, null)
		elif phase == "drive":
			_run()
			_advance(get_process_delta_time() * 1.1)
			await get_tree().process_frame
		else: await get_tree().process_frame
	auto_on = false

func _end() -> void:
	phase = "end"
	Engine.time_scale = 1.0
	Sfx.stop_loops(["music"])
	rig.trailing = false
	st.orbit = true
	st.act_input = Callable()
	st.release_all()
	if not session.destroyed and id != "soak" and id != "teardown":
		var v := Game.wear(view, session)
		rig.show_view(v)
	coach_l.text = "Drag to look around. " + T.description
	var good: bool = rep.score >= 70
	Sfx.play("win" if good else "fail", 0.7)
	UI.clear(bottom)
	var r := UI.hb(12)
	var sc := UI.num(str(roundi(rep.score)), 46, UI.GOOD if good else (UI.WARN if rep.score >= 40 else UI.BAD))
	var c := UI.vb(1)
	UI.add(c, [UI.strong(rep.verdict, 17), UI.sub("Sharpness (BESS) %s → %s, lower is sharper" % [UI.fmt(rep.bessBefore), UI.fmt(rep.bessAfter)])])
	UI.add(r, [sc, c])
	bottom.add_child(r)
	if not rep.revealed.is_empty():
		var nm: Array = rep.revealed.map(func(x): return Data.FLAW.get(x.kind, {name = x.kind}).name)
		bottom.add_child(UI.rich("[color=#ffc15a]Hidden flaw found:[/color] " + ", ".join(nm), 15))
	var b := UI.hb(8)
	if not rep.revealed.is_empty() or session.destroyed or not good: b.add_child(UI.grow(UI.button("Why?", func(): _leave("why"), "hot" if not good else "plain", "magnifying-glass")))
	if not session.destroyed: b.add_child(UI.grow(UI.button("Again", func(): _leave("again"), "plain", "cycle")))
	b.add_child(UI.grow(UI.button("Done", func(): _leave(""), "hot" if good else "plain", "ok")))
	bottom.add_child(b)

func _leave(action: String) -> void:
	Engine.time_scale = 1.0
	Sfx.stop_loops(["music"])
	st.act_input = Callable()
	st.orbit = true
	st.release_all()
	room.queue_free()
	root.queue_free()
	finished.emit(rep, action)
	queue_free()
