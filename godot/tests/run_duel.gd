extends "res://tests/run_trial.gd"
## -- outdir|- type "attack:zone:outfit[:x],..." [mat]
func _ready() -> void:
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	var a := OS.get_cmdline_user_args()
	out = a[0]
	Cfg.v.slowmo = false
	get_viewport().disable_3d = true
	var st := Stage.new()
	add_child(st)
	var layer := CanvasLayer.new()
	add_child(layer)
	var ui := Control.new()
	ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.theme = UI.make_theme()
	layer.add_child(ui)
	var bot := Bot.new()
	add_child(bot)
	var f := Forge.new()
	f.type_id = a[1]
	f.construction = "mono"
	f.body = [{"materialId": a[3] if a.size() > 3 else "80crv2", "weight": 1.0}]
	f.recommend()
	Game.hold({type_id = a[1], handle = "walnut", blade = f.quick(), finished = true}, "test blade")
	var d := Duel.new()
	add_child(d)
	d.setup(st, Game.session, Game.look(), ui)
	await bot.frames(20)
	await shot("d0")
	var k := 0
	for q in a[2].split(","):
		var p := q.split(":")
		k += 1
		if p.size() > 3 and p[3].contains("f"): d.fresh(); await bot.frames(20)
		if d.outfit != p[2]: d._pick_outfit(p[2])
		var x: bool = p.size() > 3 and p[3].contains("x")
		if x != d.xray: d.xray = x; d.dummy.xray(x)
		d._pick_attack(p[0])
		if p.size() > 3 and p[3].contains("v"): d.go_view(Array(["head", "neck", "chest", "belly", "arms", "arms", "arms", "legs", "legs"])[["head", "neck", "chest", "belly", "shoulder", "arm", "forearm", "thigh", "shin"].find(p[1])])
		await bot.frames(26)
		var h: Dictionary = d.dummy.spot(p[1])
		if h.is_empty(): print("no spot ", p[1]); continue
		var c := st.cam.unproject_position(d.dummy.world(h.pos))
		if d.thrusts():
			bot.touch(c, true)
			await bot.frames(16)
			if k == 1: await shot("d%d_%s_aim" % [k, p[0]])
			bot.touch(c, false)
		else: await bot.swipe(c + Vector2(110, -30), c - Vector2(110, -30), 6)
		if d.phase != "busy": print("no strike ", q)
		var n := 0
		var hit := d.dummy.wounds.size()
		while d.dummy.wounds.size() == hit and d.phase == "busy" and n < 90: await get_tree().process_frame; n += 1
		await bot.frames(3)
		await shot("d%d_%s_a" % [k, p[0]])
		while d.phase == "busy" and n < 200: await get_tree().process_frame; n += 1
		await bot.frames(24)
		await shot("d%d_%s_b" % [k, p[0]])
		if d.last: print("HIT ", q, " → ", d.last.zone, " ", roundi(d.last.depthMm), "mm leth ", d.last.lethality, " sev ", d.last.severed, " power %.2f" % d.last.power, " loose ", d.loose.get_child_count(), " fps ", Engine.get_frames_per_second())
		await bot.frames(20)
	d.leave("")
	await bot.frames(3)
	get_viewport().disable_3d = false
	get_tree().quit()
