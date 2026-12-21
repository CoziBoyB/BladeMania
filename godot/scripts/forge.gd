class_name Forge
extends RefCounted
## What is being forged: the recipe on the bench, every step's settings, and the calls into the physics engine.

var type_id := "bowie"
var construction := "pattern-welded"
var body: Array = [{"materialId": "1084", "weight": 1.0}, {"materialId": "15n20", "weight": 1.0}]
var core: Array = [{"materialId": "white2", "weight": 1.0}]
var handle := "walnut"
var steps := {}
var order: Array = []
var heat_log = null
var seed_n := 0
var tip := ""
# the guided run
var on := false
var blade = null # work piece so far
var seq: Array = []
var i := 0
var log: Array = [] # {id, summary, skipped}
var before = null # blade before the last step, for a redo
var fitted := false

func _init() -> void:
	for s in Data.STEPS:
		steps[s.id] = {id = s.id, title = s.title, icon = s.icon, on = s.on, optional = s.get("optional", false), v = s.v.duplicate(true), fields = s.fields}
		order.append(s.id)
	recommend()

func v(id: String) -> Dictionary: return steps[id].v
func bt() -> Dictionary: return Eng.getBladeType(type_id)
func cored() -> bool: return construction in ["san-mai", "warikomi"]
func multi() -> bool: return not construction in ["mono", "wootz"]
func max_layers() -> int: return 1 if construction in ["mono", "wootz"] else 6
func shows(id: String) -> bool:
	match id:
		"forge-weld", "restack": return multi()
		"pattern": return construction == "pattern-welded" or cored()
		"wootz": return construction == "wootz"
	return true
func visible_steps() -> Array: return order.filter(func(x): return shows(x))
func mats() -> Array: return (body + (core if cored() else [])).map(func(x): return Eng.getMaterial(x.materialId))
func ids() -> Array: return mats().map(func(m): return m.id)
func edge_steel() -> Dictionary:
	var l: Array = (core if cored() else body).map(func(x): return Eng.getMaterial(x.materialId))
	for m in l:
		if m.base == "Fe" and not JS.t(m.get("hvFixed")): return m
	return l[0]
func rec() -> Dictionary: return Eng.recommendHeatTreat(edge_steel().id)
func skill() -> float: return Cfg.diff().skill

## Hammering range that suits every steel in the stack.
func window() -> Vector2:
	var lo := 0.0
	var hi := 9999.0
	for m in mats():
		var w: Dictionary = Eng.forgingWindow(m)
		if w.forgeable: lo = maxf(lo, w.min); hi = minf(hi, w.max)
	return Vector2(lo, hi) if hi < 9999.0 and hi > lo else Vector2(850, 1150)

func weld_window() -> Vector2:
	if mats().size() > 1:
		var a: Dictionary = Eng.analyzeCombo(ids())
		if a.window.max > a.window.min: return Vector2(a.window.min, a.window.max)
	var w := window()
	return Vector2(w.y - 60, w.y + 40)

## Fills every step with sensible numbers for this chemistry and blade.
func recommend() -> void:
	var r := rec()
	var ms := mats()
	var r5 := func(x: float) -> float: return roundf(x / 5.0) * 5.0
	if ms.size() > 1:
		var a: Dictionary = Eng.analyzeCombo(ids())
		if a.window.max > a.window.min:
			v("forge-weld").tempC = r5.call(a.window.max - 20); v("restack").tempC = r5.call(a.window.max - 30)
			v("forge-weld").seconds = 2400.0 if a.method == "diffusion-bond" else 40.0
			v("prep").atmosphere = "canister" if a.needsInert else "flux"
	var w := window()
	v("shape").tempC = r5.call(maxf(w.x + 40, minf(w.y - 30, 1100)))
	v("shape").finishTempC = r5.call(maxf(w.x + 10, minf(w.y - 60, 870)))
	v("pattern").tempC = r5.call(maxf(w.x + 60, w.y - 60))
	if JS.t(r.austenitizeC):
		v("normalize").tempC = r.normalizeC
		v("austenitize").merge({tempC = r.austenitizeC, soakMin = r.soakMin, atmosphere = "foil"}, true)
		v("quench").medium = r.quench
		steps["cryo"].on = r.cryo
		v("temper").merge({tempC = r.temperC, cycles = r.temperCycles, hours = 2.0}, true)
		tip = "%d °C for %d min, %s, then temper at %d °C ×%d%s." % [r.austenitizeC, r.soakMin, Eng.QUENCH_MEDIA[r.quench].name.to_lower(), r.temperC, r.temperCycles, " after a cryo bath" if r.cryo else ""]
	else: tip = " ".join(r.notes)
	var b := bt()
	v("final-grind").merge({edgeAngle = b.edgeAngle, grind = b.grind, behindEdgeMm = b.behindEdgeMm}, true)
	v("austenitize").clay = type_id in ["katana", "wakizashi", "naginata", "tanto"]
	v("quench").merge({agitation = 0.5, straightEntry = 0.95, interrupted = false}, true)
	heat_log = null
	v("restack").erase("folds")

func target(id: String) -> String:
	var w := window()
	var r := rec()
	var ww := weld_window()
	match id:
		"prep": return "Scrub it bright (90%% or more) and weld under %s." % ("a sealed can" if v("prep").atmosphere == "canister" else "borax flux")
		"forge-weld", "restack": return "Welding heat %d–%d °C." % [ww.x, ww.y]
		"pattern": return "Work it between %d and %d °C." % [maxf(w.x + 60, w.y - 200), w.y - 20]
		"shape": return "Strike between %d and %d °C. Below that the steel cracks; above it, it burns." % [w.x, w.y]
		"normalize": return "%d °C, then one or two cooler refining cycles." % r.normalizeC if JS.t(r.normalizeC) else "This stack doesn't need it."
		"anneal": return "Usually skipped. Only needed if the steel is too hard to grind."
		"austenitize", "quench", "temper", "cryo": return tip
		"rough-grind": return "Even bevels on both sides, edge about 1 mm thick."
		"final-grind": return "%s mm behind the edge, %d° inclusive, and keep it under 200 °C." % [UI.fmt(bt().behindEdgeMm, 2), bt().edgeAngle]
		"finish": return "Etch to 50–80% to show the layers. Polish only if it's one plain steel."
		"sharpen": return "%d° a side, coarse to fine, then strop." % roundi(bt().edgeAngle / 2.0)
		"wootz": return "Eight or so cycles just below the carbide line."
	return ""

func new_billet() -> Dictionary:
	return Eng.createBillet({"construction": construction, "body": body, "core": core, "bladeTypeId": type_id, "seed": "bm-%d-%s" % [seed_n, type_id], "skill": skill()})

## One step, with whatever numbers the player's hands (or sliders) produced.
func run(id: String, b: Dictionary) -> Dictionary:
	var q := v(id)
	match id:
		"prep": return Eng.prepBillet(b, q)
		"forge-weld": return Eng.forgeWeld(b, q)
		"restack": return Eng.restack(b, q)
		"pattern": return Eng.manipulatePattern(b, q)
		"wootz": return Eng.wootzCycle(b, q)
		"shape": return Eng.forgeToShape(b, JS.obj([q, {"heatLog": heat_log}]))
		"normalize": return Eng.normalize(b, q)
		"anneal": return Eng.anneal(b, q)
		"rough-grind": return Eng.roughGrind(b, q)
		"austenitize": return Eng.austenitize(b, {"tempC": q.tempC, "soakS": q.soakMin * 60.0, "atmosphere": q.atmosphere, "clay": q.clay})
		"quench": return Eng.quench(b, q)
		"cryo": return Eng.cryo(b, {"tempC": float(q.tempC), "delayHours": q.delayHours})
		"temper": return Eng.temper(b, q)
		"final-grind": return Eng.finalGrind(b, q)
		"finish": return Eng.applyFinish(b, JS.obj([q, {"heatColorC": q.heatColorC if q.heatColorC > 0 else null, "anodizeV": q.anodizeV if q.anodizeV > 0 else null}]))
		"sharpen": return Eng.sharpen(b, JS.obj([q, {"grit": float(q.grit)}]))
	return b

## Every step from its numbers, no hands needed.
func quick() -> Dictionary:
	recommend()
	var b := new_billet()
	for id in order:
		if id != "handle" and steps[id].on and shows(id): b = run(id, b)
	return b

## The blade this recipe gives when nothing goes wrong: the numbers to aim for.
func plan() -> Dictionary:
	var b := quick()
	b.defects = []
	return b

func textbook():
	var u := {}
	for x in body: u[x.materialId] = 1
	return Eng.textbookBlade(u.keys(), construction, type_id, core.map(func(x): return x.materialId) if cored() else null)

func start() -> void:
	recommend()
	on = true
	fitted = false
	seq = visible_steps()
	i = 0
	log = []
	before = null
	blade = new_billet()

func scrap() -> void:
	on = false
	blade = null
	before = null

func step_id() -> String: return seq[i] if on and i < seq.size() else ""

func advance(summary: String, skipped := false) -> void:
	var id := step_id()
	before = blade
	if id == "handle": handle = v("handle").material; fitted = true
	elif not skipped: blade = run(id, blade)
	log.append({"id": id, "summary": summary, "skipped": skipped})
	i += 1

func undo() -> bool:
	if before == null or log.is_empty(): return false
	blade = before
	before = null
	i -= 1
	if log.pop_back().id == "handle": fitted = false
	return true

func numbers(id: String) -> String:
	var a := []
	for f in steps[id].fields:
		var x = v(id)[f.key]
		var s := ""
		match f.type:
			"check": s = "yes" if x else "no"
			"select":
				for o in f.options:
					if o[0] == str(x): s = o[1]
			_: s = UI.fmt(x, 1 if f.step < 1 else 0) + (" " + f.unit if f.has("unit") else "")
		a.append(f.label.to_lower() + " " + s)
	return steps[id].title + " by numbers: " + ", ".join(a) + "."

func quench_inputs() -> Dictionary:
	var st := edge_steel()
	var T: float = v("austenitize").tempC
	var sol: Dictionary = Eng.solutionState(st.comp, T, st.get("pm"))
	var g: Dictionary = blade.geometry if blade else {}
	return {"medium": v("quench").medium, "agitation": v("quench").agitation, "edgeMm": maxf(0.3, g.get("behindEdgeMm", 1.2)), "spineMm": bt().spineMm + 0.5, "startC": T,
		"ms": Eng.msTemp(sol.sol), "nose": Eng.noseTimeS(Eng.idealDiameterInch(sol.sol, JS.nn(st.get("grainUm"), 10.0)))}

func apply_guide(g: Dictionary) -> void:
	type_id = g.bladeType
	construction = g.cons
	body = g.body.map(func(m): return {"materialId": m, "weight": 1.0})
	if g.get("core"): core = g.core.map(func(m): return {"materialId": m, "weight": 1.0})
	recommend()

func random() -> void:
	var pool: Array = Eng.MATERIALS.filter(func(m): return m.base == "Fe" or randf() < 0.3)
	var n := randi_range(2, 3) if multi() else 1
	var got := {}
	while got.size() < n: got[pool.pick_random().id] = 1
	body = got.keys().map(func(m): return {"materialId": m, "weight": 1.0})
	recommend()
