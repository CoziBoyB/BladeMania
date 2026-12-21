extends Node
## Plays the blade tests with real swipes: -- outdir|- type tests,with,commas|all [mats]
var out := ""
func shot(n: String) -> void:
	if out == "-": return
	get_viewport().disable_3d = false
	for i in 4: await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(out + "/" + n + ".png")
	get_viewport().disable_3d = true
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
	var ids := []
	if a[2] == "all":
		for g in Data.TEST_GROUPS: ids.append_array(g[1])
	else: ids = Array(a[2].split(","))
	for id in ids:
		f.seed_n += 1
		Game.hold({type_id = a[1], handle = "walnut", blade = f.quick(), finished = true}, "test blade")
		var t := Trial.new()
		add_child(t)
		var got := []
		t.finished.connect(func(r, act): got.append(r))
		t.setup(st, Game.session, Game.look(), id, ui)
		await bot.frames(20)
		await shot(id + "_0")
		var sz := ui.size
		var k := 0
		var fr := 0
		while t.phase != "end" and fr < 3000:
			if t.phase == "ready":
				if t.P.tilt > 30: await bot.swipe(Vector2(sz.x * 0.9, sz.y * (0.33 + 0.05 * k)), Vector2(sz.x * 0.12, sz.y * (0.45 + 0.05 * k)), 7)
				else: await bot.swipe(Vector2(sz.x * (0.62 - 0.05 * k), sz.y * 0.28), Vector2(sz.x * (0.60 - 0.05 * k), sz.y * 0.62), 7)
				k += 1
				if k == 2:
					await bot.frames(8)
					await shot(id + "_1")
			elif t.phase == "drive":
				if k == 0: bot.touch(sz * 0.5, true); k = 1
				bot.move(sz * 0.5, sz * 0.5 + Vector2(9, 9))
				if t.k > 0.6 and k == 1: k = 2; await shot(id + "_1")
			await get_tree().process_frame
			fr += 1
		await bot.frames(20)
		await shot(id + "_2")
		if t.phase != "end": push_error("trial %s never ended (%s)" % [id, t.phase])
		else: print("TEST ", id, " n", t.n, " score ", t.rep.score, " | ", t.rep.verdict.left(70), " bodies ", t.pieces.bodies.size())
		t._leave("")
		await bot.frames(3)
	get_viewport().disable_3d = false
	get_tree().quit()
