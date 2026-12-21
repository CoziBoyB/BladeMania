extends Node
## Autoload "Game": the player's save (reputation, combo book, rack of blades, smelted alloys) and the blade in hand.

signal changed

const PATH := "user://save.json"
const RANKS := ["Apprentice", "Striker", "Journeyman", "Smith", "Master Smith", "Legend"]
const RACK_MAX := 12

var rep := 0.0
var forged := 0.0
var best := {}      # test id → best score
var combos := {}    # combo key → {ids, name, rarity, best, forged}
var rack: Array = [] # {type_id, handle, hilt, hilt_metal, name, blade, when, diff}
var alloys: Array = []
var seen := {}      # one-time hints
var used := {}      # famous blades tried

# the blade in hand
var view := {}      # what BladeNode needs
var session = null
var famous := ""
var title := ""
var reward := 1.0

func _ready() -> void:
	load_()

func rank_n() -> int: return clampi(int(floor(sqrt(rep / 150.0))), 0, RANKS.size() - 1)
func rank() -> String: return RANKS[rank_n()]
func rank_k() -> float:
	var n := rank_n()
	if n >= RANKS.size() - 1: return 1.0
	var a := n * n * 150.0
	var b := (n + 1) * (n + 1) * 150.0
	return (rep - a) / (b - a)

func gain(x: float, rew := reward) -> void:
	var was := rank_n()
	rep += maxf(0.0, x) * rew
	if rank_n() > was: Sfx.play("legend")
	save()
	changed.emit()

## Puts a blade on the test bench.
func hold(v: Dictionary, name_: String, fam := "", rew := 1.0) -> void:
	view = v
	title = name_
	famous = fam
	reward = rew
	session = Eng.startSession(v.blade)
	changed.emit()

func has_blade() -> bool: return session != null and not view.is_empty()

## What the blade looks like now, wear and all.
func look() -> Dictionary: return wear(view, session)

static func wear(v: Dictionary, s) -> Dictionary:
	if s == null: return v
	var r = JS.Rng.new(str(s.blade.id) + ":chips")
	var chips := []
	for c in s.chips: chips.append({"u": r.rrange(0.12, 0.88), "d": 0.3 + 2.5 * c})
	var o := v.duplicate()
	var rust := 0.0
	for h in s.history:
		for e in h.events:
			if e.type == "rust": rust = maxf(rust, 0.85 if "bloomed" in e.message else 0.4)
	o.merge({chips = chips, set_deg = s.setDeg, rust = rust, broken = 0.42 + 0.2 * fposmod(hash(str(s.blade.id)) * 0.001, 1.0) if s.destroyed else -1.0, blade = s.blade}, true)
	return o

func famous_view(id: String) -> Dictionary:
	var f: Dictionary = Eng.getFamous(id)
	return {type_id = f.bladeTypeId, handle = f.handle, hilt = JS.nn(f.get("hilt"), ""), hilt_metal = JS.nn(f.get("hiltMetal"), ""), blade = famous_blade(id), finished = true}

var _fam := {}
func famous_blade(id: String) -> Dictionary:
	if not _fam.has(id): _fam[id] = Eng.forgeFamous(id)
	return _fam[id]

func shelve(v: Dictionary, name_: String, diff: String) -> void:
	rack.push_front({session = null, type_id = v.type_id, handle = v.handle, name = name_, blade = v.blade, diff = diff})
	if rack.size() > RACK_MAX: rack.resize(RACK_MAX)
	forged += 1
	save()

## Puts a racked blade back in hand, with the wear it had.
func take(e: Dictionary) -> void:
	hold({type_id = e.type_id, handle = e.handle, blade = e.blade, finished = true, formed = true}, e.name, "", Eng.getDifficulty(e.get("diff", "apprentice")).reward)
	if e.get("session") != null: session = e.session

## Remembers what testing did to the blade in hand.
func keep_wear() -> void:
	if famous != "" or session == null: return
	for e in rack:
		if e.blade.id == session.blade.id:
			if session.history.size() > 30: session.history = session.history.slice(-30)
			e.session = session
	save()

## Records a steel combination in the book.
func book(ids: Array, did_forge: bool, score := -1.0) -> void:
	if ids.size() < 2: return
	var a: Dictionary = Eng.analyzeCombo(ids)
	var e: Dictionary = combos.get(a.key, {ids = a.ids, name = a.name, rarity = a.rarity, best = -1.0, forged = 0.0})
	if did_forge: e.forged += 1
	e.best = maxf(e.best, score)
	combos[a.key] = e
	save()

func scored(test: String, score: float) -> void:
	if famous == "": best[test] = maxf(best.get(test, -1.0), score)
	gain(maxf(0.0, score - 40.0) / 4.0)

func save() -> void:
	var f := FileAccess.open(PATH, FileAccess.WRITE)
	if f == null: return
	f.store_string(JSON.stringify(JS.pack({"v": 1.0, "rep": rep, "forged": forged, "best": best, "combos": combos, "rack": rack, "alloys": alloys, "seen": seen, "used": used})))

func load_() -> void:
	if not FileAccess.file_exists(PATH): return
	var d = JSON.parse_string(FileAccess.get_file_as_string(PATH))
	if d == null:
		DirAccess.copy_absolute(PATH, PATH + ".bad") # keep a damaged save rather than writing over it
		return
	d = JS.unpack(d)
	if not d is Dictionary: return
	for k in ["rep", "forged", "best", "combos", "rack", "alloys", "seen", "used"]:
		if d.has(k) and typeof(d[k]) == typeof(get(k)): set(k, d[k])
	for a in alloys: Eng.registerMaterial(a)

func hint(k: String) -> bool:
	if seen.has(k): return false
	seen[k] = true
	save()
	return true

func wipe() -> void:
	rep = 0.0; forged = 0.0; best = {}; combos = {}; rack = []; seen = {}; used = {}
	save()
	changed.emit()
