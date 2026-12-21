class_name Duel
extends Node
## Hands-on time with the gel dummy. Swipe to cut along the swipe, hold and let go to thrust. A finger that starts
## off the dummy turns the view, two fingers zoom. How deep each blow goes comes from the physics engine.

signal finished(report, action: String)

const ATTACKS := [["slash", "Slash", "sword-slice"], ["chop", "Chop", "axe-swing"], ["draw", "Draw cut", "sword-brandish"], ["stab", "Stab", "plain-dagger"], ["lunge", "Lunge", "piercing-sword"], ["twist", "Twist", "cycle"]]
const HOW := {
	slash = "[b]Swipe[/b] across the dummy. Faster hits harder.", chop = "[b]Swipe[/b] into it to chop. Best for getting through bone.",
	draw = "[b]Swipe[/b] to pull the edge along the skin. Goes deep in soft gel.", stab = "[b]Hold[/b] on a spot to wind up, then let go to stab.",
	lunge = "[b]Hold[/b], then let go to throw your whole weight behind the point.", twist = "[b]Hold[/b], then let go. Stabs, then turns the blade in the wound."}
const OUTFITS := [["bare", "Bare gel", "dummy"], ["leather", "Leather jacket", "leather-vest"], ["gambeson", "Gambeson", "shirt"], ["mail", "Mail", "chain-mail"]]
const VIEW_BTNS := [["upper", "Upper"], ["whole", "Whole"], ["head", "Head"], ["neck", "Neck"], ["chest", "Chest"], ["belly", "Belly"], ["arms", "Arm"], ["legs", "Legs"]]
## Small goals: id, what to do, test
const DRILLS := [
	["heart", "Reach the heart with one strike"], ["limb", "Take off an arm or a leg"], ["head", "Take the head off cleanly"], ["skull", "Get through the skull"],
	["mail", "Draw blood through mail"], ["leather", "Cut an arm artery through leather"], ["one", "80% or more in one strike"], ["combo", "Land three strikes in five seconds"]]

var st: Stage
var session: Dictionary
var view: Dictionary
var root: Control
var over_: Act.Overlay
var room: Node3D
var loose: Node3D
var dummy: Dummy
var rig: Rig
var attack := "slash"
var outfit := "bare"
var cam_view := "upper"
var phase := "ready" # ready, busy, broken
var bottom: VBoxContainer
var res: VBoxContainer
var coach_l: RichTextLabel
var tank: Control
var tank_l: Label
var views: Control
var tp: Control
var bp: Control
var t := 0.0
var total := 0.0
var strikes := 0
var times: Array = []
var last = null # DummyStrike
var show_t := 0.0 # draws the depth bar in
var xray := false
# aiming
var aim := {}
var p0 := Vector2.ZERO
var p1 := Vector2.ZERO
var down_t := 0.0
var trail_pts: PackedVector2Array = []
var charging := false
var looking := false
var look_on := false # the Look button: one finger only turns the view
var fingers := {}
var close_t := 0.0

func setup(stage: Stage, sess: Dictionary, v: Dictionary, parent: Control) -> void:
	st = stage; session = sess; view = v
	for q in st.sets: st.sets[q].visible = false
	room = Node3D.new()
	st.add_child(room)
	room.add_child(Rooms.grounds())
	loose = Node3D.new()
	room.add_child(loose)
	_floor()
	dummy = Dummy.new()
	room.add_child(dummy)
	rig = Rig.new()
	room.add_child(rig)
	rig.setup(view)
	if Eng.pointFactor(view.type_id) < 0.2: attack = "chop"
	st.light("test")
	st.drama(false)
	st.spin = 0.0
	_ui(parent)
	st.release_all()
	st.act_input = _touch
	st.orbit = true
	go_view("upper", true)
	if session.destroyed: phase = "broken"
	rig.go(_ready_pose(), 0.0)

func _floor() -> void:
	var b := StaticBody3D.new()
	var s := CollisionShape3D.new()
	var bx := BoxShape3D.new()
	bx.size = Vector3(80, 2, 80)
	s.shape = bx
	s.position.y = -1.0
	b.add_child(s)
	room.add_child(b)

# ---------------------------------------------------------------- interface

func _panel(top: bool) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.box(Color(0.082, 0.07, 0.06, 0.88), 0, Color.TRANSPARENT, 1, 12))
	p.set_anchors_preset(Control.PRESET_TOP_WIDE if top else Control.PRESET_BOTTOM_WIDE)
	if not top: p.grow_vertical = Control.GROW_DIRECTION_BEGIN
	root.add_child(p)
	return p

func _ui(parent: Control) -> void:
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(root)
	over_ = Act.Overlay.new()
	root.add_child(over_)
	over_.set_anchors_preset(Control.PRESET_FULL_RECT)
	over_.paint = _paint
	tp = _panel(true)
	var top := UI.vb(5)
	tp.add_child(top)
	var row := UI.hb(10)
	UI.add(row, [UI.img("dummy", 26, UI.HOT), UI.grow(UI.h("Gel dummy", 25)), UI.icon_btn("trophy", _drills, "Drills", 42), UI.icon_btn("close", func(): leave(""), "Leave the dummy", 42)])
	top.add_child(row)
	coach_l = UI.rich("", 16)
	top.add_child(coach_l)
	var br := UI.hb(9)
	tank = UI.bar(1.0, Color("#c8323a"), 8)
	tank_l = UI.label("", 13, UI.MUTED, "Barlow-SemiBold", false)
	UI.add(br, [UI.img("bleeding-heart", 17, UI.MUTED), UI.grow(tank), tank_l])
	top.add_child(br)
	bp = _panel(false)
	bottom = UI.vb(9)
	bp.add_child(bottom)
	views = UI.vb(6)
	views.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	views.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	views.offset_right = -8
	root.add_child(views)
	_controls()
	_views()

func _views() -> void:
	UI.clear(views)
	views.add_child(UI.chip("Look", look_on, func(): look_on = not look_on; _views(); _coach(), "eye", 14))
	for v in VIEW_BTNS:
		var b := UI.chip(v[1], cam_view == v[0], func(): go_view(v[0]), "", 14)
		views.add_child(b)

func _controls() -> void:
	UI.clear(bottom)
	res = UI.vb(5)
	bottom.add_child(res)
	_result()
	var g := UI.grid(6, 5)
	for a in ATTACKS:
		g.add_child(UI.grow(UI.tile(func(): _pick_attack(a[0]), func(p):
			p.add_theme_constant_override("separation", 1)
			var im := UI.img(a[2], 25, UI.HOT if attack == a[0] else UI.TEXT)
			im.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
			var l := UI.label(a[1], 13, UI.TEXT, "Barlow-SemiBold", false)
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			UI.add(p, [im, l]), attack == a[0], 56)))
	bottom.add_child(g)
	bottom.add_child(UI.chips(OUTFITS, outfit, _pick_outfit))
	var r := UI.hb(7)
	UI.add(r, [UI.grow(UI.button("X-ray", func(): xray = not xray; dummy.xray(xray); Sfx.play("ui_toggle"); _controls(), "hot" if xray else "plain", "skull-crack", 15)),
		UI.grow(UI.button("New dummy", fresh, "plain", "dummy", 15))])
	if session.destroyed: r.add_child(UI.grow(UI.button("Why?", func(): leave("why"), "hot", "magnifying-glass", 15)))
	bottom.add_child(r)
	_coach()

func _coach() -> void:
	if look_on and not session.destroyed:
		coach_l.text = "[b]Drag[/b] to walk round it. Tap [b]Look[/b] again to strike."
		return
	coach_l.text = "The blade broke. Tap [b]Why?[/b] to see the reason." if session.destroyed else HOW[attack]

func _pick_attack(a: String) -> void:
	attack = a
	Sfx.play("ui_tap")
	_controls()

func _pick_outfit(o: String) -> void:
	outfit = o
	dummy.dress(o)
	if xray: dummy.xray(true)
	Sfx.play("mail" if o == "mail" else "leather", 0.6)
	_controls()

func go_view(v: String, snap := false) -> void:
	cam_view = v
	var c: Array = Dummy.VIEWS[v]
	st.stiff = 6.0
	st.look(c[0], 14.0 if v != "arms" else 24.0, c[1], c[2], snap)
	if views: _views()

func fresh() -> void:
	if phase == "busy": return
	dummy.queue_free()
	for c in loose.get_children(): c.queue_free()
	dummy = Dummy.new()
	room.add_child(dummy)
	dummy.dress(outfit)
	if xray: dummy.xray(true)
	dummy.position.y = 14.0
	var w := create_tween()
	w.tween_property(dummy, "position:y", 0.0, 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	w.tween_callback(func(): Sfx.play("gel"); st.shake(0.4); dummy.knock(Vector2(0.5, 0.2)))
	total = 0.0; strikes = 0; last = null; times = []
	_controls()

func _drills() -> void:
	var sh := Sheet.open(root, "Drills", "trophy")
	sh.body.add_child(UI.sub("Small goals for the dummy. Each one earns reputation the first time."))
	for d in DRILLS:
		var on: bool = Game.seen.has("drill_" + d[0])
		var r := UI.hb(10)
		UI.add(r, [UI.img("ok" if on else "human-target", 22, UI.GOOD if on else UI.MUTED), UI.grow(UI.label(d[1], 17, UI.MUTED if on else UI.TEXT))])
		sh.body.add_child(r)

## What the last strike did: a side view of every layer the blade met, and how far it got.
func _result() -> void:
	UI.clear(res)
	if last == null: return
	var L: Dictionary = last
	var r := UI.hb(11)
	var col := UI.BAD if L.lethality >= 70 else (UI.WARN if L.lethality >= 30 else UI.TEXT)
	var a := UI.vb(-2)
	UI.add(a, [UI.num("%d%%" % L.lethality, 34, col), UI.label("lethal", 13, UI.MUTED, "Barlow-Regular", false)])
	var b := UI.vb(2)
	var msg := ""
	for e in L.report.events:
		if e.type in ["cut", "stall", "info"]: msg = e.message; break
	b.add_child(UI.strong(msg, 16))
	b.add_child(UI.sub(("Opened: " + ", ".join(L.pockets.map(func(x): return x.name)) + ". Bleeding %s mL a minute." % _comma(L.bleed)) if not L.pockets.is_empty() else "Nothing vital was reached.", 14))
	a.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	a.custom_minimum_size.x = 74
	UI.add(r, [a, UI.grow(b)])
	res.add_child(r)
	var c := Act.Overlay.new()
	c.custom_minimum_size = Vector2(0, 46)
	c.paint = _paint_layers
	res.add_child(c)
	show_t = 0.0

static func _comma(x: float) -> String:
	var s := str(int(x))
	return s if s.length() < 4 else s.left(-3) + "," + s.right(3)

const LCOL := {"skin-sim": "#e2a77c", "gel": "#c98f4e", "synbone": "#efe4c6", "leather": "#6b4226", "linen": "#a89a78", "chainmail": "#8d949c"}
func _paint_layers(o: Control) -> void:
	if last == null: return
	var Z: Dictionary = Eng.DUMMY_ZONES[last.zone]
	var ls: Array = []
	if JS.t(Z.get("dressed")): ls.append_array(Eng.DUMMY_OUTFITS[last.outfit].layers)
	ls.append_array(Z.layers)
	var gear := 0.0
	var tot := 0.0
	for i in ls.size():
		tot += ls[i].mm
		if i < ls.size() - Z.layers.size(): gear += ls[i].mm
	# thin layers get a minimum width so they can be seen
	var W := o.size.x
	var ws := []
	var sum := 0.0
	for l in ls:
		var w: float = maxf(0.05, l.mm / tot)
		ws.append(w); sum += w
	var f := UI.font("Barlow-SemiBold")
	var x := 0.0
	var reach := 0.0
	var mm_at := [] # [mm, x]
	var mm := 0.0
	for i in ls.size():
		var w: float = ws[i] / sum * W
		var c := Color(LCOL.get(ls[i].target, "#888"))
		var cut: float = last.path[i].cut if i < last.path.size() else 0.0
		o.draw_rect(Rect2(x, 4, w - 1.5, 24), c.darkened(0.35))
		o.draw_rect(Rect2(x, 4, (w - 1.5) * cut, 24), c)
		mm_at.append([mm, x])
		mm += ls[i].mm
		reach = x + (w - 1.5) * cut if cut > 0.0 else reach
		if w > 54 and ls[i].target != "gel": o.draw_string(f, Vector2(x + 5, 21), ls[i].name.capitalize(), HORIZONTAL_ALIGNMENT_LEFT, w - 8, 12, Color(0.1, 0.07, 0.05))
		x += w
	mm_at.append([mm, W])
	for k in Z.pockets:
		var at: float = k.atMm + gear
		var px := 0.0
		for i in mm_at.size() - 1:
			if at >= mm_at[i][0]: px = lerpf(mm_at[i][1], mm_at[i + 1][1], clampf((at - mm_at[i][0]) / maxf(0.1, mm_at[i + 1][0] - mm_at[i][0]), 0, 1))
		var hit := false
		for q in last.pockets: if q.id == k.id: hit = true
		o.draw_circle(Vector2(px, 16), 6.5, Color("#1a1210"))
		o.draw_circle(Vector2(px, 16), 4.8, Color("#ff4a4a") if hit else Color("#6b5a52"))
	var bx := reach * minf(1.0, show_t)
	o.draw_line(Vector2(0, 16), Vector2(bx, 16), Color(0.92, 0.95, 1.0, 0.95), 3.0, true)
	o.draw_colored_polygon(PackedVector2Array([Vector2(bx - 1, 9), Vector2(bx + 9, 16), Vector2(bx - 1, 23)]), Color(0.95, 0.97, 1.0))
	o.draw_string(UI.font("Barlow-Regular"), Vector2(0, 43), "Skin side" if gear <= 0 else "Outside", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, UI.MUTED)
	o.draw_string(UI.font("Barlow-Regular"), Vector2(0, 43), "%d mm deep in the gel" % last.depthMm, HORIZONTAL_ALIGNMENT_RIGHT, W, 12, UI.MUTED)

# ---------------------------------------------------------------- touch

func thrusts() -> bool: return attack in ["stab", "lunge", "twist"]

func _pick(p: Vector2) -> Dictionary: return dummy.pick(st.cam.project_ray_origin(p), st.cam.project_ray_normal(p))

func _touch(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed: fingers[e.index] = e.position
		else: fingers.erase(e.index)
	if looking:
		st._gesture(e)
		if fingers.is_empty(): looking = false
		return
	if e is InputEventScreenTouch and e.pressed and e.index != fingers.keys()[0]:
		# a second finger turns this into a zoom
		_cancel()
		_look_from(e)
		return
	if e is InputEventScreenTouch and e.pressed:
		aim = _pick(e.position) if phase == "ready" else {}
		p0 = e.position; p1 = p0
		if phase != "ready" or look_on or (aim.is_empty() and thrusts()):
			_look_from(e)
			return
		down_t = t
		trail_pts = [p0]
		charging = thrusts()
		if charging: Sfx.play("cloth_cut", 0.25, 0.7)
	elif e is InputEventScreenDrag and not trail_pts.is_empty():
		p1 = e.position
		trail_pts.append(p1)
		if trail_pts.size() > 24: trail_pts.remove_at(0)
		if charging:
			var h := _pick(p1)
			if not h.is_empty(): aim = h
		elif p0.distance_to(p1) > root.size.y * 0.24:
			if _hits(p0, p1).is_empty(): # nowhere near the dummy: turn the view instead
				_cancel()
				_look_from(e)
			else: _swipe()
	elif e is InputEventScreenTouch and not e.pressed and not trail_pts.is_empty():
		if charging:
			charging = false
			trail_pts = []
			if not aim.is_empty(): strike(attack, aim, Vector3(0, -1, 0), clampf(0.35 + (t - down_t) * 0.9, 0.35, 1.0))
			else: _hint("Aim at the dummy first")
		elif p0.distance_to(p1) > 40.0: _swipe()
		else:
			trail_pts = []
			_hint("Swipe across it")

## Everything a swipe passes over, carried on a little past where it ended.
func _hits(a: Vector2, b: Vector2) -> Array:
	var hits := []
	for i in 25:
		var h := _pick(a.lerp(a + (b - a) * 1.6, i / 24.0))
		if not h.is_empty(): hits.append(h)
	return hits

func _look_from(e: InputEvent) -> void:
	looking = true
	st._touch.clear()
	for k in fingers:
		var x := InputEventScreenTouch.new()
		x.index = k; x.position = fingers[k]; x.pressed = true
		st._gesture(x)

func _cancel() -> void:
	charging = false
	trail_pts = []
	aim = {}

func _hint(s: String) -> void: _say(s, UI.WARN)

func _swipe() -> void:
	var a := p0; var b := p1
	var sec := maxf(0.03, t - down_t)
	var power := clampf(a.distance_to(b) / root.size.y / sec / 1.6, 0.4, 1.0)
	trail_pts = []
	# the middle of the stretch of the swipe that is over the dummy
	var hits := _hits(a, b)
	if hits.is_empty(): _hint("Missed"); Sfx.play("whoosh", 0.6); return
	var h: Dictionary = hits[hits.size() / 2]
	if hits[0].part != "torso" and p0.distance_to(p1) < root.size.x * 0.75: h = hits[mini(2, hits.size() - 1)] # a limb in the way takes it
	# a swipe that crosses an arm or the neck means that, not the chest behind it
	for q in hits: if q.zone == "neck" and absf(b.y - a.y) < absf(b.x - a.x): h = q
	var cb := st.cam.global_transform.basis
	var d := (cb.x * (b.x - a.x) - cb.y * (b.y - a.y)).normalized()
	strike(attack, h, d, power)

func _paint(o: Control) -> void:
	if charging:
		var k := clampf((t - down_t) * 0.9 / 0.65, 0.0, 1.0)
		o.draw_arc(p1, 46, -PI / 2, -PI / 2 + TAU, 48, Color(0, 0, 0, 0.45), 9.0, true)
		o.draw_arc(p1, 46, -PI / 2, -PI / 2 + TAU * maxf(0.02, k), 48, UI.HOT.lerp(Color("#fff2c8"), k), 7.0, true)
	elif trail_pts.size() > 2: o.draw_polyline(trail_pts, Color(1, 1, 1, 0.75), 4.0, true)

func _process(dt: float) -> void:
	t += dt
	show_t += dt * 2.2
	if dummy: dummy.tick(dt, st)
	if res:
		for c in res.get_children(): if c is Act.Overlay and show_t < 1.2: c.queue_redraw()
	over_.queue_redraw()
	dummy.gel.set_shader_parameter("hot", 1.0 if (charging or not trail_pts.is_empty()) and not aim.is_empty() else 0.0)
	if not aim.is_empty(): dummy.gel.set_shader_parameter("hot_at", aim.pos)
	if phase == "ready":
		var r := _ready_pose()
		r.origin += Vector3(sin(t * 1.6) * 0.06, sin(t * 2.2) * 0.07, 0)
		if rig.tw == null or not rig.tw.is_running(): rig.node.transform = rig.node.transform.interpolate_with(r, minf(1.0, dt * 6.0))
	if close_t > 0.0:
		close_t -= dt
		if close_t <= 0.0 and not looking: go_view(cam_view)
	var left := maxf(0.0, 1.0 - dummy.lost / 5000.0)
	UI.set_bar(tank, left)
	tank_l.text = "%s mL/min" % _comma(dummy.bleeding * left) if dummy.bleeding > 0.0 else "Not bleeding"
	var vs := root.size
	if vs.y > 0:
		st.free = Rect2(0, tp.size.y / vs.y, 1, maxf(0.2, 1.0 - (tp.size.y + bp.size.y) / vs.y))
		views.position.y = tp.size.y + 10

# ---------------------------------------------------------------- striking

## Held low on the right, out of the way, wherever the camera is.
func _ready_pose() -> Transform3D:
	var c := st.cam.global_transform
	var half := st.s_d * st.tan_h()
	var at := st.s_t + c.basis.x * half * st.aspect() * 0.62 - c.basis.y * half * st.free.size.y * 0.55 + c.basis.z * 3.4
	var a := (-c.basis.x * 0.32 + c.basis.y * 0.8 - c.basis.z * 0.35).normalized()
	return rig.pose(at, (-c.basis.x * 0.9 - c.basis.z * 0.5), a)

func _tip(target: Vector3, a: Vector3, edge: Vector3) -> Transform3D:
	var x := rig.pose(target, edge, a)
	x.origin += target - x * ((rig.node.at(0.995, 0.5, 0) + rig.node.at(0.995, 0.5, 1)) * 0.5)
	return x

func strike(atk: String, h: Dictionary, d: Vector3, power := 1.0) -> void:
	if phase != "ready": return
	phase = "busy"
	st.stiff = 10.0
	var n: Vector3 = (dummy.body.global_transform.basis * h.normal).normalized()
	var into := (-n * 0.35 - st.cam.global_transform.basis.z).normalized()
	var c := dummy.world(h.pos)
	var S: Dictionary = Eng.strikeDummy(session, atk, h.zone, power, outfit)
	var deep: float = S.depthMm * 0.01
	d = (d - into * d.dot(into)).normalized()
	var stab := atk in ["stab", "lunge", "twist"]
	if Cfg.v.action_cam:
		st.g_t = st.home.t.lerp(c, 0.6)
		st.g_d = minf(st.home.d, 13.0) * (0.92 if not stab else 0.85)
	_h = h
	if stab: await _thrust(atk, S, c, into, deep)
	else: await _cut(atk, S, c, d, into, deep, h)
	if not is_inside_tree(): return
	_after(S, c)

func _cut(atk: String, S: Dictionary, c: Vector3, d: Vector3, into: Vector3, deep: float, h: Dictionary) -> void:
	var cb := st.cam.global_transform.basis
	var a := into * 0.75 + cb.y * 0.30 - cb.x * 0.30 * (1.0 if d.y < 0.4 else -1.0)
	var chop := atk == "chop"
	var R := 5.0
	var sever: bool = S.severed
	var fin := 1.0 if (sever or not chop) and not S.stoppedByOutfit else 0.0 # does it carry on past?
	var e := (d + into * (1.1 if chop and not sever else 0.35)).normalized()
	var at := func(y: float) -> Transform3D: # y: -1 wind-up, 0 contact, 1 through
		var p := c + e * (y * R if y < 0.0 else 0.0) + d * (maxf(0.0, y) * R * fin)
		p += into * (deep * (clampf(y * 6.0, 0, 1) if y > 0 else 0.0) * (1.0 if chop and not sever else maxf(0.0, 1.0 - y * 1.1)) - maxf(0.0, -y) * -0.0)
		if y > 0.45 and fin > 0.0: p -= into * (y - 0.45) * 4.0
		if y < 0.0: p -= into * y * -0.9
		return rig.pose(p, e, a)
	var w := rig.go(at.call(-1.0), 0.16)
	await w.finished
	if not is_inside_tree(): return
	Sfx.play("whoosh", 0.9, 0.9 if chop else 1.1)
	rig.trailing = true
	var spd := 0.34 if atk == "draw" else 0.20
	var tw := create_tween()
	tw.tween_method(func(k: float): rig.node.transform = at.call(-1.0 + k * k), 0.0, 1.0, spd * 0.6)
	await tw.finished
	if not is_inside_tree(): return
	_contact(S, c, d, into, h, atk)
	tw = create_tween()
	tw.tween_method(func(k: float): rig.node.transform = at.call(k), 0.0, 1.0, (0.24 if not chop or sever else 0.12) * (1.8 if atk == "draw" else 1.0)).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	await tw.finished
	if not is_inside_tree(): return
	rig.trailing = false
	if fin == 0.0:
		await get_tree().create_timer(0.16).timeout
		if not is_inside_tree(): return
		tw = rig.go(rig.pose(c - e * 2.2 - into * 1.6, e, a), 0.22)
		await tw.finished

func _thrust(atk: String, S: Dictionary, c: Vector3, into: Vector3, deep: float) -> void:
	var edge := Vector3(0, -1, 0)
	var back := 5.0 if atk == "lunge" else 2.6
	var w := rig.go(_tip(c - into * back, into, edge), 0.2)
	await w.finished
	if not is_inside_tree(): return
	Sfx.play("whoosh", 0.8, 1.25)
	rig.trailing = atk == "lunge"
	w = rig.go(_tip(c, into, edge), 0.10 if atk != "lunge" else 0.13, Tween.TRANS_QUAD, Tween.EASE_IN)
	await w.finished
	if not is_inside_tree(): return
	_contact(S, c, edge, into, aim_or(c), atk)
	w = rig.go(_tip(c + into * deep, into, edge), 0.14, Tween.TRANS_QUAD, Tween.EASE_OUT)
	await w.finished
	if not is_inside_tree(): return
	rig.trailing = false
	if atk == "twist" and deep > 0.05:
		Sfx.play("gel", 0.8, 0.8)
		var tw := create_tween()
		tw.tween_method(func(k: float): rig.node.transform = _tip(c + into * deep, into, edge.rotated(into, k)), 0.0, 1.45, 0.30).set_trans(Tween.TRANS_SINE)
		await tw.finished
		if not is_inside_tree(): return
		if not dummy.wounds.is_empty() and not S.stoppedByOutfit:
			dummy.wounds.back().w = 0.012
			dummy._push()
			_blood(S, c, -into, 0.6)
	await get_tree().create_timer(0.14).timeout
	if not is_inside_tree(): return
	w = rig.go(_tip(c - into * 2.4, into, edge), 0.24)
	if S.bleed > 0: _blood(S, c, -into, 0.7)
	await w.finished

var _h := {}
func aim_or(_c: Vector3) -> Dictionary: return _h

func _blood(S: Dictionary, c: Vector3, dir: Vector3, k := 1.0) -> void:
	if S.stoppedByOutfit: return
	if Cfg.gore(): st.burst("blood", c, (dir + Vector3(0, 0.35, 0)).normalized(), clampf((0.15 + S.bleed / 1500.0) * k, 0.1, 1.0), Cfg.blood())
	else: st.burst("gel", c, dir, 0.5)

## The moment the edge or point lands: marks, spray, sound, a limb coming off.
func _contact(S: Dictionary, c: Vector3, d: Vector3, into: Vector3, h: Dictionary, atk: String) -> void:
	var stab := atk in ["stab", "lunge", "twist"]
	var inv := dummy.body.global_transform.affine_inverse()
	var ld := (inv.basis * d).normalized()
	var lin := (inv.basis * into).normalized()
	var through: bool = not S.stoppedByOutfit
	var worn: bool = outfit != "bare" and not h.zone in ["head", "neck"]
	if worn: Sfx.play({"leather": "leather", "gambeson": "cloth_cut", "mail": "mail"}[outfit])
	if outfit == "mail" and worn: st.burst("sparks", c, -into + Vector3(0, 0.4, 0), 0.6)
	if through:
		Sfx.play("gel"); Sfx.play("splat", 0.5 + minf(0.5, S.bleed / 3000.0))
		var half := 0.0
		if stab: half = clampf(view.blade.geometry.widthMm * 0.00055, 0.006, 0.026)
		elif atk == "chop": half = 0.040
		else: half = 0.050 + 0.025 * S.power
		if not stab and h.part != "torso": half = minf(half, 0.042)
		if h.zone == "neck": half = minf(half, 0.045)
		var gape := clampf(0.0022 + S.depthMm * 0.00007, 0.0022, 0.0085) * (0.8 if stab else 1.0)
		dummy.wound(h.pos, h.normal, ld, half, gape, S.bleed, true, h.part, S.depthMm > 1.0)
		if stab: # out the other side?
			var bk := dummy.pick(c + into * 6.0, -into)
			if not bk.is_empty() and bk.pos.distance_to(h.pos) < S.depthMm * 0.001: dummy.wound(bk.pos, bk.normal, ld, half * 0.8, gape * 0.8, 0.0, true, bk.part)
		_blood(S, c, (-into + d * 0.8) if not stab else -into)
		if S.severed: _sever(h, d, into)
	else:
		Sfx.play("wood_tap", 0.6)
		dummy.wound(h.pos, h.normal, ld, 0.03, 0.002, 0.0, false, h.part, false)
	if S.boneHit:
		Sfx.play("bone"); st.burst("bone", c, -into + Vector3(0, 0.5, 0), 1.0 if S.boneThrough else 0.4)
	var cb := st.cam.global_transform.basis
	var f := (d * 0.6 + into) if not stab else into * 1.2
	dummy.knock(Vector2(f.x, f.z) * (0.35 + 0.9 * S.power) * (1.4 if atk in ["chop", "lunge"] else 1.0))
	st.shake(0.35 + 0.35 * S.power)
	Cfg.buzz(30 if not S.boneHit else 55)
	_slowmo(S.lethality >= 50 or S.severed)

func _sever(h: Dictionary, d: Vector3, into: Vector3) -> void:
	var inv := dummy.body.global_transform.affine_inverse()
	var axis := Vector3(0, 1, 0)
	var sx := signf(h.pos.x)
	var far := Vector3(0, 1.95, 0)
	match h.zone:
		"arm": axis = Vector3(0.111 * sx, -0.28, 0.04).normalized()
		"forearm": axis = Vector3(0.097 * sx, -0.208, -0.115).normalized()
		"thigh", "shin": axis = Vector3(0.04 * sx, -1, 0).normalized()
	if h.zone != "neck": far = h.pos + axis * 3.0
	var nn := (inv.basis * d.cross(into)).normalized()
	if nn.dot(axis) < 0: nn = -nn
	var lim := deg_to_rad(14.0 if h.zone == "neck" else 28.0)
	var an := axis.angle_to(nn)
	if an > lim: nn = axis.slerp(nn, lim / an)
	var push := d * 5.0 + Vector3(0, 3.5, 0) - into * 1.5
	var b := dummy.sever(h.part, Plane(nn, nn.dot(h.pos)), far, push, loose)
	if b == null: return
	Sfx.play("snap", 0.5)
	if Cfg.gore():
		for q in 2: st.burst("blood", dummy.world(h.pos), Vector3(0, 1 if h.zone == "neck" else -0.4, 0.3), 1.0, Cfg.blood())

func _slowmo(big: bool) -> void:
	if not Cfg.v.slowmo: return
	Engine.time_scale = 0.04
	await get_tree().create_timer(0.07 if big else 0.035, true, false, true).timeout
	Engine.time_scale = 0.22 if big else 0.5
	await get_tree().create_timer(0.55 if big else 0.2, true, false, true).timeout
	Engine.time_scale = 1.0

func _after(S: Dictionary, c: Vector3) -> void:
	last = S
	strikes += 1
	times.append(t)
	var was := total
	total = minf(100.0, total + S.lethality)
	if was <= 0.0: Game.scored("dummy", S.lethality)
	elif was < 100.0: Game.gain((total - was) / 40.0)
	var words := {chip = "Chipped!", roll = "Edge rolled", set = "Bent", crack = "Crack!", delaminate = "Layers split!", snap = "It snapped!"}
	var said := false
	for e in S.report.events:
		if words.has(e.type):
			_say(words[e.type], UI.BAD); said = true
			Sfx.play({snap = "snap", chip = "chip"}.get(e.type, "creak"))
	if session.destroyed:
		phase = "broken"
		rig.snap_off(loose, Game.wear(view, session))
		st.shake(1.0)
		_controls()
		return
	rig.show_view(Game.wear(view, session))
	if S.bleed > 0: rig.node.sp("wet", 0.0)
	if not said:
		if S.severed: _say("Clean off!", UI.HOT)
		elif S.stoppedByOutfit: _say("The %s stopped it" % S.path.back().name, UI.COLD)
		elif total >= 100.0 and was < 100.0: _say("Done in %d strike%s" % [strikes, "" if strikes == 1 else "s"], UI.HOT)
	_check_drills(S)
	_controls()
	phase = "ready"
	if Cfg.v.action_cam: # hold on the wound for a moment
		st.stiff = 5.0
		st.focus(c, 7.5 if not S.severed else 11.0)
		close_t = 1.5

func _check_drills(S: Dictionary) -> void:
	var ids: Array = S.pockets.map(func(x): return x.id)
	var ok := {
		heart = "heart" in ids, limb = S.severed and S.zone != "neck", head = S.severed and S.zone == "neck", skull = S.zone == "head" and S.boneThrough,
		mail = S.outfit == "mail" and S.bleed > 0 and not S.zone in ["head", "neck"], leather = S.outfit == "leather" and ("brachial" in ids or "radial" in ids),
		one = S.lethality >= 80, combo = times.size() >= 3 and times[-1] - times[-3] < 5.0}
	for d in DRILLS:
		if ok[d[0]] and Game.hint("drill_" + d[0]):
			Game.gain(12.0)
			Sfx.play("legend", 0.6)
			_say("Drill done: " + d[1], UI.GOOD, 1.6)
			return

func _say(s: String, c: Color, hold := 0.8) -> void:
	var l := UI.h(s, 28, c)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.set_anchors_preset(Control.PRESET_TOP_WIDE)
	l.add_theme_constant_override("outline_size", 9)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(l)
	l.position.y = tp.size.y + 14
	l.offset_right = -80
	l.offset_left = 80
	var w := l.create_tween().set_ignore_time_scale()
	w.tween_interval(hold)
	w.tween_property(l, "modulate:a", 0.0, 0.4)
	w.tween_callback(l.queue_free)

func leave(action: String) -> void:
	Engine.time_scale = 1.0
	Sfx.stop_loops(["music"])
	st.act_input = Callable()
	st.orbit = true
	st.release_all()
	room.queue_free()
	root.queue_free()
	finished.emit(last.report if last != null else null, action)
	queue_free()
