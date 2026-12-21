extends Node
## Times the engine calls the screens make, to keep them out of the frame loop if slow.
func tm(n: String, f: Callable, k := 20) -> void:
	var t := Time.get_ticks_usec()
	for i in k: f.call()
	print(n, " ", (Time.get_ticks_usec() - t) / 1000.0 / k, " ms")
func _ready() -> void:
	var f := Forge.new()
	tm("coolInAir", func(): Eng.coolInAir(1100.0, 10.0, 0.1))
	tm("heatInForge", func(): Eng.heatInForge(600.0, 10.0, 0.33, 1400.0))
	tm("incandescence", func(): Eng.incandescence(1100.0))
	tm("heatColor", func(): Eng.heatColor(230.0, false))
	tm("window", func(): f.window())
	tm("quenchCurve", func(): Eng.quenchCurve({"medium": "fast-oil", "agitation": 0.2, "seconds": 40.0, "edgeMm": 1.2, "spineMm": 5.0, "startC": 800.0}), 2)
	tm("recommend", func(): f.recommend(), 3)
	tm("analyze", func(): Eng.analyzeCombo(["1084", "15n20"]), 3)
	f.seed_n = 1
	tm("quick", func(): f.quick(), 2)
	var b := f.quick()
	tm("props", func(): Eng.computeProperties(b), 3)
	tm("appraise", func(): Eng.appraise(b), 2)
	tm("signs", func(): Eng.surfaceSigns(b), 3)
	tm("textbook", func(): f.textbook(), 1)
	get_tree().quit()
