class_name ActShape
extends ActHot
## Hammer the bar into a blade: slide it along the anvil and strike each part while it's hot.

const N := 17
var lo := 0.0
var hi := 0.0
var m := PackedFloat32Array()
var u := 0.5 # the part over the anvil
var u_goal := 0.5
var strikes := 0
var missed := 0
var logs: Array = []
var peak := 0.0
var struck := false
var moved := 0.0
var from := Vector2.ZERO
var overwork := 0.0
var bounce := 0.0

func start() -> void:
	smithy()
	put_blade()
	blade.show_blade({blade = f.blade, type_id = f.type_id, bare = true, bright = Vector2.ZERO, morph = true, formed = false})
	holder.rotation.y = PI / 2
	rest_y = 0.11
	m.resize(N)
	m.fill(0.0)
	blade.set_morph(m)
	var w := f.window()
	lo = w.x; hi = w.y
	forge_c = 1320.0
	T = 20.0
	view = [Vector3(0.15, 0.0, -0.25), 0.0, -50.0, 6.4]
	st.look(view[0], view[1], view[2], view[3])
	bands([{lo = lo, hi = hi, label = "strike"}])
	coach("Heat the bar, then [b]tap to strike[/b] where it crosses the anvil. [b]Drag[/b] to slide it through%s." % (" (it feeds itself as you go)" if D.guides else ""))
	heat_pad()
	progress(0, "bar stock")
	guide.paint = _marks

func anvil_pos() -> Vector3: return Vector3(0, rest_y + bounce, u * blade.length)
func fire_off() -> Vector3: return Vector3(0, 0, u * blade.length)

func done_k() -> float:
	var s := 0.0
	for x in m: s += minf(1.0, x)
	return s / N

func down(p: Vector2) -> void: from = p; moved = 0.0

func drag(_p: Vector2, rel: Vector2) -> void:
	if not on_anvil(): return
	moved += rel.length()
	if moved > 12.0:
		u_goal = clampf(u_goal + rel.y / root.size.y * 9.0 / maxf(blade.length, 2.0), 0.02, 0.99)

func up(p: Vector2) -> void:
	if moved > 12.0 or not on_anvil(): return
	var h = st.ray_plane(p, Plane(Vector3.UP, 0.15))
	if h == null: return
	var wide := maxf(0.55, blade.shape.W * 0.01 if not blade.shape.is_axe else blade.shape.axe.D * 0.01)
	if absf(h.x) > wide + 0.5 or absf(h.z) > 1.6: return
	var uu := clampf(u - h.z / blade.length, 0.0, 1.0)
	var at := Vector3(clampf(h.x, -0.3, wide), 0.20, clampf(h.z, -0.9, 0.9))
	var hit_steel: bool = absf(at.x - wide * 0.25) < wide * 0.8 and u - h.z / blade.length > -0.03 and u - h.z / blade.length < 1.03
	swing(at, 0.85, func(): _hit(at, uu, hit_steel))

func _hit(at: Vector3, uu: float, on_steel: bool) -> void:
	strikes += 1
	if not on_steel:
		missed += 1
		Sfx.play("anvil_cold", 1.1, 1.2)
		say("Missed the steel", UI.WARN)
		Cfg.buzz(35)
		return
	blow_fx(at, T >= lo)
	struck = true
	var pl := pow(clampf((T - 600.0) / (hi - 600.0), 0, 1), 1.3)
	var amt := 0.05 + 0.42 * pl
	var c := uu * (N - 1)
	for i in N:
		var g := exp(-pow((i - c) / 1.25, 2.0))
		m[i] = minf(1.25, m[i] + amt * g)
		if m[i] > 1.12: overwork += g * 0.05
	blade.set_morph(m)
	T = maxf(20.0, T - 4.0)
	bounce = 0.05
	if T < lo and D.guides: say("Too cold", UI.COLD)
	elif T > hi + 20 and D.guides: say("Too hot", UI.BAD)
	if D.guides:
		# feed the least-finished part near here onto the anvil
		var best := -1
		for i in N:
			if m[i] < 0.93 and (best < 0 or absf(i - c) < absf(best - c)): best = i
		if best >= 0: u_goal = clampf(best / float(N - 1), 0.02, 0.98)

func tick(dt: float) -> void:
	bounce = move_toward(bounce, 0.0, dt * 0.6)
	u = lerpf(u, u_goal, 1.0 - exp(-dt * 9.0))
	var was := heating
	fire(dt)
	if heating: 
		if struck: logs.append({"peakC": roundf(peak), "strikeC": roundf(maxf(20, _strike_t))}); struck = false; peak = 0.0
		peak = maxf(peak, T)
	elif struck: _strike_t = T
	var k := done_k()
	progress(k, "%d%% shaped" % roundi(k * 100))
	if k >= 0.6: ready_done(true, "Done" if k >= 0.93 else "Stop here")
	if was and T > hi + 40 and D.guides: coach("It's getting [b]too hot[/b]. Pull it out.")

var _strike_t := 20.0

func _marks(c: Control) -> void:
	if not D.guides or not on_anvil(): return
	# a strip along the left edge: how far each part has been worked
	var x := 14.0
	var y0 := root.size.y * 0.30
	var hgt := root.size.y * 0.30
	for i in N:
		var r := Rect2(x, y0 + hgt * (1.0 - (i + 1.0) / N), 12, hgt / N - 2)
		c.draw_rect(r, UI.CARD2.lerp(UI.GOOD, minf(1.0, m[i])))
	var yy := y0 + hgt * (1.0 - u)
	c.draw_colored_polygon(PackedVector2Array([Vector2(x + 16, yy), Vector2(x + 26, yy - 7), Vector2(x + 26, yy + 7)]), Color.WHITE)

func result() -> String:
	if strikes - missed < 1: return ""
	if struck: logs.append({"peakC": roundf(peak), "strikeC": roundf(_strike_t)})
	f.heat_log = logs
	v.heats = float(maxi(1, logs.size()))
	v.tempC = r5(avg(logs.slice(0, maxi(1, logs.size() - 1)).map(func(x): return x.strikeC)))
	v.finishTempC = r5(logs[-1].strikeC)
	# patchy or overworked bars end up with a thinner, less even edge
	var lo_m := 1.0
	for x in m: lo_m = minf(lo_m, x)
	v.forgedEdgeMm = clampf(roundf((1.5 - overwork * 0.6 + (1.0 - lo_m) * 0.8) * 10) / 10.0, 0.4, 2.6)
	return "Forged to shape in %d heat%s with %d blows, finishing at %d °C." % [logs.size(), "" if logs.size() == 1 else "s", strikes, v.finishTempC]
