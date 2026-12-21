class_name Stage
extends Node3D
## The 3D stage: backdrop, lights, the camera (free 360° orbit, gallery-style pinch), particles and room sets.
## 1 unit = 100 mm.

signal tapped(pos: Vector2)

const BACKDROPS := {
	"workshop": ["small_workshop", 0.62, 0.75], "cellar": ["castle_zavelstein_cellar", 0.85, 1.0], "hall": ["empty_workshop", 0.55, 0.7],
	"studio": ["studio_small_08", 0.4, 0.8], "bamboo": ["bamboo_tunnel", 0.6, 0.65],
	"dark": ["studio_small_08", 0.0, 0.7], "light": ["studio_small_08", 0.0, 1.0],
}
const BACKDROP_NAMES := [["workshop", "Workshop"], ["cellar", "Castle cellar"], ["hall", "Old hall"], ["studio", "Studio"], ["bamboo", "Bamboo grove"], ["dark", "Plain dark"], ["light", "Plain light"]]

## key: energy, colour, yaw, pitch · rim · fill (ambient) · back (backdrop brightness)
const LIGHTS := {
	"shop": {key = 1.5, kc = Color(1.0, 0.93, 0.83), kd = Vector2(35, -52), rim = 1.2, rc = Color(0.62, 0.80, 1.0), rd = Vector2(200, -28), amb = 0.8, back = 1.0, glow = 0.0},
	"forge": {key = 0.75, kc = Color(0.80, 0.88, 1.0), kd = Vector2(40, -60), rim = 0.9, rc = Color(1.0, 0.55, 0.25), rd = Vector2(180, -18), amb = 0.42, back = 0.42, glow = 1.0},
	"showcase": {key = 2.2, kc = Color(1.0, 0.95, 0.88), kd = Vector2(30, -38), rim = 3.0, rc = Color(0.55, 0.76, 1.0), rd = Vector2(205, -12), amb = 0.62, back = 0.16, glow = 0.0},
	"rim": {key = 0.12, kc = Color.WHITE, kd = Vector2(30, -38), rim = 5.0, rc = Color(1.0, 0.72, 0.42), rd = Vector2(170, 20), amb = 0.28, back = 0.05, glow = 0.0},
	"fire": {key = 0.5, kc = Color(1.0, 0.5, 0.2), kd = Vector2(-50, 8), rim = 2.4, rc = Color(1.0, 0.36, 0.1), rd = Vector2(150, -6), amb = 0.4, back = 0.12, glow = 1.0},
	"rake": {key = 3.4, kc = Color(1.0, 0.98, 0.94), kd = Vector2(84, -10), rim = 0.4, rc = Color(0.7, 0.8, 1.0), rd = Vector2(250, -8), amb = 0.22, back = 0.05, glow = 0.0},
	"moon": {key = 1.4, kc = Color(0.55, 0.70, 1.0), kd = Vector2(-30, -62), rim = 1.8, rc = Color(0.45, 0.62, 1.0), rd = Vector2(160, -20), amb = 0.42, back = 0.10, glow = 0.0},
	"test": {key = 1.9, kc = Color(1.0, 0.95, 0.87), kd = Vector2(38, -46), rim = 1.5, rc = Color(0.7, 0.85, 1.0), rd = Vector2(205, -30), amb = 0.85, back = 0.75, glow = 0.0},
}

var cam: Camera3D
var env: Environment
var sky_mat: ShaderMaterial
var key: DirectionalLight3D
var rim: DirectionalLight3D
var fire: OmniLight3D
var attr: CameraAttributesPractical
var sets := {} # name → Node3D
var set_name_ := ""
var fx: Node3D
var beam: MeshInstance3D

# camera: goal (g) and shown (s) values
var g_t := Vector3.ZERO
var s_t := Vector3.ZERO
var g_yaw := 0.0
var s_yaw := 0.0
var g_pitch := -0.2
var s_pitch := -0.2
var g_d := 8.0
var s_d := 8.0
var g_roll := 0.0
var s_roll := 0.0
var stiff := 9.0
var vel := Vector2.ZERO
var spin := 0.0
var idle := 9.0
var home := {}
var min_d := 0.7
var max_d := 60.0
var free := Rect2(0, 0, 1, 1) # part of the screen the interface leaves clear (fractions)
var s_free := Vector2(0, 0)
var orbit := true
var act_input := Callable() # acts take touches here: (event) -> void
var _touch := {}
var _own := {}
var _moved := 0.0
var _pinch := 0.0
var _mid := Vector2.ZERO
var _tap_t := -9.0
var _tap_p := Vector2.ZERO
var _shake := 0.0
var _flip := 1.0
var _light := "shop"
var _lt: Tween
var _time := 0.0
var _emit := {}
var fire_level := 0.0

func _ready() -> void:
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.radiance_size = Sky.RADIANCE_SIZE_256
	env.sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	sky_mat = ShaderMaterial.new()
	sky_mat.shader = Mats.shader("backdrop")
	env.sky.sky_material = sky_mat
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_white = 6.0
	env.glow_intensity = 0.55
	env.glow_bloom = 0.02
	env.glow_hdr_threshold = 1.15
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.adjustment_enabled = true
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	cam = Camera3D.new()
	cam.near = 0.05
	cam.far = 300.0
	attr = CameraAttributesPractical.new()
	cam.attributes = attr
	add_child(cam)
	key = DirectionalLight3D.new()
	key.directional_shadow_max_distance = 45.0
	key.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	key.shadow_bias = 0.03
	key.shadow_normal_bias = 1.2
	key.light_angular_distance = 0.0
	add_child(key)
	rim = DirectionalLight3D.new()
	add_child(rim)
	fire = OmniLight3D.new()
	fire.omni_range = 26.0
	fire.light_color = Color(1.0, 0.45, 0.14)
	fire.light_energy = 0.0
	fire.position = Vector3(0, 2.0, -9)
	add_child(fire)
	fx = Node3D.new()
	add_child(fx)
	beam = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 1.2; cm.bottom_radius = 5.5; cm.height = 22.0; cm.cap_top = false; cm.cap_bottom = false; cm.radial_segments = 40
	beam.mesh = cm
	var bm := ShaderMaterial.new()
	bm.shader = Mats.shader("beam")
	bm.set_shader_parameter("noise_tex", Mats.tex("noise"))
	beam.material_override = bm
	beam.position = Vector3(3.5, 7, -7)
	beam.rotation = Vector3(0.12, 0, 0.42)
	beam.visible = false
	add_child(beam)
	Cfg.changed.connect(func(_k): apply())
	apply()
	light("shop", 0.0)

## Pushes the player's display settings into the renderer.
func apply() -> void:
	var c: Dictionary = Cfg.v
	var vp := get_viewport()
	vp.scaling_3d_scale = c.scale
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR if c.scale < 0.95 and RenderingServer.get_current_rendering_method() == "forward_plus" else Viewport.SCALING_3D_MODE_BILINEAR
	vp.msaa_3d = {"msaa2": Viewport.MSAA_2X, "msaa4": Viewport.MSAA_4X}.get(c.aa, Viewport.MSAA_DISABLED)
	vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA if c.aa == "fxaa" else Viewport.SCREEN_SPACE_AA_DISABLED
	Engine.max_fps = int(c.fps)
	key.shadow_enabled = c.shadows != "off"
	RenderingServer.directional_soft_shadow_filter_set_quality(RenderingServer.SHADOW_QUALITY_SOFT_LOW if c.shadows == "soft" else RenderingServer.SHADOW_QUALITY_HARD)
	RenderingServer.directional_shadow_atlas_set_size(4096 if c.shadows == "soft" else 2048, true)
	env.glow_enabled = c.glow
	env.adjustment_brightness = c.bright
	env.adjustment_contrast = c.contrast * 1.04
	env.adjustment_saturation = c.saturation
	cam.fov = c.fov
	var b: Array = BACKDROPS.get(c.backdrop, BACKDROPS.workshop)
	sky_mat.set_shader_parameter("pano", load("res://assets/hdri/" + b[0] + ".hdr"))
	sky_mat.set_shader_parameter("blur", c.blur)
	sky_mat.set_shader_parameter("refl", b[2])
	var pl: bool = c.backdrop in ["dark", "light"]
	sky_mat.set_shader_parameter("flat_mix", 1.0 if pl else 0.0)
	sky_mat.set_shader_parameter("flat_top", Color("#3b3a3d") if c.backdrop == "dark" else Color("#e9e6e0"))
	sky_mat.set_shader_parameter("flat_bot", Color("#0b0a0a") if c.backdrop == "dark" else Color("#a7a29a"))
	light(_light, 0.0)

## Fades to one of the light setups.
func light(n: String, t := 0.8) -> void:
	_light = n
	var L: Dictionary = LIGHTS[n]
	if _lt: _lt.kill()
	var b: Array = BACKDROPS.get(Cfg.v.backdrop, BACKDROPS.workshop)
	var bg: float = b[1] * L.back
	var ps := [[key, "light_energy", L.key], [key, "light_color", L.kc], [rim, "light_energy", L.rim], [rim, "light_color", L.rc],
		[env, "ambient_light_energy", L.amb], [env, "background_energy_multiplier", 1.0]]
	key.rotation = Vector3(deg_to_rad(L.kd.y), deg_to_rad(L.kd.x), 0)
	rim.rotation = Vector3(deg_to_rad(L.rd.y), deg_to_rad(L.rd.x), 0)
	fire_level = L.glow
	sky_mat.set_shader_parameter("cap", 4.0 if L.back > 0.6 else maxf(0.06, L.back * 0.9))
	if t <= 0.0:
		for p in ps: p[0].set(p[1], p[2])
		sky_mat.set_shader_parameter("bg", bg)
		return
	_lt = create_tween().set_parallel().set_trans(Tween.TRANS_SINE)
	for p in ps: _lt.tween_property(p[0], p[1], p[2], t)
	var from = sky_mat.get_shader_parameter("bg")
	_lt.tween_method(func(x: float): sky_mat.set_shader_parameter("bg", x), from if from != null else bg, bg, t)

func drama(on: bool) -> void:
	beam.visible = on

# ---------------------------------------------------------------- room sets

## Shows one set and hides the rest. build() makes it the first time.
func use_set(n: String, build := Callable()) -> Node3D:
	for k in sets: sets[k].visible = k == n
	if not sets.has(n) and build.is_valid():
		var s: Node3D = build.call()
		add_child(s)
		sets[n] = s
	set_name_ = n
	return sets.get(n)

# ---------------------------------------------------------------- camera

func tan_h() -> float: return tan(deg_to_rad(cam.fov) * 0.5)
func aspect() -> float:
	var s := get_viewport().get_visible_rect().size
	return s.x / maxf(1.0, s.y)

## Distance at which something of this size fills the clear part of the screen.
func fit(size: Vector2, pad := 1.12) -> float:
	var t := tan_h()
	return maxf(size.y * pad / (2.0 * t * maxf(0.2, free.size.y)), size.x * pad / (2.0 * t * aspect() * free.size.x))

func look(t: Vector3, yaw_deg: float, pitch_deg: float, dist: float, snap := false, roll_deg := 0.0) -> void:
	g_t = t
	# the short way round
	var y := deg_to_rad(yaw_deg)
	g_yaw = s_yaw + wrapf(y - s_yaw, -PI, PI)
	s_pitch = wrapf(s_pitch, -PI, PI)
	g_pitch = deg_to_rad(pitch_deg)
	g_roll = deg_to_rad(roll_deg)
	g_d = dist
	vel = Vector2.ZERO
	home = {t = t, yaw = yaw_deg, pitch = pitch_deg, d = dist, roll = roll_deg}
	if snap:
		s_t = g_t; s_yaw = g_yaw; s_pitch = g_pitch; s_d = g_d; s_roll = g_roll
		s_free = _free_goal()

func go_home(snap := false) -> void:
	if not home.is_empty(): look(home.t, home.yaw, home.pitch, home.d, snap, home.roll)

func zoomed() -> bool: return not home.is_empty() and g_d < home.d * 0.8

## Fly to a point on the subject (a flaw, for example).
func focus(p: Vector3, dist: float) -> void:
	g_t = p
	g_d = dist

func _free_goal() -> Vector2: return Vector2(free.get_center().x * 2.0 - 1.0, 1.0 - free.get_center().y * 2.0)

func shake(a: float) -> void: _shake = minf(1.0, _shake + a * Cfg.v.shake)

func _process(dt: float) -> void:
	_time += dt
	idle += dt
	if _touch.is_empty():
		g_yaw -= vel.x * dt
		g_pitch -= vel.y * dt
		vel *= exp(-dt * 3.2)
		if spin != 0.0 and idle > 1.2: g_yaw += spin * dt * smoothstep(1.2, 3.0, idle)
	var k := 1.0 - exp(-dt * stiff)
	s_t = s_t.lerp(g_t, k)
	s_yaw = lerpf(s_yaw, g_yaw, k)
	s_pitch = lerpf(s_pitch, g_pitch, k)
	s_roll = lerpf(s_roll, g_roll, k)
	s_d = lerpf(s_d, g_d, k)
	s_free = s_free.lerp(_free_goal(), 1.0 - exp(-dt * 7.0))
	_shake = maxf(0.0, _shake - dt * 3.2)
	var b := Basis(Vector3.UP, s_yaw) * Basis(Vector3.RIGHT, s_pitch) * Basis(Vector3.BACK, s_roll)
	var j := _shake * _shake * 0.05 * s_d
	var o := Vector3(sin(_time * 71.0), sin(_time * 89.0 + 1.0), 0) * j
	cam.transform = Transform3D(b, s_t + b.z * s_d + b * o)
	if beam.visible: # always behind the subject, never around the camera
		var q := s_d / 9.0
		beam.transform = Transform3D(Basis(Vector3.UP, s_yaw) * Basis(Vector3.BACK, 0.42) * Basis.from_scale(Vector3.ONE * q), s_t + Basis(Vector3.UP, s_yaw) * Basis(Vector3.RIGHT, s_pitch) * Vector3(3.0, 5.0, -8.5) * q)
	cam.v_offset = -s_free.y * s_d * tan_h()
	cam.h_offset = -s_free.x * s_d * tan_h() * aspect()
	var dof: bool = Cfg.v.dof and orbit and zoomed()
	attr.dof_blur_far_enabled = dof
	if dof:
		attr.dof_blur_far_distance = s_d + 1.2
		attr.dof_blur_far_transition = 5.0
		attr.dof_blur_amount = 0.06
	if fire_level > 0.0 or fire.light_energy > 0.01:
		var f := 0.8 + 0.2 * sin(_time * 11.0) * sin(_time * 7.3) + 0.12 * sin(_time * 23.0)
		fire.light_energy = lerpf(fire.light_energy, fire_level * 2.6 * f, minf(1.0, dt * 8.0))
	for n in _emit.keys():
		var e: Dictionary = _emit[n]
		e.t -= dt
		if e.t <= 0.0: e.p.emitting = false

# ---------------------------------------------------------------- touch

## Presses start on the 3D area only; once a finger is down here it stays ours even if it slides over a panel.
func _input(e: InputEvent) -> void:
	if (e is InputEventScreenDrag or (e is InputEventScreenTouch and not e.pressed)) and _own.has(e.index):
		idle = 0.0
		if e is InputEventScreenTouch: _own.erase(e.index)
		if act_input.is_valid(): act_input.call(e)
		else: _gesture(e)
		get_viewport().set_input_as_handled()

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and orbit and e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
		_zoom_at(e.position, 0.9 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.1)
	if e is InputEventScreenTouch and e.pressed:
		idle = 0.0
		_own[e.index] = true
		if act_input.is_valid(): act_input.call(e)
		elif orbit: _gesture(e)

func release_all() -> void:
	_own.clear()
	_touch.clear()
	vel = Vector2.ZERO

func _gesture(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed:
			_touch[e.index] = e.position
			if _touch.size() == 1:
				_moved = 0.0
				vel = Vector2.ZERO
				stiff = 14.0
				_flip = -1.0 if cos(g_pitch) < 0.0 else 1.0
			elif _touch.size() == 2: _pinch_start()
		else:
			var was := _touch.size()
			_touch.erase(e.index)
			if was == 1 and _moved < 14.0: _tap(e.position)
			if _touch.size() == 2: _pinch_start()
	elif _touch.has(e.index):
		_touch[e.index] = e.position
		_moved += e.relative.length()
		var h := get_viewport().get_visible_rect().size.y
		if _touch.size() == 1:
			var inv := -1.0 if Cfg.v.invert else 1.0
			var d: Vector2 = e.relative / h * 5.2 * clampf(g_d / maxf(0.1, home.get("d", g_d)), 0.25, 1.0) * inv
			g_yaw -= d.x * _flip
			g_pitch -= d.y
			vel = vel.lerp(Vector2(d.x * _flip, d.y) / maxf(0.004, get_process_delta_time()), 0.35).limit_length(9.0)
		elif _touch.size() == 2:
			var p := _touch.values()
			var span: float = maxf(20.0, p[0].distance_to(p[1]))
			var mid: Vector2 = (p[0] + p[1]) * 0.5
			_pan(mid - _mid)
			_zoom_at(mid, _pinch / span)
			_mid = mid
			_pinch = span

func _pinch_start() -> void:
	var p := _touch.values()
	_pinch = maxf(20.0, p[0].distance_to(p[1]))
	_mid = (p[0] + p[1]) * 0.5
	vel = Vector2.ZERO

func _basis() -> Basis: return Basis(Vector3.UP, g_yaw) * Basis(Vector3.RIGHT, g_pitch) * Basis(Vector3.BACK, g_roll)

func _pan(d: Vector2) -> void:
	var u := 2.0 * tan_h() * g_d / get_viewport().get_visible_rect().size.y
	var b := _basis()
	g_t += (-b.x * d.x + b.y * d.y) * u
	s_t += (-b.x * d.x + b.y * d.y) * u
	_clamp_pan()

## Zoom towards the fingers, exactly like a photo: the point under them stays under them.
func _zoom_at(p: Vector2, f: float) -> void:
	var nd := clampf(g_d * f, min_d, maxf(home.get("d", g_d) * 1.6, min_d))
	f = nd / g_d
	var vs := get_viewport().get_visible_rect().size
	var c := Vector2((_free_goal().x * 0.5 + 0.5) * vs.x, (0.5 - _free_goal().y * 0.5) * vs.y)
	var u := 2.0 * tan_h() * g_d / vs.y
	var b := _basis()
	var off := (p - c) * u * (1.0 - f)
	g_t += b.x * off.x - b.y * off.y
	g_d = nd
	stiff = 18.0
	_clamp_pan()

func _clamp_pan() -> void:
	if home.is_empty(): return
	var lim: float = home.d * 0.55
	var o: Vector3 = g_t - home.t
	if o.length() > lim: g_t = home.t + o.normalized() * lim

func _tap(p: Vector2) -> void:
	if _time - _tap_t < 0.32 and p.distance_to(_tap_p) < 50.0:
		_tap_t = -9.0
		stiff = 9.0
		if zoomed():
			g_t = home.t
			g_d = home.d
		else: _zoom_at(p, 0.33); stiff = 9.0
	else:
		_tap_t = _time
		_tap_p = p
		tapped.emit(p)

## Where a touch meets a plane in the world.
func ray_plane(p: Vector2, plane: Plane) -> Variant:
	return plane.intersects_ray(cam.project_ray_origin(p), cam.project_ray_normal(p))

# ---------------------------------------------------------------- particles

const FX := {
	"sparks": {n = 90, life = 0.7, size = Vector2(0.016, 0.20), speed = Vector2(6, 17), spread = 62.0, grav = -22.0, col = Color(1.0, 0.30, 0.05), emit = 5.0, align = true, fade = true},
	"grind": {n = 160, life = 0.5, size = Vector2(0.014, 0.34), speed = Vector2(10, 20), spread = 13.0, grav = -16.0, col = Color(1.0, 0.32, 0.06), emit = 4.0, align = true, fade = true},
	"scale": {n = 26, life = 0.9, size = Vector2(0.04, 0.04), speed = Vector2(2, 7), spread = 70.0, grav = -26.0, col = Color(0.75, 0.16, 0.03), emit = 1.6, align = false, fade = true},
	"embers": {n = 40, life = 3.4, size = Vector2(0.035, 0.035), speed = Vector2(0.6, 2.4), spread = 26.0, grav = 1.6, col = Color(1.0, 0.45, 0.12), emit = 6.0, align = false, fade = true, box = 2.4},
	"steam": {n = 46, life = 1.9, size = Vector2(1.6, 1.6), speed = Vector2(1.5, 5), spread = 24.0, grav = 2.2, col = Color(0.92, 0.94, 0.97, 0.16), soft = true, grow = 2.6, box = 0.7},
	"smoke": {n = 30, life = 2.4, size = Vector2(1.3, 1.3), speed = Vector2(0.8, 2.6), spread = 20.0, grav = 1.6, col = Color(0.30, 0.28, 0.27, 0.20), soft = true, grow = 2.8, box = 0.5},
	"cold": {n = 40, life = 2.6, size = Vector2(1.8, 1.8), speed = Vector2(0.4, 1.4), spread = 85.0, grav = -0.9, col = Color(0.85, 0.94, 1.0, 0.13), soft = true, grow = 2.4, box = 0.9},
	"dust": {n = 60, life = 9.0, size = Vector2(0.02, 0.02), speed = Vector2(0.05, 0.25), spread = 180.0, grav = 0.0, col = Color(1.0, 0.92, 0.78, 0.6), soft = true, grow = 1.0, box = 5.0},
	"chips": {n = 34, life = 1.3, size = Vector2(0.11, 0.05), speed = Vector2(3, 9), spread = 55.0, grav = -24.0, col = Color(0.80, 0.62, 0.40), lit = true, tumble = true},
	"stone": {n = 40, life = 1.1, size = Vector2(0.09, 0.09), speed = Vector2(3, 9), spread = 65.0, grav = -26.0, col = Color(0.55, 0.54, 0.52), lit = true, tumble = true},
	"water": {n = 110, life = 1.0, round = true, size = Vector2(0.07, 0.16), speed = Vector2(3, 10), spread = 60.0, grav = -26.0, col = Color(0.72, 0.86, 0.95, 0.75), lit = true, align = true},
	"juice": {n = 50, life = 0.9, round = true, size = Vector2(0.05, 0.10), speed = Vector2(1.5, 5), spread = 65.0, grav = -24.0, col = Color(0.75, 0.10, 0.04, 0.9), lit = true, align = true},
	"blood": {n = 150, life = 1.1, round = true, size = Vector2(0.055, 0.12), speed = Vector2(2, 9), spread = 30.0, grav = -26.0, col = Color(0.42, 0.006, 0.012, 0.95), lit = true, align = true},
	"gel": {n = 22, life = 1.0, size = Vector2(0.12, 0.12), speed = Vector2(2, 6), spread = 60.0, grav = -24.0, col = Color(0.90, 0.72, 0.45, 0.55), lit = true, tumble = true},
	"bone": {n = 18, life = 1.0, size = Vector2(0.08, 0.05), speed = Vector2(3, 8), spread = 60.0, grav = -25.0, col = Color(0.93, 0.89, 0.78), lit = true, tumble = true},
	"fluff": {n = 26, life = 2.2, size = Vector2(0.10, 0.10), speed = Vector2(0.8, 3.0), spread = 80.0, grav = -3.0, col = Color(0.90, 0.86, 0.76, 0.9), lit = true, tumble = true},
}

func _soft_dot(hard := 0.0) -> Texture2D:
	var g := GradientTexture2D.new()
	g.fill = GradientTexture2D.FILL_RADIAL
	g.fill_from = Vector2(0.5, 0.5)
	g.fill_to = Vector2(1.0, 0.5)
	g.width = 64; g.height = 64
	var gr := Gradient.new()
	gr.set_color(0, Color.WHITE)
	gr.set_color(1, Color(1, 1, 1, 0))
	if hard > 0.0: gr.add_point(hard, Color.WHITE)
	g.gradient = gr
	return g

func _make_fx(kind: String, one_shot: bool) -> GPUParticles3D:
	var d: Dictionary = FX[kind]
	var p := GPUParticles3D.new()
	p.amount = maxi(4, int(d.n * Cfg.v.particles))
	p.lifetime = d.life
	p.one_shot = one_shot
	p.explosiveness = 0.96 if one_shot else 0.0
	p.emitting = false
	p.fixed_fps = 60
	p.visibility_aabb = AABB(Vector3.ONE * -14, Vector3.ONE * 28)
	var m := ParticleProcessMaterial.new()
	m.direction = Vector3.UP
	m.spread = d.spread
	m.initial_velocity_min = d.speed.x
	m.initial_velocity_max = d.speed.y
	m.gravity = Vector3(0, d.grav, 0)
	m.scale_min = 0.5
	m.scale_max = 1.25
	m.lifetime_randomness = 0.5
	if d.has("box"):
		m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
		m.emission_box_extents = Vector3(d.box, d.box * 0.2, d.box)
	if d.get("align", false): m.particle_flag_align_y = true
	if d.get("tumble", false):
		m.angle_min = 0; m.angle_max = 360
		m.angular_velocity_min = -500; m.angular_velocity_max = 500
	if d.has("grow"):
		var c := CurveTexture.new()
		var cu := Curve.new()
		cu.max_value = 4.0
		cu.add_point(Vector2(0, 0.35)); cu.add_point(Vector2(1, d.grow))
		c.curve = cu
		m.scale_curve = c
		m.damping_min = 1.0; m.damping_max = 2.0
	var gt := GradientTexture1D.new()
	var gr := Gradient.new()
	gr.set_color(0, Color(1, 1, 1, 0.0 if d.has("grow") and d.grow > 1.5 else 1.0))
	gr.set_color(1, Color(1, 0.35 if d.has("emit") else 1.0, 0.1 if d.has("emit") else 1.0, 0.0))
	if d.has("soft"): gr.add_point(0.18, Color(1, 1, 1, 1))
	else: gr.add_point(0.75, Color(1, 1, 1, 1))
	gt.gradient = gr
	m.color_ramp = gt
	p.process_material = m
	var q := QuadMesh.new()
	q.size = d.size
	var sm := StandardMaterial3D.new()
	sm.vertex_color_use_as_albedo = true
	sm.albedo_color = d.col
	sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm.cull_mode = BaseMaterial3D.CULL_DISABLED
	if d.has("emit"):
		sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		sm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		sm.albedo_color = Color(d.col.r * d.emit, d.col.g * d.emit, d.col.b * d.emit)
	elif not d.has("lit"): sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	else: sm.roughness = 0.35
	if not d.get("align", false):
		sm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		sm.billboard_keep_scale = true
	if d.has("soft") or d.has("emit"): sm.albedo_texture = _dot
	if d.has("round"): sm.albedo_texture = _drop
	q.material = sm
	p.draw_pass_1 = q
	return p

var _dot: Texture2D = _soft_dot()
var _drop: Texture2D = _soft_dot(0.72)
var _bursts := {}

## A one-off spray. dir is where it flies, amt scales how much.
func burst(kind: String, pos: Vector3, dir := Vector3.UP, amt := 1.0, col = null) -> void:
	if not _bursts.has(kind): _bursts[kind] = []
	var p: GPUParticles3D = null
	for q in _bursts[kind]:
		if not q.emitting: p = q; break
	if p == null:
		if _bursts[kind].size() >= 4: p = _bursts[kind][0]; _bursts[kind].push_back(_bursts[kind].pop_front())
		else:
			p = _make_fx(kind, true)
			fx.add_child(p)
			_bursts[kind].append(p)
	p.amount_ratio = clampf(amt, 0.08, 1.0)
	if col != null: p.draw_pass_1.material.albedo_color = col
	p.global_transform = Transform3D(_up_to(dir), pos)
	p.restart()
	p.emitting = true

## A steady stream: call every frame while it should run.
func stream(kind: String, pos: Vector3, dir := Vector3.UP, amt := 1.0, col = null) -> void:
	if amt <= 0.01: return
	if not _emit.has(kind):
		var p := _make_fx(kind, false)
		fx.add_child(p)
		_emit[kind] = {p = p, t = 0.0}
	var e: Dictionary = _emit[kind]
	e.t = 0.12
	e.p.amount_ratio = clampf(amt, 0.05, 1.0)
	if col != null: e.p.draw_pass_1.material.albedo_color = col
	e.p.global_transform = Transform3D(_up_to(dir), pos)
	e.p.emitting = true

func _up_to(d: Vector3) -> Basis:
	var y := d.normalized()
	var x := y.cross(Vector3.FORWARD if absf(y.z) < 0.9 else Vector3.RIGHT).normalized()
	return Basis(x, y, x.cross(y))
