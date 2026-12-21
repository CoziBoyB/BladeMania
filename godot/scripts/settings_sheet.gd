class_name SettingsSheet
extends RefCounted
## Everything the player can change, in four tabs. Opened by the gear, which is always on screen.

static var tab := "display"

static func open(app) -> Sheet:
	var sh := Sheet.open(app.root, "Settings", "gear", 0.80)
	_fill(sh, app)
	return sh

static func _fill(sh: Sheet, app) -> void:
	var y := sh.scroll.scroll_vertical
	UI.clear(sh.body)
	UI.clear(sh.foot)
	var redo := func(): _fill(sh, app)
	sh.body.add_child(UI.chips([["display", "Display", "sun"], ["picture", "Picture", "photo"], ["sound", "Sound", "volume"], ["play", "Play", "sword-hilt"]], tab, func(t): tab = t; sh.scroll.scroll_vertical = 0; redo.call()))
	var b := sh.body
	var pct := func(x: float) -> String: return "%d%%" % roundi(x * 100)
	var sl := func(k: String, n: String, lo: float, hi: float, step: float, f: Callable, note := ""):
		b.add_child(UI.slider(n, lo, hi, step, Cfg.v[k], f, func(x): Cfg.put(k, x)))
		if note != "": b.add_child(UI.sub(note, 13))
	var seg := func(k: String, n: String, opts: Array, note := ""):
		b.add_child(UI.strong(n, 16))
		b.add_child(UI.chips(opts, Cfg.v[k], func(x): Cfg.put(k, x); redo.call(), true))
		if note != "": b.add_child(UI.sub(note, 13))
	var sw := func(k: String, n: String, note := ""): b.add_child(UI.switch(n, Cfg.v[k], func(x): Cfg.put(k, x), note))
	match tab:
		"display":
			seg.call("preset", "Graphics quality", [["battery", "Battery saver"], ["balanced", "Balanced"], ["high", "High"], ["ultra", "Ultra"]] + ([["custom", "Custom"]] if Cfg.v.preset == "custom" else []), "Pick one, or fine-tune it below.")
			sl.call("scale", "3D sharpness", 0.4, 1.0, 0.05, pct, "Lower is faster and cooler. Text stays sharp.")
			seg.call("fps", "Frame rate", [[30.0, "30"], [60.0, "60"], [90.0, "90"], [120.0, "120"]])
			seg.call("aa", "Smooth edges", [["off", "Off"], ["fxaa", "Fast"], ["msaa2", "2×"], ["msaa4", "4×"]])
			seg.call("shadows", "Shadows", [["off", "Off"], ["hard", "Hard"], ["soft", "Soft"]])
			sw.call("glow", "Glow", "Bloom around hot steel and sparks")
			sw.call("dof", "Background blur when zoomed in")
			sl.call("particles", "Sparks, smoke and splashes", 0.2, 1.5, 0.1, pct)
			b.add_child(UI.strong("Interface", 16))
			sl.call("ui_scale", "Text and button size", 0.85, 1.3, 0.05, pct, "Applies when you close settings.")
			sw.call("high_contrast", "High contrast", "Black panels, white outlines. Applies when you close settings.")
		"picture":
			seg.call("backdrop", "Background", Stage.BACKDROP_NAMES)
			sl.call("blur", "Background softness", 0.0, 1.0, 0.05, pct)
			sl.call("bright", "Brightness", 0.6, 1.5, 0.05, pct)
			sl.call("contrast", "Contrast", 0.7, 1.4, 0.05, pct)
			sl.call("saturation", "Colour", 0.0, 1.5, 0.05, pct)
			sl.call("fov", "Camera width", 28.0, 60.0, 1.0, func(x): return "%d°" % x)
		"sound":
			sl.call("master", "Everything", 0.0, 1.0, 0.05, pct)
			sl.call("sfx", "Hammering, cutting and taps", 0.0, 1.0, 0.05, pct)
			sl.call("ambience", "Fire and machines", 0.0, 1.0, 0.05, pct)
			sl.call("music", "Music", 0.0, 1.0, 0.05, pct)
			b.add_child(UI.button("Play a test sound", func(): Sfx.play("anvil"), "plain", "volume"))
			sw.call("haptics", "Vibration", "A buzz when the hammer or edge lands")
		"play":
			b.add_child(UI.strong("Forging difficulty", 16))
			for d in Eng.DIFFICULTIES: b.add_child(diff_tile(d, func(): Cfg.put("difficulty", d.id); redo.call()))
			sw.call("action_cam", "Action camera", "Moves in on each cut")
			sw.call("slowmo", "Slow motion on hits")
			sl.call("shake", "Camera shake", 0.0, 1.5, 0.1, pct)
			seg.call("blood", "Dummy's fake blood", [["red", "Red"], ["blue", "Blue"], ["green", "Green"], ["off", "None"]])
			sw.call("invert", "Reverse drag direction")
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Default settings", func(): Cfg.reset(); redo.call(), "ghost", "undo", 15)), UI.grow(UI.button("Erase progress", func(): app.ask("Erase all progress?", "This deletes your reputation, saved blades, combo book and smelted alloys. It can't be undone.", "Erase", func(): Game.wipe(); app.rebuild()), "ghost", "cancel", 15))])
	sh.foot.add_child(r)
	sh.scroll.set_deferred("scroll_vertical", y)

const DIFF_ICON := {"apprentice": "boots", "journeyman": "flat-hammer", "master": "sword-smithing", "legend": "crown"}
static func diff_tile(d: Dictionary, cb: Callable) -> Button:
	var on: bool = Cfg.v.difficulty == d.id
	return UI.tile(cb, func(p):
		var r := UI.hb(11)
		var c := UI.vb(0)
		var h := UI.hb(6)
		UI.add(h, [UI.grow(UI.strong(d.name, 18, UI.TEXT, false)), UI.label("%s× reputation" % UI.fmt(d.reward, 2 if d.reward == 1.25 else (1 if d.reward == 1.6 else 0)), 14, UI.HOT, "Barlow-SemiBold", false)])
		UI.add(c, [h, UI.label(d.blurb, 14, UI.TEXT if on else UI.MUTED)])
		UI.add(r, [UI.img(DIFF_ICON[d.id], 30, UI.HOT if on else UI.MUTED), UI.grow(c)])
		p.add_child(r), on)
