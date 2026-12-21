class_name Pick
extends RefCounted
## The two big pickers: metals (grouped, with melting points) and blade shapes.

const GOOD_FOR := {
	"kitchen": "Slicing food", "field": "Everyday jobs outdoors", "fighting-knife": "Close quarters", "sword": "Long cuts and thrusts", "axe": "Chopping wood and bone", "polearm": "Reach"}

static func comp(m: Dictionary) -> String:
	var a := []
	for k in m.comp: if m.comp[k] >= 0.1 and k != "Fe": a.append([m.comp[k], k])
	a.sort_custom(func(x, y): return x[0] > y[0] if x[1] != "C" and y[1] != "C" else x[1] == "C")
	return ", ".join(a.slice(0, 5).map(func(x): return "%s %s%%" % [x[1], UI.fmt(x[0], 0 if x[0] >= 10 else (1 if x[0] >= 2 else 2))]))

static func melts(m: Dictionary) -> String: return "melts at %d °C" % roundi(Eng.solidusC(m))

static func group_of(m: Dictionary) -> String:
	if JS.nn(m.get("tags"), []).has("smelted"): return "smelted"
	for g in Data.MAT_GROUPS: if m.family in g.fams: return g.k
	return "other"

static func material(parent: Control, title: String, cur: String, cb: Callable) -> Sheet:
	var sh := Sheet.open(parent, title, "metal-bar", 0.88)
	var s := [group_of(Eng.getMaterial(cur)) if cur != "" else "carbon", ""]
	var holder := UI.vb(9)
	var find := LineEdit.new()
	find.placeholder_text = "Search metals"
	find.custom_minimum_size.y = 44
	find.clear_button_enabled = true
	var tabs := UI.vb(0)
	sh.body.add_child(find)
	sh.body.add_child(tabs)
	sh.body.add_child(holder)
	var draw := [Callable()]
	draw[0] = func():
		UI.clear(tabs)
		UI.clear(holder)
		var gs := []
		for g in Data.MAT_GROUPS:
			if Eng.MATERIALS.any(func(m): return group_of(m) == g.k): gs.append([g.k, g.name])
		if s[1] == "":
			tabs.add_child(UI.chips(gs, s[0], func(k): s[0] = k; draw[0].call(), true))
			for g in Data.MAT_GROUPS: if g.k == s[0]: holder.add_child(UI.sub(g.blurb, 15))
		for m in Eng.MATERIALS:
			if s[1] != "" and not (m.name + " " + m.id + " " + m.family).to_lower().contains(s[1]): continue
			if s[1] == "" and group_of(m) != s[0]: continue
			holder.add_child(row(m, m.id == cur, func(): sh.close(); cb.call(m.id)))
	find.text_changed.connect(func(x): s[1] = x.strip_edges().to_lower(); draw[0].call())
	draw[0].call()
	return sh

static func row(m: Dictionary, on: bool, cb: Callable) -> Button:
	return UI.tile(cb, func(p):
		var r := UI.hb(10)
		var c := UI.vb(0)
		var h := UI.hb(6)
		UI.add(h, [UI.grow(UI.strong(m.name, 17, UI.TEXT, false)), UI.label(melts(m), 14, UI.WARN, "Barlow-SemiBold", false)])
		UI.add(c, [h, UI.sub(comp(m), 14)])
		if m.get("notes"): c.add_child(UI.label(m.notes, 14, UI.TEXT))
		UI.add(r, [UI.swatch(Color(m.color), 26), UI.grow(c)])
		p.add_child(r), on)

static func shape(parent: Control, cur: String, cb: Callable) -> void:
	var sh := Sheet.open(parent, "Blade shape", "broadsword", 0.88)
	for cls in Data.CLS_NAME:
		sh.body.add_child(UI.title(Data.CLS_ICON[cls], Data.CLS_NAME[cls], 21))
		sh.body.add_child(UI.sub(GOOD_FOR[cls], 14))
		var g := UI.grid(2, 8)
		for t in Eng.BLADE_TYPES:
			if t.cls != cls: continue
			g.add_child(UI.tile(func(): sh.close(); cb.call(t.id), func(p):
				p.add_child(Silhouette.make(t.id, 34 if cls != "axe" else 52))
				p.add_child(UI.strong(t.name, 15, UI.TEXT, false))
				p.add_child(UI.label("%d mm" % t.lengthMm, 13, UI.MUTED, "Barlow-Regular", false)), t.id == cur))
		sh.body.add_child(g)
