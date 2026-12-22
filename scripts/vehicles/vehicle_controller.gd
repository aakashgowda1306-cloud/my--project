class_name VehicleController
extends VehicleBody3D
## AFTERLIGHT — Drivable car (Phase 2).
##
## Built on Godot's VehicleBody3D: a rigid body whose 4 VehicleWheel3D children
## are "raycast wheels" (each wheel shoots a ray at the ground and pushes the
## body up like a spring). This script adds everything a game needs on top:
##
##   * Reads all tuning from a VehicleData resource (data/vehicles/*.tres).
##   * Throttle / brake / reverse with an automatic gearbox (D / R / N).
##   * Speed-sensitive steering (less steering lock at high speed).
##   * Handbrake that lets the rear slide.
##   * Air drag and downforce.
##   * Enter / exit for the player, with a safe exit position check.
##   * Brake lights and a "reset to upright" key (R) if you get stuck.
##
## Orientation: the car's FRONT is +Z (VehicleBody3D drives toward +Z, and
## models exported from Blender face +Z too). Its LEFT side is +X.

signal driver_entered(driver: Node3D)
signal driver_exited(driver: Node3D)

## Drag a VehicleData .tres file here in the Inspector.
@export var data: VehicleData
## Exit is only allowed below this speed (no jumping out at 100 km/h... yet).
@export var max_exit_speed_kmh: float = 15.0

enum Gear { REVERSE = -1, NEUTRAL = 0, DRIVE = 1 }

var driver: PlayerController = null
var gear: Gear = Gear.NEUTRAL
## Inputs, exposed so the HUD and tests can read them.
var throttle_input: float = 0.0
var brake_input: float = 0.0
var steer_input: float = 0.0
var handbrake_on: bool = false

var _wheels: Array[VehicleWheel3D] = []
var _front_wheels: Array[VehicleWheel3D] = []
var _rear_wheels: Array[VehicleWheel3D] = []
var _drive_wheels: Array[VehicleWheel3D] = []
var _brake_light_material: StandardMaterial3D
var _enter_cooldown: float = 0.0
var _pending_reset := Transform3D.IDENTITY
var _has_pending_reset := false

@onready var enter_area: Interactable = $EnterArea
@onready var vehicle_camera: VehicleCamera = $VehicleCamera
@onready var driver_seat: Marker3D = $DriverSeat
@onready var exit_points: Array[Marker3D] = [$ExitDriverSide as Marker3D, $ExitPassengerSide as Marker3D]


func _ready() -> void:
	add_to_group("vehicles")
	if data == null:
		push_warning("%s has no VehicleData; using defaults." % name)
		data = VehicleData.new()
	for child in get_children():
		if child is VehicleWheel3D:
			_wheels.append(child)
	_apply_data()
	enter_area.prompt_text = "Enter %s %s" % [data.manufacturer.get_slice(" ", 0), data.display_name]
	enter_area.interacted.connect(_on_enter_area_interacted)
	_setup_lights()


## Copies the numbers from the VehicleData resource onto the body and wheels.
func _apply_data() -> void:
	mass = data.mass
	center_of_mass_mode = RigidBody3D.CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0.0, data.center_of_mass_height, 0.0)
	continuous_cd = true  # don't tunnel through thin walls at high speed
	# Godot gives every rigid body a default "linear damping" (0.1/s) that acts
	# like a huge invisible air brake on a fast car (~4,600 N at 130 km/h).
	# We model air drag ourselves in _apply_aero(), so switch it off here.
	linear_damp_mode = RigidBody3D.DAMP_MODE_REPLACE
	linear_damp = 0.0
	_front_wheels.clear()
	_rear_wheels.clear()
	_drive_wheels.clear()
	for w in _wheels:
		var is_front := w.position.z > 0.0
		w.wheel_radius = data.wheel_radius
		w.wheel_rest_length = data.suspension_rest_length
		w.suspension_travel = data.suspension_travel
		w.suspension_stiffness = data.suspension_stiffness
		w.suspension_max_force = data.suspension_max_force
		w.damping_compression = data.damping_compression
		w.damping_relaxation = data.damping_relaxation
		w.wheel_roll_influence = data.roll_influence
		w.wheel_friction_slip = data.front_grip if is_front else data.rear_grip
		w.use_as_steering = is_front
		var driven := data.drive_type == VehicleData.DriveType.AWD \
				or (data.drive_type == VehicleData.DriveType.FWD and is_front) \
				or (data.drive_type == VehicleData.DriveType.RWD and not is_front)
		w.use_as_traction = driven
		if is_front:
			_front_wheels.append(w)
		else:
			_rear_wheels.append(w)
		if driven:
			_drive_wheels.append(w)
	# Paint: give this car its own copy of the body material so recolouring
	# one car never recolours every other car using the same scene.
	var body_mesh := get_node_or_null("Model/Body") as MeshInstance3D
	if body_mesh:
		var mat := body_mesh.get_active_material(0)
		if mat is StandardMaterial3D:
			var paint := (mat as StandardMaterial3D).duplicate() as StandardMaterial3D
			paint.albedo_color = data.paint_color
			body_mesh.material_override = paint
			for part in ["Model/Roof", "Model/Hood"]:
				var m := get_node_or_null(part) as MeshInstance3D
				if m:
					m.material_override = paint


func _physics_process(delta: float) -> void:
	_enter_cooldown = maxf(_enter_cooldown - delta, 0.0)
	_read_input()
	_update_gear()
	_apply_drive(delta)
	_apply_aero()
	_update_lights()
	if driver:
		# The (hidden) player rides along in the driver's seat, so systems
		# that ask "where is the player?" still get the right answer.
		driver.follow_seat(driver_seat.global_transform)


func _unhandled_input(event: InputEvent) -> void:
	if driver == null or _enter_cooldown > 0.0:
		return
	if event.is_action_pressed("interact"):
		get_viewport().set_input_as_handled()
		request_exit()
	elif event.is_action_pressed("vehicle_reset"):
		get_viewport().set_input_as_handled()
		reset_upright()


# -------------------------------------------------------------------------
# Public API
# -------------------------------------------------------------------------

func is_occupied() -> bool:
	return driver != null


## Speed along the car's nose direction in m/s (negative when reversing).
func get_forward_speed() -> float:
	return linear_velocity.dot(global_basis.z)


func get_speed_kmh() -> float:
	return linear_velocity.length() * 3.6


## "R", "N", or "D1".."D5" for the HUD.
func get_gear_label() -> String:
	match gear:
		Gear.REVERSE:
			return "R"
		Gear.NEUTRAL:
			return "N"
	var band := data.top_speed_kmh / float(maxi(data.gear_count, 1))
	var g := clampi(int(absf(get_forward_speed()) * 3.6 / band) + 1, 1, data.gear_count)
	return "D%d" % g


func can_exit() -> bool:
	return get_speed_kmh() <= max_exit_speed_kmh


func enter(player: PlayerController) -> void:
	if driver != null or player == null:
		return
	driver = player
	gear = Gear.DRIVE
	_enter_cooldown = 0.25
	enter_area.enabled = false
	player.enter_vehicle(self)
	vehicle_camera.activate()
	driver_entered.emit(player)


## Tries to let the driver out. Returns false if driving too fast.
func request_exit() -> bool:
	if driver == null or not can_exit():
		return false
	var player := driver
	var spot := _find_exit_transform(player)
	driver = null
	gear = Gear.NEUTRAL
	throttle_input = 0.0
	brake_input = 0.0
	steer_input = 0.0
	handbrake_on = false
	enter_area.enabled = true
	vehicle_camera.deactivate()
	player.exit_vehicle(spot)
	driver_exited.emit(player)
	return true


## Puts the car back on its wheels (for when it lands on its roof).
## Only works when the car is (almost) stopped.
func reset_upright() -> bool:
	if linear_velocity.length() > 3.0:
		return false
	var fwd := global_basis.z
	fwd.y = 0.0
	if fwd.length() < 0.1:
		fwd = Vector3.FORWARD
	# Rigid bodies must be moved from inside the physics step: a transform set
	# from input code can be overwritten by the physics server (seen in 4.3).
	# _integrate_forces applies it on the next step.
	_pending_reset = Transform3D(Basis.looking_at(-fwd.normalized(), Vector3.UP), global_position + Vector3.UP * 1.0)
	_has_pending_reset = true
	sleeping = false
	return true


func _integrate_forces(state: PhysicsDirectBodyState3D) -> void:
	if not _has_pending_reset:
		return
	_has_pending_reset = false
	state.transform = _pending_reset
	state.linear_velocity = Vector3.ZERO
	state.angular_velocity = Vector3.ZERO
	reset_physics_interpolation.call_deferred()


# -------------------------------------------------------------------------
# Driving
# -------------------------------------------------------------------------

func _read_input() -> void:
	if driver == null:
		throttle_input = 0.0
		brake_input = 0.0
		steer_input = 0.0
		handbrake_on = false
		return
	throttle_input = Input.get_action_strength("accelerate")
	brake_input = Input.get_action_strength("brake_reverse")
	# Positive steering turns the front wheels toward +X, which is the car's LEFT.
	steer_input = Input.get_axis("steer_right", "steer_left")
	handbrake_on = Input.is_action_pressed("handbrake")


## Automatic gearbox: holding S while (nearly) stopped selects Reverse,
## holding W while (nearly) stopped selects Drive.
func _update_gear() -> void:
	if driver == null:
		gear = Gear.NEUTRAL
		return
	var v := get_forward_speed()
	if gear != Gear.REVERSE and brake_input > 0.1 and throttle_input < 0.1 and v < 0.8:
		gear = Gear.REVERSE
	elif gear != Gear.DRIVE and throttle_input > 0.1 and v > -0.8:
		gear = Gear.DRIVE


func _apply_drive(delta: float) -> void:
	var v := get_forward_speed()
	var drive_force := 0.0
	var brake_amount := 0.0

	if driver == null:
		# Parked: hold the car still.
		brake_amount = data.handbrake_force
	elif gear == Gear.DRIVE:
		drive_force = throttle_input * data.max_engine_force * _torque_factor(v, data.top_speed_kmh)
		brake_amount = brake_input * data.brake_force
	elif gear == Gear.REVERSE:
		drive_force = -brake_input * data.max_reverse_force * _torque_factor(-v, data.reverse_top_speed_kmh)
		brake_amount = throttle_input * data.brake_force

	if driver != null and throttle_input < 0.05 and brake_input < 0.05:
		brake_amount = data.coast_brake
	# Brake override: when both pedals are pressed, the brake wins (like most
	# modern cars). In reverse, W is the brake pedal.
	if (gear == Gear.DRIVE and brake_input > 0.1) or (gear == Gear.REVERSE and throttle_input > 0.1):
		drive_force = 0.0

	# Share the engine force between the driven wheels.
	var per_wheel := drive_force / float(maxi(_drive_wheels.size(), 1))
	for w in _wheels:
		w.engine_force = per_wheel if w.use_as_traction else 0.0
		w.brake = brake_amount
	for w in _rear_wheels:
		if handbrake_on:
			w.brake = brake_amount + data.handbrake_force
			w.wheel_friction_slip = data.handbrake_rear_grip
		else:
			w.wheel_friction_slip = data.rear_grip

	# Steering: smooth, and less lock at high speed for stability.
	var speed_t := clampf(absf(v) * 3.6 / data.high_speed_kmh, 0.0, 1.0)
	var max_steer := deg_to_rad(lerpf(data.max_steer_deg, data.high_speed_steer_deg, speed_t))
	steering = move_toward(steering, steer_input * max_steer, deg_to_rad(data.steer_speed_deg) * delta)


## 1.0 at standstill, fading to 0.0 at top speed (simple engine power curve).
func _torque_factor(forward_speed: float, top_kmh: float) -> float:
	var t := clampf(maxf(forward_speed, 0.0) * 3.6 / maxf(top_kmh, 1.0), 0.0, 1.0)
	return 1.0 - pow(t, data.torque_falloff_power)


func _apply_aero() -> void:
	var speed := linear_velocity.length()
	if speed < 0.5:
		return
	apply_central_force(-linear_velocity * speed * data.drag_coefficient)
	if _any_wheel_on_ground():
		apply_central_force(-global_basis.y * data.downforce * speed * speed)


func _any_wheel_on_ground() -> bool:
	for w in _wheels:
		if w.is_in_contact():
			return true
	return false


# -------------------------------------------------------------------------
# Enter / exit helpers
# -------------------------------------------------------------------------

func _on_enter_area_interacted(interactor: Node) -> void:
	if interactor is PlayerController:
		enter(interactor as PlayerController)


## Checks the driver-side door first, then the passenger side, then the roof,
## and returns the first spot where a standing player would fit.
func _find_exit_transform(player: PlayerController) -> Transform3D:
	var space := get_world_3d().direct_space_state
	var shape := CapsuleShape3D.new()
	shape.radius = 0.38
	shape.height = 1.8
	var query := PhysicsShapeQueryParameters3D.new()
	query.shape = shape
	query.collision_mask = 1 | 4  # world + vehicles
	query.exclude = [get_rid(), player.get_rid()]
	# The player should face the same way the car faces.
	var fwd := global_basis.z
	fwd.y = 0.0
	var yaw := atan2(-fwd.x, -fwd.z) if fwd.length() > 0.01 else 0.0
	var candidates: Array[Vector3] = []
	for m in exit_points:
		candidates.append(m.global_position)
	candidates.append(global_position + Vector3.UP * 2.2)
	for pos in candidates:
		query.transform = Transform3D(Basis.IDENTITY, pos + Vector3.UP * 0.95)
		if space.intersect_shape(query, 1).is_empty():
			return Transform3D(Basis(Vector3.UP, yaw), pos)
	return Transform3D(Basis(Vector3.UP, yaw), candidates[-1])


# -------------------------------------------------------------------------
# Lights
# -------------------------------------------------------------------------

func _setup_lights() -> void:
	var tail := get_node_or_null("Model/TailLights") as MeshInstance3D
	if tail and tail.get_active_material(0) is StandardMaterial3D:
		_brake_light_material = (tail.get_active_material(0) as StandardMaterial3D).duplicate()
		tail.material_override = _brake_light_material


func _update_lights() -> void:
	if _brake_light_material == null:
		return
	var braking := driver != null and ((gear == Gear.DRIVE and brake_input > 0.05) \
			or (gear == Gear.REVERSE and throttle_input > 0.05) or handbrake_on)
	_brake_light_material.emission_energy_multiplier = 3.0 if braking else 0.6
