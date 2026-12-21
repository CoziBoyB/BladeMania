class_name ActBath
extends Act
## Two kinds of bath: the deep freeze after a quench, and the etch that brings a pattern up.

var cold := true
var room: Node3D
var blade: BladeNode
var L := 3.0
var k := 0.0 # how far under
var holding := false
var bath := "-78"
var etchant := "ferric-chloride"
var depth := 0.0
var colour := 0.0
var patina := false
var zone: Control
var smoke := 0.0

const RATE := {"ferric-chloride": 0.09, "coffee": 0.03, "muriatic": 0.15, "none": 0.0}
const COL := {"ferric-chloride": Color(0.16, 0.07, 0.015), "coffee": Color(0.05, 0.022, 0.008), "muriatic": Color(0.40, 0.42, 0.20), "none": Color(0.2, 0.3, 0.32)}

func start() -> void:
	cold = id == "cryo"
	st.light("shop" if not cold else "moon")
	blade = BladeNode.new()
	tools.add_child(blade)
	blade.show_blade({blade = f.blade, type_id = f.type_id, handle = f.handle, bare = not f.fitted, formed = true, bright = Vector2.ONE if not cold else Vector2(0.75, 0.75)})
	L = blade.length
	blade.rotation = Vector3(0, 0, -PI / 2)
	st.look(Vector3(0, L * 0.4, 0), 14, -20, maxf(9.0, L * 2.0 + 3.0))
	if cold:
		bath = str(v.tempC)
		work.add_child(UI.chips([["-78", "Dry ice, −78 °C"], ["-196", "Liquid nitrogen, −196 °C"]], bath, func(x): bath = x))
		coach("Some of the hard phase only forms far below zero. [b]Hold LOWER[/b] until the blade is right under.")
		pad("LOWER", "hold", "snowflake-2", UI.COLD, func(): holding = true, func(): holding = false)
		thermo.lo = -200; thermo.hi = 40; thermo.temper = false; thermo.visible = D.readouts
	else:
		etchant = v.etchant if v.etchant != "none" else "ferric-chloride"
		work.add_child(UI.chips([["ferric-chloride", "Ferric chloride"], ["coffee", "Coffee"], ["muriatic", "Muriatic acid"], ["none", "Polish only"]], etchant, func(x): etchant = x; _tank(); if x == "none": ready_done()))
		var opts := [["0", "No heat colour"], ["230", "Straw"], ["270", "Bronze"], ["300", "Blue"]]
		work.add_child(UI.chips(opts, "0", func(x): colour = float(x); _tint()))
		coach("[b]Hold DIP[/b] to bring the pattern up, then let go to look. %s Too long eats the surface." % ("Stop in the green zone." if D.guides else ""))
		pad("DIP", "hold", "fizzing-flask", UI.COLD, func(): holding = true, func(): holding = false)
		zone = Act.Thermo.new()
		zone.lo = 0; zone.hi = 100; zone.numbers = D.readouts; zone.unit = "%"
		if D.guides: zone.bands = [{lo = 65.0 - 15.0 * tol, hi = 65.0 + 15.0 * tol, label = "best contrast", col = UI.GOOD}]
		if D.guides or D.readouts: work.add_child(zone)
	_tank()
	progress(0, "")

func _tank() -> void:
	if room: room.queue_free()
	for q_ in st.sets: st.sets[q_].visible = false
	var c: Color = Color(0.55, 0.75, 0.9) if cold else COL[etchant]
	room = Rooms.tank("cold" if cold else "glass", c, 0.5, 2.3, L + 2.0)
	if not cold:
		# a glass jar, so you can watch the blade in the etch
		room.add_child(Geo.cyl(2.1, L + 1.4, Mats.flat(c, 0.08, 0.0, {alpha = 0.55 if etchant != "none" else 0.2}), Vector3(0, -(L + 1.4) * 0.5 - 0.05, 0)))
	tools.add_child(room)

func _tint() -> void:
	blade.sp("oxide", Color(Eng.heatColor(colour, false)) if colour > 0 else Color.WHITE)
	blade.sp("oxide_amt", 0.75 if colour > 0 else 0.0)
	Sfx.play("forge" if false else "sizzle" if false else "ui_tick")

func tick(dt: float) -> void:
	var was := k
	if cold: k = 1.0 if k >= 1.0 else clampf(k + (dt / 1.5 if holding else -dt / 3.0), 0, 1)
	else: k = move_toward(k, 1.0 if holding and etchant != "none" else 0.0, dt / 0.55)
	blade.position = Vector3(0, lerpf(L + 1.4, 0.3, smoothstep(0, 1, k)), 0)
	if was < 0.3 and k >= 0.3: Sfx.play("splash" if not cold else "ice", 0.8); room.get_meta("liquid").set_shader_parameter("ring", 1.0)
	if was > 0.5 and k <= 0.5 and not cold: Sfx.play("drip", 0.8)
	if cold:
		st.stream("cold", Vector3(0, 0.6, 0), Vector3.UP, 0.4 + 0.6 * k)
		room.get_meta("liquid").set_shader_parameter("boil", k * 0.8)
		Sfx.loop("sizzle", 0.35 * k)
		thermo.set_t(lerpf(20.0, float(bath), k))
		progress(k, "under" if k >= 1.0 else "")
		if k >= 1.0: ready_done()
	else:
		if k > 0.9:
			depth = clampf(depth + dt * RATE[etchant], 0, 1)
			room.get_meta("liquid").set_shader_parameter("boil", 0.2)
			Sfx.loop("sizzle", 0.15)
			if fmod(t, 0.3) < dt: Cfg.buzz(3)
		else: Sfx.loop("sizzle", 0.0)
		blade.sp("etch", depth)
		blade.sp("wet", 0.8 * k)
		zone.set_t(depth * 100)
		progress(depth / 0.65)
		if depth > 0.1: ready_done()

func result() -> String:
	if cold:
		if k < 1.0: return ""
		v.tempC = bath
		v.delayHours = 0.0
		return "Into %s straight after the quench." % ("liquid nitrogen" if bath == "-196" else "dry ice")
	var et := depth > 0.02
	v.merge({etchant = etchant if et else "none", etchDepth = roundf(depth * 100) / 100.0, heatColorC = colour, anodizeV = 0.0, patina = patina, kurouchi = false}, true)
	return "%s%s." % ["Etched in %s to %d%%" % [etchant.replace("-", " "), roundi(depth * 100)] if et else "Polished", ", heat coloured at %d °C" % colour if colour > 0 else ""]
