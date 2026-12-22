extends CanvasLayer
## AFTERLIGHT — HUD shown while driving.
##
## Shows the speed (km/h), the gear (R / N / D1..D5), the car's name and the
## driving controls. Appears when the player enters a vehicle and hides when
## they get out (it listens to the player's vehicle_entered/exited signals).

@onready var panel: Control = $Root
@onready var speed_label: Label = $Root/Speedo/Speed
@onready var gear_label: Label = $Root/Speedo/Gear
@onready var name_label: Label = $Root/Speedo/VehicleName
@onready var hint_label: Label = $Root/ExitHint

var _vehicle: VehicleController


func _ready() -> void:
	panel.visible = false
	_connect_player.call_deferred()


func _connect_player() -> void:
	var player := get_tree().get_first_node_in_group("player") as PlayerController
	if player == null:
		return
	player.vehicle_entered.connect(_on_vehicle_entered)
	player.vehicle_exited.connect(_on_vehicle_exited)


func _on_vehicle_entered(vehicle: Node3D) -> void:
	_vehicle = vehicle as VehicleController
	panel.visible = _vehicle != null
	if _vehicle:
		name_label.text = "%s %s" % [_vehicle.data.manufacturer, _vehicle.data.display_name]


func _on_vehicle_exited(_vehicle_node: Node3D) -> void:
	_vehicle = null
	panel.visible = false


func _process(_delta: float) -> void:
	if _vehicle == null:
		return
	speed_label.text = "%d" % roundi(_vehicle.get_speed_kmh())
	gear_label.text = "%s   km/h" % _vehicle.get_gear_label()
	# Explain why E does nothing at speed.
	var wants_exit := Input.is_action_pressed("interact")
	hint_label.visible = wants_exit and not _vehicle.can_exit()
