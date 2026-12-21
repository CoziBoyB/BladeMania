class_name App
extends Node
## The shell: a 3D view with a panel under it, five tabs, and a gear that is always in reach. Hands-on scenes
## (forging steps, tests, the dummy, the inspection) take over the whole screen and hand it back.

const TABS := [["forge", "Forge", "anvil-impact"], ["test", "Test", "crossed-swords"], ["vault", "Vault", "trophy"], ["lab", "Lab", "test-tubes"], ["book", "Book", "open-book"]]

var st: Stage
var layer: CanvasLayer
var root: Control
var shell: Control
var top: PanelContainer
var panel: PanelContainer
var scroll: ScrollContainer
var body: VBoxContainer
var foot: VBoxContainer
var tabs: HBoxContainer
var peek: Button # inspect, floating over the 3D view
var tab := "forge"
var pages := {}
var scene: Node = null # the full-screen scene, if one is open
var frac := 0.50 # how much of the screen the panel takes
var hero: Node3D
var blade: BladeNode
var billet: BilletNode
var hero_view := {}
var hero_info := Callable()
var toast_l: Control
var _look := ""
var _ui_key := ""
var _drag := false

func _ready() -> void:
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	get_tree().quit_on_go_back = false
	st = Stage.new()
	add_child(st)
	layer = CanvasLayer.new()
	add_child(layer)
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)
	hero = Node3D.new()
	st.add_child(hero)
	blade = BladeNode.new()
	hero.add_child(blade)
	billet = BilletNode.new()
	billet.visible = false
	hero.add_child(billet)
	pages = {forge = ForgePage.new(self), test = TestPage.new(self), vault = VaultPage.new(self), lab = LabPage.new(self), book = BookPage.new(self)}
	Game.changed.connect(func(): if top: _fill_top())
	Cfg.changed.connect(func(k): if k in ["difficulty", "*"] and top: _fill_top())
	get_tree().root.size_changed.connect(_safe)
	_safe()
	rebuild()
	Sfx.loop("music", 1.0, 1.0, "Music")
	if Game.hint("welcome"): _welcome()

func _safe() -> void:
	var w := get_window()
	var full := Vector2(DisplayServer.screen_get_size())
	var r := DisplayServer.get_display_safe_area()
	var k: float = root.get_viewport_rect().size.y / maxf(1.0, w.size.y)
	var on := OS.has_feature("mobile") and r.size.y > 0
	UI.safe_top = r.position.y * k if on else 0.0
	UI.safe_bot = maxf(0.0, full.y - r.end.y) * k if on else 0.0

## Builds the interface afresh: at start, and when text size or contrast changes.
func rebuild() -> void:
	_ui_key = "%s|%s" % [Cfg.v.ui_scale, Cfg.v.high_contrast]
	get_window().content_scale_factor = Cfg.v.ui_scale
	_safe()
	root.theme = UI.make_theme()
	if shell: shell.queue_free()
	shell = Control.new()
	shell.set_anchors_preset(Control.PRESET_FULL_RECT)
	shell.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(shell)
	root.move_child(shell, 0)
	top = PanelContainer.new()
	top.set_anchors_preset(Control.PRESET_TOP_WIDE)
	shell.add_child(top)
	panel = PanelContainer.new()
	var sb := UI.box(Color.BLACK if UI.hc() else Color(UI.BG, 0.97), 20, UI.LINE, 1, 0)
	sb.corner_radius_bottom_left = 0; sb.corner_radius_bottom_right = 0
	panel.add_theme_stylebox_override("panel", sb)
	panel.anchor_left = 0; panel.anchor_right = 1; panel.anchor_top = 1.0 - frac; panel.anchor_bottom = 1
	shell.add_child(panel)
	var col := UI.vb(0)
	panel.add_child(col)
	col.add_child(_handle())
	scroll = ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.scroll_deadzone = 8
	col.add_child(scroll)
	var m := MarginContainer.new()
	for k in ["left", "right", "bottom"]: m.add_theme_constant_override("margin_" + k, 12)
	m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	m.mouse_filter = Control.MOUSE_FILTER_PASS
	scroll.add_child(m)
	body = UI.vb(11)
	m.add_child(body)
	var fm := MarginContainer.new()
	for k in ["left", "right", "top", "bottom"]: fm.add_theme_constant_override("margin_" + k, 12 if k in ["left", "right"] else 7)
	col.add_child(fm)
	foot = UI.vb(7)
	fm.add_child(foot)
	tabs = UI.hb(0)
	var tb := PanelContainer.new()
	var ts := UI.box(Color.BLACK if UI.hc() else Color("#120e0b"), 0, Color.TRANSPARENT, 0, 0)
	ts.content_margin_bottom = 4 + UI.safe_bot
	ts.content_margin_top = 3
	tb.add_theme_stylebox_override("panel", ts)
	tb.add_child(tabs)
	col.add_child(tb)
	peek = UI.button("Inspect", func(): inspect_hero(), "plain", "eye", 16)
	peek.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	peek.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	peek.grow_vertical = Control.GROW_DIRECTION_BEGIN
	shell.add_child(peek)
	_fill_top()
	refresh()
	go(tab)

func _handle() -> Control:
	var h := Control.new()
	h.custom_minimum_size.y = 24
	h.mouse_filter = Control.MOUSE_FILTER_STOP
	h.draw.connect(func(): h.draw_style_box(UI.box(Color(1, 1, 1, 0.32), 3), Rect2(h.size.x * 0.5 - 24, 9, 48, 5)))
	h.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseMotion and e.button_mask & MOUSE_BUTTON_MASK_LEFT:
			frac = clampf(frac - e.relative.y / shell.size.y, 0.20, 0.82)
			panel.anchor_top = 1.0 - frac)
	return h

func _fill_top() -> void:
	UI.clear(top)
	var s := UI.edge_box(true, 0.72)
	s.content_margin_top -= 4; s.content_margin_bottom -= 4
	top.add_theme_stylebox_override("panel", s)
	var r := UI.hb(9)
	var c := UI.vb(3)
	UI.add(c, [UI.h(Game.rank(), 20), UI.bar(Game.rank_k(), UI.HOT, 5)])
	var d: Dictionary = Cfg.diff()
	UI.add(r, [UI.img("crown", 26, UI.HOT), UI.grow(c), UI.chip(d.name, false, func(): pick_difficulty(), SettingsSheet.DIFF_ICON[d.id], 14), UI.button("Settings", func(): settings(), "plain", "gear", 14)])
	r.get_child(3).custom_minimum_size.y = 40
	top.add_child(r)

func _process(_dt: float) -> void:
	if scene != null or shell == null: return
	if hero.visible: st.spin = lerpf(0.16, 1.3, pow(absf(sin(st.g_yaw)), 3.0)) if blade.visible else 0.22
	var vs := shell.size
	if vs.y <= 0: return
	var a: float = top.size.y / vs.y
	var b: float = panel.position.y / vs.y
	st.free = Rect2(0, a, 1, maxf(0.12, b - a))
	peek.position = Vector2(vs.x - peek.size.x - 12, panel.position.y - peek.size.y - 10)

# ---------------------------------------------------------------- tabs

func go(t: String) -> void:
	var moved := t != tab
	tab = t
	UI.clear(tabs)
	for x in TABS:
		var on: bool = x[0] == t
		var b := Button.new()
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size.y = 56
		for k in ["normal", "hover", "pressed", "focus", "hover_pressed"]: b.add_theme_stylebox_override(k, StyleBoxEmpty.new())
		var v := UI.vb(1)
		v.set_anchors_preset(Control.PRESET_FULL_RECT)
		v.alignment = BoxContainer.ALIGNMENT_CENTER
		var im := UI.img(x[2], 25, UI.HOT if on else UI.MUTED)
		im.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		var l := UI.label(x[1], 13, UI.HOT if on else UI.MUTED, "Barlow-SemiBold", false)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		UI.add(v, [im, l])
		UI._ignore(v)
		v.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(v)
		b.pressed.connect(func(): Sfx.play("ui_tab", 0.5); Cfg.buzz(7); go(x[0]))
		tabs.add_child(UI.grow(b))
	if moved:
		scroll.scroll_vertical = 0
		refresh()
	pages[tab].show_3d()

func refresh() -> void:
	var y := scroll.scroll_vertical
	UI.clear(body)
	UI.clear(foot)
	pages[tab].fill(body)
	foot.get_parent().visible = foot.get_child_count() > 0
	scroll.set_deferred("scroll_vertical", y)

func to_top() -> void: scroll.set_deferred("scroll_vertical", 0)

# ---------------------------------------------------------------- the blade over the panel

## Shows a blade in the showroom. mood: a light setup. key: a change of subject moves the camera home.
func present(view: Dictionary, mood := "shop", about := Callable(), key := "") -> void:
	st.use_set("showroom", Rooms.showroom)
	hero.visible = true
	blade.visible = true
	billet.visible = false
	hero_view = view
	hero_info = about
	blade.show_blade(view)
	var bb := Inspect.centre(blade)
	blade.position = -bb.get_center()
	st.light(mood)
	st.drama(mood == "showcase")
	var k: String = key if key != "" else "%s%s" % [view.type_id, tab]
	if k != _look:
		_look = k
		_frame(bb.size)
	peek.visible = true

func _frame(s: Vector3) -> void:
	var asp: float = st.free.size.x * st.aspect() / maxf(0.05, st.free.size.y)
	# lay long blades across the corner
	var roll := 0.0 if s.x < s.y * 2.0 else clampf(rad_to_deg(atan(1.0 / maxf(0.4, asp))) * 0.62, 12.0, 34.0)
	var a := deg_to_rad(roll)
	hero.rotation = Vector3(0, 0, a)
	st.stiff = 6.0
	st.look(Vector3.ZERO, 20, -8, st.fit(Vector2(s.x * cos(a) + s.y * sin(a), s.x * sin(a) + s.y * cos(a)), 1.14))

func present_billet(b: Dictionary, mood := "shop") -> void:
	st.use_set("showroom", Rooms.showroom)
	hero.visible = true
	blade.visible = false
	billet.visible = true
	billet.colours(b)
	billet.set_layers(Eng.totalLayers(b))
	st.light(mood)
	st.drama(false)
	hero.rotation = Vector3(0, 0, 0.2)
	if _look != "billet":
		_look = "billet"
		st.look(Vector3.ZERO, 28, -22, st.fit(Vector2(1.9, 0.9), 1.25))
	st.spin = 0.22
	peek.visible = false

func inspect_hero() -> void:
	inspect(hero_view, hero_info.call() if hero_info.is_valid() else {title = Eng.getBladeType(hero_view.type_id).name})

# ---------------------------------------------------------------- full-screen scenes

func _open(n: Node) -> void:
	scene = n
	shell.visible = false
	hero.visible = false
	st.spin = 0.0
	st.drama(false)
	Sfx.loop("music", 0.35, 1.0, "Music")
	add_child(n)

func _close() -> void:
	scene = null
	shell.visible = true
	st.orbit = true
	st.act_input = Callable()
	Sfx.loop("music", 1.0, 1.0, "Music")
	_look = ""
	refresh()
	_process(0.0)
	pages[tab].show_3d()

func inspect(view: Dictionary, info: Dictionary, back := Callable()) -> void:
	var n := Inspect.new()
	_open(n)
	n.finished.connect(func(_a):
		_close()
		if back.is_valid(): back.call())
	n.setup(st, view, info, root)

func act(f: Forge, id: String, done: Callable) -> void:
	var n := Acts.make(id)
	_open(n)
	n.finished.connect(func(s): _close(); done.call(s))
	n.setup(st, f, id, root)

func trial(id: String) -> void:
	var n := Trial.new()
	_open(n)
	n.finished.connect(func(rep, action): _close(); pages.test.done(id, rep, action))
	n.setup(st, Game.session, Game.look(), id, root)

func duel() -> void:
	var n := Duel.new()
	_open(n)
	n.finished.connect(func(rep, action): _close(); pages.test.done("dummy", rep, action))
	n.setup(st, Game.session, Game.look(), root)

# ---------------------------------------------------------------- small windows

func settings() -> void:
	var s := SettingsSheet.open(self)
	s.on_close = func():
		if _ui_key != "%s|%s" % [Cfg.v.ui_scale, Cfg.v.high_contrast]: rebuild.call_deferred()
		elif scene == null: refresh()

func pick_difficulty() -> void:
	var s := Sheet.open(root, "Forging difficulty", "flat-hammer", 0.62)
	s.body.add_child(UI.sub("Changes how tight the targets are, how fast steel cools and how much you're told. The metallurgy stays the same." if not pages.forge.f.on else "Applies from the next step.", 15))
	for d in Eng.DIFFICULTIES: s.body.add_child(SettingsSheet.diff_tile(d, func(): Cfg.put("difficulty", d.id); s.close(); refresh()))

func ask(title: String, text: String, yes: String, cb: Callable) -> void:
	var s := Sheet.open(root, title, "", 0.36)
	s.body.add_child(UI.label(text, 17))
	var r := UI.hb(8)
	UI.add(r, [UI.grow(UI.button("Cancel", func(): s.close(), "plain")), UI.grow(UI.button(yes, func(): s.close(); cb.call(), "bad"))])
	s.foot.add_child(r)

func toast(s: String, ic := "ok", col := UI.TEXT) -> void:
	if is_instance_valid(toast_l): toast_l.queue_free()
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.box(Color(0.10, 0.08, 0.07, 0.96), 22, UI.LINE, 1, 11))
	var r := UI.hb(8)
	UI.add(r, [UI.img(ic, 20, col), UI.label(s, 16, UI.TEXT, "Barlow-SemiBold", false)])
	p.add_child(r)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(p)
	toast_l = p
	p.reset_size()
	p.position = Vector2((root.size.x - p.size.x) * 0.5, 84 + UI.safe_top)
	p.modulate.a = 0
	var w := p.create_tween()
	w.tween_property(p, "modulate:a", 1.0, 0.15)
	w.tween_interval(2.0)
	w.tween_property(p, "modulate:a", 0.0, 0.3)
	w.tween_callback(p.queue_free)

func _welcome() -> void:
	var s := Sheet.open(root, "Welcome to the forge", "anvil-impact", 0.74)
	s.body.add_child(UI.label("Pick a metal and a shape, then forge it by hand, one step at a time. Mistakes don't show straight away. They come out when you test the blade.", 17))
	s.body.add_child(UI.strong("How hard should forging be?", 18))
	for d in Eng.DIFFICULTIES: s.body.add_child(SettingsSheet.diff_tile(d, func(): Cfg.put("difficulty", d.id); s.close(); refresh()))
	s.body.add_child(UI.sub("You can change this any time at the top of the screen.", 14))

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST: back()
	elif what == NOTIFICATION_APPLICATION_PAUSED: Game.save(); AudioServer.set_bus_mute(0, true)
	elif what == NOTIFICATION_APPLICATION_RESUMED: Sfx.volumes()

## Android's back button: close what's on top, then leave the scene, then the app.
func back() -> void:
	for i in range(root.get_child_count() - 1, -1, -1):
		var c := root.get_child(i)
		if c is Sheet and not c.dying: c.close(); return
	if scene is Act: scene.cancel()
	elif scene is Trial: scene._leave("")
	elif scene is Duel or scene is Inspect: scene.leave("")
	elif scene == null and tab != "forge": go("forge")
	elif scene == null: get_tree().quit()
