class_name VaultPage
extends Page
## Ten famous blades to borrow, and the rack of blades you've forged.

var view := "famous"
var cur := "goujian"
var mine := 0

func show_3d() -> void:
	if view == "rack":
		if Game.rack.is_empty(): app.hero.visible = false; app.peek.visible = false; app.st.use_set("showroom", Rooms.showroom); return
		mine = clampi(mine, 0, Game.rack.size() - 1)
		var e: Dictionary = Game.rack[mine]
		var v := {type_id = e.type_id, handle = e.handle, blade = e.blade, finished = true, formed = true}
		app.present(Game.wear(v, e.get("session")), "showcase", func(): return TestPage.about(v, e.name, e.get("session")), "r" + str(e.blade.id))
	else:
		var f: Dictionary = Eng.getFamous(cur)
		app.present(Game.famous_view(cur), "showcase", func(): return TestPage.about(Game.famous_view(cur), f.name, null, cur), "f" + cur)

func fill(b: VBoxContainer) -> void:
	b.add_child(UI.chips([["famous", "Famous blades", "crown"], ["rack", "My blades (%d)" % Game.rack.size(), "sword-hilt"]], view, func(k): view = k; app.to_top(); app.refresh(); show_3d()))
	if view == "famous": _famous(b)
	else: _rack(b)

func _famous(b: VBoxContainer) -> void:
	var hs := UI.hscroll(7)
	for f in Eng.FAMOUS_BLADES:
		var t := UI.tile(func(): cur = f.id; Sfx.play("unsheathe", 0.35); app.refresh(); show_3d(), func(p):
			p.add_child(Silhouette.make(f.bladeTypeId, 22, UI.HOT if f.id == cur else UI.TEXT))
			p.add_child(UI.strong(f.name, 14))
			p.add_child(UI.sub("History" if f.origin == "history" else "Legend", 12)), f.id == cur)
		t.custom_minimum_size.x = 132
		t.size_flags_horizontal = Control.SIZE_FILL
		hs[1].add_child(t)
	b.add_child(hs[0])
	var i := 0
	for q in Eng.FAMOUS_BLADES.size(): if Eng.FAMOUS_BLADES[q].id == cur: i = q
	(func(): if is_instance_valid(hs[0]): hs[0].scroll_horizontal = maxi(0, i * 139 - 140)).call_deferred()
	var f: Dictionary = Eng.getFamous(cur)
	var c := UI.card(b, 8, UI.HOT)
	c.add_child(UI.h(f.name, 28))
	c.add_child(UI.sub("%s. %s." % [f.era, f.wielder], 15))
	c.add_child(UI.label(f.story, 17))
	stats(c, Eng.appraise(Game.famous_blade(cur)))
	c = UI.card(b, 8)
	c.add_child(UI.title("metal-bar", "What it's made of", 21))
	c.add_child(UI.label(f.metalNote, 16))
	var u := {}
	for id in f.body + JS.nn(f.get("core"), []): u[id] = 1
	for id in u:
		var m: Dictionary = Eng.getMaterial(id)
		var r := UI.hb(9)
		var k := UI.vb(0)
		UI.add(k, [UI.strong(m.name, 16), UI.sub(Pick.comp(m), 14)])
		UI.add(r, [UI.swatch(Color(m.color), 24), UI.grow(k), UI.label(Pick.melts(m), 14, UI.WARN, "Barlow-SemiBold", false)])
		c.add_child(r)
	var dm: bool = f.trial.begins_with("dummy")
	c = UI.card(b, 8)
	c.add_child(UI.title("dummy" if dm else Data.TEST_ICON[f.trial], "Its trial: " + ("the gel dummy" if dm else Eng.getTest(f.trial).name.to_lower()), 21))
	c.add_child(UI.label(f.trialWhy, 16))
	b.add_child(UI.button("Forge your own version", func(): _copy(f), "ghost", "anvil-impact", 15))
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Run its trial", func(): _take(); app.duel() if dm else app.trial(f.trial), "hot", "crossed-swords", 18), 1.4), UI.grow(UI.button("All tests", func(): _take(); app.go("test"), "plain", "target-arrows", 15))])
	app.foot.add_child(r)

func _take() -> void:
	Game.hold(Game.famous_view(cur), Eng.getFamous(cur).name, cur, 0.0)
	Game.used[cur] = true
	app.pages.test.reset()
	Game.save()

func _copy(f: Dictionary) -> void:
	var p: ForgePage = app.pages.forge
	if p.f.on or p.ready_blade != null: app.toast("Finish the blade in the forge first", "info"); return
	p.f.type_id = f.bladeTypeId
	p.f.construction = f.construction
	p.f.body = f.body.map(func(m): return {"materialId": m, "weight": 1.0})
	if f.get("core"): p.f.core = f.core.map(func(m): return {"materialId": m, "weight": 1.0})
	if Mats.HANDLES.has(f.handle): p.f.handle = f.handle; p.f.v("handle").material = f.handle
	p.f.recommend()
	app.go("forge")

func _rack(b: VBoxContainer) -> void:
	if Game.rack.is_empty():
		var c := UI.card(b, 10)
		c.add_child(UI.title("sword-hilt", "The rack is empty", 23))
		c.add_child(UI.label("Blades you finish are kept here, up to %d of them." % Game.RACK_MAX, 16))
		c.add_child(UI.button("Forge your first", func(): app.go("forge"), "hot", "anvil-impact"))
		return
	mine = clampi(mine, 0, Game.rack.size() - 1)
	for i in Game.rack.size():
		var e: Dictionary = Game.rack[i]
		var s = e.get("session")
		b.add_child(UI.tile(func(): mine = i; app.refresh(); show_3d(), func(p):
			var r := UI.hb(11)
			var sl := Silhouette.make(e.type_id, 30, UI.HOT if i == mine else UI.TEXT)
			sl.custom_minimum_size.x = 92
			sl.size_flags_horizontal = Control.SIZE_FILL
			var k := UI.vb(0)
			UI.add(k, [UI.strong(e.name, 17), UI.sub("%s. %s." % [bodies(e.blade), Eng.getDifficulty(e.get("diff", "apprentice")).name], 13)])
			UI.add(r, [sl, UI.grow(k)])
			if s != null and s.destroyed: r.add_child(UI.label("Broken", 14, UI.BAD, "Barlow-SemiBold", false))
			p.add_child(r), i == mine))
	var e: Dictionary = Game.rack[mine]
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Test " + e.name if e.name.length() < 16 else "Test this blade", func(): Game.take(e); app.pages.test.reset(); app.go("test"), "hot", "crossed-swords", 18), 1.6),
		UI.grow(UI.button("Scrap", func(): app.ask("Scrap %s?" % e.name, "It goes in the scrap bin for good.", "Scrap it", func():
			Game.rack.erase(e)
			if Game.session != null and Game.session.blade.id == e.blade.id: Game.session = null; Game.view = {}
			Game.save(); app.refresh(); show_3d()), "ghost", "cancel", 15))])
	app.foot.add_child(r)
