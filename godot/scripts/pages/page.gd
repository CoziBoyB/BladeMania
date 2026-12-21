class_name Page
extends RefCounted
var app: App
func _init(a: App) -> void: app = a
func fill(_b: VBoxContainer) -> void: pass
func show_3d() -> void: pass

## The four numbers a smith cares about.
static func stats(p: Node, a: Dictionary) -> void:
	var g := UI.grid(4, 6)
	UI.add(g, [UI.stat("Hardness", UI.rng(a.edgeHRC), "HRC\nholds an edge"), UI.stat("Toughness", UI.rng(a.toughness), "ft-lb\nresists chips"),
		UI.stat("Edge life", UI.rng(a.edgeRetention), "mm of card\ncut till dull"), UI.stat("Rust proof", UI.rng(a.corrosion, 1), "out of 10")])
	p.add_child(g)

static func bodies(b: Dictionary) -> String:
	var u := {}
	for s in b.sections: for it in s.items: u[Eng.getMaterial(it.materialId).name] = 1
	return " + ".join(u.keys())
