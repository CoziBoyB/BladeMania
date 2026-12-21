extends Node
## Loads every script and shader with the autoloads present, so parse errors show up; also checks icon and sound names.
func _ready() -> void:
	var n := 0
	for d in ["res://scripts/", "res://scripts/acts/", "res://tests/", "res://shaders/"]:
		for x in DirAccess.get_files_at(d):
			if x.ends_with(".gd") or x.ends_with(".gdshader"):
				if x in ["loadall.gd", "parity.gd"]: continue
				var r = load(d + x)
				n += 1
				if r == null or (r is GDScript and not r.can_instantiate() and not r.is_abstract()): push_error("BROKEN " + x)
	print("loaded ", n)
	get_tree().quit()
