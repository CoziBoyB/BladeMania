class_name BilletNode
extends Node3D
## The bar on the anvil before it becomes a blade. Same axes as a blade: x length, y width, z thickness.

const MW := 160
const MH := 40
var mat := ShaderMaterial.new()
var mesh := MeshInstance3D.new()
var size := Vector3(1.7, 0.46, 0.30)
var img: Image
var tex: ImageTexture
var layers := 2.0

func _init() -> void:
	mat.shader = Mats.shader("billet")
	for q in [["heat_lut", Mats.heat_lut()], ["noise_tex", Mats.tex("noise")], ["scale_c", Mats.tex("scale_c")], ["scale_n", Mats.tex("scale_n")], ["rust_c", Mats.tex("rusty_c")], ["ground_n", Mats.tex("ground_n")]]:
		mat.set_shader_parameter(q[0], q[1])
	mesh.material_override = mat
	add_child(mesh)
	img = Image.create(MW, MH, false, Image.FORMAT_RGB8)
	tex = ImageTexture.create_from_image(img)
	mat.set_shader_parameter("mask", tex)
	reshape(size)

func sp(n: String, v) -> void: mat.set_shader_parameter(n, v)

func reshape(s: Vector3) -> void:
	size = s
	sp("size", s)
	var mb := Geo.MB.new()
	# a softly rounded block: a superellipse section swept along x
	var nx := 72
	var na := 56
	var p := PackedVector3Array()
	var t := PackedVector2Array()
	for i in nx + 1:
		var u := float(i) / nx
		var e := minf(u, 1.0 - u) * s.x
		var k := 1.0 - 0.10 * pow(1.0 - clampf(e / 0.05, 0, 1), 2.0)
		for j in na + 1:
			var a := TAU * j / na
			var c := cos(a)
			var sn := sin(a)
			var pw := 0.24
			p.append(Vector3((u - 0.5) * s.x, signf(c) * pow(absf(c), pw) * s.y * 0.5 * k, signf(sn) * pow(absf(sn), pw) * s.z * 0.5 * k))
			t.append(Vector2(u, float(j) / na))
	mb.grid(p, t, nx, na, true, true)
	for sg: float in [-1.0, 1.0]:
		var q := PackedVector3Array()
		var tt := PackedVector2Array()
		for i in 9:
			for j in na + 1:
				var o := p[(0 if sg < 0 else nx) * (na + 1) + j]
				q.append(Vector3(o.x, o.y * i / 8.0, o.z * i / 8.0)); tt.append(Vector2(i / 8.0, float(j) / na))
		mb.grid(q, tt, 8, na, sg < 0, true)
	mesh.mesh = mb.commit(ArrayMesh.new(), null)

func colours(b: Dictionary) -> void:
	var cols := PackedVector3Array()
	var cum := PackedFloat32Array()
	var items: Array = b.sections.filter(func(s): return s.role == "body")[0].items
	var core: Array = b.sections.filter(func(s): return s.role == "core")
	if not core.is_empty(): items = [items[0], core[0].items[0], items[0]]
	var tot := 0.0
	for it in items: tot += it.get("weight", 1.0)
	var run := 0.0
	for it in items.slice(0, 6):
		run += it.get("weight", 1.0) / tot
		var c := Color(Eng.layerColor(it.materialId, {"etchant": "ferric-chloride", "etchDepth": 0.45, "heatColorC": null, "anodizeV": null, "patina": false}))
		cols.append(Vector3(c.r, c.g, c.b)); cum.append(run)
	sp("layer_n", cols.size())
	while cols.size() < 6: cols.append(cols[-1]); cum.append(1.0)
	sp("layer_col", cols); sp("layer_cum", cum)
	set_layers(maxf(items.size(), minf(Eng.totalLayers(b), 48.0)) if core.is_empty() else 3.0)

func set_layers(n: float) -> void:
	layers = n
	sp("layers", minf(n, 64.0))

func fill(ch: int, x: float) -> void:
	for y in MH:
		for i in MW:
			var c := img.get_pixel(i, y)
			c[ch] = x
			img.set_pixel(i, y, c)
	tex.update(img)

## Soft brush on the mask. p is (x, y) in the bar's own space.
func paint(ch: int, p: Vector2, r: float, amt: float, hard := 1.0, stretch := Vector2.ONE) -> void:
	var c := Vector2((p.x / size.x + 0.5) * MW, (p.y / size.y + 0.5) * MH)
	var rx := r / size.x * MW * stretch.x
	var ry := r / size.y * MH * stretch.y
	for y in range(maxi(0, int(c.y - ry)), mini(MH, int(c.y + ry) + 2)):
		for x in range(maxi(0, int(c.x - rx)), mini(MW, int(c.x + rx) + 2)):
			var k := clampf((1.0 - Vector2((x - c.x) / rx, (y - c.y) / ry).length()) * (1.0 + hard), 0, 1)
			if k <= 0.0: continue
			var o := img.get_pixel(x, y)
			o[ch] = maxf(o[ch], amt * k) if amt > 0 else clampf(o[ch] + amt * k, 0, 1)
			img.set_pixel(x, y, o)
	tex.update(img)

func mean(ch: int) -> float:
	var s := 0.0
	for y in range(0, MH, 2):
		for x in range(0, MW, 2): s += img.get_pixel(x, y)[ch]
	return s / (MW * MH / 4.0)

func set_heat(T: float) -> void: sp("temp", T)
