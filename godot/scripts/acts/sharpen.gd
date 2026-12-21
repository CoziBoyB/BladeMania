class_name ActSharpen
extends ActStroke
## Water stones, coarse to fine, then a leather strop.

const STONES := [400, 1000, 3000, 6000]
const COLS := [Color(0.42, 0.42, 0.44), Color(0.72, 0.38, 0.26), Color(0.52, 0.62, 0.66), Color(0.93, 0.88, 0.74)]
const PER := 8
var blade: BladeNode
var stone: MeshInstance3D
var strop: Node3D
var smat: StandardMaterial3D
var si := 0
var n := 0
var strops := 0
var fin: Array = []
var quals: Array = []
var row: Control
var side := 1.0
var roll := 0.0

func start() -> void:
	st.use_set("bench", Rooms.bench)
	st.light("shop")
	target_deg = roundf(JS.nn(f.blade.geometry.get("edgeAngle"), f.bt().edgeAngle) / 2.0)
	var base := Mats.pbr("walnut", {tri = 0.7, coat = 0.25})
	tools.add_child(Geo.node(Geo.rbox(Vector3(2.7, 0.22, 1.0), 0.05, base), null, Vector3(0, 0.11, 0)))
	smat = Mats.flat(COLS[0], 0.55, 0.0)
	smat.normal_enabled = true
	smat.normal_texture = Mats.tex("granite_n")
	smat.normal_scale = 0.25
	smat.uv1_triplanar = true
	stone = Geo.node(Geo.rbox(Vector3(2.1, 0.28, 0.72), 0.025, smat), null, Vector3(0, 0.36, 0))
	tools.add_child(stone)
	strop = Node3D.new()
	strop.add_child(Geo.node(Geo.rbox(Vector3(2.4, 0.2, 0.62), 0.04, base), null, Vector3(0, 0.32, 0)))
	strop.add_child(Geo.node(Geo.rbox(Vector3(2.3, 0.07, 0.58), 0.03, Mats.pbr("leather", {tri = 1.0, tint = Color(1.5, 1.2, 0.95)})), null, Vector3(0, 0.455, 0)))
	strop.visible = false
	tools.add_child(strop)
	blade = BladeNode.new()
	blade.show_blade({blade = f.blade, type_id = f.type_id, handle = f.handle, bare = not f.fitted, formed = true, bright = Vector2.ONE})
	tools.add_child(blade)
	blade.sp("wet", 0.7)
	st.look(Vector3(0, 0.3, 0.0), 0, -40, 6.4)
	begin_strokes()
	band = 0.038 * tol
	coach("[b]%s[/b] Swipe across the stone%s. %d strokes on each stone, coarse to fine, then strop." % ["Hold %d° a side." % target_deg if D.readouts else "Hold the angle.", " inside the green band" if D.guides else "", PER])
	row = Control.new()
	work.add_child(UI.hb())
	_row()
	_upd()

func _row() -> void:
	var h: Control = work.get_child(0)
	UI.clear(h)
	for i in STONES.size() + 1:
		var is_st := i == STONES.size()
		var ok: bool = strops >= 4 if is_st else fin.has(i)
		h.add_child(UI.grow(UI.chip("Strop" if is_st else str(STONES[i]), si == i, func(): _pick(i), "ok" if ok else "", 14)))

func _pick(i: int) -> void:
	si = i
	n = 0
	stone.visible = i < STONES.size()
	strop.visible = not stone.visible
	if stone.visible: smat.albedo_color = COLS[i]
	Sfx.play("stone_hit" if stone.visible else "leather", 0.6)
	_row()
	_upd()

func _upd() -> void:
	progress((fin.size() + n / float(PER)) / (STONES.size() + 1.0), "%d of %d strokes" % [n, PER if si < STONES.size() else 4])
	if not fin.is_empty(): ready_done()

func stroke(s: Dictionary) -> void:
	Cfg.buzz(6 if s.q > 0.7 else 20)
	side = -side
	if si >= STONES.size():
		strops += 1
		n = strops
		_row()
		_upd()
		return
	quals.append(s.q)
	n += 1
	if D.guides: say("Steady" if s.q > 0.8 else "Wobbled" if s.q > 0.5 else "Off the angle", UI.GOOD if s.q > 0.8 else UI.WARN)
	if n >= PER:
		fin.append(si)
		blade.sp("bevel_grit", clampf(0.25 + 0.2 * fin.size(), 0, 1))
		_pick(si + 1)
	_upd()

func tick(dt: float) -> void:
	roll = lerpf(roll, side, 1.0 - exp(-dt * 10.0))
	var ang := deg_to_rad(target_deg + (err * -14.0 if on else 0.0))
	var L := blade.length
	var top := 0.51 if stone.visible else 0.50
	# flat on the stone, spine lifted by the angle, edge leading; alternate strokes use the other face
	blade.rotation = Vector3(-PI / 2 * roll - ang * roll, 0, 0)
	var y0: float = blade.shape.W * 0.005 if not blade.shape.is_axe else 0.3
	blade.position = Vector3(-u * L, top + 0.03 + y0 * sin(ang) + (0.0 if on else 0.22), 0.0)
	if blade.shape.is_axe: blade.position.x = (0.5 - u) * 1.2
	if on:
		if fmod(t, 0.22) < dt: Sfx.play("stone" if stone.visible else "strop", 0.6, 1.0 + si * 0.12)
		if stone.visible and fmod(t, 0.3) < dt: st.burst("water", Vector3(0, top, 0.1), Vector3.UP, 0.1)

func result() -> String:
	if fin.is_empty(): return ""
	var qq := avg(quals)
	var g: int = STONES[fin.max()]
	v.grit = str(g)
	v.strop = strops >= 4
	v.consistency = r2(clampf(0.3 + 0.7 * qq, 0, 1))
	return "Honed to %d grit, %d%% of strokes on the angle%s." % [g, roundi(qq * 100), ", stropped" if v.strop else ""]
