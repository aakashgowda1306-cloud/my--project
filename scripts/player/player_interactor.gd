class_name PlayerInteractor
extends Area3D
## AFTERLIGHT — Finds the Interactable the player is closest to / facing,
## and triggers it when the "interact" action (E) is pressed.
##
## Lives as a child of the Player. Its collision shape is the player's "reach".

signal focus_changed(target: Interactable)

## The interactable the HUD prompt is currently showing, or null.
var current: Interactable = null

@onready var player: PlayerController = get_parent() as PlayerController


func _ready() -> void:
	collision_layer = 0
	collision_mask = Interactable.INTERACTABLE_LAYER
	monitoring = true
	monitorable = false


func _physics_process(_delta: float) -> void:
	var best: Interactable = null
	if _player_can_interact():
		var best_score := INF
		var look := -player.camera_rig.get_flat_basis().z  # where the camera faces
		for area in get_overlapping_areas():
			var target := area as Interactable
			if target == null or not target.can_interact(player):
				continue
			var to_target := target.global_position - player.global_position
			to_target.y = 0.0
			var dist := to_target.length()
			# Prefer things in front of the camera, then the nearest one.
			var facing := look.dot(to_target / maxf(dist, 0.001))
			var score := dist - facing * 1.5 - target.interact_priority * 100.0
			if score < best_score:
				best_score = score
				best = target
	if best != current:
		current = best
		focus_changed.emit(current)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("interact") and current != null and _player_can_interact():
		# Mark the key press as used so nothing else (e.g. the car we are about
		# to enter) also reacts to this same press.
		get_viewport().set_input_as_handled()
		current.interact(player)


func _player_can_interact() -> bool:
	return player != null and player.input_enabled and player.current_vehicle == null
