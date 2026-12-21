class_name ActWeld
extends ActHot
## Bring the loose stack to welding heat and set it with the hammer.

var lo := 0.0
var hi := 0.0
var setk := 0.0
var strikes := 0
var good := 0
var sum := 0.0
var at_heat := 0.0

func start() -> void:
	smithy()
	put_billet()
	billet.sp("flux", 0.75 if f.v("prep").atmosphere == "flux" else 0.0)
	billet.sp("gap", 1.0)
	var w := f.weld_window()
	lo = w.x; hi = w.y
	bands([{lo = lo, hi = hi, label = "weld"}])
	coach("Hold [b]HEAT[/b] until the stack is %s, let go, then [b]tap the billet[/b] to hammer it shut before it cools." % ("in the white zone (%d–%d °C)" % [lo, hi] if D.readouts else "bright yellow and the flux runs like oil"))
	heat_pad()
	progress(0, "0% set")

func down(p: Vector2) -> void:
	if not on_anvil(): return
	var o := on_bar(p)
	if o == Vector2.INF or absf(o.x) > 1.15 or absf(o.y) > 0.75: return
	o.x = clampf(o.x, -0.75, 0.75)
	var at := holder.position + Vector3(o.x, billet.size.z * 0.5, -clampf(o.y, -0.2, 0.2))
	swing(at, 0.7, func():
		strikes += 1
		sum += T
		var ok := T >= lo and T <= hi + 30
		blow_fx(at, ok)
		if ok: Sfx.play("weld", 0.8)
		good += 1 if ok else 0
		setk = clampf(setk + (0.12 if ok else 0.02), 0, 1)
		billet.sp("gap", 1.0 - setk)
		billet.paint(2, o, 0.2, 0.10, 0.4)
		say("Good heat" if ok else "Too cold" if T < lo else "Too hot", UI.GOOD if ok else UI.COLD if T < lo else UI.BAD)
		if not ok: coach("That was [b]%s[/b]. %s" % [Eng.heatName(T), "Back in the fire." if T < lo else "Let it drop a little."])
		T = maxf(20.0, T - 6.0)
		progress(setk, "%d%% set · %d blows" % [roundi(setk * 100), strikes])
		if setk >= 1.0: ready_done())

func tick(dt: float) -> void:
	fire(dt)
	if T >= lo: at_heat += dt * cool_rate
	if strikes >= 14: ready_done()

func result() -> String:
	if strikes == 0: return ""
	v.tempC = r5(sum / strikes)
	v.seconds = maxf(5.0, roundf(at_heat))
	v.pressure = r2(clampf(0.35 + 0.65 * (float(good) / strikes) * minf(1.0, strikes / 8.0), 0, 1))
	return "Set the weld with %d blows, averaging %d °C." % [strikes, v.tempC]
