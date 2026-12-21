extends SceneTree
# Contact sheet of blades: godot --path godot -s tests/shot_blades.gd -- out.png <list|famous> [view]
func _init() -> void: _go.call_deferred()
func _go() -> void:
	var a := OS.get_cmdline_user_args()
	var ids: Array = Array(a[1].split(","))
	if a[1] == "famous": ids = Eng.FAMOUS_BLADES.map(func(f): return "*" + f.id)
	var vw: String = a[2] if a.size() > 2 else "whole"
	var cols := 1 if ids.size() < 8 else 2
	var cw := 1200 / cols
	var ch := 200 if vw == "whole" else 420
	if vw != "whole": cols = 3; cw = 480
	var rows := ceili(float(ids.size()) / cols)
	var sheet := Image.create(cols * cw, rows * ch, false, Image.FORMAT_RGB8)
	var vp := SubViewport.new()
	vp.size = Vector2i(cw, ch); vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS; vp.msaa_3d = Viewport.MSAA_4X
	root.add_child(vp)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR; env.background_color = Color(0.09, 0.09, 0.10)
	var sky := Sky.new(); var pm := PanoramaSkyMaterial.new(); pm.panorama = load("res://assets/hdri/studio_small_08.hdr"); sky.sky_material = pm
	env.sky = sky; env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	var we := WorldEnvironment.new(); we.environment = env; vp.add_child(we)
	var l := DirectionalLight3D.new(); l.rotation = Vector3(-0.8, 0.5, 0); l.light_energy = 1.4; vp.add_child(l)
	var cam := Camera3D.new(); vp.add_child(cam); cam.fov = 24
	for i in ids.size():
		var n := BladeNode.new(); vp.add_child(n)
		var id: String = ids[i]
		var v := {}
		if id.begins_with("*"):
			var f: Dictionary = Eng.getFamous(id.substr(1))
			v = {blade = Eng.forgeFamous(f.id), type_id = f.bladeTypeId, handle = f.handle, hilt = f.hilt, hilt_metal = f.hiltMetal, finished = true, formed = true}
		else:
			var p := id.split(":")
			var con := p[2] if p.size() > 2 else "mono"
			v = {blade = Eng.textbookBlade(["1084", "15n20"] if con == "pattern-welded" else ["1084"], con, p[0]), type_id = p[0], handle = p[1] if p.size() > 1 else "walnut", finished = true, formed = true, bare = vw == "bare"}
		var t0 := Time.get_ticks_msec()
		n.show_blade(v)
		print(id, " built ", Time.get_ticks_msec() - t0, " ms")
		var bb := AABB(); var first := true
		for m in n.find_children("*", "VisualInstance3D", true, false):
			var q: AABB = m.global_transform * m.get_aabb()
			bb = q if first else bb.merge(q); first = false
		if vw == "hilt" or vw == "heel": bb = AABB(Vector3(-1.5 if vw == "hilt" else -0.7, bb.get_center().y - 0.4, -0.2), Vector3(2.1 if vw == "hilt" else 1.4, 0.8, 0.4))
		var asp := float(cw) / ch
		var need := maxf(bb.size.y, bb.size.x / asp)
		var d := need / 2.0 / tan(deg_to_rad(12)) * 1.08 + bb.size.z
		cam.position = bb.get_center() + Vector3(0.12, 0.22, 1.0).normalized() * d
		cam.look_at(bb.get_center())
		for k in 3: await process_frame
		await RenderingServer.frame_post_draw
		var im := vp.get_texture().get_image(); im.convert(Image.FORMAT_RGB8)
		sheet.blit_rect(im, Rect2i(0, 0, cw, ch), Vector2i((i % cols) * cw, (i / cols) * ch))
		n.free()
	sheet.save_png(a[0]); quit()
