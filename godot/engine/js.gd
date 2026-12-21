# Small runtime for eng.gd: the handful of JavaScript behaviours the engine relies on.
class_name JS
extends RefCounted

const M32 := 0xFFFFFFFF

## Deterministic, seedable RNG (mulberry32). Matches src/engine/util.ts bit for bit.
class Rng extends RefCounted:
	var s: float = 1.0
	var state: float:
		get: return s
		set(v): s = float(JS.u32(v))

	func _init(seed_ = 1.0) -> void:
		if seed_ is String:
			var h := 2166136261
			for i in seed_.length():
				h = JS.mul32(h ^ seed_.unicode_at(i), 16777619)
			seed_ = float(h)
		var u := JS.u32(seed_)
		s = float(u if u != 0 else 1)

	func rnext() -> float:
		s += 1831565813.0
		var t: int = int(s) & M32
		t = JS.mul32(t ^ (t >> 15), t | 1)
		t = t ^ ((t + JS.mul32(t ^ (t >> 7), t | 61)) & M32)
		return float((t ^ (t >> 14)) & M32) / 4294967296.0

	func rrange(lo: float, hi: float) -> float:
		return lo + (hi - lo) * rnext()

	func rnormal(mu := 0.0, sigma := 1.0) -> float:
		var a := rnext()
		a += rnext()
		a += rnext()
		a += rnext()
		return mu + sigma * (a - 2.0) * 1.732

	func rchance(p: float) -> bool:
		return rnext() < p

	func rpick(arr: Array):
		return arr[int(floorf(rnext() * arr.size()))]

class JSet extends RefCounted:
	var d := {}
	func _init(items = null) -> void:
		if items != null:
			for x in JS.iter(items): d[x] = true
	func has(x) -> bool: return d.has(x)
	func add(x): d[x] = true; return self
	func remove(x) -> bool: return d.erase(x)
	func values() -> Array: return d.keys()
	func keys() -> Array: return d.keys()
	func count() -> float: return float(d.size())

class JMap extends RefCounted:
	var d := {}
	func _init(items = null) -> void:
		if items != null:
			for x in items: d[x[0]] = x[1]
	func has(x) -> bool: return d.has(x)
	func fetch(x): return d.get(x)
	func put(k, v): d[k] = v; return self
	func remove(x) -> bool: return d.erase(x)
	func values() -> Array: return d.values()
	func keys() -> Array: return d.keys()
	func entries() -> Array:
		var o := []
		for k in d: o.append([k, d[k]])
		return o
	func count() -> float: return float(d.size())

# ---- 32-bit integers ----
static func u32(v) -> int: return int(v) & M32
static func mul32(a: int, b: int) -> int:
	a &= M32; b &= M32
	return (((a >> 16) * b & M32) << 16 & M32) + (a & 0xFFFF) * b & M32
static func i32(v: int) -> float: return float(v - 0x100000000 if v & 0x80000000 else v)
static func imul(a, b) -> float: return i32(mul32(int(a), int(b)))
static func xor(a, b) -> float: return i32((int(a) ^ int(b)) & M32)
static func bor(a, b) -> float: return i32((int(a) | int(b)) & M32)
static func ushr(a, n) -> float: return float((int(a) & M32) >> int(n))

# ---- truthiness, null and property access ----
static func t(x) -> bool:
	match typeof(x):
		TYPE_NIL: return false
		TYPE_BOOL: return x
		TYPE_FLOAT: return x != 0.0 and not is_nan(x)
		TYPE_INT: return x != 0
		TYPE_STRING: return x != ""
	return true
static func nn(a, b): return a if a != null else b
static func either(a, b): return a if t(a) else b
static func at(o, k):
	if o == null: return null
	if o is Dictionary: return o.get(k)
	if o is Array:
		var i := int(k)
		return o[i] if i >= 0 and i < o.size() else null
	return o.get(k)
static func len(x): return null if x == null else float(x.length()) if x is String else float(x.size())
static func inc(box: Array) -> float: box[0] += 1.0; return box[0]
static func isfin(x) -> bool: return (x is float or x is int) and is_finite(x)
static func isnan(x) -> bool: return x is float and is_nan(x)
static func type_of(x) -> String:
	match typeof(x):
		TYPE_NIL: return "undefined"
		TYPE_BOOL: return "boolean"
		TYPE_FLOAT, TYPE_INT: return "number"
		TYPE_STRING: return "string"
		TYPE_CALLABLE: return "function"
	return "object"
static func now() -> float: return floorf(Time.get_unix_time_from_system() * 1000.0)

# ---- arrays ----
static func iter(x) -> Array:
	if x is Array: return x.duplicate()
	if x is JSet: return x.values()
	if x is JMap: return x.entries()
	if x is String:
		var o := []
		for c in x: o.append(c)
		return o
	return Array(x)
static func _n(f: Callable) -> int: return f.get_argument_count()
static func map(a: Array, f: Callable) -> Array:
	var o := []; o.resize(a.size())
	var two := _n(f) >= 2
	for i in a.size(): o[i] = f.call(a[i], float(i)) if two else f.call(a[i])
	return o
static func flatMap(a: Array, f: Callable) -> Array:
	var o := []
	for x in map(a, f):
		if x is Array: o.append_array(x)
		else: o.append(x)
	return o
static func filter(a: Array, f: Callable) -> Array:
	var o := []; var two := _n(f) >= 2
	for i in a.size():
		if t(f.call(a[i], float(i)) if two else f.call(a[i])): o.append(a[i])
	return o
static func forEach(a: Array, f: Callable) -> void: map(a, f)
static func reduce(a: Array, f: Callable, init = null):
	var acc = init; var start := 0; var three := _n(f) >= 3
	if init == null: acc = a[0]; start = 1
	for i in range(start, a.size()): acc = f.call(acc, a[i], float(i)) if three else f.call(acc, a[i])
	return acc
static func find(a: Array, f: Callable):
	for x in a:
		if t(f.call(x)): return x
	return null
static func findIndex(a: Array, f: Callable) -> float:
	for i in a.size():
		if t(f.call(a[i])): return float(i)
	return -1.0
static func some(a: Array, f: Callable) -> bool:
	for x in a:
		if t(f.call(x)): return true
	return false
static func every(a: Array, f: Callable) -> bool:
	for x in a:
		if not t(f.call(x)): return false
	return true
static func join(a: Array, sep := ",") -> String:
	var o := PackedStringArray()
	for x in a: o.append("" if x == null else s(x))
	return sep.join(o)
static func slice(a: Array, from := 0.0, to = null) -> Array:
	return a.slice(int(from), int(to) if to != null else a.size())
static func push(a: Array, items: Array) -> float: a.append_array(items); return float(a.size())
static func reverse(a: Array) -> Array: a.reverse(); return a
static func pop(a: Array): return a.pop_back()
static func shift(a: Array): return a.pop_front()
## Stable, in place, like Array.prototype.sort.
static func sort(a: Array, f = null) -> Array:
	for i in range(1, a.size()):
		var x = a[i]; var j := i - 1
		while j >= 0 and (f.call(a[j], x) > 0.0 if f != null else s(a[j]) > s(x)):
			a[j + 1] = a[j]; j -= 1
		a[j + 1] = x
	return a
static func maxa(a: Array) -> float:
	var m := -INF
	for x in a:
		if is_nan(x): return NAN
		if x > m: m = x
	return m
static func mina(a: Array) -> float:
	var m := INF
	for x in a:
		if is_nan(x): return NAN
		if x < m: m = x
	return m

# ---- objects ----
static func obj(list: Array) -> Dictionary:
	var o := {}
	for d in list:
		if d != null: o.merge(d, true)
	return o
static func o_keys(o) -> Array: return o.keys()
static func o_values(o) -> Array: return o.values()
static func o_entries(o) -> Array:
	var r := []
	for k in o: r.append([k, o[k]])
	return r
static func o_fromEntries(a) -> Dictionary:
	var r := {}
	for e in iter(a): r[e[0]] = e[1]
	return r
## JSON.parse(JSON.stringify(x)): deep copy; NaN and Infinity turn into null, missing values go.
static func json_clone(x):
	if x is Dictionary:
		var o := {}
		for k in x:
			if x[k] != null or true: o[k] = json_clone(x[k])
		return o
	if x is Array:
		var a := []; a.resize(x.size())
		for i in x.size(): a[i] = json_clone(x[i])
		return a
	if x is float and not is_finite(x): return null
	if x is JSet or x is JMap: return {}
	return x

# ---- strings ----
## Number → text the way JavaScript prints it.
static func s(x) -> String:
	if x is String: return x
	if x == null: return "undefined"
	if x is bool: return "true" if x else "false"
	if x is Array: return join(x)
	if x is int: return str(x)
	if x is float:
		if is_nan(x): return "NaN"
		if is_inf(x): return "Infinity" if x > 0 else "-Infinity"
		if x == floorf(x) and absf(x) < 1e15: return str(int(x))
		return var_to_str(x)
	return str(x)
static func fixed(x: float, digits := 0.0) -> String:
	var d := int(digits)
	if not is_finite(x): return s(x)
	var y := absf(x) * pow(10.0, d)
	# JavaScript rounds exact ties up; C's printf rounds them to even.
	if y - floorf(y) == 0.5 and x * 1048576.0 == floorf(x * 1048576.0):
		x = signf(x) * (floorf(y) + 1.0) / pow(10.0, d)
	var o := String.num(x, d) if d > 0 else str(int(roundf(x))) if y - floorf(y) == 0.5 else String.num(x, 0)
	if d > 0:
		var i := o.find(".")
		if i < 0: o += "."; i = o.length() - 1
		while o.length() - i - 1 < d: o += "0"
	elif o.contains("."): o = o.split(".")[0]
	if o == "-0" or (x < 0 and o.to_float() == 0.0 and not o.begins_with("-")): o = "-" + o.trim_prefix("-")
	return o
static func radix(x, base) -> String:
	var v := int(x); var b := int(base)
	if v == 0: return "0"
	var neg := v < 0; v = absi(v); var o := ""
	while v > 0:
		o = "0123456789abcdefghijklmnopqrstuvwxyz"[v % b] + o
		@warning_ignore("integer_division")
		v = v / b
	return "-" + o if neg else o
static func parse_int(x: String, base := 10.0) -> float:
	var v := 0
	for c in x.to_lower():
		var i := "0123456789abcdefghijklmnopqrstuvwxyz".find(c)
		if i < 0 or i >= int(base): break
		v = v * int(base) + i
	return float(v)
static func sslice(x: String, from := 0.0, to = null) -> String:
	var n := x.length(); var a := int(from); var b := int(to) if to != null else n
	if a < 0: a = maxi(0, n + a)
	if b < 0: b = maxi(0, n + b)
	return x.substr(a, maxi(0, mini(b, n) - a))
static func split(x: String, sep: String) -> Array: return Array(x.split(sep))

# ---- saving ----
static func pack(x):
	if x is JSet: return {"__set": x.values()}
	if x is Dictionary:
		var o := {}
		for k in x: o[k] = pack(x[k])
		return o
	if x is Array:
		var a := []
		for v in x: a.append(pack(v))
		return a
	if x is float and not is_finite(x): return {"__num": s(x)}
	return x
static func unpack(x):
	if x is Dictionary:
		if x.has("__set"): return JSet.new(x["__set"])
		if x.has("__num"): return NAN if x["__num"] == "NaN" else INF if x["__num"] == "Infinity" else -INF
		var o := {}
		for k in x: o[k] = unpack(x[k])
		return o
	if x is Array:
		var a := []
		for v in x: a.append(unpack(v))
		return a
	if x is int: return float(x)
	return x
