extends Node
## Forges one whole blade through the hands-on steps with touch events. -- outdir type construction [only,steps] [difficulty]
var out := ""
var names := {}
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	out = a[0]
	if a.size() > 4: Cfg.v.difficulty = a[4]
	if OS.get_environment("FAST") != "": Engine.time_scale = OS.get_environment("FAST").to_float()
	var st := Stage.new()
	add_child(st)
	var ui := Control.new()
	ui.theme = UI.make_theme()
	ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(ui)
	var bot := Bot.new()
	add_child(bot)
	var f := Forge.new()
	f.type_id = a[1]
	f.construction = a[2]
	if a[2] in ["mono", "wootz"]: f.body = [{"materialId": "1095" if a[2] == "mono" else "wootz", "weight": 1.0}]
	f.recommend()
	f.start()
	Engine.max_fps = 0
	get_viewport().disable_3d = true # drawing in software is slow; only draw for screenshots
	var only: PackedStringArray = a[3].split(",") if a.size() > 3 and a[3] != "" and a[3] != "all" else PackedStringArray()
	while f.step_id() != "":
		var id := f.step_id()
		if id == "handle" or (not only.is_empty() and not only.has(id)):
			f.advance(id, id != "handle" and not f.steps[id].on)
			continue
		if only.is_empty() and not f.steps[id].on: f.advance("", true); continue
		var act := Acts.make(id)
		add_child(act)
		act.setup(st, f, id, ui)
		var res := [""]
		act.finished.connect(func(s): res[0] = s)
		await bot.play(act, func(n): await shot(n))
		await bot.frames(3)
		print("STEP ", id, " ", snappedf(bot.took, 0.1), "s | ", res[0], " | ", f.v(id))
		if res[0] == "": push_error("no result from " + id)
		f.advance(res[0])
	var pr: Dictionary = Eng.computeProperties(f.blade)
	print("DEFECTS ", f.blade.defects.map(func(d): return d.kind), " HRC ", Eng.appraise(f.blade).edgeHRC)
	get_viewport().disable_3d = false
	get_tree().quit()
func shot(n: String) -> void:
	if out == "-" or names.has(n): return
	names[n] = 1
	get_viewport().disable_3d = false
	var w0 := Time.get_ticks_msec()
	for i in 4: await RenderingServer.frame_post_draw
	print("  shot ", n, " ", Time.get_ticks_msec() - w0, " ms, at ", w0)
	get_viewport().get_texture().get_image().save_png(out + "/" + n + ".png")
	get_viewport().disable_3d = true
