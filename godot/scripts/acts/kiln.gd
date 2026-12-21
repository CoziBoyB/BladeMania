class_name ActKiln
extends Act
## Hardening and tempering in the kiln: set the dial, wait for the steel to catch up, soak, take it out.

var hard := true
var room: Node3D
var blade: BladeNode
var lo := 0.0
var hi := 0.0
var goal := 5.0
var T := 20.0
var kiln := 20.0
var dial := 20.0
var soak := 0.0
var sum := 0.0
var nn := 0
var atmo := "foil"
var clay := false
var cyc: Array = []
var big: Label
var cyc_l: Label
var thick := 6.0
var foil: MeshInstance3D
var max_t := 20.0

func start() -> void:
	hard = id == "austenitize"
	room = st.use_set("kiln", Rooms.kiln)
	st.light("forge")
	st.fire_level = 0.0
	var r := f.rec()
	var tg: float = (r.austenitizeC if JS.t(r.austenitizeC) else v.tempC) if hard else (r.temperC if JS.t(r.temperC) else v.tempC)
	lo = tg - (10.0 if hard else 12.0) * tol
	hi = tg + (15.0 if hard else 12.0) * tol
	goal = maxf(1.0, r.soakMin if JS.t(r.soakMin) else 5.0) if hard else 2.0
	thick = f.bt().spineMm * 1.6 + 1.5
	blade = BladeNode.new()
	_show()
	tools.add_child(blade)
	blade.rotation = Vector3(0, PI / 2, 0)
	blade.position = Vector3(0, -2.1 + 1.0 + (blade.shape.W * 0.005 if not blade.shape.is_axe else 0.4), -0.9)
	st.look(Vector3(0, -0.1, -3.0), 9, -13, 12.5)
	thermo.lo = 20; thermo.hi = 1250 if hard else 420; thermo.temper = not hard
	bands([{lo = lo, hi = hi, label = "harden" if hard else "temper"}])
	var by: String = "%d–%d °C" % [lo, hi] if D.guides else "%d °C" % tg if D.readouts else Eng.heatName(tg) if hard else "a %s oxide colour" % ["straw", "bronze", "purple", "blue"][clampi(int((tg - 200) / 30.0), 0, 3)]
	coach(("Set the dial so the blade reaches [b]%s[/b], then soak it about [b]%d min[/b]. The steel lags behind the kiln." % [by, goal]) if hard else ("Temper at [b]%s[/b] for about 2 hours, cool it, and [b]do it again[/b]. Hotter is tougher but softer." % by))
	if hard:
		atmo = v.atmosphere
		clay = v.clay
		work.add_child(UI.chips([["foil", "Foil wrap"], ["oven", "Bare in kiln"], ["salt", "Salt pot"], ["open-forge", "Open forge"]], atmo, func(k): atmo = k; _show()))
		work.add_child(UI.switch("Clay on the spine (hamon line)", clay, func(x): clay = x; _show()))
	var row := UI.hb(14)
	big = UI.num("0", 30)
	UI.add(row, [big, UI.grow(UI.sub("min in the zone" if hard else "hours in the zone"))])
	if not hard:
		cyc_l = UI.strong("0 cycles", 16)
		UI.add(row, [cyc_l, UI.button("Cool & repeat", func(): _again(), "plain", "snowflake-2", 15)])
	work.add_child(row)
	work.add_child(UI.slider("Kiln dial", 20, 1250 if hard else 420, 5, 20, func(x: float): return "off" if x < 25 else ("%d °C" % x if D.readouts else "%d%%" % roundi(x / (12.5 if hard else 4.2))),
		func(x: float): dial = x, func(x: float): return Color(Eng.incandescence(x).hex) if hard else Color(Eng.heatColor(x, false))))
	done_b.text = "Pull it out" if hard else "Done"
	Sfx.play("creak", 0.6)

func _show() -> void:
	blade.show_blade({blade = f.blade, type_id = f.type_id, bare = true, formed = true, bright = Vector2(0.9, 0.9) if f.blade.completed.has("rough-grind") else Vector2(0.1, 0.1)})
	if foil: foil.queue_free(); foil = null
	if hard and atmo == "foil" and not blade.shape.is_axe:
		# a loose stainless envelope around the back half, so the blade still shows
		var L := blade.length
		var W := blade.shape.W * 0.01
		var fm := Mats.flat(Color(0.75, 0.74, 0.72), 0.3, 1.0, {both = true})
		foil = Geo.node(Geo.tube(func(a: float, b: float) -> Vector3:
			var k := 1.0 + 0.10 * sin(a * 41.0) * sin(b * 5.0 + a * 13.0)
			return Vector3(L * (0.45 + 0.62 * a), -W * 0.5 + cos(b) * (W * 0.62 + 0.06) * k, sin(b) * 0.11 * k), 40, 22, fm, false, true))
		blade.add_child(foil)
	if hard and clay:
		blade.sp("oxide", Color(0.45, 0.38, 0.30))
		blade.sp("oxide_amt", 0.5)

func _again() -> void:
	if soak < 0.25: return
	cyc.append(soak)
	soak = 0.0
	T = 40.0
	Sfx.play("steam_out", 0.4)
	st.burst("smoke", Vector3(0, 0.5, 0.5), Vector3.UP, 0.4)
	cyc_l.text = "%d cycle%s" % [cyc.size(), "" if cyc.size() == 1 else "s"]

func tick(dt: float) -> void:
	kiln = move_toward(kiln, dial, dt * (420.0 if hard else 160.0))
	var g := dt * (60.0 if hard else 1800.0)
	var tau := (90.0 if hard else 300.0) * (thick / 6.0)
	var k := kiln + (40.0 * sin(t * 1.4) if atmo == "open-forge" and hard and kiln > 200 else 0.0)
	T = k + (T - k) * exp(-g / tau)
	max_t = maxf(max_t, T)
	if T >= lo and T <= hi + 10: soak += g / (60.0 if hard else 3600.0)
	if T > lo - 40: sum += T; nn += 1
	blade.set_heat(T if hard else 20.0, T if hard else 20.0)
	if foil: (foil.material_override if foil.material_override else foil.mesh.surface_get_material(0)).emission_enabled = false
	if not hard and max_t > 170:
		blade.sp("oxide", Color(Eng.heatColor(max_t, false)))
		blade.sp("oxide_amt", clampf((max_t - 170) / 60.0, 0, 0.8))
	var glow: StandardMaterial3D = room.get_meta("glow")
	var c: Dictionary = Eng.incandescence(maxf(kiln, 500.0))
	var on := smoothstep(480.0, 1150.0, kiln)
	glow.emission = Color(c.hex)
	glow.emission_energy_multiplier = on * 1.0
	room.get_meta("coil").emission_energy_multiplier = clampf((dial - kiln) / 60.0 + on, 0.0, 1.0) * 3.4
	var L: OmniLight3D = room.get_meta("light")
	L.light_color = Color(c.hex).lerp(Color(1, 0.75, 0.5), 0.3)
	L.light_energy = 0.5 + on * 2.6
	Sfx.loop("kiln", 0.25 + 0.5 * smoothstep(100, 1000, kiln))
	thermo.set_t(T)
	big.text = UI.fmt(soak, 1) if D.readouts else UI.fmt(soak, 0)
	var pr := soak / goal if hard else (cyc.size() + minf(1.0, soak / goal)) / 2.0
	progress(pr, "" if not D.guides else "heating" if T < lo - 5 else "too hot" if T > hi + 10 else "soaking")
	if (soak >= 0.5 or (nn > 60 and not D.guides)) if hard else (soak >= 0.25 or not cyc.is_empty()): ready_done()

func result() -> String:
	if nn == 0: return ""
	var a := r5(sum / nn)
	v.tempC = a
	if hard:
		v.soakMin = maxf(0.0, roundf(soak))
		v.atmosphere = atmo
		v.clay = clay
		return "Held %.1f min around %d °C (%s)%s." % [soak, a, {"foil": "foil wrapped", "oven": "bare in the kiln", "salt": "salt pot", "open-forge": "open forge"}[atmo], " with clay on the spine" if clay else ""]
	if soak > 0.25 or cyc.is_empty(): cyc.append(soak)
	v.cycles = float(clampi(cyc.size(), 1, 4))
	v.hours = maxf(0.5, roundf(avg(cyc) * 2.0) / 2.0)
	return "Tempered %d× at about %d °C, %s h each." % [v.cycles, a, UI.fmt(v.hours, 1)]
