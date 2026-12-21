class_name Sheet
extends Control
## A panel that slides up over everything: settings, pickers, explanations. Tap outside or the cross to close.

var body: VBoxContainer
var foot: VBoxContainer
var panel: PanelContainer
var scroll: ScrollContainer
var on_close := Callable()
var dying := false

static func open(parent: Control, title: String, icon := "", h := 0.82) -> Sheet:
	var s := Sheet.new()
	parent.add_child(s)
	s._build(title, icon, h)
	return s

func _build(title: String, ic: String, h: float) -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.0)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.gui_input.connect(func(e): if e is InputEventMouseButton and e.pressed: close())
	add_child(dim)
	panel = PanelContainer.new()
	var sb := UI.box(UI.BG, 20, UI.LINE, 1, 14)
	sb.content_margin_bottom += UI.safe_bot
	sb.corner_radius_bottom_left = 0; sb.corner_radius_bottom_right = 0
	panel.add_theme_stylebox_override("panel", sb)
	panel.anchor_left = 0; panel.anchor_right = 1; panel.anchor_top = 1.0 - h; panel.anchor_bottom = 1
	for k in 4: panel.set_offset(k, 0.0)
	add_child(panel)
	for k in 4: panel.set_offset(k, 0.0)
	var v := UI.vb(10)
	panel.add_child(v)
	var hd := UI.hb(10)
	if ic != "": hd.add_child(UI.img(ic, 26, UI.HOT))
	hd.add_child(UI.grow(UI.h(title, 26)))
	hd.add_child(UI.icon_btn("close", close, "Close", 44))
	v.add_child(hd)
	scroll = ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(scroll)
	body = UI.vb(11)
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(body)
	foot = UI.vb(8)
	v.add_child(foot)
	Sfx.play("ui_open", 0.6)
	var H := get_viewport_rect().size.y
	panel.position.y = H
	var w := create_tween().set_parallel().set_ignore_time_scale()
	w.tween_property(dim, "color:a", 0.55, 0.2)
	w.tween_property(panel, "position:y", H * (1.0 - h), 0.26).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)

func close() -> void:
	if dying: return
	dying = true
	Sfx.play("ui_close", 0.6)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	if on_close.is_valid(): on_close.call()
	var w := create_tween().set_parallel().set_ignore_time_scale()
	w.tween_property(panel, "position:y", get_viewport_rect().size.y, 0.18).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	w.tween_property(get_child(0), "color:a", 0.0, 0.18)
	w.chain().tween_callback(queue_free)
