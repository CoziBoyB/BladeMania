class_name ActGrind
extends ActStroke
## The belt grinder. Rough grind sets the bevels; the final grind is on hardened steel, so watch the heat.

const NEED := 6
var final := false
var blade: BladeNode
var room: Node3D
var side := 0
var passes := [0, 0]
var bright := [0.0, 0.0]
var quals: Array = []
var errs: Array = []
var speeds: Array = []
var edge_t := 25.0
var max_t := 25.0
var dunks := 0
var grind := "flat"
var tilt := 0.0
var press := 0.0
var spin_v := 0.0
var flipk := 0.0
var bars: Array = []
var belt_run := 0.0
var kinds := [["flat", "Flat"], ["full-flat", "Full flat"], ["hollow", "Hollow"], ["convex", "Convex"], ["scandi", "Scandi"], ["chisel", "Chisel"], ["sabre", "Sabre"]]

func start() -> void:
	final = id == "final-grind"
	room = st.use_set("grinder", Rooms.grinder)
	st.light("shop")
	var bt := f.bt()
	target_deg = (v.edgeAngle if final else bt.edgeAngle) / 2.0
	grind = v.grind if final else bt.grind
	blade = BladeNode.new()
	_show()
	tools.add_child(blade)
	st.look(Vector3(0, -0.1, 0.5), -30, -14, 8.4)
	begin_strokes()
	coach(("[b]Grind to the edge, both sides.[/b] Swipe across, keep your finger in the green, flip often. [b]Dunk[/b] before the edge colours." if final else "[b]Grind the bevels in.[/b] Swipe right across the screen with your finger on the green line. About %d passes a side." % NEED) if D.guides else "Swipe across the belt at a steady angle. Keep both sides even.")
	var r := UI.hb(12)
	for k in ["Side A", "Side B"]:
		var b := UI.vb(3)
		var br := UI.bar(0.0, UI.HOT, 8)
		UI.add(b, [UI.label(k, 13, UI.MUTED, "Barlow-SemiBold", false), br])
		bars.append(br)
		r.add_child(UI.grow(b))
	if final: work.add_child(UI.chips(kinds, grind, func(k): grind = k))
	work.add_child(r)
	pad("FLIP", "other side", "cycle", UI.COLD, func(): _flip())
	if final:
		pad("DUNK", "in water", "water-splash", UI.COLD, func(): _dunk())
		thermo.lo = 20; thermo.hi = 360; thermo.temper = true
		bands([{lo = 20.0, hi = 200.0, label = "edge safe", col = UI.GOOD}])
	_upd()

func _show() -> void:
	var base := 0.55 if final else 0.0
	blade.show_blade({blade = f.blade, type_id = f.type_id, handle = f.handle, bare = not f.fitted, formed = true,
		bright = Vector2(maxf(base, bright[0]), maxf(base, bright[1]))})

func _flip() -> void:
	side = 1 - side
	flipk = 1.0
	Sfx.play("whoosh", 0.4)
	Cfg.buzz(8)
	_upd()

func _dunk() -> void:
	edge_t = 25.0
	dunks += 1
	Sfx.play("water_dunk")
	if max_t > 90: st.burst("steam", Vector3(0, 0, 0.6), Vector3.UP, 0.6)
	st.burst("water", Vector3(0, -0.4, 0.6), Vector3.UP, 0.4)
	Cfg.buzz(15)

func _upd() -> void:
	for i in 2: UI.set_bar(bars[i], clampf(float(passes[i]) / NEED, 0, 1), UI.HOT if side == i else UI.MUTED)
	progress((mini(NEED, passes[0]) + mini(NEED, passes[1])) / (2.0 * NEED), "A %d · B %d" % passes)
	if passes[0] + passes[1] >= 2: ready_done()

func stroke(s: Dictionary) -> void:
	passes[side] += 1
	quals.append(s.q); errs.append(s.err); speeds.append(s.speed)
	bright[side] = clampf(float(passes[side]) / NEED, 0, 1)
	blade.sp("bright", Vector2(maxf(0.55 if final else 0.0, bright[0]), maxf(0.55 if final else 0.0, bright[1])))
	if final:
		edge_t += 35 + 120 * s.speed * (0.6 + 0.4 * (1 - s.q))
		max_t = maxf(max_t, edge_t)
	Cfg.buzz(8 if s.q > 0.7 else 25)
	if D.guides: say("On the line" if s.q > 0.8 else "Wandered a bit" if s.q > 0.5 else "Off the angle", UI.GOOD if s.q > 0.8 else UI.WARN)
	_upd()

func tick(dt: float) -> void:
	flipk = move_toward(flipk, 0.0, dt * 3.0)
	press = move_toward(press, 1.0 if on else 0.0, dt * 9.0)
	tilt = lerpf(tilt, deg_to_rad(target_deg * 0.5 + err * 16.0) if on else 0.0, 1.0 - exp(-dt * 14.0))
	var L := blade.length
	var sg := 1.0 if side == 0 else -1.0
	# edge up; side B turns the blade end for end, like changing hands
	blade.rotation = Vector3(PI + tilt, 0, 0) if side == 0 else Vector3(-tilt, 0, PI)
	blade.rotate_y(flipk * PI * 0.9)
	var hw: float = blade.shape.W * 0.005 if not blade.shape.is_axe else 0.3
	blade.position = Vector3(-u * L * sg, hw * 0.2 - 0.25, 0.10 + (1.0 - press) * 0.55 + flipk * 1.6)
	if blade.shape.is_axe: blade.position.x = 0.0
	spin_v = move_toward(spin_v, 1.0, dt * 1.5)
	belt_run += dt * spin_v * 7.0
	room.get_meta("belt").set_shader_parameter("run", belt_run)
	for w in room.get_meta("wheels"): w.rotation.x -= dt * spin_v * 18.0
	Sfx.loop("grinder", 0.42 * spin_v, 1.0 - 0.08 * press)
	if on and press > 0.6:
		st.stream("grind", Vector3(0, 0.0, 0.08), Vector3(0.08, -1, 0.42), 0.9 if not final else 0.6)
		if fmod(t, 0.16) < dt: Sfx.play("grind_contact", 0.55, 1.0 + 0.1 * err)
	if final:
		edge_t = 25.0 + (edge_t - 25.0) * exp(-dt / 6.0)
		thermo.set_t(edge_t)
		blade.sp("oxide", Color(Eng.heatColor(max_t, false)))

func result() -> String:
	var total: int = passes[0] + passes[1]
	if total == 0: return ""
	var qq := avg(quals)
	var bal := 1.0 - absf(passes[0] - passes[1]) / float(maxi(1, maxi(passes[0], passes[1])))
	var dn := minf(passes[0], passes[1]) / NEED
	var g: Dictionary = f.blade.geometry
	var s0: float = JS.nn(g.get("behindEdgeMm"), 1.2 if final else 2.0)
	var goal: float = f.bt().behindEdgeMm if final else minf(1.2, s0)
	var edge := maxf(0.05 if final else 0.2, s0 - (s0 - goal) * minf(1.3, dn))
	if not final:
		v.removalMm = r2(clampf(total * 0.06, 0, 1.5))
		v.behindEdgeMm = roundf(edge * 10) / 10.0
		v.symmetry = r2(clampf(0.55 * bal + 0.45 * qq, 0, 1))
		v.plungeRadiusMm = roundf((1 + 3 * qq) * 10) / 10.0
		return "Rough ground %d + %d passes, %d%% on the angle." % [passes[0], passes[1], roundi(qq * 100)]
	v.behindEdgeMm = roundf(edge * 100) / 100.0
	v.edgeAngle = roundf(target_deg * 2.0 * (1 - 0.25 * avg(errs)))
	v.grind = grind
	v.coolant = "none" if max_t > 260 else "dunk" if dunks > 0 else "wet"
	v.aggression = r2(clampf(avg(speeds), 0, 1))
	return "Final ground %d + %d passes, dunked %d×." % [passes[0], passes[1], dunks]
