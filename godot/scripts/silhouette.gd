class_name Silhouette
extends Control
## The outline of a blade type, drawn from the same shape the 3D blade uses.

static var _cache := {}
var id := ""
var col := UI.TEXT

static func make(type_id: String, h := 30.0, c := UI.TEXT) -> Silhouette:
	var s := Silhouette.new()
	s.id = type_id
	s.col = c
	s.custom_minimum_size = Vector2(0, h)
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return s

static func outline(type_id: String) -> PackedVector2Array:
	if _cache.has(type_id): return _cache[type_id]
	var sh := BladeGeo.shape({type = Eng.getBladeType(type_id)})
	var p := PackedVector2Array()
	var n := 48
	for i in n + 1:
		var q := sh.at(float(i) / n, 0.0, 0)
		p.append(Vector2(q.x, -q.y))
	for i in n + 1:
		var q := sh.at(1.0 - float(i) / n, 1.0, 0)
		p.append(Vector2(q.x, -q.y))
	_cache[type_id] = p
	return p

func _draw() -> void:
	var p := outline(id)
	var a := p[0]
	var b := p[0]
	for q in p: a = a.min(q); b = b.max(q)
	var k := minf(size.x / maxf(0.01, b.x - a.x), size.y / maxf(0.01, b.y - a.y))
	var o := (size - (b - a) * k) * 0.5
	var out := PackedVector2Array()
	for q in p:
		var x := (q - a) * k + o
		if out.is_empty() or out[-1].distance_to(x) > 0.25: out.append(x)
	if out.size() > 3 and out[0].distance_to(out[-1]) < 0.3: out.remove_at(out.size() - 1)
	if Geometry2D.triangulate_polygon(out).is_empty(): draw_polyline(out, col, 2.0, true)
	else: draw_colored_polygon(out, col)
