extends Node
## Autoload "Cfg": player settings, saved to disk, with quality presets that set the display options in one go.

signal changed(key: String)

const PATH := "user://settings.json"
const DEFAULTS := {
	preset = "auto", scale = 1.0, aa = "fxaa", shadows = "soft", glow = true, dof = true, fps = 60.0, particles = 1.0,
	backdrop = "workshop", blur = 0.45, bright = 1.0, contrast = 1.0, saturation = 1.0, fov = 38.0,
	ui_scale = 1.0, high_contrast = false, blood = "red", action_cam = true, slowmo = true, shake = 1.0,
	master = 0.9, sfx = 1.0, ambience = 0.7, music = 0.45,
	difficulty = "journeyman", haptics = true, invert = false,
}
const PRESETS := {
	battery = {scale = 0.6, aa = "off", shadows = "off", glow = false, dof = false, fps = 30.0, particles = 0.4},
	balanced = {scale = 0.8, aa = "fxaa", shadows = "hard", glow = true, dof = false, fps = 60.0, particles = 0.7},
	high = {scale = 1.0, aa = "msaa2", shadows = "soft", glow = true, dof = true, fps = 60.0, particles = 1.0},
	ultra = {scale = 1.0, aa = "msaa4", shadows = "soft", glow = true, dof = true, fps = 120.0, particles = 1.5},
}
const BLOOD := {red = Color(0.50, 0.010, 0.014), blue = Color(0.02, 0.12, 0.62), green = Color(0.10, 0.45, 0.05), off = Color(0, 0, 0, 0)}

var v := {}

func _init() -> void:
	v = DEFAULTS.duplicate()
	if FileAccess.file_exists(PATH):
		var d = JSON.parse_string(FileAccess.get_file_as_string(PATH))
		if d is Dictionary:
			for k in d:
				if v.has(k) and typeof(d[k]) == typeof(v[k]): v[k] = d[k]

func _ready() -> void:
	if v.preset == "auto":
		# First launch: a sensible start from what the phone has.
		var p := "balanced"
		if OS.get_processor_count() >= 8 and OS.get_memory_info().get("physical", 0) > 7_000_000_000: p = "high"
		elif OS.get_processor_count() <= 4: p = "battery"
		v.merge(PRESETS[p], true)
		v.preset = p

func has(k: String) -> bool: return v.has(k)
func val(k: String): return v[k]

func put(k: String, x) -> void:
	if v[k] == x: return
	v[k] = x
	if k == "preset" and PRESETS.has(x):
		v.merge(PRESETS[x], true)
	elif PRESETS.high.has(k): v.preset = "custom"
	save()
	changed.emit(k)

func reset() -> void:
	v = DEFAULTS.duplicate()
	_ready()
	save()
	changed.emit("*")

func save() -> void:
	var f := FileAccess.open(PATH, FileAccess.WRITE)
	if f: f.store_string(JSON.stringify(v))

func diff() -> Dictionary: return Eng.getDifficulty(v.difficulty)
func blood() -> Color: return BLOOD.get(v.blood, BLOOD.red)
func gore() -> bool: return v.blood != "off"
func buzz(ms: int, amp := -1.0) -> void:
	if v.haptics and OS.has_feature("mobile"): Input.vibrate_handheld(ms, amp)
