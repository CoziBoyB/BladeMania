# GENERATED from test/parity.ts by tools/ts2gd.mjs.
extends RefCounted

static func bladeOut(b):
	return ({"id": b["id"], "name": b["name"], "rng": b["rngState"], "log": b["log"], "structure": b["structure"], "warp": b["warpMm"], "decarb": b["surfaceDecarbMm"], "geometry": b["geometry"], "phases": b["phases"], "bond": b["bond"], "ht": b["ht"], "defects": b["defects"], "props": Eng.computeProperties(b), "appraisal": Eng.appraise(b), "signs": Eng.surfaceSigns(b)})

static func parityCases(part):
	var out = {}
	if (part == 0.0):
		for m in JS.iter(Eng.MATERIALS):
			var w = Eng.forgingWindow(m)
			out[("mat:" + m["id"])] = {"sol": Eng.solidusC(m), "win": [w["min"], w["max"], w["forgeable"]], "rec": Eng.recommendHeatTreat(m["id"]), "layer": Eng.layerColor(m["id"], {"etchant": "ferric-chloride", "etchDepth": 0.8})}
		for T in JS.iter([300.0, 450.0, 620.0, 760.0, 905.0, 1105.0, 1290.0]):
			out[("glow:" + JS.s(T))] = [Eng.incandescence(T), Eng.heatName(T)]
		out["curve"] = Eng.quenchCurve({"medium": "fast-oil", "agitation": 0.5, "edgeMm": 1.2, "spineMm": 4.0, "startC": 815.0, "seconds": 6.0, "samples": 40.0})
		for k in JS.iter(JS.o_keys(Eng.PATTERNS)):
			for u in JS.iter([0.1, 0.37, 0.81]):
				out[("pat:" + k + ":" + JS.s(u))] = Eng.patternCoord({"kind": k, "seed": 3.7, "drift": 0.4}, u, 0.62)
		for d in JS.iter(Eng.DIFFICULTIES):
			out[("diff:" + d["id"])] = JS.map([0.0, 0.3, 0.8, 1.7], func(x): return Eng.stepQuality(x, d["id"]))
		return out
	var ids = JS.map(Eng.MATERIALS, func(m): return m["id"])
	if (part == 1.0):
		var media = ["water", "brine", "fast-oil", "medium-oil", "slow-oil", "canola", "salt", "plate", "forced-air", "air", "hot-oil"]
		var kinds = ["mono", "pattern-welded", "san-mai", "warikomi", "canister", "mokume", "wootz"]
		var pk = JS.o_keys(Eng.PATTERNS)
		if true:
			var i = 0.0
			while (i < 70.0):
				var r = JS.Rng.new(("parity:" + JS.s(i)))
				var con = kinds[int(fmod(i, float(kinds.size())))]
				var n = (1.0 if ((con == "mono") or (con == "wootz")) else (2.0 + floorf((r.rnext() * 3.0))))
				var body = []
				if true:
					var k = 0.0
					while (k < n):
						body.append({"materialId": (r.rpick(ids) if (fmod(i, 3.0) == 0.0) else r.rpick(["1084", "15n20", "1095", "aebl", "d2", "52100", "wootz", "magnacut"])), "weight": (1.0 + r.rnext())})
						k += 1.0
				var b = Eng.createBillet({"construction": con, "body": body, "core": ([{"materialId": r.rpick(["white2", "52100", "aebl"]), "weight": 1.0}] if ((con == "san-mai") or (con == "warikomi")) else null), "bladeTypeId": r.rpick(Eng.BLADE_TYPES)["id"], "seed": ("p" + JS.s(i)), "skill": r.rnext()})
				b = Eng.prepBillet(b, {"cleanliness": r.rnext(), "atmosphere": r.rpick(["open", "flux", "canister", "inert"])})
				b = Eng.forgeWeld(b, {"tempC": r.rrange(900.0, 1350.0), "seconds": r.rrange(5.0, 60.0), "pressure": r.rnext()})
				b = Eng.restack(b, {"pieces": (2.0 + floorf((r.rnext() * 4.0))), "times": (1.0 + floorf((r.rnext() * 3.0))), "tempC": r.rrange(1000.0, 1300.0), "seconds": 30.0, "pressure": r.rnext()})
				if (con == "wootz"):
					b = Eng.wootzCycle(b, {"tempC": r.rrange(700.0, 1000.0), "cycles": 4.0})
				if r.rchance(0.5):
					b = Eng.manipulatePattern(b, {"kind": r.rpick(pk), "tempC": r.rrange(850.0, 1200.0), "amplitude": r.rnext()})
				b = Eng.forgeToShape(b, ({"forgedEdgeMm": r.rrange(0.5, 2.5), "tempC": r.rrange(800.0, 1200.0), "finishTempC": r.rrange(700.0, 1000.0), "heats": 4.0} if r.rchance(0.5) else {"forgedEdgeMm": 1.4, "tempC": 1000.0, "finishTempC": 850.0, "heats": 3.0, "heatLog": [{"peakC": 1100.0, "strikeC": r.rrange(700.0, 1000.0)}, {"peakC": 1080.0, "strikeC": r.rrange(650.0, 950.0)}]}))
				b = Eng.normalize(b, {"tempC": r.rrange(800.0, 950.0), "cycles": 2.0, "refineCycles": 1.0})
				b = Eng.roughGrind(b, {"removalMm": r.rrange(0.1, 0.7), "behindEdgeMm": 1.0, "symmetry": r.rnext(), "plungeRadiusMm": r.rrange(0.2, 4.0)})
				b = Eng.austenitize(b, {"tempC": r.rrange(740.0, 1150.0), "soakS": r.rrange(60.0, 1800.0), "atmosphere": r.rpick(["open-forge", "oven", "foil"]), "clay": r.rchance(0.3)})
				b = Eng.quench(b, {"medium": r.rpick(media), "agitation": r.rnext(), "straightEntry": r.rnext(), "interrupted": r.rchance(0.3)})
				if r.rchance(0.3):
					b = Eng.cryo(b, {"tempC": (-78.0), "delayHours": r.rrange(0.0, 8.0)})
				b = Eng.temper(b, {"tempC": r.rrange(120.0, 560.0), "hours": 2.0, "cycles": (1.0 + floorf((r.rnext() * 3.0)))})
				b = Eng.finalGrind(b, {"behindEdgeMm": r.rrange(0.2, 1.0), "edgeAngle": floorf(r.rrange(24.0, 50.0) + 0.5), "coolant": r.rpick(["none", "dunk", "wet"]), "aggression": r.rnext()})
				b = Eng.applyFinish(b, {"etchant": r.rpick(["none", "ferric-chloride", "coffee"]), "etchDepth": r.rnext(), "heatColorC": (280.0 if r.rchance(0.2) else null)})
				b = Eng.sharpen(b, {"grit": r.rpick([400.0, 1000.0, 3000.0, 8000.0]), "strop": r.rchance(0.5), "consistency": r.rnext()})
				out[("forge:" + JS.s(i))] = bladeOut(b)
				var s = Eng.startSession(b)
				var reports = []
				if true:
					var k = 0.0
					while (k < 5.0):
						reports.append(Eng.runTest(s, r.rpick(Eng.TESTS)["id"]))
						k += 1.0
				Eng.resharpen(s)
				out[("test:" + JS.s(i))] = [reports, Eng.currentBess(s)]
				i += 1.0
		return out
	if (part == 2.0):
		for f in JS.iter(Eng.FAMOUS_BLADES):
			var b = Eng.forgeFamous(f["id"])
			out[("famous:" + f["id"])] = bladeOut(b)
			out[("famous-tests:" + f["id"])] = JS.map(Eng.TESTS, func(t): return Eng.runTest(Eng.startSession(b, "x"), t["id"]))
		out["classic"] = bladeOut(Eng.runRecipe(Eng.CLASSIC_DAMASCUS, {"seed": 7.0}))
		return out
	for bt in JS.iter(["edc", "bowie", "katana", "felling-axe", "spear"]):
		var b = Eng.textbookBlade(["5160"], "mono", bt)
		for z in JS.iter(JS.o_keys(Eng.DUMMY_ZONES)):
			for o in JS.iter(JS.o_keys(Eng.DUMMY_OUTFITS)):
				out[("dummy:" + bt + ":" + z + ":" + o)] = JS.map((["slash", "chop", "stab", "draw", "lunge", "twist"]), func(a): return Eng.strikeDummy(Eng.startSession(b, "d"), a, z, 0.9, o))
	if true:
		var i = 0.0
		while (i < 40.0):
			var r = JS.Rng.new(("combo:" + JS.s(i)))
			var pick = []
			if true:
				var k = 0.0
				while (k < (2.0 + (fmod(i, 3.0)))):
					pick.append(r.rpick(ids))
					k += 1.0
			out[("combo:" + JS.s(i))] = Eng.analyzeCombo(pick)
			var cover = r.rpick(["open", "open", "glass-flux", "argon", "vacuum"])
			var got = Eng.smelt(JS.map(pick, func(materialId): return ({"materialId": materialId, "kg": r.rrange(0.2, 3.0)})), {"tempC": r.rrange(1000.0, 1750.0), "minutes": r.rrange(10.0, 200.0), "crucible": r.rpick(["clay", "graphite"]), "cover": cover, "charcoalKg": (0.05 if r.rchance(0.4) else 0.0), "seed": ("s" + JS.s(i))})
			out[("smelt:" + JS.s(i))] = got
			if (JS.t(JS.at(got, "material")) and (Eng.getMaterial(got["material"]["id"])["base"] == "Fe")):
				out[("smelt-blade:" + JS.s(i))] = bladeOut(Eng.textbookBlade([got["material"]["id"], "1084"], "pattern-welded", "hunter"))
			i += 1.0
	return out
