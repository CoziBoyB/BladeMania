extends Node
## Renders one room set for checking by eye: -- out.png set light tx,ty,tz yaw pitch dist [w,h]
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var st := Stage.new()
	add_child(st)
	var sets := {"showroom": Rooms.showroom, "smithy": Rooms.smithy, "grinder": Rooms.grinder, "kiln": Rooms.kiln, "bench": Rooms.bench, "grounds": Rooms.grounds,
		"tank": Rooms.tank.bind("oil", Color(0.16, 0.10, 0.03), 0.0)}
	var s := st.use_set(a[1], sets[a[1]])
	st.light(a[2], 0.0)
	if a[1] == "kiln":
		s.get_meta("glow").emission_energy_multiplier = 1.2; s.get_meta("coil").emission_energy_multiplier = 4.0; s.get_meta("light").light_energy = 3.0
	var t := a[3].split_floats(",")
	st.look(Vector3(t[0], t[1], t[2]), a[4].to_float(), a[5].to_float(), a[6].to_float(), true)
	for i in 40: await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(a[0])
	get_tree().quit()
