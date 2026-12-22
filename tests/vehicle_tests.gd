extends RefCounted
## AFTERLIGHT — Automated tests for Milestone 2 (first drivable vehicle).
##
## Called by tests/test_runner.gd after the Phase 1 tests, using the same
## running main scene. Drives the real car with simulated key presses.
##
## Long-distance tests (top speed, braking) need more road than the city has,
## so a temporary flat "test track" is added far away from the city (z > 500 m).

const DRIVE_ACTIONS := ["accelerate", "brake_reverse", "steer_left", "steer_right", "handbrake", "look_behind"]
const TRACK_START := Vector3(0.0, 0.3, 600.0)

var t  # the test runner (gives us check(), wait_physics(), ...)
var main: Node
var player: PlayerController
var car: VehicleController


func _init(runner) -> void:
	t = runner
	main = runner._main
	player = runner._player


func run() -> void:
	print("  --- Vehicle tests (M2) ---")
	car = t.get_first_node_in_group("vehicles") as VehicleController
	t.check(car != null, "a vehicle exists in group 'vehicles'")
	if car == null:
		return
	_build_test_track()
	await _test_parked_car()
	await _test_parked_car_ignores_input()
	await _test_interaction_prompt()
	await _test_enter_vehicle()
	await _test_acceleration_and_top_speed()
	await _test_braking()
	await _test_brake_overrides_throttle()
	await _test_steering_direction()
	await _test_no_rollover_in_fast_turn()
	await _test_handbrake_slide()
	await _test_reverse()
	await _test_cannot_exit_at_speed()
	await _test_vehicle_cameras()
	await _test_camera_collision_under_overhang()
	await _test_climbs_15_degree_ramp()
	await _test_30_degree_ramp_no_flip()
	await _test_reset_upright()
	await _test_exit_vehicle()
	await _test_exit_when_driver_side_blocked()
	release()


# -------------------------------------------------------------------------
# Tests
# -------------------------------------------------------------------------

func _test_parked_car() -> void:
	await t.wait_physics(60)
	t.check(car.data != null and car.data.display_name == "Civic Line", "car loads its VehicleData (Aster Civic Line)")
	var contacts := 0
	for w in car._wheels:
		if w.is_in_contact():
			contacts += 1
	t.check(contacts == 4, "parked car rests on all 4 wheels", "contacts=%d" % contacts)
	t.check(car.get_speed_kmh() < 0.5, "parked car stays still", "%.2f km/h" % car.get_speed_kmh())
	t.check(car.global_position.y > -0.1 and car.global_position.y < 0.1,
			"car rides at the right height (body clear of the road)", "origin y=%.3f" % car.global_position.y)


func _test_parked_car_ignores_input() -> void:
	var start := car.global_position
	Input.action_press("accelerate")
	await t.wait_physics(60)
	release()
	t.check(car.global_position.distance_to(start) < 0.1, "an empty car does not drive by itself when W is pressed")


func _test_interaction_prompt() -> void:
	await t.place_player(car.get_node("ExitDriverSide").global_position + Vector3.UP * 0.05)
	t.check(player.interactor.current == car.enter_area, "standing at the driver door targets the car")
	var prompt := main.get_node("HUD/Root/PromptLabel") as Label
	t.check(prompt.visible and prompt.text.contains("Enter Aster Civic Line"),
			"HUD shows '[E] Enter Aster Civic Line'", "text='%s' visible=%s" % [prompt.text, prompt.visible])
	await t.place_player(car.global_position + Vector3(15, 0.05, 0))
	t.check(player.interactor.current == null and not prompt.visible, "walking away removes the prompt")


func _test_enter_vehicle() -> void:
	await t.place_player(car.get_node("ExitDriverSide").global_position + Vector3.UP * 0.05)
	await t.press_action_event("interact")
	await t.wait_physics(10)
	t.check(player.current_vehicle == car and car.driver == player, "pressing E enters the car")
	t.check(car.is_occupied(), "the same E press does not immediately exit again")
	t.check(not player.input_enabled and not player.body_pivot.visible, "player is hidden and on-foot controls are off")
	t.check(player.collision_shape.disabled, "player collision is off while driving")
	t.check(car.vehicle_camera.camera.current, "vehicle camera becomes the active camera")
	t.check((main.get_node("VehicleHUD/Root") as Control).visible, "speedometer HUD appears")
	t.check(not (main.get_node("HUD/Root/StaminaBar") as Control).visible, "stamina bar hides while driving")
	t.check(car.gear == VehicleController.Gear.DRIVE, "car starts in Drive")


func _test_acceleration_and_top_speed() -> void:
	await place_car(TRACK_START)
	var start := car.global_position
	Input.action_press("accelerate")
	var t100 := -1.0
	for i in 60 * 30:
		await t.physics_frame
		if t100 < 0.0 and car.get_speed_kmh() >= 100.0:
			t100 = i / 60.0
	var speed_30s := car.get_speed_kmh()
	var lateral := absf(car.global_position.x - start.x)
	release()
	t.check(t100 > 7.0 and t100 < 12.0, "0-100 km/h in 7-12 s (compact car)", "%.1f s" % t100)
	t.check(speed_30s > 145.0 and speed_30s < 185.0, "about 150-180 km/h after 30 s", "%.0f km/h" % speed_30s)
	t.check(lateral < 1.0, "drives straight with no steering input", "drifted %.2f m" % lateral)
	t.check(player.global_position.distance_to(car.global_position) < 2.0, "the hidden player rides along with the car")
	t.check(car.get_gear_label() == "D5", "HUD gear shows D5 near top speed", car.get_gear_label())


func _test_braking() -> void:
	await reach_speed(100.0)
	Input.action_release("accelerate")
	var p0 := car.global_position
	var heading0 := flat_forward()
	Input.action_press("brake_reverse")
	var frames := 0
	while car.get_forward_speed() > 0.3 and frames < 600:
		await t.physics_frame
		frames += 1
	release()
	var dist := car.global_position.distance_to(p0)
	t.check(dist > 30.0 and dist < 45.0, "brakes from 100 km/h to 0 in 30-45 m", "%.1f m" % dist)
	t.check(absf(rad_to_deg(heading0.signed_angle_to(flat_forward(), Vector3.UP))) < 3.0, "car stays straight while braking hard")


func _test_steering_direction() -> void:
	for dir in [["steer_left", 1.0, "left"], ["steer_right", -1.0, "right"]]:
		await reach_speed(40.0)
		Input.action_release("accelerate")
		var f0 := flat_forward()
		Input.action_press(dir[0])
		await t.wait_physics(120)
		release()
		var turned := rad_to_deg(f0.signed_angle_to(flat_forward(), Vector3.UP))
		# A left turn rotates the heading counter-clockwise seen from above (positive).
		t.check(turned * dir[1] > 30.0, "%s steers the car to the %s" % ["A" if dir[1] > 0 else "D", dir[2]],
				"turned %.1f°" % turned)


func _test_no_rollover_in_fast_turn() -> void:
	await reach_speed(100.0)
	Input.action_press("steer_left")
	var min_up := 1.0
	for i in 150:
		await t.physics_frame
		min_up = minf(min_up, car.global_basis.y.y)
	release()
	t.check(min_up > 0.8, "full-lock turn at 100 km/h does not roll the car", "min up.y=%.2f" % min_up)


func _test_handbrake_slide() -> void:
	await reach_speed(60.0)
	release()
	Input.action_press("handbrake")
	Input.action_press("steer_left")
	await t.wait_physics(60)
	var v := car.linear_velocity
	v.y = 0.0
	var slip := absf(rad_to_deg(flat_forward().signed_angle_to(v, Vector3.UP)))
	var up := car.global_basis.y.y
	release()
	t.check(slip > 15.0, "handbrake + steer makes the rear slide out", "slip %.1f°" % slip)
	t.check(up > 0.8, "car stays upright during a handbrake turn")


func _test_reverse() -> void:
	await place_car(TRACK_START)
	Input.action_press("brake_reverse")
	await t.wait_physics(60 * 6)
	var v := car.get_forward_speed()
	var label := car.get_gear_label()
	release()
	t.check(label == "R" and v < -2.0, "holding S from standstill reverses", "gear %s, %.1f m/s" % [label, v])
	t.check(absf(v) * 3.6 <= car.data.reverse_top_speed_kmh + 2.0, "reverse speed is limited",
			"%.0f km/h" % (absf(v) * 3.6))
	Input.action_press("accelerate")
	await t.wait_physics(90)
	release()
	t.check(car.gear == VehicleController.Gear.DRIVE and car.get_forward_speed() > 0.0,
			"pressing W switches back to Drive")


func _test_brake_overrides_throttle() -> void:
	await reach_speed(80.0)
	# Keep W held AND press S: the brake must win.
	Input.action_press("brake_reverse")
	await t.wait_physics(120)
	var kmh := car.get_speed_kmh()
	release()
	t.check(kmh < 20.0, "pressing brake while still holding W slows the car down", "%.0f km/h after 2 s" % kmh)


func _test_cannot_exit_at_speed() -> void:
	await reach_speed(60.0)
	Input.action_press("accelerate")  # keep the speed up
	await t.press_action_event("interact")
	await t.wait_physics(5)
	release()
	t.check(car.is_occupied(), "cannot get out at 60 km/h")


func _test_vehicle_cameras() -> void:
	await place_car(TRACK_START)
	await t.wait_frames(30)
	var cam := car.vehicle_camera.camera
	var to_cam := cam.global_position - car.global_position
	t.check(to_cam.dot(car.global_basis.z) < -3.0 and to_cam.y > 1.0, "chase camera sits behind and above the car")
	await t.press_action_event("toggle_camera")
	await t.wait_frames(40)
	var hood := car.global_transform * car.data.hood_camera_offset
	t.check(cam.global_position.distance_to(hood) < 0.3, "V switches to the bonnet camera",
			"%.2f m from hood point" % cam.global_position.distance_to(hood))
	t.check((-cam.global_basis.z).dot(car.global_basis.z) > 0.95, "bonnet camera looks forward")
	await t.press_action_event("toggle_camera")
	await t.wait_frames(40)
	t.check(not car.vehicle_camera.hood_view and car.vehicle_camera.blend == 0.0, "V again returns to the chase camera")
	Input.action_press("look_behind")
	await t.wait_frames(3)
	var looking := -cam.global_basis.z
	Input.action_release("look_behind")
	t.check(looking.dot(car.global_basis.z) < -0.8, "holding C looks behind the car")


func _test_camera_collision_under_overhang() -> void:
	# Overhang roof: Test Yard local (36, 2.4..2.9, 14), 8 x 10 m.
	var yard := main.get_node("TestDistrict/Generated/TestYard") as Node3D
	await place_car(yard.to_global(Vector3(36.0, 0.3, 14.0)), PI)
	car.vehicle_camera._orbit_pitch = deg_to_rad(-30.0)  # swing the camera up toward the roof
	car.vehicle_camera._since_mouse = 0.0
	await t.wait_physics(5)
	await t.wait_frames(5)
	var y := car.vehicle_camera.camera.global_position.y
	t.check(y < 2.4, "chase camera stays under the overhang roof (no clipping)", "camera y=%.2f" % y)
	car.vehicle_camera._orbit_pitch = 0.0


func _test_climbs_15_degree_ramp() -> void:
	# The 15° ramp starts at Test Yard local (4, 22) and rises toward -Z to 2.59 m.
	var yard := main.get_node("TestDistrict/Generated/TestYard") as Node3D
	await place_car(yard.to_global(Vector3(4.0, 0.3, 34.0)), PI)  # facing world -Z
	Input.action_press("accelerate")
	var max_y := 0.0
	var upright_at_top := false
	for i in 60 * 6:
		await t.physics_frame
		max_y = maxf(max_y, car.global_position.y)
		if car.global_position.y > 2.2:
			upright_at_top = car.global_basis.y.y > 0.85
			break
	release()
	Input.action_press("brake_reverse")
	await t.wait_physics(30)
	release()
	t.check(max_y > 2.2 and upright_at_top, "car drives up the 15° ramp to the 2.6 m platform",
			"max height %.2f m" % max_y)


func _test_30_degree_ramp_no_flip() -> void:
	# The 30° ramp starts at Test Yard local (10, 22) and rises toward -Z to 4 m.
	# 30° is steeper than a road car's approach angle (the front bumper hangs
	# 0.86 m past the wheels), so the Civic Line is NOT expected to climb it;
	# what matters is that hitting it at about 40 km/h doesn't flip the car.
	var yard := main.get_node("TestDistrict/Generated/TestYard") as Node3D
	await place_car(yard.to_global(Vector3(10.0, 0.3, 40.0)), PI)  # 18 m run-up
	Input.action_press("accelerate")
	var min_up := 1.0
	var max_y := 0.0
	var top_speed := 0.0
	for i in 60 * 5:
		await t.physics_frame
		if car.get_speed_kmh() > 40.0:
			Input.action_release("accelerate")  # hold about 40 km/h
		else:
			Input.action_press("accelerate")
		top_speed = maxf(top_speed, car.get_speed_kmh())
		min_up = minf(min_up, car.global_basis.y.y)
		max_y = maxf(max_y, car.global_position.y)
		if car.global_position.y > 3.4:
			break  # near the top; stop before the 4 m drop at the far end
	release()
	Input.action_press("brake_reverse")
	await t.wait_physics(30)
	release()
	t.check(top_speed > 30.0, "(setup) car reaches about 40 km/h before the 30° ramp", "%.0f km/h" % top_speed)
	t.check(min_up > 0.5 and car.global_basis.y.y > 0.8, "hitting the 30° ramp at about 40 km/h does not flip the car",
			"max height %.1f m, lowest up.y %.2f" % [max_y, min_up])


func _test_reset_upright() -> void:
	# Flip the car upside down 2 m in the air and let it land on its roof.
	await place_car(TRACK_START + Vector3(30, 0, 0), 0.0)
	car.global_transform = Transform3D(Basis(Vector3.FORWARD, PI), car.global_position + Vector3.UP * 2.0)
	car.linear_velocity = Vector3.ZERO
	car.angular_velocity = Vector3.ZERO
	await t.wait_physics(120)
	t.check(car.global_basis.y.y < -0.5, "(setup) car is on its roof")
	var speed_before := car.linear_velocity.length()
	await t.press_action_event("vehicle_reset")
	await t.wait_physics(90)
	t.check(car.global_basis.y.y > 0.95, "R puts an upside-down car back on its wheels",
			"up.y=%.2f, speed before reset %.2f m/s" % [car.global_basis.y.y, speed_before])


func _test_exit_vehicle() -> void:
	# Back in the city, parked on the north-south road.
	await place_car(Vector3(3.0, 0.3, 40.0), PI)
	await t.press_action_event("interact")
	await t.wait_physics(10)
	t.check(player.current_vehicle == null and not car.is_occupied(), "E gets out when (almost) stopped")
	var to_player := player.global_position - car.global_position
	t.check(to_player.dot(car.global_basis.x) > 1.0, "player gets out on the driver's side (car's left)",
			"side offset %.2f m" % to_player.dot(car.global_basis.x))
	t.check(player.body_pivot.visible and player.input_enabled and not player.collision_shape.disabled,
			"player is visible, solid and controllable again")
	t.check(player.camera_rig.camera.current, "on-foot camera is active again")
	t.check(not (main.get_node("VehicleHUD/Root") as Control).visible, "speedometer HUD hides")
	var car_look := -car.vehicle_camera.global_basis.z
	var foot_look := -player.camera_rig.get_flat_basis().z
	t.check(Vector2(car_look.x, car_look.z).normalized().dot(Vector2(foot_look.x, foot_look.z)) > 0.9,
			"camera keeps facing the same way after getting out")
	await t.wait_physics(30)
	t.check(player.is_on_floor(), "player lands on the road after getting out")
	var start := player.global_position
	await t.hold(["move_forward"], 60)
	t.release_all()
	t.check(player.global_position.distance_to(start) > 3.0, "walking works again after driving")
	await t.wait_physics(30)
	t.check(car.get_speed_kmh() < 0.5, "the empty car stays parked")


func _test_exit_when_driver_side_blocked() -> void:
	# Re-enter, then park with a wall right against the driver's door.
	await t.place_player(car.get_node("ExitPassengerSide").global_position + Vector3.UP * 0.05)
	await t.press_action_event("interact")
	await t.wait_physics(5)
	t.check(car.is_occupied(), "the car can be entered again")
	await place_car(TRACK_START + Vector3(-60, 0, 0), 0.0)
	var wall := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(0.4, 3.0, 8.0)
	shape.shape = box
	wall.add_child(shape)
	main.add_child(wall)
	# Car's left (driver side) is +X; put the wall 1.2 m from the centre line.
	wall.global_position = car.global_position + car.global_basis.x * 1.3 + Vector3.UP * 1.5
	await t.wait_physics(5)
	await t.press_action_event("interact")
	await t.wait_physics(10)
	var to_player := player.global_position - car.global_position
	t.check(not car.is_occupied() and to_player.dot(car.global_basis.x) < -1.0,
			"if the driver door is blocked, the player exits on the passenger side",
			"side offset %.2f m" % to_player.dot(car.global_basis.x))
	wall.queue_free()
	await t.place_player(Vector3(8.0, 0.05, 14.0))


# -------------------------------------------------------------------------
# Helpers
# -------------------------------------------------------------------------

func _build_test_track() -> void:
	var track := StaticBody3D.new()
	track.name = "TestTrack"
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(400.0, 1.0, 6000.0)
	shape.shape = box
	track.add_child(shape)
	main.add_child(track)
	track.global_position = Vector3(0.0, -0.5, 3500.0)


## Teleports the car (yaw 0 = nose toward +Z) and lets it settle.
func place_car(pos: Vector3, yaw: float = 0.0) -> void:
	release()
	car.global_transform = Transform3D(Basis(Vector3.UP, yaw), pos)
	car.linear_velocity = Vector3.ZERO
	car.angular_velocity = Vector3.ZERO
	car.steering = 0.0
	if car.has_method("reset_physics_interpolation"):
		car.reset_physics_interpolation()
	await t.wait_physics(60)


## Starts on the test track and accelerates until `kmh` is reached.
func reach_speed(kmh: float) -> void:
	await place_car(TRACK_START)
	Input.action_press("accelerate")
	var frames := 0
	while car.get_speed_kmh() < kmh and frames < 60 * 20:
		await t.physics_frame
		frames += 1


func flat_forward() -> Vector3:
	var f := car.global_basis.z
	f.y = 0.0
	return f.normalized()


func release() -> void:
	for a in DRIVE_ACTIONS:
		Input.action_release(a)
