class_name ActPattern
extends ActHot
## Twist the hot bar, or press marks into it, to bend the layers into a pattern.

const TWISTS := ["twist", "turkish", "chevron"]
var kind := "ladder"
var lo := 0.0
var hi := 0.0
var marks: Array = []
var turns := 0.0
var need := 6.0
var press := -1
var press_t := 0.0
var depths: Array = []
var last_a := INF
var wt := 0.0
var wn := 0
var die: Node3D
var wrench: Node3D

func start() -> void:
	smithy()
	put_billet()
	billet.sp("gap", 0.0)
	var w := f.window()
	hi = w.y - 20
	lo = maxf(w.x + 60, w.y - 200)
	T = hi - 20
	bands([{lo = lo, hi = hi, label = "work"}])
	kind = v.kind
	work.add_child(UI.chips(Eng.PATTERNS.keys().filter(func(k): return k != "mono" and k != "mokume" and k != "canister").map(func(k): return [k, Eng.PATTERNS[k].name]), kind, func(k): kind = k; _reset()))
	die = Node3D.new()
	die.add_child(Geo.cyl(0.10, 0.9, Mats.metal("blackened"), Vector3(0, 0.55, 0)))
	die.add_child(Geo.cyl(0.085, 0.16, Mats.metal("steel"), Vector3(0, 0.08, 0), Vector3.ZERO, 0.10))
	tools.add_child(die)
	wrench = Node3D.new()
	for sg: float in [-1.0, 1.0]:
		wrench.add_child(Geo.node(Geo.rbox(Vector3(0.16, 0.9, 0.2), 0.04, Mats.metal("blackened")), null, Vector3(0, 0, sg * 0.34)))
		wrench.add_child(Geo.node(Geo.rbox(Vector3(0.16, 0.2, 0.88), 0.04, Mats.metal("blackened")), null, Vector3(0, sg * 0.36, 0)))
	wrench.add_child(Geo.cyl(0.07, 2.4, Mats.metal("blackened"), Vector3(0, 1.4, 0)))
	holder.add_child(wrench)
	heat_pad()
	_reset()

func twisty() -> bool: return kind in TWISTS

func _reset() -> void:
	billet.fill(2, 0.0)
	billet.sp("twist", 0.0)
	billet.reshape(Vector3(2.3, 0.30, 0.30) if twisty() else Vector3(2.0, 0.52, 0.24))
	rest_y = billet.size.z * 0.5
	wrench.visible = twisty()
	wrench.position = Vector3(1.0, 0, 0)
	wrench.rotation = Vector3.ZERO
	die.visible = false
	turns = 0.0; depths = []; wt = 0.0; wn = 0; press = -1
	need = 6.0 if twisty() else float(clampi(int(v.frequency), 4, 12))
	marks = []
	if not twisty():
		for i in int(need): marks.append({x = lerpf(-0.88, 0.88, (i + 0.5) / need), y = 0.0 if kind != "raindrop" else (0.12 if i % 2 == 1 else -0.12), done = 0.0})
	coach("[b]%s.[/b] Keep it glowing and %s." % [Eng.PATTERNS[kind].name, ("draw circles with your finger to twist the bar, about %d turns" % int(need)) if twisty() else "press each mark. Hold longer to go deeper"])
	ready_done(false)
	_prog()

func _prog() -> void:
	var k: float = turns / need if twisty() else marks.filter(func(m): return m.done > 0).size() / need
	progress(k, "%.1f turns" % turns if twisty() else "%d of %d marks" % [marks.filter(func(m): return m.done > 0).size(), int(need)])
	if k >= (0.35 if twisty() else 0.5): ready_done()

func _shape(o: Vector2, d: float) -> void:
	match kind:
		"ladder", "accordion", "ws", "feather":
			for j in 5: billet.paint(2, Vector2(o.x, (j - 2) * 0.12), 0.10, d, 0.7)
		"basketweave", "mosaic", "explosion":
			for j in 3: billet.paint(2, Vector2(o.x, (j - 1) * 0.17), 0.09, d, 0.9)
		_: billet.paint(2, o, 0.13, d, 0.6)

func down(p: Vector2) -> void:
	if not on_anvil(): return
	if twisty():
		last_a = _ang(p)
		return
	var o := on_bar(p)
	press = -1
	for i in marks.size():
		if marks[i].done <= 0.0 and absf(marks[i].x - o.x) < 0.13 and absf(o.y) < 0.6: press = i
	if press < 0: return
	press_t = 0.0
	wt += T; wn += 1
	die.visible = true
	Sfx.play("weld" if T > lo else "anvil_cold", 0.7)

func _ang(p: Vector2) -> float: return (p - st.cam.unproject_position(holder.position)).angle()

func drag(p: Vector2, _r: Vector2) -> void:
	if last_a == INF or not twisty() or not on_anvil(): return
	var a := _ang(p)
	var d := wrapf(a - last_a, -PI, PI)
	last_a = a
	if absf(d) > 0.7: return
	# cold steel fights back
	var give := clampf((T - 650.0) / (lo - 650.0), 0.08, 1.0)
	turns += absf(d) * give / TAU
	billet.sp("twist", turns * TAU * 0.8)
	wrench.rotation.x = -turns * TAU * 0.8
	T = maxf(20.0, T - absf(d) * 4.0)
	wt += T * absf(d); wn += 0
	depths.append([T, absf(d)])
	if fmod(turns, 0.5) < absf(d) / TAU: Sfx.play("creak", 0.6, 1.0 if give > 0.9 else 0.7); Cfg.buzz(6)
	_prog()

func up(_p: Vector2) -> void:
	last_a = INF
	if press >= 0:
		marks[press].done = clampf(press_t / 0.7, 0.15, 1.0)
		T = maxf(20.0, T - 10)
		press = -1
		die.visible = false
		_prog()

func tick(dt: float) -> void:
	cool_rate = 1.2
	fire(dt)
	if press >= 0:
		press_t += dt
		var d := clampf(press_t / 0.7, 0, 1)
		var m: Dictionary = marks[press]
		die.position = holder.position + Vector3(m.x, billet.size.z * (0.5 - 0.3 * d), -m.y)
		_shape(Vector2(m.x, m.y), d)
		if fmod(press_t, 0.12) < dt: st.burst("sparks", die.position, Vector3.UP, 0.3)
		Cfg.buzz(5)
	guide.paint = _paint_marks

func _paint_marks(c: Control) -> void:
	if twisty() or not on_anvil(): return
	for m in marks:
		var p := st.cam.unproject_position(holder.position + Vector3(m.x, billet.size.z * 0.5, -m.y))
		if m.done > 0: continue
		c.draw_arc(p, 13, 0, TAU, 24, Color.WHITE, 2.5, true)

func result() -> String:
	v.kind = kind
	if twisty():
		var tot := 0.0
		var s := 0.0
		for d in depths: s += d[0] * d[1]; tot += d[1]
		if tot < 0.5: return ""
		v.tempC = r5(s / tot)
		v.frequency = roundf(clampf(turns * 1.6, 2, 16))
		v.amplitude = 0.7
		return "%s worked in at about %d °C, %.1f turns." % [Eng.PATTERNS[kind].name, v.tempC, turns]
	var a := marks.filter(func(m): return m.done > 0)
	if a.is_empty(): return ""
	v.tempC = r5(wt / wn)
	v.frequency = roundf(clampf(a.size(), 2, 16))
	v.amplitude = r2(clampf(avg(a.map(func(m): return m.done)), 0.1, 1))
	return "%s pressed in at about %d °C, %d marks." % [Eng.PATTERNS[kind].name, v.tempC, a.size()]
