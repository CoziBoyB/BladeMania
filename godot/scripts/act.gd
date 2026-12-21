class_name Act
extends Node
## One hands-on forging step. Subclasses build a scene, take touches, and end by writing the numbers they
## produced into the step's settings. What those numbers do to the steel is the physics engine's business:
## nothing on this screen says whether the blade came out well.

signal finished(summary: String) # "" when the player backed out

var st: Stage
var f: Forge
var id := ""
var v: Dictionary
var D: Dictionary # difficulty
var tol := 1.0
var root: Control
var coach_l: RichTextLabel
var thermo: Thermo
var prog: Control
var prog_l: Label
var work: VBoxContainer
var pads: HBoxContainer
var done_b: Button
var pop: Label
var over := false
var guide: Overlay
var t := 0.0
var tools: Node3D # everything this step put in the scene

## A strip of heat colours with the target zone and a needle.
class Thermo extends Control:
	var lo := 300.0
	var hi := 1450.0
	var bands: Array = [] # {lo, hi, label, col}
	var T := 20.0
	var numbers := true
	var temper := false
	var unit := "°C"
	var _strip := PackedColorArray()
	var _key := []
	func _init() -> void:
		custom_minimum_size = Vector2(0, 54)
		mouse_filter = MOUSE_FILTER_IGNORE
	func set_t(x: float) -> void:
		if absf(x - T) < 0.4: return
		T = x
		queue_redraw()
	func _x(q: float) -> float: return clampf((q - lo) / (hi - lo), 0, 1) * size.x
	func _draw() -> void:
		var y := 22.0
		var h := 14.0
		var n := 60
		if _key != [lo, hi, temper]:
			_key = [lo, hi, temper]
			_strip.clear()
			for i in n:
				var q := lerpf(lo, hi, (i + 0.5) / n)
				_strip.append(Color(Eng.heatColor(q, false)) if temper else Color(0.16, 0.13, 0.12).lerp(Color(Eng.incandescence(q).hex), smoothstep(480.0, 640.0, q)))
		for i in n:
			draw_rect(Rect2(size.x * i / n, y, size.x / n + 1, h), _strip[i])
		for b in bands:
			var r := Rect2(_x(b.lo), y - 4, maxf(6.0, _x(b.hi) - _x(b.lo)), h + 8)
			draw_rect(r, Color(b.get("col", Color.WHITE), 0.18))
			draw_rect(r, b.get("col", Color.WHITE), false, 2.0)
			var fo := UI.font("Barlow-SemiBold")
			var w := fo.get_string_size(b.label, 0, -1, 13).x
			draw_string(fo, Vector2(clampf(r.get_center().x - w * 0.5, 0, size.x - w), 14), b.label, 0, -1, 13, b.get("col", Color.WHITE))
		var x := _x(T)
		draw_line(Vector2(x, y - 6), Vector2(x, y + h + 6), Color.BLACK, 6.0)
		draw_line(Vector2(x, y - 6), Vector2(x, y + h + 6), Color.WHITE, 3.0)
		if numbers:
			var s := "%d %s" % [roundi(T), unit]
			var fo := UI.font("BarlowCondensed-Bold")
			var w := fo.get_string_size(s, 0, -1, 20).x
			draw_string(fo, Vector2(clampf(x - w * 0.5, 0, size.x - w), y + h + 22), s, 0, -1, 20, UI.TEXT)

## Free drawing over the 3D view: guide bands, angle gauges, the finger's trail.
class Overlay extends Control:
	var paint := Callable()
	func _init() -> void:
		mouse_filter = MOUSE_FILTER_IGNORE
		set_anchors_preset(PRESET_FULL_RECT)
	func _process(_dt: float) -> void: queue_redraw()
	func _draw() -> void:
		if paint.is_valid(): paint.call(self)

func setup(stage: Stage, forge: Forge, step: String, parent: Control) -> void:
	st = stage; f = forge; id = step
	v = f.v(id)
	D = Cfg.diff()
	tol = D.tolerance
	tools = Node3D.new()
	st.add_child(tools)
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(root)
	guide = Overlay.new()
	root.add_child(guide)
	guide.set_anchors_preset(Control.PRESET_FULL_RECT)
	var top := UI.vb(6)
	var tp := PanelContainer.new()
	tp.add_theme_stylebox_override("panel", UI.box(Color(0.082, 0.07, 0.06, 0.86), 0, Color.TRANSPARENT, 1, 12))
	tp.set_anchors_preset(Control.PRESET_TOP_WIDE)
	root.add_child(tp)
	tp.add_child(top)
	var row := UI.hb(10)
	var info: Dictionary = f.steps[id]
	UI.add(row, [UI.img(info.icon, 26, UI.HOT), UI.grow(UI.h(info.title, 25)), UI.icon_btn("close", func(): cancel(), "Leave this step", 42)])
	top.add_child(row)
	coach_l = UI.rich("", 16)
	top.add_child(coach_l)
	thermo = Thermo.new()
	thermo.numbers = D.readouts
	thermo.visible = false
	top.add_child(thermo)
	var bp := PanelContainer.new()
	bp.add_theme_stylebox_override("panel", UI.box(Color(0.082, 0.07, 0.06, 0.86), 0, Color.TRANSPARENT, 1, 12))
	bp.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bp.grow_vertical = Control.GROW_DIRECTION_BEGIN
	root.add_child(bp)
	var bot := UI.vb(9)
	bp.add_child(bot)
	var pr := UI.hb(10)
	prog = UI.bar(0.0, UI.HOT, 9)
	prog_l = UI.label("", 14, UI.MUTED, "Barlow-SemiBold", false)
	UI.add(pr, [UI.grow(prog), prog_l])
	bot.add_child(pr)
	work = UI.vb(8)
	bot.add_child(work)
	pads = UI.hb(10)
	bot.add_child(pads)
	done_b = UI.button("Done", func(): _done(), "hot", "ok", 19)
	done_b.disabled = true
	bot.add_child(done_b)
	pop = UI.h("", 27)
	pop.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pop.set_anchors_preset(Control.PRESET_TOP_WIDE)
	pop.add_theme_constant_override("outline_size", 9)
	pop.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	pop.modulate.a = 0
	root.add_child(pop)
	st.release_all()
	st.orbit = false
	st.act_input = _touch
	st.free = Rect2(0, 0.2, 1, 0.55)
	start()

func start() -> void: pass
func tick(_dt: float) -> void: pass
func down(_p: Vector2) -> void: pass
func drag(_p: Vector2, _rel: Vector2) -> void: pass
func up(_p: Vector2) -> void: pass
## Writes v and returns a line about what the player did. "" means there is nothing to record yet.
func result() -> String: return ""

func _process(dt: float) -> void:
	if over: return
	dt = minf(dt, 0.05)
	t += dt
	tick(dt)
	# keep the clear area in step with the panels' real height
	var vs := root.size
	if vs.y > 0:
		var top: float = root.get_child(1).size.y / vs.y
		var bot: float = root.get_child(2).size.y / vs.y
		st.free = Rect2(0, top, 1, maxf(0.2, 1.0 - top - bot))
		pop.position.y = top * vs.y + 14

func _touch(e: InputEvent) -> void:
	if over or e.index != 0: return
	if e is InputEventScreenDrag: drag(e.position, e.relative)
	elif e.pressed: down(e.position)
	else: up(e.position)

func coach(s: String) -> void:
	if coach_l.text != s: coach_l.text = s
func progress(x: float, s := "") -> void:
	UI.set_bar(prog, clampf(x, 0, 1), UI.GOOD if x >= 1.0 else UI.HOT)
	prog_l.text = s
func ready_done(on := true, s := "") -> void:
	if on and done_b.disabled: Sfx.play("ui_ok", 0.5)
	done_b.disabled = not on
	if s != "": done_b.text = s
func say(s: String, col := UI.TEXT) -> void:
	pop.text = s
	pop.add_theme_color_override("font_color", col)
	pop.modulate.a = 1.0
	var tw := create_tween()
	tw.tween_interval(0.55)
	tw.tween_property(pop, "modulate:a", 0.0, 0.5)

func bands(list: Array) -> void:
	thermo.visible = D.readouts or D.guides
	thermo.bands = list if D.guides else []

func q(miss: float) -> float: return Eng.stepQuality(miss, D.id)

## A big button that reports press and release.
func pad(txt: String, note: String, ic: String, col: Color, on: Callable, off := Callable()) -> Button:
	var b := Button.new()
	b.custom_minimum_size = Vector2(0, 74)
	b.focus_mode = Control.FOCUS_NONE
	for s in [["normal", 0.22], ["hover", 0.22], ["pressed", 0.55], ["disabled", 0.08]]:
		b.add_theme_stylebox_override(s[0], UI.box(Color(col, s[1]), 16, col if s[0] != "disabled" else Color(col, 0.3), 2))
	var h := UI.hb(10)
	h.set_anchors_preset(Control.PRESET_FULL_RECT)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	var c := UI.vb(0)
	c.alignment = BoxContainer.ALIGNMENT_CENTER
	UI.add(c, [UI.label(txt, 22, UI.TEXT, "BarlowCondensed-Bold", false), UI.label(note, 13, UI.MUTED, "Barlow-Regular", false)])
	UI.add(h, [UI.img(ic, 32, col), c])
	c.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	h.get_child(0).size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	UI._ignore(h)
	b.add_child(h)
	b.button_down.connect(func(): on.call())
	if off.is_valid(): b.button_up.connect(func(): off.call())
	pads.add_child(UI.grow(b))
	return b

func cancel() -> void:
	Sfx.play("ui_back")
	_end("")

func _done() -> void:
	var s := result()
	if s == "": return
	Sfx.play("ui_ok")
	_end(s)

func _end(s: String) -> void:
	if over: return
	over = true
	Sfx.stop_loops(["music"])
	st.act_input = Callable()
	st.orbit = true
	st.release_all()
	tools.queue_free()
	root.queue_free()
	finished.emit(s)
	queue_free()

func r5(x: float) -> float: return roundf(x / 5.0) * 5.0
func r2(x: float) -> float: return roundf(x * 20.0) / 20.0
func avg(a: Array) -> float: return (a.reduce(func(p, x): return p + x, 0.0) / a.size()) if not a.is_empty() else 0.0
