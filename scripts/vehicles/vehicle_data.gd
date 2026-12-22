class_name VehicleData
extends Resource
## AFTERLIGHT — Tuning data for one vehicle model.
##
## Every number that makes a car feel different lives here, NOT in code.
## To make a new car you create a new .tres file (in data/vehicles/) and
## change the numbers — no programming needed.
##
## In the Godot editor: double-click a .tres file in the FileSystem dock and
## edit the values in the Inspector. Changes apply the next time you press F5.

enum DriveType { FWD, RWD, AWD }

@export_group("Identity")
@export var display_name: String = "Unnamed Vehicle"
## Fictional manufacturer (all AFTERLIGHT brands are original).
@export var manufacturer: String = "Aster Motors"
@export var vehicle_class: String = "Compact"
@export var paint_color: Color = Color(0.12, 0.33, 0.55)

@export_group("Body")
## Kilograms. Heavier cars accelerate and brake more slowly.
@export var mass: float = 1250.0
## Height of the centre of mass above the car's origin (ground level).
## Lower = harder to roll over.
@export var center_of_mass_height: float = 0.3

@export_group("Engine")
@export var drive_type: DriveType = DriveType.FWD
## Total driving force at low speed, in Newtons (shared by the driven wheels).
@export var max_engine_force: float = 4200.0
## Engine force fades to zero at this speed.
@export var top_speed_kmh: float = 178.0
@export var max_reverse_force: float = 3500.0
@export var reverse_top_speed_kmh: float = 32.0
## How quickly power fades near top speed. Higher = keeps pulling hard until
## close to top speed. (Power factor = 1 - (speed / top_speed) ^ this.)
@export var torque_falloff_power: float = 3.0
## Number of gears shown on the HUD (the gearbox itself is automatic).
@export var gear_count: int = 5

@export_group("Brakes")
## Brake strength per wheel (Godot units: ~mass / 40 is hard braking).
@export var brake_force: float = 52.0
## Extra rear-wheel brake while the handbrake (Space) is held.
@export var handbrake_force: float = 40.0
## Gentle braking when no pedal is pressed (engine braking / rolling resistance).
@export var coast_brake: float = 0.8

@export_group("Steering")
## Maximum front-wheel angle when standing still.
@export var max_steer_deg: float = 33.0
## Maximum front-wheel angle at `high_speed_kmh` (less steering at speed = stable).
@export var high_speed_steer_deg: float = 8.0
@export var high_speed_kmh: float = 120.0
## How fast the wheels turn toward the target angle (degrees per second).
@export var steer_speed_deg: float = 140.0

@export_group("Suspension")
## Spring strength. Higher = stiffer, car sits higher. ~80 suits a road car.
@export var suspension_stiffness: float = 80.0
## How far the wheel can move up/down (metres).
@export var suspension_travel: float = 0.2
## Spring length at rest (metres).
@export var suspension_rest_length: float = 0.15
## Shock absorber strength when the wheel moves up / down.
@export var damping_compression: float = 3.0
@export var damping_relaxation: float = 3.6
@export var suspension_max_force: float = 25000.0
## 0 = can never roll over, 1 = fully realistic body roll.
@export_range(0.0, 1.0) var roll_influence: float = 0.06

@export_group("Tyres")
@export var wheel_radius: float = 0.32
## Grip, roughly "how many g of cornering". ~1.2 = road tyres. Too high
## (above ~2) and the car can roll over in fast corners.
@export var front_grip: float = 1.25
@export var rear_grip: float = 1.2
## Rear grip while the handbrake is held (lets the rear slide out).
@export var handbrake_rear_grip: float = 0.55

@export_group("Aerodynamics")
## Air drag force = drag_coefficient × speed² (speed in m/s).
@export var drag_coefficient: float = 0.38
## Pushes the car into the road at speed: force = downforce × speed².
@export var downforce: float = 0.4

@export_group("Camera")
## Where the bonnet (first-person) camera sits, in the car's local space (+Z = front).
@export var hood_camera_offset: Vector3 = Vector3(0.0, 1.18, 1.25)
@export var chase_distance: float = 5.8
@export var chase_height: float = 1.4
