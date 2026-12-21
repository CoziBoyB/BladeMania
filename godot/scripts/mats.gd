class_name Mats
extends RefCounted
## Shared materials and textures, loaded once.

static var _tex := {}
static var _mat := {}

static func tex(n: String) -> Texture2D:
	if not _tex.has(n):
		for e in [".jpg", ".png"]:
			if ResourceLoader.exists("res://assets/tex/" + n + e):
				_tex[n] = load("res://assets/tex/" + n + e)
				break
	return _tex.get(n)

## A scanned PBR set. opt: uv, tint, tri (triplanar scale), rough, nrm, metal
static func pbr(n: String, opt := {}) -> StandardMaterial3D:
	var key := n + var_to_str(opt)
	if _mat.has(key): return _mat[key]
	var m := StandardMaterial3D.new()
	m.albedo_texture = tex(n + "_c")
	m.albedo_color = opt.get("tint", Color.WHITE)
	if tex(n + "_n"):
		m.normal_enabled = true
		m.normal_texture = tex(n + "_n")
		m.normal_scale = opt.get("nrm", 1.0)
	if tex(n + "_o"):
		m.ao_enabled = true
		m.ao_texture = tex(n + "_o")
		m.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
		m.roughness_texture = tex(n + "_o")
		m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN
		if opt.get("metal", 0.0) > 0.0:
			m.metallic_texture = tex(n + "_o")
			m.metallic_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_BLUE
	m.metallic = opt.get("metal", 0.0)
	m.roughness = opt.get("rough", 1.0)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if opt.has("tri"):
		m.uv1_triplanar = true
		m.uv1_scale = Vector3.ONE * opt.tri
	else:
		var u = opt.get("uv", 1.0)
		m.uv1_scale = u if u is Vector3 else Vector3(u, u, 1)
	if opt.get("coat", 0.0) > 0.0:
		m.clearcoat_enabled = true
		m.clearcoat = opt.coat
		m.clearcoat_roughness = 0.18
	if opt.has("sheen"):
		m.rim_enabled = true
		m.rim = opt.sheen
		m.rim_tint = 0.8
	_mat[key] = m
	return m

static func flat(c: Color, rough := 0.5, metal := 0.0, opt := {}) -> StandardMaterial3D:
	var key := "flat" + c.to_html() + str(rough, metal) + var_to_str(opt)
	if _mat.has(key): return _mat[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	if opt.has("brushed"):
		m.normal_enabled = true
		m.normal_texture = tex("ground_n")
		m.normal_scale = opt.brushed
		m.uv1_triplanar = true
		m.uv1_scale = Vector3.ONE * 1.4
	if opt.has("alpha"):
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color.a = opt.alpha
	if opt.has("emit"):
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = opt.emit
	if opt.get("both", false): m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if opt.has("coat"):
		m.clearcoat_enabled = true
		m.clearcoat = opt.coat
	_mat[key] = m
	return m

static func shader(n: String) -> Shader:
	var k := "sh_" + n
	if not _mat.has(k): _mat[k] = load("res://shaders/" + n + ".gdshader")
	return _mat[k]

## Metals for guards, pommels, pins and so on.
static func metal(n: String) -> Material:
	match n:
		"steel": return flat(Color(0.72, 0.74, 0.77), 0.24, 1.0, {brushed = 0.25})
		"brass": return flat(Color(0.83, 0.62, 0.27), 0.22, 1.0, {brushed = 0.2})
		"bronze": return flat(Color(0.62, 0.41, 0.20), 0.34, 1.0, {brushed = 0.35})
		"gold": return flat(Color(1.0, 0.76, 0.34), 0.18, 1.0, {brushed = 0.15})
		"silver": return flat(Color(0.93, 0.92, 0.90), 0.16, 1.0, {brushed = 0.12})
		"copper": return flat(Color(0.85, 0.46, 0.30), 0.25, 1.0, {brushed = 0.2})
		"blackened": return flat(Color(0.075, 0.08, 0.095), 0.36, 0.9, {brushed = 0.4})
		"iron": return pbr("iron", {tri = 1.6, metal = 1.0, tint = Color(1.5, 1.5, 1.55), rough = 0.75})
	return flat(Color(0.6, 0.6, 0.62), 0.4, 1.0)

const HANDLES := {
	"walnut": {name = "Walnut", kind = "wood", tint = "#6b452b", blurb = "Classic, warm, stable", tex = "walnut"},
	"oak": {name = "Oak", kind = "wood", tint = "#a5774a", blurb = "Tough, cheap, grippy", tex = "oak"},
	"maple": {name = "Maple", kind = "wood", tint = "#dcc39a", blurb = "Pale and hard, takes a shine", tex = "maple"},
	"rosewood": {name = "Rosewood", kind = "wood", tint = "#6e2e1c", blurb = "Oily, water-resistant", tex = "rosewood"},
	"ebony": {name = "Ebony", kind = "wood", tint = "#211a17", blurb = "Dense, glossy, heavy", tex = "ebony"},
	"cherry": {name = "Cherry", kind = "wood", tint = "#8f4a2b", blurb = "Smooth, deepens with age", tex = "cherry"},
	"olive": {name = "Olive wood", kind = "wood", tint = "#b08a4e", blurb = "Wild grain, naturally oily", tex = "olive"},
	"teak": {name = "Teak", kind = "wood", tint = "#a87449", blurb = "Boat-proof", tex = "teak"},
	"stag": {name = "Stag antler", kind = "natural", tint = "#c9b48a", blurb = "Rough ridges, old-school hunter", tex = "stag"},
	"micarta": {name = "Canvas Micarta", kind = "synthetic", tint = "#6b6447", blurb = "Grippy when wet, near indestructible", tex = "micarta"},
	"g10": {name = "G10", kind = "synthetic", tint = "#17352c", blurb = "Fibreglass: light, rot-proof", tex = "g10"},
	"leather": {name = "Stacked leather", kind = "wrap", tint = "#5a3a22", blurb = "Discs on the tang, warm in hand", tex = "leather"},
	"red-leather": {name = "Red leather wrap", kind = "wrap", tint = "#7a1f1a", blurb = "Knightly, over a cord riser", tex = "leather_red"},
	"cord": {name = "Paracord wrap", kind = "wrap", tint = "#1c2233", blurb = "Cheap, grippy, field-replaceable", tex = "cord"},
	"tsuka": {name = "Tsuka-ito", kind = "wrap", tint = "#20264a", blurb = "Silk diamonds over ray skin", tex = "silk"},
	"gold-wire": {name = "Gold wire", kind = "wrap", tint = "#d8a63a", blurb = "Twisted wire, for show", tex = ""},
	"silk-cord": {name = "Silk cord", kind = "wrap", tint = "#4a3226", blurb = "Tight-wound, ancient Chinese style", tex = "silk"},
	"gold": {name = "Granulated gold", kind = "metal", tint = "#e0ad45", blurb = "Fit for a pharaoh", tex = ""},
}

## Handle material. part: "body", "liner"
static func handle(id: String) -> Material:
	var h: Dictionary = HANDLES.get(id, HANDLES.walnut)
	match h.kind:
		"wood": return pbr(h.tex, {uv = 1.1, coat = 0.55 if id in ["ebony", "rosewood", "cherry", "olive"] else 0.3, rough = 0.7})
		"natural": return pbr("stag", {uv = Vector3(0.9, 1.6, 1), nrm = 1.6, coat = 0.2})
		"synthetic": return pbr(h.tex, {uv = 1.7, rough = 0.85, nrm = 0.8})
	match id:
		"leather": return pbr("leather", {uv = 1.5, tint = Color(1.25, 1.1, 1.0), coat = 0.2, rough = 0.8})
		"red-leather": return pbr("leather_red", {uv = 2.2, tint = Color(0.62, 0.10, 0.07), coat = 0.15})
		"cord": return pbr("cord", {uv = 5.0, sheen = 0.3})
		"silk-cord": return pbr("silk", {uv = 3.0, tint = Color(0.42, 0.24, 0.16), sheen = 0.4})
		"tsuka": return pbr("silk", {uv = 2.4, tint = Color(0.16, 0.19, 0.40), sheen = 0.4})
		"gold-wire", "gold": return metal("gold")
	return pbr("walnut", {uv = 1.1, coat = 0.3})

static func rayskin() -> Material: return pbr("rayskin", {uv = 1.5, coat = 0.3, nrm = 1.4})

## Colour of glowing steel, 0–1500 °C, from the engine's black-body model.
static func heat_lut() -> Texture2D:
	if not _tex.has("_heat"):
		var img := Image.create(256, 1, false, Image.FORMAT_RGBAH)
		for i in 256:
			var g: Dictionary = Eng.incandescence(1500.0 * i / 255.0)
			var k := pow(maxf(0.0, g.luminance), 0.3)
			img.set_pixel(i, 0, Color(g.rgb[0], g.rgb[1], g.rgb[2], k))
		_tex["_heat"] = ImageTexture.create_from_image(img)
	return _tex["_heat"]

static func glow(t: float) -> Color:
	var g: Dictionary = Eng.incandescence(t)
	return Color(g.rgb[0], g.rgb[1], g.rgb[2]).linear_to_srgb()
