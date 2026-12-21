class_name BookPage
extends Page
## The combo book, the metals codex, records and credits.

var view := "combos"
var q := ""
const RAR := ["common", "uncommon", "rare", "epic", "legendary"]

func show_3d() -> void:
	if Game.rack.is_empty(): app.pages.vault.show_3d() if app.pages.vault.view == "famous" else app.present(Game.famous_view("excalibur"), "showcase", Callable(), "fexcalibur")
	else:
		var e: Dictionary = Game.rack[0]
		var v := {type_id = e.type_id, handle = e.handle, blade = e.blade, finished = true, formed = true}
		app.present(Game.wear(v, e.get("session")), "showcase", func(): return TestPage.about(v, e.name, e.get("session")), "r" + str(e.blade.id))

func fill(b: VBoxContainer) -> void:
	var c := UI.card(b, 8)
	var h := UI.hb(8)
	var n := UI.vb(0)
	UI.add(n, [UI.sub("Rank", 13), UI.h(Game.rank(), 28)])
	UI.add(h, [UI.grow(n), UI.stat("Reputation", UI.fmt(Game.rep), "")])
	h.get_child(1).size_flags_horizontal = Control.SIZE_SHRINK_END
	c.add_child(h)
	c.add_child(UI.bar(Game.rank_k(), UI.HOT, 8))
	var g := UI.grid(4, 6)
	UI.add(g, [UI.stat("Forged", UI.fmt(Game.forged)), UI.stat("Combos", str(Game.combos.size())), UI.stat("Own alloys", str(Game.alloys.size())), UI.stat("Famous tried", "%d/10" % Game.used.size())])
	c.add_child(g)
	b.add_child(UI.chips([["combos", "Combos"], ["codex", "Metals"], ["records", "Records"], ["credits", "Credits"]], view, func(k): view = k; app.refresh()))
	match view:
		"combos": _combos(b)
		"codex": _codex(b)
		"records": _records(b)
		"credits": _credits(b)

func _combos(b: Node) -> void:
	if Game.combos.is_empty(): b.add_child(UI.sub("Nothing yet. Forge a blade from two or more metals, or log a combo in the Lab.", 16)); return
	var l: Array = Game.combos.values()
	l.sort_custom(func(x, y): return RAR.find(x.rarity) > RAR.find(y.rarity) or (x.rarity == y.rarity and x.best > y.best))
	for e in l:
		var ok: bool = e.ids.all(func(i): return Eng.MATERIALS.any(func(m): return m.id == i))
		b.add_child(UI.tile(func():
			if not ok: app.toast("One of its metals is gone", "info"); return
			app.pages.lab.ids = e.ids.duplicate(); app.pages.lab.mode = "combo"; app.go("lab"), func(p):
			var r := UI.hb(9)
			var k := UI.vb(0)
			UI.add(k, [UI.strong(e.name, 17), UI.sub(" + ".join(e.ids.map(func(i): return Eng.getMaterial(i).name if ok else i)), 14)])
			var z := UI.vb(0)
			var t1 := UI.label(e.rarity.capitalize(), 14, UI.RARITY[e.rarity], "Barlow-SemiBold", false)
			var t2 := UI.label(("best %d" % roundi(e.best)) if e.best >= 0 else ("forged" if e.forged > 0 else "logged"), 14, UI.MUTED, "Barlow-Regular", false)
			t1.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT; t2.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
			UI.add(z, [t1, t2])
			z.size_flags_horizontal = Control.SIZE_SHRINK_END
			UI.add(r, [UI.grow(k), z])
			p.add_child(r)))

func _codex(b: Node) -> void:
	var e := LineEdit.new()
	e.placeholder_text = "Search %d metals" % Eng.MATERIALS.size()
	e.text = q
	e.custom_minimum_size.y = 44
	e.clear_button_enabled = true
	b.add_child(e)
	var l := UI.vb(8)
	b.add_child(l)
	var draw := func():
		UI.clear(l)
		for g in Data.MAT_GROUPS + [{"k": "other", "name": "Other", "blurb": ""}]:
			var ms: Array = Eng.MATERIALS.filter(func(m): return Pick.group_of(m) == g.k and (q == "" or (m.name + m.id + m.family).to_lower().contains(q)))
			if ms.is_empty(): continue
			UI.fold(l, "%s (%d)" % [g.name, ms.size()], func(p):
				if g.blurb != "": p.add_child(UI.sub(g.blurb, 15))
				for m in ms: p.add_child(Pick.row(m, false, func(): app.pages.lab.send("mono", [m.id]))), q != "")
	e.text_changed.connect(func(x): q = x.strip_edges().to_lower(); draw.call())
	draw.call()

func _records(b: Node) -> void:
	if Game.best.is_empty(): b.add_child(UI.sub("Your best score in each test will be listed here.", 16)); return
	var g := UI.grid(3, 7)
	var k: Array = Game.best.keys()
	k.sort_custom(func(x, y): return Game.best[x] > Game.best[y])
	for id in k:
		var x: float = Game.best[id]
		g.add_child(UI.tile(func(): app.go("test"), func(p):
			var r := UI.hb(5)
			UI.add(r, [UI.img("dummy" if id == "dummy" else Data.TEST_ICON[id], 26, UI.HOT), UI.grow(UI.space(0)), UI.num(str(roundi(x)), 24, UI.GOOD if x >= 70 else (UI.WARN if x >= 40 else UI.BAD))])
			UI.add(p, [r, UI.strong("Gel dummy" if id == "dummy" else Eng.getTest(id).name, 14)])))
	b.add_child(g)

func _credits(b: Node) -> void:
	for q2 in Credits.LIST:
		var c := UI.card(b, 3)
		c.add_child(UI.strong(q2[0], 16))
		c.add_child(UI.sub(q2[1], 14))
