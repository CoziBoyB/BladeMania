class_name Inspect
extends Node
## The blade on its own in the dark, full screen: turn it any way round, change the light, fly to the edge, the
## guard or a flaw. It opens with a slow sweep along the steel.

signal finished(action: String)

const LIGHTS := [["showcase", "Showcase", "gem-pendant"], ["rim", "Edge glow", "sun"], ["fire", "Firelight", "torch"], ["rake", "Raking", "lantern-flame"], ["moon", "Moonlight", "sparkles"], ["shop", "Workshop", "anvil-impact"]]

var st: Stage
var view: Dictionary
var info: Dictionary # title, line, rows [[name, value]], flaws [{name, where, text, fix, u, v, color}], story
var hero: Node3D
var pivot: Node3D
var blade: BladeNode
var root: Control
var top: Control
var bot: Control
var light := "showcase"
var spinning := true
var dust_t := 0.0
var t := 0.0
var card: Control
var shots: Array = [] # [key, name]
var shot := "hero"
var flaw_i := -1
var hidden_ui := false

func setup(stage: Stage, v: Dictionary, about: Dictionary, parent: Control) -> void:
	st = stage; view = v; info = about
	for q in st.sets: st.sets[q].visible = false
	hero = Node3D.new()
	st.add_child(hero)
	pivot = Node3D.new()
	hero.add_child(pivot)
	blade = BladeNode.new()
	pivot.add_child(blade)
	blade.show_blade(view)
	var c := centre(blade)
	blade.position = -c.get_center()
	pivot.rotation.z = PI / 2 # point up, so it fills a phone held upright
	var gr: MeshInstance3D = Geo.node(Geo.rbox(Vector3(60, 0.2, 60), 0.05, _ground()), null, Vector3(0, -c.size.x * 0.5 - 2.4, 0))
	gr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF # firelight comes from below it
	hero.add_child(gr)
	st.act_input = Callable()
	st.orbit = true
	st.release_all()
	st.drama(true)
	_ui(parent)
	st.light("showcase", 0.0)
	_flaws()
	_intro()

## A dull floor: a glossy one throws the rim light straight back at the camera.
static func _ground() -> Material:
	var m := StandardMaterial3D.new()
	m.albedo_texture = Mats.tex("floor_c")
	m.albedo_color = Color(0.20, 0.19, 0.185)
	m.roughness = 1.0
	m.metallic_specular = 0.12
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * 0.10
	return m

## Size of the whole thing, hilt and all.
static func centre(n: Node3D) -> AABB:
	var bb := AABB()
	var first := true
	for m in n.find_children("*", "VisualInstance3D", true, false):
		if not m.is_visible_in_tree() and m.is_inside_tree(): continue
		var x := Transform3D.IDENTITY
		var p: Node = m
		while p != n: x = p.transform * x; p = p.get_parent()
		var q: AABB = x * m.get_aabb()
		bb = q if first else bb.merge(q)
		first = false
	return bb

func size() -> float: return centre(blade).size.x
func world(p: Vector3) -> Vector3: return pivot.global_transform * (blade.position + p)

func _intro() -> void:
	var L := size()
	var tip := world(blade.at(0.92, 0.5, 0))
	Sfx.play("unsheathe", 0.8)
	st.stiff = 3.2
	st.look(tip, -62, 8, maxf(1.6, L * 0.32), true)
	blade.sp("reveal", 0.0)
	var w := create_tween()
	w.tween_interval(0.25)
	w.tween_method(func(x: float): blade.sp("reveal", x), 0.001, 1.0, 1.5).set_trans(Tween.TRANS_SINE)
	w.tween_callback(func(): blade.sp("reveal", 0.0))
	await get_tree().create_timer(0.45).timeout
	if not is_inside_tree(): return
	st.stiff = 2.2
	go("hero")
	await get_tree().create_timer(1.6).timeout
	if is_inside_tree(): st.stiff = 6.0

func go(k: String) -> void:
	shot = k
	st.idle = 0.0
	var L := size()
	var W: float = maxf(0.4, centre(blade).size.y)
	var full := st.fit(Vector2(W * 1.1, L), 1.12)
	match k:
		"hero": # low by the guard, looking up the blade as it runs away into the dark
			var g := world(Vector3(L * 0.10, 0, 0))
			st.look(g, 26, 38, clampf(L * 0.52, 2.6, 6.0))
		"whole": st.look(Vector3.ZERO, 24, -4, full)
		"back": st.look(Vector3.ZERO, 204, -4, full)
		"edge": st.look(world(blade.at(0.55, 1.0, 0)), 78, 0, clampf(L * 0.42, 1.4, 5.0))
		"tip": st.look(world(blade.at(0.94, 0.5, 0)), 30, 10, clampf(L * 0.28, 1.3, 3.2))
		"guard": st.look(world(Vector3(0.05, blade.at(0.02, 0.5).y, 0)), 28, -14, clampf(L * 0.34, 2.0, 4.2))
		"handle": st.look(world(Vector3(centre(blade).position.x + blade.position.x * 0.0 + 0.55, 0, 0)), -28, -8, clampf(L * 0.36, 2.2, 4.6))
		"spine": st.look(world(blade.at(0.4, 0.0, 0)), -96, 4, clampf(L * 0.42, 1.4, 5.0))
	spinning = k in ["hero", "whole", "back"]
	flaw_i = -1
	_foot()

func _ui(parent: Control) -> void:
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(root)
	var tp := PanelContainer.new()
	tp.add_theme_stylebox_override("panel", UI.edge_box(true, 0.0))
	tp.set_anchors_preset(Control.PRESET_TOP_WIDE)
	root.add_child(tp)
	top = tp
	var row := UI.hb(10)
	var c := UI.vb(0)
	UI.add(c, [UI.h(info.title, 28), UI.sub(info.get("line", ""), 14)])
	UI.add(row, [UI.grow(c), UI.icon_btn("info", _about, "About this blade", 44), UI.icon_btn("close", func(): leave(""), "Close", 44)])
	row.get_child(1).size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	row.get_child(2).size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	tp.add_child(row)
	var bp := PanelContainer.new()
	bp.add_theme_stylebox_override("panel", UI.edge_box(false, 0.35))
	bp.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bp.grow_vertical = Control.GROW_DIRECTION_BEGIN
	root.add_child(bp)
	bot = bp
	_foot()

func _foot() -> void:
	UI.clear(bot)
	var c := UI.vb(8)
	bot.add_child(c)
	if flaw_i >= 0:
		var fl: Dictionary = info.flaws[flaw_i]
		var k := UI.card(c, 5, Color(fl.color))
		k.add_child(UI.strong(fl.name, 18))
		k.add_child(UI.sub(fl.where, 14))
		k.add_child(UI.label(fl.text, 15))
		if fl.fix != "": k.add_child(UI.rich("[color=#8fd694][b]Next time:[/b][/color] " + fl.fix, 15))
	if not info.get("flaws", []).is_empty():
		var o := []
		for i in info.flaws.size(): o.append([i, info.flaws[i].name, "magnifying-glass"])
		c.add_child(UI.chips(o, flaw_i, _flaw))
	var vs := [["hero", "Hero"], ["whole", "Whole"], ["back", "Back"], ["tip", "Tip"], ["edge", "Edge"], ["spine", "Spine"]]
	if not view.get("bare", false): vs += [["guard", "Guard"], ["handle", "Handle"]]
	c.add_child(UI.chips(vs, shot if flaw_i < 0 else "", go))
	c.add_child(UI.chips(LIGHTS, light, func(l): light = l; st.light(l, 0.7); Sfx.play("whoosh", 0.2, 0.6); _foot()))
	c.add_child(UI.label("Drag to turn it any way. Pinch or double-tap to zoom.", 13, UI.MUTED))

func _flaws() -> void:
	var l := []
	for x in info.get("flaws", []): if x.u != null: l.append({u = x.u, v = x.v, color = x.color})
	if not l.is_empty(): blade.show_markers(l)

func _flaw(i: int) -> void:
	flaw_i = i
	var x: Dictionary = info.flaws[i]
	spinning = false
	st.stiff = 5.0
	if x.u != null: st.look(world(blade.at(x.u, x.v, 0)), 22, -4, clampf(size() * 0.22, 1.1, 2.6))
	Sfx.play("reveal", 0.4)
	_foot()

func _about() -> void:
	var s := Sheet.open(root, info.title, "sword-hilt", 0.72)
	if info.get("story", "") != "": s.body.add_child(UI.label(info.story, 17))
	for r in info.get("rows", []):
		var h := UI.hb(10)
		var k := UI.sub(r[0], 15)
		k.size_flags_stretch_ratio = 0.55
		UI.add(h, [k, UI.grow(UI.label(r[1], 16))])
		s.body.add_child(h)

func _process(dt: float) -> void:
	t += dt
	dust_t -= dt
	st.spin = lerpf(0.22, 1.5, pow(absf(sin(st.g_yaw)), 3.0)) if spinning else 0.0 # linger on the flats, hurry past the thin side
	st.stream("dust", Vector3(0, 0, 0), Vector3.UP, 0.8)
	if light == "fire" and randf() < dt * 5.0: st.burst("embers", Vector3(randf_range(-3, 3), -size() * 0.5 - 2, randf_range(-3, 1)), Vector3.UP, 0.3)
	var vs := root.size
	if vs.y > 0:
		var a := top.size.y / vs.y
		var b := bot.size.y / vs.y
		st.free = Rect2(0, a, 1, maxf(0.25, 1.0 - a - b))

func leave(action: String) -> void:
	st.spin = 0.0
	st.drama(false)
	st.release_all()
	hero.queue_free()
	root.queue_free()
	finished.emit(action)
	queue_free()
