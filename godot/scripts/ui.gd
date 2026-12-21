class_name UI
extends RefCounted
## The look of the interface: colours, fonts, and builders for every widget the screens use.

const BG := Color("#15120f")
const CARD := Color("#211c18")
const CARD2 := Color("#2c2520")
const LINE := Color("#43382f")
const TEXT := Color("#f4ebe0")
const MUTED := Color("#b5a698")
const HOT := Color("#ff8a2b")
const HOT2 := Color("#e0561b")
const COLD := Color("#8fc3e6")
const GOOD := Color("#7fd18b")
const WARN := Color("#ffc15a")
const BAD := Color("#ff6a55")
const RARITY := {common = Color("#b5a698"), uncommon = Color("#7fd18b"), rare = Color("#7ab8ff"), epic = Color("#c79bff"), legendary = Color("#ffb648")}

static var _f := {}
static var theme: Theme

static func font(n: String) -> Font:
	if not _f.has(n): _f[n] = load("res://assets/fonts/" + n + ".ttf")
	return _f[n]

static func icon(n: String) -> Texture2D:
	var p := "res://assets/icons/" + n + ".svg"
	if not ResourceLoader.exists(p):
		push_error("No icon " + n)
		return null
	return load(p)

static func box(c: Color, r := 12, border := Color.TRANSPARENT, bw := 1, pad := 0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(r)
	s.corner_detail = 6
	if border.a > 0:
		s.border_color = border
		s.set_border_width_all(bw)
	if pad > 0: s.set_content_margin_all(pad)
	return s

## Room to leave for the camera cut-out and the gesture bar.
static var safe_top := 0.0
static var safe_bot := 0.0

## The dark strip along the top or bottom of a full-screen scene.
static func edge_box(top: bool, a := 0.86) -> StyleBoxFlat:
	var b := box(Color(0.082, 0.07, 0.06, a), 0, Color.TRANSPARENT, 1, 12)
	if top: b.content_margin_top += safe_top
	else: b.content_margin_bottom += safe_bot
	return b

static func hc() -> bool: return Cfg.v.high_contrast

static func make_theme() -> Theme:
	var t := Theme.new()
	t.default_font = font("Barlow-Regular")
	t.default_font_size = 16
	t.set_color("font_color", "Label", TEXT)
	t.set_stylebox("panel", "PanelContainer", box(Color.BLACK if hc() else CARD, 14, TEXT if hc() else LINE, 1, 12))
	# sliders
	var tr := box(Color(1, 1, 1, 0.16), 4); tr.content_margin_top = 4; tr.content_margin_bottom = 4
	var ar := box(HOT, 4); ar.content_margin_top = 4; ar.content_margin_bottom = 4
	t.set_stylebox("slider", "HSlider", tr)
	t.set_stylebox("grabber_area", "HSlider", ar)
	t.set_stylebox("grabber_area_highlight", "HSlider", ar)
	var g := _knob()
	for k in ["grabber", "grabber_highlight", "grabber_disabled"]: t.set_icon(k, "HSlider", g)
	# scroll bars out of the way: thin and quiet
	for b in ["VScrollBar", "HScrollBar"]:
		var e := StyleBoxEmpty.new()
		if b == "VScrollBar": e.content_margin_left = 3
		else: e.content_margin_top = 0
		t.set_stylebox("scroll", b, e)
		for k in ["grabber", "grabber_highlight", "grabber_pressed"]: t.set_stylebox(k, b, box(Color(1, 1, 1, 0.18), 2))
	t.set_stylebox("normal", "LineEdit", box(Color(0, 0, 0, 0.35), 10, LINE, 1, 11))
	t.set_stylebox("focus", "LineEdit", box(Color(0, 0, 0, 0.35), 10, HOT, 2, 11))
	t.set_color("font_color", "LineEdit", TEXT)
	t.set_color("font_placeholder_color", "LineEdit", MUTED)
	theme = t
	return t

static func _knob() -> Texture2D:
	if not _f.has("_knob"):
		var im := Image.create(56, 56, false, Image.FORMAT_RGBA8)
		for y in 56:
			for x in 56:
				var d := Vector2(x - 27.5, y - 27.5).length()
				var a := clampf(26.0 - d, 0, 1)
				var c := Color("#fff6ea") if d < 21.0 else HOT
				im.set_pixel(x, y, Color(c, a))
		var it := ImageTexture.create_from_image(im)
		it.set_size_override(Vector2i(26, 26))
		_f["_knob"] = it
	return _f["_knob"]

# ---------------------------------------------------------------- layout

static func vb(sep := 8) -> VBoxContainer:
	var b := VBoxContainer.new()
	b.add_theme_constant_override("separation", sep)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return b

static func hb(sep := 8) -> HBoxContainer:
	var b := HBoxContainer.new()
	b.add_theme_constant_override("separation", sep)
	return b

static func add(p: Node, kids: Array) -> Node:
	for k in kids:
		if k: p.add_child(k)
	return p

static func grow(c: Control, ratio := 1.0) -> Control:
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.size_flags_stretch_ratio = ratio
	return c

static func space(h := 0.0, expand := true) -> Control:
	var c := Control.new()
	c.custom_minimum_size.y = h
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if expand: c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return c

static func grid(cols: int, sep := 8) -> GridContainer:
	var g := GridContainer.new()
	g.columns = cols
	g.add_theme_constant_override("h_separation", sep)
	g.add_theme_constant_override("v_separation", sep)
	g.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return g

## A card; returns the column inside. Add the card itself with `col.get_parent()`.
static func card(p: Node, sep := 9, accent := Color.TRANSPARENT) -> VBoxContainer:
	var c := PanelContainer.new()
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.mouse_filter = Control.MOUSE_FILTER_PASS
	if accent.a > 0: c.add_theme_stylebox_override("panel", box(Color.BLACK if hc() else CARD, 14, accent, 1, 12))
	var b := vb(sep)
	c.add_child(b)
	if p: p.add_child(c)
	return b

# ---------------------------------------------------------------- text

static func label(s: String, size := 16, col := TEXT, f := "Barlow-Regular", wrap := true) -> Label:
	var l := Label.new()
	l.text = s
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", TEXT if hc() and col == MUTED else col)
	if f != "Barlow-Regular": l.add_theme_font_override("font", font(f))
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.add_theme_constant_override("line_spacing", 1)
	return l

static func h(s: String, size := 22, col := TEXT) -> Label: return label(s, size, col, "BarlowCondensed-Bold")
static func sub(s: String, size := 14) -> Label: return label(s, size, MUTED)
static func num(s: String, size := 22, col := TEXT) -> Label:
	var l := label(s, size, col, "BarlowCondensed-SemiBold", false)
	return l
static func strong(s: String, size := 16, col := TEXT, wrap := true) -> Label: return label(s, size, col, "Barlow-SemiBold", wrap)

static func rich(bb: String, size := 15, col := TEXT) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.mouse_filter = Control.MOUSE_FILTER_PASS
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.add_theme_font_override("bold_font", font("Barlow-SemiBold"))
	r.add_theme_font_size_override("normal_font_size", size)
	r.add_theme_font_size_override("bold_font_size", size)
	r.add_theme_color_override("default_color", col)
	r.text = bb
	return r

static func img(n: String, size := 22.0, col := TEXT) -> TextureRect:
	var t := TextureRect.new()
	t.texture = icon(n)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(size, size)
	t.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	t.modulate = col
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return t

static func title(ic: String, s: String, size := 22, col := HOT) -> HBoxContainer:
	var r := hb(9)
	add(r, [img(ic, size + 4, col), grow(h(s, size))])
	return r

static func swatch(c: Color, size := 22.0) -> Panel:
	var p := Panel.new()
	p.custom_minimum_size = Vector2(size, size)
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	p.add_theme_stylebox_override("panel", box(c, int(size / 2), Color(1, 1, 1, 0.35), 1))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p

# ---------------------------------------------------------------- buttons

static func _btn_styles(b: Button, bg: Color, r := 12, border := Color.TRANSPARENT, pad := 10) -> void:
	var n := box(bg, r, border, 1)
	n.content_margin_left = pad + 4; n.content_margin_right = pad + 4; n.content_margin_top = pad; n.content_margin_bottom = pad
	var pr: StyleBoxFlat = n.duplicate()
	pr.bg_color = bg.lightened(0.14) if bg.a > 0.2 else Color(1, 1, 1, 0.12)
	var ds: StyleBoxFlat = n.duplicate()
	ds.bg_color = Color(bg, bg.a * 0.45)
	for k in ["normal", "hover", "focus"]: b.add_theme_stylebox_override(k, n if k != "focus" else StyleBoxEmpty.new())
	b.add_theme_stylebox_override("pressed", pr)
	b.add_theme_stylebox_override("hover_pressed", pr)
	b.add_theme_stylebox_override("disabled", ds)

static func button(s: String, cb: Callable, kind := "plain", ic := "", size := 17) -> Button:
	var b := Button.new()
	b.text = s
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_override("font", font("Barlow-SemiBold"))
	b.add_theme_font_size_override("font_size", size)
	b.custom_minimum_size.y = 46
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	var fg := TEXT
	match kind:
		"hot":
			_btn_styles(b, HOT, 12, Color.WHITE if hc() else Color.TRANSPARENT)
			fg = Color("#1c0d02")
		"ghost": _btn_styles(b, Color(1, 1, 1, 0.0), 12, TEXT if hc() else LINE)
		"bad":
			_btn_styles(b, Color("#6e2318"), 12)
		_: _btn_styles(b, Color("#1a1a1a") if hc() else CARD2, 12, TEXT if hc() else LINE)
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color"]: b.add_theme_color_override(k, fg)
	b.add_theme_color_override("font_disabled_color", Color(fg, 0.4))
	if ic != "":
		b.icon = icon(ic)
		b.expand_icon = false
		b.add_theme_constant_override("icon_max_width", 22)
		b.add_theme_constant_override("h_separation", 8)
		for k in ["icon_normal_color", "icon_hover_color", "icon_pressed_color", "icon_hover_pressed_color"]: b.add_theme_color_override(k, fg)
		b.add_theme_color_override("icon_disabled_color", Color(fg, 0.4))
	b.pressed.connect(func():
		Sfx.play("ui_ok" if kind == "hot" else "ui_tap", 0.5)
		Cfg.buzz(12 if kind == "hot" else 7)
		cb.call())
	return b

static func chip(s: String, on: bool, cb: Callable, ic := "", size := 15) -> Button:
	var b := button(s, cb, "plain", ic, size)
	b.custom_minimum_size.y = 40
	_btn_styles(b, HOT if on else CARD2, 20, LINE if not on else Color.TRANSPARENT, 7)
	var fg := Color("#1c0d02") if on else TEXT
	for k in ["font_color", "font_hover_color", "font_pressed_color", "icon_normal_color", "icon_hover_color", "icon_pressed_color"]: b.add_theme_color_override(k, fg)
	return b

static func icon_btn(ic: String, cb: Callable, tip := "", size := 46.0, bg := Color(0.09, 0.075, 0.06, 0.82), col := TEXT) -> Button:
	var b := button("", cb, "plain", ic)
	b.custom_minimum_size = Vector2(size, size)
	b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	b.tooltip_text = tip
	b.expand_icon = true
	b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_btn_styles(b, bg, int(size / 2), TEXT if hc() else Color(1, 1, 1, 0.14), int(size * 0.2))
	for k in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		var s: StyleBoxFlat = b.get_theme_stylebox(k)
		s.set_content_margin_all(size * 0.24)
	for k in ["icon_normal_color", "icon_hover_color", "icon_pressed_color", "icon_hover_pressed_color"]: b.add_theme_color_override(k, col)
	return b

## A tappable card-like tile. fill(col) adds the content.
static func tile(cb: Callable, fill: Callable, on := false, minh := 0.0, accent := HOT) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_btn_styles(b, Color("#3a2517") if on else (Color("#101010") if hc() else CARD2), 12, accent if on else (TEXT if hc() else LINE), 0)
	var m := MarginContainer.new()
	for k in ["left", "right", "top", "bottom"]: m.add_theme_constant_override("margin_" + k, 9)
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(m)
	var col := vb(3)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_child(col)
	fill.call(col)
	_ignore(col)
	var fit := func(): b.custom_minimum_size.y = maxf(minh, m.get_combined_minimum_size().y)
	m.minimum_size_changed.connect(fit)
	b.tree_entered.connect(func(): fit.call_deferred())
	b.pressed.connect(func():
		Sfx.play("ui_tap", 0.5); Cfg.buzz(7)
		cb.call())
	return b

static func _ignore(n: Node) -> void:
	for c in n.get_children():
		if c is Control: c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_ignore(c)

static func hscroll(sep := 7) -> Array:
	var s := ScrollContainer.new()
	s.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.mouse_filter = Control.MOUSE_FILTER_PASS
	s.scroll_deadzone = 8
	var b := hb(sep)
	s.add_child(b)
	return [s, b]

static func chips(opts: Array, cur, cb: Callable, wrap := false) -> Control:
	var host: Control
	var b: Container
	if wrap:
		b = HFlowContainer.new()
		b.add_theme_constant_override("h_separation", 7)
		b.add_theme_constant_override("v_separation", 7)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		host = b
	else:
		var a := hscroll()
		host = a[0]; b = a[1]
	for o in opts:
		var k = o[0]
		b.add_child(chip(o[1], k == cur, func(): cb.call(k), o[2] if o.size() > 2 else ""))
	return host

# ---------------------------------------------------------------- inputs and meters

static func slider(name_: String, lo: float, hi: float, step: float, val: float, fmt: Callable, cb: Callable, dot := Callable()) -> VBoxContainer:
	var b := vb(2)
	var r := hb(6)
	var out := num(fmt.call(val), 18)
	var sw: Panel = null
	r.add_child(grow(label(name_, 15, TEXT, "Barlow-Regular", false)))
	if dot.is_valid():
		sw = swatch(dot.call(val), 14)
		r.add_child(sw)
	r.add_child(out)
	b.add_child(r)
	var s := HSlider.new()
	s.min_value = lo; s.max_value = hi; s.step = step
	s.set_value_no_signal(val)
	s.custom_minimum_size.y = 34
	s.focus_mode = Control.FOCUS_NONE
	s.mouse_filter = Control.MOUSE_FILTER_STOP
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var last := [val]
	s.value_changed.connect(func(x: float):
		out.text = fmt.call(x)
		if sw: sw.add_theme_stylebox_override("panel", box(dot.call(x), 7, Color(1, 1, 1, 0.35), 1))
		if absf(x - last[0]) >= (hi - lo) / 24.0:
			last[0] = x
			Sfx.play("ui_tick", 0.25)
		cb.call(x))
	b.add_child(s)
	return b

static func switch(name_: String, on: bool, cb: Callable, note := "") -> HBoxContainer:
	var r := hb(10)
	var t := vb(0)
	t.add_child(label(name_, 16))
	if note != "": t.add_child(sub(note, 13))
	r.add_child(t)
	var b := Button.new()
	b.toggle_mode = true
	b.button_pressed = on
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(56, 32)
	b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	for k in ["normal", "hover", "pressed", "hover_pressed", "focus"]: b.add_theme_stylebox_override(k, StyleBoxEmpty.new())
	b.draw.connect(func():
		var p := b.button_pressed
		b.draw_style_box(box(HOT if p else Color(1, 1, 1, 0.18), 16), Rect2(0, 0, 56, 32))
		b.draw_circle(Vector2(40 if p else 16, 16), 12, Color("#fff6ea"), true, -1, true))
	b.toggled.connect(func(x: bool):
		Sfx.play("ui_toggle", 0.5); Cfg.buzz(8)
		b.queue_redraw()
		cb.call(x))
	r.add_child(b)
	return r

static func bar(x: float, col := HOT, hgt := 7.0) -> Control:
	var c := Control.new()
	c.custom_minimum_size.y = hgt
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.set_meta("x", x)
	c.set_meta("col", col)
	c.draw.connect(func():
		var r := int(hgt / 2)
		c.draw_style_box(box(Color(1, 1, 1, 0.14), r), Rect2(Vector2.ZERO, c.size))
		var w := c.size.x * clampf(c.get_meta("x"), 0, 1)
		if w > 1: c.draw_style_box(box(c.get_meta("col"), r), Rect2(0, 0, maxf(w, hgt), c.size.y)))
	return c

static func set_bar(c: Control, x: float, col = null) -> void:
	c.set_meta("x", x)
	if col != null: c.set_meta("col", col)
	c.queue_redraw()

static func stat(name_: String, v: String, note := "", col := TEXT) -> VBoxContainer:
	var b := vb(-2)
	b.size_flags_stretch_ratio = 1.0
	b.custom_minimum_size.x = 78
	b.add_child(label(name_, 13, MUTED, "Barlow-Regular", false))
	b.add_child(num(v, 23, col))
	if note != "": b.add_child(label(note, 12, MUTED))
	return b

static func fold(p: Node, name_: String, fill: Callable, open := false) -> void:
	var body := vb(6)
	body.visible = open
	var ref: Array = [null]
	var filled := [open]
	var b := button(("–  " if open else "+  ") + name_, func():
		body.visible = not body.visible
		if not filled[0]: filled[0] = true; fill.call(body)
		ref[0].text = ("–  " if body.visible else "+  ") + name_, "ghost", "", 15)
	ref[0] = b
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	p.add_child(b)
	p.add_child(body)
	if open: fill.call(body)

static func clear(n: Node) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.queue_free()

static func fmt(x: float, d := 0) -> String:
	var s := String.num(x, d) if d > 0 else str(roundi(x))
	if d > 0 and not s.contains("."): s += "." + "0".repeat(d)
	return s

static func rng(a: Array, d := 0) -> String:
	var x := fmt(a[0], d)
	var y := fmt(a[1], d)
	return x if x == y else x + "–" + y
