class_name TestPage
extends Page
## Pick a test. Everything fits in a grid of small tiles, and the last result sits right on top.

var cat := "Sharpness"
var last = null # last report
var last_id := ""

func show_3d() -> void:
	if Game.has_blade(): app.present(Game.look(), "test", info, "t" + str(Game.session.blade.id))
	else:
		app.hero.visible = false
		app.st.use_set("showroom", Rooms.showroom)
		app.peek.visible = false

## What the inspection scene is told about the blade in hand.
func info() -> Dictionary: return about(Game.view, Game.title, Game.session, Game.famous)

static func flaw_col(d: Dictionary) -> String: return "#ff4a3c" if d.severity > 0.6 else ("#ff9a3d" if d.severity > 0.3 else "#ffd27a")
static func flaw_name(k: String) -> String: return Data.FLAW[k].name if Data.FLAW.has(k) else k.replace("-", " ").capitalize()
static func flaw_where(d: Dictionary) -> String:
	var s: String = Data.WHERE.get(d.location, "")
	if not d.location in ["tang", "ricasso"]: s += ", %d%% of the way to the tip" % roundi(d.posU * 100)
	return "%s, from the %s step" % [s.left(1).to_upper() + s.substr(1), str(d.stage).replace("-", " ")]

static func about(v: Dictionary, name_: String, s, fam := "") -> Dictionary:
	var fl := []
	var b: Dictionary = v.blade
	if s != null:
		b = s.blade
		for d in Eng.revealedDefects(s):
			var p = Eng.defectSpot(b, d) if d.location != "tang" else {u = null, v = null}
			fl.append({name = flaw_name(d.kind), where = flaw_where(d), text = d.description, fix = Data.FLAW[d.kind].fix if Data.FLAW.has(d.kind) else "", u = p.u, v = p.v, color = flaw_col(d)})
	var a: Dictionary = Eng.appraise(b)
	var g: Dictionary = b.geometry
	var rows := [["Shape", Eng.getBladeType(v.type_id).name], ["Metal", bodies(b)], ["Handle", Mats.HANDLES[v.handle].name if Mats.HANDLES.has(v.handle) else v.handle], ["Blade", "%d mm long, %d mm wide, %s mm thick" % [g.lengthMm, g.widthMm, UI.fmt(g.spineMm, 1)]], ["Edge", "%d°, sharpened to %d grit" % [g.edgeAngle, JS.nn(b.get("sharpenedGrit"), 400.0)]], ["Weight", "%d g without the handle" % a.massG]]
	if Eng.totalLayers(b) > 1: rows.insert(2, ["Layers", str(int(Eng.totalLayers(b)))])
	var story := ""
	if fam != "":
		var f: Dictionary = Eng.getFamous(fam)
		story = f.story + "\n\n" + f.metalNote
		rows.push_front(["Carried by", f.wielder])
	return {title = name_, line = bodies(b), rows = rows, flaws = fl, story = story}

func fill(b: VBoxContainer) -> void:
	if not Game.has_blade():
		var c := UI.card(b, 10)
		c.add_child(UI.title("crossed-swords", "No blade on the bench", 24))
		c.add_child(UI.label("Forge one, or borrow a famous blade from the Vault. Hidden flaws come out here.", 17))
		var r := UI.hb(8)
		UI.add(r, [UI.grow(UI.button("Go to the forge", func(): app.go("forge"), "hot", "anvil-impact")), UI.grow(UI.button("Open the Vault", func(): app.go("vault"), "plain", "trophy"))])
		c.add_child(r)
		return
	var s: Dictionary = Game.session
	_state(b, s)
	if last != null: _last(b, s)
	if s.destroyed: return
	# the dummy gets the widest button on the page
	b.add_child(UI.tile(func(): app.duel(), func(p):
		var r := UI.hb(12)
		var c := UI.vb(0)
		UI.add(c, [UI.h("Gel dummy", 23), UI.sub("Slash, chop, stab, lunge and twist. Four outfits, blood pockets and an X-ray.", 14)])
		UI.add(r, [UI.img("dummy", 46, UI.HOT), UI.grow(c), UI.img("next", 22, UI.MUTED)])
		p.add_child(r), true))
	b.add_child(UI.chips(Data.TEST_GROUPS.map(func(g): return [g[0], g[0]]) + [["Smith's five", "Smith's five"]], cat, func(k): cat = k; app.refresh()))
	var ids: Array = Eng.ABS_JOURNEYMAN if cat == "Smith's five" else Data.TEST_GROUPS.filter(func(g): return g[0] == cat)[0][1]
	if cat == "Smith's five":
		var n: int = ids.filter(func(i): return _best(s, i) >= 70).size()
		b.add_child(UI.sub("Modelled on the American Bladesmith Society's journeyman test: one blade does all five without resharpening. Passed %d of 5." % n, 14))
	var g := UI.grid(3, 7)
	for id in ids:
		var T: Dictionary = Eng.getTest(id)
		var sc := _best(s, id)
		var col: Color = UI.TEXT if sc < 0 else (UI.GOOD if sc >= 70 else (UI.WARN if sc >= 40 else UI.BAD))
		g.add_child(UI.tile(func(): _go(id), func(p):
			var r := UI.hb(4)
			UI.add(r, [UI.img(Data.TEST_ICON[id], 30, col if sc >= 0 else UI.HOT), UI.grow(UI.space(0))])
			if sc >= 0: r.add_child(UI.num(str(roundi(sc)), 24, col))
			UI.add(p, [r, UI.strong(T.name, 14)]), false, 82))
	b.add_child(g)

func _go(id: String) -> void:
	if id == "teardown": app.ask("Destroy this blade?", "Teardown snaps the blade and etches the cross-section. It reveals every flaw, but you lose the blade.", "Snap it", func(): app.trial(id))
	else: app.trial(id)

func _best(s: Dictionary, id: String) -> float:
	var m := -1.0
	for h in s.history: if h.testId == id: m = maxf(m, h.score)
	return m

func _state(b: Node, s: Dictionary) -> void:
	var c := UI.card(b, 8)
	var h := UI.hb(8)
	var n := UI.vb(0)
	UI.add(n, [UI.h(Game.title, 24), UI.sub(bodies(s.blade), 14)])
	h.add_child(UI.grow(n))
	if s.destroyed: h.add_child(UI.button("Forge another", func(): app.go("forge"), "hot", "anvil-impact", 15))
	else: h.add_child(UI.button("Resharpen", func():
		Eng.resharpen(s); Sfx.play("stone"); Cfg.buzz(12)
		Game.keep_wear(); app.refresh(); show_3d(); app.toast("Edge renewed", "files"), "plain", "files", 15))
	c.add_child(h)
	var bess: float = Eng.currentBess(s)
	var st := "Broken" if s.destroyed else ("Splitting" if s.delaminated else ("Cracked" if s.cracked else "Sound"))
	var g := UI.grid(4, 6)
	UI.add(g, [UI.stat("Sharpness", UI.fmt(bess), "razor" if bess < 120 else ("sharp" if bess < 250 else ("working edge" if bess < 450 else ("dull" if bess < 900 else "blunt"))), UI.GOOD if bess < 250 else (UI.TEXT if bess < 450 else UI.WARN)),
		UI.stat("Condition", st, "", UI.GOOD if st == "Sound" else UI.BAD), UI.stat("Chips", str(s.chips.size()), "", UI.TEXT if s.chips.is_empty() else UI.WARN), UI.stat("Bend", UI.fmt(s.setDeg, 0) + "°", "", UI.TEXT if s.setDeg < 1 else UI.WARN)])
	c.add_child(g)
	c.add_child(UI.bar(1.0 - (bess - 50.0) / 1000.0, UI.GOOD if bess < 250 else UI.HOT, 6))
	var rv: Array = Eng.revealedDefects(s)
	if not rv.is_empty(): c.add_child(UI.button("%d flaw%s found. See where" % [rv.size(), "" if rv.size() == 1 else "s"], func(): app.inspect(Game.look(), info()), "plain", "magnifying-glass", 15))
	if Game.famous != "": c.add_child(UI.sub("Borrowed from the Vault. Just for fun, so it doesn't earn reputation.", 14))

func _last(b: Node, s: Dictionary) -> void:
	var good: bool = last.score >= 70
	var c := UI.card(b, 6, UI.GOOD if good else UI.BAD)
	var r := UI.hb(11)
	var t := UI.vb(0)
	UI.add(t, [UI.strong(last.testName, 17), UI.label(last.verdict, 15)])
	UI.add(r, [UI.num(str(roundi(last.score)), 38, UI.GOOD if good else (UI.WARN if last.score >= 40 else UI.BAD)), UI.grow(t)])
	c.add_child(r)
	var q := UI.hb(8)
	if not good or not last.revealed.is_empty() or s.destroyed: q.add_child(UI.grow(UI.button("Why?", why, "plain", "magnifying-glass", 15)))
	if not s.destroyed: q.add_child(UI.grow(UI.button("Again", func(): app.duel() if last_id == "dummy" else _go(last_id), "plain", "cycle", 15)))
	if q.get_child_count() > 0: c.add_child(q)

## Called when a test or the dummy hands the screen back.
func done(id: String, rep, action: String) -> void:
	if rep != null:
		last = rep
		last_id = id
		if id != "dummy":
			Game.scored(id, rep.score)
			if Game.famous == "":
				var u := {}
				for q in Game.session.blade.sections: for it in q.items: u[it.materialId] = 1
				Game.book(u.keys(), false, rep.score)
		Game.keep_wear()
	app.to_top()
	app.refresh()
	show_3d()
	if action == "again": _go(id)
	elif action == "why": why()

## Clears results that belong to another blade.
func reset() -> void: last = null

func why() -> void:
	var s: Dictionary = Game.session
	var r: Dictionary = last
	var sh := Sheet.open(app.root, "What was inside" if r.testId == "teardown" else "Why it broke" if r.destroyed else ("What went wrong" if r.score < 70 else "What the test found"), "magnifying-glass", 0.84)
	var n := func(t: String) -> int: return r.events.filter(func(e): return e.type == t).size()
	sh.body.add_child(UI.label(r.verdict, 18))
	var hp := []
	if n.call("snap"): hp.append("The blade snapped.")
	if n.call("crack"): hp.append("A crack opened in the steel.")
	if n.call("delaminate"): hp.append("The layers split apart.")
	if n.call("chip"): hp.append("The edge chipped %d time%s. It was too hard, too thin or flawed for that much impact." % [n.call("chip"), "" if n.call("chip") == 1 else "s"])
	if n.call("roll"): hp.append("The edge rolled over %d time%s. The steel was too soft to stand up." % [n.call("roll"), "" if n.call("roll") == 1 else "s"])
	if n.call("set"): hp.append("It stayed bent. The spine yielded.")
	var k: int = n.call("stall") + n.call("partial")
	if k: hp.append("%d cut%s didn't go through. The edge was too dull, or too thick just behind it." % [k, "" if k == 1 else "s"])
	if n.call("wander"): hp.append("The cut wandered. Uneven bevels steer a blade off line.")
	if n.call("rust"): hp.append("Rust bloomed on the steel.")
	if r.bessAfter > 450 and r.bessAfter > r.bessBefore * 1.5: hp.append("The edge dulled fast, from BESS %d to %d." % [r.bessBefore, r.bessAfter])
	for x in hp:
		var q := UI.hb(10)
		UI.add(q, [UI.img("broken-bone" if x.contains("snapped") else "info", 20, UI.WARN), UI.grow(UI.label(x, 16))])
		sh.body.add_child(q)
	if r.revealed.is_empty() and r.score >= 70: sh.body.add_child(UI.sub("No hidden flaw showed up. The blade did what it was built for.", 15))
	elif r.revealed.is_empty(): sh.body.add_child(UI.sub("No hidden flaw showed up. This comes down to the design and heat treatment meeting this test. Check the hardness and toughness, or try a test that suits the blade.", 15))
	else:
		sh.body.add_child(UI.h("The flaws behind it", 22))
		for d in r.revealed:
			var c := UI.card(sh.body, 5, Color(flaw_col(d)))
			c.add_child(UI.strong(flaw_name(d.kind), 18))
			c.add_child(UI.sub(flaw_where(d) + ", %d%% severe" % roundi(d.severity * 100), 14))
			c.add_child(UI.label(d.description, 16))
			if Data.FLAW.has(d.kind): c.add_child(UI.rich("[color=#8fd694][b]Next time:[/b][/color] " + Data.FLAW[d.kind].fix, 16))
	sh.foot.add_child(UI.button("Show me on the blade", func(): sh.close(); app.inspect(Game.look(), info()), "hot", "eye-target"))
