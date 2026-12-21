extends Node
## How often a carefully forged blade picks up each defect: a sanity check on the odds, by difficulty.
func _ready() -> void:
	for dif in [OS.get_cmdline_user_args()[0]]:
		Cfg.v.difficulty = dif
		for r in [["bowie", "mono", ["1095"]], ["katana", "mono", ["1095"]], ["gyuto", "mono", ["52100"]], ["bowie", "pattern-welded", ["1084", "15n20"]], ["felling-axe", "mono", ["5160"]], ["hunter", "mono", ["w2"]]]:
			var n := {}
			var N := 60
			for i in N:
				var f := Forge.new()
				f.type_id = r[0]; f.construction = r[1]
				f.body = r[2].map(func(m): return {"materialId": m, "weight": 1.0})
				f.seed_n = i * 7 + 3
				var b := f.quick()
				for k in b.defects.map(func(d): return d.kind): n[k] = n.get(k, 0) + 1
				if b.defects.is_empty(): n["clean"] = n.get("clean", 0) + 1
			print(dif, " ", r, " of ", N, " ", n)
	get_tree().quit()
