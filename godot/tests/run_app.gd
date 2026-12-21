extends Node
## Walks through the app and takes a screenshot of each screen. -- outdir name,name,… (or all)
var out := ""
var app: App
var bot: Bot
var want: PackedStringArray
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	out = a[0]
	want = a[1].split(",") if a.size() > 1 and a[1] != "all" else PackedStringArray()
	Game.seen = {"welcome": true} if a.size() < 3 else {}
	Game.rep = 260.0
	Cfg.v.merge(Cfg.PRESETS.high, true); Cfg.v.scale = 1.0
	Engine.max_fps = 0
	app = load("res://main.tscn").instantiate()
	add_child(app)
	Engine.max_fps = 0
	bot = Bot.new()
	add_child(bot)
	await tour()
	print("DONE ", Sfx.played)
	get_tree().quit()
func on(n: String) -> bool: return want.is_empty() or want.has(n)
func shot(n: String, wait := 1.6) -> void:
	if out == "-": await bot.frames(6); print("ok ", n); return
	get_viewport().disable_3d = OS.get_environment("KEEP") == ""
	await bot.secs(wait)
	get_viewport().disable_3d = false
	for i in 4: await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(out + "/" + n + ".png")
	print("shot ", n)
func press(txt: String) -> void:
	for b in app.root.find_children("*", "Button", true, false):
		if b.is_visible_in_tree() and b.text.contains(txt): b.pressed.emit(); return
	push_error("no button " + txt)
func sheet() -> Sheet:
	for i in range(app.root.get_child_count() - 1, -1, -1):
		var c := app.root.get_child(i)
		if c is Sheet and not c.dying: return c
	return null
func close() -> void:
	var s := sheet()
	if s: s.close()
	await bot.frames(10)
func finished_blade(type := "bowie") -> void:
	app.go("forge")
	app.pages.forge.f.type_id = type
	app.pages.forge.f.recommend()
	app.pages.forge.quick()
func tour() -> void:
	await bot.frames(3)
	if on("welcome") and not Game.seen.is_empty() and sheet(): await shot("welcome"); await close()
	if on("design"): await shot("design")
	if on("design2"): app.scroll.scroll_vertical = 420; await shot("design2"); app.scroll.scroll_vertical = 900; await shot("design3", 0.3)
	if on("shape"): press("Shape"); await shot("shape"); await close()
	if on("metal"): Pick.material(app.root, "Add a layer", "1084", func(_i): pass); await shot("metal"); await close()
	if on("settings"):
		press("Settings"); await shot("set_display")
		for t in ["Picture", "Sound", "Play"]:
			for b in sheet().find_children("*", "Button", true, false): if b.text == t: b.pressed.emit(); break
			await shot("set_" + t.to_lower(), 0.4)
		await close()
	if on("step"):
		press("Forge by hand"); await shot("step1")
		press("Set it by numbers"); await shot("step_numbers", 0.4)
		var p: ForgePage = app.pages.forge
		while p.f.step_id() != "":
			var id := p.f.step_id()
			if id in ["rough-grind", "quench", "handle", "sharpen"]: await shot("at_" + id)
			p._after(id, "x")
			await bot.frames(1)
		await shot("finished")
		press("Test it"); await shot("test")
	if on("test") and not on("step"):
		finished_blade("bowie"); await shot("finished"); press("Test it"); await shot("test")
	if on("why"):
		if not Game.has_blade(): finished_blade("bowie"); app.pages.forge.keep()
		var bad: Dictionary = Eng.createBillet({"construction": "mono", "body": [{"materialId": "1095", "weight": 1.0}], "core": [], "bladeTypeId": "bowie", "seed": "zz", "skill": 0.1})
		var F := Forge.new()
		F.construction = "mono"; F.body = [{"materialId": "1095", "weight": 1.0}]; F.recommend()
		F.v("quench").medium = "water"; F.v("quench").agitation = 1.0; F.v("austenitize").tempC = 960.0; F.v("rough-grind").symmetry = 0.5
		var b: Dictionary = bad
		for id in F.order: if id != "handle" and F.steps[id].on and F.shows(id): b = F.run(id, b)
		var v := {type_id = "bowie", handle = "micarta", blade = b, finished = true, formed = true}
		Game.shelve(v, "Rushed Bowie", "legend"); Game.hold(v, "Rushed Bowie")
		app.go("test")
		app.pages.test.done("oak", Eng.runTest(Game.session, "oak"), "")
		await shot("test_after")
		app.pages.test.done("spine", Eng.runTest(Game.session, "spine"), "why")
		await shot("why"); await close()
		app.inspect(Game.look(), app.pages.test.info()); await shot("inspect_start", 0.5); await shot("inspect_flaw0", 3.0)
		if not app.scene.info.flaws.is_empty(): app.scene._flaw(0); await shot("inspect_flaw", 1.5)
		app.back()
		await bot.frames(3)
	if on("start"):
		app.go("book"); await bot.frames(3); app.inspect(app.hero_view, {title = "Start"}); await shot("start", 0.5)
	if on("vault"):
		app.go("vault"); await shot("vault")
		app.scroll.scroll_vertical = 480; await shot("vault2", 0.3)
		for id in ["masamune", "excalibur"]: app.pages.vault.cur = id; app.refresh(); app.pages.vault.show_3d(); await shot("vault_" + id)
	if on("inspect"):
		app.go("vault"); app.pages.vault.cur = "gram"; app.pages.vault.show_3d(); await bot.frames(2)
		app.inspect_hero(); await shot("ins_a", 0.4); await shot("ins_whole", 3.2)
		for k in ["edge", "guard", "handle", "tip"]: app.scene.go(k); await shot("ins_" + k)
		for l in ["showcase", "rim", "fire", "moon"]:
			app.scene.go("whole"); app.scene.light = l; app.st.light(l, 0.2); await shot("ins_l_" + l)
		app.scene._about(); await shot("ins_about", 0.5); await close(); app.back(); await bot.frames(3)
	if on("rack"): app.go("vault"); app.pages.vault.view = "rack"; app.refresh(); app.pages.vault.show_3d(); await shot("rack")
	if on("lab"):
		app.go("lab"); await shot("lab"); app.scroll.scroll_vertical = 500; await shot("lab2", 0.3)
		app.pages.lab.mode = "crucible"; app.refresh(); app.pages.lab.show_3d(); await shot("crucible")
		await app.pages.lab._fire(); await shot("ingot")
		app.pages.lab.mode = "inventor"; app.refresh(); app.pages.lab.show_3d(); app.to_top(); await shot("inventor")
	if on("book"):
		app.go("book"); await shot("book")
		for v in ["codex", "records", "credits"]: app.pages.book.view = v; app.refresh(); await shot("book_" + v, 0.4)
