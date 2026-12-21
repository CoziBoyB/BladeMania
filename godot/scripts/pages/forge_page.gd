class_name ForgePage
extends Page
## Design a blade, then work through the steps one at a time.

var f := Forge.new()
var plan = null # textbook appraisal of the design
var ready_blade = null # a finished blade waiting for its name
var name_ := ""

func fill(b: VBoxContainer) -> void:
	if ready_blade != null: _finished(b)
	elif f.on: _running(b)
	else: _design(b)

func view(bl = null) -> Dictionary:
	var x = bl if bl != null else f.blade
	return {type_id = f.type_id, handle = f.handle, blade = x, bare = f.on and not f.fitted and f.step_id() != "handle", formed = x != null and x.completed.has("shape")}

var _plan_key := ""
func _textbook():
	var k := JSON.stringify([f.type_id, f.construction, f.body, f.core])
	if k != _plan_key:
		_plan_key = k
		plan = f.plan()
	return plan

func show_3d() -> void:
	if ready_blade != null:
		app.present({type_id = f.type_id, handle = f.handle, blade = ready_blade, finished = true, formed = true}, "showcase", func(): return {title = name_, line = Eng.getBladeType(f.type_id).name + ", " + bodies(ready_blade)})
	elif f.on:
		if not f.blade.completed.has("shape"): app.present_billet(f.blade)
		else:
			var v := view()
			var gr: bool = f.blade.completed.has("final-grind")
			v.merge({bright = Vector2.ONE if gr else (Vector2(0.75, 0.75) if f.blade.completed.has("rough-grind") else Vector2.ZERO)})
			if f.step_id() == "handle": v.handle = f.v("handle").material
			app.present(v, "shop", func(): return {title = "Work in progress", line = "%d of %d steps done" % [f.i, f.seq.size()]}, f.type_id + ("h" if not v.bare else ""))
	else:
		var t = _textbook()
		app.present({type_id = f.type_id, handle = f.handle, blade = t, finished = true, formed = true}, "shop", func(): return {title = f.bt().name, line = "How it looks if everything goes right"})

func change() -> void:
	f.recommend()
	app.refresh()
	show_3d()

# ---------------------------------------------------------------- design

func _design(b: VBoxContainer) -> void:
	var t = _textbook()
	# what you're making, with its numbers first
	var c := UI.card(b)
	var h := UI.hb(8)
	var n := UI.vb(0)
	UI.add(n, [UI.h(f.bt().name, 25), UI.sub("%s, %s" % [Data.CONSTRUCTIONS.filter(func(x): return x[0] == f.construction)[0][1], bodies(t)], 14)])
	UI.add(h, [UI.grow(n), UI.button("Shape", func(): Pick.shape(app.root, f.type_id, func(id): f.type_id = id; change()), "plain", "broadsword", 15)])
	c.add_child(h)
	stats(c, Eng.appraise(t))
	# starting points
	b.add_child(UI.title("target-arrows", "What's it for?", 21))
	var hs := UI.hscroll(8)
	for g in Data.GUIDES:
		var on: bool = f.type_id == g.bladeType and f.construction == g.cons and f.body.map(func(x): return x.materialId) == g.body
		var ti := UI.tile(func(): f.apply_guide(g); app.refresh(); show_3d(), func(p):
			var r := UI.hb(8)
			UI.add(r, [UI.img(g.icon, 26, UI.HOT), UI.grow(UI.strong(g.name, 16))])
			UI.add(p, [r, UI.sub(g.blurb, 13)]), on)
		ti.custom_minimum_size.x = 214
		ti.size_flags_horizontal = Control.SIZE_FILL
		hs[1].add_child(ti)
	b.add_child(hs[0])
	# how it's built
	c = UI.card(b)
	c.add_child(UI.title("stack", "Steel", 21))
	c.add_child(UI.chips(Data.CONSTRUCTIONS, f.construction, func(k):
		f.construction = k
		if k in ["mono", "wootz"]: f.body = [{"materialId": "wootz" if k == "wootz" else (f.body[0].materialId if f.body[0].materialId != "wootz" else "1084"), "weight": 1.0}]
		elif f.body.size() < 2 and k in ["pattern-welded", "canister", "mokume"]: f.body.append({"materialId": "15n20" if k != "mokume" else "copper", "weight": 1.0})
		change()))
	c.add_child(UI.sub(CONS_TEXT[f.construction], 14))
	if f.cored():
		c.add_child(UI.strong("Core, the cutting edge", 15))
		_mats(c, f.core, 1)
		c.add_child(UI.strong("Jacket", 15))
	_mats(c, f.body, f.max_layers())
	if f.ids().size() > 1:
		var a: Dictionary = Eng.analyzeCombo(f.ids())
		var col: Color = UI.RARITY[a.rarity]
		c.add_child(UI.rich("[color=#%s][b]%s[/b], %s[/color]  Weld at %s." % [col.to_html(false), a.name, a.rarity, "%d–%d °C" % [a.window.min, a.window.max] if a.window.max > a.window.min else "a heat these metals don't share. It may not hold"], 15))
	# difficulty
	c = UI.card(b)
	c.add_child(UI.title("flat-hammer", "Difficulty", 21))
	var g4 := UI.grid(4, 6)
	for d in Eng.DIFFICULTIES:
		var on: bool = Cfg.v.difficulty == d.id
		g4.add_child(UI.tile(func(): Cfg.put("difficulty", d.id); app.refresh(), func(p):
			var im := UI.img(SettingsSheet.DIFF_ICON[d.id], 26, UI.HOT if on else UI.TEXT)
			im.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
			var l := UI.label(d.name, 13, UI.TEXT, "Barlow-SemiBold", false)
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			UI.add(p, [im, l]), on))
	c.add_child(g4)
	c.add_child(UI.sub(Cfg.diff().blurb, 14))
	UI.fold(b, "All %d steps" % f.visible_steps().size(), func(p):
		for id in f.visible_steps():
			var s: Dictionary = f.steps[id]
			if s.optional: p.add_child(UI.switch(s.title, s.on, func(x): s.on = x, Data.LEARN[id].what if Data.LEARN.has(id) else ""))
			else:
				var r := UI.hb(10)
				UI.add(r, [UI.img(s.icon, 20, UI.MUTED), UI.grow(UI.label(s.title, 16))])
				p.add_child(r))
	b.add_child(UI.button("Surprise me", func(): f.random(); app.refresh(); show_3d(), "ghost", "rolling-dices", 15))
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Forge by hand", start, "hot", "anvil-impact", 19), 1.7), UI.grow(UI.button("Quick forge", quick, "plain", "next", 15))])
	app.foot.add_child(r)

const CONS_TEXT := {"mono": "One steel all the way through.", "pattern-welded": "Layers of different steels, folded and etched to show a pattern.", "san-mai": "A hard core between two softer sides.",
	"warikomi": "A hard edge set into a softer body.", "canister": "Pieces and powder welded inside a sealed steel can.", "mokume": "Non-ferrous layers. Beautiful, but it can't hold an edge.", "wootz": "Crucible steel. The pattern grows inside it as you cycle the heat."}

func _mats(p: Node, list: Array, most: int) -> void:
	for i in list.size():
		var x: Dictionary = list[i]
		var m: Dictionary = Eng.getMaterial(x.materialId)
		var r := UI.hb(7)
		r.add_child(UI.grow(Pick.row(m, false, func(): Pick.material(app.root, "Swap " + m.name, m.id, func(id): x.materialId = id; change()))))
		if list.size() > 1: r.add_child(UI.icon_btn("close", func(): list.remove_at(i); change(), "Remove", 38))
		p.add_child(r)
		if list.size() > 1: p.add_child(UI.slider("Share of the stack", 0.25, 4.0, 0.25, x.weight, func(q): return "%d%%" % roundi(100.0 * q / _sum(list, x, q)), func(q): x.weight = q))
	if list.size() < most: p.add_child(UI.button("Add a layer", func(): Pick.material(app.root, "Add a layer", list[-1].materialId, func(id): list.append({"materialId": id, "weight": 1.0}); change()), "ghost", "plus", 15))

static func _sum(list: Array, x: Dictionary, q: float) -> float:
	var s := 0.0
	for y in list: s += q if y == x else y.weight
	return s

# ---------------------------------------------------------------- the run

func start() -> void:
	f.seed_n = randi() % 1000000
	f.start()
	_skip_off()
	app.to_top()
	app.refresh()
	show_3d()

## Steps the player switched off are passed over.
func _skip_off() -> void:
	while f.step_id() != "" and not f.steps[f.step_id()].on: f.advance("", true)

func quick() -> void:
	f.seed_n = randi() % 1000000
	ready_blade = f.quick()
	Sfx.play("anvil")
	_named()

func _named() -> void:
	var a := ""
	if f.ids().size() > 1: a = Eng.analyzeCombo(f.ids()).name + " "
	name_ = a + f.bt().name
	var n := 1
	while Game.rack.any(func(e): return e.name == (name_ if n == 1 else "%s %d" % [name_, n])): n += 1
	if n > 1: name_ += " %d" % n
	app.to_top()
	app._look = ""
	app.refresh()
	show_3d()

func _after(id: String, summary: String) -> void:
	if summary == "": return
	f.advance(summary)
	Game.gain(1.0, Cfg.diff().reward)
	_skip_off()
	if f.step_id() == "":
		ready_blade = f.blade
		f.on = false
		f.fitted = true
		Sfx.play("legend")
		_named()
	else:
		app.toast(Data.STEPS.filter(func(s): return s.id == id)[0].title + " done")
		app.to_top()
		app.refresh()
		show_3d()

func _running(b: VBoxContainer) -> void:
	var id := f.step_id()
	var s: Dictionary = f.steps[id]
	# progress and what the steel should come out as
	var c := UI.card(b, 7)
	var h := UI.hb(8)
	UI.add(h, [UI.grow(UI.strong("Step %d of %d" % [f.i + 1, f.seq.size()], 15, UI.MUTED)), UI.sub(f.bt().name, 14)])
	h.get_child(1).size_flags_horizontal = Control.SIZE_SHRINK_END
	h.get_child(1).autowrap_mode = TextServer.AUTOWRAP_OFF
	c.add_child(h)
	var rail := UI.hb(3)
	for i in f.seq.size():
		var on: bool = i == f.i
		var past: bool = i < f.i
		var im := UI.img(f.steps[f.seq[i]].icon, 24 if on else 15, UI.HOT if on else (UI.GOOD if past and not f.log[i].skipped else Color(UI.MUTED, 0.55)))
		rail.add_child(UI.grow(im))
	c.add_child(rail)
	stats(c, Eng.appraise(f.blade) if f.blade.completed.has("quench") else Eng.appraise(_textbook()))
	c.add_child(UI.sub("Targets. Testing shows what you really made.", 13))
	if id == "handle": _handle_step(b); return
	var L: Dictionary = Data.LEARN[id]
	c = UI.card(b, 8, UI.HOT)
	c.add_child(UI.title(s.icon, s.title, 26))
	c.add_child(UI.label(L.what, 17))
	c.add_child(UI.sub(L.why, 15))
	if Cfg.diff().guides:
		var r := UI.hb(8)
		UI.add(r, [UI.img("human-target", 20, UI.GOOD), UI.grow(UI.label(f.target(id), 15))])
		c.add_child(r)
	if id == "pattern":
		var pf: Dictionary = s.fields.filter(func(x): return x.key == "kind")[0]
		c.add_child(UI.chips(pf.options, s.v.kind, func(k): s.v.kind = k; app.refresh()))
	UI.fold(b, "Set it by numbers instead", func(p):
		for q in s.fields: _field(p, s, q)
		p.add_child(UI.button("Do it with these numbers", func(): Sfx.play("anvil", 0.6); _after(id, f.numbers(id)), "plain", "ok", 15)))
	if not f.log.is_empty():
		UI.fold(b, "Forge log", func(p):
			for l in f.log: if not l.skipped: p.add_child(UI.sub(l.summary, 14)))
	var r := UI.hb(8)
	r.add_child(UI.grow(UI.button("Start: " + s.title, func(): app.act(f, id, func(sm): _after(id, sm)), "hot", s.icon, 19), 2.2))
	if s.optional: r.add_child(UI.grow(UI.button("Skip", func(): f.advance("", true); _skip_off(); app.refresh(); show_3d(), "plain", "", 15)))
	app.foot.add_child(r)
	_tools()

func _tools() -> void:
	var r := UI.hb(8)
	if f.before != null and Cfg.diff().redo: r.add_child(UI.grow(UI.button("Redo last step", func(): f.undo(); app.refresh(); show_3d(), "ghost", "undo", 14)))
	r.add_child(UI.grow(UI.button("Scrap this blade", func(): app.ask("Scrap this blade?", "You'll lose the work so far and go back to the design.", "Scrap it", func(): f.scrap(); app.refresh(); show_3d()), "ghost", "cancel", 14)))
	app.foot.add_child(r)

func _field(p: Node, s: Dictionary, q: Dictionary) -> void:
	if q.key == "kind" and s.id == "pattern": return
	match q.type:
		"range":
			var hot: bool = q.get("unit", "") == "°C"
			var dg := 1 if q.step < 1.0 else 0
			if q.step < 0.1: dg = 2
			p.add_child(UI.slider(q.label, q.min, q.max, q.step, clampf(s.v[q.key], q.min, q.max), func(x): return UI.fmt(x, dg) + (" " + q.unit if q.has("unit") else ""), func(x): s.v[q.key] = x, func(x): return Color(Eng.incandescence(x).hex) if x > 500 else Color(Eng.heatColor(x, false)) if hot else Callable()) if hot else
				UI.slider(q.label, q.min, q.max, q.step, clampf(s.v[q.key], q.min, q.max), func(x): return UI.fmt(x, dg) + (" " + q.unit if q.has("unit") else ""), func(x): s.v[q.key] = x))
		"select":
			p.add_child(UI.strong(q.label, 15))
			var host := UI.vb(0)
			p.add_child(host)
			_sel(host, s, q)
		"check": p.add_child(UI.switch(q.label, s.v[q.key], func(x): s.v[q.key] = x))

func _sel(host: Node, s: Dictionary, q: Dictionary) -> void:
	UI.clear(host)
	host.add_child(UI.chips(q.options, str(s.v[q.key]), func(k): s.v[q.key] = k; _sel(host, s, q), q.options.size() < 7))

func _handle_step(b: VBoxContainer) -> void:
	var v := f.v("handle")
	var c := UI.card(b, 8, UI.HOT)
	c.add_child(UI.title("sword-hilt", "Fit a handle", 26))
	c.add_child(UI.label("Tap one to try it on the blade.", 17))
	b.add_child(handle_grid(v.material, func(k): v.material = k; f.handle = k; Sfx.play("wood_tap", 0.6); app.refresh(); show_3d()))
	app.foot.add_child(UI.button("Fit the " + Mats.HANDLES[v.material].name.to_lower() + " handle", func():
		Sfx.play("wood_tap"); Sfx.play("vise", 0.6)
		_after("handle", "Fitted a %s handle." % Mats.HANDLES[v.material].name.to_lower()), "hot", "sword-hilt", 19))
	_tools()

static func handle_grid(cur: String, cb: Callable) -> Control:
	var g := UI.grid(3, 7)
	for k in Mats.HANDLES:
		var h: Dictionary = Mats.HANDLES[k]
		g.add_child(UI.tile(func(): cb.call(k), func(p):
			var im := TextureRect.new()
			im.custom_minimum_size = Vector2(0, 46)
			im.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			im.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
			if h.tex != "" and h.kind != "metal": im.texture = Mats.tex(h.tex + "_c")
			else:
				var gt := GradientTexture2D.new()
				var gr := Gradient.new()
				gr.set_color(0, Color(h.tint).lightened(0.35)); gr.set_color(1, Color(h.tint).darkened(0.35))
				gt.gradient = gr; gt.fill_to = Vector2(0, 1)
				im.texture = gt
			if k in ["tsuka", "silk-cord", "red-leather"]: im.modulate = Color(h.tint).lightened(0.35)
			UI.add(p, [im, UI.strong(h.name, 14), UI.sub(h.blurb, 12)]), k == cur))
	return g

# ---------------------------------------------------------------- done

func _finished(b: VBoxContainer) -> void:
	var c := UI.card(b, 9, UI.HOT)
	c.add_child(UI.sub("Your blade is finished", 14))
	var e := LineEdit.new()
	e.text = name_
	e.max_length = 32
	e.custom_minimum_size.y = 48
	e.add_theme_font_override("font", UI.font("BarlowCondensed-Bold"))
	e.add_theme_font_size_override("font_size", 24)
	e.text_changed.connect(func(x): name_ = x)
	c.add_child(e)
	c.add_child(UI.label("%s in %s, %d g." % [f.bt().name, bodies(ready_blade), roundi(Eng.appraise(ready_blade).massG)], 16))
	stats(c, Eng.appraise(ready_blade))
	c.add_child(UI.sub("These are the numbers a flawless blade would have. Test it to find out about yours.", 14))
	UI.fold(b, "Change the handle", func(p): p.add_child(handle_grid(f.handle, func(k): f.handle = k; app.refresh(); show_3d())))
	UI.fold(b, "Forge log", func(p): for l in ready_blade.log: p.add_child(UI.sub(l, 14)))
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Test it", func(): keep(); app.go("test"), "hot", "crossed-swords", 19), 1.5), UI.grow(UI.button("Forge another", func(): keep(); app.refresh(); show_3d(), "plain", "anvil-impact", 15))])
	app.foot.add_child(r)

## Racks the finished blade and puts it on the test bench.
func keep() -> void:
	var v := {type_id = f.type_id, handle = f.handle, blade = ready_blade, finished = true, formed = true}
	if name_.strip_edges() == "": name_ = f.bt().name
	Game.shelve(v, name_, Cfg.v.difficulty)
	Game.hold(v, name_, "", Cfg.diff().reward)
	Game.book(f.ids(), true)
	ready_blade = null
	f.scrap()
	app.to_top()
