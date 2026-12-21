class_name LabPage
extends Page
## Try metal combinations, melt your own alloys in the crucible, or dial in a chemistry.

const ELEMENTS := [["C", "Carbon", 2.5], ["Cr", "Chromium", 25.0], ["Mo", "Molybdenum", 6.0], ["V", "Vanadium", 10.0], ["W", "Tungsten", 12.0], ["Ni", "Nickel", 20.0], ["Mn", "Manganese", 3.0], ["Si", "Silicon", 2.0], ["Co", "Cobalt", 12.0], ["Cu", "Copper", 4.0]]
const JOIN := {"forge-weld": "Forge weld", "diffusion-bond": "Diffusion bond", "canister": "Sealed can", "braze": "Braze"}

var mode := "combo"
var ids: Array = ["1095", "15n20"]
var cons := "pattern-welded"
var charge: Array = [{"materialId": "pureiron", "kg": 1.0}, {"materialId": "1095", "kg": 0.6}]
var melt := {"tempC": 1560.0, "minutes": 30.0, "crucible": "graphite", "cover": "glass-flux", "charcoalKg": 0.02, "deoxidizer": "silicon", "name": ""}
var got = null
var inv := {"C": 1.0, "Cr": 1.5, "Mo": 0.2, "V": 0.2, "W": 0.0, "Ni": 0.0, "Mn": 0.4, "Si": 0.3, "Co": 0.0, "Cu": 0.0}
var inv_name := ""
var busy := false

func show_3d() -> void:
	app.st.drama(false)
	if mode == "combo":
		var b = Eng.textbookBlade(ids, cons, app.pages.forge.f.type_id, null)
		if b != null: app.present({type_id = app.pages.forge.f.type_id, handle = "walnut", blade = b, finished = true, formed = true}, "shop", func(): return {title = Eng.analyzeCombo(ids).name, line = bodies(b)}, "lab" + app.pages.forge.f.type_id)
	else: _pot()

var pot: Node3D
var pot_mat: StandardMaterial3D
## The crucible on the smithy floor, with whatever glow the furnace is set to.
func _pot() -> void:
	app.hero.visible = false
	app.peek.visible = false
	var fresh: bool = not app.st.sets.has("crucible")
	var room: Node3D = app.st.use_set("crucible", func():
		var r := Node3D.new()
		r.add_child(Rooms.floor_("floor", -0.9, 0.10, Color(0.55, 0.52, 0.5), 10.0, 30.0))
		var pts := [Vector2(0.001, -0.88), Vector2(0.52, -0.88), Vector2(0.62, -0.80), Vector2(0.80, 0.55), Vector2(0.84, 0.62), Vector2(0.80, 0.68), Vector2(0.72, 0.62), Vector2(0.68, 0.40), Vector2(0.001, 0.38)]
		r.add_child(Geo.node(Geo.lathe_y(pts, 48, Mats.pbr("floor", {tri = 1.2, tint = Color(0.20, 0.19, 0.19), rough = 0.9}))))
		var d := CylinderMesh.new()
		d.top_radius = 0.69; d.bottom_radius = 0.69; d.height = 0.02; d.radial_segments = 48
		var m := StandardMaterial3D.new()
		m.albedo_color = Color(0.1, 0.09, 0.09); m.roughness = 0.35; m.metallic = 0.6
		m.emission_enabled = true
		r.add_child(Geo.node(d, m, Vector3(0, 0.44, 0)))
		r.set_meta("mat", m)
		var l := OmniLight3D.new()
		l.position = Vector3(0, 1.1, 0.3); l.omni_range = 6.0
		r.add_child(l)
		r.set_meta("light", l)
		return r)
	pot = room
	pot_mat = room.get_meta("mat")
	app.st.light("forge")
	app.st.spin = 0.0
	if fresh or app._look != "pot":
		app._look = "pot"
		app.st.look(Vector3(0, 0.05, 0), 20, -34, app.st.fit(Vector2(1.9, 1.9), 1.2))
	_glow(melt.tempC)

func _glow(T: float) -> void:
	if pot_mat == null: return
	var c := Mats.glow(T)
	pot_mat.emission = c
	pot_mat.emission_energy_multiplier = lerpf(0.4, 4.0, clampf((T - 700.0) / 1000.0, 0, 1))
	pot.get_meta("light").light_color = c
	pot.get_meta("light").light_energy = lerpf(0.2, 3.0, clampf((T - 700.0) / 1000.0, 0, 1))

func fill(b: VBoxContainer) -> void:
	b.add_child(UI.chips([["combo", "Combos", "crossed-swords"], ["crucible", "Crucible", "melting-metal"], ["inventor", "Inventor", "test-tubes"]], mode, func(k): mode = k; app.to_top(); app.refresh(); show_3d()))
	match mode:
		"combo": _combo(b)
		"crucible": _crucible(b)
		"inventor": _inventor(b)

func redo() -> void: app.refresh(); show_3d()

static func meter(p: Node, n: String, x: float, warn := false) -> void:
	var r := UI.hb(9)
	var l := UI.label(n, 15, UI.TEXT, "Barlow-Regular", false)
	l.custom_minimum_size.x = 150
	UI.add(r, [l, UI.grow(UI.bar(x, UI.BAD if warn else UI.HOT, 8)), UI.num("%d%%" % roundi(clampf(x, 0, 1) * 100), 17)])
	p.add_child(r)

static func rows(p: Node, l: Array) -> void:
	for q in l:
		var r := UI.hb(8)
		UI.add(r, [UI.grow(UI.sub(q[0], 15)), UI.label(q[1], 15, UI.TEXT, "Barlow-SemiBold", false)])
		p.add_child(r)

# ---------------------------------------------------------------- combos

func _combo(b: VBoxContainer) -> void:
	var c := UI.card(b)
	c.add_child(UI.sub("Any of %d metals, up to four in a stack. That's %s combinations." % [Eng.MATERIALS.size(), _big(Eng.comboSpace(float(Eng.MATERIALS.size()), 4.0))], 15))
	for i in ids.size():
		var m: Dictionary = Eng.getMaterial(ids[i])
		var r := UI.hb(7)
		r.add_child(UI.grow(Pick.row(m, false, func(): Pick.material(app.root, "Swap " + m.name, m.id, func(id): if not id in ids: ids[i] = id; redo()))))
		if ids.size() > 1: r.add_child(UI.icon_btn("close", func(): ids.remove_at(i); redo(), "Remove", 38))
		c.add_child(r)
	var r2 := UI.hb(8)
	if ids.size() < 4: r2.add_child(UI.grow(UI.button("Add a metal", func(): Pick.material(app.root, "Add a metal", ids[-1], func(id): if not id in ids: ids.append(id); redo()), "ghost", "plus", 15)))
	r2.add_child(UI.grow(UI.button("Roll the dice", _dice, "plain", "rolling-dices", 15)))
	c.add_child(r2)
	c.add_child(UI.chips(Data.CONSTRUCTIONS, cons, func(k): cons = k; redo()))
	var a: Dictionary = Eng.analyzeCombo(ids)
	var col: Color = UI.RARITY[a.rarity]
	c = UI.card(b, 8, col)
	var h := UI.hb(8)
	var n := UI.vb(-1)
	UI.add(n, [UI.strong(a.rarity.capitalize(), 14, col), UI.h(a.name, 27)])
	UI.add(h, [UI.grow(n), UI.num(str(int(a.score)), 38, col)])
	c.add_child(h)
	if not a.traits.is_empty(): c.add_child(UI.label(". ".join(a.traits) + ".", 16))
	var L := [["Join by", JOIN.get(a.method, str(a.method).replace("-", " ").capitalize())], ["Welds at", "%d–%d °C" % [a.window.min, a.window.max] if a.window.max > a.window.min else "no shared heat"], ["Needs", "a sealed can" if a.needsInert else "flux"]]
	if a.carbonSpread > 0.05: L.append(["Carbon evens out to", UI.fmt(a.equalisedC, 2) + "%"])
	L.append(["Stress where they meet", "%d MPa" % roundi(a.thermalStressMPa)])
	if JS.t(a.liquidPhaseC): L.append(["Starts to melt at the seam", "%d °C" % roundi(a.liquidPhaseC)])
	rows(c, L)
	meter(c, "Etch contrast", a.etchContrast)
	meter(c, "Brittle seam risk", a.intermetallic, a.intermetallic > 0.4)
	meter(c, "Splitting risk", a.delaminationRisk, a.delaminationRisk > 0.4)
	meter(c, "Difficulty", a.difficulty, a.difficulty > 0.7)
	var tb = Eng.textbookBlade(ids, cons, app.pages.forge.f.type_id, null)
	if tb != null:
		c.add_child(UI.strong("Forged perfectly as a %s" % Eng.getBladeType(app.pages.forge.f.type_id).name, 16))
		stats(c, Eng.appraise(tb))
	else: c.add_child(UI.sub("This stack won't make a blade on its own.", 15))
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Forge this", _forge_combo, "hot", "anvil-impact", 18), 1.5), UI.grow(UI.button("Log it", func():
		var had: bool = Game.combos.has(a.key)
		Game.book(ids, false)
		app.toast("Already in your book" if had else "%s logged" % a.name, "open-book"), "plain", "open-book", 15))])
	app.foot.add_child(r)

static func _big(x: float) -> String:
	var s := str(int(x))
	var o := ""
	while s.length() > 3: o = "," + s.right(3) + o; s = s.left(-3)
	return s + o

func _dice() -> void:
	var g := {}
	var n := randi_range(2, 4)
	while g.size() < n: g[Eng.MATERIALS.pick_random().id] = 1
	ids = g.keys()
	var nf: int = ids.filter(func(i): return Eng.getMaterial(i).base != "Fe").size()
	if nf == ids.size(): cons = "mokume"
	elif nf > 0 and cons != "mokume" or cons == "mokume": cons = "pattern-welded"
	var a: Dictionary = Eng.analyzeCombo(ids)
	if a.rarity in ["epic", "legendary"]: Sfx.play("legend"); Cfg.buzz(60); app.toast("%s! %s" % [a.rarity.capitalize(), a.name], "sparkles", UI.RARITY[a.rarity])
	redo()

## Loads a stack into the forge.
func send(cs: String, list: Array) -> void:
	var p: ForgePage = app.pages.forge
	if p.f.on or p.ready_blade != null: app.toast("Finish the blade in the forge first", "info"); return
	p.f.construction = cs
	var l := list.map(func(i): return {"materialId": i, "weight": 1.0})
	if p.f.cored():
		p.f.core = [l[0]]
		p.f.body = l.slice(1) if l.size() > 1 else [{"materialId": "410", "weight": 1.0}]
	else: p.f.body = l if p.f.multi() else l.slice(0, 1)
	p.f.recommend()
	app.go("forge")

func _forge_combo() -> void: send(cons, ids)

# ---------------------------------------------------------------- crucible

func _crucible(b: VBoxContainer) -> void:
	var c := UI.card(b)
	c.add_child(UI.title("melting-metal", "Melt your own steel", 23))
	c.add_child(UI.sub("Carbon burns away, zinc boils off, and charcoal adds carbon back. What comes out depends on what you put in.", 15))
	for i in charge.size():
		var x: Dictionary = charge[i]
		var m: Dictionary = Eng.getMaterial(x.materialId)
		var r := UI.hb(7)
		r.add_child(UI.grow(Pick.row(m, false, func(): Pick.material(app.root, "Swap " + m.name, m.id, func(id): x.materialId = id; redo()))))
		if charge.size() > 1: r.add_child(UI.icon_btn("close", func(): charge.remove_at(i); redo(), "Remove", 38))
		c.add_child(r)
		c.add_child(UI.slider("Amount", 0.05, 3.0, 0.05, x.kg, func(q): return UI.fmt(q, 2) + " kg", func(q): x.kg = q))
	if charge.size() < 6: c.add_child(UI.button("Add a metal", func(): Pick.material(app.root, "Add to the pot", charge[-1].materialId, func(id): charge.append({"materialId": id, "kg": 0.5}); redo()), "ghost", "plus", 15))
	c = UI.card(b)
	c.add_child(UI.slider("Furnace", 900, 1800, 10, melt.tempC, func(x): return "%d °C" % x, func(x): melt.tempC = x; _glow(x), func(x): return Color(Eng.incandescence(x).hex)))
	c.add_child(UI.slider("Time molten", 5, 180, 5, melt.minutes, func(x): return "%d min" % x, func(x): melt.minutes = x))
	c.add_child(UI.slider("Charcoal", 0, 0.3, 0.01, melt.charcoalKg, func(x): return UI.fmt(x, 2) + " kg", func(x): melt.charcoalKg = x))
	for q in [["crucible", "Crucible", [["clay", "Clay"], ["graphite", "Graphite"]]], ["cover", "Cover", [["open", "Open air"], ["glass-flux", "Glass flux"], ["argon", "Argon"], ["vacuum", "Vacuum"]]], ["deoxidizer", "Oxygen remover", [["none", "None"], ["silicon", "Silicon"], ["aluminium", "Aluminium"]]]]:
		c.add_child(UI.strong(q[1], 15))
		c.add_child(UI.chips(q[2], melt[q[0]], func(k): melt[q[0]] = k; app.refresh(), true))
	var e := LineEdit.new()
	e.placeholder_text = "Name the ingot"
	e.text = melt.name
	e.max_length = 32
	e.custom_minimum_size.y = 44
	e.text_changed.connect(func(x): melt.name = x)
	c.add_child(e)
	if got != null: _ingot(b)
	app.foot.add_child(UI.button("Fire the crucible", _fire, "hot", "fire", 19))

func _ingot(b: Node) -> void:
	var c := UI.card(b, 8, UI.COLD)
	c.add_child(UI.title("crystal-cluster", got.material.name if got.material != null else "No ingot", 23, UI.COLD))
	if got.material == null: c.add_child(UI.label("It never fully melted. Try more heat." if got.state != "liquid" else "Nothing usable came out.", 16))
	rows(c, [["Melting range", "%d–%d °C" % [got.solidusC, got.liquidusC]], ["Ingot", UI.fmt(got.yieldKg, 2) + " kg"], ["Slag skimmed off", "%d g" % roundi(got.skimmedKg * 1000)]])
	if got.material != null:
		var a := []
		for k in got.assay: if got.assay[k] >= 0.01 and k != "Fe": a.append("%s %s%%" % [k, UI.fmt(got.assay[k], 2)])
		c.add_child(UI.label("Assay: " + ", ".join(a), 16))
		var r := UI.hb(8)
		UI.add(r, [UI.grow(UI.button("Forge with it", func(): send("mono", [got.material.id]), "hot", "anvil-impact", 15)), UI.grow(UI.button("Add to a combo", func():
			ids = [got.material.id] + ids.filter(func(i): return i != got.material.id)
			ids = ids.slice(0, 4); mode = "combo"; app.to_top(); redo(), "plain", "crossed-swords", 15))])
		c.add_child(r)
	UI.fold(c, "Melt log", func(p): for l in got.log: p.add_child(UI.sub(l, 14)))

func _fire() -> void:
	if busy: return
	busy = true
	Sfx.play("bellows")
	Sfx.loop("forge", 0.8)
	var T: float = melt.tempC
	var w := app.create_tween()
	w.tween_method(func(x: float):
		_glow(x)
		if randf() < 0.35: app.st.burst("sparks", Vector3(0, 0.5, 0), Vector3.UP, 0.25), 300.0, T, 1.5)
	await w.finished
	Sfx.loop("forge", 0.0)
	var o := melt.duplicate()
	if o.name.strip_edges() == "": o.erase("name")
	o.merge({"seed": "melt-%d" % randi(), "skill": Cfg.diff().skill})
	got = Eng.smelt(charge, o)
	if got.material != null:
		Game.alloys.append(got.material)
		Game.save()
		app.st.burst("sparks", Vector3(0, 0.6, 0), Vector3.UP, 1.6)
		Sfx.play("splash", 0.5, 0.6); Sfx.play("reveal"); Cfg.buzz(40)
		app.toast("%s added to your metals" % got.material.name, "crystal-cluster", UI.COLD)
	else: Sfx.play("fail", 0.6)
	busy = false
	if app.tab == "lab" and app.scene == null:
		app.refresh()
		await app.get_tree().process_frame
		await app.get_tree().process_frame
		app.scroll.scroll_vertical = 100000

# ---------------------------------------------------------------- inventor

func _comp() -> Dictionary:
	var c := {}
	for k in inv: if inv[k] > 0: c[k] = inv[k]
	return c

func _inventor(b: VBoxContainer) -> void:
	var out := UI.card(b, 8, UI.COLD)
	var c := UI.card(b, 6)
	c.add_child(UI.title("test-tubes", "Dial in a chemistry", 23))
	var pend := [0]
	for q in ELEMENTS:
		var fine: bool = q[2] <= 5.0
		c.add_child(UI.slider(q[1], 0, q[2], 0.05 if fine else 0.1, inv[q[0]], func(x): return UI.fmt(x, 2 if fine else 1) + "%", func(x):
			inv[q[0]] = x
			pend[0] += 1
			var at: int = pend[0]
			await app.get_tree().create_timer(0.18).timeout
			if at == pend[0] and is_instance_valid(out): _predict(out)))
	_predict(out)
	var e := LineEdit.new()
	e.placeholder_text = "Name your steel"
	e.text = inv_name
	e.max_length = 32
	e.custom_minimum_size.y = 44
	e.text_changed.connect(func(x): inv_name = x)
	app.foot.add_child(e)
	app.foot.add_child(UI.button("Save it and forge", func():
		var nm := inv_name.strip_edges()
		if nm == "": nm = "Custom %d" % (Game.alloys.size() + 1)
		var m: Dictionary = Eng.customAlloy("inv-%x" % (int(Time.get_unix_time_from_system() * 1000.0) & 0xffffffffff), nm, _comp(), {"color": "#b8bec4", "tags": ["smelted"], "notes": "Invented in the Lab."})
		Game.alloys.append(m)
		Game.save()
		app.toast(nm + " saved", "test-tubes")
		send("mono", [m.id]), "hot", "anvil-impact", 18))

func _predict(out: VBoxContainer) -> void:
	UI.clear(out)
	var m: Dictionary = Eng.customAlloy("inv-preview", "Your alloy", _comp(), {"color": "#b8bec4"})
	var a: Dictionary = {}
	var tb = Eng.textbookBlade([m.id], "mono", app.pages.forge.f.type_id, null)
	if tb != null: a = Eng.appraise(tb)
	var r: Dictionary = Eng.recommendHeatTreat(m.id)
	# only a preview: it isn't a real steel until saved
	for i in Eng.MATERIALS.size():
		if Eng.MATERIALS[i].id == "inv-preview": Eng.MATERIALS.remove_at(i); break
	out.add_child(UI.title("crystal-cluster", "What you'd get", 21, UI.COLD))
	if not a.is_empty(): stats(out, a)
	if JS.t(r.austenitizeC): out.add_child(UI.label("Harden at %d °C in %s, temper at %d °C ×%d%s. It %s." % [r.austenitizeC, Eng.QUENCH_MEDIA[r.quench].name.to_lower(), r.temperC, r.temperCycles, ", with a cryo bath" if r.cryo else "", Pick.melts(m)], 15))
	if not r.notes.is_empty(): out.add_child(UI.sub(" ".join(r.notes), 14))
