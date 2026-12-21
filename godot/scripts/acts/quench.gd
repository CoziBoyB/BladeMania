class_name ActQuench
extends Act
## Straight down into the tank, keep it moving, lift it out. The cooling curve comes from the quench model.

const LIQ := {"water": [Color(0.16, 0.24, 0.26), 0.75], "brine": [Color(0.20, 0.27, 0.26), 0.7], "fast-oil": [Color(0.20, 0.12, 0.03), 0.25], "medium-oil": [Color(0.15, 0.085, 0.02), 0.15],
	"slow-oil": [Color(0.10, 0.06, 0.02), 0.08], "canola": [Color(0.42, 0.30, 0.05), 0.45], "hot-oil": [Color(0.10, 0.05, 0.02), 0.08], "salt": [Color(0.62, 0.30, 0.10), 0.0], "plate": [Color(0.3, 0.3, 0.3), 0.0], "forced-air": [Color(0.3, 0.3, 0.3), 0.0], "air": [Color(0.3, 0.3, 0.3), 0.0]}
var room: Node3D
var blade: BladeNode
var qi: Dictionary
var curve: Dictionary
var ag := 0.2
var depth := 0.0
var shown := 0.0
var tilt := 0.0
var tilt_sum := 0.0
var tilt_n := 0
var wig := 0.0
var lx := 0.0
var lvx := 0.0
var q0 := Vector2.ZERO
var clock := 0.0
var started := false
var stopped := false
var pulled := false
var holding := false
var medium := ""
var L := 3.0
var med_row: Control
var temps: Label
var stage_l: Label

func start() -> void:
	medium = v.medium
	st.light("forge")
	st.fire_level = 0.0
	blade = BladeNode.new()
	tools.add_child(blade)
	blade.show_blade({blade = f.blade, type_id = f.type_id, bare = true, formed = true, bright = Vector2(0.75, 0.75)})
	blade.rotation_order = EULER_ORDER_YXZ
	L = blade.length
	st.look(Vector3(0, L * 0.35, 0), 10, -24, maxf(9.5, L * 2.0 + 3.0))
	med_row = UI.chips(Eng.QUENCH_MEDIA.keys().map(func(k): return [k, Eng.QUENCH_MEDIA[k].name.split(" (")[0]]), medium, func(k): medium = k; _tank())
	work.add_child(med_row)
	var r := UI.hb(14)
	temps = UI.num("", 20)
	stage_l = UI.label("", 14, UI.COLD, "Barlow-SemiBold", false)
	UI.add(r, [UI.grow(temps), stage_l])
	work.add_child(r)
	coach("Drag the blade [b]straight down[/b] into the tank, then [b]swirl[/b] it side to side. Leave it in until it's cool." )
	guide.paint = _chart
	_tank()
	done_b.text = "Lift it out"
	progress(0, "")

func _tank() -> void:
	v.medium = medium
	var l: Array = LIQ[medium]
	if room: room.queue_free()
	for k in st.sets: st.sets[k].visible = false
	room = Rooms.tank("air" if medium in ["air", "forced-air", "plate"] else "salt" if medium == "salt" else "steel", l[0], l[1], 2.3, maxf(6.0, L + 2.0))
	tools.add_child(room)
	if medium == "salt":
		room.get_meta("liquid").set_shader_parameter("glow", Color(1.0, 0.35, 0.08))
		room.get_meta("liquid").set_shader_parameter("glow_amt", 0.5)
	qi = f.quench_inputs()
	qi.medium = medium
	ag = 0.2
	curve = Eng.quenchCurve(JS.obj([qi, {"agitation": ag, "seconds": 40.0}]))

func dry() -> bool: return medium in ["air", "forced-air", "plate"]

func down(p: Vector2) -> void:
	holding = true
	q0 = Vector2(p.x, p.y - depth * root.size.y * 0.42)
	lx = p.x

func drag(p: Vector2, _r: Vector2) -> void:
	if stopped or not holding: return
	var d := clampf((p.y - q0.y) / (root.size.y * 0.42), 0, 1)
	var dx := p.x - q0.x
	tilt = clampf(dx / 4.0, -30, 30)
	if d > depth and depth < 0.75: tilt_sum += absf(tilt); tilt_n += 1
	var vx := p.x - lx
	if depth > 0.75 and signf(vx) != signf(lvx) and absf(vx) > 2: wig += 1.0
	lvx = vx; lx = p.x
	if started and d < 0.45 and depth >= 0.45 and clock > 0.8 and not cool(): pulled = true
	depth = d
	if depth > 0.75 and not started:
		started = true
		med_row.visible = false
		Cfg.buzz(60)
		st.shake(0.5)
		if dry(): Sfx.play("whoosh")
		else:
			Sfx.play("quench_in")
			st.burst("steam", Vector3(0, 0.3, 0), Vector3.UP, 1.0, null if medium in ["water", "brine"] else Color(0.32, 0.30, 0.28, 0.24))
			st.burst("water", Vector3(0, 0.1, 0), Vector3.UP, 0.7, null if medium in ["water", "brine"] else Color(0.35, 0.22, 0.06, 0.8))
		room.get_meta("liquid").set_shader_parameter("ring", 1.0)
	if started and pulled and depth < 0.2: _stop()
	if started and depth > 0.75:
		var a := clampf(0.15 + wig / maxf(2.0, clock * 1.2) * 0.35, 0, 1)
		if absf(a - ag) > 0.12 and task < 0:
			ag = a
			# solving the curve takes long enough to drop frames, so it happens off to the side
			var o: Dictionary = JS.obj([qi, {"agitation": ag, "seconds": 40.0}])
			task = WorkerThreadPool.add_task(func(): fresh = Eng.quenchCurve(o))

func up(_p: Vector2) -> void: holding = false; tilt = 0.0

func idx() -> int: return mini(curve.t.size() - 1, int(clock / 40.0 * (curve.t.size() - 1)))
func cool() -> bool: return clock >= 39 or curve.spine[idx()] < maxf(60, curve.bathC + 15)

func _stop() -> void:
	if stopped: return
	stopped = true
	ready_done(true, "Lift it out")

var task := -1
var fresh := {}
func _exit_tree() -> void:
	if task >= 0: WorkerThreadPool.wait_for_task_completion(task)

func tick(dt: float) -> void:
	if task >= 0 and WorkerThreadPool.is_task_completed(task):
		WorkerThreadPool.wait_for_task_completion(task)
		task = -1
		curve = fresh
	shown = lerpf(shown, depth, 1.0 - exp(-dt * 16.0))
	if started and depth > 0.75 and not stopped: clock += dt * 4.0 * clampf(D.speed, 0.7, 1.2)
	var i := idx()
	var e: float = curve.edge[i] if started else qi.startC
	var s: float = curve.spine[i] if started else qi.startC
	blade.set_heat(s, e)
	blade.rotation = Vector3(0, 0, -PI / 2 + deg_to_rad(tilt) * (1.0 if depth < 0.75 else 0.25))
	blade.position = Vector3(sin(t * 7.0) * 0.02 + (clampf(lx - q0.x, -60, 60) * 0.012 if depth > 0.75 else 0.0), lerpf(L + 1.5, 0.35, shown), 0)
	var stg: String = curve.stage[i] if started else ""
	var liq: ShaderMaterial = room.get_meta("liquid")
	var boil := 0.0
	if started and depth > 0.5 and not dry():
		boil = 1.0 if stg == "boiling" else 0.45 if stg == "vapour" else 0.08
		var watery := medium in ["water", "brine"]
		st.stream("steam" if watery else "smoke", Vector3(0, 0.2, 0), Vector3.UP, boil)
		if stg == "boiling" and fmod(t, 0.2) < dt: Cfg.buzz(5)
	liq.set_shader_parameter("boil", boil)
	Sfx.loop("boil", boil * 0.7)
	Sfx.loop("sizzle", clampf((s - 150) / 500.0, 0, 0.6) if started and depth > 0.5 else 0.0)
	temps.text = "Edge %d °C   Spine %d °C" % [e, s] if D.readouts else ("" if s < 60 else "Still hot" if s > 200 else "Warm")
	stage_l.text = "Hot and waiting" if not started else {"vapour": "Vapour blanket", "boiling": "Boiling", "convection": "Settling"}.get(stg, "") if D.guides else ""
	if started:
		progress(clampf(1.0 - (s - curve.bathC) / (qi.startC - curve.bathC), 0, 1), "%.0f s" % clock)
		if cool(): _stop()

## Edge and spine cooling against the time limit for hardening.
func _chart(c: Control) -> void:
	if not D.readouts: return
	var r := Rect2(root.size.x * 0.06, root.size.y * (st.free.position.y + st.free.size.y) - 96, root.size.x * 0.88, 84)
	c.draw_style_box(UI.box(Color(0.08, 0.07, 0.06, 0.78), 10), r.grow(6))
	var X := func(tt: float) -> float: return r.position.x + r.size.x * clampf(log(1 + tt * 4) / log(161.0), 0, 1)
	var Y := func(T: float) -> float: return r.end.y - r.size.y * clampf(T / maxf(900.0, qi.startC), 0, 1)
	var fo := UI.font("Barlow-SemiBold")
	if D.guides:
		var nose := minf(38.0, qi.nose)
		c.draw_rect(Rect2(X.call(nose), Y.call(700), maxf(0.0, r.end.x - X.call(nose)), Y.call(500) - Y.call(700)), Color(UI.BAD, 0.28))
		c.draw_string(fo, Vector2(minf(X.call(nose) + 4, r.end.x - 72), Y.call(585)), "too slow", 0, -1, 12, UI.BAD)
		c.draw_dashed_line(Vector2(r.position.x, Y.call(qi.ms)), Vector2(r.end.x, Y.call(qi.ms)), UI.COLD, 1.5, 6)
		c.draw_string(fo, Vector2(r.position.x + 2, Y.call(qi.ms) - 3), "hardens below", 0, -1, 12, UI.COLD)
	for k in [["spine", UI.MUTED], ["edge", UI.HOT]]:
		var last := Vector2.INF
		for j in range(0, idx() + 1 if started else 1, 1):
			var p := Vector2(X.call(curve.t[j]), Y.call(curve[k[0]][j]))
			if last != Vector2.INF: c.draw_line(last, p, k[1], 2.5, true)
			last = p
		c.draw_circle(last, 4, k[1])

func result() -> String:
	if not started: return ""
	var straight := clampf(1.0 - (tilt_sum / tilt_n if tilt_n else 0.0) / (35.0 * lerpf(1.0, tol, 0.5)), 0, 1)
	v.agitation = r2(ag)
	v.straightEntry = r2(straight)
	v.interrupted = pulled
	return "Quenched in %s, agitation %d%%%s." % [Eng.QUENCH_MEDIA[medium].name.to_lower(), roundi(ag * 100), ", pulled early" if pulled else ""]
