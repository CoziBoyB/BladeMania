# Compares eng.gd with the TypeScript engine, value by value. See tools/parity.sh.
extends SceneTree

var bad := 0
var checked := 0

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	var want = JS.unpack(JSON.parse_string(FileAccess.get_file_as_string(a[0])))
	var t0 := Time.get_ticks_msec()
	var got = load("res://tests/parity_cases.gd").parityCases(float(a[1]))
	var ms := Time.get_ticks_msec() - t0
	for k in want: compare(want[k], got.get(k) if got else null, k)
	print("part %s: %d values checked, %d differ (%d ms)" % [a[1], checked, bad, ms])
	quit(1 if bad or checked == 0 else 0)

func compare(w, g, path: String) -> void:
	if w is Dictionary:
		if not (g is Dictionary): return miss(w, g, path)
		for k in w: compare(w[k], g.get(k), path + "." + k)
		for k in g: if not w.has(k) and g[k] != null: miss(null, g[k], path + "." + k)
	elif w is Array:
		if not (g is Array) or g.size() != w.size(): return miss(w, g, path)
		for i in w.size(): compare(w[i], g[i], "%s[%d]" % [path, i])
	elif w is float:
		checked += 1
		if not (g is float or g is int): return miss(w, g, path)
		if is_nan(w) and is_nan(g) or w == g: return
		if absf(w - g) > 1e-9 * maxf(1.0, absf(w)): miss(w, g, path)
	elif w is JS.JSet:
		checked += 1
		if not (g is JS.JSet) or g.values() != w.values(): miss(w, g, path)
	else:
		checked += 1
		if w != null and g == null or w == null and g != null: return miss(w, g, path)
		if w != g: miss(w, g, path)

func miss(w, g, path: String) -> void:
	bad += 1
	if bad <= 12: print("DIFF ", path, "\n   ts: ", str(w).left(160), "\n   gd: ", str(g).left(160))
