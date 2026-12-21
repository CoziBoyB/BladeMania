class_name ActCycles
extends ActHot
## Heat and cool, over and over: normalising, wootz cycling, and the one-off anneal.

var kind := "normalize"
var lo := 0.0
var hi := 0.0
var lo2 := 0.0
var hi2 := 0.0
var cool_to := 560.0
var want := 3
var peak := 0.0
var armed := false
var cycles: Array = []
var row: HBoxContainer
var buried := false

func start() -> void:
	kind = id
	smithy()
	if f.blade.completed.has("shape"):
		put_blade()
		view = [Vector3(0, 0.0, 0), 0.0, -46.0, clampf(blade.length * 1.5, 6.0, 15.0)]
		blade.rotation = Vector3(-PI / 2, 0, 0)
		holder.rotation.y = PI / 2
		st.look(view[0], view[1], view[2], view[3])
	else: put_billet(); billet.sp("gap", 0.0)
	# this is about peak temperatures, not minutes, so the clock runs fast
	heat_rate = 20.0 if kind == "wootz" else 10.0
	cool_rate = (48.0 if kind == "wootz" else 30.0) / maxf(0.8, D.speed)
	forge_c = 1300.0
	thick = maxf(thick, 5.0)
	var r := f.rec()
	var norm: float = r.normalizeC if JS.t(r.normalizeC) else 870.0
	var bs := []
	match kind:
		"wootz":
			var c: float = v.tempC
			lo = c - 30; hi = c + 30; want = 8
			coach("Heat to the zone, let it go black, and repeat [b]eight or so times[/b]. Each cycle grows the bands that make the pattern.")
		"anneal":
			lo = 730; hi = 790; want = 1
			coach("Heat to the zone, then [b]BURY[/b] it so it cools slowly.")
		_:
			lo = norm - 20; hi = norm + 40
			lo2 = maxf(700, norm - 130); hi2 = norm - 50
			bs.append({lo = lo2, hi = hi2, label = "refine", col = UI.GOOD})
			coach("Heat into the [b]white zone[/b] and let it cool until it's black. Then once or twice more in the [b]green zone[/b] to tighten the grain.")
	bs.append({lo = lo, hi = hi, label = {"wootz": "cycle", "anneal": "anneal"}.get(kind, "normalise")})
	bands(bs)
	thermo.hi = 1200.0
	row = UI.hb(8)
	row.custom_minimum_size.y = 30
	work.add_child(row)
	row.add_child(UI.sub("No cycles yet"))
	heat_pad("let go to cool")
	if kind == "anneal": pad("BURY", "slow cool", "snowflake-2", UI.COLD, func(): _bury())
	progress(0, "")

func anvil_pos() -> Vector3: return Vector3(0, rest_y + 0.5, (blade.length * 0.45 if blade else 0.0))
func fire_off() -> Vector3: return Vector3(0, 0, blade.length * 0.45 if blade else 0.0)

func _bury() -> void:
	if peak < 600 or buried: return
	buried = true
	cycles = [roundf(peak)]
	T = 300.0
	Sfx.play("steam_out", 0.5)
	st.burst("dust", holder.position, Vector3.UP, 1.0)
	_list()
	ready_done()

func _list() -> void:
	UI.clear(row)
	for c in cycles:
		var hot: bool = c >= lo - 30
		var p := PanelContainer.new()
		p.add_theme_stylebox_override("panel", UI.box(Color(UI.HOT if hot else UI.GOOD, 0.25), 8, UI.HOT if hot else UI.GOOD, 1, 5))
		p.add_child(UI.label(str(int(c)) if D.readouts else "●", 14, UI.TEXT, "Barlow-SemiBold", false))
		row.add_child(p)

func tick(dt: float) -> void:
	if buried: return
	fire(dt)
	if heating: peak = maxf(peak, T); armed = true
	if kind != "anneal" and armed and not heating and T < cool_to and peak > 650:
		cycles.append(roundf(peak))
		peak = 0.0
		armed = false
		_list()
		Sfx.play("ui_tick")
		Cfg.buzz(15)
		ready_done()
	progress(float(cycles.size()) / want, "%d cycle%s" % [cycles.size(), "" if cycles.size() == 1 else "s"])

func result() -> String:
	if cycles.is_empty(): return ""
	if kind == "anneal":
		v.tempC = cycles[0]
		return "Heated to %d °C and buried to cool slowly." % cycles[0]
	if kind == "wootz":
		v.tempC = r5(avg(cycles))
		v.cycles = float(cycles.size())
		return "Cycled %d times, averaging %d °C." % [cycles.size(), v.tempC]
	var a := cycles.filter(func(c): return c >= lo - 30)
	var b := cycles.filter(func(c): return c < lo - 30)
	v.tempC = r5(avg(a if not a.is_empty() else cycles))
	v.cycles = float(clampi(a.size(), 1, 3))
	v.refineCycles = float(mini(4, b.size()))
	return "Normalised %d× at about %d °C, with %d refining cycle%s." % [v.cycles, v.tempC, v.refineCycles, "" if v.refineCycles == 1 else "s"]
