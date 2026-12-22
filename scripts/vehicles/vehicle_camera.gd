class_name VehicleCamera
extends Node3D
## AFTERLIGHT — Camera used while driving.
##
## Node layout (inside the car scene):
##   VehicleCamera (this script, top_level: it does not inherit the car's
##   └─ SpringArm3D      rotation, so bumps don't shake the camera)
##      └─ Camera3D
##
## Views:
##   * Chase view (default): behind and above the car. It swings round
##     smoothly to follow the car instead of being rigidly attached.
##   * Bonnet view (press V): low first-person view over the bonnet.
##   Switching between them is a smooth blend, like the on-foot camera.
##
## Extras: mouse orbit (recentres after a moment), C = look behind, mouse
## wheel = zoom, slight field-of-view widening at speed.

@export_group("Chase view")
@export var follow_sharpness: float = 4.0
@export var pivot_height: float = 1.2
@export var base_pitch_deg: float = -10.0
@export var min_distance: float = 4.0
@export var max_distance: float = 10.0
@export var zoom_step: float = 0.6
@export var chase_fov: float = 70.0
## Extra field of view at top speed, for a sense of speed.
@export var speed_fov_boost: float = 10.0

@export_group("Mouse orbit")
@export var mouse_sensitivity: float = 0.0025
## Seconds without mouse movement before the camera swings back behind the car.
@export var recenter_delay: float = 1.5
@export var recenter_speed: float = 2.5

@export_group("Bonnet view")
@export var hood_fov: float = 78.0
@export var transition_time: float = 0.35

var hood_view: bool = false
## 0.0 = chase view, 1.0 = bonnet view.
var blend: float = 0.0
var distance: float = 5.8

var _car: VehicleController
var _chase_yaw: float = 0.0
var _orbit_yaw: float = 0.0
var _orbit_pitch: float = 0.0
var _since_mouse: float = 999.0

@onready var spring_arm: SpringArm3D = $SpringArm3D
@onready var camera: Camera3D = $SpringArm3D/Camera3D


func _ready() -> void:
	_car = get_parent() as VehicleController
	top_level = true
	if "physics_interpolation_mode" in self:
		set("physics_interpolation_mode", Node.PHYSICS_INTERPOLATION_MODE_OFF)
	spring_arm.add_excluded_object(_car.get_rid())
	camera.current = false
	set_process(false)


func activate() -> void:
	if _car.data:
		distance = _car.data.chase_distance
		pivot_height = _car.data.chase_height
	_chase_yaw = _car_yaw()
	_orbit_yaw = 0.0
	_orbit_pitch = 0.0
	set_process(true)
	_update_camera(0.0)
	camera.current = true


func deactivate() -> void:
	camera.current = false
	set_process(false)


func is_active() -> bool:
	return camera.current


func toggle_view() -> void:
	hood_view = not hood_view


func _unhandled_input(event: InputEvent) -> void:
	if not is_active():
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var motion := event as InputEventMouseMotion
		_orbit_yaw -= motion.relative.x * mouse_sensitivity
		_orbit_pitch = clampf(_orbit_pitch - motion.relative.y * mouse_sensitivity, deg_to_rad(-35.0), deg_to_rad(40.0))
		_since_mouse = 0.0
	elif event.is_action_pressed("toggle_camera"):
		toggle_view()
	elif event.is_action_pressed("camera_zoom_in"):
		distance = clampf(distance - zoom_step, min_distance, max_distance)
	elif event.is_action_pressed("camera_zoom_out"):
		distance = clampf(distance + zoom_step, min_distance, max_distance)


func _process(delta: float) -> void:
	_update_camera(delta)


func _update_camera(delta: float) -> void:
	var target_blend := 1.0 if hood_view else 0.0
	blend = move_toward(blend, target_blend, delta / maxf(transition_time, 0.001))
	var t := smoothstep(0.0, 1.0, blend)

	var car_xf := _car_transform()
	var car_yaw := _car_yaw()

	# --- Chase view ---------------------------------------------------------
	# Swing smoothly toward "behind the car". Exponential smoothing keeps this
	# frame-rate independent.
	_chase_yaw = lerp_angle(_chase_yaw, car_yaw, 1.0 - exp(-follow_sharpness * delta))
	_since_mouse += delta
	if _since_mouse > recenter_delay and absf(_car.get_forward_speed()) > 2.0:
		var k := 1.0 - exp(-recenter_speed * delta)
		_orbit_yaw = lerp_angle(_orbit_yaw, 0.0, k)
		_orbit_pitch = lerpf(_orbit_pitch, 0.0, k)
	var behind := PI if Input.is_action_pressed("look_behind") else 0.0
	var chase_basis := Basis.from_euler(Vector3(deg_to_rad(base_pitch_deg) + _orbit_pitch, _chase_yaw + _orbit_yaw + behind, 0.0))
	var chase_pos := car_xf.origin + Vector3.UP * pivot_height

	# --- Bonnet view --------------------------------------------------------
	# Locked to the car's rotation; the camera's -Z must point along the car's +Z.
	var hood_offset := _car.data.hood_camera_offset if _car.data else Vector3(0, 1.2, 1.2)
	var hood_basis := car_xf.basis * Basis(Vector3.UP, PI) * Basis.from_euler(Vector3(_orbit_pitch * 0.5, _orbit_yaw * 0.5 + behind, 0.0))
	var hood_pos := car_xf * hood_offset

	# --- Blend the two ------------------------------------------------------
	global_position = chase_pos.lerp(hood_pos, t)
	global_basis = Basis(chase_basis.get_rotation_quaternion().slerp(hood_basis.get_rotation_quaternion(), t))
	spring_arm.spring_length = lerpf(distance, 0.0, t)

	var speed_t := clampf(_car.get_speed_kmh() / maxf(_car.data.top_speed_kmh if _car.data else 180.0, 1.0), 0.0, 1.0)
	camera.fov = lerpf(chase_fov + speed_fov_boost * speed_t, hood_fov, t)


## The car's yaw expressed as "camera yaw": the angle at which a camera's -Z
## points along the car's nose (+Z).
func _car_yaw() -> float:
	var fwd := _car_transform().basis.z
	fwd.y = 0.0
	if fwd.length() < 0.01:
		return _chase_yaw
	return atan2(-fwd.x, -fwd.z)


func _car_transform() -> Transform3D:
	if _car.has_method("get_global_transform_interpolated"):
		return _car.get_global_transform_interpolated()
	return _car.global_transform
