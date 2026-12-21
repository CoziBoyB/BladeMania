class_name Acts
extends RefCounted
static func make(id: String) -> Act:
	match id:
		"prep": return ActPrep.new()
		"forge-weld": return ActWeld.new()
		"restack": return ActFold.new()
		"pattern": return ActPattern.new()
		"wootz", "normalize", "anneal": return ActCycles.new()
		"shape": return ActShape.new()
		"rough-grind", "final-grind": return ActGrind.new()
		"austenitize", "temper": return ActKiln.new()
		"quench": return ActQuench.new()
		"cryo", "finish": return ActBath.new()
		"sharpen": return ActSharpen.new()
	return null
