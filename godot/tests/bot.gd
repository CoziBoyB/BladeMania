class_name Bot
extends Node
## Plays the forging steps with real touch events, so the steps can be checked without a person.
## Used by tests/run_acts.tscn and tests/run_app.tscn.

var took := 0.0 # how long the last step lasted, in game seconds

func touch(p: Vector2, on: bool, i := 0) -> void:
	var e := InputEventScreenTouch.new()
	e.index = i; e.position = _s(p); e.pressed = on
	Input.parse_input_event(e)
func move(a: Vector2, b: Vector2, i := 0) -> void:
	var e := InputEventScreenDrag.new()
	e.index = i; e.position = _s(b); e.relative = _s(b) - _s(a)
	Input.parse_input_event(e)
## Canvas position to window position.
func _s(p: Vector2) -> Vector2: return get_viewport().get_screen_transform() * p
func frames(n: int) -> void:
	for i in n: await get_tree().process_frame
func secs(s: float) -> void: await get_tree().create_timer(s).timeout
func tap(p: Vector2) -> void:
	touch(p, true)
	await frames(2)
	touch(p, false)
	await frames(1)
## lift: let go at the end. go_on: the finger is already down from the last swipe.
func swipe(a: Vector2, b: Vector2, steps := 10, lift := true, go_on := false) -> void:
	if not go_on: touch(a, true)
	await frames(1)
	var last := a
	for i in steps:
		var p := a.lerp(b, (i + 1.0) / steps)
		move(last, p)
		last = p
		await frames(1)
	if lift: touch(b, false)
	await frames(1)

func on3(a: Act, w: Vector3) -> Vector2: return a.st.cam.unproject_position(w)

## Heat by holding the real button until the work reaches T.
func heat(a: ActHot, T: float) -> void:
	var c := a.heat_b.get_global_rect().get_center()
	touch(c, true)
	var n := 0
	while a.T < T and n < 2400: await frames(1); n += 1
	if n >= 2400: push_error("bot: never got hot")
	touch(c, false)
	while a.in_fire > 0.0: await frames(1)
	await frames(20)

func press(b: Button) -> void: await tap(b.get_global_rect().get_center())

func play(a: Act, shot: Callable) -> void:
	await frames(30)
	var sz := a.root.size
	match a.id:
		"prep":
			for s in 2:
				for j in 7:
					var y := lerpf(-0.30, 0.30, j / 6.0)
					await swipe(on3(a, Vector3(-1.0, 0.34, y)), on3(a, Vector3(1.0, 0.34, y)), 12)
				if s == 0:
					await shot.call("prep")
					a.flip()
					await secs(0.7)
			if a.weld: a._protect("flux")
			await secs(0.9)
			await shot.call("prep2")
		"forge-weld":
			await shot.call("weld_cold")
			while a.setk < 1.0:
				if a.T < a.lo + 15:
					heat(a, (a.lo + a.hi) * 0.5 + 25)
					await secs(0.9)
					await shot.call("weld_fire")
					while a.heating or a.in_fire > 0: await frames(1)
					await frames(20)
				await tap(on3(a, a.holder.position + Vector3(randf_range(-0.6, 0.6), 0.1, 0)))
				await secs(0.07)
				await shot.call("weld")
				await secs(0.14)
		"restack":
			a.want = 2
			a._done()
			while a.phase != "all":
				match a.phase:
					"cut":
						await swipe(on3(a, a.holder.position + Vector3(-0.5, 0.1, 0)), on3(a, a.holder.position + Vector3(0.0, 0.1, 0)), 8)
						await secs(0.7)
					"fold":
						var p := on3(a, a.holder.position + Vector3(0.9, 0.1, 0))
						await swipe(p, p + Vector2(-sz.x * 0.38, 6), 14, false)
						await shot.call("fold")
						await swipe(p + Vector2(-sz.x * 0.38, 6), p + Vector2(-sz.x * 0.70, 4), 8, true, true)
						await secs(0.2)
					"weld":
						if a.T < a.lo + 10: await heat(a, a.lo + 45)
						await tap(on3(a, a.holder.position + Vector3(-0.4, 0.3, 0)))
						await secs(0.5)
						await shot.call("fold_weld")
				await frames(2)
		"pattern":
			if a.T < a.lo + 40: await heat(a, a.hi - 10)
			if a.twisty():
				var c := on3(a, a.holder.position)
				var p := c + Vector2(90, 0)
				touch(p, true)
				await frames(1)
				var th := 0.0
				while a.turns < a.need:
					th += 0.3
					var q := c + Vector2.from_angle(th) * 90
					move(p, q)
					p = q
					await frames(1)
					if a.T < a.lo: break
				await shot.call("twist")
				touch(p, false)
			else:
				for m in a.marks:
					if a.T < a.lo + 20: await heat(a, a.hi - 10)
					var p := on3(a, a.holder.position + Vector3(m.x, 0.12, -m.y))
					touch(p, true)
					await secs(0.5)
					if a.marks.find(m) == 3: await shot.call("press")
					touch(p, false)
					await frames(3)
				await shot.call("pattern")
		"normalize", "wootz":
			for i in a.want:
				await heat(a, (a.lo + a.hi) * 0.5 - 6 if i == 0 or a.id == "wootz" else (a.lo2 + a.hi2) * 0.5)
				if i == 0: await shot.call("normalise")
				while a.armed: await frames(1)
		"anneal":
			await heat(a, 755)
			a._bury()
		"shape":
			await shot.call("shape0")
			var n := 0
			while a.done_k() < 0.95 and n < 90:
				if a.T < a.lo + 30:
					await heat(a, minf(a.hi - 25, a.lo + 260))
				# strike where the least worked part is
				var lo_i := 0
				for i in a.N: if a.m[i] < a.m[lo_i]: lo_i = i
				if absf(a.u_goal - lo_i / 16.0) * a.blade.length > 0.5: a.u_goal = clampf(lo_i / 16.0, 0.02, 0.98)
				await secs(0.22)
				await tap(on3(a, Vector3(0.12, 0.15, (a.u - lo_i / 16.0) * a.blade.length)))
				n += 1
				await secs(0.12)
				if n == 12: await shot.call("shape1")
			await secs(0.4)
			await shot.call("shape2")
		"rough-grind", "final-grind":
			for s in 2:
				for i in 6:
					var y: float = a.line_y() + randf_range(-6, 6)
					await swipe(Vector2(sz.x * 0.1, y), Vector2(sz.x * 0.55, y), 9, false)
					if i == 3: await shot.call(a.id + str(s))
					await swipe(Vector2(sz.x * 0.55, y), Vector2(sz.x * 0.93, y), 8, true, true)
					if a.final and a.edge_t > 130: a._dunk()
				if s == 0:
					a._flip()
					await secs(0.5)
		"austenitize", "temper":
			a.dial = (a.lo + a.hi) * 0.5
			for c in (1 if a.hard else 2):
				var n := 0
				while a.soak < a.goal * 0.98 and n < 6000: await frames(1); n += 1
				if not a.hard and c == 0: a._again()
			await shot.call(a.id)
		"quench":
			var p := Vector2(sz.x * 0.5, sz.y * 0.28)
			var b := p + Vector2(2, sz.y * 0.43)
			await swipe(p, p + (b - p) * 0.35, 6, false)
			await shot.call("quench0")
			await swipe(p + (b - p) * 0.35, b, 7, false, true)
			var i := 0
			while not a.stopped:
				var q := b + Vector2(sin(i * 0.5) * 34, 0)
				move(b, q)
				i += 1
				await frames(2)
				if i == 14: await shot.call("quench1")
			touch(b, false)
		"cryo":
			a.holding = true
			for i in 400:
				if a.k >= 1.0: break
				await frames(1)
			await frames(2)
			await shot.call("cryo")
			a.holding = false
		"finish":
			a.holding = true
			while a.depth < 0.66:
				await frames(1)
				if a.depth > 0.3 and a.depth < 0.31: await shot.call("etch")
			a.holding = false
			await secs(0.7)
			await shot.call("etched")
		"sharpen":
			for i in 36:
				var y: float = a.line_y() + randf_range(-6, 6)
				var l := Vector2(sz.x * 0.1, y)
				var r := Vector2(sz.x * 0.92, y)
				await swipe(l if i % 2 == 0 else r, r if i % 2 == 0 else l, 7, false)
				if i == 11 or i == 33: await shot.call("sharpen%d" % i)
				touch(r if i % 2 == 0 else l, false)
				await frames(1)
	await frames(6)
	took = a.t
	if a.done_b.disabled: push_error("bot: %s never became finishable" % a.id)
	else: a._done()
