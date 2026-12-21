extends Node
## Autoload "Sfx": one-shot pool, fading loops, and the volume buses.

const DIR := "res://assets/sfx/"
var _lib := {}
var _pool: Array[AudioStreamPlayer] = []
var _next := 0
var _loops := {}
var _last := {}
var played := {} # counts, used by the automatic run-through

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for b in ["SFX", "Ambience", "Music"]:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, b)
		AudioServer.set_bus_send(AudioServer.bus_count - 1, "Master")
	var rv := AudioEffectReverb.new()
	rv.room_size = 0.32; rv.damping = 0.6; rv.wet = 0.12; rv.dry = 1.0
	AudioServer.add_bus_effect(AudioServer.get_bus_index("SFX"), rv)
	var lim := AudioEffectHardLimiter.new()
	AudioServer.add_bus_effect(0, lim)
	for i in 14:
		var p := AudioStreamPlayer.new()
		p.bus = "SFX"
		add_child(p)
		_pool.append(p)
	volumes()
	Cfg.changed.connect(func(k): if k in ["master", "sfx", "ambience", "music", "*"]: volumes())

func volumes() -> void:
	for q in [["Master", "master"], ["SFX", "sfx"], ["Ambience", "ambience"], ["Music", "music"]]:
		var i := AudioServer.get_bus_index(q[0])
		var x: float = Cfg.v[q[1]]
		AudioServer.set_bus_volume_db(i, linear_to_db(maxf(x, 0.0001)))
		AudioServer.set_bus_mute(i, x < 0.01)

## Every file that starts with this name: "anvil" → anvil_1 … anvil_5
func _find(n: String) -> Array:
	if not _lib.has(n):
		var a := []
		if ResourceLoader.exists(DIR + n + ".ogg"): a.append(load(DIR + n + ".ogg"))
		else:
			for i in range(1, 9):
				if ResourceLoader.exists(DIR + n + "_%d.ogg" % i): a.append(load(DIR + n + "_%d.ogg" % i))
		if a.is_empty(): push_error("No sound '%s'" % n)
		_lib[n] = a
	return _lib[n]

func play(n: String, vol := 1.0, pitch := 1.0, spread := 0.06) -> void:
	var a := _find(n)
	if a.is_empty() or vol <= 0.001: return
	var i := randi() % a.size()
	if a.size() > 1 and i == _last.get(n, -1): i = (i + 1) % a.size()
	_last[n] = i
	played[n] = played.get(n, 0) + 1
	var p := _pool[_next]
	_next = (_next + 1) % _pool.size()
	p.stream = a[i]
	p.volume_db = linear_to_db(vol)
	p.pitch_scale = clampf(pitch * randf_range(1.0 - spread, 1.0 + spread), 0.2, 4.0)
	p.play()

## Keeps a loop running at a level; call every frame with the level you want. 0 fades it out.
func loop(n: String, level: float, pitch := 1.0, bus := "SFX") -> void:
	if not _loops.has(n):
		if level <= 0.001: return
		var p := AudioStreamPlayer.new()
		var s: AudioStream = _find(n + "_loop")[0] if not _find(n + "_loop").is_empty() else null
		p.stream = s
		p.bus = bus
		p.volume_db = -60.0
		add_child(p)
		p.play()
		played[n + "_loop"] = played.get(n + "_loop", 0) + 1
		_loops[n] = {p = p, want = level, cur = 0.0}
	_loops[n].want = level
	_loops[n].p.pitch_scale = clampf(pitch, 0.3, 3.0)

func stop_loops(keep: Array = []) -> void:
	for n in _loops:
		if not keep.has(n): _loops[n].want = 0.0

func _process(dt: float) -> void:
	for n in _loops.keys():
		var l: Dictionary = _loops[n]
		l.cur = move_toward(l.cur, l.want, dt * (3.0 if l.want > l.cur else 1.6))
		l.p.volume_db = linear_to_db(maxf(l.cur, 0.0005))
		if l.cur <= 0.001 and l.want <= 0.001:
			l.p.queue_free()
			_loops.erase(n)
