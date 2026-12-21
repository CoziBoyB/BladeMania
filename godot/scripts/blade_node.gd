class_name BladeNode
extends Node3D
## A finished or half-forged blade: steel, tang and hilt, driven by an engine Blade.

const PATTERN_ID := {mono = 0, random = 1, ladder = 2, raindrop = 3, explosion = 4, twist = 5, turkish = 6, chevron = 7, ws = 8, feather = 9, basketweave = 10, mosaic = 11, accordion = 12, mokume = 13, canister = 14, wootz = 1}

var blade = null # engine Blade
var type: Dictionary
var shape: BladeGeo.Shape
var mat: ShaderMaterial
var steel: MeshInstance3D
var tip_piece: MeshInstance3D
var hilt: Node3D
var markers: Node3D
var view := {}
var length := 1.0 # scene units, tip x
var _marks: ImageTexture

func _init() -> void:
	mat = ShaderMaterial.new()
	mat.shader = Mats.shader("blade")
	mat.set_shader_parameter("heat_lut", Mats.heat_lut())
	mat.set_shader_parameter("noise_tex", Mats.tex("noise"))
	mat.set_shader_parameter("ground_n", Mats.tex("ground_n"))
	mat.set_shader_parameter("etch_n", Mats.tex("etch_n"))
	mat.set_shader_parameter("scale_c", Mats.tex("scale_c"))
	mat.set_shader_parameter("scale_n", Mats.tex("scale_n"))
	mat.set_shader_parameter("rust_c", Mats.tex("rusty_c"))
	steel = MeshInstance3D.new()
	add_child(steel)
	markers = Node3D.new()
	add_child(markers)

func sp(n: String, v) -> void: mat.set_shader_parameter(n, v)

## v: blade, type_id, handle, hilt (style id), hilt_metal, bare, morph, chips, broken (u or -1), set_deg, bright, forging
func show_blade(v: Dictionary) -> void:
	view = v
	blade = v.get("blade")
	type = Eng.getBladeType(v.type_id)
	var g: Dictionary = blade.geometry if blade else {}
	var sg: Dictionary = Eng.surfaceSigns(blade) if blade else {warpMm = 0.0, bevelSkew = 0.0, patternDrift = 0.0, marks = []}
	var inp := {type = type, chips = v.get("chips", []), warp = sg.warpMm, skew = sg.bevelSkew}
	var formed: bool = blade != null and (blade.completed.has("shape") or blade.completed.has("forge-shape") or v.get("formed", false))
	if formed:
		inp.merge({lengthMm = g.lengthMm, widthMm = g.widthMm, spineMm = g.spineMm, edgeAngle = g.edgeAngle, grind = g.grind})
		inp.behindEdgeMm = g.behindEdgeMm
	shape = BladeGeo.shape(inp)
	var brk: float = v.get("broken", -1.0)
	steel.mesh = BladeGeo.mesh(shape, mat, v.get("morph", false), Vector2(0, brk) if brk > 0.0 else Vector2(0, 1), 1 if brk > 0.0 else 0)
	if tip_piece: tip_piece.queue_free(); tip_piece = null
	if brk > 0.0:
		tip_piece = Geo.node(BladeGeo.mesh(shape, mat, false, Vector2(brk, 1), 2))
		add_child(tip_piece)
	length = (shape.L if not shape.is_axe else shape.axe.E) * 0.01
	_paint(sg, v)
	if hilt: hilt.queue_free(); hilt = null
	hilt = Hilts.build(shape, type, v.get("handle", "walnut"), v.get("hilt", ""), v.get("hilt_metal", ""), v.get("bare", false))
	add_child(hilt)
	if v.get("morph", false): hilt.visible = false

func _paint(sg: Dictionary, v: Dictionary) -> void:
	var cols := PackedVector3Array()
	var ro := PackedFloat32Array()
	var cum := PackedFloat32Array()
	var vis := 1.0
	var pat := 0
	sp("size_mm", Vector2(shape.L if not shape.is_axe else shape.axe.E, shape.W if not shape.is_axe else shape.axe.D))
	sp("len_u", length if length > 0 else 1.0)
	sp("dbl", shape.p.dbl)
	sp("core_on", 0)
	if blade:
		var b: Dictionary = blade
		var body: Dictionary = b.sections.filter(func(s): return s.role == "body")[0]
		var core: Array = b.sections.filter(func(s): return s.role == "core")
		var etched: float = b.finish.etchDepth if b.finish.etchant != "none" else 0.0
		var tot := 0.0
		for it in body.items: tot += it.weight
		var run := 0.0
		for it in body.items.slice(0, 6):
			run += it.weight / tot
			var c := Color(Eng.layerColor(it.materialId, b.finish))
			if v.get("raw", false) or not b.completed.has("finish"): c = c.lerp(Color(0.66, 0.67, 0.69), 0.35)
			cols.append(Vector3(c.r, c.g, c.b)); cum.append(run)
			ro.append(_tone(it.materialId, etched))
		pat = PATTERN_ID.get(b.pattern.kind, 0)
		vis = 1.0 if pat == 0 and b.construction != "pattern-welded" else maxf(1.0, minf(Eng.totalLayers(b), 48.0))
		sp("freq", b.pattern.frequency if b.pattern.get("frequency") else 6.0)
		sp("amp", b.pattern.amplitude if b.pattern.get("amplitude") else 0.5)
		sp("seed", fposmod(float(b.pattern.seed if b.pattern.get("seed") else 1.0), 97.0))
		sp("drift", sg.patternDrift)
		sp("etch", etched)
		sp("wootz", b.construction == "wootz" and b.wootzCycles >= 4)
		sp("clay", bool(b.ht.clay) and b.ht.quench != null)
		if not core.is_empty() and not (b.construction == "san-mai" and shape.p.dbl):
			var c := Color(Eng.layerColor(core[0].items[0].materialId, b.finish))
			sp("core_on", 2 if b.construction == "warikomi" else 1)
			sp("core_col", c)
			sp("core_rough", _tone(core[0].items[0].materialId, etched))
		var grit: float = b.sharpenedGrit if b.get("sharpenedGrit") else 400.0
		var done_grind: bool = b.completed.has("final-grind") or b.completed.has("finalGrind") or v.get("finished", false)
		sp("polish", clampf((log(grit) / log(2.0) - 6.5) / 6.5, 0.05, 1.0) if v.get("finished", done_grind) else 0.12)
		sp("bevel_grit", clampf((log(grit) / log(2.0) - 6.5) / 5.0, 0.1, 1.0) if b.completed.has("sharpen") or v.get("finished", false) else 0.1)
		if b.finish.get("kurouchi"): v = v.merged({bright = Vector2(0.45, 0.45)}, false)
		if b.finish.get("heatColorC"):
			sp("oxide", Color(Eng.heatColor(b.finish.heatColorC, false))); sp("oxide_amt", 0.75)
		else: sp("oxide_amt", 0.0)
	else:
		cols.append(Vector3(0.7, 0.71, 0.73)); cum.append(1.0); ro.append(0.2)
		sp("etch", 0.0); sp("polish", 0.6)
	while cols.size() < 6: cols.append(cols[-1]); ro.append(ro[-1]); cum.append(1.0)
	sp("layer_col", cols); sp("layer_rough", ro); sp("layer_cum", cum)
	sp("layer_n", 1 if vis < 2.0 and pat == 0 else mini(6, blade.sections.filter(func(s): return s.role == "body")[0].items.size()) if blade else 1)
	sp("layers_vis", vis); sp("pattern", pat)
	var br = v.get("bright", Vector2(1, 1))
	sp("bright", br)
	sp("bevel_bright", 1.0 if minf(br.x, br.y) > 0.6 or v.get("finished", false) else 0.0)
	sp("bend_deg", v.get("set_deg", 0.0))
	sp("bend_at", 0.3)
	sp("morph_on", 1.0 if v.get("morph", false) else 0.0)
	sp("rust", v.get("rust", 0.0))
	sp("blood", 0.0)
	sp("wet", 0.0)
	set_heat(20, 20)
	_draw_marks(sg)

func _tone(id: String, etched: float) -> float:
	var m: Dictionary = Eng.getMaterial(id)
	var t: float = Eng.etchTone(m) if m.base == "Fe" else 0.8
	return 0.16 + etched * (1.0 - t) * 0.45

func set_heat(spine: float, edge: float, center := 0.5, width := 3.0) -> void:
	sp("t_spine", spine); sp("t_edge", edge); sp("heat_c", center); sp("heat_w", width)

func set_morph(p: PackedFloat32Array) -> void: sp("morph", p)

## Point on the front face, in this node's space.
func at(u: float, v: float, side := 0) -> Vector3: return shape.at(u, v, side)

# ---------------------------------------------------------------- flaw marks

func _draw_marks(sg: Dictionary) -> void:
	const W := 1024
	const H := 256
	var img := Image.create(W, H, false, Image.FORMAT_RGBA8)
	var L: float = shape.L if not shape.is_axe else shape.axe.E
	var B: float = shape.W if not shape.is_axe else shape.axe.D
	var px := Vector2(W / maxf(20.0, L), H / maxf(5.0, B))
	var r := JS.Rng.new((blade.id if blade else "x") + ":signs")
	for m in sg.marks:
		var a: float = 0.35 + 0.65 * m.strength
		var c := Vector2(m.u * (W - 1), m.v * (H - 1))
		var len_mm: float = m.len * L
		var d := Vector2(cos(m.angle), sin(m.angle))
		match m.kind:
			"hairline":
				var n := maxi(5, roundi(len_mm * 1.5))
				var p := c
				var turn := 0.0
				var mid := c
				for i in n:
					turn = r.rrange(-0.6, 0.6)
					var q := p + d.rotated(turn) * px * (len_mm / n)
					_line(img, p, q, 1.0, 0, a)
					if i == n / 2: mid = q
					p = q
				for i in n / 3:
					var q := mid + (d.rotated(0.8) * px * (len_mm / n)) + Vector2(r.rrange(-1, 1), r.rrange(-1, 1))
					_line(img, mid, q, 0.6, 0, a * 0.8)
					mid = q
			"seam":
				var n := maxi(8, roundi(len_mm))
				var p := c - d * px * len_mm * 0.5
				for i in n:
					var q := c + d * px * len_mm * (float(i + 1) / n - 0.5) + Vector2(0, sin(i * 0.9 + c.x) * 1.4)
					if not r.rchance(0.12): _line(img, p, q, 1.1, 0, a)
					p = q
			"specks":
				var rx := len_mm * px.x * 0.5
				for i in roundi(14 + 150 * m.strength * m.len):
					var t := r.rnext() * TAU
					var k := sqrt(r.rnext())
					_dot(img, c + Vector2(cos(t) * rx * k, sin(t) * minf(H * 0.35, rx * 0.4) * k), r.rrange(0.6, 1.7), 1, a)
			"pits":
				for i in roundi(30 + 220 * m.strength * m.len):
					_dot(img, c + Vector2(r.rrange(-1, 1) * len_mm * px.x * 0.5, r.rrange(-1, 1) * H * 0.22), r.rrange(1.0, 3.0), 1, a)
			"tint":
				var rx := len_mm * px.x * 0.75
				var ry := H * 0.34
				for y in range(maxi(0, int(H - ry)), H):
					for x in range(maxi(0, int(c.x - rx)), mini(W, int(c.x + rx))):
						var k := 1.0 - Vector2((x - c.x) / rx, (H - y) / ry).length()
						if k > 0.0:
							var o := img.get_pixel(x, y)
							o.b = maxf(o.b, minf(1.0, k * 1.5) * a)
							img.set_pixel(x, y, o)
	img.generate_mipmaps()
	_marks = ImageTexture.create_from_image(img)
	sp("marks", _marks)

func _dot(img: Image, p: Vector2, r: float, ch: int, a: float) -> void:
	for y in range(maxi(0, int(p.y - r - 1)), mini(img.get_height(), int(p.y + r + 2))):
		for x in range(maxi(0, int(p.x - r - 1)), mini(img.get_width(), int(p.x + r + 2))):
			var k := clampf(r + 0.5 - Vector2(x, y).distance_to(p), 0, 1) * a
			if k > 0.0:
				var o := img.get_pixel(x, y)
				o[ch] = maxf(o[ch], k)
				img.set_pixel(x, y, o)

func _line(img: Image, a: Vector2, b: Vector2, r: float, ch: int, k: float) -> void:
	var n := maxi(1, int(a.distance_to(b)))
	for i in n + 1: _dot(img, a.lerp(b, float(i) / n), r, ch, k)

# ---------------------------------------------------------------- rings round found flaws

func clear_markers() -> void:
	for c in markers.get_children(): c.queue_free()

## list: [{u, v, color}]
func show_markers(list: Array) -> void:
	clear_markers()
	for q in list:
		for side in 2:
			var t := TorusMesh.new()
			var r := clampf(shape.W * 0.0024, 0.045, 0.14)
			t.outer_radius = r
			t.inner_radius = r * 0.86
			t.rings = 40
			t.ring_segments = 8
			var c := Color(q.color)
			var m := Geo.node(t, Mats.flat(c, 0.5, 0.0, {emit = 2.4}), at(q.u, q.v, side) + Vector3(0, 0, 0.012 if side == 0 else -0.012), Vector3(PI / 2, 0, 0))
			markers.add_child(m)
			var tw := m.create_tween().set_loops()
			tw.tween_property(m, "scale", Vector3.ONE * 1.25, 0.6).set_trans(Tween.TRANS_SINE)
			tw.tween_property(m, "scale", Vector3.ONE, 0.6).set_trans(Tween.TRANS_SINE)
