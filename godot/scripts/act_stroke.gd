class_name ActStroke
extends Act
## Shared by grinding and sharpening: long sideways strokes while holding an angle.
## The finger's height sets the angle; the green band is where the angle is right.

var band := 0.075 # half height of the good zone, share of the screen
var target_deg := 15.0
var on := false
var pts: Array = [] # Vector2
var t0 := 0.0
var u := 0.5
var err := 0.0 # -1 too steep … 1 too flat, live
var yc := 0.5 # centre line on screen, share of height

func begin_strokes() -> void:
	band = 0.045 * tol
	guide.paint = _paint_band

func line_y() -> float:
	return root.size.y * (st.free.position.y + st.free.size.y * 0.72)

func down(p: Vector2) -> void:
	on = true
	pts = [p]
	t0 = t
	_live(p)

func drag(p: Vector2, _r: Vector2) -> void:
	if not on: return
	pts.append(p)
	_live(p)

func _live(p: Vector2) -> void:
	err = clampf((p.y - line_y()) / (root.size.y * 0.16), -1, 1)
	u = clampf(inverse_lerp(root.size.x * 0.12, root.size.x * 0.88, p.x), 0, 1)

func up(_p: Vector2) -> void:
	on = false
	var a := pts
	pts = []
	if a.size() < 3: return
	var span := absf(a[-1].x - a[0].x)
	if span < root.size.x * 0.5:
		if D.guides: say("Use the whole width", UI.COLD)
		return
	var y := line_y()
	var h := root.size.y * band
	var inside := 0.0
	var e := 0.0
	for p in a:
		inside += 1.0 if absf(p.y - y) <= h else 0.0
		e += (p.y - y) / (root.size.y * 0.16)
	stroke({"q": inside / a.size(), "err": clampf(e / a.size(), -1, 1), "speed": clampf(span / root.size.x / maxf(0.08, t - t0) / 3.0, 0, 1)})

func stroke(_s: Dictionary) -> void: pass

func _paint_band(c: Control) -> void:
	var y := line_y()
	var h := root.size.y * band
	var w := root.size.x
	if D.guides:
		c.draw_rect(Rect2(0, y - h, w, h * 2), Color(UI.GOOD, 0.13))
		for sg: float in [-1.0, 1.0]: c.draw_dashed_line(Vector2(0, y + sg * h), Vector2(w, y + sg * h), UI.GOOD, 2, 9)
	else: c.draw_dashed_line(Vector2(0, y), Vector2(18, y), Color(1, 1, 1, 0.5), 2, 9)
	var fo := UI.font("BarlowCondensed-Bold")
	if D.readouts:
		var now := target_deg * (1.0 - 0.5 * err) if on else target_deg
		c.draw_string(fo, Vector2(12, y - h - 8), "%.0f° a side" % now, 0, -1, 19, UI.GOOD if absf(err) * 0.16 <= band or not on else UI.BAD)
	for i in range(1, pts.size()):
		c.draw_line(pts[i - 1], pts[i], UI.GOOD if absf(pts[i].y - y) <= h else UI.BAD, 5.0, true)
