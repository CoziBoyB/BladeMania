class_name Geo
extends RefCounted
## Mesh helpers: grids, sweeps, lathes and a plane slicer. 1 unit = 100 mm.

const MM := 0.01

## Collects triangles for one surface.
class MB extends RefCounted:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedFloat32Array()
	var uv := PackedVector2Array()
	var uv2 := PackedVector2Array()
	var c0 := PackedFloat32Array()
	var c1 := PackedFloat32Array()
	var idx := PackedInt32Array()
	var use_uv2 := false
	var use_c := false

	## A grid of (nu+1)×(nv+1) points already computed row by row. Normals come from neighbours, so patches meet in crisp lines.
	func grid(p: PackedVector3Array, tuv: PackedVector2Array, nu: int, nv: int, flip := false, wrap := false) -> int:
		var base := v.size()
		var w := nv + 1
		for i in nu + 1:
			for j in w:
				var k := i * w + j
				var a := p[mini(i + 1, nu) * w + j] - p[maxi(i - 1, 0) * w + j]
				var b: Vector3
				if wrap:
					b = p[i * w + (j + 1 if j < nv else 1)] - p[i * w + (j - 1 if j > 0 else nv - 1)]
				else:
					b = p[i * w + mini(j + 1, nv)] - p[i * w + maxi(j - 1, 0)]
				if a.length_squared() < 1e-14:
					var i2 := clampi(i, 1, nu - 1) if nu > 1 else i
					a = p[mini(i2 + 1, nu) * w + j] - p[maxi(i2 - 1, 0) * w + j]
				if b.length_squared() < 1e-14:
					# collapsed row (a tip): borrow the row next door
					var i3 := i - 1 if i > 0 else i + 1
					b = p[i3 * w + mini(j + 1, nv)] - p[i3 * w + maxi(j - 1, 0)]
				var nn := a.cross(b)
				nn = nn.normalized() if nn.length_squared() > 1e-20 else Vector3.UP
				if flip: nn = -nn
				var tt := a.normalized()
				v.append(p[k]); n.append(nn); uv.append(tuv[k])
				t.append(tt.x); t.append(tt.y); t.append(tt.z); t.append(1.0 if flip else -1.0)
		for i in nu:
			for j in nv:
				var a := base + i * w + j
				var b := a + w
				if flip: idx.append_array([a, b, a + 1, a + 1, b, b + 1])
				else: idx.append_array([a, a + 1, b, b, a + 1, b + 1])
		return base

	func tri(a: Vector3, b: Vector3, c: Vector3, nn: Vector3) -> void:
		var k := v.size()
		for q in [a, b, c]:
			v.append(q); n.append(nn); uv.append(Vector2(q.x, q.y) if absf(nn.z) > 0.6 else Vector2(q.x, q.z) if absf(nn.y) > 0.6 else Vector2(q.z, q.y))
			t.append_array([1.0, 0.0, 0.0, 1.0])
		idx.append_array([k, k + 1, k + 2])

	## Closes a ring of points with a fan.
	func fan(ring: PackedVector3Array, nn: Vector3, scale_uv := 1.0) -> void:
		var c := Vector3.ZERO
		for q in ring: c += q
		c /= ring.size()
		var base := v.size()
		var tx := nn.cross(Vector3.UP if absf(nn.y) < 0.9 else Vector3.RIGHT).normalized()
		var ty := nn.cross(tx)
		for q in [c] + Array(ring):
			v.append(q); n.append(nn); uv.append(Vector2((q - c).dot(tx), (q - c).dot(ty)) * scale_uv)
			t.append_array([tx.x, tx.y, tx.z, 1.0])
		var m := ring.size()
		for i in m:
			var a := base + 1 + i
			var b := base + 1 + (i + 1) % m
			if (v[b] - v[base]).cross(v[a] - v[base]).dot(nn) > 0.0: idx.append_array([base, a, b])
			else: idx.append_array([base, b, a])

	func commit(mesh: ArrayMesh, mat: Material) -> ArrayMesh:
		if idx.is_empty(): return mesh
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = v
		a[Mesh.ARRAY_NORMAL] = n
		a[Mesh.ARRAY_TANGENT] = t
		a[Mesh.ARRAY_TEX_UV] = uv
		a[Mesh.ARRAY_INDEX] = idx
		var fl := 0
		if use_uv2: a[Mesh.ARRAY_TEX_UV2] = uv2
		if use_c:
			a[Mesh.ARRAY_CUSTOM0] = c0
			a[Mesh.ARRAY_CUSTOM1] = c1
			fl = (Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) | (Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT)
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, fl)
		mesh.surface_set_material(mesh.get_surface_count() - 1, mat)
		return mesh

static func node(mesh: Mesh, mat: Material = null, pos := Vector3.ZERO, rot := Vector3.ZERO) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	if mat: m.material_override = mat
	m.position = pos
	m.rotation = rot
	return m

## Tube around a path function. f(t 0..1, a 0..TAU) -> point. UV in units (u along, v round).
static func tube(f: Callable, nt: int, na: int, mat: Material, cap0 := true, cap1 := true, uvs := Vector2(1, 1)) -> ArrayMesh:
	var mb := MB.new()
	add_tube(mb, f, nt, na, cap0, cap1, uvs)
	return mb.commit(ArrayMesh.new(), mat)

static func add_tube(mb: MB, f: Callable, nt: int, na: int, cap0 := true, cap1 := true, uvs := Vector2(1, 1)) -> void:
	var p := PackedVector3Array()
	var tuv := PackedVector2Array()
	var along := 0.0
	var prev := Vector3.ZERO
	for i in nt + 1:
		var t := float(i) / nt
		var c := Vector3.ZERO
		var row := PackedVector3Array()
		for j in na + 1: row.append(f.call(t, TAU * (j % na) / na))
		for j in na: c += row[j] / na
		if i > 0: along += (c - prev).length()
		prev = c
		var girth := 0.0
		for j in na + 1:
			if j > 0: girth += row[j].distance_to(row[j - 1])
			p.append(row[j]); tuv.append(Vector2(along * uvs.x, girth * uvs.y))
	# Winding: decide from the first ring so callers never think about it.
	var w := na + 1
	var mid := nt / 2
	var cc := Vector3.ZERO
	for j in na: cc += p[mid * w + j] / na
	var e1 := p[mini(mid + 1, nt) * w] - p[maxi(mid - 1, 0) * w]
	var e2 := p[mid * w + 1] - p[mid * w + na - 1]
	var flip := e1.cross(e2).dot(p[mid * w] - cc) < 0.0
	mb.grid(p, tuv, nt, na, flip, true)
	var ax := Vector3.ZERO
	if cap0 or cap1:
		for j in na: ax += (p[nt * w + j] - p[j]) / na
		ax = ax.normalized()
	if cap0: mb.fan(p.slice(0, na), -ax)
	if cap1: mb.fan(p.slice(nt * w, nt * w + na), ax)

## Turned shape about the X axis. prof = [Vector2(x, r), …]
static func lathe_x(prof: Array, na: int, mat: Material, squash := Vector2.ONE, uvs := Vector2(1, 1)) -> ArrayMesh:
	var np := prof.size() - 1
	return tube(func(t: float, a: float) -> Vector3:
		var q: Vector2 = prof[clampi(roundi(t * np), 0, np)]
		return Vector3(q.x, cos(a) * q.y * squash.x, sin(a) * q.y * squash.y), np, na, mat, true, true, uvs)

## Turned shape about the Y axis. prof = [Vector2(r, y), …]
static func lathe_y(prof: Array, na: int, mat: Material, uvs := Vector2(1, 1)) -> ArrayMesh:
	var np := prof.size() - 1
	return tube(func(t: float, a: float) -> Vector3:
		var q: Vector2 = prof[clampi(roundi(t * np), 0, np)]
		return Vector3(cos(a) * q.x, q.y, sin(a) * q.x), np, na, mat, true, true, uvs)

## Flat plate from an outline in the YZ plane, thickness along X, with softened rims and an optional hole.
static func plate_x(outline: PackedVector2Array, hole: PackedVector2Array, x0: float, x1: float, mat: Material, soft := 0.15) -> ArrayMesh:
	var n := outline.size()
	var h := hole
	if h.is_empty():
		for i in n: h.append(outline[i] * 0.02)
	var mb := MB.new()
	var xs := (x1 - x0) * soft
	var prof := [[0.0, x0], [1.0 - soft * 0.5, x0], [1.0, x0 + xs], [1.0, x1 - xs], [1.0 - soft * 0.5, x1], [0.0, x1], [0.0, x0]]
	for k in prof.size() - 1:
		var p := PackedVector3Array()
		var tuv := PackedVector2Array()
		for q in [prof[k], prof[k + 1]]:
			for j in n + 1:
				var o := outline[j % n]
				var i := h[j % n]
				var r := i.lerp(o, q[0])
				p.append(Vector3(q[1], r.x, r.y)); tuv.append(Vector2(r.x, r.y) + Vector2(q[1], 0))
		var a := p[n + 1] - p[0]
		var b := p[1] - p[0]
		var c := (p[0] + p[n + 1]) * 0.5
		var want := Vector3((-1.0 if k < 1 or (k < 2) else 1.0 if k > 2 else 0.0), 0, 0)
		if k == 2: want = Vector3(0, c.y, c.z)
		if k == 5: want = Vector3(0, -c.y, -c.z)
		mb.grid(p, tuv, 1, n, a.cross(b).dot(want) < 0.0, true)
	return mb.commit(ArrayMesh.new(), mat)

static func ellipse(ry: float, rz: float, n := 40, pw := 2.0) -> PackedVector2Array:
	var o := PackedVector2Array()
	for i in n:
		var a := TAU * i / n
		o.append(Vector2(signf(cos(a)) * pow(absf(cos(a)), 2.0 / pw) * ry, signf(sin(a)) * pow(absf(sin(a)), 2.0 / pw) * rz))
	return o

## Rounded box centred on the origin.
static func rbox(size: Vector3, r: float, mat: Material, uvs := 1.0) -> ArrayMesh:
	var mb := MB.new()
	var h := size * 0.5 - Vector3.ONE * r
	const N := 6
	for ax in 3:
		for sg in [-1.0, 1.0]:
			var p := PackedVector3Array()
			var tuv := PackedVector2Array()
			var ua := (ax + 1) % 3
			var va := (ax + 2) % 3
			for i in N + 1:
				for j in N + 1:
					var q := Vector3.ZERO
					var c := Vector3.ZERO
					var fu := [-1.0, -0.72, -0.001, 0.0, 0.001, 0.72, 1.0][i] as float
					var fv := [-1.0, -0.72, -0.001, 0.0, 0.001, 0.72, 1.0][j] as float
					c[ax] = sg * h[ax]; c[ua] = signf(fu) * h[ua]; c[va] = signf(fv) * h[va]
					q[ax] = sg; q[ua] = fu if absf(fu) > 0.01 else 0.0; q[va] = fv if absf(fv) > 0.01 else 0.0
					var pt := c + q.normalized() * r
					p.append(pt); tuv.append(Vector2(pt[ua], pt[va]) * uvs)
			mb.grid(p, tuv, N, N, sg < 0.0)
	return mb.commit(ArrayMesh.new(), mat)

# ---------------------------------------------------------------- slicing

## Cuts a mesh with a plane. Returns [above, below] (either may be null). `cap` closes the cut.
## Hollow things (bamboo) get a ring-shaped cap. pts returns the outline of the cut.
static func slice(mesh: Mesh, plane: Plane, cap: Material, cap_uv := 1.0) -> Array:
	var out := [ArrayMesh.new(), ArrayMesh.new()]
	var seg_a := PackedVector3Array()
	var seg_b := PackedVector3Array()
	for s in mesh.get_surface_count():
		var a := mesh.surface_get_arrays(s)
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var uv := PackedVector2Array() if a[Mesh.ARRAY_TEX_UV] == null else a[Mesh.ARRAY_TEX_UV] as PackedVector2Array
		var col := PackedColorArray() if a[Mesh.ARRAY_COLOR] == null else a[Mesh.ARRAY_COLOR] as PackedColorArray
		var idx := PackedInt32Array() if a[Mesh.ARRAY_INDEX] == null else a[Mesh.ARRAY_INDEX] as PackedInt32Array
		if idx.is_empty():
			for i in v.size(): idx.append(i)
		var has_uv := not uv.is_empty()
		var has_col := not col.is_empty()
		var d := PackedFloat32Array()
		d.resize(v.size())
		for i in v.size():
			var q := plane.distance_to(v[i])
			d[i] = q if absf(q) > 1e-5 else 1e-5
		var S := [_Side.new(has_uv, has_col, v, nn, uv, col), _Side.new(has_uv, has_col, v, nn, uv, col)]
		for f in range(0, idx.size(), 3):
			var i0 := idx[f]
			var i1 := idx[f + 1]
			var i2 := idx[f + 2]
			var p0 := d[i0] > 0.0
			var p1 := d[i1] > 0.0
			var p2 := d[i2] > 0.0
			if p0 == p1 and p1 == p2:
				S[0 if p0 else 1].keep(i0, i1, i2)
				continue
			# rotate so i0 is alone on its side
			if p0 == p1:
				var tmp := i2; i2 = i1; i1 = i0; i0 = tmp
			elif p0 == p2:
				var tmp := i0; i0 = i1; i1 = i2; i2 = tmp
			var lone: _Side = S[0 if d[i0] > 0.0 else 1]
			var pair: _Side = S[1 if d[i0] > 0.0 else 0]
			var t1 := d[i0] / (d[i0] - d[i1])
			var t2 := d[i0] / (d[i0] - d[i2])
			var l1 := lone.mix(i0, i1, t1)
			var l2 := lone.mix(i0, i2, t2)
			lone.ix.append_array([lone.get_i(i0), l1, l2])
			var m1 := pair.mix(i0, i1, t1)
			var m2 := pair.mix(i0, i2, t2)
			pair.ix.append_array([m1, pair.get_i(i1), pair.get_i(i2), m1, pair.get_i(i2), m2])
			seg_a.append(v[i0].lerp(v[i1], t1))
			seg_b.append(v[i0].lerp(v[i2], t2))
		for k in 2:
			S[k].commit(out[k], mesh.surface_get_material(s))
	var loops := _loops(seg_a, seg_b)
	if not loops.is_empty() and cap:
		for k in 2:
			if out[k].get_surface_count() == 0: continue
			var mb := MB.new()
			_cap(mb, loops, -plane.normal if k == 0 else plane.normal, cap_uv)
			mb.commit(out[k], cap)
	return [out[0] if out[0].get_surface_count() > 0 else null, out[1] if out[1].get_surface_count() > 0 else null, loops]

class _Side extends RefCounted:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var uv := PackedVector2Array()
	var col := PackedColorArray()
	var ix := PackedInt32Array()
	var map := {}
	var hu: bool
	var hc: bool
	var sv: PackedVector3Array
	var sn: PackedVector3Array
	var su: PackedVector2Array
	var sc: PackedColorArray
	func _init(a: bool, b: bool, v_: PackedVector3Array, n_: PackedVector3Array, u_: PackedVector2Array, c_: PackedColorArray) -> void:
		hu = a; hc = b; sv = v_; sn = n_; su = u_; sc = c_
	func get_i(i: int) -> int:
		if map.has(i): return map[i]
		var k := v.size()
		map[i] = k
		v.append(sv[i]); n.append(sn[i])
		if hu: uv.append(su[i])
		if hc: col.append(sc[i])
		return k
	func mix(i: int, j: int, t: float) -> int:
		v.append(sv[i].lerp(sv[j], t)); n.append(sn[i].lerp(sn[j], t).normalized())
		if hu: uv.append(su[i].lerp(su[j], t))
		if hc: col.append(sc[i].lerp(sc[j], t))
		return v.size() - 1
	func keep(a: int, b: int, c: int) -> void:
		ix.append(get_i(a)); ix.append(get_i(b)); ix.append(get_i(c))
	func commit(m: ArrayMesh, mat: Material) -> void:
		if ix.is_empty(): return
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = v
		a[Mesh.ARRAY_NORMAL] = n
		if hu: a[Mesh.ARRAY_TEX_UV] = uv
		if hc: a[Mesh.ARRAY_COLOR] = col
		a[Mesh.ARRAY_INDEX] = ix
		m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		m.surface_set_material(m.get_surface_count() - 1, mat)

## Joins cut segments into closed outlines, biggest first.
static func _loops(a: PackedVector3Array, b: PackedVector3Array) -> Array:
	var next := {}
	var q := func(p: Vector3) -> Vector3i: return Vector3i((p * 2000.0).round())
	for i in a.size():
		var ka: Vector3i = q.call(a[i])
		var kb: Vector3i = q.call(b[i])
		if ka == kb: continue
		if not next.has(ka): next[ka] = []
		if not next.has(kb): next[kb] = []
		next[ka].append([kb, b[i]])
		next[kb].append([ka, a[i]])
	var seen := {}
	var out := []
	for k0 in next:
		if seen.has(k0): continue
		var ring := PackedVector3Array()
		var k: Vector3i = k0
		var go := true
		while go:
			seen[k] = true
			go = false
			for e in next[k]:
				if not seen.has(e[0]):
					ring.append(e[1]); k = e[0]; go = true
					break
		if ring.size() >= 5: out.append(ring)
	out.sort_custom(func(x, y): return _girth(x) > _girth(y))
	return out

static func _girth(r: PackedVector3Array) -> float:
	var s := 0.0
	for i in r.size(): s += r[i].distance_to(r[(i + 1) % r.size()])
	return s

static func _cap(mb: MB, loops: Array, nn: Vector3, cap_uv: float) -> void:
	var used := {}
	for i in loops.size():
		if used.has(i): continue
		var A: PackedVector3Array = loops[i]
		var c := Vector3.ZERO
		for p in A: c += p / A.size()
		# A smaller outline round the same middle is a hole.
		var hole := PackedVector3Array()
		for j in range(i + 1, loops.size()):
			if used.has(j): continue
			var c2 := Vector3.ZERO
			for p in loops[j]: c2 += p / loops[j].size()
			var far := 0.0
			var out_r := INF
			for p in loops[j]: far = maxf(far, p.distance_to(c))
			for p in A: out_r = minf(out_r, p.distance_to(c))
			if c2.distance_to(c) < far * 0.4 and _girth(loops[j]) > _girth(A) * 0.45 and far < _girth(A) / 5.0:
				hole = loops[j]; used[j] = true
				break
		if hole.is_empty():
			mb.fan(A, nn, cap_uv)
			continue
		var tx := nn.cross(Vector3.UP if absf(nn.y) < 0.9 else Vector3.RIGHT).normalized()
		var ty := nn.cross(tx)
		const N := 40
		var p := PackedVector3Array()
		var tuv := PackedVector2Array()
		for ring in [A, hole]:
			var by := []
			for k in ring.size():
				var d: Vector3 = ring[k] - c
				by.append([fposmod(atan2(d.dot(ty), d.dot(tx)), TAU), Vector2(d.dot(tx), d.dot(ty)).length()])
			by.sort_custom(func(x, y): return x[0] < y[0])
			for k in N + 1:
				var an := TAU * (k % N) / N
				var hi := 0
				while hi < by.size() and by[hi][0] < an: hi += 1
				var r: float = lerpf(by[hi - 1][1], by[hi % by.size()][1], 0.5)
				var pt := c + (tx * cos(an) + ty * sin(an)) * r
				p.append(pt); tuv.append(Vector2(cos(an), sin(an)) * r * cap_uv)
		var flip := (p[N + 1] - p[0]).cross(p[1] - p[0]).dot(nn) < 0.0
		mb.grid(p, tuv, 1, N, flip, true)

## Bakes every mesh under a node into one mesh in the given space (keeps materials).
static func bake(root: Node3D, into := Transform3D.IDENTITY) -> ArrayMesh:
	var st := {}
	var order := []
	for m in root.find_children("*", "MeshInstance3D", true, false) + ([root] if root is MeshInstance3D else []):
		var tr := Transform3D.IDENTITY
		var x: Node = m
		while x != root and x is Node3D:
			tr = (x as Node3D).transform * tr
			x = x.get_parent()
		for s in m.mesh.get_surface_count():
			var mat: Material = m.material_override if m.material_override else (m.get_surface_override_material(s) if m.get_surface_override_material(s) else m.mesh.surface_get_material(s))
			if not st.has(mat):
				st[mat] = SurfaceTool.new(); order.append(mat)
				st[mat].begin(Mesh.PRIMITIVE_TRIANGLES)
			st[mat].append_from(m.mesh, s, into * tr)
	var out := ArrayMesh.new()
	for mat in order:
		st[mat].commit(out)
		out.surface_set_material(out.get_surface_count() - 1, mat)
	return out

## A bent rod following path(t) -> Vector3 with radius rad(t).
static func wire(path: Callable, rad: Callable, nt: int, na: int, mat: Material, squash := 1.0) -> ArrayMesh:
	return tube(func(t: float, a: float) -> Vector3:
		var p: Vector3 = path.call(t)
		var d: Vector3 = (path.call(minf(1.0, t + 0.01)) - path.call(maxf(0.0, t - 0.01))).normalized()
		var s := d.cross(Vector3(0, 0, 1) if absf(d.z) < 0.9 else Vector3(0, 1, 0)).normalized()
		var u := s.cross(d)
		var r: float = rad.call(t)
		return p + s * cos(a) * r + u * sin(a) * r * squash, nt, na, mat)

static func ball(r: Vector3, mat: Material, pos := Vector3.ZERO, seg := 24) -> MeshInstance3D:
	var s := SphereMesh.new()
	s.radius = 1.0; s.height = 2.0; s.radial_segments = seg; s.rings = seg / 2
	var m := node(s, mat, pos)
	m.scale = r
	return m

static func cyl(r: float, h: float, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO, r2 := -1.0, seg := 32) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.bottom_radius = r; c.top_radius = r if r2 < 0.0 else r2; c.height = h; c.radial_segments = seg; c.rings = 1
	return node(c, mat, pos, rot)
