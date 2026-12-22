class_name Interactable
extends Area3D
## AFTERLIGHT — Anything the player can press E on.
##
## How to use: add an Area3D with this script (plus a CollisionShape3D that
## covers the "reach" zone) to any object — a car, a door, a shop counter, an
## NPC. Then connect to the `interacted` signal in that object's script.
##
## The player's PlayerInteractor looks for these areas, shows `prompt_text`
## on the HUD, and calls `interact()` when E is pressed.
##
## Physics layer 5 ("interactables") is used so this area never collides with
## anything; it only gets detected.

signal interacted(interactor: Node)

## Text shown on the HUD, e.g. "Enter Aster Civic Line".
@export var prompt_text: String = "Interact"
## Disabled interactables are ignored (e.g. a car that is already occupied).
@export var enabled: bool = true
## If several interactables are in reach, a higher priority wins.
@export var interact_priority: int = 0

const INTERACTABLE_LAYER := 1 << 4  # physics layer 5


func _ready() -> void:
	collision_layer = INTERACTABLE_LAYER
	collision_mask = 0
	monitoring = false   # this area doesn't need to detect anything itself
	monitorable = true   # ...but the player's interactor must detect it


func can_interact(_interactor: Node) -> bool:
	return enabled


func interact(interactor: Node) -> void:
	if can_interact(interactor):
		interacted.emit(interactor)
