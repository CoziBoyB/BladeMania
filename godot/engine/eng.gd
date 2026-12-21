# GENERATED from src/engine/*.ts by tools/ts2gd.mjs. Do not edit: change the TypeScript and run it again.
@warning_ignore_start("unused_variable", "unused_parameter", "shadowed_variable", "shadowed_global_identifier", "static_called_on_instance", "return_value_discarded", "narrowing_conversion", "incompatible_ternary", "shadowed_variable_base_class", "unassigned_variable", "untyped_declaration", "unsafe_method_access", "unsafe_call_argument", "unsafe_property_access")
class_name Eng
extends RefCounted

# ---- util ----
static var R_GAS = 8.314

static func toK(c):
	return (c + 273.15)

static func clamp_(x, lo = null, hi = null):
	if lo == null:
		lo = 0.0
	if hi == null:
		hi = 1.0
	return minf(hi, maxf(lo, x))

static func lerp_(a, b, t):
	return (a + (((b - a)) * t))

## 0 below a, 1 above b, smooth in between.
static func smoothstep_(a, b, x):
	var t = clamp_((((x - a)) / ((b - a))))
	return ((t * t) * ((3.0 - (2.0 * t))))

static func sigmoid(x):
	return (1.0 / ((1.0 + exp((-x)))))

static func gauss(x, mu, sigma):
	return exp(((-0.5) * pow(((((x - mu)) / sigma)), 2.0)))

## Piecewise-linear interpolation over sorted [x, y] pairs.
static func interp(table, x):
	if (x <= table[0][0]):
		return table[0][1]
	if true:
		var i = 1.0
		while (i < float(table.size())):
			var _t1 = table[int(i)]
			var x1 = _t1[0]
			var y1 = _t1[1]
			var _t2 = table[int((i - 1.0))]
			var x0 = _t2[0]
			var y0 = _t2[1]
			if (x <= x1):
				return lerp_(y0, y1, (((x - x0)) / ((x1 - x0))))
			i += 1.0
	return table[int((float(table.size()) - 1.0))][1]
static var idCounter = [0.0]

static func uid(prefix = null):
	if prefix == null:
		prefix = "id"
	return (prefix + "_" + JS.radix((JS.inc(idCounter)), 36.0) + "_" + JS.radix(floorf((randf() * 1000000.0)), 36.0))

# ---- materials ----

static func steel(id, name_, family, comp, color = null, extra = null):
	if color == null:
		color = "#9aa3ab"
	if extra == null:
		extra = {}
	return (JS.obj([{"id": id, "name": name_, "family": family, "base": "Fe", "comp": comp, "color": color, "inclusions": 0.05, "grainUm": 10.0}, extra]))
static var MATERIALS = [steel("1045", "1045", "carbon", {"C": 0.45, "Mn": 0.75, "Si": 0.2}), steel("1060", "1060", "carbon", {"C": 0.6, "Mn": 0.75, "Si": 0.2}), steel("1075", "1075", "carbon", {"C": 0.78, "Mn": 0.5, "Si": 0.2}), steel("1080", "1080", "carbon", {"C": 0.8, "Mn": 0.75, "Si": 0.2}), steel("1084", "1084", "carbon", {"C": 0.84, "Mn": 0.8, "Si": 0.25}, "#8f979e", {"notes": "The forgiving classic. Darkest common Damascus layer."}), steel("1095", "1095", "carbon", {"C": 0.97, "Mn": 0.4, "Si": 0.2}), steel("w1", "W1", "carbon", {"C": 1.0, "Mn": 0.25, "Si": 0.2}, null, {"notes": "Water-hardening, shallow — great hamon."}), steel("w2", "W2", "carbon", {"C": 1.0, "Mn": 0.25, "Si": 0.2, "V": 0.2}, null, {"notes": "W1 plus vanadium for fine grain; the hamon steel."}), steel("26c3", "26C3", "carbon", {"C": 1.25, "Mn": 0.3, "Si": 0.2, "Cr": 0.3}), steel("1018", "1018 Mild Steel", "carbon", {"C": 0.18, "Mn": 0.75, "Si": 0.2}, "#a3a9ae", {"notes": "Soft cladding for san-mai; won't harden much."}), steel("15n20", "15N20", "low-alloy", {"C": 0.75, "Mn": 0.4, "Si": 0.25, "Ni": 2.0}, "#c9cfd4", {"notes": "~2% nickel stays bright after etching — the bright Damascus layer."}), steel("5160", "5160", "low-alloy", {"C": 0.6, "Mn": 0.88, "Si": 0.22, "Cr": 0.8}), steel("52100", "52100", "low-alloy", {"C": 1.04, "Mn": 0.35, "Si": 0.25, "Cr": 1.45}), steel("80crv2", "80CrV2", "low-alloy", {"C": 0.8, "Mn": 0.4, "Si": 0.25, "Cr": 0.55, "V": 0.2}), steel("o1", "O1", "tool", {"C": 0.92, "Mn": 1.2, "Si": 0.3, "Cr": 0.5, "W": 0.5, "V": 0.1}), steel("l6", "L6", "low-alloy", {"C": 0.72, "Mn": 0.6, "Si": 0.25, "Cr": 0.8, "Ni": 1.6, "Mo": 0.3}, "#b9c0c6"), steel("white1", "Shirogami #1 (White #1)", "japanese", {"C": 1.3, "Mn": 0.25, "Si": 0.15}, null, {"inclusions": 0.02}), steel("white2", "Shirogami #2 (White #2)", "japanese", {"C": 1.1, "Mn": 0.25, "Si": 0.15}, null, {"inclusions": 0.02}), steel("blue1", "Aogami #1 (Blue #1)", "japanese", {"C": 1.3, "Mn": 0.25, "Si": 0.15, "Cr": 0.4, "W": 1.75}, null, {"inclusions": 0.02}), steel("blue2", "Aogami #2 (Blue #2)", "japanese", {"C": 1.1, "Mn": 0.25, "Si": 0.15, "Cr": 0.35, "W": 1.25}, null, {"inclusions": 0.02}), steel("bluesuper", "Aogami Super", "japanese", {"C": 1.45, "Mn": 0.25, "Si": 0.15, "Cr": 0.35, "W": 2.25, "V": 0.4, "Mo": 0.4}, null, {"inclusions": 0.02}), steel("410", "410 Stainless", "stainless", {"C": 0.12, "Cr": 12.5, "Mn": 1.0, "Si": 0.5}, "#b5bcc2", {"notes": "Low-carbon stainless cladding."}), steel("420hc", "420HC", "stainless", {"C": 0.46, "Cr": 13.0, "Mo": 0.3, "V": 0.18, "Mn": 0.8}, "#b5bcc2"), steel("440a", "440A", "stainless", {"C": 0.7, "Cr": 17.0, "Mo": 0.75, "Mn": 1.0}, "#b5bcc2"), steel("440c", "440C", "stainless", {"C": 1.07, "Cr": 17.0, "Mo": 0.75, "Mn": 1.0}, "#b5bcc2"), steel("aus8", "AUS-8", "stainless", {"C": 0.73, "Cr": 13.8, "Mo": 0.2, "V": 0.18, "Ni": 0.49, "Mn": 0.5}, "#b5bcc2"), steel("aebl", "AEB-L", "stainless", {"C": 0.67, "Cr": 13.0, "Mn": 0.6, "Si": 0.4}, "#b5bcc2", {"inclusions": 0.02, "grainUm": 7.0, "notes": "Fine-carbide razor steel; very tough for a stainless."}), steel("14c28n", "14C28N", "stainless", {"C": 0.62, "Cr": 14.0, "Mn": 0.6, "Si": 0.2, "N": 0.11}, "#b5bcc2", {"inclusions": 0.02, "grainUm": 7.0}), steel("nitrov", "Nitro-V", "stainless", {"C": 0.68, "Cr": 13.0, "V": 0.08, "N": 0.11, "Mn": 0.65, "Si": 0.4}, "#b5bcc2", {"inclusions": 0.02, "grainUm": 7.0}), steel("154cm", "154CM", "stainless", {"C": 1.05, "Cr": 14.0, "Mo": 4.0, "Mn": 0.55}, "#b5bcc2"), steel("cpm154", "CPM-154", "stainless", {"C": 1.05, "Cr": 14.0, "Mo": 4.0, "Mn": 0.55}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("vg10", "VG-10", "stainless", {"C": 1.0, "Cr": 15.0, "Mo": 1.05, "V": 0.2, "Co": 1.4, "Mn": 0.5}, "#b5bcc2"), steel("sg2", "SG2 / R2", "stainless", {"C": 1.4, "Cr": 15.0, "Mo": 2.8, "V": 2.0}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("n690", "N690", "stainless", {"C": 1.07, "Cr": 17.3, "Mo": 1.1, "V": 0.1, "Co": 1.5}, "#b5bcc2"), steel("lc200n", "LC200N", "stainless", {"C": 0.3, "Cr": 15.0, "Mo": 1.0, "N": 0.5, "Ni": 0.5, "Mn": 0.5}, "#b5bcc2", {"notes": "Nitrogen steel; almost rust-proof."}), steel("vanax", "Vanax", "stainless", {"C": 0.36, "Cr": 18.2, "Mo": 1.1, "V": 3.5, "N": 1.55}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("xhp", "CTS-XHP", "stainless", {"C": 1.6, "Cr": 16.0, "Mo": 0.8, "V": 0.45, "Ni": 0.35, "Mn": 0.5, "Si": 0.4}, "#b5bcc2", {"pm": true, "inclusions": 0.01}), steel("elmax", "Elmax", "stainless", {"C": 1.7, "Cr": 18.0, "Mo": 1.0, "V": 3.0, "Mn": 0.3, "Si": 0.8}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("s30v", "CPM-S30V", "stainless", {"C": 1.45, "Cr": 14.0, "Mo": 2.0, "V": 4.0}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("s35vn", "CPM-S35VN", "stainless", {"C": 1.4, "Cr": 14.0, "Mo": 2.0, "V": 3.0, "Nb": 0.5}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("s45vn", "CPM-S45VN", "stainless", {"C": 1.48, "Cr": 16.0, "Mo": 2.0, "V": 3.0, "Nb": 0.5}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("s90v", "CPM-S90V", "stainless", {"C": 2.3, "Cr": 14.0, "Mo": 1.0, "V": 9.0}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("s110v", "CPM-S110V", "stainless", {"C": 2.8, "Cr": 15.25, "Mo": 2.25, "V": 9.0, "Co": 2.5, "Nb": 3.0, "Mn": 0.4}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("m390", "M390 / 20CV / 204P", "stainless", {"C": 1.9, "Cr": 20.0, "Mo": 1.0, "V": 4.0, "W": 0.6, "Mn": 0.3}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("magnacut", "CPM MagnaCut", "stainless", {"C": 1.15, "Cr": 10.7, "Mo": 2.0, "V": 4.0, "Nb": 2.0, "N": 0.2}, "#b5bcc2", {"pm": true, "inclusions": 0.01, "grainUm": 5.0, "notes": "Tough, very stainless, fine vanadium/niobium carbides. Forge 1150°C, never below 950°C."}), steel("zdp189", "ZDP-189", "stainless", {"C": 3.0, "Cr": 20.0, "Mo": 1.4, "W": 0.6, "Mn": 0.5}, "#b5bcc2", {"pm": true, "inclusions": 0.01}), steel("h1", "H1", "austenitic-stainless", {"C": 0.12, "Cr": 15.0, "Ni": 7.0, "Mo": 1.0, "Si": 3.5, "Mn": 2.0, "N": 0.1}, "#bfc5ca", {"hvFixed": 560.0, "notes": "Work-hardened, cannot be quench hardened. Will not rust."}), steel("304", "304 Stainless", "austenitic-stainless", {"C": 0.05, "Cr": 18.5, "Ni": 9.0, "Mn": 1.5, "Si": 0.5}, "#c4cacf", {"hvFixed": 170.0}), steel("316", "316 Stainless", "austenitic-stainless", {"C": 0.05, "Cr": 17.0, "Ni": 12.0, "Mo": 2.2, "Mn": 1.5}, "#c4cacf", {"hvFixed": 170.0}), steel("a2", "A2", "tool", {"C": 1.0, "Cr": 5.1, "Mo": 1.15, "V": 0.3, "Mn": 0.8, "Si": 0.3}), steel("d2", "D2", "tool", {"C": 1.55, "Cr": 12.0, "Mo": 0.9, "V": 0.9, "Mn": 0.5, "Si": 0.3}, "#a9b0b6", {"grainUm": 14.0, "notes": "Semi-stainless; big ingot carbides — chippy when thin."}), steel("m2", "M2", "high-speed", {"C": 1.0, "Cr": 4.1, "Mo": 5.0, "V": 2.0, "W": 6.4, "Mn": 0.3, "Si": 0.3}), steel("3v", "CPM-3V", "tool", {"C": 0.8, "Cr": 7.5, "Mo": 1.3, "V": 2.75, "Mn": 0.3, "Si": 0.9}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("4v", "CPM-4V", "tool", {"C": 1.35, "Cr": 5.0, "Mo": 2.95, "V": 3.85, "Mn": 0.4, "Si": 0.8}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("cruwear", "CPM CruWear", "tool", {"C": 1.1, "Cr": 7.5, "Mo": 1.6, "V": 2.4, "W": 1.15}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("10v", "CPM-10V", "tool", {"C": 2.45, "Cr": 5.25, "Mo": 1.3, "V": 9.75, "Mn": 0.5, "Si": 0.9}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("15v", "CPM-15V", "tool", {"C": 3.4, "Cr": 5.25, "Mo": 1.3, "V": 14.5, "Mn": 0.5, "Si": 0.9}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("m4", "CPM-M4", "high-speed", {"C": 1.4, "Cr": 4.0, "Mo": 5.25, "V": 4.0, "W": 5.5, "Mn": 0.3, "Si": 0.55}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("k390", "K390 Microclean", "tool", {"C": 2.47, "Cr": 4.2, "Mo": 3.8, "V": 9.0, "W": 1.0, "Co": 2.0, "Mn": 0.4, "Si": 0.55}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("rex121", "CPM Rex 121", "high-speed", {"C": 3.4, "Cr": 4.0, "Mo": 5.0, "V": 9.5, "W": 10.0, "Co": 9.0}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("maxamet", "Maxamet", "high-speed", {"C": 2.15, "Cr": 4.75, "V": 6.0, "W": 13.0, "Co": 10.0, "Mn": 0.3, "Si": 0.25}, null, {"pm": true, "inclusions": 0.01, "grainUm": 6.0}), steel("wrought", "Wrought Iron", "iron", {"C": 0.04, "Si": 0.15, "P": 0.12, "Mn": 0.05}, "#8a8f93", {"inclusions": 0.6, "grainUm": 60.0, "notes": "Fibrous with glassy slag. Etches with a woody grain."}), steel("pureiron", "Pure Iron", "iron", {"C": 0.01, "Mn": 0.05}, "#a4aaaf", {"inclusions": 0.05, "grainUm": 40.0}), steel("wootz", "Wootz (Crucible Steel)", "crucible", {"C": 1.5, "Mn": 0.05, "Si": 0.05, "V": 0.004, "P": 0.1}, "#7f878d", {"inclusions": 0.1, "grainUm": 25.0, "tags": ["wootz"], "notes": "Carbide banding appears after cycling below Acm; forge it too hot and the pattern is gone."}), steel("gibeon", "Gibeon Meteorite", "meteorite", {"Ni": 7.9, "Co": 0.5, "P": 0.04, "S": 0.02, "C": 0.02}, "#b8bbb8", {"inclusions": 0.35, "grainUm": 200.0, "notes": "Iron-nickel. Widmanstätten pattern; hot-short from sulfides — forge gently."}), {"id": "nickel", "name": "Pure Nickel (Ni 200)", "family": "nickel", "base": "Ni", "comp": {"Ni": 99.5, "C": 0.05, "Mn": 0.2}, "density": 8.9, "meltC": 1435.0, "E": 200.0, "cte": 13.3, "hvFixed": 110.0, "color": "#dfe3e6", "grainUm": 30.0, "notes": "Stays mirror bright in an etch; soft — lowers a laminate's hardness."}, {"id": "ti-cp", "name": "CP Titanium (Grade 2)", "family": "titanium", "base": "Ti", "comp": {"Ti": 99.2, "O": 0.25, "Fe": 0.3}, "density": 4.51, "meltC": 1665.0, "E": 105.0, "cte": 8.6, "hvFixed": 170.0, "color": "#a7a49e", "grainUm": 30.0, "tags": ["anodize"]}, {"id": "ti-6al4v", "name": "Ti-6Al-4V (Grade 5)", "family": "titanium", "base": "Ti", "comp": {"Ti": 90.0, "Al": 6.0, "V": 4.0}, "density": 4.43, "meltC": 1604.0, "E": 114.0, "cte": 8.6, "hvFixed": 340.0, "color": "#9d9a94", "grainUm": 20.0, "tags": ["anodize"]}, {"id": "ti-3al25v", "name": "Ti-3Al-2.5V", "family": "titanium", "base": "Ti", "comp": {"Ti": 94.5, "Al": 3.0, "V": 2.5}, "density": 4.48, "meltC": 1640.0, "E": 100.0, "cte": 9.5, "hvFixed": 260.0, "color": "#a29f99", "grainUm": 25.0, "tags": ["anodize"]}, {"id": "beta-ti", "name": "Beta Titanium (Ti-15V-3Cr)", "family": "titanium", "base": "Ti", "comp": {"Ti": 76.0, "V": 15.0, "Cr": 3.0, "Al": 3.0, "Sn": 3.0}, "density": 4.76, "meltC": 1550.0, "E": 85.0, "cte": 8.5, "hvFixed": 400.0, "color": "#98958f", "grainUm": 25.0, "tags": ["anodize"]}, {"id": "copper", "name": "Copper", "family": "copper-alloy", "base": "Cu", "comp": {"Cu": 99.9}, "density": 8.96, "meltC": 1083.0, "E": 120.0, "cte": 16.6, "hvFixed": 50.0, "color": "#c07040", "grainUm": 40.0}, {"id": "brass", "name": "Brass (C260)", "family": "copper-alloy", "base": "Cu", "comp": {"Cu": 70.0, "Zn": 30.0}, "density": 8.53, "meltC": 915.0, "E": 110.0, "cte": 19.9, "hvFixed": 120.0, "color": "#d4b25a", "grainUm": 30.0}, {"id": "bronze", "name": "Tin Bronze", "family": "copper-alloy", "base": "Cu", "comp": {"Cu": 88.0, "Sn": 12.0}, "density": 8.8, "meltC": 850.0, "E": 105.0, "cte": 18.0, "hvFixed": 150.0, "color": "#b98a4e", "grainUm": 30.0}, {"id": "nickelsilver", "name": "Nickel Silver", "family": "copper-alloy", "base": "Cu", "comp": {"Cu": 65.0, "Ni": 18.0, "Zn": 17.0}, "density": 8.7, "meltC": 1050.0, "E": 125.0, "cte": 16.2, "hvFixed": 140.0, "color": "#d5d4cc", "grainUm": 30.0}, {"id": "shakudo", "name": "Shakudō", "family": "copper-alloy", "base": "Cu", "comp": {"Cu": 96.0, "Au": 4.0}, "density": 9.2, "meltC": 1070.0, "E": 120.0, "cte": 16.5, "hvFixed": 60.0, "color": "#2b2522", "grainUm": 30.0, "notes": "Patinates blue-black."}, {"id": "shibuichi", "name": "Shibuichi", "family": "copper-alloy", "base": "Cu", "comp": {"Cu": 75.0, "Ag": 25.0}, "density": 9.4, "meltC": 779.0, "E": 100.0, "cte": 18.0, "hvFixed": 70.0, "color": "#8c8c88", "grainUm": 30.0, "notes": "Patinates silvery grey-green."}, {"id": "silver", "name": "Fine Silver", "family": "precious", "base": "Ag", "comp": {"Ag": 99.9}, "density": 10.49, "meltC": 961.0, "E": 83.0, "cte": 19.6, "hvFixed": 30.0, "color": "#e8e8e8", "grainUm": 40.0}, {"id": "sterling", "name": "Sterling Silver", "family": "precious", "base": "Ag", "comp": {"Ag": 92.5, "Cu": 7.5}, "density": 10.36, "meltC": 893.0, "E": 83.0, "cte": 19.6, "hvFixed": 70.0, "color": "#e2e2e0", "grainUm": 30.0}, {"id": "gold", "name": "24k Gold", "family": "precious", "base": "Au", "comp": {"Au": 99.9}, "density": 19.3, "meltC": 1064.0, "E": 79.0, "cte": 14.2, "hvFixed": 25.0, "color": "#e6b93c", "grainUm": 40.0}, {"id": "stellite", "name": "Stellite 6B / Talonite", "family": "cobalt-alloy", "base": "Co", "comp": {"Co": 59.0, "Cr": 30.0, "W": 4.5, "C": 1.1, "Ni": 2.5}, "density": 8.4, "meltC": 1265.0, "E": 210.0, "cte": 14.0, "hvFixed": 480.0, "color": "#a8acb0", "grainUm": 20.0, "notes": "Cobalt alloy: can't be heat treated, never rusts, wears oddly well."}, {"id": "zirconia", "name": "Zirconia Ceramic", "family": "ceramic", "base": "ceramic", "comp": {"Zr": 74.0, "O": 26.0}, "density": 6.0, "meltC": 2715.0, "E": 200.0, "cte": 10.5, "hvFixed": 1250.0, "kIc": 8.0, "color": "#f1efe9", "grainUm": 0.5, "notes": "Cannot be forged or welded. Sharp, brittle."}, {"id": "obsidian", "name": "Obsidian", "family": "glass", "base": "glass", "comp": {"O": 50.0, "Si": 35.0, "Al": 7.0}, "density": 2.4, "meltC": 900.0, "E": 70.0, "cte": 7.0, "hvFixed": 600.0, "kIc": 0.8, "color": "#141416", "grainUm": 0.0, "notes": "Knapped, not forged. Edge only nanometres wide — and shatters."}]
static var byId = JS.JMap.new(JS.map(MATERIALS, func(m): return [m["id"], m]))

static func getMaterial(id):
	var m = byId.fetch(id)
	if (not JS.t(m)):
		push_error(("Unknown material '" + id + "'"))
		return null
	return m

## Register a player-invented alloy. Any composition is accepted.
static func registerMaterial(m):
	byId.put(m["id"], m)
	var i = JS.findIndex(MATERIALS, func(x): return (x["id"] == m["id"]))
	if (i >= 0.0):
		MATERIALS[int(i)] = m
	else:
		MATERIALS.append(m)
	return m

## Make a new alloy from any chemistry. Base metal is inferred from the largest constituent.
static func customAlloy(id, name_, comp, opts = null):
	if opts == null:
		opts = {}
	var fe = ironBalance(comp)
	var nonFe = [["Ni", JS.nn(JS.at(comp, "Ni"), 0.0)], ["Ti", JS.nn(JS.at(comp, "Ti"), 0.0)], ["Cu", JS.nn(JS.at(comp, "Cu"), 0.0)], ["Ag", JS.nn(JS.at(comp, "Ag"), 0.0)], ["Au", JS.nn(JS.at(comp, "Au"), 0.0)], ["Co", JS.nn(JS.at(comp, "Co"), 0.0)]]
	JS.sort(nonFe, func(a, b): return (b[1] - a[1]))
	var base = ("Fe" if (fe >= nonFe[0][1]) else nonFe[0][0])
	var m = JS.obj([{"id": id, "name": name_, "base": base, "comp": comp, "family": ((("stainless" if ((JS.nn(JS.at(comp, "Cr"), 0.0)) >= 10.5) else "low-alloy")) if (base == "Fe") else ("nickel" if (base == "Ni") else ("titanium" if (base == "Ti") else ("cobalt-alloy" if (base == "Co") else ("copper-alloy" if (base == "Cu") else "precious"))))), "color": JS.nn(JS.at(opts, "color"), "#a0a6ab"), "inclusions": 0.05, "grainUm": 10.0}, opts])
	if ((base != "Fe") and (JS.at(m, "hvFixed") == null)):
		m["hvFixed"] = 120.0
	return registerMaterial(m)

## Iron = 100 − everything else (only meaningful for ferrous materials).
static func ironBalance(comp):
	if (JS.at(comp, "Fe") != null):
		return comp["Fe"]
	var s = 0.0
	for _e3 in JS.iter(JS.o_entries(comp)):
		var k = _e3[0]
		var v = _e3[1]
		if (k != "Fe"):
			s += JS.nn(v, 0.0)
	return maxf(0.0, (100.0 - s))

static func isFerrous(m):
	return (m["base"] == "Fe")

static func isMetal(m):
	return ((m["base"] != "ceramic") and (m["base"] != "glass"))

## Density g/cm³ (derived for steels from heavy alloying).
static func density(m):
	if JS.t(JS.at(m, "density")):
		return m["density"]
	var c = m["comp"]
	return ((((((((7.85 - (0.04 * (JS.nn(JS.at(c, "C"), 0.0)))) - (0.01 * (JS.nn(JS.at(c, "Cr"), 0.0)))) + (0.012 * (JS.nn(JS.at(c, "W"), 0.0)))) + (0.004 * (JS.nn(JS.at(c, "Mo"), 0.0)))) - (0.02 * (JS.nn(JS.at(c, "V"), 0.0)))) + (0.004 * (JS.nn(JS.at(c, "Co"), 0.0)))) - (0.03 * (JS.nn(JS.at(c, "Si"), 0.0)))) - (0.03 * (JS.nn(JS.at(c, "N"), 0.0))))

## Solidus (°C). Steel: Fe–C solidus with alloy depressions; carbon locked in MC carbides doesn't count.
static func solidusC(m):
	if JS.t(JS.at(m, "meltC")):
		return m["meltC"]
	var c = m["comp"]
	var cLocked = minf(JS.nn(JS.at(c, "C"), 0.0), (((((0.176 * (JS.nn(JS.at(c, "V"), 0.0))) * 0.85) + (0.129 * (JS.nn(JS.at(c, "Nb"), 0.0)))) + (0.02 * (JS.nn(JS.at(c, "W"), 0.0)))) + (0.03 * (JS.nn(JS.at(c, "Mo"), 0.0)))))
	var cEff = maxf(0.0, ((JS.nn(JS.at(c, "C"), 0.0)) - cLocked))
	return (((((((((1495.0 - (165.0 * minf(cEff, 2.1))) - (4.0 * (JS.nn(JS.at(c, "Si"), 0.0)))) - (2.0 * (JS.nn(JS.at(c, "Mn"), 0.0)))) - (1.5 * (JS.nn(JS.at(c, "Cr"), 0.0)))) - (3.0 * (JS.nn(JS.at(c, "Ni"), 0.0)))) - (6.0 * (JS.nn(JS.at(c, "W"), 0.0)))) - (6.0 * (JS.nn(JS.at(c, "Mo"), 0.0)))) - (400.0 * (JS.nn(JS.at(c, "P"), 0.0)))) - (600.0 * (JS.nn(JS.at(c, "S"), 0.0))))

## Grain-boundary burning starts this far below solidus.
static func burnC(m):
	return (solidusC(m) - 40.0)

static func youngsGPa(m):
	if JS.t(JS.at(m, "E")):
		return m["E"]
	if isAustenitic(m["comp"]):
		return 193.0
	return ((207.0 + (0.4 * (JS.nn(JS.at(m["comp"], "Co"), 0.0)))) + (0.3 * (JS.nn(JS.at(m["comp"], "W"), 0.0))))

## Thermal expansion 1e-6/K.
static func cte(m):
	if JS.t(JS.at(m, "cte")):
		return m["cte"]
	if isAustenitic(m["comp"]):
		return 17.2
	return maxf(10.2, ((12.2 - (0.12 * (JS.nn(JS.at(m["comp"], "Cr"), 0.0)))) - (0.3 * (JS.nn(JS.at(m["comp"], "C"), 0.0)))))

## Austenitic at room temperature (304, 316, H1): Schaeffler-style nickel/chromium equivalents.
static func isAustenitic(c):
	var niEq = ((((JS.nn(JS.at(c, "Ni"), 0.0)) + (30.0 * (JS.nn(JS.at(c, "C"), 0.0)))) + (0.5 * (JS.nn(JS.at(c, "Mn"), 0.0)))) + (25.0 * (JS.nn(JS.at(c, "N"), 0.0))))
	var crEq = (((JS.nn(JS.at(c, "Cr"), 0.0)) + (JS.nn(JS.at(c, "Mo"), 0.0))) + (1.5 * (JS.nn(JS.at(c, "Si"), 0.0))))
	return ((((niEq > 8.0) and (crEq > 14.0)) and ((JS.nn(JS.at(c, "C"), 0.0)) < 0.25)) and (niEq > ((0.6 * crEq) - 4.0)))

## Forging window for steels and other forgeable metals (°C).
static func forgingWindow(m):
	if (not isMetal(m)):
		return {"min": NAN, "max": NAN, "forgeable": false}
	if (m["base"] == "Fe"):
		var c = m["comp"]
		var min_ = (((800.0 + (12.0 * (JS.nn(JS.at(c, "Cr"), 0.0)))) + (6.0 * ((((JS.nn(JS.at(c, "V"), 0.0)) + (JS.nn(JS.at(c, "Mo"), 0.0))) + (JS.nn(JS.at(c, "W"), 0.0)))))) + (4.0 * (JS.nn(JS.at(c, "Co"), 0.0))))
		var max_ = minf((burnC(m) - 110.0), 1205.0)
		return {"min": floorf(min_ + 0.5), "max": floorf(max_ + 0.5), "forgeable": (max_ > (min_ + 40.0))}
	var melt = solidusC(m)
	var _s4 = m["base"]
	if _s4 == "Ti":
		return {"min": 760.0, "max": 980.0, "forgeable": true}
	elif _s4 == "Ni":
		return {"min": 870.0, "max": 1250.0, "forgeable": true}
	elif _s4 == "Co":
		return {"min": 1100.0, "max": 1180.0, "forgeable": false}
	else:
		return {"min": floorf((0.45 * melt) + 0.5), "max": floorf((0.85 * melt) + 0.5), "forgeable": true}

# ---- metallurgy ----

static func g(c, e):
	return JS.nn(JS.at(c, e), 0.0)
static var HRC_HV = [[(-20.0), 100.0], [0.0, 200.0], [10.0, 205.0], [20.0, 238.0], [30.0, 302.0], [40.0, 392.0], [45.0, 446.0], [50.0, 513.0], [55.0, 595.0], [58.0, 653.0], [60.0, 697.0], [62.0, 746.0], [64.0, 800.0], [66.0, 865.0], [68.0, 940.0], [70.0, 1076.0], [72.0, 1200.0]]

static func _make_HV_HRC():
	var _f6 = func(_p5):
		var a = _p5[0]
		var b = _p5[1]
		return [b, a]
	return JS.map(HRC_HV, _f6)
static var HV_HRC = _make_HV_HRC()

static func hvFromHrc(hrc):
	return interp(HRC_HV, hrc)

static func hrcFromHv(hv):
	return interp(HV_HRC, hv)

## Ultimate tensile strength (MPa) ≈ 3.2 × HV; yield ratio depends on structure.
static func utsFromHv(hv):
	return (3.2 * hv)

static func criticalTemps(c):
	var C = g(c, "C")
	var ac1 = (((((727.0 - (10.7 * g(c, "Mn"))) - (16.9 * g(c, "Ni"))) + (29.1 * g(c, "Si"))) + (16.9 * g(c, "Cr"))) + (6.38 * g(c, "W")))
	var ac3 = ((((((910.0 - (203.0 * sqrt(minf(C, 0.77)))) - (15.2 * g(c, "Ni"))) + (44.7 * g(c, "Si"))) + (104.0 * g(c, "V"))) + (31.5 * g(c, "Mo"))) + (13.1 * g(c, "W")))
	var cM = minf(C, 1.3)
	var acm = ((727.0 + ((((cM - 0.77)) * ((1148.0 - 727.0))) / ((2.11 - 0.77)))) if (C > 0.77) else ac3)
	return {"ac1": ac1, "ac3": maxf(ac3, (ac1 + 5.0)), "acm": acm, "upper": (acm if (C > 0.77) else maxf(ac3, (ac1 + 5.0)))}

## Carbon soluble in austenite at T for (near) plain steel, the Acm line.
static func carbonSolubility(T):
	return ((0.02 if (T < 727.0) else (0.77 + (((((T - 727.0)) * ((2.11 - 0.77)))) / ((1148.0 - 727.0))))))

## Partition carbon/nitrogen between carbides and matrix.
## @param T austenitizing temperature, or null for the annealed (spheroidized) state.
static func solutionState(c, T, pm = null):
	if pm == null:
		pm = false
	var C = [g(c, "C")]
	var N = [g(c, "N")]
	var ret = {"Cr": g(c, "Cr"), "Mo": g(c, "Mo"), "V": g(c, "V"), "W": g(c, "W"), "Nb": g(c, "Nb"), "Ti": g(c, "Ti")}
	var mass = {"M3C": 0.0, "CrC": 0.0, "MC": 0.0, "M6C": 0.0, "MN": 0.0, "CrN": 0.0}
	var take = func(el, perUnitC, frac_, phase, isN = null):
		if isN == null:
			isN = false
		var pool = (N[0] if isN else C[0])
		var metal = minf((JS.at(ret, el) * frac_), (pool / perUnitC))
		if (metal <= 0.0):
			return
		var x = (metal * perUnitC)
		if isN:
			N[0] -= x
		else:
			C[0] -= x
		ret[el] -= metal
		mass[phase] += (metal + x)
	var dis = func(on, full): return ((0.0 if (T == null) else smoothstep_(on, full, T)))
	var fMC = (1.0 - (0.5 * dis.call(1100.0, 1350.0)))
	var fNb = 1.0
	var fM6C = (1.0 - dis.call(1000.0, 1290.0))
	var fCr = (1.0 - dis.call(900.0, 1260.0))
	take.call("Nb", 0.15, fNb, "MN", true)
	take.call("V", 0.27, (0.9 * fMC), "MN", true)
	if (ret["Cr"] > 10.0):
		take.call("Cr", 0.135, (0.3 * fCr), "CrN", true)
	take.call("Nb", 0.129, fNb, "MC")
	take.call("Ti", 0.25, fNb, "MC")
	take.call("V", 0.2, (0.75 * fMC), "MC")
	take.call("W", 0.033, (0.6 * fM6C), "M6C")
	take.call("Mo", 0.0625, (0.5 * fM6C), "M6C")
	var crTot = g(c, "Cr")
	if (crTot > 3.0):
		var cap = (0.02 if (T == null) else (0.02 + ((maxf(0.0, (T - 900.0)) * 0.004) * ((12.0 / crTot)))))
		if (C[0] > cap):
			var crNeeded = (((C[0] - cap)) / 0.099)
			var crUsed = minf(crNeeded, (ret["Cr"] * 0.85))
			mass["CrC"] += (crUsed * 1.099)
			C[0] -= (crUsed * 0.099)
			ret["Cr"] -= crUsed
	var sCap = (0.02 if (T == null) else maxf(0.02, (carbonSolubility(T) - (0.35 * minf(crTot, 3.0)))))
	if (C[0] > sCap):
		mass["M3C"] += (((C[0] - sCap)) * 15.0)
		C[0] = sCap
	var vol = {"M3C": (mass["M3C"] * ((7.8 / 7.7))), "CrC": (mass["CrC"] * ((7.8 / 6.9))), "MC": (mass["MC"] * ((7.8 / 5.9))), "M6C": (mass["M6C"] * ((7.8 / 9.5))), "MN": (mass["MN"] * ((7.8 / 6.1))), "CrN": (mass["CrN"] * ((7.8 / 6.1)))}
	var total = (((((vol["M3C"] + vol["CrC"]) + vol["MC"]) + vol["M6C"]) + vol["MN"]) + vol["CrN"])
	var sizeUm = (0.3 if (total < 0.5) else ((1.2 + (0.04 * total)) if pm else ((1.0 + (0.45 * (((vol["CrC"] + vol["MC"]) + vol["M6C"])))) + (0.05 * vol["M3C"]))))
	var sol = JS.obj([c, {"C": C[0], "N": N[0], "Cr": ret["Cr"], "Mo": ret["Mo"], "V": ret["V"], "W": ret["W"], "Nb": ret["Nb"], "Ti": ret["Ti"]}])
	return {"sol": sol, "carbides": JS.obj([vol, {"total": total, "sizeUm": sizeUm}])}

## Martensite start temperature (Andrews linear), using dissolved elements.
static func msTemp(sol):
	var C = (g(sol, "C") + (0.85 * g(sol, "N")))
	var Cr = g(sol, "Cr")
	var crTerm = ((12.1 * minf(Cr, 3.0)) + (5.0 * maxf(0.0, (Cr - 3.0))))
	return (((((((539.0 - (423.0 * C)) - (30.4 * g(sol, "Mn"))) - (17.7 * g(sol, "Ni"))) - crTerm) - (7.5 * g(sol, "Mo"))) + (10.0 * g(sol, "Co"))) - (7.5 * g(sol, "Si")))

## Koistinen–Marburger martensite fraction after cooling to Tq.
static func martensiteFraction(ms, tq):
	return ((0.0 if (ms <= tq) else (1.0 - exp(((-0.011) * ((ms - tq)))))))

## Fresh martensite hardness from interstitials in solution (fit to classic Krauss data).
static func martensiteHRC(sol):
	var cEq = (g(sol, "C") + (0.8 * g(sol, "N")))
	return (minf(68.5, (67.0 - (45.0 * exp(((-cEq) / 0.2))))) + (0.15 * g(sol, "Co")))

## Fine pearlite / bainite hardness when the quench was too slow.
static func pearliteHRC(C):
	return clamp_((12.0 + (30.0 * minf(C, 0.9))), 5.0, 40.0)

static func idealDiameterInch(sol, grainUm):
	var C = (g(sol, "C") + (0.8 * g(sol, "N")))
	var Cr = g(sol, "Cr")
	return (((((((((((0.16 * sqrt(maxf(C, 0.05))) * ((1.0 + (2.5 * g(sol, "Mn"))))) * ((1.0 + (0.7 * g(sol, "Si"))))) * ((1.0 + (0.36 * g(sol, "Ni"))))) * (((1.0 + (2.16 * minf(Cr, 1.75))) + (0.6 * maxf(0.0, (Cr - 1.75)))))) * ((1.0 + (3.0 * g(sol, "Mo"))))) * ((1.0 + (1.73 * g(sol, "V"))))) * ((1.0 + (0.5 * g(sol, "W"))))) * ((1.0 + (0.3 * g(sol, "Cu"))))) * pow((maxf(grainUm, 3.0) / 10.0), 0.2)))

## Pearlite-nose time (s): how long the steel can take to cool past ~550 °C and
## still make martensite. Scales with hardenability. Calibrated so 3 mm 1095
## hardens in medium oil but 6 mm doesn't in fast oil, canola fails 3 mm 1084,
## and A2/D2 air-harden (KSN quench-oil tests).
static func noseTimeS(DI):
	var r = (DI / 0.35)
	return ((1.45 * r) * ((1.0 + pow(((r / 8.0)), 2.0))))

## Time (s) for a section of thickness t (mm) to cool through the nose, given h (kW/m²K).
static func coolingTimeS(tMm, hKW):
	return (((((3600000.0 * ((tMm / 1000.0)))) / (((2.0 * hKW) * 1000.0))) * 1.2) + ((0.01 * tMm) * tMm))

## Fraction of a section that becomes martensite (vs. pearlite/bainite).
static func hardenedFraction(tMm, hKW, DI):
	var crit = (1.3 * noseTimeS(DI))
	return (1.0 - smoothstep_((0.9 * crit), (1.6 * crit), coolingTimeS(tMm, hKW)))

## Equilibrium austenite grain size at T (µm). Each steel has a grain-coarsening
## temperature Tc (just above its proper austenitising temperature, where pinning
## carbides start dissolving); grain explodes above it. Calibrated on KSN's Caldie
## data: 11 µm at the right temperature, 16 µm at +30 °C, 45 µm at +55 °C.
static func grainTargetUm(T, coarsenC):
	return minf(300.0, maxf(4.0, (9.0 * exp((((T - coarsenC)) / 35.0)))))

## Grow grain toward target over `seconds` (never shrinks — only recrystallisation refines).
static func growGrain(d, T, seconds, coarsenC):
	var target = grainTargetUm(T, coarsenC)
	if (target <= d):
		return d
	return (d + (((target - d)) * ((1.0 - exp(((-seconds) / 240.0))))))

static func grainToughnessFactor(d):
	return interp([[3.0, 1.2], [5.0, 1.15], [8.0, 1.07], [11.0, 1.0], [16.0, 0.84], [25.0, 0.55], [45.0, 0.24], [100.0, 0.1], [300.0, 0.05]], d)

static func hollomonJaffe(tempC, totalHours):
	return (toK(tempC) * ((20.0 + (log(maxf(totalHours, 0.05)) / log(10.0)))))

## Hardness loss of martensite for a temper parameter P (calibrated on 52100 + MagnaCut).
static func temperLoss(P):
	return (maxf(0.0, (0.0016 * ((P - 7500.0)))) + (1.2e-7 * pow(maxf(0.0, (P - 10000.0)), 2.0)))

## Secondary hardening from Mo/W/V/Cr in solution, peaking near 530 °C.
static func secondaryHardening(sol, tempC):
	var A = (((((5.0 * g(sol, "Mo")) + (2.5 * g(sol, "W"))) + (8.0 * g(sol, "V"))) + (1.0 * maxf(0.0, (g(sol, "Cr") - 3.0)))) + (0.4 * g(sol, "Co")))
	return (minf(A, 22.0) * gauss(tempC, 530.0, 45.0))

## Temperature at which retained austenite transforms during tempering.
static func raTransformC(sol):
	return minf(520.0, (205.0 + (25.0 * ((((g(sol, "Cr") + g(sol, "Mo")) + (2.0 * g(sol, "V"))) + g(sol, "W"))))))

## Tempered-martensite-embrittlement severity 0..1 (band ~230–370 °C, shifted up by Si).
static func tmeSeverity(tempC, sol):
	return gauss(tempC, (300.0 + (40.0 * minf(g(sol, "Si"), 2.0))), 40.0)

static func baseToughnessFtLb(hrc, carbideVol, pm):
	var k = (0.1 if pm else 0.13)
	return ((40.0 * exp(((-0.15) * ((hrc - 60.0))))) * exp(((-k) * carbideVol)))

## Carbide volume that hurts toughness: fine cementite counts ~30%.
static func crackingCarbideVol(k):
	return (k["total"] - (0.7 * k["M3C"]))

## Fracture toughness MPa·√m from Charpy-style toughness (game fit, U).
static func kIcFromFtLb(t):
	return (5.5 * pow(maxf(t, 0.05), 0.6))

## Pitting resistance equivalent number from what's dissolved in the matrix.
static func pren(sol):
	return ((g(sol, "Cr") + (2.0 * g(sol, "Mo"))) + (10.0 * g(sol, "N")))

## 0 (rusts overnight) .. 10 (essentially rust-proof).
static func corrosionScore(sol, austenitic = null, nonFerrous = null):
	if austenitic == null:
		austenitic = false
	if nonFerrous == null:
		nonFerrous = false
	if nonFerrous:
		return 9.5
	var p = pren(sol)
	var s = clamp_((((p - 9.5)) / 0.6), 0.0, 10.0)
	return (maxf(s, 9.0) if austenitic else s)

static func catraTcc(hrc, edgeAngleInclusive, k):
	var tcc = (((((((((-157.0) + (15.8 * hrc)) - (17.8 * edgeAngleInclusive)) + (11.2 * k["CrC"])) + (26.2 * k["MC"])) + (9.5 * k["M6C"])) + (20.9 * k["MN"])) + (19.4 * k["CrN"])) + (5.0 * k["M3C"]))
	return maxf(5.0, tcc)

## Carbon diffusion coefficient in austenite, m²/s (D0 2.3e-5, Q 148 kJ/mol).
static func carbonDiffusivity(T):
	return (0.000023 * exp(((-148000.0) / ((8.314 * toK(T))))))

# ---- joining ----

static func hasCr(m):
	return ((JS.nn(JS.at(m["comp"], "Cr"), 0.0)) >= 10.5)

static func has(m, el, min_):
	return ((JS.nn(JS.at(m["comp"], el), 0.0)) >= min_)

static func analyzeJoin(a, b):
	var warnings = []
	var res = {"method": "forge-weld", "window": {"min": 0.0, "max": 0.0}, "needsInert": false, "intermetallic": 0.0, "liquidPhaseC": null, "cteMismatch": absf((cte(a) - cte(b))), "warnings": warnings}
	if ((not isMetal(a)) or (not isMetal(b))):
		res["method"] = "impossible"
		res["window"] = {"min": 1.0, "max": 0.0}
		warnings.append(((a["name"] if (not isMetal(a)) else b["name"]) + " is not a metal — it cannot bond in a billet and will crack or melt out."))
		return res
	var ferrousA = (a["base"] == "Fe")
	var ferrousB = (b["base"] == "Fe")
	var lowMelt = minf(solidusC(a), solidusC(b))
	if (ferrousA and ferrousB):
		var max_ = (minf(burnC(a), burnC(b)) - 15.0)
		var min_ = maxf(1120.0, (max_ - 140.0))
		res["window"] = {"min": min_, "max": max_}
		if (hasCr(a) or hasCr(b)):
			res["needsInert"] = true
			warnings.append("Chromium oxide won't flux away — weld stainless in a sealed canister or inert gas.")
	elif (ferrousA != ferrousB):
		var other = (b if ferrousA else a)
		var steel_ = (a if ferrousA else b)
		var _s7 = other["base"]
		if _s7 == "Ni":
			res["window"] = {"min": 1150.0, "max": (minf(burnC(steel_), (solidusC(other) - 60.0)) - 15.0)}
		elif _s7 == "Ti":
			res["intermetallic"] = 0.95
			res["needsInert"] = true
			res["window"] = {"min": 850.0, "max": 1000.0}
			warnings.append("Titanium + iron forms brittle FeTi/Fe₂Ti at the interface — the bond will be glass-weak.")
		elif _s7 == "Cu" or _s7 == "Ag" or _s7 == "Au":
			res["liquidPhaseC"] = solidusC(other)
			res["window"] = {"min": floorf((0.6 * solidusC(other)) + 0.5), "max": floorf((solidusC(other) - 80.0) + 0.5)}
			warnings.append((other["name"] + " melts at " + JS.s(floorf(solidusC(other) + 0.5)) + " °C, below steel's welding heat: at weld heat it runs into the steel's grain boundaries (liquid-metal embrittlement). Below it, the bond is weak."))
		elif _s7 == "Co":
			res["window"] = {"min": 1150.0, "max": minf(burnC(steel_), (solidusC(other) - 40.0))}
			res["intermetallic"] = 0.3
			warnings.append("Cobalt alloys are cast, not forged — expect cracking under the hammer.")
	else:
		res["method"] = "diffusion-bond"
		var max_ = (lowMelt - 60.0)
		var min_ = floorf(((0.72 * ((lowMelt + 273.0))) - 273.0) + 0.5)
		var cuAg = ((has(a, "Cu", 5.0) and has(b, "Ag", 5.0)) or (has(b, "Cu", 5.0) and has(a, "Ag", 5.0)))
		if cuAg:
			max_ = minf(max_, (779.0 - 25.0))
			res["liquidPhaseC"] = 779.0
			warnings.append("Copper + silver melt together at 779 °C (eutectic) — stay well under it.")
		if (((a["base"] == "Ti")) != ((b["base"] == "Ti"))):
			res["intermetallic"] = maxf(res["intermetallic"], 0.8)
			warnings.append("Titanium forms brittle intermetallics with copper/nickel/silver.")
		if ((a["base"] == "Ti") or (b["base"] == "Ti")):
			res["needsInert"] = true
			if ((a["base"] == "Ti") and (b["base"] == "Ti")):
				min_ = 850.0
				max_ = 1000.0
		if (min_ > max_):
			min_ = (max_ - 40.0)
		res["window"] = {"min": min_, "max": max_}
	var fa = forgingWindow(a)
	var fb = forgingWindow(b)
	if (not fa["forgeable"]):
		warnings.append((a["name"] + " can't really be forged."))
	if ((not is_same(b, a)) and (not fb["forgeable"])):
		warnings.append((b["name"] + " can't really be forged."))
	if (res["cteMismatch"] > 4.0):
		warnings.append(("Big expansion mismatch (" + JS.fixed(res["cteMismatch"], 1.0) + "×10⁻⁶/K) — layers fight each other when cooling."))
	if (res["window"]["min"] >= res["window"]["max"]):
		res["method"] = "impossible"
	return res

## Deterministic bond quality model; caller adds randomness.
static func bondQuality(j, p, noise = null):
	if noise == null:
		noise = 0.0
	if ((((j["method"] == "impossible") and (j["window"]["min"] >= j["window"]["max"])) and (j["intermetallic"] == 0.0)) and (JS.at(j, "liquidPhaseC") == null)):
		return {"quality": 0.0, "inclusionFrac": 1.0, "overheated": (p["tempC"] > j["window"]["max"]), "liquidAttack": false}
	var _t8 = j["window"]
	var min_ = JS.at(_t8, "min")
	var max_ = JS.at(_t8, "max")
	var tFactor = (smoothstep_((min_ - 90.0), min_, p["tempC"]) * ((1.0 - smoothstep_(max_, (max_ + 60.0), p["tempC"]))))
	var time = smoothstep_(0.0, (2400.0 if (j["method"] == "diffusion-bond") else 25.0), p["seconds"])
	var press = (0.7 + (0.3 * p["pressure"]))
	var atm = null
	var _s9 = p["atmosphere"]
	if _s9 == "open":
		atm = (0.12 if j["needsInert"] else 0.45)
	elif _s9 == "flux":
		atm = (0.3 if j["needsInert"] else 0.95)
	elif _s9 == "canister":
		atm = 1.0
	elif _s9 == "inert":
		atm = 1.0
	var clean = (0.55 + (0.45 * p["cleanliness"]))
	var q = ((((tFactor * time) * press) * atm) * clean)
	q *= (1.0 - (0.85 * j["intermetallic"]))
	var liquidAttack = ((JS.at(j, "liquidPhaseC") != null) and (p["tempC"] >= j["liquidPhaseC"]))
	if liquidAttack:
		q *= 0.15
	q = clamp_((q + (noise * ((1.0 - (0.7 * p["skill"]))))))
	var inclusionFrac = (clamp_(((((1.0 - atm)) * 0.6) + (((1.0 - p["cleanliness"])) * 0.4))) * ((1.0 - (0.5 * p["pressure"]))))
	return {"quality": q, "inclusionFrac": inclusionFrac, "overheated": (p["tempC"] > (max_ + 20.0)), "liquidAttack": liquidAttack}

# ---- patterns ----
static var PATTERNS = {"mono": {"name": "Mono-steel", "how": "Single bar, no pattern.", "toughness": 1.0, "minLayers": 1.0}, "random": {"name": "Random", "how": "Stack, weld, fold or cut-and-restack; grinding the bevel reveals natural waviness.", "toughness": 1.0, "minLayers": 3.0}, "ladder": {"name": "Ladder", "how": "Press grooves ~2× finished thickness deep (or grind ~⅓ bar) across the bar, forge flat.", "toughness": 0.93, "minLayers": 20.0}, "raindrop": {"name": "Raindrop", "how": "Drill or press dimples in a grid, then forge flat.", "toughness": 0.95, "minLayers": 20.0}, "twist": {"name": "Twist", "how": "Square the bar, knock corners off, twist near welding heat; each turn centres a star.", "toughness": 0.97, "minLayers": 10.0}, "ws": {"name": "W's", "how": "Weld, rotate 90°, draw, cut, restack, weld — repeat.", "toughness": 1.0, "minLayers": 10.0}, "feather": {"name": "Feather", "how": "W's billet split down the middle with a wedge and forged closed.", "toughness": 0.95, "minLayers": 50.0}, "chevron": {"name": "Chevron", "how": "Two bars twisted in opposite directions, welded side by side.", "toughness": 0.94, "minLayers": 10.0}, "basketweave": {"name": "Basket Weave", "how": "Quarter a 5–9 layer billet, restack with alternating orientation.", "toughness": 0.95, "minLayers": 5.0}, "mosaic": {"name": "Mosaic", "how": "Tile 16–64 pattern pieces in a grid, weld in a can or with flux.", "toughness": 0.9, "minLayers": 16.0}, "explosion": {"name": "Explosion", "how": "Raindrop variant with radial cuts — bursts of layers.", "toughness": 0.92, "minLayers": 50.0}, "turkish": {"name": "Turkish Twist", "how": "Several twisted rods of alternate direction welded together.", "toughness": 0.93, "minLayers": 10.0}, "accordion": {"name": "Accordion", "how": "Saw alternating triangles, flatten at welding heat.", "toughness": 0.94, "minLayers": 20.0}, "canister": {"name": "Canister / Powder", "how": "Pack a sealed can with powder, chain or bearings; forge solid.", "toughness": 0.95, "minLayers": 1.0}, "mokume": {"name": "Mokume-gane", "how": "Diffusion-bonded non-ferrous stack, carved and flattened like raindrop.", "toughness": 1.0, "minLayers": 3.0}, "wootz": {"name": "Wootz", "how": "Grown, not welded: carbide bands appear after cycling below Acm.", "toughness": 0.9, "minLayers": 1.0}}

## L = L0 × Π mᵢ (folding is m = 2).
static func layerCount(initial, restacks):
	return JS.reduce(restacks, func(n, m): return (n * m), initial)

static func frac(x):
	return (x - floorf(x))

static func tri(x):
	return (absf((frac(x) - 0.5)) * 2.0)

static func hash_(x, y):
	var s = (sin(((x * 127.1) + (y * 311.7))) * 43758.5453)
	return (s - floorf(s))

static func vnoise(x, y):
	var xi = floorf(x)
	var yi = floorf(y)
	var xf = (x - xi)
	var yf = (y - yi)
	var u = ((xf * xf) * ((3.0 - (2.0 * xf))))
	var v = ((yf * yf) * ((3.0 - (2.0 * yf))))
	var a = hash_(xi, yi)
	var b = hash_((xi + 1.0), yi)
	var c = hash_(xi, (yi + 1.0))
	var d = hash_((xi + 1.0), (yi + 1.0))
	return (((a + (((b - a)) * u)) + (((c - a)) * v)) + ((((((a - b) - c) + d)) * u) * v))

static func patternCoord(p, u, v):
	var base = patternCoordBase(p, u, v)
	var d = JS.nn(JS.at(p, "drift"), 0.0)
	if ((not JS.t(d)) or (p["kind"] == "mono")):
		return base
	var s0 = JS.nn(JS.at(p, "seed"), 0.0)
	var step = floorf(((u * 5.0) + (vnoise(s0, 3.1) * 3.0)))
	return (base + (d * ((((0.06 * sin(((u * 7.0) + s0))) + (0.05 * ((vnoise(((u * 4.0) + s0), (v * 2.0)) - 0.5)))) + (0.03 * ((1.0 if JS.t(fmod(step, 2.0)) else (-1.0))))))))

static func patternCoordBase(p, u, v):
	var f = JS.nn(JS.at(p, "frequency"), 6.0)
	var A = JS.nn(JS.at(p, "amplitude"), 0.5)
	var s0 = JS.nn(JS.at(p, "seed"), 0.0)
	var n = func(k): return vnoise(((u * k) + s0), (((v * k) * 0.6) + (s0 * 1.7)))
	var _s10 = p["kind"]
	if _s10 == "mono":
		return 0.0
	elif _s10 == "random":
		return ((v + ((0.06 * A) * ((n.call(9.0) - 0.5)))) + (0.02 * ((n.call(23.0) - 0.5))))
	elif _s10 == "ladder":
		return (v + ((0.12 * A) * pow(((1.0 - tri((u * f)))), 2.0)))
	elif _s10 == "raindrop" or _s10 == "mokume":
		var gx = ((u * f) * 2.4)
		var gy = ((v * f) * 0.8)
		var dx = (frac(gx) - 0.5)
		var dy = (frac((gy + (0.5 * (fmod(floorf(gx), 2.0))))) - 0.5)
		var r = sqrt(((dx * dx) + (dy * dy)))
		return ((v + (((0.12 * A) * maxf(0.0, (0.45 - r))) * 3.0)) + (((0.03 * ((n.call(5.0) - 0.5))) if (p["kind"] == "mokume") else (0.01 * ((n.call(20.0) - 0.5))))))
	elif _s10 == "explosion":
		var gx = ((u * f) * 1.5)
		var cx = (floorf(gx) + 0.5)
		var dx = (gx - cx)
		var dy = (((v - 0.5)) * 2.0)
		var ang = atan2(dy, dx)
		return ((sqrt(((dx * dx) + (dy * dy))) * 0.5) + ((0.08 * A) * sin((ang * 9.0))))
	elif _s10 == "twist":
		return (frac(((((v - 0.5)) * 0.6) + ((u * f) * 0.5))) + (((0.25 * A) * absf(sin(((PI * ((v - 0.5))) * 2.0)))) * tri(((u * f) * 0.5))))
	elif _s10 == "turkish":
		var band = floorf((v * 4.0))
		var dir = (1.0 if (fmod(band, 2.0) == 0.0) else (-1.0))
		return (frac((((dir * ((frac((v * 4.0)) - 0.5))) * 0.6) + ((u * f) * 0.5))) + (band * 0.37))
	elif _s10 == "chevron":
		var dir = (1.0 if (v < 0.5) else (-1.0))
		return frac((((dir * ((v - 0.5))) * 0.8) + ((u * f) * 0.4)))
	elif _s10 == "ws":
		return ((v + ((0.3 * A) * tri((((u * f) * 1.5) + (v * 0.2))))) + (0.015 * ((n.call(15.0) - 0.5))))
	elif _s10 == "feather":
		return (((absf((v - 0.5)) * 2.0) + (((0.5 * A) * tri((u * f))) * ((1.0 - absf((v - 0.5)))))) + (0.01 * ((n.call(30.0) - 0.5))))
	elif _s10 == "basketweave":
		var cx = floorf((u * f))
		var cy = floorf((v * 3.0))
		return ((frac((u * f)) * 0.3) if (fmod(((cx + cy)), 2.0) == 0.0) else ((frac((v * 3.0)) * 0.3) + 0.5))
	elif _s10 == "mosaic":
		var cx = (frac(((u * f) * 1.2)) - 0.5)
		var cy = (frac((v * 4.0)) - 0.5)
		return ((maxf(absf(cx), absf(cy)) * 0.6) + (0.2 * (fmod(floorf(((u * f) * 1.2)), 2.0))))
	elif _s10 == "accordion":
		return (v + (((0.18 * A) * tri(((u * f) * 2.0))) * ((1.0 if (v < 0.5) else (-1.0)))))
	elif _s10 == "canister":
		return ((n.call(14.0) * 0.6) + (n.call(40.0) * 0.25))
	elif _s10 == "wootz":
		return (((v * 0.3) + (0.5 * n.call(8.0))) + (0.25 * n.call(25.0)))

## 0 (black) .. 1 (bright) after etch. Ni/Cr brighten, Mn darkens; carbon is ignored (it equalises).
static func etchTone(m):
	if (m["base"] != "Fe"):
		return (1.0 if (m["base"] == "Ni") else 0.85)
	var c = m["comp"]
	if ((JS.nn(JS.at(c, "Cr"), 0.0)) >= 10.5):
		return (0.8 + (0.01 * minf(JS.nn(JS.at(c, "Ni"), 0.0), 10.0)))
	return clamp_(((((0.42 + (0.17 * (JS.nn(JS.at(c, "Ni"), 0.0)))) - (0.15 * (JS.nn(JS.at(c, "Mn"), 0.0)))) + (0.02 * (JS.nn(JS.at(c, "Cr"), 0.0)))) - (0.4 * (JS.nn(JS.at(c, "P"), 0.0)))))

static func hex(r, g_, b):
	return ("#" + JS.join(JS.map([r, g_, b], func(x): return JS.radix(floorf(clamp_(x, 0.0, 255.0) + 0.5), 16.0).lpad(int(2.0), "0")), ""))

static func parse(h):
	return JS.map([1.0, 3.0, 5.0], func(i): return JS.parse_int(JS.sslice(h, i, (i + 2.0)), 16.0))

static func mix(a, b, t):
	var x = parse(a)
	var y = parse(b)
	return hex((x[0] + (((y[0] - x[0])) * t)), (x[1] + (((y[1] - x[1])) * t)), (x[2] + (((y[2] - x[2])) * t)))
## Temper / heat colours of carbon steel (West Yorkshire Steel table). Stainless needs ~+250 °C.
static var HEAT_COLORS = [[190.0, "#b9bcc0"], [210.0, "#e8dca0"], [220.0, "#d9c27a"], [240.0, "#c9a15a"], [255.0, "#a8743f"], [270.0, "#7a3f6e"], [290.0, "#2f3f8f"], [310.0, "#5a86c4"], [320.0, "#7c8fa3"], [360.0, "#8a9298"]]

static func heatColor(tempC, stainless):
	var t = ((tempC - 250.0) if stainless else tempC)
	if (t < HEAT_COLORS[0][0]):
		return HEAT_COLORS[0][1]
	if true:
		var i = 1.0
		while (i < float(HEAT_COLORS.size())):
			if (t <= HEAT_COLORS[int(i)][0]):
				var _t11 = HEAT_COLORS[int((i - 1.0))]
				var t0 = _t11[0]
				var c0 = _t11[1]
				var _t12 = HEAT_COLORS[int(i)]
				var t1 = _t12[0]
				var c1 = _t12[1]
				return mix(c0, c1, (((t - t0)) / ((t1 - t0))))
			i += 1.0
	return HEAT_COLORS[int((float(HEAT_COLORS.size()) - 1.0))][1]
## Titanium anodizing: ~2.5 nm oxide per volt; colour table 10–120 V.
static var ANODIZE = [[0.0, "#a7a49e"], [10.0, "#9c7a4a"], [20.0, "#6b3f8f"], [30.0, "#2a4fb0"], [45.0, "#6aa8e0"], [60.0, "#c9d65a"], [75.0, "#d9b23c"], [90.0, "#c2367f"], [110.0, "#3fc2c9"], [120.0, "#4fbf6a"]]

static func anodizeColor(volts, alloyed):
	var v = (volts + ((6.0 if alloyed else 0.0)))
	if true:
		var i = 1.0
		while (i < float(ANODIZE.size())):
			if (v <= ANODIZE[int(i)][0]):
				var _t13 = ANODIZE[int((i - 1.0))]
				var v0 = _t13[0]
				var c0 = _t13[1]
				var _t14 = ANODIZE[int(i)]
				var v1 = _t14[0]
				var c1 = _t14[1]
				return mix(c0, c1, (((v - v0)) / ((v1 - v0))))
			i += 1.0
	return ANODIZE[int((float(ANODIZE.size()) - 1.0))][1]
static var PATINA = {"copper": "#6e2f1c", "brass": "#8a6a2a", "bronze": "#5c3d22", "nickelsilver": "#b9b8b0", "shakudo": "#1b1f2e", "shibuichi": "#6f7a6c", "silver": "#e6e6e6", "sterling": "#9a9a96", "gold": "#e6b93c"}

## Final colour of one material's layer under a finish.
static func layerColor(materialId, f):
	var m = getMaterial(materialId)
	var col = m["color"]
	if (m["base"] == "Fe"):
		var tone = etchTone(m)
		var depth = (0.0 if (f["etchant"] == "none") else (clamp_(f["etchDepth"]) * ((1.25 if (f["etchant"] == "coffee") else (0.9 if (f["etchant"] == "muriatic") else 1.0)))))
		var dark = ("#141210" if (f["etchant"] == "coffee") else "#202326")
		col = mix(m["color"], dark, clamp_(((depth * ((1.0 - tone))) * 1.5)))
		if (f["etchant"] != "none"):
			col = mix(col, "#eef1f3", clamp_(((depth * tone) * 0.6)))
		if JS.t(JS.at(f, "heatColorC")):
			col = mix(col, heatColor(f["heatColorC"], ((JS.nn(JS.at(m["comp"], "Cr"), 0.0)) >= 10.5)), 0.75)
		if JS.t(JS.at(f, "kurouchi")):
			col = mix(col, "#1a1c1f", 0.85)
	elif (m["base"] == "Ti"):
		if JS.t(JS.at(f, "anodizeV")):
			col = anodizeColor(f["anodizeV"], ((JS.nn(JS.at(m["comp"], "Al"), 0.0)) > 1.0))
		elif JS.t(JS.at(f, "heatColorC")):
			col = anodizeColor(interp([[300.0, 5.0], [500.0, 20.0], [700.0, 45.0], [850.0, 80.0]], f["heatColorC"]), ((JS.nn(JS.at(m["comp"], "Al"), 0.0)) > 1.0))
	elif JS.t(JS.at(f, "patina")):
		col = (JS.at(PATINA, m["id"]) if JS.at(PATINA, m["id"]) != null else mix(m["color"], "#30302c", 0.4))
	return col

# ---- blades ----
static var BLADE_TYPES = [{"id": "gyuto", "name": "Gyuto", "cls": "kitchen", "lengthMm": 240.0, "widthMm": 50.0, "spineMm": 2.2, "edgeAngle": 25.0, "behindEdgeMm": 0.2, "grind": "convex", "swingMs": 3.0}, {"id": "santoku", "name": "Santoku", "cls": "kitchen", "lengthMm": 175.0, "widthMm": 46.0, "spineMm": 2.0, "edgeAngle": 25.0, "behindEdgeMm": 0.2, "grind": "flat", "swingMs": 3.0}, {"id": "nakiri", "name": "Nakiri", "cls": "kitchen", "lengthMm": 170.0, "widthMm": 50.0, "spineMm": 1.8, "edgeAngle": 24.0, "behindEdgeMm": 0.15, "grind": "flat", "swingMs": 3.0}, {"id": "deba", "name": "Deba", "cls": "kitchen", "lengthMm": 180.0, "widthMm": 50.0, "spineMm": 7.0, "edgeAngle": 30.0, "behindEdgeMm": 0.6, "grind": "chisel", "swingMs": 5.0, "singleBevel": true}, {"id": "yanagiba", "name": "Yanagiba", "cls": "kitchen", "lengthMm": 300.0, "widthMm": 34.0, "spineMm": 4.0, "edgeAngle": 22.0, "behindEdgeMm": 0.2, "grind": "chisel", "swingMs": 2.0, "singleBevel": true}, {"id": "chefs", "name": "Western Chef's Knife", "cls": "kitchen", "lengthMm": 210.0, "widthMm": 48.0, "spineMm": 2.5, "edgeAngle": 40.0, "behindEdgeMm": 0.35, "grind": "flat", "swingMs": 3.0}, {"id": "cleaver", "name": "Cleaver", "cls": "kitchen", "lengthMm": 200.0, "widthMm": 90.0, "spineMm": 6.0, "edgeAngle": 50.0, "behindEdgeMm": 1.2, "grind": "convex", "swingMs": 9.0}, {"id": "edc", "name": "EDC Pocket Knife", "cls": "field", "lengthMm": 85.0, "widthMm": 25.0, "spineMm": 3.0, "edgeAngle": 34.0, "behindEdgeMm": 0.4, "grind": "full-flat", "swingMs": 2.0}, {"id": "hunter", "name": "Drop-Point Hunter", "cls": "field", "lengthMm": 110.0, "widthMm": 30.0, "spineMm": 3.5, "edgeAngle": 36.0, "behindEdgeMm": 0.5, "grind": "hollow", "swingMs": 3.0}, {"id": "skinner", "name": "Skinner", "cls": "field", "lengthMm": 95.0, "widthMm": 32.0, "spineMm": 2.8, "edgeAngle": 30.0, "behindEdgeMm": 0.35, "grind": "full-flat", "swingMs": 2.0}, {"id": "bushcraft", "name": "Bushcraft Knife", "cls": "field", "lengthMm": 110.0, "widthMm": 26.0, "spineMm": 4.0, "edgeAngle": 24.0, "behindEdgeMm": 0.3, "grind": "scandi", "swingMs": 6.0}, {"id": "machete", "name": "Machete", "cls": "field", "lengthMm": 450.0, "widthMm": 50.0, "spineMm": 2.5, "edgeAngle": 50.0, "behindEdgeMm": 0.9, "grind": "convex", "swingMs": 20.0}, {"id": "kukri", "name": "Kukri", "cls": "field", "lengthMm": 300.0, "widthMm": 55.0, "spineMm": 9.0, "edgeAngle": 45.0, "behindEdgeMm": 1.0, "grind": "convex", "swingMs": 17.0, "curved": true}, {"id": "tanto", "name": "Tantō", "cls": "fighting-knife", "lengthMm": 250.0, "widthMm": 28.0, "spineMm": 6.0, "edgeAngle": 35.0, "behindEdgeMm": 0.6, "grind": "convex", "swingMs": 10.0}, {"id": "bowie", "name": "Bowie", "cls": "fighting-knife", "lengthMm": 250.0, "widthMm": 40.0, "spineMm": 6.0, "edgeAngle": 38.0, "behindEdgeMm": 0.6, "grind": "sabre", "swingMs": 14.0}, {"id": "seax", "name": "Seax", "cls": "fighting-knife", "lengthMm": 300.0, "widthMm": 35.0, "spineMm": 7.0, "edgeAngle": 35.0, "behindEdgeMm": 0.6, "grind": "flat", "swingMs": 14.0}, {"id": "dagger", "name": "Dagger", "cls": "fighting-knife", "lengthMm": 230.0, "widthMm": 30.0, "spineMm": 6.0, "edgeAngle": 40.0, "behindEdgeMm": 0.6, "grind": "flat", "swingMs": 8.0}, {"id": "katana", "name": "Katana", "cls": "sword", "lengthMm": 710.0, "widthMm": 31.0, "spineMm": 7.0, "edgeAngle": 36.0, "behindEdgeMm": 0.7, "grind": "convex", "swingMs": 28.0, "curved": true, "notes": "60.6+ cm blade; clay-quenched for hamon and sori."}, {"id": "wakizashi", "name": "Wakizashi", "cls": "sword", "lengthMm": 450.0, "widthMm": 29.0, "spineMm": 6.5, "edgeAngle": 36.0, "behindEdgeMm": 0.7, "grind": "convex", "swingMs": 24.0, "curved": true}, {"id": "gladius", "name": "Gladius", "cls": "sword", "lengthMm": 560.0, "widthMm": 52.0, "spineMm": 6.0, "edgeAngle": 44.0, "behindEdgeMm": 0.9, "grind": "flat", "swingMs": 22.0}, {"id": "viking", "name": "Viking Sword", "cls": "sword", "lengthMm": 820.0, "widthMm": 50.0, "spineMm": 5.5, "edgeAngle": 42.0, "behindEdgeMm": 0.9, "grind": "flat", "swingMs": 28.0}, {"id": "arming", "name": "Arming Sword", "cls": "sword", "lengthMm": 760.0, "widthMm": 45.0, "spineMm": 6.0, "edgeAngle": 42.0, "behindEdgeMm": 0.8, "grind": "flat", "swingMs": 28.0}, {"id": "longsword", "name": "Longsword", "cls": "sword", "lengthMm": 1000.0, "widthMm": 48.0, "spineMm": 6.5, "edgeAngle": 42.0, "behindEdgeMm": 0.8, "grind": "flat", "swingMs": 30.0}, {"id": "sabre", "name": "Sabre", "cls": "sword", "lengthMm": 820.0, "widthMm": 32.0, "spineMm": 7.0, "edgeAngle": 38.0, "behindEdgeMm": 0.7, "grind": "hollow", "swingMs": 30.0, "curved": true}, {"id": "shamshir", "name": "Shamshir", "cls": "sword", "lengthMm": 800.0, "widthMm": 30.0, "spineMm": 6.0, "edgeAngle": 36.0, "behindEdgeMm": 0.6, "grind": "flat", "swingMs": 30.0, "curved": true}, {"id": "falchion", "name": "Falchion", "cls": "sword", "lengthMm": 750.0, "widthMm": 60.0, "spineMm": 6.0, "edgeAngle": 45.0, "behindEdgeMm": 1.0, "grind": "flat", "swingMs": 26.0}, {"id": "rapier", "name": "Rapier", "cls": "sword", "lengthMm": 1000.0, "widthMm": 22.0, "spineMm": 8.0, "edgeAngle": 60.0, "behindEdgeMm": 1.5, "grind": "flat", "swingMs": 22.0}, {"id": "jian", "name": "Jian", "cls": "sword", "lengthMm": 750.0, "widthMm": 35.0, "spineMm": 6.0, "edgeAngle": 40.0, "behindEdgeMm": 0.8, "grind": "flat", "swingMs": 27.0}, {"id": "dao", "name": "Dao", "cls": "sword", "lengthMm": 720.0, "widthMm": 40.0, "spineMm": 7.0, "edgeAngle": 40.0, "behindEdgeMm": 0.8, "grind": "convex", "swingMs": 28.0, "curved": true}, {"id": "claymore", "name": "Claymore", "cls": "sword", "lengthMm": 1100.0, "widthMm": 52.0, "spineMm": 7.0, "edgeAngle": 44.0, "behindEdgeMm": 1.0, "grind": "flat", "swingMs": 30.0}, {"id": "hatchet", "name": "Hatchet", "cls": "axe", "lengthMm": 140.0, "widthMm": 80.0, "spineMm": 22.0, "edgeAngle": 30.0, "behindEdgeMm": 1.2, "grind": "convex", "swingMs": 15.0}, {"id": "felling-axe", "name": "Felling Axe", "cls": "axe", "lengthMm": 178.0, "widthMm": 120.0, "spineMm": 23.0, "edgeAngle": 30.0, "behindEdgeMm": 1.5, "grind": "convex", "swingMs": 20.0}, {"id": "bearded-axe", "name": "Bearded Axe", "cls": "axe", "lengthMm": 170.0, "widthMm": 125.0, "spineMm": 10.0, "edgeAngle": 32.0, "behindEdgeMm": 1.2, "grind": "convex", "swingMs": 22.0}, {"id": "tomahawk", "name": "Tomahawk", "cls": "axe", "lengthMm": 160.0, "widthMm": 65.0, "spineMm": 18.0, "edgeAngle": 30.0, "behindEdgeMm": 1.0, "grind": "convex", "swingMs": 18.0}, {"id": "double-bit", "name": "Double-bit Axe", "cls": "axe", "lengthMm": 250.0, "widthMm": 110.0, "spineMm": 17.0, "edgeAngle": 28.0, "behindEdgeMm": 1.3, "grind": "convex", "swingMs": 20.0}, {"id": "dane-axe", "name": "Dane Axe", "cls": "axe", "lengthMm": 200.0, "widthMm": 240.0, "spineMm": 6.0, "edgeAngle": 30.0, "behindEdgeMm": 1.0, "grind": "convex", "swingMs": 24.0}, {"id": "spear", "name": "Spear Head", "cls": "polearm", "lengthMm": 300.0, "widthMm": 40.0, "spineMm": 8.0, "edgeAngle": 45.0, "behindEdgeMm": 1.0, "grind": "flat", "swingMs": 12.0}, {"id": "naginata", "name": "Naginata", "cls": "polearm", "lengthMm": 600.0, "widthMm": 35.0, "spineMm": 7.0, "edgeAngle": 38.0, "behindEdgeMm": 0.7, "grind": "convex", "swingMs": 28.0, "curved": true}]

static func getBladeType(id):
	var b = JS.find(BLADE_TYPES, func(x): return (x["id"] == id))
	if (not JS.t(b)):
		push_error(("Unknown blade type '" + id + "'"))
		return null
	return b

## Effective cross-section second moment for flat bending (mm⁴), wedge approx.
static func bendingSection(widthMm, spineMm):
	var I = (((widthMm * pow(spineMm, 3.0))) / 36.0)
	var c = (spineMm / 2.0)
	return {"I": I, "c": c, "Z": (I / c)}

## Volume (mm³) of the blade, using distal taper to ~45% at the tip and wedge cross-section.
static func bladeVolumeMm3(lengthMm, widthMm, spineMm, axe = null):
	if axe == null:
		axe = false
	if axe:
		return (((lengthMm * widthMm) * spineMm) * 0.45)
	return ((((lengthMm * widthMm) * spineMm) * 0.5) * 0.72)

# ---- coarsening ----
static var cache = JS.JMap.new()

static func coarseningC(materialId):
	var v = cache.fetch(materialId)
	if (v == null):
		var r = recommendHeatTreat(materialId)
		v = maxf(((JS.either(r["austenitizeC"], 900.0)) + 35.0), 930.0)
		cache.put(materialId, v)
	return v

# ---- forge ----
## h = effective heat-transfer coefficient (kW/m²K) through the pearlite nose.
static var QUENCH_MEDIA = {"water": {"name": "Water", "h": 20.0, "vapor": 0.5, "crack": 1.0}, "brine": {"name": "Brine", "h": 35.0, "vapor": 0.2, "crack": 1.15}, "fast-oil": {"name": "Fast oil (Parks 50)", "h": 6.0, "vapor": 0.05, "crack": 0.55}, "medium-oil": {"name": "Medium oil (Parks AAA)", "h": 4.5, "vapor": 0.05, "crack": 0.42}, "slow-oil": {"name": "Slow oil (Quenchall)", "h": 3.0, "vapor": 0.04, "crack": 0.33}, "canola": {"name": "Canola oil", "h": 2.2, "vapor": 0.08, "crack": 0.3}, "hot-oil": {"name": "Hot oil (150 °C)", "h": 2.5, "vapor": 0.02, "crack": 0.25}, "salt": {"name": "Molten salt (marquench)", "h": 3.5, "vapor": 0.0, "crack": 0.15}, "plate": {"name": "Aluminium plates", "h": 0.6, "vapor": 0.0, "crack": 0.12}, "forced-air": {"name": "Forced air", "h": 0.18, "vapor": 0.0, "crack": 0.07}, "air": {"name": "Still air", "h": 0.07, "vapor": 0.0, "crack": 0.05}}
static var defectCounter = [0.0]

static func rngOf(b):
	var r = JS.Rng.new(1.0)
	r.state = b["rngState"]
	return r

static func saveRng(b, r):
	b["rngState"] = r.state

static func addDefect(b, r, d):
	var existing = JS.find(b["defects"], func(x): return ((x["kind"] == d["kind"]) and (x["location"] == d["location"])))
	if JS.t(existing):
		existing["severity"] = maxf(existing["severity"], d["severity"])
		existing["flawMm"] = maxf(existing["flawMm"], d["flawMm"])
		return existing
	var def = JS.obj([d, {"posU": (JS.at(d, "posU") if JS.at(d, "posU") != null else r.rrange(0.1, 0.9)), "id": ("d" + JS.s(JS.inc(defectCounter))), "revealed": false}])
	b["defects"].append(def)
	return def

static func removeDefects(b, kinds):
	b["defects"] = JS.filter(b["defects"], func(d): return (not kinds.has(d["kind"])))

static func clone(b):
	var c = JS.json_clone(JS.obj([b, {"completed": JS.iter(b["completed"])}]))
	c["completed"] = JS.JSet.new(b["completed"])
	return c

## Mass-weighted composition of a section, with carbon partly equalised across steel layers.
static func phaseComposition(b, p):
	var m = getMaterial(p["materialId"])
	if (m["base"] != "Fe"):
		return m["comp"]
	var steelPhases = JS.filter(b["phases"], func(x): return (getMaterial(x["materialId"])["base"] == "Fe"))
	var totalW = JS.either(JS.reduce(steelPhases, func(s, x): return (s + (x["frac"] * sectionShare(b, x["section"]))), 0.0), 1.0)
	var meanC = (JS.reduce(steelPhases, func(s, x): return (s + (((JS.nn(JS.at(getMaterial(x["materialId"])["comp"], "C"), 0.0)) * x["frac"]) * sectionShare(b, x["section"]))), 0.0) / totalW)
	var sameSectionPhases = JS.filter(steelPhases, func(x): return (x["section"] == p["section"]))
	var secW = JS.either(JS.reduce(sameSectionPhases, func(s, x): return (s + x["frac"]), 0.0), 1.0)
	var secC = (JS.reduce(sameSectionPhases, func(s, x): return (s + ((JS.nn(JS.at(getMaterial(x["materialId"])["comp"], "C"), 0.0)) * x["frac"])), 0.0) / secW)
	var h = b["carbonHomog"]
	var crossSection = ((0.12 * h) if ((b["construction"] == "san-mai") or (b["construction"] == "warikomi")) else h)
	var withinC = ((JS.nn(JS.at(m["comp"], "C"), 0.0)) + (((secC - (JS.nn(JS.at(m["comp"], "C"), 0.0)))) * h))
	var C = (withinC + (((meanC - withinC)) * crossSection))
	return JS.obj([m["comp"], {"C": maxf(0.005, C)}])

static func sectionShare(b, role):
	if (float(b["sections"].size()) == 1.0):
		return 1.0
	return (0.35 if (role == "core") else 0.65)

## The section whose steel forms the cutting edge.
static func edgeSection(b):
	return ("core" if ((b["construction"] == "san-mai") or (b["construction"] == "warikomi")) else "body")

static func primaryMaterials(b):
	return JS.map(JS.iter(JS.JSet.new(JS.map(b["phases"], func(p): return p["materialId"]))), getMaterial)

## Minimum and maximum safe forging temperature across all materials in the billet.
static func billetForgingWindow(b):
	var min_ = 0.0
	var max_ = 9999.0
	for m in JS.iter(primaryMaterials(b)):
		var w = forgingWindow(m)
		if ((not w["forgeable"]) and isMetal(m)):
			continue
		if JS.isnan(w["min"]):
			continue
		min_ = maxf(min_, w["min"])
		max_ = minf(max_, w["max"])
	return {"min": min_, "max": max_}

## One heat in the forge: grain growth, decarb, burning, forging too cold.
static func applyHeat(b, r, stage, tempC, seconds, hammer):
	b["heatSeconds"] += seconds
	var layerMm = maxf(0.0005, ((b["geometry"]["spineMm"] / maxf(1.0, totalLayers(b))) * 6.0))
	var D = carbonDiffusivity(tempC)
	var tau = (pow(((layerMm / 1000.0)), 2.0) / ((pow(PI, 2.0) * D)))
	b["carbonHomog"] = (1.0 - (((1.0 - b["carbonHomog"])) * exp(((-seconds) / maxf(tau, 0.001)))))
	var atmo = (0.1 if ((b["prep"]["atmosphere"] == "canister") or (b["prep"]["atmosphere"] == "inert")) else (0.6 if (b["prep"]["atmosphere"] == "flux") else 1.0))
	b["surfaceDecarbMm"] = sqrt((pow(b["surfaceDecarbMm"], 2.0) + ((((0.4 * D) * 1000000.0) * seconds) * atmo)))
	for p in JS.iter(b["phases"]):
		var m = getMaterial(p["materialId"])
		if (m["base"] != "Fe"):
			continue
		p["grainUm"] = growGrain(p["grainUm"], tempC, seconds, coarseningC(m["id"]))
	for m in JS.iter(primaryMaterials(b)):
		if (not isMetal(m)):
			continue
		var burn = (burnC(m) if (m["base"] == "Fe") else INF)
		if (tempC > burn):
			var sev = clamp_(((((tempC - burn)) / 60.0) + 0.25))
			addDefect(b, r, {"kind": "burnt", "stage": stage, "severity": sev, "location": "body", "flawMm": (0.5 + (2.0 * sev)), "description": ("Burnt steel: " + m["name"] + " went past ~" + JS.s(floorf(burn + 0.5)) + " °C and its grain boundaries oxidised. Normalising cannot fix this.")})
		if ((m["base"] != "Fe") and (tempC > (JS.nn(JS.at(m, "meltC"), 9999.0)))):
			addDefect(b, r, {"kind": "liquid-metal-embrittlement", "stage": stage, "severity": 1.0, "location": "body", "flawMm": 4.0, "description": (m["name"] + " melted (≥" + JS.s(JS.at(m, "meltC")) + " °C) and ran into the steel's grain boundaries.")})
	var w = billetForgingWindow(b)
	if ((hammer > 0.0) and (tempC < w["min"])):
		var p = clamp_(((((((w["min"] - tempC)) / 120.0)) * hammer) * ((1.2 - b["skill"]))))
		if r.rchance(p):
			addDefect(b, r, {"kind": "forging-crack", "stage": stage, "severity": clamp_((p + 0.2)), "location": r.rpick(["edge", "spine", "body"]), "flawMm": (0.4 + (2.5 * p)), "description": ("Forging crack: hammered at " + JS.s(floorf(tempC + 0.5)) + " °C, below the ~" + JS.s(floorf(w["min"] + 0.5)) + " °C the steel needs.")})
	if (((b["structure"] == "hardened") or (b["structure"] == "tempered")) or (b["structure"] == "austenitized")):
		if (tempC > 700.0):
			b["ht"] = freshHT()
			b["structure"] = "forged"
	else:
		b["structure"] = "forged"
	b["residualStress"] = clamp_((b["residualStress"] + (0.08 * hammer)))

static func totalLayers(b):
	return JS.reduce(b["sections"], func(s, x): return (s + x["layers"]), 0.0)

static func freshHT():
	return {"austenitizeC": null, "soakS": 0.0, "clay": false, "quench": null, "quenchedToC": 25.0, "interrupted": false, "cryoC": null, "cryoEfficiency": 0.0, "tempers": [], "edgeExcursionC": 0.0, "H": 0.0, "edgeAtQuenchMm": 0.0, "spineAtQuenchMm": 0.0}

static func createBillet(spec):
	var r = JS.Rng.new((JS.at(spec, "seed") if JS.at(spec, "seed") != null else JS.now()))
	var bt = (getBladeType(spec["bladeTypeId"]) if JS.t(JS.at(spec, "bladeTypeId")) else null)
	var sections = []
	var norm = func(items):
		var s = JS.either(JS.reduce(items, func(a, x): return (a + x["weight"]), 0.0), 1.0)
		return JS.map(items, func(x): return ({"materialId": x["materialId"], "weight": (x["weight"] / s)}))
	var body = norm.call(spec["body"])
	sections.append({"role": "body", "items": body, "layers": (1.0 if ((spec["construction"] == "mono") or (spec["construction"] == "wootz")) else float(body.size()))})
	if (((spec["construction"] == "san-mai") or (spec["construction"] == "warikomi")) and JS.t(JS.len(JS.at(spec, "core")))):
		var core = norm.call(spec["core"])
		sections.append({"role": "core", "items": core, "layers": float(core.size())})
	var phases = []
	for s in JS.iter(sections):
		var acc = JS.JMap.new()
		for it in JS.iter(s["items"]):
			var m = getMaterial(it["materialId"])
			acc.put(it["materialId"], ((JS.nn(acc.fetch(it["materialId"]), 0.0)) + (it["weight"] * density(m))))
		var tot = JS.either(JS.reduce(JS.iter(acc.values()), func(a, x): return (a + x), 0.0), 1.0)
		for _e15 in JS.iter(acc):
			var id = _e15[0]
			var w = _e15[1]
			phases.append({"key": (s["role"] + ":" + id), "section": s["role"], "materialId": id, "frac": (w / tot), "grainUm": JS.nn(JS.at(getMaterial(id), "grainUm"), 10.0)})
	var pattern = {"kind": ("mono" if (spec["construction"] == "mono") else ("mokume" if (spec["construction"] == "mokume") else ("wootz" if (spec["construction"] == "wootz") else ("canister" if (spec["construction"] == "canister") else "random")))), "seed": (r.rnext() * 100.0)}
	var multiMaterial = ((float(phases.size()) > 1.0) or (float(sections.size()) > 1.0))
	var b = {"id": ("blade_" + JS.radix(floorf((r.rnext() * 1000000000.0)), 36.0)), "name": JS.nn(JS.at(spec, "name"), "Unnamed blade"), "seed": (spec["seed"] if (JS.type_of(JS.at(spec, "seed")) == "number") else 0.0), "rngState": r.state, "skill": clamp_(JS.nn(JS.at(spec, "skill"), 0.5)), "construction": spec["construction"], "sections": sections, "phases": phases, "pattern": pattern, "bladeTypeId": JS.nn(JS.at(bt, "id"), null), "geometry": {"lengthMm": JS.nn(JS.at(bt, "lengthMm"), 200.0), "widthMm": JS.nn(JS.at(bt, "widthMm"), 35.0), "spineMm": (((JS.nn(JS.at(bt, "spineMm"), 4.0)) * 1.6) + 1.0), "behindEdgeMm": 3.0, "edgeAngle": JS.nn(JS.at(bt, "edgeAngle"), 40.0), "grind": JS.nn(JS.at(bt, "grind"), "flat"), "plungeRadiusMm": 3.0, "singleBevel": JS.nn(JS.at(bt, "singleBevel"), false)}, "bond": {"mean": (0.0 if multiMaterial else 1.0), "worst": (0.0 if multiMaterial else 1.0), "inclusionFrac": 0.0, "welded": (not multiMaterial)}, "prep": {"cleanliness": 0.5, "atmosphere": "open"}, "carbonHomog": 0.0, "heatSeconds": 0.0, "surfaceDecarbMm": 0.0, "residualStress": 0.1, "structure": "annealed", "ht": freshHT(), "warpMm": 0.0, "wootzCycles": 0.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "apexUm": 8.0, "sharpenedGrit": 0.0, "defects": [], "log": [], "completed": JS.JSet.new()}
	for p in JS.iter(phases):
		var m = getMaterial(p["materialId"])
		if ((not isMetal(m)) and multiMaterial):
			addDefect(b, r, {"kind": "non-bonding-material", "stage": "billet", "severity": 1.0, "location": "body", "flawMm": 5.0, "description": (m["name"] + " isn't a metal: it never bonded to the rest of the billet and left a void.")})
	for p in JS.iter(phases):
		var m = getMaterial(p["materialId"])
		var slag = ((JS.nn(JS.at(m, "castSlag"), 0.0)) * sqrt(p["frac"]))
		if (slag > 0.12):
			addDefect(b, r, {"kind": "inclusions", "stage": "smelt", "severity": clamp_(slag), "location": "body", "flawMm": (0.2 + (1.5 * slag)), "description": ("Dirty ingot: oxide slag from smelting " + m["name"] + " never floated out of the melt and is strung through the steel.")})
	b["log"].append(("Designed a " + spec["construction"] + " billet: " + JS.join(JS.map(phases, func(p): return (getMaterial(p["materialId"])["name"] + " " + JS.fixed(((p["frac"] * 100.0)), 0.0) + "%")), ", ") + ((" for a " + bt["name"]) if JS.t(bt) else "") + "."))
	b["completed"].add("billet")
	saveRng(b, r)
	return b

static func prepBillet(b0, p):
	var b = clone(b0)
	b["prep"] = {"cleanliness": clamp_(p["cleanliness"]), "atmosphere": p["atmosphere"]}
	b["log"].append(("Prepped surfaces (" + JS.s(floorf((p["cleanliness"] * 100.0) + 0.5)) + "% clean), " + ("borax flux" if (p["atmosphere"] == "flux") else ("sealed canister" if (p["atmosphere"] == "canister") else ("inert gas" if (p["atmosphere"] == "inert") else "no flux"))) + "."))
	b["completed"].add("prep")
	return b

static func interfacesOf(b):
	var out = []
	for s in JS.iter(b["sections"]):
		var ids = JS.map(s["items"], func(i): return i["materialId"])
		if ((float(ids.size()) < 2.0) and (float(b["sections"].size()) == 1.0)):
			continue
		if true:
			var i = 0.0
			while (i < float(ids.size())):
				var a = getMaterial(ids[int(i)])
				var c = getMaterial(ids[int(fmod(((i + 1.0)), float(ids.size())))])
				if ((float(ids.size()) == 2.0) and (i == 1.0)):
					break
				out.append([a, c, 1.0])
				i += 1.0
	if (float(b["sections"].size()) > 1.0):
		var core = JS.find(b["sections"], func(s): return (s["role"] == "core"))
		var body = JS.find(b["sections"], func(s): return (s["role"] == "body"))
		out.append([getMaterial(core["items"][0]["materialId"]), getMaterial(body["items"][int((float(body["items"].size()) - 1.0))]["materialId"]), 2.0])
	return out

static func forgeWeld(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	var ifaces = interfacesOf(b)
	var worst = 1.0
	var sum = 0.0
	var n = 0.0
	var incl = 0.0
	for _e16 in JS.iter(ifaces):
		var a = _e16[0]
		var c = _e16[1]
		var j = analyzeJoin(a, c)
		var q = bondQuality(j, {"tempC": p["tempC"], "seconds": p["seconds"], "pressure": p["pressure"], "cleanliness": b["prep"]["cleanliness"], "atmosphere": b["prep"]["atmosphere"], "skill": b["skill"]}, r.rnormal(0.0, 0.08))
		var prev = (b["bond"]["mean"] if b["bond"]["welded"] else 0.0)
		var quality = maxf(q["quality"], (prev * 0.98))
		worst = minf(worst, quality)
		sum += quality
		n += 1.0
		incl = maxf(incl, q["inclusionFrac"])
		if (j["intermetallic"] > 0.5):
			addDefect(b, r, {"kind": "intermetallic", "stage": "forge-weld", "severity": j["intermetallic"], "location": "body", "flawMm": 3.0, "description": (a["name"] + " and " + c["name"] + " formed brittle intermetallic compounds at their interface.")})
		if q["liquidAttack"]:
			addDefect(b, r, {"kind": "liquid-metal-embrittlement", "stage": "forge-weld", "severity": 1.0, "location": "body", "flawMm": 4.0, "description": ((c["name"] if (a["base"] == "Fe") else a["name"]) + " went liquid at welding heat and attacked the steel's grain boundaries.")})
	b["bond"] = {"mean": ((sum / n) if JS.t(n) else 1.0), "worst": (worst if JS.t(n) else 1.0), "inclusionFrac": incl, "welded": true}
	applyHeat(b, r, "forge-weld", p["tempC"], p["seconds"], p["pressure"])
	b["log"].append(("Forge-welded at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C for " + JS.s(floorf(p["seconds"] + 0.5)) + " s (" + ("press" if (p["pressure"] > 0.7) else ("heavy hammer" if (p["pressure"] > 0.4) else "light hammer")) + ")."))
	b["completed"].add("forge-weld")
	syncWeldDefects(b, r)
	saveRng(b, r)
	return b

static func syncWeldDefects(b, r):
	b["defects"] = JS.filter(b["defects"], func(d): return (not ((d["kind"] == "incomplete-weld") or ((d["kind"] == "inclusions") and (d["stage"] != "smelt")))))
	if ((float(b["phases"].size()) < 2.0) and (float(b["sections"].size()) < 2.0)):
		return
	if (b["bond"]["worst"] < 0.75):
		var sev = clamp_((((0.75 - b["bond"]["worst"])) / 0.6))
		addDefect(b, r, {"kind": "incomplete-weld", "stage": "forge-weld", "severity": sev, "location": r.rpick(["edge", "body", "spine"]), "flawMm": (1.0 + (12.0 * sev)), "description": ("Incomplete forge weld: some layers never fused (bond ~" + JS.s(floorf((b["bond"]["worst"] * 100.0) + 0.5)) + "%). Delaminates under impact and rusts from inside.")})
	if (b["bond"]["inclusionFrac"] > 0.25):
		addDefect(b, r, {"kind": "inclusions", "stage": "forge-weld", "severity": clamp_(b["bond"]["inclusionFrac"]), "location": "body", "flawMm": (0.2 + b["bond"]["inclusionFrac"]), "description": "Scale and flux trapped in the welds as slag inclusions — black lines in the etch and crack starters."})

static func restack(b0, p):
	var b = clone(b0)
	var folds = (JS.filter(JS.at(p, "folds"), func(f): return (JS.isfin(f["alignment"]) and JS.isfin(f["tempC"]))) if JS.at(p, "folds") != null else null)
	var times = (float(folds.size()) if JS.t(JS.len(folds)) else maxf(1.0, floorf(JS.nn(JS.at(p, "times"), 1.0) + 0.5)))
	var pieces = (2.0 if JS.t(JS.len(folds)) else maxf(2.0, floorf(p["pieces"] + 0.5)))
	if true:
		var i = 0.0
		while (i < times):
			var f = JS.at(folds, i)
			for s in JS.iter(b["sections"]):
				if ((s["role"] == "body") or (b["construction"] == "pattern-welded")):
					s["layers"] *= pieces
			var r = rngOf(b)
			var misalign = (clamp_((1.0 - f["alignment"])) if JS.t(f) else 0.0)
			var p0 = ((((0.08 * ((1.0 - b["skill"]))) * ((2.0 if (b["prep"]["atmosphere"] == "open") else 1.0))) * ((1.3 - b["prep"]["cleanliness"]))) + ((0.55 * pow(misalign, 1.5)) * ((1.1 - b["skill"]))))
			if r.rchance(clamp_(p0)):
				addDefect(b, r, {"kind": "cold-shut", "stage": "restack", "severity": clamp_((r.rrange(0.3, 0.8) + (0.3 * misalign))), "location": ("edge" if (misalign > 0.3) else r.rpick(["edge", "body"])), "flawMm": (r.rrange(1.0, 4.0) + (3.0 * misalign)), "description": (("Cold shut: fold " + JS.s((i + 1.0)) + " landed " + JS.s(floorf((misalign * 100.0) + 0.5)) + "% off square and the overhanging lip lapped over scale — a hidden seam.") if (misalign > 0.25) else "Cold shut: a fold lapped over scale and never welded — a hidden seam.")})
			if JS.t(f):
				b["pattern"] = JS.obj([b["pattern"], {"drift": clamp_((((JS.nn(JS.at(b["pattern"], "drift"), 0.0)) + (0.45 * misalign)) + (0.25 * clamp_((absf(JS.nn(JS.at(f, "cutOffset"), 0.0)) * 2.0)))))}])
			saveRng(b, r)
			b = forgeWeld(b, {"tempC": (f["tempC"] if JS.t(f) else p["tempC"]), "seconds": p["seconds"], "pressure": p["pressure"]})
			JS.pop(b["log"])
			i += 1.0
	b["log"].append((("Folded the billet by hand " + JS.s(times) + " time" + ("s" if (times > 1.0) else "") + " → " + JS.s(totalLayers(b)) + " layers.") if JS.t(JS.len(folds)) else ("Cut and restacked ×" + JS.s(p["pieces"]) + ((", " + JS.s(times) + " times") if (times > 1.0) else "") + " → " + JS.s(totalLayers(b)) + " layers.")))
	b["completed"].add("restack")
	return b

static func manipulatePattern(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	b["pattern"] = JS.obj([b["pattern"], {"kind": p["kind"], "frequency": JS.nn(JS.at(p, "frequency"), 6.0), "amplitude": JS.nn(JS.at(p, "amplitude"), 0.6)}])
	var twisty = (((p["kind"] == "twist") or (p["kind"] == "turkish")) or (p["kind"] == "chevron"))
	applyHeat(b, r, "pattern", p["tempC"], (90.0 if twisty else 45.0), (0.6 if twisty else 0.5))
	var w = billetForgingWindow(b)
	if twisty:
		var cold = clamp_(((((w["max"] - 60.0) - p["tempC"])) / 200.0))
		var pTear = (clamp_(((cold * 0.8) + (((1.0 - b["bond"]["worst"])) * 0.9))) * ((1.1 - b["skill"])))
		if r.rchance(pTear):
			addDefect(b, r, {"kind": "twist-tear", "stage": "pattern", "severity": clamp_((pTear + 0.2)), "location": "body", "flawMm": (1.0 + (4.0 * pTear)), "description": ("Twist tear: the bar was twisted at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C and the layers sheared apart inside.")})
	var layers = totalLayers(b)
	if (layers < JS.at(PATTERNS, p["kind"])["minLayers"]):
		b["log"].append(("(Only " + JS.s(layers) + " layers — the " + JS.at(PATTERNS, p["kind"])["name"] + " pattern will look sparse.)"))
	b["log"].append(("Worked a " + JS.at(PATTERNS, p["kind"])["name"] + " pattern at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C."))
	b["completed"].add("pattern")
	saveRng(b, r)
	return b

static func wootzCycle(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	var m = getMaterial(b["phases"][0]["materialId"])
	var acm = criticalTemps(m["comp"])["acm"]
	if true:
		var i = 0.0
		while (i < p["cycles"]):
			applyHeat(b, r, "wootz", p["tempC"], 60.0, 0.4)
			if (p["tempC"] > (acm + 10.0)):
				b["wootzCycles"] = 0.0
				addDefect(b, r, {"kind": "pattern-lost", "stage": "wootz", "severity": 0.6, "location": "body", "flawMm": 0.0, "description": ("Wootz banding dissolved: cycled at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C, above Acm (~" + JS.s(floorf(acm + 0.5)) + " °C).")})
			elif (p["tempC"] > (acm - 120.0)):
				b["wootzCycles"] += 1.0
			i += 1.0
	b["log"].append(("Cycled the wootz " + JS.s(p["cycles"]) + "× at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C."))
	saveRng(b, r)
	return b

static func forgeToShape(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	var bt = (getBladeType(p["bladeTypeId"]) if JS.t(JS.at(p, "bladeTypeId")) else (getBladeType(b["bladeTypeId"]) if JS.t(JS.at(b, "bladeTypeId")) else null))
	if JS.t(bt):
		b["bladeTypeId"] = bt["id"]
		b["geometry"] = JS.obj([b["geometry"], {"lengthMm": bt["lengthMm"], "widthMm": bt["widthMm"], "spineMm": (bt["spineMm"] + 1.0), "edgeAngle": bt["edgeAngle"], "grind": bt["grind"], "singleBevel": (not (not JS.t(JS.at(bt, "singleBevel"))))}])
	if JS.t(JS.at(p, "lengthMm")):
		b["geometry"]["lengthMm"] = p["lengthMm"]
	if JS.t(JS.at(p, "widthMm")):
		b["geometry"]["widthMm"] = p["widthMm"]
	if JS.t(JS.at(p, "spineMm")):
		b["geometry"]["spineMm"] = p["spineMm"]
	b["geometry"]["behindEdgeMm"] = maxf(0.2, p["forgedEdgeMm"])
	var log_ = (JS.filter((JS.map(JS.at(p, "heatLog"), func(x): return (({"peakC": x, "strikeC": x} if (JS.type_of(x) == "number") else x))) if JS.at(p, "heatLog") != null else null), func(x): return (JS.isfin(x["peakC"]) and JS.isfin(x["strikeC"]))) if (JS.map(JS.at(p, "heatLog"), func(x): return (({"peakC": x, "strikeC": x} if (JS.type_of(x) == "number") else x))) if JS.at(p, "heatLog") != null else null) != null else null)
	if (JS.t(log_) and JS.t(float(log_.size()))):
		var strikes = JS.map(log_, func(x): return x["strikeC"])
		p = JS.obj([p, {"heats": float(log_.size()), "tempC": JS.either((JS.reduce(JS.slice(strikes, 0.0, (-1.0)), func(a, x): return (a + x), 0.0) / maxf(1.0, (float(strikes.size()) - 1.0))), strikes[0]), "finishTempC": strikes[int((float(strikes.size()) - 1.0))]}])
	var heats = maxf(1.0, floorf(p["heats"] + 0.5))
	if true:
		var i = 0.0
		while (i < heats):
			if (JS.t(log_) and JS.t(float(log_.size()))):
				var h = log_[int(i)]
				if (h["peakC"] > (h["strikeC"] + 5.0)):
					applyHeat(b, r, "shaping", h["peakC"], 15.0, 0.0)
				applyHeat(b, r, "shaping", h["strikeC"], (25.0 if (h["peakC"] > (h["strikeC"] + 5.0)) else 40.0), 0.6)
			else:
				applyHeat(b, r, "shaping", (p["finishTempC"] if (i == (heats - 1.0)) else p["tempC"]), 40.0, 0.6)
			i += 1.0
	for ph in JS.iter(b["phases"]):
		var m = getMaterial(ph["materialId"])
		if (m["base"] != "Fe"):
			continue
		var ss = solutionState(phaseComposition(b, ph), p["finishTempC"], JS.at(m, "pm"))
		var pin = ((ss["carbides"]["MC"] + ss["carbides"]["MN"]) + (0.3 * ((ss["carbides"]["CrC"] + ss["carbides"]["M6C"]))))
		ph["grainUm"] = maxf(4.0, minf(ph["grainUm"], ((6.0 * exp((((p["finishTempC"] - 800.0)) / 190.0))) / ((1.0 + (0.3 * pin))))))
	if ((p["forgedEdgeMm"] < 1.0) and (p["tempC"] > 1000.0)):
		b["surfaceDecarbMm"] += (((1.0 - p["forgedEdgeMm"])) * 0.25)
	if ((b["construction"] == "san-mai") or (b["construction"] == "warikomi")):
		var pOff = ((0.25 * ((1.0 - b["skill"]))) + ((0.2 if (p["forgedEdgeMm"] < 0.8) else 0.0)))
		if r.rchance(pOff):
			addDefect(b, r, {"kind": "cladding-at-edge", "stage": "shaping", "severity": r.rrange(0.3, 0.9), "location": "edge", "flawMm": 0.0, "posU": r.rrange(0.3, 0.95), "description": "The core drifted off-centre: soft cladding steel reaches the edge along part of the blade."})
	b["log"].append(("Forged a " + JS.nn(JS.at(bt, "name"), "custom blade") + " over " + JS.s(heats) + " heats at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C, finishing at " + JS.s(floorf(p["finishTempC"] + 0.5)) + " °C; edge left " + JS.fixed(p["forgedEdgeMm"], 1.0) + " mm."))
	b["completed"].add("shape")
	saveRng(b, r)
	return b

static func normalize(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	if true:
		var i = 0.0
		while (i < p["cycles"]):
			applyHeat(b, r, "normalize", p["tempC"], 600.0, 0.0)
			for ph in JS.iter(b["phases"]):
				var m = getMaterial(ph["materialId"])
				if ((m["base"] != "Fe") or isAustenitic(m["comp"])):
					continue
				var ss = solutionState(phaseComposition(b, ph), p["tempC"], JS.at(m, "pm"))
				var ct = criticalTemps(ss["sol"])
				if (p["tempC"] > (ct["ac3"] - 10.0)):
					var pin = ((ss["carbides"]["MC"] + ss["carbides"]["MN"]) + (0.3 * ((ss["carbides"]["CrC"] + ss["carbides"]["M6C"]))))
					ph["grainUm"] = maxf(4.0, minf(ph["grainUm"], ((7.0 * exp((((p["tempC"] - 800.0)) / 165.0))) / ((1.0 + (0.35 * pin))))))
			i += 1.0
	for ph in JS.iter(b["phases"]):
		var m = getMaterial(ph["materialId"])
		if ((m["base"] != "Fe") or isAustenitic(m["comp"])):
			continue
		if true:
			var i = 0.0
			while (i < (JS.nn(JS.at(p, "refineCycles"), 0.0))):
				ph["grainUm"] = maxf((3.0 if JS.t(JS.at(m, "pm")) else 4.0), (ph["grainUm"] * 0.75))
				i += 1.0
	b["residualStress"] = clamp_((b["residualStress"] * 0.3))
	b["structure"] = "normalized"
	b["log"].append(("Normalised " + JS.s(p["cycles"]) + "× at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C" + ((" + " + JS.s(p["refineCycles"]) + " grain-refining cycles") if JS.t(JS.at(p, "refineCycles")) else "") + "."))
	b["completed"].add("normalize")
	saveRng(b, r)
	return b

static func anneal(b0, p):
	var b = clone(b0)
	b["structure"] = "annealed"
	b["residualStress"] = clamp_((b["residualStress"] * 0.2))
	b["log"].append(("Annealed at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C and slow-cooled."))
	b["completed"].add("anneal")
	return b

static func roughGrind(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	b["surfaceDecarbMm"] = maxf(0.0, (b["surfaceDecarbMm"] - p["removalMm"]))
	b["geometry"]["spineMm"] = maxf(1.0, (b["geometry"]["spineMm"] - (p["removalMm"] * 2.0)))
	b["geometry"]["behindEdgeMm"] = maxf(0.15, p["behindEdgeMm"])
	b["geometry"]["plungeRadiusMm"] = p["plungeRadiusMm"]
	b["residualStress"] = clamp_((b["residualStress"] + (((1.0 - p["symmetry"])) * 0.4)))
	b["geometry"]["bevelSkew"] = clamp_((1.0 - p["symmetry"]))
	b["defects"] = JS.filter(b["defects"], func(d): return (not ((d["kind"] == "forging-crack") and (d["flawMm"] < p["removalMm"]))))
	if (p["plungeRadiusMm"] < 1.0):
		addDefect(b, r, {"kind": "stress-riser", "stage": "rough-grind", "severity": clamp_((1.0 - p["plungeRadiusMm"])), "location": "ricasso", "posU": 0.02, "flawMm": (0.3 + ((1.0 - p["plungeRadiusMm"]))), "description": ("Sharp plunge line (radius " + JS.fixed(p["plungeRadiusMm"], 1.0) + " mm) — a stress riser where the blade meets the ricasso.")})
	else:
		removeDefects(b, ["stress-riser"])
	b["log"].append(("Rough ground: removed " + JS.fixed(p["removalMm"], 1.0) + " mm per side, " + JS.fixed(p["behindEdgeMm"], 1.0) + " mm left at the edge, plunge radius " + JS.fixed(p["plungeRadiusMm"], 1.0) + " mm."))
	b["completed"].add("rough-grind")
	saveRng(b, r)
	return b

static func austenitize(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	b["ht"] = JS.obj([freshHT(), {"austenitizeC": p["tempC"], "soakS": p["soakS"], "clay": (not (not JS.t(JS.at(p, "clay"))))}])
	var atmoDecarb = (1.0 if (p["atmosphere"] == "open-forge") else (0.7 if (p["atmosphere"] == "oven") else (0.08 if (p["atmosphere"] == "foil") else 0.03)))
	var D = carbonDiffusivity(p["tempC"])
	b["surfaceDecarbMm"] = sqrt((pow(b["surfaceDecarbMm"], 2.0) + ((((0.4 * D) * 1000000.0) * p["soakS"]) * atmoDecarb)))
	if ((p["atmosphere"] == "open-forge") and r.rchance((0.35 * ((1.1 - b["skill"]))))):
		addDefect(b, r, {"kind": "soft-spot", "stage": "austenitize", "severity": r.rrange(0.3, 0.7), "location": "edge", "flawMm": 0.0, "description": "Uneven forge heat: part of the edge never got hot enough and stayed soft."})
	for ph in JS.iter(b["phases"]):
		var m = getMaterial(ph["materialId"])
		if (m["base"] != "Fe"):
			continue
		ph["grainUm"] = growGrain(ph["grainUm"], p["tempC"], p["soakS"], coarseningC(m["id"]))
	b["structure"] = "austenitized"
	b["log"].append(("Austenitised at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C for " + JS.s(floorf((p["soakS"] / 60.0) + 0.5)) + " min (" + p["atmosphere"] + (", clay-coated" if JS.t(JS.at(p, "clay")) else "") + ")."))
	b["completed"].add("austenitize")
	saveRng(b, r)
	return b

static func quench(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	var q = JS.at(QUENCH_MEDIA, p["medium"])
	b["log"].append(("Quenched in " + q["name"] + (" (interrupted)" if JS.t(JS.at(p, "interrupted")) else "") + ", agitation " + JS.s(floorf((p["agitation"] * 100.0) + 0.5)) + "%."))
	b["completed"].add("quench")
	if ((b["structure"] != "austenitized") or (JS.at(b["ht"], "austenitizeC") == null)):
		saveRng(b, r)
		return b
	b["ht"]["quench"] = p["medium"]
	b["ht"]["interrupted"] = (not (not JS.t(JS.at(p, "interrupted"))))
	b["structure"] = "hardened"
	var edgeRole = edgeSection(b)
	var cSol = 0.0
	var alloy = 0.0
	for ph in JS.iter(JS.filter(b["phases"], func(x): return (x["section"] == edgeRole))):
		var m = getMaterial(ph["materialId"])
		if (m["base"] != "Fe"):
			continue
		var ss = solutionState(phaseComposition(b, ph), b["ht"]["austenitizeC"], JS.at(m, "pm"))
		cSol = maxf(cSol, JS.nn(JS.at(ss["sol"], "C"), 0.0))
		alloy = maxf(alloy, msTemp(ss["sol"]))
	var H = (q["h"] * ((1.0 + (0.6 * p["agitation"]))))
	b["ht"]["H"] = H
	b["ht"]["edgeAtQuenchMm"] = b["geometry"]["behindEdgeMm"]
	b["ht"]["spineAtQuenchMm"] = b["geometry"]["spineMm"]
	b["ht"]["quenchedToC"] = (60.0 if ((p["medium"] == "salt") or (p["medium"] == "hot-oil")) else 25.0)
	var thicknessRatio = (b["geometry"]["spineMm"] / maxf(0.2, b["geometry"]["behindEdgeMm"]))
	var grain = JS.maxa(JS.iter(JS.map(b["phases"], func(x): return x["grainUm"])))
	var cteMix = cteSpread(b)
	var S = (pow((q["crack"] * ((1.0 + (0.3 * p["agitation"])))), 2.4) * pow((cSol / 0.75), 1.5))
	S *= (0.75 + (0.06 * minf(thicknessRatio, 12.0)))
	S *= (1.0 + (0.8 * b["residualStress"]))
	S *= (1.35 if JS.some(b["defects"], func(d): return (d["kind"] == "stress-riser")) else 1.0)
	S *= (1.0 + (0.4 * smoothstep_(15.0, 60.0, grain)))
	S *= (1.0 + (0.08 * cteMix))
	S *= (1.0 + ((0.25 if (alloy < 150.0) else 0.0)))
	if JS.t(JS.at(p, "interrupted")):
		S *= 0.6
	if b["ht"]["clay"]:
		S *= 1.15
	var pCrack = (sigmoid((((S - 1.0)) * 6.0)) * ((1.15 - (0.3 * b["skill"]))))
	if r.rchance(pCrack):
		var sev = clamp_(r.rrange(0.4, 1.0))
		addDefect(b, r, {"kind": "quench-crack", "stage": "quench", "severity": sev, "location": ("edge" if (r.rnext() < 0.6) else "spine"), "flawMm": (1.0 + (6.0 * sev)), "description": ("Quench crack: " + q["name"] + " was too violent for this steel (" + JS.fixed(cSol, 2.0) + "% C in solution). Temper scale on the crack face — it cracked in the quench.")})
	var lengthF = (b["geometry"]["lengthMm"] / 250.0)
	var Hrel = (H / 20.0)
	var warpIdx = (((((((1.0 - p["straightEntry"])) * 1.5) + b["residualStress"]) + (0.15 * cteMix)) + (((-0.6) if (p["medium"] == "plate") else 0.0))) + ((0.3 if b["ht"]["clay"] else 0.0)))
	b["warpMm"] = maxf(0.0, (((((pow(Hrel, 0.4)) * lengthF) * warpIdx) * r.rrange(0.5, 1.5)) * ((1.1 - b["skill"]))))
	if b["ht"]["clay"]:
		b["warpMm"] *= 0.5
	if (b["warpMm"] > 0.6):
		addDefect(b, r, {"kind": "warp", "stage": "quench", "severity": clamp_((b["warpMm"] / 4.0)), "location": "body", "flawMm": 0.0, "description": ("Warped " + JS.fixed(b["warpMm"], 1.0) + " mm out of true in the quench.")})
	if r.rchance(((q["vapor"] * ((1.0 - p["agitation"]))) * ((1.1 - b["skill"])))):
		addDefect(b, r, {"kind": "soft-spot", "stage": "quench", "severity": r.rrange(0.4, 0.9), "location": "edge", "flawMm": 0.0, "description": "Vapour jacket: steam insulated part of the edge in the quench and it never hardened."})
	b["residualStress"] = clamp_((b["residualStress"] + 0.3))
	saveRng(b, r)
	return b

## Spread in thermal expansion across the billet's materials.
static func cteSpread(b):
	var vals = JS.map(primaryMaterials(b), cte)
	return (JS.maxa(JS.iter(vals)) - JS.mina(JS.iter(vals)))

static func cryo(b0, p):
	var b = clone(b0)
	b["ht"]["cryoC"] = p["tempC"]
	b["ht"]["cryoEfficiency"] = (exp(((-p["delayHours"]) / 6.0)) * ((0.4 if JS.t(float(b["ht"]["tempers"].size())) else 1.0)))
	b["log"].append(("Cryo at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C" + ((" after " + JS.s(p["delayHours"]) + " h") if JS.t(p["delayHours"]) else "") + "."))
	b["completed"].add("cryo")
	return b

static func temper(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	if true:
		var i = 0.0
		while (i < p["cycles"]):
			b["ht"]["tempers"].append({"tempC": p["tempC"], "hours": p["hours"]})
			i += 1.0
	if (b["structure"] == "hardened"):
		b["structure"] = "tempered"
	b["residualStress"] = clamp_((b["residualStress"] * ((0.5 if (p["tempC"] > 150.0) else 0.85))))
	if (JS.t(JS.at(p, "straighten")) and (b["warpMm"] > 0.0)):
		if ((p["tempC"] < 150.0) and r.rchance(0.4)):
			addDefect(b, r, {"kind": "quench-crack", "stage": "temper", "severity": 0.6, "location": "spine", "flawMm": 3.0, "description": "Cracked while being straightened before it was tempered enough."})
		b["warpMm"] *= 0.3
		if (b["warpMm"] < 0.6):
			removeDefects(b, ["warp"])
	b["log"].append(("Tempered " + JS.s(p["cycles"]) + "× " + JS.s(p["hours"]) + " h at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C" + (" (straightened between cycles)" if JS.t(JS.at(p, "straighten")) else "") + "."))
	b["completed"].add("temper")
	saveRng(b, r)
	return b

static func finalGrind(b0, p):
	var b = clone(b0)
	var r = rngOf(b)
	var removal = JS.nn(JS.at(p, "removalMm"), 0.3)
	b["surfaceDecarbMm"] = maxf(0.0, (b["surfaceDecarbMm"] - removal))
	b["geometry"]["behindEdgeMm"] = maxf(0.05, p["behindEdgeMm"])
	b["geometry"]["edgeAngle"] = clamp_(p["edgeAngle"], 8.0, 80.0)
	if JS.t(JS.at(p, "grind")):
		b["geometry"]["grind"] = p["grind"]
	if ((b["structure"] == "tempered") or (b["structure"] == "hardened")):
		var cool = (0.15 if (p["coolant"] == "wet") else (0.5 if (p["coolant"] == "dunk") else 1.0))
		var peak = ((120.0 + (((650.0 * p["aggression"]) * cool) / sqrt((maxf(0.1, p["behindEdgeMm"]) / 0.3)))) + r.rnormal(0.0, 30.0))
		b["ht"]["edgeExcursionC"] = maxf(b["ht"]["edgeExcursionC"], peak)
		var lastTemper = JS.maxa(([0.0] + JS.iter(JS.map(b["ht"]["tempers"], func(t): return t["tempC"]))))
		if ((peak > (lastTemper + 40.0)) and (peak > 200.0)):
			addDefect(b, r, {"kind": "grinding-burn", "stage": "final-grind", "severity": clamp_((((peak - lastTemper)) / 300.0)), "location": "edge", "flawMm": 0.0, "description": ("Grinding burn: the thin edge flashed to ~" + JS.s(floorf(peak + 0.5)) + " °C on the belt, re-tempering it soft" + (" and re-hardening a brittle skin" if (peak > 700.0) else "") + ".")})
	b["log"].append(("Final ground to " + JS.fixed(p["behindEdgeMm"], 2.0) + " mm behind a " + JS.s(p["edgeAngle"]) + "° edge (" + ("dry" if (p["coolant"] == "none") else p["coolant"]) + ")."))
	b["completed"].add("final-grind")
	saveRng(b, r)
	return b

static func applyFinish(b0, f):
	var b = clone(b0)
	b["finish"] = JS.obj([f])
	var bits = JS.filter([((f["etchant"] + " etch") if (f["etchant"] != "none") else ""), (("heat-coloured at " + JS.s(f["heatColorC"]) + " °C") if JS.t(JS.at(f, "heatColorC")) else ""), (("anodised at " + JS.s(f["anodizeV"]) + " V") if JS.t(JS.at(f, "anodizeV")) else ""), ("patinated" if JS.t(JS.at(f, "patina")) else ""), ("kurouchi finish" if JS.t(JS.at(f, "kurouchi")) else "")], JS.t)
	b["log"].append(("Finished: " + JS.either(JS.join(bits, ", "), "polished") + "."))
	b["completed"].add("finish")
	if (JS.t(JS.at(f, "heatColorC")) and (f["heatColorC"] > JS.maxa(([0.0] + JS.iter(JS.map(b["ht"]["tempers"], func(t): return t["tempC"])))))):
		b["ht"]["tempers"].append({"tempC": f["heatColorC"], "hours": 0.1})
	return b

static func sharpen(b0, p):
	var b = clone(b0)
	if JS.t(JS.at(p, "edgeAngle")):
		b["geometry"]["edgeAngle"] = p["edgeAngle"]
	b["sharpenedGrit"] = p["grit"]
	var apex = (420.0 / pow(p["grit"], 0.93))
	if p["strop"]:
		apex *= 0.6
	apex *= (1.0 + (((1.0 - clamp_(p["consistency"]))) * 0.8))
	b["apexUm"] = apex
	b["log"].append(("Sharpened to " + JS.s(p["grit"]) + " grit" + (" and stropped" if p["strop"] else "") + "."))
	b["completed"].add("sharpen")
	return b
## Canonical full process order, for UI and idle automation.
static var PROCESS_ORDER = ["billet", "prep", "forge-weld", "restack", "pattern", "shape", "normalize", "anneal", "rough-grind", "austenitize", "quench", "cryo", "temper", "final-grind", "finish", "sharpen"]

# ---- properties ----

static func fixedToughness(m):
	var _s17 = m["base"]
	if _s17 == "Ni":
		return 120.0
	elif _s17 == "Cu":
		return (100.0 if (m["id"] == "copper") else 55.0)
	elif _s17 == "Ag" or _s17 == "Au":
		return 80.0
	elif _s17 == "Ti":
		return (90.0 if (m["id"] == "ti-cp") else 55.0)
	elif _s17 == "Co":
		return 8.0
	elif _s17 == "ceramic":
		return 0.6
	elif _s17 == "glass":
		return 0.04
	else:
		return (150.0 if isAustenitic(m["comp"]) else 60.0)
static var NO_CARBIDES = {"M3C": 0.0, "CrC": 0.0, "MC": 0.0, "M6C": 0.0, "MN": 0.0, "CrN": 0.0, "total": 0.0, "sizeUm": 0.3}

static func zoneState(b, ph, zone):
	var m = getMaterial(ph["materialId"])
	var comp = phaseComposition(b, ph)
	if (((m["base"] != "Fe") or isAustenitic(m["comp"])) or JS.t(JS.at(m, "hvFixed"))):
		var hv = JS.nn(JS.at(m, "hvFixed"), 170.0)
		return {"hrc": hrcFromHv(hv), "hv": hv, "martensite": 0.0, "retainedAustenite": 0.0, "hardenedFrac": 0.0, "carbides": (JS.obj([NO_CARBIDES, {"CrC": 12.0, "total": 12.0, "sizeUm": 3.0}]) if (m["base"] == "Co") else NO_CARBIDES), "sol": comp, "untempered": false, "tme": 0.0, "maxTemperC": 0.0, "toughnessFtLb": fixedToughness(m)}
	var ht = b["ht"]
	var annealedSS = solutionState(comp, null, JS.at(m, "pm"))
	if ((JS.at(ht, "austenitizeC") == null) or (JS.at(ht, "quench") == null)):
		var base = ((pearliteHRC(JS.nn(JS.at(comp, "C"), 0.0)) - 6.0) if ((b["structure"] == "normalized") or (b["structure"] == "forged")) else (12.0 + (8.0 * minf(JS.nn(JS.at(comp, "C"), 0.0), 1.0))))
		var hv = (hvFromHrc(base) + (3.0 * annealedSS["carbides"]["total"]))
		return {"hrc": hrcFromHv(hv), "hv": hv, "martensite": 0.0, "retainedAustenite": 0.0, "hardenedFrac": 0.0, "carbides": annealedSS["carbides"], "sol": comp, "untempered": false, "tme": 0.0, "maxTemperC": 0.0, "toughnessFtLb": ((30.0 * exp(((-0.04) * annealedSS["carbides"]["total"]))) * pow(grainToughnessFactor(ph["grainUm"]), 0.5))}
	var alloyed = (((((JS.nn(JS.at(comp, "Cr"), 0.0)) + (JS.nn(JS.at(comp, "Mo"), 0.0))) + (JS.nn(JS.at(comp, "V"), 0.0))) + (JS.nn(JS.at(comp, "W"), 0.0))) > 3.0)
	var Ta = (ht["austenitizeC"] - (45.0 * exp(((-ht["soakS"]) / ((600.0 if alloyed else 120.0))))))
	var ss = solutionState(comp, Ta, JS.at(m, "pm"))
	var ct = criticalTemps(ss["sol"])
	var fAust = (smoothstep_(ct["ac1"], (ct["ac1"] + 25.0), Ta) if ((JS.nn(JS.at(comp, "C"), 0.0)) >= 0.77) else smoothstep_(ct["ac1"], ct["ac3"], Ta))
	var DI = idealDiameterInch(ss["sol"], ph["grainUm"])
	var zoneH = ((ht["H"] * 0.12) if ((zone == "spine") and ht["clay"]) else ht["H"])
	var thick = (ht["edgeAtQuenchMm"] if (zone == "edge") else ht["spineAtQuenchMm"])
	var hardFrac = (hardenedFraction(thick, zoneH, DI) * fAust)
	var ms = msTemp(ss["sol"])
	var fm = martensiteFraction(ms, ht["quenchedToC"])
	if (JS.at(ht, "cryoC") != null):
		var fmCryo = martensiteFraction(ms, ht["cryoC"])
		fm = (fm + (((fmCryo - fm)) * ht["cryoEfficiency"]))
	var ra = (1.0 - fm)
	var tMax = (JS.maxa(JS.iter(JS.map(ht["tempers"], func(t): return t["tempC"]))) if JS.t(float(ht["tempers"].size())) else 0.0)
	var hoursAtMax = JS.reduce(JS.filter(ht["tempers"], func(t): return (t["tempC"] >= (tMax - 15.0))), func(s, t): return (s + t["hours"]), 0.0)
	var hrcM = martensiteHRC(ss["sol"])
	var untempered = (float(ht["tempers"].size()) == 0.0)
	var tme = 0.0
	if (not untempered):
		var P = hollomonJaffe(tMax, hoursAtMax)
		hrcM = ((hrcM - temperLoss(P)) + secondaryHardening(ss["sol"], tMax))
		tme = (tmeSeverity(tMax, ss["sol"]) * ((0.6 if alloyed else 1.0)))
		var ttr = raTransformC(ss["sol"])
		var transformedPerCycle = smoothstep_((ttr - 40.0), (ttr + 40.0), tMax)
		var cycles = float(JS.filter(ht["tempers"], func(t): return (t["tempC"] >= (tMax - 15.0))).size())
		var raBefore = ra
		ra = (ra * pow((1.0 - (0.85 * transformedPerCycle)), cycles))
		if ((cycles == 1.0) and ((raBefore - ra) > 0.08)):
			untempered = true
	var hvMart = hvFromHrc(hrcM)
	var hvPearl = hvFromHrc(pearliteHRC(JS.nn(JS.at(ss["sol"], "C"), 0.0)))
	var hv = ((hardFrac * (((((1.0 - ra)) * hvMart) + (ra * 270.0)))) + (((1.0 - hardFrac)) * hvPearl))
	hv += (4.0 * ss["carbides"]["total"])
	var hrc = hrcFromHv(hv)
	var T = (baseToughnessFtLb(hrc, crackingCarbideVol(ss["carbides"]), (not (not JS.t(JS.at(m, "pm"))))) * grainToughnessFactor(ph["grainUm"]))
	if untempered:
		T *= 0.3
	elif (tMax < 150.0):
		T *= 0.55
	elif (tMax < 175.0):
		T *= 0.8
	T *= (1.0 - (0.45 * tme))
	T = ((hardFrac * T) + (((1.0 - hardFrac)) * 20.0))
	T *= exp(((-1.5) * (JS.nn(JS.at(m, "inclusions"), 0.05))))
	return {"hrc": hrc, "hv": hv, "martensite": fm, "retainedAustenite": (hardFrac * ra), "hardenedFrac": hardFrac, "carbides": ss["carbides"], "sol": ss["sol"], "untempered": untempered, "tme": tme, "maxTemperC": tMax, "toughnessFtLb": T}
static var CRACKLIKE = JS.JSet.new(["quench-crack", "forging-crack", "cold-shut", "incomplete-weld", "inclusions", "burnt", "intermetallic", "liquid-metal-embrittlement", "twist-tear", "stress-riser", "non-bonding-material"])

static func weighted(items, f):
	var tw = JS.either(JS.reduce(items, func(s, x): return (s + x["w"]), 0.0), 1.0)
	return (JS.reduce(items, func(s, x): return (s + (x["w"] * f.call(x["v"]))), 0.0) / tw)

static func computeProperties(b):
	var edgeRole = edgeSection(b)
	var edgePhases = JS.filter(b["phases"], func(p): return (p["section"] == edgeRole))
	var allPhases = b["phases"]
	var edgeZones = JS.map(edgePhases, func(p): return ({"w": p["frac"], "v": zoneState(b, p, "edge"), "m": getMaterial(p["materialId"])}))
	var spineZones = JS.map(allPhases, func(p): return ({"w": (p["frac"] * ((0.65 if (p["section"] == "body") else 0.35))), "v": zoneState(b, p, "spine"), "m": getMaterial(p["materialId"])}))
	var multi = ((float(allPhases.size()) > 1.0) or (float(b["sections"].size()) > 1.0))
	var edgeHV = weighted(edgeZones, func(z): return z["hv"])
	var spineHV = weighted(spineZones, func(z): return z["hv"])
	var angle = b["geometry"]["edgeAngle"]
	var tcc = weighted(edgeZones, func(z): return catraTcc(z["hrc"], angle, z["carbides"]))
	var carbideVol = weighted(edgeZones, func(z): return z["carbides"]["total"])
	var carbideSize = JS.maxa(JS.iter(JS.map(edgeZones, func(z): return z["v"]["carbides"]["sizeUm"])))
	var steelEdge = JS.filter(edgeZones, func(z): return ((((z["m"]["base"] == "Fe") or (z["m"]["base"] == "Co")) or (z["m"]["base"] == "ceramic")) or (z["m"]["base"] == "glass")))
	var minT = func(arr): return JS.mina(JS.iter(JS.map(JS.filter(arr, func(z): return (z["w"] > 0.04)), func(z): return z["v"]["toughnessFtLb"])))
	var layers = JS.reduce(b["sections"], func(s, x): return (s + x["layers"]), 0.0)
	var layerBonus = ((1.03 + (0.03 * (log(maxf(1.0, layers)) / log(10.0)))) if multi else 1.0)
	var bondF = ((0.35 + (0.65 * b["bond"]["mean"])) if multi else 1.0)
	var edgeT = ((((minT.call(steelEdge) if JS.t(float(steelEdge.size())) else minT.call(edgeZones))) * layerBonus) * bondF)
	var spineT = ((weighted(spineZones, func(z): return z["toughnessFtLb"]) * 0.5) + (minT.call(spineZones) * 0.5))
	spineT *= bondF
	var patT = JS.nn(JS.at(JS.at(PATTERNS, b["pattern"]["kind"]), "toughness"), 1.0)
	edgeT *= patT
	spineT *= patT
	var defects = b["defects"]
	var sevOf = func(k): return JS.reduce(JS.filter(defects, func(d): return (d["kind"] == k)), func(s, d): return maxf(s, d["severity"]), 0.0)
	var burnt = sevOf.call("burnt")
	if JS.t(burnt):
		edgeT *= (1.0 - (0.8 * burnt))
		spineT *= (1.0 - (0.8 * burnt))
	var inter = sevOf.call("intermetallic")
	if JS.t(inter):
		edgeT *= (1.0 - (0.7 * inter))
		spineT *= (1.0 - (0.7 * inter))
	var lme = sevOf.call("liquid-metal-embrittlement")
	if JS.t(lme):
		edgeT *= 0.15
		spineT *= 0.15
	var incl = (b["bond"]["inclusionFrac"] * ((1.0 if multi else 0.0)))
	edgeT *= exp(((-0.8) * incl))
	spineT *= exp(((-0.8) * incl))
	var edgeSkinHRC = hrcFromHv(edgeHV)
	var skinDepth = 0.0
	if ((b["surfaceDecarbMm"] > 0.01) and JS.t(JS.at(b["ht"], "quench"))):
		var loss = smoothstep_(0.01, 0.25, b["surfaceDecarbMm"])
		edgeSkinHRC = minf(edgeSkinHRC, (edgeSkinHRC - (22.0 * loss)))
		skinDepth = b["surfaceDecarbMm"]
	if ((b["ht"]["edgeExcursionC"] > 0.0) and JS.t(JS.at(b["ht"], "quench"))):
		var tMax = (JS.maxa(JS.iter(JS.map(b["ht"]["tempers"], func(t): return t["tempC"]))) if JS.t(float(b["ht"]["tempers"].size())) else 0.0)
		if (b["ht"]["edgeExcursionC"] > (tMax + 40.0)):
			var loss = (0.0 if (b["ht"]["edgeExcursionC"] > 720.0) else (temperLoss(hollomonJaffe(b["ht"]["edgeExcursionC"], 0.01)) - temperLoss(hollomonJaffe(maxf(tMax, 100.0), 2.0))))
			edgeSkinHRC = minf(edgeSkinHRC, (hrcFromHv(edgeHV) - maxf(0.0, loss)))
			skinDepth = maxf(skinDepth, 0.15)
			if (b["ht"]["edgeExcursionC"] > 720.0):
				edgeT *= 0.4
	var edgeHRC = hrcFromHv(edgeHV)
	var apexFloor = ((0.05 + (0.04 * carbideSize)) + (maxf(0.0, (55.0 - edgeHRC)) * 0.03))
	var isGlass = JS.every(edgeZones, func(z): return (z["m"]["base"] == "glass"))
	var apex = (0.02 if isGlass else maxf(b["apexUm"], apexFloor))
	var bess = (450.0 * pow(apex, 0.9))
	var corr = ((JS.mina(JS.iter(JS.map(JS.filter(edgeZones, func(z): return (z["w"] > 0.05)), func(z): return corrosionScore(z["v"]["sol"], isAustenitic(z["m"]["comp"]), ((z["m"]["base"] != "Fe") and (z["m"]["base"] != "Co")))))) - (2.0 * incl)) - ((1.5 if JS.t(sevOf.call("incomplete-weld")) else 0.0)))
	var g_ = b["geometry"]
	var isAxe = ((getBladeType(b["bladeTypeId"])["cls"] == "axe") if JS.t(JS.at(b, "bladeTypeId")) else false)
	var vol = bladeVolumeMm3(g_["lengthMm"], g_["widthMm"], g_["spineMm"], isAxe)
	var rho = weighted(JS.map(allPhases, func(p): return ({"w": p["frac"], "v": getMaterial(p["materialId"])})), density)
	var E = weighted(JS.map(allPhases, func(p): return ({"w": p["frac"], "v": getMaterial(p["materialId"])})), youngsGPa)
	var sec = bendingSection(g_["widthMm"], g_["spineMm"])
	var flaws = JS.map(JS.filter(defects, func(d): return (CRACKLIKE.has(d["kind"]) and (d["flawMm"] > 0.0))), func(d): return ({"defectId": d["id"], "sizeMm": (d["flawMm"] * ((0.5 + (0.5 * d["severity"])))), "location": d["location"]}))
	var grain = JS.maxa(JS.iter(JS.map(allPhases, func(p): return p["grainUm"])))
	flaws.append({"defectId": null, "sizeMm": ((maxf(carbideSize, (grain / 2.0)) / 1000.0) * 4.0), "location": "body"})
	var spineHRC = hrcFromHv(spineHV)
	var ductility = func(hrc, T): return ((0.004 + (0.3 * exp(((-((hrc - 15.0))) / 7.0)))) + (0.0006 * T))
	return {"edgeHRC": edgeHRC, "spineHRC": spineHRC, "edgeSkinHRC": edgeSkinHRC, "edgeSkinDepthMm": skinDepth, "edgeYieldMPa": (utsFromHv(edgeHV) * ((0.85 if (edgeHRC > 45.0) else 0.6))), "spineYieldMPa": (utsFromHv(spineHV) * ((0.85 if (spineHRC > 45.0) else 0.6))), "spineUtsMPa": utsFromHv(spineHV), "edgeToughness": edgeT, "spineToughness": spineT, "edgeKIc": (0.8 if isGlass else (8.0 if JS.every(edgeZones, func(z): return (z["m"]["base"] == "ceramic")) else kIcFromFtLb(edgeT))), "spineKIc": kIcFromFtLb(spineT), "tccMm": tcc, "carbideVol": carbideVol, "carbideSizeUm": carbideSize, "corrosion": clamp_(corr, 0.0, 10.0), "apexUm": apex, "bess": bess, "massG": (((vol / 1000.0)) * rho), "youngsGPa": E, "sectionZmm3": sec["Z"], "lengthMm": g_["lengthMm"], "edgeAngle": g_["edgeAngle"], "behindEdgeMm": g_["behindEdgeMm"], "warpMm": b["warpMm"], "flaws": flaws, "spineDuctility": ductility.call(spineHRC, spineT), "edgeDuctility": ductility.call(edgeHRC, edgeT), "structure": b["structure"], "layers": layers, "bondQuality": (b["bond"]["mean"] if multi else 1.0)}

static func recommendHeatTreat(materialId, edgeMm = null, spineMm = null):
	if edgeMm == null:
		edgeMm = 1.5
	if spineMm == null:
		spineMm = 4.5
	var m = getMaterial(materialId)
	var notes = []
	if (((m["base"] != "Fe") or isAustenitic(m["comp"])) or JS.t(JS.at(m, "hvFixed"))):
		return {"austenitizeC": 0.0, "soakMin": 0.0, "quench": "air", "temperC": 0.0, "temperCycles": 0.0, "normalizeC": 0.0, "cryo": false, "notes": [(m["name"] + " can't be hardened by quenching.")]}
	var c = m["comp"]
	var ct = criticalTemps(solutionState(c, 1000.0, JS.at(m, "pm"))["sol"])
	var alloyed = (((((JS.nn(JS.at(c, "Cr"), 0.0)) + (JS.nn(JS.at(c, "Mo"), 0.0))) + (JS.nn(JS.at(c, "V"), 0.0))) + (JS.nn(JS.at(c, "W"), 0.0))) > 3.0)
	var tCap = (1180.0 if ((JS.nn(JS.at(c, "Cr"), 0.0)) >= 10.5) else 1220.0)
	var csMax = JS.nn(JS.at(solutionState(c, 1200.0, JS.at(m, "pm"))["sol"], "C"), 0.0)
	var target = minf(0.55, (csMax * 0.97))
	var reach = tCap
	if true:
		var T = floorf((ct["ac1"] + 25.0) + 0.5)
		while (T <= tCap):
			if ((JS.nn(JS.at(solutionState(c, T, JS.at(m, "pm"))["sol"], "C"), 0.0)) >= target):
				reach = T
				break
			T += 5.0
	var Ta = minf(tCap, JS.maxa([reach, (ct["ac1"] + 75.0), ((ct["ac3"] + 30.0) if ((JS.nn(JS.at(c, "C"), 0.0)) < 0.77) else 0.0)]))
	var ss = solutionState(c, Ta, JS.at(m, "pm"))
	var DI = idealDiameterInch(ss["sol"], JS.nn(JS.at(m, "grainUm"), 10.0))
	var order = ["air", "forced-air", "plate", "canola", "slow-oil", "medium-oil", "fast-oil", "water", "brine"]
	var quench_ = "brine"
	for q in JS.iter(order):
		var h = (JS.at(QUENCH_MEDIA, q)["h"] * 1.3)
		if ((hardenedFraction(spineMm, h, DI) > 0.97) and (hardenedFraction(edgeMm, h, DI) > 0.99)):
			quench_ = q
			break
	if ((quench_ == "water") or (quench_ == "brine")):
		notes.append("Shallow-hardening steel: needs water/brine — high crack risk. Interrupt the quench.")
	if alloyed:
		notes.append("Alloyed steel: soak longer so carbides dissolve; foil-wrap to stop decarb.")
	var ms = msTemp(ss["sol"])
	var cryo_ = ((ms < 140.0) or (alloyed and (ms < 230.0)))
	if cryo_:
		notes.append(("Low Ms (~" + JS.s(floorf(ms + 0.5)) + " °C): cryo right after the quench to convert retained austenite."))
	return {"austenitizeC": (floorf((Ta / 5.0) + 0.5) * 5.0), "soakMin": (20.0 if alloyed else 5.0), "quench": quench_, "temperC": (540.0 if ((alloyed and ((JS.nn(JS.at(c, "Cr"), 0.0)) < 10.5)) and (((JS.nn(JS.at(c, "Mo"), 0.0)) + (JS.nn(JS.at(c, "W"), 0.0))) > 3.0)) else 200.0), "temperCycles": 2.0, "normalizeC": (floorf((clamp_((ct["upper"] + 50.0), 845.0, 1050.0) / 5.0) + 0.5) * 5.0), "cryo": cryo_, "notes": notes}

static func appraise(b):
	var ideal = JS.json_clone(JS.obj([b, {"completed": []}]))
	ideal["completed"] = JS.JSet.new()
	ideal["defects"] = []
	ideal["bond"] = {"mean": 1.0, "worst": 1.0, "inclusionFrac": 0.0, "welded": true}
	ideal["surfaceDecarbMm"] = 0.0
	ideal["warpMm"] = 0.0
	ideal["carbonHomog"] = b["carbonHomog"]
	for p in JS.iter(ideal["phases"]):
		p["grainUm"] = JS.nn(JS.at(getMaterial(p["materialId"]), "grainUm"), 10.0)
	var edgeMat = JS.sort(JS.filter(b["phases"], func(p): return (p["section"] == edgeSection(b))), func(a, c): return (c["frac"] - a["frac"]))[0]
	var rec = recommendHeatTreat(edgeMat["materialId"], 1.5, b["geometry"]["spineMm"])
	ideal["ht"] = {"austenitizeC": JS.either(rec["austenitizeC"], null), "soakS": (rec["soakMin"] * 60.0), "clay": b["ht"]["clay"], "quench": (rec["quench"] if JS.t(rec["austenitizeC"]) else null), "quenchedToC": 25.0, "interrupted": false, "cryoC": ((-78.0) if rec["cryo"] else null), "cryoEfficiency": (1.0 if rec["cryo"] else 0.0), "tempers": ([{"tempC": rec["temperC"], "hours": 2.0}, {"tempC": rec["temperC"], "hours": 2.0}] if JS.t(rec["temperCycles"]) else []), "edgeExcursionC": 0.0, "H": (JS.at(QUENCH_MEDIA, rec["quench"])["h"] * 1.3), "edgeAtQuenchMm": 1.5, "spineAtQuenchMm": b["geometry"]["spineMm"]}
	ideal["structure"] = ("tempered" if JS.t(rec["austenitizeC"]) else "normalized")
	var p = computeProperties(ideal)
	var r = JS.Rng.new(b["id"])
	var spread = (1.0 - (0.6 * b["skill"]))
	var range_ = func(v, rel, abs_ = null):
		if abs_ == null:
			abs_ = 0.0
		var w = ((((absf(v) * rel) + abs_)) * spread)
		var c = (v + r.rnormal(0.0, (w * 0.2)))
		return [maxf(0.0, (c - w)), (c + w)]
	return {"edgeHRC": range_.call(p["edgeHRC"], 0.0, 2.0), "toughness": range_.call(p["edgeToughness"], 0.25), "edgeRetention": range_.call(p["tccMm"], 0.2), "corrosion": range_.call(p["corrosion"], 0.0, 0.8), "massG": floorf(p["massG"] + 0.5), "notes": rec["notes"]}

# ---- targets ----
static var TARGETS = [{"id": "hair", "name": "Arm hair", "gc": 0.05, "thicknessMm": 0.08, "engagedMm": 20.0, "abrasive": 0.01, "hv": 15.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.0, "needsBiteUm": 0.45}, {"id": "paper", "name": "Printer paper", "gc": 0.4, "thicknessMm": 0.1, "engagedMm": 60.0, "abrasive": 0.12, "hv": 15.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.0, "needsBiteUm": 2.0}, {"id": "tomato", "name": "Tomato", "gc": 0.3, "thicknessMm": 60.0, "engagedMm": 40.0, "abrasive": 0.02, "hv": 2.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.1, "needsBiteUm": 1.6}, {"id": "catra-card", "name": "CATRA silica card", "gc": 1.0, "thicknessMm": 10.0, "engagedMm": 40.0, "abrasive": 1.0, "hv": 40.0, "hardHitChance": 0.02, "hardHitHv": 1100.0, "wedge": 0.2}, {"id": "cardboard", "name": "Corrugated cardboard", "gc": 1.5, "thicknessMm": 4.0, "engagedMm": 80.0, "abrasive": 0.12, "hv": 30.0, "hardHitChance": 0.03, "hardHitHv": 1100.0, "wedge": 0.1}, {"id": "manila", "name": "1\" manila rope", "gc": 3.5, "thicknessMm": 25.0, "engagedMm": 30.0, "abrasive": 0.05, "hv": 30.0, "hardHitChance": 0.05, "hardHitHv": 1100.0, "wedge": 0.4}, {"id": "nylon", "name": "Nylon rope", "gc": 14.0, "thicknessMm": 20.0, "engagedMm": 25.0, "abrasive": 0.05, "hv": 12.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.6}, {"id": "leather", "name": "Veg-tan leather 4 mm", "gc": 15.0, "thicknessMm": 4.0, "engagedMm": 60.0, "abrasive": 0.1, "hv": 20.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.3}, {"id": "rawhide", "name": "Rawhide", "gc": 25.0, "thicknessMm": 5.0, "engagedMm": 50.0, "abrasive": 0.1, "hv": 25.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.5}, {"id": "meat", "name": "Raw beef", "gc": 1.2, "thicknessMm": 40.0, "engagedMm": 100.0, "abrasive": 0.02, "hv": 3.0, "hardHitChance": 0.02, "hardHitHv": 60.0, "wedge": 0.2}, {"id": "fish", "name": "Whole fish", "gc": 1.2, "thicknessMm": 40.0, "engagedMm": 80.0, "abrasive": 0.03, "hv": 3.0, "hardHitChance": 0.1, "hardHitHv": 45.0, "wedge": 0.15}, {"id": "bone", "name": "Beef bone", "gc": 2.5, "thicknessMm": 30.0, "engagedMm": 40.0, "abrasive": 0.15, "hv": 50.0, "hardHitChance": 0.4, "hardHitHv": 65.0, "wedge": 1.2}, {"id": "pine", "name": "Pine 2×4 (cross-grain)", "gc": 12.0, "thicknessMm": 89.0, "engagedMm": 38.0, "abrasive": 0.03, "hv": 4.0, "hardHitChance": 0.12, "hardHitHv": 25.0, "wedge": 1.0}, {"id": "oak", "name": "White oak (cross-grain)", "gc": 20.0, "thicknessMm": 89.0, "engagedMm": 38.0, "abrasive": 0.05, "hv": 9.0, "hardHitChance": 0.1, "hardHitHv": 30.0, "wedge": 1.2}, {"id": "bamboo", "name": "Green bamboo", "gc": 15.0, "thicknessMm": 40.0, "engagedMm": 40.0, "abrasive": 0.2, "hv": 9.0, "hardHitChance": 0.15, "hardHitHv": 1100.0, "wedge": 0.8}, {"id": "gel", "name": "Ballistic gel (10%)", "gc": 2.0, "thicknessMm": 60.0, "engagedMm": 100.0, "abrasive": 0.01, "hv": 1.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.3}, {"id": "skin-sim", "name": "Skin simulant", "gc": 5.0, "thicknessMm": 2.0, "engagedMm": 100.0, "abrasive": 0.02, "hv": 2.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.1}, {"id": "synbone", "name": "Synthetic bone", "gc": 12.0, "thicknessMm": 6.0, "engagedMm": 40.0, "abrasive": 0.15, "hv": 50.0, "hardHitChance": 0.3, "hardHitHv": 65.0, "wedge": 1.2}, {"id": "linen", "name": "Quilted linen", "gc": 9.0, "thicknessMm": 12.0, "engagedMm": 80.0, "abrasive": 0.06, "hv": 6.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.4}, {"id": "tatami", "name": "Soaked tatami mat", "gc": 4.0, "thicknessMm": 100.0, "engagedMm": 110.0, "abrasive": 0.02, "hv": 3.0, "hardHitChance": 0.02, "hardHitHv": 30.0, "wedge": 0.5}, {"id": "bottle", "name": "Water bottle", "gc": 3.0, "thicknessMm": 65.0, "engagedMm": 70.0, "abrasive": 0.02, "hv": 8.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.2}, {"id": "copper-wire", "name": "4 mm copper wire", "gc": 60.0, "thicknessMm": 4.0, "engagedMm": 4.0, "abrasive": 0.05, "hv": 50.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 0.4}, {"id": "brass-rod", "name": "Brass rod (ABS edge test)", "gc": 400.0, "thicknessMm": 6.0, "engagedMm": 6.0, "abrasive": 0.05, "hv": 120.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 2.0}, {"id": "nail", "name": "Steel nail", "gc": 150.0, "thicknessMm": 3.5, "engagedMm": 3.5, "abrasive": 0.1, "hv": 170.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 1.5}, {"id": "sheet-steel", "name": "1 mm sheet steel", "gc": 120.0, "thicknessMm": 1.0, "engagedMm": 40.0, "abrasive": 0.1, "hv": 150.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 1.0}, {"id": "chainmail", "name": "Riveted chain mail", "gc": 200.0, "thicknessMm": 3.0, "engagedMm": 30.0, "abrasive": 0.1, "hv": 200.0, "hardHitChance": 0.5, "hardHitHv": 220.0, "wedge": 1.5}, {"id": "armor", "name": "2 mm armour plate", "gc": 400.0, "thicknessMm": 2.0, "engagedMm": 40.0, "abrasive": 0.1, "hv": 350.0, "hardHitChance": 0.0, "hardHitHv": 0.0, "wedge": 2.0}, {"id": "granite", "name": "Granite rock", "gc": 2000.0, "thicknessMm": 50.0, "engagedMm": 20.0, "abrasive": 6.0, "hv": 900.0, "hardHitChance": 1.0, "hardHitHv": 1100.0, "wedge": 3.0}]
static var TESTS = [{"id": "shave", "name": "Shave arm hair", "mode": "shave", "targetId": "hair", "reps": 3.0, "description": "Does it shave? A razor apex test."}, {"id": "paper", "name": "Paper slice", "mode": "slice", "targetId": "paper", "reps": 10.0, "description": "Clean, silent slices mean a crisp apex."}, {"id": "tomato", "name": "Tomato skin", "mode": "push", "targetId": "tomato", "reps": 5.0, "description": "Bite without sawing."}, {"id": "catra", "name": "CATRA card test", "mode": "slice", "targetId": "catra-card", "reps": 60.0, "description": "60 strokes through silica card — the lab edge-retention test."}, {"id": "cardboard", "name": "Cardboard breakdown", "mode": "slice", "targetId": "cardboard", "reps": 150.0, "description": "Abrasive, everyday wear."}, {"id": "rope", "name": "1\" manila rope cuts", "mode": "chop", "targetId": "manila", "reps": 20.0, "description": "BladeSports-style rope: sharpness and abrasion."}, {"id": "nylon", "name": "Nylon rope", "mode": "slice", "targetId": "nylon", "reps": 20.0, "description": "Tough, slippery fibres."}, {"id": "leather", "name": "Leather strips", "mode": "slice", "targetId": "leather", "reps": 30.0, "description": "Slicing heavy leather."}, {"id": "rawhide", "name": "Rawhide", "mode": "slice", "targetId": "rawhide", "reps": 15.0, "description": "Very tough, fibrous."}, {"id": "butcher", "name": "Butchery (meat)", "mode": "slice", "targetId": "meat", "reps": 80.0, "description": "Long slicing session."}, {"id": "fish", "name": "Fish filleting", "mode": "slice", "targetId": "fish", "reps": 30.0, "description": "Thin bones nick fine edges."}, {"id": "bone", "name": "Bone split", "mode": "chop", "targetId": "bone", "reps": 10.0, "description": "Impact into hard, abrasive bone."}, {"id": "pine", "name": "Pine 2×4 chop", "mode": "chop", "targetId": "pine", "reps": 20.0, "description": "Chop through a 2×4 (ABS test chops it twice)."}, {"id": "oak", "name": "Oak chop", "mode": "chop", "targetId": "oak", "reps": 20.0, "description": "Dense hardwood."}, {"id": "bamboo", "name": "Bamboo", "mode": "chop", "targetId": "bamboo", "reps": 20.0, "description": "Silica-laden and springy."}, {"id": "tatami", "name": "Tameshigiri (tatami)", "mode": "chop", "targetId": "tatami", "reps": 10.0, "description": "Clean cuts through rolled mats — swords."}, {"id": "dummy-slash", "name": "Gel dummy: slash", "mode": "slice", "targetId": "gel", "reps": 1.0, "description": "Slash the ballistic-gel dummy."}, {"id": "dummy-chop", "name": "Gel dummy: chop", "mode": "chop", "targetId": "gel", "reps": 1.0, "description": "Chop into the ballistic-gel dummy."}, {"id": "dummy-stab", "name": "Gel dummy: stab", "mode": "push", "targetId": "gel", "reps": 1.0, "description": "Stab the ballistic-gel dummy."}, {"id": "dummy-draw", "name": "Gel dummy: draw cut", "mode": "slice", "targetId": "gel", "reps": 1.0, "description": "Press and pull through the gel."}, {"id": "dummy-lunge", "name": "Gel dummy: lunge", "mode": "push", "targetId": "gel", "reps": 1.0, "description": "Two-handed thrust with body weight."}, {"id": "dummy-twist", "name": "Gel dummy: stab and twist", "mode": "push", "targetId": "gel", "reps": 1.0, "description": "Stab, then wrench the blade."}, {"id": "bottle", "name": "Water bottle", "mode": "chop", "targetId": "bottle", "reps": 10.0, "description": "Free-hanging bottle cut."}, {"id": "copper", "name": "Copper wire", "mode": "chop", "targetId": "copper-wire", "reps": 5.0, "description": "Soft metal — edge deformation."}, {"id": "brass", "name": "Brass rod edge flex (ABS)", "mode": "push", "targetId": "brass-rod", "reps": 3.0, "description": "Edge should flex and return — not chip, not stay bent."}, {"id": "nail", "name": "Nail chop", "mode": "chop", "targetId": "nail", "reps": 3.0, "description": "Abuse test."}, {"id": "sheet", "name": "Sheet steel chop", "mode": "chop", "targetId": "sheet-steel", "reps": 5.0, "description": "Abuse test."}, {"id": "mail", "name": "Chain mail", "mode": "chop", "targetId": "chainmail", "reps": 5.0, "description": "Armour — test for swords and axes."}, {"id": "armor", "name": "Armour plate", "mode": "chop", "targetId": "armor", "reps": 3.0, "description": "Hardened plate."}, {"id": "granite", "name": "Granite", "mode": "chop", "targetId": "granite", "reps": 1.0, "description": "Why would you do that."}, {"id": "spine", "name": "Spine whack", "mode": "spine-whack", "reps": 3.0, "description": "Slap the spine on a steel table — impact toughness."}, {"id": "pry", "name": "Pry test", "mode": "pry", "reps": 3.0, "description": "Lever the tip sideways out of wood."}, {"id": "flex", "name": "90° flex in a vise (ABS)", "mode": "flex", "reps": 1.0, "description": "Bend to 90°: must not break. Needs a soft spine."}, {"id": "soak", "name": "Salt water, 48 h", "mode": "soak", "reps": 1.0, "description": "Corrosion: rust, pitting, and anything hiding in the welds."}, {"id": "teardown", "name": "Destructive teardown", "mode": "teardown", "reps": 1.0, "description": "Break the blade, etch the cross-section — reveals everything. Destroys the blade."}]
static var ABS_JOURNEYMAN = ["rope", "pine", "shave", "brass", "flex"]

static func getTarget(id):
	var t = JS.find(TARGETS, func(x): return (x["id"] == id))
	if (not JS.t(t)):
		push_error(("Unknown target '" + id + "'"))
		return null
	return t

static func getTest(id):
	var t = JS.find(TESTS, func(x): return (x["id"] == id))
	if (not JS.t(t)):
		push_error(("Unknown test '" + id + "'"))
		return null
	return t

# ---- testgrounds ----
static var R_DULL = 2.2

static func diagnose(b, props):
	var out = []
	var n = [0.0]
	var add = func(kind, severity, description, location = null):
		if location == null:
			location = "edge"
		return JS.push(out, [{"id": ("x" + JS.s(JS.inc(n))), "kind": kind, "stage": "heat-treat", "severity": clamp_(severity), "location": location, "posU": 0.5, "flawMm": 0.0, "revealed": false, "description": description}])
	var steelPhases = JS.filter(b["phases"], func(p): return (p["section"] == edgeSection(b)))
	var zs = JS.filter(JS.map(steelPhases, func(p): return ({"p": p, "z": zoneState(b, p, "edge")})), func(x): return ((x["z"]["hardenedFrac"] > 0.0) or (x["z"]["maxTemperC"] >= 0.0)))
	var _f18 = func(p):
		var rec = recommendHeatTreat(p["materialId"])
		return (rec["austenitizeC"] > 0.0)
	var hardenable = JS.some(steelPhases, _f18)
	if (not hardenable):
		return out
	var ht = b["ht"]
	if ((JS.at(ht, "quench") == null) or (JS.at(ht, "austenitizeC") == null)):
		add.call("not-hardened", 1.0, ("The blade was never hardened — no austenitise and quench." if (JS.at(ht, "austenitizeC") == null) else "Heated for hardening but never quenched."))
		return out
	var hf = JS.reduce(zs, func(s, x): return (s + (x["z"]["hardenedFrac"] * x["p"]["frac"])), 0.0)
	if (hf < 0.9):
		add.call("incomplete-hardening", (1.0 - hf), ("Only ~" + JS.s(floorf((hf * 100.0) + 0.5)) + "% of the edge became martensite: the quench was too slow for this steel and thickness, or the austenitising heat too low."))
	if JS.some(zs, func(x): return x["z"]["untempered"]):
		add.call("untempered", 1.0, ("A single temper left fresh, untempered martensite from retained austenite. Glass-brittle." if JS.t(float(ht["tempers"].size())) else "Never tempered — untempered martensite is as brittle as glass."))
	var tMax = (JS.maxa(JS.iter(JS.map(ht["tempers"], func(t): return t["tempC"]))) if JS.t(float(ht["tempers"].size())) else 0.0)
	if (JS.t(float(ht["tempers"].size())) and (tMax < 150.0)):
		add.call("under-tempered", (((150.0 - tMax)) / 100.0), ("Tempered at only " + JS.s(floorf(tMax + 0.5)) + " °C — barely stress-relieved, still brittle."))
	var tme = JS.maxa((JS.iter(JS.map(zs, func(x): return x["z"]["tme"])) + [0.0]))
	if (tme > 0.35):
		add.call("temper-embrittlement", tme, ("Tempered at " + JS.s(floorf(tMax + 0.5)) + " °C, inside the tempered-martensite-embrittlement band (~230–370 °C): softer AND more brittle."))
	var ra = JS.maxa((JS.iter(JS.map(zs, func(x): return x["z"]["retainedAustenite"])) + [0.0]))
	if (ra > 0.15):
		add.call("retained-austenite", (((ra - 0.1)) * 3.0), (JS.s(floorf((ra * 100.0) + 0.5)) + "% retained austenite: soft, unstable edge that burrs and rolls."))
	var rec = recommendHeatTreat(JS.sort(steelPhases, func(a, c): return (c["frac"] - a["frac"]))[0]["materialId"])
	if (JS.t(rec["austenitizeC"]) and (ht["austenitizeC"] > (rec["austenitizeC"] + 45.0))):
		add.call("over-austenitized", (((ht["austenitizeC"] - rec["austenitizeC"])) / 150.0), ("Austenitised at " + JS.s(floorf(ht["austenitizeC"] + 0.5)) + " °C, ~" + JS.s(floorf((ht["austenitizeC"] - rec["austenitizeC"]) + 0.5)) + " °C too hot: grain growth and retained austenite."))
	var grain = JS.maxa(JS.iter(JS.map(b["phases"], func(p): return p["grainUm"])))
	if (grain > 20.0):
		add.call("coarse-grain", smoothstep_(20.0, 70.0, grain), ("Coarse grain (~" + JS.s(floorf(grain + 0.5)) + " µm): the fracture face sparkles. Toughness collapses."), "body")
	if ((props["edgeHRC"] < 52.0) and (tMax > 300.0)):
		add.call("over-tempered", (((55.0 - props["edgeHRC"])) / 15.0), ("Tempered at " + JS.s(floorf(tMax + 0.5)) + " °C — too hot for a cutting edge (" + JS.fixed(props["edgeHRC"], 0.0) + " HRC)."))
	if ((props["edgeSkinDepthMm"] > 0.04) and (b["surfaceDecarbMm"] > 0.03)):
		add.call("decarb", smoothstep_(0.03, 0.25, b["surfaceDecarbMm"]), ("Decarburised skin ~" + JS.fixed(b["surfaceDecarbMm"], 2.0) + " mm deep: soft edge until it's ground or worn away."))
	return out

static func startSession(blade, seed_ = null):
	var b = JS.json_clone(JS.obj([blade, {"completed": JS.iter(blade["completed"])}]))
	b["completed"] = JS.JSet.new(blade["completed"])
	var props = computeProperties(b)
	b["defects"] = (JS.iter(JS.map(b["defects"], func(d): return (JS.obj([d])))) + JS.iter(diagnose(b, props)))
	var rng = JS.Rng.new(JS.nn(seed_, (b["id"] + ":tg")))
	return {"blade": b, "props": props, "rngState": rng.state, "r0": props["apexUm"], "cardCum": 0.0, "rRoll": 0.0, "chips": [], "rolledCount": 0.0, "setDeg": 0.0, "cracked": false, "destroyed": false, "delaminated": false, "skinGone": (props["edgeSkinDepthMm"] <= 0.0), "history": []}

## Re-sharpen between tests: removes wear, rolls, small chips and some decarb skin.
static func resharpen(s):
	s["cardCum"] = 0.0
	s["rRoll"] = 0.0
	s["chips"] = JS.filter(JS.map(s["chips"], func(c): return (c - 0.3)), func(c): return (c > 0.05))
	s["r0"] = s["props"]["apexUm"]
	if (s["props"]["edgeSkinDepthMm"] < 0.1):
		s["skinGone"] = true

static func bessOf(apexUm):
	return (450.0 * pow(apexUm, 0.9))

static func currentApex(s, tccLocal):
	var p = clamp_((s["cardCum"] / maxf(5.0, tccLocal)), 0.0, 3.0)
	var wear = (s["r0"] + (((R_DULL - s["r0"])) * pow(p, 0.6)))
	var chipPenalty = (JS.reduce(s["chips"], func(a, c): return (a + c), 0.0) * 2.0)
	return ((wear + s["rRoll"]) + chipPenalty)

static func reveal(s, kinds, filter = null):
	var found = JS.filter(s["blade"]["defects"], func(d): return (((not d["revealed"]) and kinds.has(d["kind"])) and ((not JS.t(filter)) or filter.call(d))))
	for d in JS.iter(found):
		d["revealed"] = true
	return found

static func localEdge(s, r):
	var p = s["props"]
	var u = r.rnext()
	var hrc = p["edgeHRC"]
	var skin = false
	if ((not s["skinGone"]) and (p["edgeSkinDepthMm"] > 0.0)):
		hrc = p["edgeSkinHRC"]
		skin = true
	for d in JS.iter(s["blade"]["defects"]):
		if ((d["kind"] == "soft-spot") and (absf((u - d["posU"])) < (0.08 + (0.12 * d["severity"])))):
			hrc = minf(hrc, (p["edgeHRC"] - (20.0 * d["severity"])))
		if (((d["kind"] == "cladding-at-edge") and (u > (d["posU"] - (0.25 * d["severity"])))) and (u < (d["posU"] + 0.1))):
			hrc = minf(hrc, (p["spineHRC"] - 5.0))
	var hv = hvFromHrc(hrc)
	return {"hrc": hrc, "u": u, "skin": skin, "yieldMPa": (utsFromHv(hv) * ((0.85 if (hrc > 45.0) else 0.6))), "kic": p["edgeKIc"], "tcc": maxf(5.0, (p["tccMm"] + (15.8 * ((hrc - p["edgeHRC"])))))}

static func chopEnergyJ(b, p):
	var bt = (getBladeType(b["bladeTypeId"]) if JS.t(JS.at(b, "bladeTypeId")) else null)
	var v = JS.nn(JS.at(bt, "swingMs"), 10.0)
	var m = (p["massG"] / 1000.0)
	return (((0.5 * (((0.35 * m) + 0.12))) * v) * v)

static func runTest(s, testId):
	var test = getTest(testId)
	var r = JS.Rng.new(1.0)
	r.state = s["rngState"]
	var p = s["props"]
	var b = s["blade"]
	var events = []
	var revealedAll = []
	var ev = func(rep, type, message, rev = null):
		if rev == null:
			rev = []
		JS.push(revealedAll, JS.iter(rev))
		events.append({"rep": rep, "type": type, "message": message, "revealed": JS.map(rev, func(d): return d["description"])})
	var bessBefore = bessOf(currentApex(s, p["tccMm"]))
	var cutsThrough = 0.0
	var strokeSum = 0.0
	var repsRun = 0.0
	if s["destroyed"]:
		return {"testId": testId, "testName": test["name"], "repsRun": 0.0, "cutsThrough": 0.0, "bessBefore": bessBefore, "bessAfter": bessBefore, "events": [{"rep": 0.0, "type": "info", "message": "The blade is broken.", "revealed": []}], "revealed": [], "destroyed": true, "verdict": "Broken blades can't be tested.", "score": 0.0}
	if (((s["props"]["warpMm"] > 0.6) and (test["mode"] != "soak")) and (test["mode"] != "teardown")):
		var rv = reveal(s, ["warp"])
		if JS.t(float(rv.size())):
			ev.call(0.0, "wander", ("The blade pulls off line — it's " + JS.fixed(p["warpMm"], 1.0) + " mm out of true."), rv)
	var _s19 = test["mode"]
	if _s19 == "soak":
		repsRun = 1.0
		var c = (p["corrosion"] + r.rnormal(0.0, 0.4))
		if (c < 3.0):
			ev.call(1.0, "rust", "Orange rust bloomed across the blade overnight.", reveal(s, ["inclusions", "incomplete-weld", "cold-shut"]))
		elif (c < 6.0):
			ev.call(1.0, "rust", "Light rust spotting, worst along the edge.", reveal(s, ["inclusions", "incomplete-weld"]))
		else:
			ev.call(1.0, "clean", "Came out clean.")
		if (JS.some(b["defects"], func(d): return ((d["kind"] == "incomplete-weld") or (d["kind"] == "cold-shut"))) and (c >= 3.0)):
			ev.call(1.0, "rust", "Rust is bleeding out of fine lines in the pattern — water got inside unwelded layers.", reveal(s, ["incomplete-weld", "cold-shut"]))
	elif _s19 == "teardown":
		repsRun = 1.0
		var all = JS.filter(b["defects"], func(d): return (not d["revealed"]))
		for d in JS.iter(all):
			d["revealed"] = true
		s["destroyed"] = true
		var grain = JS.maxa(JS.iter(JS.map(b["phases"], func(x): return x["grainUm"])))
		ev.call(1.0, "teardown", ("Snapped in the vise and etched. Grain ~" + JS.s(floorf(grain + 0.5)) + " µm, edge " + JS.fixed(p["edgeHRC"], 1.0) + " HRC, spine " + JS.fixed(p["spineHRC"], 1.0) + " HRC, " + JS.s(p["layers"]) + " layers, weld bond " + JS.s(floorf((p["bondQuality"] * 100.0) + 0.5)) + "%." + ("" if JS.t(float(all.size())) else " No hidden flaws found.")), all)
	elif _s19 == "flex":
		repsRun = 1.0
		runFlex(s, r, ev)
	elif _s19 == "pry" or _s19 == "spine-whack":
		if true:
			var i = 1.0
			while ((i <= test["reps"]) and (not s["destroyed"])):
				repsRun = i
				bodyLoad(s, r, ev, i, (pryStress(s) if (test["mode"] == "pry") else whackStress(s)), test["mode"])
				i += 1.0
	else:
		var t = getTarget(JS.at(test, "targetId"))
		if true:
			var i = 1.0
			while ((i <= test["reps"]) and (not s["destroyed"])):
				repsRun = i
				var n = cutOnce(s, r, ev, i, test, t)
				if JS.t(n):
					cutsThrough += 1.0
					strokeSum += n
				i += 1.0
	s["rngState"] = r.state
	var bessAfter = bessOf(currentApex(s, p["tccMm"]))
	var strokes = ((strokeSum / cutsThrough) if JS.t(cutsThrough) else 1.0)
	var verdict = makeVerdict(test, repsRun, cutsThrough, bessBefore, bessAfter, events, s, strokes)
	var report = {"testId": testId, "testName": test["name"], "repsRun": repsRun, "cutsThrough": cutsThrough, "strokes": strokes, "bessBefore": bessBefore, "bessAfter": bessAfter, "events": events, "revealed": revealedAll, "destroyed": s["destroyed"], "verdict": verdict["text"], "score": verdict["score"]}
	s["history"].append(report)
	return report
## Strokes a slice may take, and blows a piece of wood may take, and still count as cut (G).
static var SLICE_STROKES = 6.0
static var CHOP_BLOWS = 8.0

## Returns how many strokes or blows the cut took, or 0 if it didn't get through.
static func cutOnce(s, r, ev, rep, test, t):
	var p = s["props"]
	var b = s["blade"]
	var loc = localEdge(s, r)
	var apex = currentApex(s, loc["tcc"])
	var angleRad = (((p["edgeAngle"] * PI)) / 180.0)
	if (JS.t(JS.at(t, "needsBiteUm")) and (apex > t["needsBiteUm"])):
		if (test["mode"] == "shave"):
			ev.call(rep, "slip", ("Skates over the hair (apex ~" + JS.fixed(apex, 2.0) + " µm, BESS " + JS.s(floorf(bessOf(apex) + 0.5)) + ")."))
		elif ((rep <= 2.0) or (rep == test["reps"])):
			ev.call(rep, "slip", ("Won't bite " + t["name"].to_lower() + " — the edge skids (BESS " + JS.s(floorf(bessOf(apex) + 0.5)) + ")."))
		wearBy(s, t, (0.1 * t["thicknessMm"]))
		return 0.0
	var sharpF = (0.6 + (0.8 * pow((apex / 0.3), 0.8)))
	var wedgeF = (1.0 + ((t["wedge"] * (((tan((angleRad / 2.0)) * 2.0) + p["behindEdgeMm"]))) * ((1.0 if (t["thicknessMm"] > 5.0) else 0.3))))
	var warpF = (1.0 + (p["warpMm"] / 8.0))
	var engaged = minf(t["engagedMm"], (p["lengthMm"] * 0.6))
	var round_ = (0.8 if ["manila", "nylon", "bottle", "bamboo", "tatami", "copper-wire", "brass-rod", "nail", "bone"].has(t["id"]) else 1.0)
	var area = (((engaged * t["thicknessMm"]) * round_) * 0.000001)
	var needJ = (((((t["gc"] * 1000.0) * area) * sharpF) * wedgeF) * warpF)
	var isChop = (test["mode"] == "chop")
	var sliceJ = ((((45.0 * minf(p["lengthMm"], 160.0)) * 0.6)) / 1000.0)
	var sliceable = ((t["hv"] < 40.0) and (t["gc"] < 20.0))
	var availJ = (maxf(chopEnergyJ(b, p), (sliceJ if sliceable else 0.0)) if isChop else ((0.06 * 25.0) if (test["mode"] == "push") else (0.5 if (test["mode"] == "shave") else sliceJ)))
	var maxStrokes = (SLICE_STROKES if (test["mode"] == "slice") else (CHOP_BLOWS if (isChop and (((t["id"] == "pine") or (t["id"] == "oak")) or (t["id"] == "bamboo"))) else 1.0))
	var strokes = maxf(1.0, ceilf(((needJ / availJ) - 1e-9)))
	var through = (strokes <= maxStrokes)
	var frac_ = (1.0 if through else clamp_((((availJ * maxStrokes)) / needJ)))
	var depthMm = (t["thicknessMm"] * frac_)
	if (test["mode"] == "shave"):
		ev.call(rep, "shave", ("Shaves cleanly (BESS " + JS.s(floorf(bessOf(apex) + 0.5)) + ")."))
	elif through:
		if ((rep == 1.0) or (fmod(rep, maxf(1.0, floorf((test["reps"] / 4.0)))) == 0.0)):
			ev.call(rep, "cut", ("Cut through " + t["name"].to_lower() + " " + (("(" + JS.s(floorf((((needJ / availJ)) * 100.0) + 0.5)) + "% effort") if (strokes == 1.0) else ("(" + JS.s(strokes) + " " + ("blows" if isChop else "strokes"))) + ", BESS " + JS.s(floorf(bessOf(apex) + 0.5)) + ")."))
	elif (frac_ > 0.25):
		if ((rep <= 2.0) or (rep == test["reps"])):
			ev.call(rep, "partial", ("Only got " + JS.s(floorf((frac_ * 100.0) + 0.5)) + "% through (" + JS.fixed(depthMm, 0.0) + " mm)."))
	elif ((rep <= 2.0) or (rep == test["reps"])):
		ev.call(rep, "stall", ("Barely marks it — " + JS.fixed(depthMm, 1.0) + " mm deep."))
	wearBy(s, t, (depthMm * ((1.0 if isChop else 2.0))))
	if ((not s["skinGone"]) and (s["cardCum"] > (2000.0 * p["edgeSkinDepthMm"]))):
		s["skinGone"] = true
		ev.call(rep, "skin-through", "The edge suddenly holds better — it has worn through a soft outer skin.", reveal(s, ["decarb", "grinding-burn"]))
	var hv = t["hv"]
	var localised = 1.0
	if (JS.t(t["hardHitChance"]) and r.rchance(t["hardHitChance"])):
		hv = t["hardHitHv"]
		localised = (0.25 if (t["hardHitHv"] > 500.0) else 2.5)
	var load_ = (pow((maxf(availJ, 0.05) / 20.0), 0.25) if isChop else (((1.1 if (t["id"] == "brass-rod") else 0.4)) if (test["mode"] == "push") else 0.5))
	var thin = (pow((30.0 / p["edgeAngle"]), 1.2) * pow((0.4 / maxf(0.08, p["behindEdgeMm"])), 0.4))
	var sigma = ((((((hv * 9.8) * 1.5) * load_) * thin) * localised) * ((0.85 + (0.3 * r.rnext()))))
	var flawUm = (maxf((4.0 * p["carbideSizeUm"]), 12.0) + ((25.0 if JS.some(b["defects"], func(d): return (d["kind"] == "inclusions")) else 0.0)))
	var K = (((1.12 * sigma) * sqrt(((PI * flawUm) * 0.000001))) * sqrt(thin))
	if (K > loc["kic"]):
		var depth = minf(2.0, (((0.03 + (0.15 * (((K / loc["kic"]) - 1.0))))) * pow(((loc["hrc"] / 60.0)), 2.0)))
		s["chips"].append(depth)
		ev.call(rep, "chip", ("Edge chipped (" + JS.fixed(depth, 2.0) + " mm)" + (" on something hard inside the target" if (hv > t["hv"]) else "") + "."), (reveal(s, ["untempered", "under-tempered", "temper-embrittlement", "coarse-grain", "over-austenitized", "burnt", "intermetallic", "inclusions", "liquid-metal-embrittlement"]) + (reveal(s, ["grinding-burn"]) if (loc["skin"] and (p["edgeSkinHRC"] > p["edgeHRC"])) else [])))
	elif (sigma > loc["yieldMPa"]):
		var sev = ((sigma / loc["yieldMPa"]) - 1.0)
		s["rRoll"] += (0.25 + (0.6 * minf(sev, 3.0)))
		s["rolledCount"] += 1.0
		var rv = ((reveal(s, ["not-hardened", "incomplete-hardening", "over-tempered", "retained-austenite"]) + reveal(s, ["soft-spot", "cladding-at-edge"], func(d): return (absf((d["posU"] - loc["u"])) < 0.3))) + (reveal(s, ["decarb", "grinding-burn"]) if loc["skin"] else []))
		if (JS.at(test, "targetId") == "brass-rod"):
			ev.call(rep, "roll", ("The edge took a set on the brass and stayed bent (" + JS.fixed(loc["hrc"], 0.0) + " HRC here)."), rv)
		elif ((JS.t(float(rv.size())) or (s["rolledCount"] <= 2.0)) or (rep == test["reps"])):
			ev.call(rep, "roll", ("Edge rolled" + (" on a hard spot" if (hv > t["hv"]) else "") + " — " + ("it's soft here" if (loc["hrc"] < 50.0) else "it deformed") + "."), rv)
	elif (JS.at(test, "targetId") == "brass-rod"):
		ev.call(rep, "flex-ok", "The edge flexed against the rod and sprang back straight.")
	if isChop:
		var F = (minf(60000.0, (((needJ * 1000.0)) / t["thicknessMm"])) if through else minf(60000.0, (((availJ * 1000.0)) / maxf(15.0, depthMm))))
		var lateral = ((((0.02 if through else 0.03)) + (0.04 * r.rnext())) + ((0.05 if (p["warpMm"] > 1.0) else 0.0)))
		var M = (((F * lateral) * 0.5) * p["lengthMm"])
		bodyLoad(s, r, ev, rep, (M / p["sectionZmm3"]), "chop")
	return (strokes if (through and (test["mode"] != "shave")) else 0.0)

static func wearBy(s, t, cutMm):
	s["cardCum"] += (t["abrasive"] * cutMm)

static func pryStress(s):
	var p = s["props"]
	var M = ((220.0 * 0.7) * p["lengthMm"])
	return (M / p["sectionZmm3"])

static func whackStress(s):
	var p = s["props"]
	var g_ = s["blade"]["geometry"]
	var E = ((0.5 * ((((0.35 * p["massG"]) / 1000.0) + 0.12))) * 36.0)
	var F = (((E * 1000.0)) / 3.0)
	var Ze = (((g_["spineMm"] * pow(g_["widthMm"], 2.0))) / 12.0)
	return ((((F * 0.3) * p["lengthMm"])) / Ze)

static func largestFlaw(s, mode):
	var locs = (["spine", "body", "ricasso", "edge", "core", "tang"] if ((mode == "flex") or (mode == "spine-whack")) else ["spine", "body", "ricasso", "core", "tang"])
	var best = {"sizeMm": 0.02, "defectId": null, "location": "body"}
	for f in JS.iter(s["props"]["flaws"]):
		if (locs.has(f["location"]) and (f["sizeMm"] > best["sizeMm"])):
			best = f
	return best

static func bodyLoad(s, r, ev, rep, sigma, mode):
	var p = s["props"]
	var flaw = largestFlaw(s, mode)
	var K = ((1.12 * sigma) * sqrt(((PI * flaw["sizeMm"]) * 0.001)))
	var brittleKinds = ["coarse-grain", "burnt", "untempered", "temper-embrittlement", "over-austenitized", "intermetallic", "liquid-metal-embrittlement"]
	var weld = JS.find(s["blade"]["defects"], func(d): return ((((d["kind"] == "incomplete-weld") or (d["kind"] == "cold-shut")) or (d["kind"] == "twist-tear")) and (not s["delaminated"])))
	if ((JS.t(weld) and (sigma > (0.25 * p["spineYieldMPa"]))) and r.rchance((0.25 + (0.6 * weld["severity"])))):
		s["delaminated"] = true
		ev.call(rep, "delaminate", "The layers split open along a seam — a weld that never took.", reveal(s, ["incomplete-weld", "cold-shut", "twist-tear", "inclusions"]))
	if (K > p["spineKIc"]):
		s["destroyed"] = true
		var flawDef = JS.find(s["blade"]["defects"], func(d): return (d["id"] == JS.at(flaw, "defectId")))
		var rv = (((reveal(s, [flawDef["kind"]], func(d): return (d["id"] == flawDef["id"])) if JS.t(flawDef) else [])) + reveal(s, brittleKinds))
		var where = ("at the plunge line" if (flaw["location"] == "ricasso") else ("at the tang" if (flaw["location"] == "tang") else "through the blade"))
		ev.call(rep, "snap", ("SNAP — the blade broke " + where + "." + ("" if JS.t(flawDef) else " Brittle fracture from the steel itself.")), rv)
		return
	if (sigma > p["spineYieldMPa"]):
		var eps = (((((sigma - p["spineYieldMPa"])) / ((p["youngsGPa"] * 1000.0)))) * 4.0)
		if (eps > p["spineDuctility"]):
			s["destroyed"] = true
			ev.call(rep, "snap", "It bent, cracked, and broke.", reveal(s, (brittleKinds + ["quench-crack", "forging-crack"])))
			return
		var deg = (eps * 900.0)
		s["setDeg"] += deg
		ev.call(rep, "set", ("Took a " + JS.fixed(deg, 1.0) + "° permanent bend."), reveal(s, ["not-hardened", "over-tempered", "incomplete-hardening"]))
	elif (mode != "chop"):
		ev.call(rep, "flex-ok", ("Flexed and returned (" + JS.s(floorf((((sigma / p["spineYieldMPa"])) * 100.0) + 0.5)) + "% of yield)."))

static func runFlex(s, r, ev):
	var p = s["props"]
	var g_ = s["blade"]["geometry"]
	var R = (((2.0 * p["lengthMm"])) / PI)
	var eps = (g_["spineMm"] / ((2.0 * R)))
	var sigma = minf(((p["youngsGPa"] * 1000.0) * eps), (p["spineUtsMPa"] * 1.05))
	var edgeEps = (eps * 0.8)
	var flaw = largestFlaw(s, "flex")
	var K = ((1.12 * minf(sigma, (p["spineYieldMPa"] * 1.05))) * sqrt(((PI * flaw["sizeMm"]) * 0.001)))
	var brittle = ["coarse-grain", "burnt", "untempered", "temper-embrittlement", "over-austenitized", "intermetallic", "liquid-metal-embrittlement", "quench-crack", "forging-crack", "twist-tear"]
	var weld = JS.find(s["blade"]["defects"], func(d): return ((d["kind"] == "incomplete-weld") or (d["kind"] == "cold-shut")))
	if (JS.t(weld) and r.rchance((0.5 + (0.5 * weld["severity"])))):
		s["delaminated"] = true
		ev.call(1.0, "delaminate", "Layers peeled apart along the bend.", reveal(s, ["incomplete-weld", "cold-shut", "inclusions"]))
	var plastic = (eps - (p["spineYieldMPa"] / ((p["youngsGPa"] * 1000.0))))
	if ((K > p["spineKIc"]) or (plastic > p["spineDuctility"])):
		s["destroyed"] = true
		var fd = JS.find(s["blade"]["defects"], func(d): return (d["id"] == JS.at(flaw, "defectId")))
		ev.call(1.0, "snap", ("Snapped before reaching 90°" + (" — at a hidden flaw" if JS.t(fd) else " — the spine is too hard to bend") + "."), (((reveal(s, [fd["kind"]], func(d): return (d["id"] == fd["id"])) if JS.t(fd) else [])) + reveal(s, brittle)))
		return
	if ((edgeEps - (p["spineYieldMPa"] / ((p["youngsGPa"] * 1000.0)))) > p["edgeDuctility"]):
		s["cracked"] = true
		ev.call(1.0, "crack", "Bent to 90° — the hard edge cracked in places, but the soft spine held it together (that's a pass).", reveal(s, ["untempered", "under-tempered"]))
	elif (plastic > 0.0):
		s["setDeg"] += 90.0
		ev.call(1.0, "set", "Bent to 90° without breaking.", reveal(s, ["not-hardened", "over-tempered"]))
	else:
		ev.call(1.0, "flex-ok", "Flexed to 90° and sprang back — spring temper.")

static func makeVerdict(test, reps, through, b0, b1, events, s, strokes = null):
	if strokes == null:
		strokes = 1.0
	var chips = float(JS.filter(events, func(e): return (e["type"] == "chip")).size())
	var rolls = float(JS.filter(events, func(e): return (e["type"] == "roll")).size())
	if (s["destroyed"] and (test["mode"] != "teardown")):
		return {"text": "FAILED — the blade broke.", "score": 0.0}
	var _s20 = test["mode"]
	if _s20 == "soak":
		var rust = JS.some(events, func(e): return (e["type"] == "rust"))
		return {"text": ("Corroded." if rust else "No corrosion."), "score": (30.0 if rust else 100.0)}
	elif _s20 == "teardown":
		return {"text": "Torn down for inspection.", "score": 0.0}
	elif _s20 == "flex":
		var pass_ = (not s["destroyed"])
		return {"text": ("PASSED the 90° bend." if pass_ else "FAILED the bend."), "score": (100.0 if pass_ else 0.0)}
	elif _s20 == "pry" or _s20 == "spine-whack":
		var ok = float(JS.filter(events, func(e): return (e["type"] == "flex-ok")).size())
		var sets = float(JS.filter(events, func(e): return (e["type"] == "set")).size())
		var what = ("lever" if (test["mode"] == "pry") else "blow")
		return {"text": (("PASSED — took every " + what + " and came back true.") if (ok == reps) else (("Took a permanent " + JS.fixed(s["setDeg"], 1.0) + "° set.") if JS.t(sets) else ("Survived " + JS.s(ok) + "/" + JS.s(reps) + "."))), "score": floorf(clamp_(((((ok / maxf(1.0, reps))) * 100.0) - ((25.0 if JS.t(sets) else 0.0))), 0.0, 100.0) + 0.5)}
	elif _s20 == "shave":
		var ok = float(JS.filter(events, func(e): return (e["type"] == "shave")).size())
		return {"text": ("Shaves." if (ok == reps) else ("Shaves patchily." if JS.t(ok) else "Won't shave.")), "score": floorf((((ok / reps)) * 100.0) + 0.5)}
	else:
		if (JS.at(test, "targetId") == "brass-rod"):
			var ok = float(JS.filter(events, func(e): return (e["type"] == "flex-ok")).size())
			return {"text": ("PASSED — edge flexed and returned every time." if (ok == reps) else ("FAILED — the edge chipped on the rod." if JS.t(chips) else "FAILED — the edge stayed bent.")), "score": floorf((((ok / reps)) * 100.0) + 0.5)}
		var rate = ((((through / reps)) * pow(strokes, (-0.4))) if JS.t(reps) else 0.0)
		var sharpKept = clamp_((1.0 - (((b1 - b0)) / 900.0)))
		var score = floorf((100.0 * ((((0.55 * rate) + (0.3 * sharpKept)) + (0.15 * clamp_((1.0 - (((chips * 0.3) + (rolls * 0.1))))))))) + 0.5)
		var parts = [(JS.s(through) + "/" + JS.s(reps) + " clean cuts" + ((", about " + JS.fixed(strokes, 1.0) + " " + ("blows" if (test["mode"] == "chop") else "strokes") + " each") if (strokes > 1.05) else "")), ("BESS " + JS.s(floorf(b0 + 0.5)) + " → " + JS.s(floorf(b1 + 0.5)))]
		if JS.t(chips):
			parts.append((JS.s(chips) + " chip" + ("s" if (chips > 1.0) else "")))
		if JS.t(rolls):
			parts.append((JS.s(rolls) + " roll" + ("s" if (rolls > 1.0) else "")))
		return {"text": (JS.join(parts, ", ") + "."), "score": score}

## Current sharpness of the blade on the bench (BESS grams).
static func currentBess(s):
	return bessOf(currentApex(s, s["props"]["tccMm"]))

## Every defect the session has uncovered so far.
static func revealedDefects(s):
	return JS.filter(s["blade"]["defects"], func(d): return d["revealed"])
## What the dummy wears over the torso, arms and legs, outermost first. Head and neck stay bare.
static var DUMMY_OUTFITS = {"bare": {"name": "Bare gel", "layers": []}, "leather": {"name": "Leather jacket", "layers": [{"name": "leather jacket", "target": "leather", "mm": 2.0}]}, "gambeson": {"name": "Quilted gambeson", "layers": [{"name": "gambeson", "target": "linen", "mm": 12.0}]}, "mail": {"name": "Mail over gambeson", "layers": [{"name": "mail", "target": "chainmail", "mm": 3.0}, {"name": "gambeson", "target": "linen", "mm": 8.0}]}}
static var DUMMY_ZONES = {"head": {"name": "Head", "layers": [{"name": "skin", "target": "skin-sim", "mm": 3.0}, {"name": "scalp gel", "target": "gel", "mm": 5.0}, {"name": "skull", "target": "synbone", "mm": 6.0}, {"name": "brain gel", "target": "gel", "mm": 90.0}], "pockets": [{"id": "temple", "name": "temple artery", "atMm": 4.0, "weight": 0.25, "flow": 20.0}, {"id": "brain", "name": "brain", "atMm": 22.0, "weight": 1.0, "flow": 750.0}]}, "neck": {"name": "Neck", "severs": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "neck gel", "target": "gel", "mm": 40.0}, {"name": "vertebra", "target": "synbone", "mm": 14.0}, {"name": "back gel", "target": "gel", "mm": 30.0}], "pockets": [{"id": "jugular", "name": "jugular vein", "atMm": 12.0, "weight": 0.8, "flow": 350.0}, {"id": "carotid", "name": "carotid artery", "atMm": 22.0, "weight": 1.0, "flow": 400.0}, {"id": "windpipe", "name": "windpipe", "atMm": 30.0, "weight": 0.4, "flow": 0.0}, {"id": "spine", "name": "spinal cord", "atMm": 50.0, "weight": 1.0, "flow": 0.0}]}, "chest": {"name": "Chest", "dressed": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "chest gel", "target": "gel", "mm": 12.0}, {"name": "rib", "target": "synbone", "mm": 8.0, "boneChance": 0.55}, {"name": "chest cavity gel", "target": "gel", "mm": 110.0}], "pockets": [{"id": "lung", "name": "lung", "atMm": 28.0, "weight": 0.5, "flow": 600.0}, {"id": "heart", "name": "heart", "atMm": 48.0, "weight": 1.0, "flow": 5000.0}, {"id": "aorta", "name": "aorta", "atMm": 70.0, "weight": 1.0, "flow": 4500.0}]}, "belly": {"name": "Belly", "dressed": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "abdominal gel", "target": "gel", "mm": 140.0}], "pockets": [{"id": "gut", "name": "gut", "atMm": 25.0, "weight": 0.3, "flow": 300.0}, {"id": "liver", "name": "liver", "atMm": 45.0, "weight": 0.6, "flow": 1400.0}, {"id": "aorta", "name": "abdominal aorta", "atMm": 100.0, "weight": 1.0, "flow": 3000.0}]}, "shoulder": {"name": "Shoulder", "dressed": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "shoulder gel", "target": "gel", "mm": 14.0}, {"name": "collarbone", "target": "synbone", "mm": 11.0, "boneChance": 0.65}, {"name": "deep shoulder gel", "target": "gel", "mm": 70.0}], "pockets": [{"id": "deltoid", "name": "shoulder muscle", "atMm": 8.0, "weight": 0.1, "flow": 15.0}, {"id": "subclavian", "name": "subclavian artery", "atMm": 38.0, "weight": 0.8, "flow": 500.0}]}, "arm": {"name": "Upper arm", "dressed": true, "severs": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "bicep gel", "target": "gel", "mm": 32.0}, {"name": "arm bone", "target": "synbone", "mm": 10.0}, {"name": "tricep gel", "target": "gel", "mm": 34.0}], "pockets": [{"id": "bicep", "name": "bicep", "atMm": 10.0, "weight": 0.1, "flow": 15.0}, {"id": "brachial", "name": "brachial artery", "atMm": 26.0, "weight": 0.5, "flow": 100.0}]}, "forearm": {"name": "Forearm", "dressed": true, "severs": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "forearm gel", "target": "gel", "mm": 14.0}, {"name": "forearm bones", "target": "synbone", "mm": 9.0, "boneChance": 0.85}, {"name": "inner forearm gel", "target": "gel", "mm": 26.0}], "pockets": [{"id": "tendons", "name": "tendons", "atMm": 6.0, "weight": 0.15, "flow": 0.0}, {"id": "radial", "name": "radial artery", "atMm": 9.0, "weight": 0.3, "flow": 40.0}]}, "thigh": {"name": "Thigh", "dressed": true, "severs": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "thigh gel", "target": "gel", "mm": 58.0}, {"name": "thigh bone", "target": "synbone", "mm": 16.0}, {"name": "hamstring gel", "target": "gel", "mm": 62.0}], "pockets": [{"id": "quad", "name": "thigh muscle", "atMm": 15.0, "weight": 0.1, "flow": 25.0}, {"id": "femoral", "name": "femoral artery", "atMm": 34.0, "weight": 0.9, "flow": 350.0}]}, "shin": {"name": "Lower leg", "dressed": true, "severs": true, "layers": [{"name": "skin", "target": "skin-sim", "mm": 2.0}, {"name": "shin gel", "target": "gel", "mm": 5.0}, {"name": "shin bone", "target": "synbone", "mm": 13.0}, {"name": "calf gel", "target": "gel", "mm": 75.0}], "pockets": [{"id": "tibial", "name": "tibial artery", "atMm": 34.0, "weight": 0.35, "flow": 60.0}, {"id": "calf", "name": "calf muscle", "atMm": 45.0, "weight": 0.1, "flow": 20.0}]}}

## How well the blade's point goes in: 1 = needle point, ~0.1 = no point (cleaver, axe).
static func pointFactor(bladeTypeId):
	var bt = (getBladeType(bladeTypeId) if JS.t(bladeTypeId) else null)
	if (not JS.t(bt)):
		return 0.7
	if (bt["cls"] == "axe"):
		return 0.1
	if ["cleaver", "nakiri"].has(bt["id"]):
		return 0.15
	if ["santoku", "deba", "kukri", "machete"].has(bt["id"]):
		return 0.55
	if ["dagger", "spear", "rapier", "tanto", "yanagiba", "seax", "katana", "wakizashi", "arming", "longsword", "jian", "gladius"].has(bt["id"]):
		return 1.0
	return 0.8
static var ATTACK_PAST = {"slash": "Slashed", "chop": "Chopped", "stab": "Stabbed", "draw": "Draw-cut", "lunge": "Lunged into", "twist": "Stabbed and twisted"}

static func strikeDummy(s, attack, zone, power = null, outfit = null):
	if power == null:
		power = 1.0
	if outfit == null:
		outfit = "bare"
	var stabbing = (((attack == "stab") or (attack == "lunge")) or (attack == "twist"))
	var p = s["props"]
	var b = s["blade"]
	var r = JS.Rng.new(1.0)
	r.state = s["rngState"]
	var test = getTest(("dummy-" + attack))
	var events = []
	var revealedAll = []
	var ev = func(rep, type, message, d = null):
		if d == null:
			d = []
		events.append({"rep": rep, "type": type, "message": message, "revealed": JS.map(d, func(x): return x["id"])})
		JS.push(revealedAll, JS.iter(d))
	var bessBefore = bessOf(currentApex(s, p["tccMm"]))
	power = clamp_(power, 0.1, 1.0)
	var Z = JS.at(DUMMY_ZONES, zone)
	var path = []
	var energyJ = 0.0
	var depth = 0.0
	var gear = 0.0
	var boneHit = false
	var boneThrough = false
	var layers = ((JS.iter(JS.at(DUMMY_OUTFITS, outfit)["layers"]) + JS.iter(Z["layers"])) if JS.t(JS.at(Z, "dressed")) else Z["layers"])
	var nGear = (float(layers.size()) - float(Z["layers"].size()))
	if s["destroyed"]:
		ev.call(1.0, "info", "The blade is broken.")
	else:
		var bt = (getBladeType(b["bladeTypeId"]) if JS.t(JS.at(b, "bladeTypeId")) else null)
		var m = (p["massG"] / 1000.0)
		var v = (maxf(JS.nn(JS.at(bt, "swingMs"), 10.0), 8.0) if (attack == "chop") else (maxf(JS.nn(JS.at(bt, "swingMs"), 10.0), 9.0) * ((0.75 if (attack == "draw") else 1.0))))
		energyJ = ((90.0 * power) if (attack == "lunge") else ((45.0 * power) if stabbing else ((((0.5 * (((0.35 * m) + 0.12))) * v) * v) * power)))
		var loc = localEdge(s, r)
		var apex = currentApex(s, loc["tcc"])
		var angleRad = (((p["edgeAngle"] * PI)) / 180.0)
		var sharpF = (0.6 + (0.8 * pow((apex / 0.3), 0.8)))
		var engaged = (minf((p["lengthMm"] * 0.6), 140.0) if (attack != "chop") else minf((p["lengthMm"] * 0.4), 90.0))
		var pf = pointFactor(JS.at(b, "bladeTypeId"))
		var widthMm = b["geometry"]["widthMm"]
		var maxDepth = ((p["lengthMm"] * 0.95) if stabbing else INF)
		var E = energyJ
		if true:
			var li = 0.0
			while (li < float(layers.size())):
				var L = layers[int(li)]
				var t = getTarget(L["target"])
				var mm = L["mm"]
				if ((JS.at(L, "boneChance") != null) and (not r.rchance(L["boneChance"]))):
					path.append({"name": "between the ribs", "target": "gel", "mm": mm, "cut": 1.0})
					depth += mm
					li += 1.0
					continue
				var perMm = null
				if stabbing:
					var F = ((25.0 / maxf(0.3, pf)) if (L["target"] == "skin-sim") else ((((20.0 + (1.5 * minf(widthMm, 60.0)))) / maxf(0.3, pf)) if (L["target"] == "gel") else ((900.0 / pf) if (L["target"] == "leather") else ((1400.0 / pf) if (L["target"] == "linen") else ((18000.0 / pf) if (L["target"] == "chainmail") else (3000.0 / pf))))))
					perMm = (F / 1000.0)
				else:
					var wedgeF = (1.0 + (t["wedge"] * (((tan((angleRad / 2.0)) * 2.0) + p["behindEdgeMm"]))))
					perMm = ((((((t["gc"] * 1000.0) * engaged) * 0.000001) * sharpF) * wedgeF) * ((0.55 if ((attack == "draw") and (t["hv"] < 40.0)) else 1.0)))
				if stabbing:
					mm = minf(mm, maxf(0.0, ((maxDepth - depth) - gear)))
				var need = (perMm * mm)
				var cut = (0.0 if (need <= 0.0) else minf(1.0, (E / need)))
				path.append({"name": L["name"], "target": L["target"], "mm": L["mm"], "cut": ((cut * ((mm / L["mm"]))) if (mm < L["mm"]) else cut)})
				if (li < nGear):
					gear += (mm * cut)
				else:
					depth += (mm * cut)
				E -= (need * cut)
				if ((L["target"] == "synbone") or (L["target"] == "chainmail")):
					if (L["target"] == "synbone"):
						boneHit = true
						boneThrough = (cut >= 1.0)
					var sub = JS.obj([test, {"mode": ("push" if stabbing else "chop"), "targetId": L["target"], "reps": 1.0}])
					var before = float(events.size())
					cutOnce(s, r, ev, 1.0, sub, t)
					var keep = JS.filter(JS.slice(events, before), func(e): return ["chip", "roll", "crack", "snap", "set", "delaminate", "skin-through"].has(e["type"]))
					events.resize(int(before))
					JS.push(events, JS.iter(keep))
				else:
					wearBy(s, t, (mm * cut))
				if ((cut < 1.0) or s["destroyed"]):
					break
				li += 1.0
	var reach = (depth + ((12.0 if ((attack == "twist") and (depth > 5.0)) else 0.0)))
	var pockets = JS.filter(Z["pockets"], func(k): return (reach >= k["atMm"]))
	var bleed = JS.reduce(pockets, func(a, k): return (a + k["flow"]), 0.0)
	var lethality = floorf((clamp_(JS.reduce(pockets, func(a, k): return (a + k["weight"]), 0.0)) * 100.0) + 0.5)
	var stopped = JS.find(path, func(x): return (x["cut"] < 1.0))
	var stoppedByOutfit = ((not (not JS.t(stopped))) and (float(path.size()) <= nGear))
	var severed = ((((not (not JS.t(JS.at(Z, "severs")))) and (not stabbing)) and (not JS.t(stopped))) and (float(path.size()) == float(layers.size())))
	var msg = ("The blade broke in the dummy." if (s["destroyed"] and JS.some(events, func(e): return (e["type"] == "snap"))) else (("The " + stopped["name"] + " stopped it. No mark on the gel.") if stoppedByOutfit else (JS.at(ATTACK_PAST, attack) + " " + Z["name"].to_lower() + " " + JS.s(floorf(depth + 0.5)) + " mm deep" + ((", stopped in the " + stopped["name"]) if JS.t(stopped) else (" and took it clean off" if severed else ", all the way through")) + ".")))
	ev.call(1.0, ("cut" if (depth > 5.0) else "stall"), msg)
	if JS.t(float(pockets.size())):
		ev.call(1.0, "info", ("Opened " + JS.join(JS.map(pockets, func(k): return k["name"]), ", ") + "."))
	else:
		ev.call(1.0, "info", "No blood pockets reached.")
	s["rngState"] = r.state
	var report = {"testId": test["id"], "testName": (test["name"] + " (" + Z["name"].to_lower() + ")"), "repsRun": 1.0, "cutsThrough": (0.0 if JS.t(stopped) else 1.0), "bessBefore": bessBefore, "bessAfter": bessOf(currentApex(s, p["tccMm"])), "events": events, "revealed": revealedAll, "destroyed": s["destroyed"], "verdict": ("FAILED — the blade broke." if s["destroyed"] else (JS.s(lethality) + "% lethal: " + (JS.join(JS.map(pockets, func(k): return k["name"]), ", ") if JS.t(float(pockets.size())) else "nothing vital") + " (" + JS.s(floorf(depth + 0.5)) + " mm).")), "score": (0.0 if s["destroyed"] else lethality)}
	s["history"].append(report)
	return {"attack": attack, "zone": zone, "power": power, "energyJ": energyJ, "depthMm": depth, "path": path, "pockets": pockets, "boneHit": boneHit, "boneThrough": boneThrough, "outfit": outfit, "stoppedByOutfit": stoppedByOutfit, "severed": severed, "bleed": bleed, "lethality": lethality, "report": report}

# ---- recipes ----

static func applyStep(b, s):
	var _s21 = s["step"]
	if _s21 == "prep":
		return prepBillet(b, s["args"])
	elif _s21 == "forge-weld":
		return forgeWeld(b, s["args"])
	elif _s21 == "restack":
		return restack(b, s["args"])
	elif _s21 == "pattern":
		return manipulatePattern(b, s["args"])
	elif _s21 == "wootz":
		return wootzCycle(b, s["args"])
	elif _s21 == "shape":
		return forgeToShape(b, s["args"])
	elif _s21 == "normalize":
		return normalize(b, s["args"])
	elif _s21 == "anneal":
		return anneal(b, s["args"])
	elif _s21 == "rough-grind":
		return roughGrind(b, s["args"])
	elif _s21 == "austenitize":
		return austenitize(b, s["args"])
	elif _s21 == "quench":
		return quench(b, s["args"])
	elif _s21 == "cryo":
		return cryo(b, s["args"])
	elif _s21 == "temper":
		return temper(b, s["args"])
	elif _s21 == "final-grind":
		return finalGrind(b, s["args"])
	elif _s21 == "finish":
		return applyFinish(b, s["args"])
	elif _s21 == "sharpen":
		return sharpen(b, s["args"])

## Run a full recipe. `overrides` lets an idle smith vary seed/skill per run.
static func runRecipe(recipe, overrides = null):
	if overrides == null:
		overrides = {}
	var b = createBillet(JS.obj([recipe["billet"], overrides]))
	for s in JS.iter(recipe["steps"]):
		b = applyStep(b, s)
	return b
## A textbook 1084/15N20 Damascus chef knife.
static var CLASSIC_DAMASCUS = {"name": "Classic 1084/15N20 Damascus", "billet": {"construction": "pattern-welded", "body": [{"materialId": "1084", "weight": 1.0}, {"materialId": "15n20", "weight": 1.0}, {"materialId": "1084", "weight": 1.0}, {"materialId": "15n20", "weight": 1.0}, {"materialId": "1084", "weight": 1.0}], "bladeTypeId": "chefs", "skill": 0.8}, "steps": [{"step": "prep", "args": {"cleanliness": 0.95, "atmosphere": "flux"}}, {"step": "forge-weld", "args": {"tempC": 1270.0, "seconds": 40.0, "pressure": 0.8}}, {"step": "restack", "args": {"pieces": 4.0, "tempC": 1260.0, "seconds": 30.0, "pressure": 0.8, "times": 3.0}}, {"step": "pattern", "args": {"kind": "ladder", "tempC": 1100.0, "frequency": 7.0}}, {"step": "shape", "args": {"forgedEdgeMm": 1.6, "tempC": 1100.0, "finishTempC": 870.0, "heats": 6.0}}, {"step": "normalize", "args": {"tempC": 870.0, "cycles": 1.0, "refineCycles": 2.0}}, {"step": "rough-grind", "args": {"removalMm": 0.5, "behindEdgeMm": 1.2, "symmetry": 0.9, "plungeRadiusMm": 3.0}}, {"step": "austenitize", "args": {"tempC": 815.0, "soakS": 300.0, "atmosphere": "oven"}}, {"step": "quench", "args": {"medium": "fast-oil", "agitation": 0.6, "straightEntry": 0.95}}, {"step": "temper", "args": {"tempC": 200.0, "hours": 2.0, "cycles": 2.0}}, {"step": "final-grind", "args": {"behindEdgeMm": 0.3, "edgeAngle": 32.0, "coolant": "wet", "aggression": 0.4}}, {"step": "finish", "args": {"etchant": "ferric-chloride", "etchDepth": 0.7}}, {"step": "sharpen", "args": {"grit": 3000.0, "strop": true, "consistency": 0.85}}]}

# ---- thermal ----
static var SIGMA = 5.670374e-8
static var EPS = 0.8
static var RHO = 7850.0

## Specific heat of steel (J/kg·K) with the Curie-point peak.
static func specificHeat(tempC):
	var base = (450.0 + (0.28 * clamp_(tempC, 0.0, 1300.0)))
	return (base + (520.0 * gauss(tempC, 750.0, 35.0)))

## Heat flux (W/m²) out of a surface at T into surroundings at Tenv: radiation + natural convection.
static func airFlux(tC, envC):
	var rad = ((EPS * SIGMA) * ((pow(toK(tC), 4.0) - pow(toK(envC), 4.0))))
	var dT = (tC - envC)
	var hConv = (6.0 + (1.3 * pow(maxf(0.0, absf(dT)), 1.0 / 3.0)))
	return (rad + (hConv * dT))

## Bar cooling in still air on the anvil (both faces lose heat). Returns the new temperature.
static func coolInAir(tempC, thicknessMm, dtS, envC = null):
	if envC == null:
		envC = 25.0
	var T = tempC
	var steps = maxf(1.0, ceilf((dtS / 0.05)))
	var h = (dtS / steps)
	var t = (maxf(0.3, thicknessMm) / 1000.0)
	if true:
		var i = 0.0
		while (i < steps):
			T -= ((((2.0 * airFlux(T, envC)) * h)) / (((RHO * specificHeat(T)) * t)))
			i += 1.0
	return maxf(envC, T)

## Bar heating in a forge/kiln held at forgeC. Returns the new temperature.
static func heatInForge(tempC, thicknessMm, dtS, forgeC = null):
	if forgeC == null:
		forgeC = 1300.0
	var T = tempC
	var steps = maxf(1.0, ceilf((dtS / 0.05)))
	var h = (dtS / steps)
	var t = (maxf(0.3, thicknessMm) / 1000.0)
	if true:
		var i = 0.0
		while (i < steps):
			T += (((((2.0 * (-airFlux(T, forgeC))) * 1.6) * h)) / (((RHO * specificHeat(T)) * t)))
			i += 1.0
	return minf(forgeC, T)

## Cooling rate (°C/s) of a bar in air at this temperature — handy for UI.
static func airCoolingRate(tempC, thicknessMm):
	return (((2.0 * airFlux(tempC, 25.0))) / (((RHO * specificHeat(tempC)) * ((maxf(0.3, thicknessMm) / 1000.0)))))

static func lobe(l, mu, s1, s2):
	return exp(((-0.5) * pow(((((l - mu)) / ((s1 if (l < mu) else s2)))), 2.0)))

static func cieX(l):
	return (((1.056 * lobe(l, 599.8, 37.9, 31.0)) + (0.362 * lobe(l, 442.0, 16.0, 26.7))) - (0.065 * lobe(l, 501.1, 20.4, 26.2)))

static func cieY(l):
	return ((0.821 * lobe(l, 568.8, 46.9, 40.5)) + (0.286 * lobe(l, 530.9, 16.3, 31.1)))

static func cieZ(l):
	return ((1.217 * lobe(l, 437.0, 11.8, 36.0)) + (0.681 * lobe(l, 459.0, 26.0, 13.8)))

static func planckXYZ(tempK):
	var X = 0.0
	var Y = 0.0
	var Z = 0.0
	if true:
		var l = 380.0
		while (l <= 780.0):
			var lm = (l * 1e-9)
			var B = (1.0 / ((pow(lm, 5.0) * ((exp((0.014387769 / ((lm * tempK)))) - 1.0)))))
			X += (B * cieX(l))
			Y += (B * cieY(l))
			Z += (B * cieZ(l))
			l += 5.0
	return [X, Y, Z]
static var Y_REF = planckXYZ(toK(1300.0))[1]

static func gammaEnc(c):
	return (((12.92 * c) if (c <= 0.0031308) else ((1.055 * pow(c, (1.0 / 2.4))) - 0.055)))

## The colour and brightness steel glows at this temperature (Draper point ≈ 525 °C).
static func incandescence(tempC):
	if (tempC < 400.0):
		return {"rgb": [0.0, 0.0, 0.0], "hex": "#000000", "luminance": 0.0}
	var _t22 = planckXYZ(toK(tempC))
	var X = _t22[0]
	var Y = _t22[1]
	var Z = _t22[2]
	var r = (((3.2406 * X) - (1.5372 * Y)) - (0.4986 * Z))
	var g_ = ((((-0.9689) * X) + (1.8758 * Y)) + (0.0415 * Z))
	var b = (((0.0557 * X) - (0.204 * Y)) + (1.057 * Z))
	r = maxf(0.0, r)
	g_ = maxf(0.0, g_)
	b = maxf(0.0, b)
	var m = JS.either(JS.maxa([r, g_, b]), 1.0)
	var rgb = [(r / m), (g_ / m), (b / m)]
	var hex_ = ("#" + JS.join(JS.map(rgb, func(c): return JS.radix(floorf((clamp_(gammaEnc(c)) * 255.0) + 0.5), 16.0).lpad(int(2.0), "0")), ""))
	return {"rgb": rgb, "hex": hex_, "luminance": (Y / Y_REF)}

## The colour name a smith would call this heat.
static func heatName(tempC):
	if (tempC < 480.0):
		return "black heat"
	if (tempC < 600.0):
		return "faint red"
	if (tempC < 700.0):
		return "blood red"
	if (tempC < 800.0):
		return "cherry red"
	if (tempC < 900.0):
		return "bright cherry"
	if (tempC < 1000.0):
		return "orange"
	if (tempC < 1100.0):
		return "yellow-orange"
	if (tempC < 1250.0):
		return "yellow"
	return "white heat"
static var BOIL = {"water": {"bathC": 25.0, "boilC": 100.0, "leidenfrostC": 420.0, "conv": 0.06}, "brine": {"bathC": 25.0, "boilC": 105.0, "leidenfrostC": 560.0, "conv": 0.07}, "fast-oil": {"bathC": 50.0, "boilC": 300.0, "leidenfrostC": 650.0, "conv": 0.12}, "medium-oil": {"bathC": 50.0, "boilC": 300.0, "leidenfrostC": 620.0, "conv": 0.12}, "slow-oil": {"bathC": 50.0, "boilC": 300.0, "leidenfrostC": 600.0, "conv": 0.12}, "canola": {"bathC": 50.0, "boilC": 320.0, "leidenfrostC": 560.0, "conv": 0.1}, "hot-oil": {"bathC": 150.0, "boilC": 330.0, "leidenfrostC": 620.0, "conv": 0.14}, "salt": {"bathC": 200.0, "boilC": (-1.0), "leidenfrostC": (-1.0), "conv": 1.0}, "plate": {"bathC": 25.0, "boilC": (-1.0), "leidenfrostC": (-1.0), "conv": 1.0}, "forced-air": {"bathC": 25.0, "boilC": (-1.0), "leidenfrostC": (-1.0), "conv": 1.0}, "air": {"bathC": 25.0, "boilC": (-1.0), "leidenfrostC": (-1.0), "conv": 1.0}}

## Effective h (W/m²K) of a quenchant at surface temperature T, and the stage it's in.
static func quenchH(medium, agitation, tempC):
	var q = JS.at(QUENCH_MEDIA, medium)
	var bp = JS.at(BOIL, medium)
	var H = ((q["h"] * 1000.0) * ((1.0 + (0.6 * agitation))))
	if (bp["boilC"] < 0.0):
		return {"h": H, "stage": "convection"}
	var lf = (bp["leidenfrostC"] + (160.0 * agitation))
	if (tempC > lf):
		return {"h": ((H * clamp_((1.0 - ((1.5 * q["vapor"]) * ((1.0 - (0.7 * agitation))))), 0.18, 1.0)) * 0.55), "stage": "vapour"}
	if (tempC > bp["boilC"]):
		return {"h": (H * 1.35), "stage": "boiling"}
	return {"h": (H * bp["conv"]), "stage": "convection"}

## Lumped-capacitance cooling of the edge and spine sections in a quenchant.
static func quenchCurve(opts):
	var seconds = JS.nn(JS.at(opts, "seconds"), 30.0)
	var samples = JS.nn(JS.at(opts, "samples"), 240.0)
	var bp = JS.at(BOIL, opts["medium"])
	var out = {"t": [], "edge": [], "spine": [], "stage": [], "bathC": bp["bathC"], "edgeNoseS": NAN, "spineNoseS": NAN}
	var te = opts["startC"]
	var ts = opts["startC"]
	var dt = 0.004
	var tNext = 0.0
	var t = 0.0
	var e700 = NAN
	var s700 = NAN
	var step = func(T, mm):
		var _t23 = quenchH(opts["medium"], opts["agitation"], T)
		var h = JS.at(_t23, "h")
		var rad = ((EPS * SIGMA) * ((pow(toK(T), 4.0) - pow(toK(bp["bathC"]), 4.0))))
		return ((((2.0 * (((h * ((T - bp["bathC"]))) + rad))) * dt)) / (((RHO * specificHeat(T)) * ((maxf(0.15, mm) / 1000.0)))))
	while (t <= (seconds + 1e-9)):
		if (t >= tNext):
			out["t"].append(t)
			out["edge"].append(te)
			out["spine"].append(ts)
			out["stage"].append(quenchH(opts["medium"], opts["agitation"], ts)["stage"])
			tNext += (seconds / samples)
		var pe = te
		var ps = ts
		te = maxf(bp["bathC"], (te - step.call(te, opts["edgeMm"])))
		ts = maxf(bp["bathC"], (ts - step.call(ts, opts["spineMm"])))
		if ((pe > 700.0) and (te <= 700.0)):
			e700 = t
		if ((ps > 700.0) and (ts <= 700.0)):
			s700 = t
		if (((pe > 500.0) and (te <= 500.0)) and JS.isnan(out["edgeNoseS"])):
			out["edgeNoseS"] = (t - ((0.0 if JS.isnan(e700) else e700)))
		if (((ps > 500.0) and (ts <= 500.0)) and JS.isnan(out["spineNoseS"])):
			out["spineNoseS"] = (t - ((0.0 if JS.isnan(s700) else s700)))
		t += dt
	if JS.isnan(out["edgeNoseS"]):
		out["edgeNoseS"] = INF
	if JS.isnan(out["spineNoseS"]):
		out["spineNoseS"] = INF
	return out

# ---- reactions ----
## Oxygen affinity (per hour at 1550 °C, open air). Ellingham order: Al > Ti > Zr > Si > V > Mn > Cr > C > Fe.
static var AFFINITY = {"Al": 3.2, "Ti": 2.6, "Zr": 2.6, "Si": 1.3, "V": 0.95, "Mn": 0.9, "Nb": 0.5, "Cr": 0.42, "C": 0.6, "P": 0.25, "W": 0.06, "Mo": 0.12, "Fe": 0.025, "Sn": 0.2}
## Vapour loss (per hour at its reference T). Zn boils at 907 °C; Mn, Cu, Ag are volatile under vacuum.
static var VOLATILE = {"Zn": {"refC": 907.0, "rate": 4.5, "vacuumOnly": false}, "Mn": {"refC": 1500.0, "rate": 0.6, "vacuumOnly": true}, "Cu": {"refC": 1500.0, "rate": 0.12, "vacuumOnly": true}, "Ag": {"refC": 1400.0, "rate": 0.25, "vacuumOnly": true}, "Sn": {"refC": 1500.0, "rate": 0.15, "vacuumOnly": true}}
static var COVER_O2 = {"open": 1.0, "glass-flux": 0.32, "argon": 0.06, "vacuum": 0.015}
static var METAL_BASES = ["Fe", "Ni", "Ti", "Cu", "Ag", "Au", "Co"]

## Every element including the balance of the base metal, in wt%.
static func fullComposition(m):
	var c = JS.obj([(m["comp"])])
	if (m["base"] == "Fe"):
		c["Fe"] = ironBalance(m["comp"])
		return c
	if (METAL_BASES.has(m["base"]) and (JS.at(c, m["base"]) == null)):
		var s = 0.0
		for _e24 in JS.iter(JS.o_entries(c)):
			var k = _e24[0]
			var v = _e24[1]
			if (k != m["base"]):
				s += v
		c[m["base"]] = maxf(0.0, (100.0 - s))
	return c

static func chemLabel(comp, base):
	var _f26 = func(_p25):
		var k = _p25[0]
		var v = _p25[1]
		return (((k != base) and (k != "O")) and (v >= ((0.05 if (k == "C") else 0.4))))
	var _f28 = func(_p27):
		var k = _p27[0]
		var v = _p27[1]
		return (JS.s((floorf(v + 0.5) if (v >= 10.0) else JS.fixed(v, (2.0 if (v < 1.0) else 1.0)))) + k)
	var parts = JS.map(JS.slice(JS.sort(JS.filter(JS.o_entries(comp), _f26), func(a, b): return (((99.0 if (b[0] == "C") else b[1])) - ((99.0 if (a[0] == "C") else a[1])))), 0.0, 3.0), _f28)
	return (base + "-" + JS.either(JS.join(parts, "-"), "pure"))

static func hexToRgb(h):
	return JS.map([1.0, 3.0, 5.0], func(i): return JS.parse_int(JS.sslice(h, i, (i + 2.0)), 16.0))

static func rgbToHex(c):
	return ("#" + JS.join(JS.map(c, func(x): return JS.radix(floorf(clamp_(x, 0.0, 255.0) + 0.5), 16.0).lpad(int(2.0), "0")), ""))
static var smeltCounter = [0.0]

static func smelt(charge, p):
	var r = JS.Rng.new((JS.at(p, "seed") if JS.at(p, "seed") != null else ("smelt-" + JS.join(JS.map(charge, func(c): return (c["materialId"] + JS.s(c["kg"])))) + "-" + JS.s(p["tempC"]) + "-" + JS.s(p["minutes"]))))
	var skill = clamp_(JS.nn(JS.at(p, "skill"), 0.6))
	var log_ = []
	var items = JS.map(JS.filter(charge, func(c): return (c["kg"] > 0.0)), func(c): return ({"m": getMaterial(c["materialId"]), "kg": c["kg"]}))
	var metals = JS.filter(items, func(i): return isMetal(i["m"]))
	var nonMetals = JS.filter(items, func(i): return (not isMetal(i["m"])))
	log_.append(("Charged a " + p["crucible"] + " crucible with " + JS.join(JS.map(items, func(i): return (JS.fixed(i["kg"], 2.0) + " kg " + i["m"]["name"])), ", ") + ((" and " + JS.fixed(p["charcoalKg"], 2.0) + " kg charcoal") if JS.t(JS.at(p, "charcoalKg")) else "") + "."))
	var kg = {}
	var metalKg = [0.0]
	for it in JS.iter(metals):
		for _e29 in JS.iter(JS.o_entries(fullComposition(it["m"]))):
			var el = _e29[0]
			var pct = _e29[1]
			kg[el] = ((JS.nn(JS.at(kg, el), 0.0)) + (((it["kg"] * pct)) / 100.0))
		metalKg[0] += it["kg"]
	var empty = {"material": null, "assay": {}, "chargeComp": {}, "yieldKg": 0.0, "skimmedKg": 0.0, "solidusC": 0.0, "liquidusC": 0.0, "state": "solid", "shifts": {}, "log": log_}
	if (metalKg[0] <= 0.0):
		log_.append(("Held it at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C for " + JS.s(floorf(p["minutes"] + 0.5)) + " min."))
		return empty
	var pct = func(k):
		var tot = JS.either(JS.reduce(JS.o_values(k), func(a, x): return (a + maxf(0.0, x)), 0.0), 1.0)
		var out = {}
		for _e30 in JS.iter(JS.o_entries(k)):
			var e = _e30[0]
			var v = _e30[1]
			if (v > 0.000001):
				out[e] = (((100.0 * v)) / tot)
		return out
	var chargePct = pct.call(kg)
	var baseOf = func(c):
		var best = "Fe"
		var bv = (-1.0)
		for b in JS.iter(METAL_BASES):
			if ((JS.nn(JS.at(c, b), 0.0)) > bv):
				bv = JS.nn(JS.at(c, b), 0.0)
				best = b
		return best
	var base = baseOf.call(chargePct)
	var probeComp = JS.obj([chargePct])
	var sol = null
	var liq = null
	if (base == "Fe"):
		probeComp.erase("Fe")
		sol = solidusC({"id": "_probe", "name": "", "family": "low-alloy", "base": "Fe", "comp": probeComp, "color": "#000"})
		liq = ((sol + 45.0) + (30.0 * minf(JS.nn(JS.at(chargePct, "C"), 0.0), 2.0)))
	else:
		var wm = 0.0
		var w = 0.0
		var mx = 0.0
		for it in JS.iter(metals):
			var s = solidusC(it["m"])
			wm += (s * it["kg"])
			w += it["kg"]
			if ((it["kg"] / metalKg[0]) > 0.05):
				mx = maxf(mx, s)
		sol = (((wm / w)) * 0.97)
		liq = ((wm / w) + (0.25 * ((mx - (wm / w)))))
	var T = (p["tempC"] + r.rnormal(0.0, (25.0 * ((1.0 - skill)))))
	log_.append(("Fired to " + JS.s(floorf(p["tempC"] + 0.5)) + " °C under " + ("open air" if (p["cover"] == "open") else ("a glass-flux cover" if (p["cover"] == "glass-flux") else p["cover"])) + ", held " + JS.s(floorf(p["minutes"] + 0.5)) + " min" + ((", deoxidised with " + p["deoxidizer"]) if (JS.t(JS.at(p, "deoxidizer")) and (p["deoxidizer"] != "none")) else "") + "."))
	if (T < sol):
		return JS.obj([empty, {"chargeComp": chargePct, "solidusC": sol, "liquidusC": liq, "state": "solid"}])
	var liquidFrac = clamp_((((T - sol)) / maxf(1.0, (liq - sol))))
	var state = ("liquid" if (liquidFrac >= 1.0) else "mushy")
	var hours = (p["minutes"] / 60.0)
	var carbonSoluble = (((base == "Fe") or (base == "Ni")) or (base == "Co"))
	if carbonSoluble:
		var csat = ((1.3 + (0.00257 * T)) if (base == "Fe") else 2.0)
		var cNow = func(): return (((100.0 * (JS.nn(JS.at(kg, "C"), 0.0)))) / JS.reduce(JS.o_values(kg), func(a, x): return (a + x), 0.0))
		if (JS.t(JS.at(p, "charcoalKg")) and (p["charcoalKg"] > 0.0)):
			var dissolve = (((p["charcoalKg"] * 0.65) * ((1.0 - exp(((-p["minutes"]) / 15.0))))) * liquidFrac)
			var room = maxf(0.0, (((((csat - cNow.call())) / 100.0)) * metalKg[0]))
			kg["C"] = ((JS.nn(JS.at(kg, "C"), 0.0)) + minf(dissolve, room))
		if (p["crucible"] == "graphite"):
			var room = maxf(0.0, (((((csat - cNow.call())) / 100.0)) * metalKg[0]))
			kg["C"] = ((JS.nn(JS.at(kg, "C"), 0.0)) + (((room * ((1.0 - exp(((-p["minutes"]) / 90.0))))) * liquidFrac) * 0.5))
	var A = JS.at(COVER_O2, p["cover"])
	if JS.some(nonMetals, func(i): return ((i["m"]["base"] == "glass") and (solidusC(i["m"]) < T))):
		A = minf(A, JS.at(COVER_O2, "glass-flux"))
	var deox = JS.nn(JS.at(p, "deoxidizer"), "none")
	if (deox == "silicon"):
		A *= 0.55
		kg["Si"] = ((JS.nn(JS.at(kg, "Si"), 0.0)) + (0.0035 * metalKg[0]))
	if (deox == "aluminium"):
		A *= 0.35
		kg["Al"] = ((JS.nn(JS.at(kg, "Al"), 0.0)) + (0.0006 * metalKg[0]))
	var tF = exp((((T - 1550.0)) / 220.0))
	var oxideKg = 0.0
	for _e31 in JS.iter(JS.o_entries(AFFINITY)):
		var el = _e31[0]
		var k = _e31[1]
		if (not JS.t(JS.at(kg, el))):
			continue
		var loss = (JS.at(kg, el) * ((1.0 - exp(((((-k) * A) * tF) * hours)))))
		kg[el] -= loss
		oxideKg += (0.0 if (el == "C") else (loss * 1.45))
	for _e32 in JS.iter(JS.o_entries(VOLATILE)):
		var el = _e32[0]
		var v = _e32[1]
		if (not JS.t(JS.at(kg, el))):
			continue
		if (v["vacuumOnly"] and (p["cover"] != "vacuum")):
			continue
		var f = (1.0 - exp(((((-v["rate"]) * hours) * exp((((T - v["refC"])) / 120.0))) * ((0.5 if (p["cover"] == "argon") else 1.0)))))
		kg[el] -= (JS.at(kg, el) * clamp_(f))
	var erosion = ((((smoothstep_(1600.0, 1750.0, T) * hours) * 0.01) * metalKg[0]) if (p["crucible"] == "clay") else 0.0)
	var lumps = JS.reduce(JS.filter(nonMetals, func(i): return (not ((i["m"]["base"] == "glass") and (solidusC(i["m"]) < T)))), func(a, i): return (a + i["kg"]), 0.0)
	var glass = (JS.reduce(nonMetals, func(a, i): return (a + i["kg"]), 0.0) - lumps)
	var settle = exp(((-p["minutes"]) / ((18.0 + (10.0 * skill)))))
	var retainedOx = (((oxideKg * ((0.06 + (0.5 * settle)))) * ((0.55 if (p["cover"] == "glass-flux") else 1.0))) + (erosion * 0.6))
	var yieldKg = JS.reduce(JS.o_values(kg), func(a, x): return (a + maxf(0.0, x)), 0.0)
	var castSlag = (((((retainedOx / yieldKg)) * 60.0) + (((lumps / ((yieldKg + lumps)))) * 4.0)) + (((1.0 - liquidFrac)) * 0.35))
	castSlag = clamp_((castSlag + r.rnormal(0.0, (0.03 * ((1.0 - skill))))))
	var skimmedKg = ((maxf(0.0, (oxideKg - retainedOx)) + glass) + (erosion * 0.4))
	log_.append(("Skimmed " + JS.fixed(skimmedKg, 2.0) + " kg of slag and poured the ingot."))
	var finalPct = pct.call(kg)
	var newBase = baseOf.call(finalPct)
	var comp = {}
	for _e33 in JS.iter(JS.o_entries(finalPct)):
		var e = _e33[0]
		var v = _e33[1]
		if ((newBase == "Fe") and (e == "Fe")):
			continue
		if (v >= 0.003):
			comp[e] = (floorf((v * 1000.0) + 0.5) / 1000.0)
	var shifts = {}
	for e in JS.iter(JS.JSet.new((JS.iter(JS.o_keys(chargePct)) + JS.iter(JS.o_keys(finalPct))))):
		var d = ((JS.nn(JS.at(finalPct, e), 0.0)) - (JS.nn(JS.at(chargePct, e), 0.0)))
		if ((absf(d) >= 0.01) and (e != newBase)):
			shifts[e] = (floorf((d * 100.0) + 0.5) / 100.0)
	var rgb = [0.0, 0.0, 0.0]
	for it in JS.iter(metals):
		var c = hexToRgb(it["m"]["color"])
		rgb = JS.map(rgb, func(x, i): return (x + (((c[int(i)] * it["kg"])) / metalKg[0])))
	var label = chemLabel(finalPct, newBase)
	var id = ("smelt-" + JS.radix((JS.inc(smeltCounter)), 36.0) + "-" + JS.radix(floorf((r.rnext() * 1000000.0)), 36.0))
	var extra = {"color": rgbToHex(rgb), "grainUm": floorf(((45.0 + (60.0 * ((1.0 - liquidFrac)))) + (20.0 * smoothstep_(60.0, 240.0, p["minutes"]))) + 0.5), "inclusions": 0.05, "castSlag": castSlag, "notes": ("Smelted at " + JS.s(floorf(p["tempC"] + 0.5)) + " °C for " + JS.s(floorf(p["minutes"] + 0.5)) + " min in a " + p["crucible"] + " crucible (" + p["cover"] + "). Charge: " + JS.join(JS.map(items, func(i): return i["m"]["name"]), " + ") + "."), "tags": ["smelted"]}
	if (newBase != "Fe"):
		var vol = 0.0
		var Ew = 0.0
		var cw = 0.0
		var hw = 0.0
		for it in JS.iter(metals):
			vol += (it["kg"] / density(it["m"]))
			Ew += (youngsGPa(it["m"]) * it["kg"])
			cw += (cte(it["m"]) * it["kg"])
			hw += ((JS.nn(JS.at(it["m"], "hvFixed"), 200.0)) * it["kg"])
		extra["density"] = (metalKg[0] / vol)
		extra["meltC"] = floorf(sol + 0.5)
		extra["E"] = (Ew / metalKg[0])
		extra["cte"] = (cw / metalKg[0])
		extra["hvFixed"] = floorf((((hw / metalKg[0])) * ((1.25 if (float(metals.size()) > 1.0) else 1.0))) + 0.5)
	var material = customAlloy(id, JS.either((JS.at(p, "name").strip_edges() if JS.at(p, "name") != null else null), label), comp, extra)
	return {"material": material, "assay": comp, "chargeComp": chargePct, "yieldKg": yieldKg, "skimmedKg": skimmedKg, "solidusC": sol, "liquidusC": liq, "state": state, "shifts": shifts, "log": log_}
static var ADJ = {"contrast": ["Moonlit", "Tiger", "Storm", "Zebra", "Ghost-lined"], "stainless": ["Mirror", "Tide", "Rain", "Silver", "Frost"], "carbon": ["Ember", "Coal", "Ash", "Smoke", "Iron"], "exotic": ["Star", "Comet", "Void", "Aurora", "Nebula"], "precious": ["Royal", "Sun", "Crown", "Gilded", "Regal"], "danger": ["Cursed", "Fickle", "Restless", "Fractured", "Wild"], "super": ["Diamond", "Adamant", "Titan", "Apex", "Obsidian"]}
static var NOUN = {"Fe": ["Fang", "Wolf", "Talon", "River", "Ember", "Thorn", "Crest", "Viper"], "Ni": ["Halo", "Glint", "Shine", "Moon"], "Ti": ["Feather", "Wraith", "Wing", "Phantom"], "Cu": ["Rose", "Flame", "Sunset", "Lotus"], "Ag": ["Mist", "Pearl", "Swan"], "Au": ["Sun", "Lion", "Crown"], "Co": ["Anvil", "Bastion"], "ceramic": ["Shard", "Bone"], "glass": ["Night", "Shadow"]}

static func hashStr(s):
	var h = 2166136261.0
	if true:
		var i = 0.0
		while (i < float(s.length())):
			h = JS.imul(JS.xor(h, float(s.unicode_at(int(i)))), 16777619.0)
			i += 1.0
	return JS.ushr(h, 0.0)

static func comboKey(ids):
	return JS.join(JS.sort(JS.iter(JS.JSet.new(ids))), "+")

static func analyzeCombo(ids):
	var uniq = JS.iter(JS.JSet.new(ids))
	var mats = JS.map(uniq, getMaterial)
	var pairs = []
	var seen = JS.JSet.new()
	var ring = ((JS.iter(ids) + [ids[0]]) if (float(ids.size()) > 2.0) else ids)
	if true:
		var i = 0.0
		while ((i + 1.0) < float(ring.size())):
			var a = ring[int(i)]
			var b = ring[int((i + 1.0))]
			if (a == b):
				i += 1.0
				continue
			var k = JS.join(JS.sort([a, b]), "|")
			if seen.has(k):
				i += 1.0
				continue
			seen.add(k)
			pairs.append({"a": a, "b": b, "join": analyzeJoin(getMaterial(a), getMaterial(b))})
			i += 1.0
	var method = ("forge-weld" if JS.t(float(pairs.size())) else "forge-weld")
	var wMin = (-INF)
	var wMax = INF
	var inert = false
	var inter = 0.0
	var liquid = null
	for _e34 in JS.iter(pairs):
		var join = JS.at(_e34, "join")
		if (join["method"] == "impossible"):
			method = "impossible"
		elif ((join["method"] == "diffusion-bond") and (method != "impossible")):
			method = "diffusion-bond"
		wMin = maxf(wMin, join["window"]["min"])
		wMax = minf(wMax, join["window"]["max"])
		inert = inert or join["needsInert"]
		inter = maxf(inter, join["intermetallic"])
		if (JS.at(join, "liquidPhaseC") != null):
			liquid = minf(JS.nn(liquid, INF), join["liquidPhaseC"])
	if (not JS.t(float(pairs.size()))):
		wMin = 0.0
		wMax = 0.0
	if ((JS.t(float(pairs.size())) and (wMin >= wMax)) and (method != "impossible")):
		method = "impossible"
	var tones = JS.map(mats, func(m): return ((etchTone(m) if (m["base"] == "Fe") else (1.0 if (m["base"] == "Ni") else (0.55 if ((m["base"] == "Cu") or (m["base"] == "Au")) else 0.75)))))
	var etchContrast = ((JS.maxa(JS.iter(tones)) - JS.mina(JS.iter(tones))) if (float(tones.size()) > 1.0) else 0.0)
	var steels = JS.filter(mats, func(m): return (m["base"] == "Fe"))
	var cs = JS.map(steels, func(m): return JS.nn(JS.at(m["comp"], "C"), 0.0))
	var carbonSpread = ((JS.maxa(JS.iter(cs)) - JS.mina(JS.iter(cs))) if (float(cs.size()) > 1.0) else 0.0)
	var equalisedC = ((JS.reduce(cs, func(a, x): return (a + x), 0.0) / float(cs.size())) if JS.t(float(cs.size())) else 0.0)
	var ctes = JS.map(mats, cte)
	var cteSpread_ = (JS.maxa(JS.iter(ctes)) - JS.mina(JS.iter(ctes)))
	var Eavg = (JS.reduce(mats, func(a, m): return (a + youngsGPa(m)), 0.0) / float(mats.size()))
	var dT = maxf(200.0, (((wMax if (JS.isfin(wMax) and (wMax > 0.0)) else 900.0)) - 25.0))
	var thermalStressMPa = (((((((Eavg * 1000.0) * cteSpread_) * 0.000001) * dT)) / ((1.0 - 0.3))) / 2.0)
	var weakYield = JS.mina(JS.iter(JS.map(mats, func(m): return ((380.0 if ((m["base"] == "Fe") and (not JS.t(JS.at(m, "hvFixed")))) else ((JS.nn(JS.at(m, "hvFixed"), 150.0)) * 2.4))))))
	var delaminationRisk = smoothstep_(0.35, 1.3, (thermalStressMPa / weakYield))
	var traits = []
	if (etchContrast > 0.3):
		traits.append("High-contrast etch")
	if (JS.t(float(steels.size())) and JS.every(steels, func(m): return ((JS.nn(JS.at(m["comp"], "Cr"), 0.0)) >= 10.5))):
		traits.append("Fully stainless")
	if (carbonSpread > 0.5):
		var hi = JS.reduce(steels, func(a, m): return ((m if ((JS.nn(JS.at(m["comp"], "C"), 0.0)) > (JS.nn(JS.at(a["comp"], "C"), 0.0))) else a)))
		var lo = JS.reduce(steels, func(a, m): return ((m if ((JS.nn(JS.at(m["comp"], "C"), 0.0)) < (JS.nn(JS.at(a["comp"], "C"), 0.0))) else a)))
		traits.append(("Carbon migrates " + hi["name"] + " → " + lo["name"]))
	if inert:
		traits.append("Needs a sealed can")
	if (inter > 0.5):
		traits.append("Brittle intermetallic interface")
	if (liquid != null):
		traits.append(("Liquid phase at " + JS.s(floorf(liquid + 0.5)) + " °C"))
	if (delaminationRisk > 0.4):
		traits.append("Layers fight on cooling")
	if JS.some(mats, func(m): return JS.at(m, "pm")):
		traits.append("Powder-metal super steel")
	if JS.some(mats, func(m): return (m["family"] == "meteorite")):
		traits.append("Meteoric iron")
	if JS.some(mats, func(m): return (JS.at(m, "tags").has("smelted") if JS.at(m, "tags") != null else null)):
		traits.append("Home-smelted alloy")
	if (method == "impossible"):
		traits.append("Will not bond")
	var window = {"min": (floorf(wMin + 0.5) if JS.isfin(wMin) else 0.0), "max": (floorf(wMax + 0.5) if JS.isfin(wMax) else 0.0)}
	var windowWidth = (window["max"] - window["min"])
	var difficulty = clamp_(((((((((0.6 if (method == "impossible") else (0.3 if (method == "diffusion-bond") else 0.1))) + ((0.15 if inert else 0.0))) + (0.5 * inter)) + ((0.2 if (liquid != null) else 0.0))) + (0.3 * delaminationRisk)) + ((0.15 if (windowWidth < 60.0) else 0.0))) + (0.04 * float(uniq.size()))))
	var families = JS.JSet.new(JS.map(mats, func(m): return m["family"])).count()
	var bases = JS.JSet.new(JS.map(mats, func(m): return m["base"])).count()
	var exotic = float(JS.filter(mats, func(m): return (["meteorite", "titanium", "precious", "cobalt-alloy", "ceramic", "glass", "crucible"].has(m["family"]) if ["meteorite", "titanium", "precious", "cobalt-alloy", "ceramic", "glass", "crucible"].has(m["family"]) else (JS.at(m, "tags").has("smelted") if JS.at(m, "tags") != null else null))).size())
	var score = floorf((((((((10.0 * float(uniq.size())) + (12.0 * families)) + (18.0 * ((bases - 1.0)))) + (20.0 * exotic)) + (40.0 * etchContrast)) + (25.0 * difficulty)) + (8.0 * float(JS.filter(mats, func(m): return JS.at(m, "pm")).size()))) + 0.5)
	var rarity = ("legendary" if (score >= 150.0) else ("epic" if (score >= 110.0) else ("rare" if (score >= 75.0) else ("uncommon" if (score >= 50.0) else "common"))))
	var key = comboKey(ids)
	var h = hashStr(key)
	var mood = ("danger" if (((method == "impossible") or (inter > 0.5)) or (delaminationRisk > 0.5)) else ("precious" if JS.some(mats, func(m): return ((m["base"] == "Au") or (m["base"] == "Ag"))) else ("exotic" if JS.t(exotic) else ("contrast" if (etchContrast > 0.3) else ("super" if JS.some(mats, func(m): return JS.at(m, "pm")) else ("stainless" if (JS.t(float(steels.size())) and JS.every(steels, func(m): return ((JS.nn(JS.at(m["comp"], "Cr"), 0.0)) >= 10.5))) else "carbon"))))))
	var domBase = JS.reduce(mats, func(a, m): return ((m["base"] if ((m["base"] != "Fe") and (a == "Fe")) else a)), "Fe")
	var adj = JS.at(ADJ, mood)[int(fmod(h, float(JS.at(ADJ, mood).size())))]
	var noun = JS.at(NOUN, domBase)[int(fmod((JS.ushr(h, 8.0)), float(JS.at(NOUN, domBase).size())))]
	return {"ids": ids, "key": key, "pairs": pairs, "method": method, "window": window, "needsInert": inert, "intermetallic": inter, "liquidPhaseC": liquid, "etchContrast": etchContrast, "carbonSpread": carbonSpread, "equalisedC": equalisedC, "cteSpread": cteSpread_, "thermalStressMPa": thermalStressMPa, "delaminationRisk": delaminationRisk, "difficulty": difficulty, "rarity": rarity, "score": score, "name": (adj + " " + noun), "traits": traits}

## How many distinct material sets exist with up to `maxLayers` different materials.
static func comboSpace(nMaterials, maxLayers = null):
	if maxLayers == null:
		maxLayers = 4.0
	var sets = 0.0
	var c = 1.0
	if true:
		var k = 1.0
		while (k <= maxLayers):
			c = (((c * (((nMaterials - k) + 1.0)))) / k)
			if (k >= 2.0):
				sets += c
			k += 1.0
	return floorf(sets + 0.5)

## Forge a textbook blade from a stack with ideal choices, for the bench estimate.
static func textbookBlade(ids, construction, bladeTypeId, core = null):
	var combo = analyzeCombo(((JS.iter(ids) + JS.iter(core)) if JS.t(JS.len(core)) else ids))
	var b = createBillet({"construction": construction, "body": JS.map(ids, func(materialId): return ({"materialId": materialId, "weight": 1.0})), "core": (JS.map(core, func(materialId): return ({"materialId": materialId, "weight": 1.0})) if core != null else null), "bladeTypeId": bladeTypeId, "seed": ("textbook:" + combo["key"]), "skill": 1.0})
	b = prepBillet(b, {"cleanliness": 1.0, "atmosphere": ("canister" if combo["needsInert"] else "flux")})
	var multi = ((construction != "mono") and (construction != "wootz"))
	if (multi and (combo["window"]["max"] > combo["window"]["min"])):
		var tw = (combo["window"]["max"] - 15.0)
		b = forgeWeld(b, {"tempC": tw, "seconds": (2400.0 if (combo["method"] == "diffusion-bond") else 40.0), "pressure": 1.0})
		if (construction == "pattern-welded"):
			b = restack(b, {"pieces": 4.0, "times": 3.0, "tempC": (tw - 10.0), "seconds": 30.0, "pressure": 1.0})
	var edge = (core if (((construction == "san-mai") or (construction == "warikomi")) and JS.t(JS.len(core))) else ids)
	var _v35 = JS.find(JS.map(edge, getMaterial), func(m): return ((m["base"] == "Fe") and (not JS.t(JS.at(m, "hvFixed")))))
	var steel_ = (_v35 if _v35 != null else getMaterial(edge[0]))
	var rec = recommendHeatTreat(steel_["id"])
	b = forgeToShape(b, {"forgedEdgeMm": 1.5, "tempC": 1080.0, "finishTempC": 860.0, "heats": 5.0})
	b = normalize(b, {"tempC": JS.either(rec["normalizeC"], 870.0), "cycles": 1.0, "refineCycles": 2.0})
	b = roughGrind(b, {"removalMm": 0.5, "behindEdgeMm": 1.2, "symmetry": 1.0, "plungeRadiusMm": 3.0})
	if JS.t(rec["austenitizeC"]):
		b = austenitize(b, {"tempC": rec["austenitizeC"], "soakS": (rec["soakMin"] * 60.0), "atmosphere": "foil"})
		b = quench(b, {"medium": rec["quench"], "agitation": 0.5, "straightEntry": 1.0})
		if rec["cryo"]:
			b = cryo(b, {"tempC": (-78.0), "delayHours": 0.0})
		b = temper(b, {"tempC": rec["temperC"], "hours": 2.0, "cycles": rec["temperCycles"]})
	b = finalGrind(b, {"behindEdgeMm": 0.35, "edgeAngle": 32.0, "coolant": "wet", "aggression": 0.3})
	b = applyFinish(b, {"etchant": "ferric-chloride", "etchDepth": 0.7})
	b = sharpen(b, {"grit": 3000.0, "strop": true, "consistency": 0.9})
	return b

## Bench estimate for a combo: textbook process, blind to anything that could go wrong.
static func predictCombo(ids, construction = null, bladeTypeId = null, core = null):
	if construction == null:
		construction = "pattern-welded"
	if bladeTypeId == null:
		bladeTypeId = "chefs"
	return appraise(textbookBlade(ids, construction, bladeTypeId, core))

# ---- inspect ----

static func vOf(loc, r):
	return (r.rrange(0.84, 0.97) if ((loc == "edge") or (loc == "core")) else (r.rrange(0.04, 0.16) if (loc == "spine") else (r.rrange(0.3, 0.8) if (loc == "ricasso") else r.rrange(0.3, 0.72))))

## Surface evidence for every defect that physically shows. Etching makes cracks, seams and slag far plainer.
static func surfaceSigns(b):
	var etched = ((0.45 + (0.55 * clamp_(b["finish"]["etchDepth"]))) if (b["finish"]["etchant"] != "none") else 0.0)
	var lenMm = maxf(50.0, b["geometry"]["lengthMm"])
	var marks = []
	var seedOf = func(d): return (b["id"] + ":" + d["kind"] + ":" + d["location"] + ":" + JS.fixed(d["posU"], 4.0))
	for d in JS.iter(b["defects"]):
		if (d["location"] == "tang"):
			continue
		var r = JS.Rng.new(seedOf.call(d))
		var u = (clamp_(d["posU"], 0.01, 0.06) if (d["location"] == "ricasso") else clamp_(d["posU"], 0.03, 0.97))
		var _s36 = d["kind"]
		if _s36 == "quench-crack" or _s36 == "forging-crack" or _s36 == "twist-tear":
			var across = (d["kind"] != "twist-tear")
			marks.append({"ref": d["id"], "kind": "hairline", "u": u, "v": (clamp_((vOf(d["location"], r) - 0.04), 0.05, 0.96) if across else vOf(d["location"], r)), "len": clamp_((((d["flawMm"] * ((2.2 if across else 3.0)))) / lenMm), 0.008, 0.2), "angle": (((PI / 2.0) + r.rrange((-0.35), 0.35)) if across else r.rrange(0.5, 1.1)), "strength": clamp_((d["severity"] * ((0.35 + (0.65 * etched)))))})
		elif _s36 == "cold-shut":
			marks.append({"ref": d["id"], "kind": "seam", "u": u, "v": vOf(d["location"], r), "len": clamp_((((d["flawMm"] * 6.0)) / lenMm), 0.02, 0.25), "angle": r.rrange((-0.08), 0.08), "strength": clamp_((d["severity"] * ((0.25 + (0.75 * etched)))))})
		elif _s36 == "incomplete-weld" or _s36 == "non-bonding-material":
			var n = (1.0 + floorf((3.0 * d["severity"]) + 0.5))
			if true:
				var i = 0.0
				while (i < n):
					marks.append({"ref": d["id"], "kind": "seam", "u": clamp_((u + r.rrange((-0.25), 0.25)), 0.04, 0.96), "v": r.rpick([r.rrange(0.8, 0.97), r.rrange(0.05, 0.2), r.rrange(0.3, 0.7)]), "len": (r.rrange(0.05, 0.22) * ((0.5 + d["severity"]))), "angle": r.rrange((-0.06), 0.06), "strength": clamp_((d["severity"] * ((0.3 + (0.7 * etched)))))})
					i += 1.0
		elif _s36 == "inclusions":
			marks.append({"ref": d["id"], "kind": "specks", "u": u, "v": vOf(d["location"], r), "len": clamp_((0.08 + (0.25 * d["severity"])), 0.05, 0.4), "angle": 0.0, "strength": clamp_((d["severity"] * ((0.3 + (0.7 * etched)))))})
		elif _s36 == "grinding-burn":
			marks.append({"ref": d["id"], "kind": "tint", "u": u, "v": 0.9, "len": clamp_((0.04 + (0.1 * d["severity"])), 0.03, 0.18), "angle": 0.0, "strength": clamp_((d["severity"] * ((1.0 - (0.4 * etched))))), "color": heatColor((260.0 + (120.0 * d["severity"])), false)})
		elif _s36 == "burnt":
			marks.append({"ref": d["id"], "kind": "pits", "u": u, "v": vOf(d["location"], r), "len": clamp_((0.1 + (0.3 * d["severity"])), 0.05, 0.5), "angle": 0.0, "strength": clamp_((0.4 + (0.6 * d["severity"])))})
		elif _s36 == "liquid-metal-embrittlement":
			marks.append({"ref": d["id"], "kind": "hairline", "u": u, "v": r.rrange(0.3, 0.8), "len": 0.12, "angle": r.rrange(0.0, PI), "strength": clamp_((d["severity"] * ((0.2 + (0.8 * etched)))))})
		else:
			pass
	return {"warpMm": b["warpMm"], "bevelSkew": JS.nn(JS.at(b["geometry"], "bevelSkew"), 0.0), "patternDrift": JS.nn(JS.at(b["pattern"], "drift"), 0.0), "marks": marks}

## Where on the blade a defect sits (u along, v across) — for the inspection camera.
static func defectSpot(b, d):
	var r = JS.Rng.new((b["id"] + ":" + d["kind"] + ":" + d["location"] + ":" + JS.fixed(d["posU"], 4.0)))
	return {"u": (0.03 if (d["location"] == "ricasso") else (0.0 if (d["location"] == "tang") else clamp_(d["posU"], 0.03, 0.97))), "v": vOf(d["location"], r)}

# ---- difficulty ----
static var DIFFICULTIES = [{"id": "apprentice", "name": "Apprentice", "blurb": "Wide targets, slow cooling, every guide on. Steps can be redone.", "skill": 0.9, "tolerance": 1.6, "speed": 0.6, "guides": true, "readouts": true, "redo": true, "reward": 1.0}, {"id": "journeyman", "name": "Journeyman", "blurb": "Real cooling speed with guides and temperature readouts.", "skill": 0.6, "tolerance": 1.0, "speed": 1.0, "guides": true, "readouts": true, "redo": true, "reward": 1.25}, {"id": "master", "name": "Master", "blurb": "Tight targets and no guide zones. One go at each step.", "skill": 0.35, "tolerance": 0.65, "speed": 1.15, "guides": false, "readouts": true, "redo": false, "reward": 1.6}, {"id": "legend", "name": "Legend", "blurb": "No numbers at all: judge the heat by its colour, like the old smiths.", "skill": 0.1, "tolerance": 0.4, "speed": 1.3, "guides": false, "readouts": false, "redo": false, "reward": 2.0}]

static func getDifficulty(id):
	var d = JS.find(DIFFICULTIES, func(x): return (x["id"] == id))
	if (not JS.t(d)):
		push_error(("Unknown difficulty '" + id + "'"))
		return null
	return d

## Turns how far off the mark a hands-on step was (0 = perfect, 1 = one normal band out) into 0..1 quality.
static func stepQuality(miss, difficulty):
	var x = (absf(miss) / getDifficulty(difficulty)["tolerance"])
	return (1.0 if (x <= 0.35) else maxf(0.0, (1.0 - (((x - 0.35)) / 1.65))))

# ---- famous ----
static var FAMOUS_BLADES = [{"id": "goujian", "name": "Sword of Goujian", "origin": "history", "era": "China, about 500 BC", "wielder": "Goujian, King of Yue", "story": "Pulled from a waterlogged tomb in Hubei in 1965, still sharp after about 2,400 years. The blade carries a dark diamond pattern and the king's name in bird script.", "metalNote": "Real metal: tin bronze, with more tin at the edges than in the core. Here it's one 12% tin bronze throughout, so it cannot be quenched hard.", "bladeTypeId": "jian", "construction": "mono", "body": ["bronze"], "folds": 0.0, "lengthMm": 472.0, "widthMm": 46.0, "spineMm": 9.0, "edgeAngle": 40.0, "behindEdgeMm": 0.6, "grit": 3000.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "handle": "silk-cord", "hilt": "jian", "hiltMetal": "bronze", "trial": "paper", "trialWhy": "The story goes that its finders tried the edge on paper."}, {"id": "tut-dagger", "name": "Tutankhamun's Dagger", "origin": "history", "era": "Egypt, about 1323 BC", "wielder": "Tutankhamun", "story": "Found on the young king's right thigh, with a gold hilt. It was made before Egypt could smelt iron, and hadn't rusted.", "metalNote": "Real metal: meteoric iron, about 11% nickel and 0.6% cobalt, matched to known meteorites in 2016. Here it's the Gibeon meteorite, with no carbon to harden.", "bladeTypeId": "dagger", "construction": "mono", "body": ["gibeon"], "folds": 0.0, "lengthMm": 210.0, "widthMm": 33.0, "spineMm": 5.0, "edgeAngle": 40.0, "behindEdgeMm": 0.6, "grit": 1000.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "handle": "gold", "hilt": "tut", "hiltMetal": "gold", "trial": "leather", "trialWhy": "A soft iron edge has to work to get through hide."}, {"id": "ulfberht", "name": "Ulfberht Sword", "origin": "history", "era": "Frankish Rhineland, 800–1000", "wielder": "Viking warriors", "story": "A maker's mark inlaid in iron, +VLFBERH+T, on well over a hundred swords. It was famous enough to be faked with poorer steel.", "metalNote": "Real metal: the best ones test as clean, high-carbon steel, up to about 1.2% carbon. Whether it came from Asia as crucible steel is still argued. Here it's crucible steel.", "bladeTypeId": "viking", "construction": "wootz", "body": ["wootz"], "folds": 0.0, "lengthMm": 790.0, "widthMm": 50.0, "spineMm": 5.0, "edgeAngle": 40.0, "behindEdgeMm": 0.7, "quench": {"medium": "canola", "clay": false, "temperC": 215.0}, "grit": 1000.0, "finish": {"etchant": "ferric-chloride", "etchDepth": 0.35}, "handle": "leather", "hilt": "viking", "hiltMetal": "iron", "trial": "bone", "trialWhy": "Built to get past a shield and through what was behind it."}, {"id": "masamune", "name": "Honjō Masamune", "origin": "history", "era": "Sagami, Japan, about 1300", "wielder": "Honjō Shigenaga, then the Tokugawa shōguns", "story": "The best-known work of Japan's most admired swordsmith. It was handed to a police station in 1945 and hasn't been seen since.", "metalNote": "Real metal: folded tamahagane, a bloom steel, with a hard edge and a softer body. Here it's a 0.78% carbon steel at the edge wrapped in softer steels, clay-coated and quenched in water. Size is a typical katana.", "bladeTypeId": "katana", "construction": "san-mai", "body": ["1060", "1045", "1060"], "core": ["1075"], "folds": 2.0, "lengthMm": 700.0, "widthMm": 31.0, "spineMm": 7.0, "edgeAngle": 34.0, "behindEdgeMm": 0.6, "quench": {"medium": "water", "clay": true, "temperC": 180.0}, "grit": 8000.0, "finish": {"etchant": "ferric-chloride", "etchDepth": 0.25}, "handle": "tsuka", "hilt": "katana", "hiltMetal": "iron", "trial": "tatami", "trialWhy": "Rolled mats are the traditional cutting test."}, {"id": "bowie-1827", "name": "Jim Bowie's Knife", "origin": "history", "era": "Louisiana, 1827", "wielder": "James Bowie", "story": "The knife from the Sandbar Fight. His brother Rezin said he had it made as a hunting knife: a straight blade about nine and a quarter inches long.", "metalNote": "The original is lost and its steel was never recorded. Here it's 1095, a plain carbon steel close to a good file.", "bladeTypeId": "bowie", "construction": "mono", "body": ["1095"], "folds": 0.0, "lengthMm": 235.0, "widthMm": 38.0, "spineMm": 6.0, "edgeAngle": 36.0, "behindEdgeMm": 0.55, "quench": {"medium": "medium-oil", "clay": false, "temperC": 220.0}, "grit": 1000.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "handle": "walnut", "hilt": "bowie", "hiltMetal": "silver", "trial": "rope", "trialWhy": "A cut through a hanging rope is still the bowie-maker's test."}, {"id": "excalibur", "name": "Excalibur", "origin": "legend", "era": "Arthurian romance, from the 1100s", "wielder": "King Arthur", "story": "Given by the Lady of the Lake and thrown back at the end. One old account says it cut iron as if it were wood.", "metalNote": "Legend names no metal. We chose CPM-3V, a modern tool steel that is hard and very difficult to break.", "bladeTypeId": "longsword", "construction": "mono", "body": ["3v"], "folds": 0.0, "lengthMm": 880.0, "widthMm": 52.0, "spineMm": 6.5, "edgeAngle": 38.0, "behindEdgeMm": 0.7, "quench": {"medium": "plate", "clay": false, "temperC": 540.0}, "grit": 3000.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "handle": "gold-wire", "hilt": "cruciform", "hiltMetal": "gold", "trial": "nail", "trialWhy": "It's said to cut iron like wood."}, {"id": "durendal", "name": "Durendal", "origin": "legend", "era": "The Song of Roland, about 1100", "wielder": "Roland", "story": "Dying at Roncevaux, Roland tried to break the sword on a rock so it couldn't be taken. The rock split and the blade didn't.", "metalNote": "The poem calls it only bright steel. We chose L6, a nickel tool steel known for surviving hard knocks.", "bladeTypeId": "arming", "construction": "mono", "body": ["l6"], "folds": 0.0, "lengthMm": 800.0, "widthMm": 50.0, "spineMm": 6.5, "edgeAngle": 42.0, "behindEdgeMm": 0.9, "quench": {"medium": "medium-oil", "clay": false, "temperC": 220.0}, "grit": 1000.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "handle": "red-leather", "hilt": "cruciform", "hiltMetal": "gold", "trial": "granite", "trialWhy": "Do what Roland did. See if the poem holds up."}, {"id": "gram", "name": "Gram", "origin": "legend", "era": "Völsunga saga, 1200s", "wielder": "Sigurd the dragon-slayer", "story": "Broken by Odin, then reforged from its pieces by Regin. Sigurd tested two failed swords on the anvil first. Gram split the anvil.", "metalNote": "The saga gives no recipe. We chose pattern-welded 1084 and 15N20: many pieces forged into one, the way fine swords of the age were made.", "bladeTypeId": "viking", "construction": "pattern-welded", "body": ["1084", "15n20", "1084", "15n20", "1084"], "folds": 3.0, "lengthMm": 840.0, "widthMm": 54.0, "spineMm": 6.0, "edgeAngle": 40.0, "behindEdgeMm": 0.8, "quench": {"medium": "medium-oil", "clay": false, "temperC": 215.0}, "grit": 1000.0, "finish": {"etchant": "ferric-chloride", "etchDepth": 0.85}, "handle": "leather", "hilt": "viking", "hiltMetal": "bronze", "trial": "sheet", "trialWhy": "The saga says it split an anvil. Start with sheet steel."}, {"id": "vorpal", "name": "The Vorpal Sword", "origin": "legend", "era": "Lewis Carroll, 1871", "wielder": "The boy in “Jabberwocky”", "story": "One, two! One, two! And through and through the vorpal blade went snicker-snack!", "metalNote": "Nobody knows what vorpal means, so we picked the hardest steel in the game: CPM Rex 121. Wonderful edge, terrible sword.", "bladeTypeId": "longsword", "construction": "mono", "body": ["rex121"], "folds": 0.0, "lengthMm": 950.0, "widthMm": 46.0, "spineMm": 6.0, "edgeAngle": 30.0, "behindEdgeMm": 0.4, "quench": {"medium": "salt", "clay": false, "temperC": 540.0}, "grit": 8000.0, "finish": {"etchant": "none", "etchDepth": 0.0, "heatColorC": 300.0}, "handle": "ebony", "hilt": "vorpal", "hiltMetal": "blackened", "trial": "dummy-chop", "trialWhy": "He left it dead, and with its head."}, {"id": "harker-kukri", "name": "Harker's Kukri", "origin": "legend", "era": "Bram Stoker's Dracula, 1897", "wielder": "Jonathan Harker", "story": "The great knife Harker draws at the Count's coffin at sunset, in the last pages of the novel.", "metalNote": "The book calls it a kukri knife and says no more. We chose 5160 spring steel, which Nepali smiths really do use, recycled from truck springs.", "bladeTypeId": "kukri", "construction": "mono", "body": ["5160"], "folds": 0.0, "lengthMm": 290.0, "widthMm": 58.0, "spineMm": 9.0, "edgeAngle": 42.0, "behindEdgeMm": 0.9, "quench": {"medium": "medium-oil", "clay": true, "temperC": 230.0}, "grit": 400.0, "finish": {"etchant": "none", "etchDepth": 0.0}, "handle": "rosewood", "hilt": "kukri", "hiltMetal": "brass", "trial": "dummy-chop", "trialWhy": "The novel tells you where it goes."}]

static func getFamous(id):
	var f = JS.find(FAMOUS_BLADES, func(x): return (x["id"] == id))
	if (not JS.t(f)):
		push_error(("Unknown famous blade '" + id + "'"))
		return null
	return f

## Forge one of the ten, carefully but by the ordinary steps. Deterministic. Plain high-carbon
##  steel sometimes cracks in the quench however careful the smith is; nobody writes songs about
##  those, so this keeps the first attempt that came out whole.
static func forgeFamous(id):
	var f = getFamous(id)
	var b = attempt(f, 0.0)
	if true:
		var i = 1.0
		while ((i < 12.0) and (float(b["defects"].size()) > 0.0)):
			b = attempt(f, i)
			i += 1.0
	return b

static func attempt(f, n):
	var combo = analyzeCombo(((JS.iter(f["body"]) + JS.iter(f["core"])) if JS.t(JS.at(f, "core")) else f["body"]))
	var b = createBillet({"name": f["name"], "construction": f["construction"], "body": JS.map(f["body"], func(materialId): return ({"materialId": materialId, "weight": 1.0})), "core": (JS.map(JS.at(f, "core"), func(materialId): return ({"materialId": materialId, "weight": 1.0})) if JS.at(f, "core") != null else null), "bladeTypeId": f["bladeTypeId"], "seed": ("famous:" + f["id"] + ":" + JS.s(n)), "skill": 1.0})
	b = prepBillet(b, {"cleanliness": 1.0, "atmosphere": ("canister" if combo["needsInert"] else "flux")})
	if ((float(f["body"].size()) > 1.0) or JS.t(JS.at(f, "core"))):
		var tw = (combo["window"]["max"] - 15.0)
		b = forgeWeld(b, {"tempC": tw, "seconds": 40.0, "pressure": 1.0})
		if (f["folds"] > 0.0):
			b = restack(b, {"pieces": 2.0, "times": f["folds"], "tempC": (tw - 10.0), "seconds": 30.0, "pressure": 1.0})
	var w = billetForgingWindow(b)
	var hot = minf(1080.0, (w["max"] - 40.0))
	var last = maxf((w["min"] + 20.0), minf(860.0, (w["max"] - 60.0)))
	b = forgeToShape(b, {"forgedEdgeMm": 1.5, "tempC": hot, "finishTempC": last, "heats": 5.0, "lengthMm": f["lengthMm"], "widthMm": f["widthMm"], "spineMm": (f["spineMm"] + 1.0)})
	if JS.t(JS.at(f, "quench")):
		var edge = getMaterial((f["core"][0] if JS.t(JS.at(f, "core")) else f["body"][0]))
		var rec = recommendHeatTreat(edge["id"], 1.5, f["spineMm"])
		b = normalize(b, {"tempC": rec["normalizeC"], "cycles": 1.0, "refineCycles": 3.0})
		b = roughGrind(b, {"removalMm": 0.5, "behindEdgeMm": 1.2, "symmetry": 1.0, "plungeRadiusMm": 3.0})
		b = austenitize(b, {"tempC": rec["austenitizeC"], "soakS": (rec["soakMin"] * 60.0), "atmosphere": "foil", "clay": f["quench"]["clay"]})
		b = quench(b, {"medium": f["quench"]["medium"], "agitation": 0.6, "straightEntry": 1.0, "interrupted": (f["quench"]["medium"] == "water")})
		b = temper(b, {"tempC": f["quench"]["temperC"], "hours": 2.0, "cycles": 2.0})
	else:
		b = roughGrind(b, {"removalMm": 0.5, "behindEdgeMm": 1.2, "symmetry": 1.0, "plungeRadiusMm": 3.0})
	b = finalGrind(b, {"behindEdgeMm": f["behindEdgeMm"], "edgeAngle": f["edgeAngle"], "coolant": "wet", "aggression": 0.3})
	b = applyFinish(b, f["finish"])
	b = sharpen(b, {"grit": f["grit"], "strop": true, "consistency": 0.95})
	b["geometry"] = JS.obj([b["geometry"], {"lengthMm": f["lengthMm"], "widthMm": f["widthMm"], "spineMm": f["spineMm"]}])
	return b
