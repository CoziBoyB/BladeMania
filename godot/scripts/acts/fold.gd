class_name ActFold
extends ActHot
## Fold the billet by hand: chisel it at the middle, swing the free half over, weld it. Each fold doubles the layers.

var lo := 0.0
var hi := 0.0
var phase := "count" # count, cut, fold, weld, all
var want := 3
var n := 0
var L0 := 1.0
var folds: Array = []
var cut_x := 0.0
var ang := 0.0
var skew := 0.0
var from := Vector2.ZERO
var hits := 0
var hit_t := 0.0
var layers := 1.0
var gridl: Label
var chisel: Node3D
var strip := Vector3(2.0, 0.5, 0.17)
var drag_on := false
var count_row: Control

func start() -> void:
	smithy()
	T = 1180.0
	put_billet()
	billet.reshape(strip)
	rest_y = strip.z * 0.5
	billet.sp("gap", 0.0)
	billet.sp("flux", 0.6)
	L0 = Eng.totalLayers(f.blade)
	layers = L0
	billet.set_layers(L0)
	var w := f.weld_window()
	lo = w.x; hi = w.y
	bands([{lo = lo, hi = hi, label = "weld"}])
	chisel = Node3D.new()
	chisel.add_child(Geo.node(Geo.rbox(Vector3(0.16, 0.9, 0.62), 0.03, Mats.metal("blackened")), null, Vector3(0, 0.62, 0)))
	chisel.add_child(Geo.node(Geo.rbox(Vector3(0.05, 0.3, 0.60), 0.02, Mats.metal("steel")), null, Vector3(0, 0.15, 0)))
	chisel.visible = false
	tools.add_child(chisel)
	heat_pad("to welding heat")
	want = clampi(int(v.times), 1, 6)
	count_row = UI.hb(12)
	gridl = UI.label("", 15, UI.MUTED, "Barlow-Regular", false)
	var big := UI.num(str(want), 34)
	var upd := func(d: int):
		want = clampi(want + d, 1, 7)
		big.text = str(want)
		gridl.text = "folds → %d layers" % (L0 * pow(2, want))
		Sfx.play("ui_tick")
	UI.add(count_row, [UI.icon_btn("minus", func(): upd.call(-1), "Fewer folds"), big, UI.icon_btn("plus", func(): upd.call(1), "More folds"), UI.grow(gridl)])
	work.add_child(count_row)
	upd.call(0)
	pads.visible = false
	coach("[b]How many folds?[/b] Each one doubles the layers. Three to five gives a bold pattern; more makes it finer.")
	ready_done(true, "Start folding")
	progress(0, "%d layers" % layers)

func set_phase(p: String) -> void:
	phase = p
	chisel.visible = p == "cut"
	pads.visible = p == "weld"
	var h := "Fold %d of %d. " % [n + 1, want]
	if p == "cut":
		ang = 0.0; skew = 0.0; cut_x = 0.0; hits = 0; hit_t = 0.0
		for k in [["fold", 0.0], ["skew", 0.0], ["cut", 0.0], ["cut_x", 0.0]]: billet.sp(k[0], k[1])
		coach(h + "Slide the [b]chisel to the middle[/b] and let go to strike." )
	if p == "fold": coach(h + "Drag the [b]right half up and over[/b] so it lands square on the left half.")
	if p == "weld": coach(h + "[b]HEAT[/b] to welding, then [b]tap the billet three times[/b].")
	progress((n + ["cut", "fold", "weld"].find(p) / 3.0) / want, "%d layers" % layers)

func _done() -> void:
	if phase == "count":
		count_row.visible = false
		Sfx.play("ui_ok")
		ready_done(false, "Done")
		set_phase("cut")
		return
	super()

func down(p: Vector2) -> void:
	var o := on_bar(p)
	if o == Vector2.INF: return
	drag_on = true
	from = p
	if phase == "cut": drag(p, Vector2.ZERO)
	elif phase == "weld" and on_anvil() and absf(o.x) < 1.2: _weld_blow(o)

func drag(p: Vector2, _rel: Vector2) -> void:
	if not drag_on: return
	if phase == "cut":
		var o := on_bar(p)
		cut_x = clampf(o.x, -0.6, 0.6)
		chisel.position = Vector3(cut_x, rest_y + strip.z * 0.5, 0)
		billet.sp("cut_x", cut_x)
	elif phase == "fold":
		# across the screen is the swing; drifting up or down twists it off square
		var span := root.size.x * 0.62
		ang = clampf((from.x - p.x) / span, 0, 1) * PI
		var drift: float = clampf((p.y - from.y) / (root.size.y * 0.30), -1, 1)
		skew = drift * 0.55 * smoothstep(0.15, 1.0, ang / PI)
		billet.sp("fold", ang)
		billet.sp("skew", skew)

func up(_p: Vector2) -> void:
	if not drag_on: return
	drag_on = false
	if phase == "cut":
		var at := Vector3(cut_x, rest_y + strip.z * 0.5 + 1.05, 0)
		swing(at, 0.6, func():
			blow_fx(at, true)
			billet.sp("cut", 1.0)
			chisel.visible = false
			var tw := create_tween()
			tw.tween_interval(0.25)
			tw.tween_callback(func(): if not over: set_phase("fold")))
	elif phase == "fold":
		if ang < PI * 0.8:
			var a0 := ang
			create_tween().tween_method(func(x: float): billet.sp("fold", x); ang = x, a0, 0.0, 0.25)
			say("Swing it all the way over", UI.COLD)
			return
		# how far the corners miss: skew at the free end, plus a short half
		var free := strip.x * 0.5 - cut_x
		var land := absf(sin(skew)) * free + absf(cut_x) * 2.0
		var al := q(land / 0.36)
		billet.sp("fold", PI)
		folds.append({"alignment": roundf(al * 100) / 100.0, "tempC": 0.0, "cutOffset": roundf(cut_x / strip.x * 100) / 100.0})
		st.shake(0.4)
		Sfx.play("anvil", 0.6, 0.8)
		Cfg.buzz(15 if al > 0.85 else 40)
		if D.guides: say("Square" if al > 0.85 else "A bit off square" if al > 0.55 else "Well off square", UI.GOOD if al > 0.85 else UI.WARN)
		set_phase("weld")

func _weld_blow(o: Vector2) -> void:
	var at := holder.position + Vector3(clampf(o.x, -0.9, cut_x), strip.z * 1.5, 0)
	swing(at, 0.7, func():
		blow_fx(at, T >= lo)
		if T >= lo: Sfx.play("weld", 0.8)
		if D.guides: say("Good heat" if T >= lo and T <= hi + 30 else "Too cold" if T < lo else "Too hot", UI.GOOD if T >= lo and T <= hi + 30 else UI.COLD)
		hits += 1
		hit_t += T
		T = maxf(20.0, T - 8)
		if hits >= 3 and phase == "weld":
			folds[-1].tempC = roundf(hit_t / hits)
			n += 1
			layers *= 2
			var tw := create_tween()
			tw.tween_interval(0.25)
			tw.tween_callback(func(): if not over: _next()))

func _next() -> void:
	# drawn back out to full length, ready for the next one
	for k in [["fold", 0.0], ["skew", 0.0], ["cut", 0.0]]: billet.sp(k[0], k[1])
	billet.set_layers(layers)
	billet.scale = Vector3(0.55, 1.0, 1.9)
	Sfx.play("anvil", 0.7)
	st.burst("sparks", holder.position, Vector3.UP, 0.8)
	create_tween().tween_property(billet, "scale", Vector3.ONE, 0.45).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	if n >= want:
		phase = "all"
		pads.visible = false
		coach("[b]%d folds, %d layers.[/b]" % [n, layers])
		progress(1, "%d layers" % layers)
		ready_done(true, "Done")
	else: set_phase("cut")

func tick(dt: float) -> void:
	cool_rate = 3.0 if phase == "weld" else 0.7
	if phase == "count": T = maxf(T, 1100.0)
	fire(dt)
	if n >= 1 and phase != "all" and phase != "count": ready_done(true, "Stop at %d layers" % layers)

func result() -> String:
	var a := folds.filter(func(x): return x.tempC > 0)
	if a.is_empty(): return ""
	v.folds = a
	v.times = float(a.size())
	v.pieces = 2.0
	v.tempC = r5(avg(a.map(func(x): return x.tempC)))
	return "Folded by hand %d time%s, %d layers." % [a.size(), "" if a.size() == 1 else "s", layers]
